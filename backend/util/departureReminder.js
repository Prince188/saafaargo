const Ride = require("../models/Ride");
const Booking = require("../models/Booking");
const Notification = require("../models/Notification");
const { notifyUser } = require("./fcm");
const { buildDepartureDate } = require("./rideTime");
const { enqueue } = require("./queue");
const logger = require("./logger");

const REMINDER_WINDOW_MS = 30 * 60 * 1000; // 30 minutes before departure
const TICK_MS = 60 * 1000;                 // check every minute
const TYPE = "ride_departure_reminder";

const placeName = (p) => {
    if (!p) return "";
    const obj = (typeof p.toObject === "function") ? p.toObject() : p;
    return (obj && typeof obj === "object") ? (obj.displayName || obj.address || obj.name || "") : String(obj || "");
};

const getDepartureDate = (ride) => buildDepartureDate(ride.date, ride.time);

const formatDepartureTime = (dep) =>
    dep.toLocaleTimeString([], { timeZone: "Asia/Kolkata", hour: "2-digit", minute: "2-digit" });

// Batch-processes due rides without N+1 queries and uses an atomic claim on
// departureReminderSent so multiple server instances never double-send.
const checkAndSend = async ({ dryRun = false } = {}) => {
    const candidateRides = await Ride.find({
        status: "published",
        departureReminderSent: { $ne: true },
    })
        .select("_id user pickup destination date time")
        .populate("user", "_id firstName lastName")
        .lean();

    const dueRides = [];
    for (const ride of candidateRides) {
        const dep = getDepartureDate(ride);
        if (!dep) continue;
        const msUntil = dep.getTime() - Date.now();
        if (msUntil > 0 && msUntil <= REMINDER_WINDOW_MS) {
            dueRides.push({ ride, dep, msUntil });
        }
    }

    if (dueRides.length === 0) return 0;

    if (dryRun) {
        for (const { ride, dep, msUntil } of dueRides) {
            logger.info("departure_reminder_dry_run", {
                rideId: String(ride._id),
                departsAt: dep.toISOString(),
                minutesUntil: Math.round(msUntil / 60000),
            });
        }
        return dueRides.length;
    }

    const dueIds = dueRides.map(({ ride }) => ride._id);

    // Bulk-fetch confirmed bookings for all due rides in ONE query (eliminates N+1).
    const allBookings = await Booking.find({
        ride: { $in: dueIds },
        status: "confirmed",
    })
        .select("ride user")
        .lean();

    const bookingsByRide = new Map();
    for (const b of allBookings) {
        const key = String(b.ride);
        if (!bookingsByRide.has(key)) bookingsByRide.set(key, []);
        bookingsByRide.get(key).push(b);
    }

    const notificationsToInsert = [];
    const pushJobs = [];
    let processed = 0;

    for (const { ride, dep } of dueRides) {
        // Atomic claim prevents duplicate notifications across scaled instances.
        const claimed = await Ride.findOneAndUpdate(
            { _id: ride._id, departureReminderSent: { $ne: true } },
            { $set: { departureReminderSent: true } },
            { new: false }
        ).lean();
        if (!claimed) continue;

        processed += 1;
        const pu = placeName(ride.pickup);
        const de = placeName(ride.destination);
        const depTime = formatDepartureTime(dep);
        const title = "Ride Departing Soon";
        const body = `Your ride from ${pu} to ${de} departs at ${depTime}.`;

        const driverId = ride.user?._id;
        if (driverId) {
            notificationsToInsert.push({ user: driverId, type: TYPE, title, message: body, rideId: ride._id });
            pushJobs.push({ userId: driverId, title, body, rideId: ride._id });
        }

        const rideBookings = bookingsByRide.get(String(ride._id)) || [];
        for (const b of rideBookings) {
            notificationsToInsert.push({ user: b.user, type: TYPE, title, message: body, rideId: ride._id });
            pushJobs.push({ userId: b.user, title, body, rideId: ride._id });
        }
    }

    if (notificationsToInsert.length > 0) {
        await Notification.insertMany(notificationsToInsert, { ordered: false }).catch((err) => {
            logger.warn("departure_reminder_insert_error", { error: err.message });
        });
    }

    for (const job of pushJobs) {
        enqueue("departure_reminder_push", async (payload) => {
            await notifyUser(payload.userId, {
                type: TYPE,
                title: payload.title,
                body: payload.body,
                rideId: payload.rideId,
            });
        }, job);
    }

    if (processed > 0) {
        logger.info("departure_reminders_dispatched", { ridesCount: processed, pushCount: pushJobs.length });
    }
    return processed;
};

let running = false;

const startDepartureReminderJob = () => {
    const tick = async () => {
        if (running) return;
        running = true;
        try {
            await checkAndSend();
        } catch (err) {
            logger.error("departure_reminder_job_error", { error: err.message });
        } finally {
            running = false;
        }
    };

    tick();
    setInterval(tick, TICK_MS);
    logger.info("departure_reminder_job_started", { intervalMs: TICK_MS, windowMs: REMINDER_WINDOW_MS });
};

module.exports = { checkAndSend, startDepartureReminderJob };
