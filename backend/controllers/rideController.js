const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Ride = require("../models/Ride");
const User = require("../models/User");
const Notification = require("../models/Notification");
const SearchLog = require("../models/SearchLog");
const Visitor = require("../models/Visitor");
const { notifyUser } = require("../util/fcm");
const { buildDepartureDate } = require("../util/rideTime");
const { getRideCountsByDriver, getRideCountForDriver } = require("../util/driverStats");
const cache = require("../util/cache");
const { enqueue } = require("../util/queue");
const { getAnalyticsReadPreference } = require("../config/db");

const extractCleanCity = (locationStr) => {
    if (!locationStr) return "";
    if (typeof locationStr === "object") {
        return locationStr.city || locationStr.displayName || locationStr.address || "";
    }
    const str = String(locationStr).trim();
    const parts = str.split(",").map(p => p.trim()).filter(Boolean);
    if (parts.length >= 3) return parts[parts.length - 3];
    if (parts.length === 2) return parts[0];
    return parts[0] || str;
};

const placeName = (p) => {
    if (!p) return "";
    const obj = (typeof p.toObject === "function") ? p.toObject() : p;
    return (obj && typeof obj === "object") ? (obj.displayName || obj.address || obj.name || "") : String(obj || "");
};

const debugPlace = (label, p) => {
    const r = placeName(p);
    console.log(`[DEBUG placeName] ${label} type=${typeof p} isObj=${p && typeof p === "object"} displayName=${p?.displayName} address=${p?.address} keys=${p ? Object.keys(p).join(",") : "null"} result="${r}"`);
    return r;
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/rides  — PATCHED: sets status based on driver verification
// ─────────────────────────────────────────────────────────────────────────────
exports.createRide = async (req, res) => {
    try {
        const {
            pickup,
            destination,
            stops,
            date,
            time,
            seatsAvailable,
            car,
            perkmprice,
            totalDistanceKm,
            totalPricePerSeat,
            totalPriceFullRoute,
            preferences,
        } = req.body;

        // ── Check if driver is already verified ───────────────────────────
        const driver = await User.findById(req.user.id).select("driverVerified");
        const rideStatus = driver?.driverVerified ? "published" : "pending";
        // ─────────────────────────────────────────────────────────────────

        const ride = new Ride({
            user: req.user.id,
            pickup: req.body.pickup,
            destination: req.body.destination,
            stops: req.body.stops,
            date: req.body.date,
            time: req.body.time,
            seatsAvailable: req.body.seatsAvailable,
            totalSeats : req.body.seatsAvailable,
            car: req.body.car,
            perkmprice,
            status: rideStatus,
            totalDistanceKm: Number(totalDistanceKm) || 0,
            pricePerSeat: Number(totalPricePerSeat) || 0,
            totalEarning: 0,
            preferences: preferences || {},
        });

        await ride.save();

        res.status(201).json({
            success: true,
            message: rideStatus === "published"
                ? "Ride created successfully"
                : "Ride saved. It will go live once your documents are verified.",
            ride,
            rideStatus,                               // ← NEW (frontend reads this)
        });

    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Server error" });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// Helpers (unchanged)
// ─────────────────────────────────────────────────────────────────────────────

const normalize = (str) =>
    str?.toLowerCase().replace(/\s+/g, " ")
        .trim();

const isRouteMatch = (ride, from, to) => {
    const pickupItems = [
        ride.pickup.displayName,
        ride.pickup.address,
    ].filter(Boolean).map(normalize);

    const destItems = [
        ride.destination.displayName,
        ride.destination.address,
    ].filter(Boolean).map(normalize);

    const stopItems = (ride.stops || []).flatMap(s => [s.displayName, s.address]).filter(Boolean).map(normalize);

    const fromKey = normalize(from);
    const toKey = normalize(to);

    const matches = (routeItem, searchKey) => {
        if (routeItem.includes(searchKey) || searchKey.includes(routeItem)) return true;
        const words = searchKey.split(/[\s,]+/).filter(w => w.length > 2);
        return words.some(word => routeItem.includes(word));
    };

    const fromInPickup = pickupItems.some(r => matches(r, fromKey));
    const fromInStops = stopItems.some(r => matches(r, fromKey));
    const toInDest = destItems.some(r => matches(r, toKey));
    const toInStops = stopItems.some(r => matches(r, toKey));

    if (!fromInPickup && !fromInStops) return false;
    if (!toInDest && !toInStops) return false;

    // If both match stops, ensure from stop comes before to stop
    if (fromInStops && toInStops) {
        const fromStopIdx = stopItems.findIndex(r => matches(r, fromKey));
        const toStopIdx = stopItems.findIndex(r => matches(r, toKey));
        if (fromStopIdx >= toStopIdx) return false;
    }

    return true;
};

const getDistanceInKm = (lat1, lon1, lat2, lon2) => {
    const toRad = (value) => (value * Math.PI) / 180;
    const R = 6371;
    const dLat = toRad(lat2 - lat1);
    const dLon = toRad(lon2 - lon1);
    const a =
        Math.sin(dLat / 2) * Math.sin(dLat / 2) +
        Math.cos(toRad(lat1)) *
        Math.cos(toRad(lat2)) *
        Math.sin(dLon / 2) *
        Math.sin(dLon / 2);
    const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
    return R * c;
};

const CITY_CENTERS = {
    "ahmedabad": { lat: 23.0225, lng: 72.5714 },
    "surat": { lat: 21.1702, lng: 72.8311 },
    "vadodara": { lat: 22.3072, lng: 73.1812 },
    "anand": { lat: 22.5645, lng: 72.9289 },
    "nadiad": { lat: 22.6916, lng: 72.8634 },
    "bharuch": { lat: 21.7051, lng: 72.9959 },
    "vapi": { lat: 20.3893, lng: 72.9106 },
    "navsari": { lat: 20.9467, lng: 72.9520 },
    "rajkot": { lat: 22.3039, lng: 70.8022 },
    "gandhinagar": { lat: 23.2156, lng: 72.6369 },
    "mehsana": { lat: 23.5880, lng: 72.3693 },
};

const getCityCoordinates = (location) => {
    if (!location) return null;
    const name = location.displayName || location.address || (typeof location === 'string' ? location : "");
    const cleanName = name.toLowerCase();

    for (const [city, coords] of Object.entries(CITY_CENTERS)) {
        if (cleanName.includes(city)) {
            return coords;
        }
    }
    return { lat: Number(location.lat), lng: Number(location.lng) };
};

// Shared matching: checks if routeItem (pickup/stop/destination) matches searchKey
// Supports bi-directional includes and word-level matching against both displayName and address
const routeItemMatches = (routeItem, searchKey) => {
    const names = [
        routeItem.displayName,
        routeItem.address,
    ].filter(Boolean).map(normalize);
    const result = names.some(name => {
        if (name.includes(searchKey) || searchKey.includes(name)) return true;
        const words = searchKey.split(/[\s,]+/).filter(w => w.length > 2);
        return words.some(word => name.includes(word));
    });
    console.log("[routeItemMatches] result=%s names=%j searchKey=%s", result, names, searchKey);
    return result;
};

const getSegmentDistance = (ride, from, to) => {
    const route = [
        ride.pickup,
        ...(ride.stops || []),
        ride.destination,
    ];

    const fromKey = normalize(from);
    const toKey = normalize(to);

    // fromIndex: only search pickup and stops (not destination)
    const fromIndex = route.slice(0, -1).findIndex(r => routeItemMatches(r, fromKey));
    // toIndex: only search stops and destination (not pickup)
    const toIndex = (() => {
        const idx = route.slice(1).findIndex(r => routeItemMatches(r, toKey));
        return idx === -1 ? -1 : idx + 1;
    })();

    console.log("[getSegmentDistance] fromIndex=%d toIndex=%d fromKey=%s toKey=%s %s", fromIndex, toIndex, fromKey, toKey, route.length > 0 ? JSON.stringify(route.map(r => ({ dn: r.displayName, addr: r.address }))) : "");

    if (fromIndex === -1 || toIndex === -1 || fromIndex >= toIndex) return 0;

    // Try stored distanceFromPickup on the matched stops first
    const getDist = (idx) => {
        if (idx === 0) return 0;                              // pickup
        if (idx === route.length - 1) return ride.totalDistanceKm; // destination
        return route[idx]?.distanceFromPickup;                  // stop
    };

    const fromDist = getDist(fromIndex);
    const toDist = getDist(toIndex);

    if (fromDist != null && toDist != null && toDist > fromDist) {
        return toDist - fromDist;
    }

    // Fallback: proportion of total Haversine, scaled to road distance
    const totalHaversine = (() => {
        let sum = 0;
        for (let i = 0; i < route.length - 1; i++) {
            const a = route[i];
            const b = route[i + 1];
            const ca = getCityCoordinates(a);
            const cb = getCityCoordinates(b);
            sum += getDistanceInKm(ca.lat, ca.lng, cb.lat, cb.lng);
        }
        return sum;
    })();

    let segmentHaversine = 0;
    for (let i = fromIndex; i < toIndex; i++) {
        const a = route[i];
        const b = route[i + 1];
        const ca = getCityCoordinates(a);
        const cb = getCityCoordinates(b);
        segmentHaversine += getDistanceInKm(ca.lat, ca.lng, cb.lat, cb.lng);
    }

    if (ride.totalDistanceKm && totalHaversine > 0) {
        return (segmentHaversine / totalHaversine) * ride.totalDistanceKm;
    }

    return segmentHaversine;
};

const getDynamicPrice = (ride, from, to) => {
    const distance = getSegmentDistance(ride, from, to);
    console.log("SEGMENT DISTANCE:", distance);
    console.log("PER KM PRICE:", ride.perkmprice);
    if (!distance || !ride.perkmprice) return 0;
    const price = distance * Number(ride.perkmprice);
    console.log("FINAL PRICE:", price);
    return Math.round(price);
};

const formatTime = (minutesFromMidnight) => {
    const h = Math.floor(minutesFromMidnight / 60);
    const m = Math.floor(minutesFromMidnight % 60);
    return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
};

const getSegmentTime = (ride, from, to) => {
    const route = [
        ride.pickup,
        ...(ride.stops || []),
        ride.destination,
    ];

    const fromKey = normalize(from);
    const toKey = normalize(to);

    const [h, m] = ride.time.split(":").map(Number);
    let minutes = h * 60 + m;

    let pickupTime = null;
    let dropTime = null;

    for (let i = 0; i < route.length - 1; i++) {
        const start = route[i];
        const end = route[i + 1];
        const distance = getDistanceInKm(start.lat, start.lng, end.lat, end.lng);
        const travelMinutes = distance * 2;

        if (!pickupTime && routeItemMatches(start, fromKey)) {
            pickupTime = minutes;
        }
        minutes += travelMinutes;
        if (routeItemMatches(end, toKey)) {
            dropTime = minutes;
            break;
        }
    }

    if (!pickupTime || !dropTime) return null;
    return {
        pickupTime: formatTime(pickupTime),
        dropTime: formatTime(dropTime),
    };
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/rides  — PATCHED: only return status:"published" rides to passengers
// ─────────────────────────────────────────────────────────────────────────────
exports.getRides = async (req, res) => {
    try {
        const { from, to, date, searchTime, seats, minPrice, maxPrice, minTime, maxTime, womenOnly, noPets, noSmoking, sortBy } = req.query;
        const requestedSeats = parseInt(seats) || 1;

        let dbQuery = {
            status: "published",
            // Available = seatsAvailable - seats held by pending requests.
            $expr: {
                $gte: [
                    { $subtract: ["$seatsAvailable", { $ifNull: ["$heldSeats", 0] }] },
                    requestedSeats
                ]
            }
        };

        if (date) dbQuery.date = date;
        if (minTime && maxTime) {
            dbQuery.time = { $gte: minTime, $lte: maxTime };
        } else if (minTime) {
            dbQuery.time = { $gte: minTime };
        } else if (maxTime) {
            dbQuery.time = { $lte: maxTime };
        }

        if (womenOnly === "true") dbQuery["preferences.womenOnly"] = true;
        if (noPets === "true") dbQuery["preferences.noPets"] = true;
        if (noSmoking === "true") dbQuery["preferences.noSmoking"] = true;

        let sortOption = { time: 1 };
        if (sortBy === "price_asc") sortOption = { pricePerSeat: 1 };
        else if (sortBy === "price_desc") sortOption = { pricePerSeat: -1 };
        else if (sortBy === "seats_desc") sortOption = { seatsAvailable: -1 };

        const candidates = await Ride.find(dbQuery)
            .populate("user", "firstName lastName email profilePic ratingAvg ratingCount driverVerified")
            .sort(sortOption)
            .lean();

        let rides = candidates;

        if (from && to) {
            rides = candidates
                .filter((ride) => {
                    try {
                        return isRouteMatch(ride, from, to);
                    } catch (e) {
                        return false;
                    }
                })
                .map((ride) => {
                    let price = 0;
                    let timeData = null;
                    try {
                        price = getDynamicPrice(ride, from, to);
                        timeData = getSegmentTime(ride, from, to);
                    } catch (e) {
                        price = 0;
                    }
                    return {
                        ...ride,
                        segmentPrice: price,
                        userPickupTime: timeData?.pickupTime,
                        userDropTime: timeData?.dropTime,
                    };
                });
        }

        if (minPrice || maxPrice) {
            rides = rides.filter((ride) => {
                const p = ride.segmentPrice || ride.pricePerSeat || 0;
                if (minPrice && p < Number(minPrice)) return false;
                if (maxPrice && p > Number(maxPrice)) return false;
                return true;
            });
        }

        if (sortBy === "price_asc") {
            rides.sort((a, b) => (a.segmentPrice || 0) - (b.segmentPrice || 0));
        } else if (sortBy === "price_desc") {
            rides.sort((a, b) => (b.segmentPrice || 0) - (a.segmentPrice || 0));
        }

        // The pickup OTP is for the driver's phone only — never expose it in
        // public search results.
        rides.forEach((r) => { delete r.pickupOtp; });

        // Attach each driver's total ride count (published + completed) so the
        // search cards can show "N rides" next to the driver's rating.
        const driverIds = rides.map((r) => r.user?._id).filter(Boolean);
        const counts = await getRideCountsByDriver(driverIds);
        rides.forEach((r) => {
            if (r.user) {
                r.user = {
                    ...r.user,
                    totalRides: counts[String(r.user._id)] || 0,
                };
            }
        });

        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 50));
        const cursor = req.query.cursor ? String(req.query.cursor) : null;
        const total = rides.length;
        const totalPages = Math.max(1, Math.ceil(total / limit));

        let paginatedRides;
        if (cursor) {
            const idx = rides.findIndex((r) => String(r._id) === cursor);
            const start = idx >= 0 ? idx + 1 : 0;
            paginatedRides = rides.slice(start, start + limit);
        } else {
            paginatedRides = (req.query.page !== undefined || req.query.limit !== undefined)
                ? rides.slice((page - 1) * limit, page * limit)
                : rides.slice(0, 100);
        }
        const lastRide = paginatedRides[paginatedRides.length - 1];
        const lastGlobalIndex = lastRide ? rides.findIndex((r) => String(r._id) === String(lastRide._id)) : -1;
        const hasMore = lastGlobalIndex >= 0 && lastGlobalIndex < rides.length - 1;
        const nextCursor = hasMore ? String(lastRide._id) : null;

        res.json({
            success: true,
            count: paginatedRides.length,
            total,
            page,
            totalPages,
            nextCursor,
            hasMore,
            rides: paginatedRides,
        });

        // Non-blocking queued search log tracking
        if (from && to) {
            const logPayload = {
                from: String(from).trim(),
                to: String(to).trim(),
                fromCity: extractCleanCity(from) || "Unknown",
                toCity: extractCleanCity(to) || "Unknown",
                travelDate: date || "",
                travelTime: searchTime ? String(searchTime).trim() : "",
                seats: requestedSeats,
                resultsCount: total,
                userId: req.user?.id || req.user?._id || req.query.userId || null,
                clientIp: req.headers["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket?.remoteAddress || "",
                userAgent: req.headers["user-agent"] || "",
            };
            enqueue("search_log", async (p) => {
                let uid = p.userId;
                if (!uid && p.clientIp) {
                    try {
                        const recentVisitor = await Visitor.findOne({
                            ip: p.clientIp,
                            userId: { $exists: true, $ne: "guest" }
                        }).sort({ updatedAt: -1 }).lean();
                        if (recentVisitor?.userId && mongoose.Types.ObjectId.isValid(recentVisitor.userId)) {
                            uid = recentVisitor.userId;
                        }
                    } catch {}
                }
                await SearchLog.create({
                    from: p.from,
                    to: p.to,
                    fromCity: p.fromCity,
                    toCity: p.toCity,
                    routeKey: `${p.fromCity} → ${p.toCity}`,
                    travelDate: p.travelDate,
                    travelTime: p.travelTime,
                    seats: p.seats,
                    resultsCount: p.resultsCount,
                    userId: (uid && mongoose.Types.ObjectId.isValid(uid)) ? uid : null,
                    ip: p.clientIp,
                    userAgent: p.userAgent,
                });
            }, logPayload);
        }

    } catch (err) {
        console.error("[getRides] Error:", err);
        res.status(500).json({ success: false, error: "Server error" });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// Everything below is UNCHANGED from your original file
// ─────────────────────────────────────────────────────────────────────────────

exports.getMyRides = async (req, res) => {
    try {
        if (!req.user || !req.user.id) {
            return res.status(401).json({ error: "Unauthorized" });
        }

        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 50));
        const cursor = req.query.cursor;
        const skip = cursor ? 0 : (page - 1) * limit;

        const filter = { user: req.user.id };
        if (cursor && mongoose.Types.ObjectId.isValid(cursor)) {
            filter._id = { $lt: new mongoose.Types.ObjectId(cursor) };
        }

        const [rows, total] = await Promise.all([
            Ride.find(filter)
                .sort({ _id: -1 })
                .skip(skip)
                .limit(limit + 1)
                .lean(),
            Ride.countDocuments({ user: req.user.id }),
        ]);

        const hasMore = rows.length > limit;
        const rides = hasMore ? rows.slice(0, limit) : rows;
        const nextCursor = hasMore ? String(rides[rides.length - 1]._id) : null;

        res.setHeader("X-Total-Count", String(total));
        res.setHeader("X-Total-Pages", String(Math.max(1, Math.ceil(total / limit))));
        if (nextCursor) res.setHeader("X-Next-Cursor", nextCursor);
        res.setHeader("X-Has-More", String(hasMore));
        res.json(rides);

    } catch (err) {
        console.error("MY RIDES ERROR:", err);
        res.status(500).json({ error: "Server error" });
    }
};

// Returns rides scheduled for a given day where the current user is either the
// driver or a confirmed passenger. Used by the home screen "Today's ride" card.
// `date` is "YYYY-MM-DD"; defaults to today in IST (the app + ride times run
// on India time).
exports.getTodayRides = async (req, res) => {
    try {
        if (!req.user || !req.user.id) {
            return res.status(401).json({ error: "Unauthorized" });
        }
        const userId = req.user.id;

        const todayIST = () => {
            const now = new Date();
            return new Date(now.getTime() + 5.5 * 3600 * 1000).toISOString().slice(0, 10);
        };
        const date = (req.query.date || todayIST()).slice(0, 10);

        const active = { $nin: ["cancelled", "completed"] };

        // Rides the user is driving today.
        const driverRides = await Ride.find({
            user: userId,
            date,
            status: active,
        })
            .populate("user", "_id firstName lastName email profilePic ratingAvg ratingCount driverVerified")
            .lean();

        // Rides the user booked (confirmed) and which depart today. The
        // booking's pickup code is selected too (select:false by default) so
        // an ongoing ride can show the passenger their OTP right on the card.
        const passengerBookings = await Booking.find({
            user: userId,
            status: "confirmed",
        })
            .select("+pickupOtp")
            .populate("ride")
            .lean();

        const rides = [];
        const seen = new Set();

        for (const r of driverRides) {
            const key = r._id.toString();
            if (seen.has(key)) continue;
            seen.add(key);
            rides.push({ ride: r, isDriver: true, bookingId: null, pickupOtp: null });
        }

        for (const b of passengerBookings) {
            const r = b.ride;
            if (!r || r.date !== date) continue;
            if (r.status === "cancelled" || r.status === "completed") continue;
            const key = r._id.toString();
            if (seen.has(key)) continue;
            seen.add(key);
            rides.push({
                ride: r,
                isDriver: false,
                bookingId: b._id.toString(),
                pickupOtp: b.pickupOtp || null,
            });
        }

        // The pickup OTP is for the driver's phone only — never leak it.
        rides.forEach((item) => { delete item.ride.pickupOtp; });

        res.json({ success: true, rides });

    } catch (err) {
        console.error("[getTodayRides] Error:", err);
        res.status(500).json({ error: "Server error" });
    }
};

exports.getRideById = async (req, res) => {
    try {
        const { from, to } = req.query;
        const ride = await Ride.findById(req.params.id)
            .populate("user", "_id firstName lastName email profilePic ratingAvg ratingCount")
            .populate("passengers.user", "_id firstName lastName email profilePic ratingAvg ratingCount");

        if (!ride) {
            return res.status(404).json({ error: "Ride not found" });
        }

        const isDriver = req.user?.id === ride.user?._id.toString();

        if (!isDriver) {
            ride.passengers = ride.passengers.map((passenger) => ({
                ...passenger.toObject(),
                phone: undefined,
            }));
        }

        // Current user's own booking on this ride (passenger side, for status UI).
        // The passenger's own pickup code is included so they can show it to the
        // driver; other users never see it (select:false by default).
        const myBooking = await Booking.findOne({ ride: req.params.id, user: req.user.id })
            .select("+pickupOtp status seatsBooked amountPaid from to pickedUp")
            .lean();

        // Pending requests for the driver (accepted/declined in ride detail).
        let pendingRequests = [];
        if (isDriver) {
            pendingRequests = await Booking.find({ ride: req.params.id, status: "pending" })
                .populate("user", "_id firstName lastName email profilePic ratingAvg ratingCount")
                .sort({ createdAt: -1 })
                .lean();
        }

        // Confirmed passengers for the driver's pickup panel. Codes stay hidden
        // (select:false) — the driver types whatever code a passenger shows.
        let confirmedBookings = [];
        if (isDriver) {
            confirmedBookings = await Booking.find({ ride: req.params.id, status: "confirmed" })
                .populate("user", "_id firstName lastName email profilePic ratingAvg ratingCount")
                .sort({ createdAt: 1 })
                .lean();
        }

        // Ride-level pickupOtp is obsolete (codes are per-booking now).
        let rideJson = typeof ride.toObject === "function" ? ride.toObject() : ride;
        delete rideJson.pickupOtp;

        // Total rides the driver has run, so the detail screen can show
        // "★ rating · N rides" next to the driver's info.
        if (rideJson.user) {
            rideJson.user = {
                ...rideJson.user,
                totalRides: await getRideCountForDriver(rideJson.user._id),
            };
        }

        // Passenger's segment times (from/to of their search) so the detail
        // screen shows the same pickup/drop times as the search card.
        if (from && to) {
            try {
                const timeData = getSegmentTime(ride, from, to);
                if (timeData) {
                    rideJson.userPickupTime = timeData.pickupTime;
                    rideJson.userDropTime = timeData.dropTime;
                }
            } catch (e) {
                console.error("[getRideById] segment time error:", e);
            }
        }

        res.json({ success: true, ride: rideJson, isDriver, myBooking: myBooking || null, pendingRequests, confirmedBookings });

    } catch (err) {
        console.error(err);
        res.status(500).json({ error: "Server error" });
    }
};

exports.bookRide = async (req, res) => {
    try {
        const { seats, segmentPrice, from, to } = req.body;
        const rideId = req.params.id;
        const userId = req.user.id;

        const seatsCount = Number(seats);
        if (!seatsCount || seatsCount <= 0) {
            return res.status(400).json({ message: "Invalid seats count" });
        }

        const ride = await Ride.findById(rideId).populate("user");
        if (!ride) return res.status(404).json({ message: "Ride not found" });

        if (ride.user._id.toString() === userId) {
            return res.status(400).json({ message: "You cannot book your own ride" });
        }

        if (ride.status !== "published") {
            return res.status(400).json({ message: "This ride is not available for booking" });
        }

        // Seats held by pending requests reduce the bookable pool without
        // touching seatsAvailable (which only shrinks once a request is accepted).
        const heldSeats = Number(ride.heldSeats) || 0;
        if (ride.seatsAvailable - heldSeats < seatsCount) {
            return res.status(400).json({ message: "Not enough seats available" });
        }

        const user = await User.findById(userId);
        if (!user) return res.status(404).json({ message: "User not found" });

        const pricePerSeat = segmentPrice && Number(segmentPrice) > 0
            ? Number(segmentPrice)
            : ride.perkmprice;
        const amount = pricePerSeat * seatsCount;

        // A user can only ever have ONE active (pending or confirmed) booking on a ride.
        let booking = await Booking.findOne({
            ride: rideId,
            user: userId,
            status: { $in: ["pending", "confirmed"] }
        });

        if (booking && booking.status === "pending") {
            return res.status(400).json({ message: "You already have a pending booking request for this ride" });
        }

        if (booking && booking.status === "confirmed") {
            // Extend an existing confirmed booking (seats are already reduced).
            booking.seatsBooked += seatsCount;
            booking.amountPaid += amount;
            if (from) booking.from = from;
            if (to) booking.to = to;
            await booking.save();

            if (!ride.passengers) ride.passengers = [];
            const passenger = ride.passengers.find(
                (p) => p.user.toString() === userId
            );
            if (passenger) {
                passenger.seatsBooked += seatsCount;
                passenger.amountPaid += amount;
                if (from) passenger.from = from;
                if (to) passenger.to = to;
            } else {
                ride.passengers.push({
                    user: userId,
                    name: booking.name,
                    phone: booking.phone,
                    email: booking.email,
                    from: booking.from,
                    to: booking.to,
                    amountPaid: booking.amountPaid,
                    seatsBooked: booking.seatsBooked
                });
            }

            ride.seatsAvailable -= seatsCount;
            ride.totalEarning = (ride.totalEarning || 0) + amount;
            ride.markModified('totalEarning');
            await ride.save();

            const driverId = ride.user._id || ride.user;
            try {
                const pu = placeName(ride.pickup);
                const de = placeName(ride.destination);
                await Notification.create({
                    user: driverId,
                    type: "ride_booked",
                    title: "New Booking",
                    message: `${user.firstName} ${user.lastName} booked ${seatsCount} more seat(s) on your ride from ${pu} to ${de}.`,
                    rideId: ride._id,
                });
                try {
                    await notifyUser(driverId, {
                        type: "ride_booked",
                        title: "New Booking",
                        body: `${user.firstName} ${user.lastName} booked ${seatsCount} more seat(s) on your ride from ${pu} to ${de}.`,
                        rideId: ride._id,
                    });
                } catch (pushErr) {
                    console.error("Failed to send push notification:", pushErr);
                }
            } catch (notifErr) {
                console.error("Failed to create notification:", notifErr);
            }

            return res.status(201).json({ message: "Ride booked successfully", booking });
        }

        // New booking request → status "pending", seats held (not reduced).
        booking = await Booking.create({
            ride: rideId,
            user: userId,
            name: user.firstName + " " + user.lastName,
            phone: user.mobile,
            email: user.email,
            seatsBooked: seatsCount,
            amountPaid: amount,
            from: from || ride.pickup,
            to: to || ride.destination,
            status: "pending"
        });

        ride.heldSeats = heldSeats + seatsCount;
        await ride.save();

        const driverId = ride.user._id || ride.user;
        try {
            const pu = placeName(ride.pickup);
            const de = placeName(ride.destination);
            await Notification.create({
                user: driverId,
                type: "booking_request",
                title: "New Booking Request",
                message: `${user.firstName} ${user.lastName} requested ${seatsCount} seat(s) on your ride from ${pu} to ${de}.`,
                rideId: ride._id,
            });
            try {
                await notifyUser(driverId, {
                    type: "booking_request",
                    title: "New Booking Request",
                    body: `${user.firstName} ${user.lastName} requested ${seatsCount} seat(s) on your ride from ${pu} to ${de}.`,
                    rideId: ride._id,
                });
            } catch (pushErr) {
                console.error("Failed to send push notification:", pushErr);
            }
        } catch (notifErr) {
            console.error("Failed to create notification:", notifErr);
        }

        return res.status(201).json({
            message: "Booking request sent. The driver will confirm shortly.",
            booking
        });

    } catch (err) {
        console.error("BOOK RIDE ERROR:", err);
        return res.status(500).json({ message: err.message || "Server error" });
    }
};

exports.deleteRide = async (req, res) => {
    try {
        const rideId = req.params.id;
        const ride = await Ride.findById(rideId);

        if (!ride) {
            return res.status(404).json({ success: false, message: "Ride not found" });
        }

        if (ride.user.toString() !== req.user.id) {
            const requester = await User.findById(req.user.id).select("role status").lean();
            if (!requester || requester.status === "block" || requester.role !== "admin") {
                return res.status(403).json({ success: false, message: "Unauthorized" });
            }
        }

        await Ride.findByIdAndDelete(rideId);
        res.status(200).json({ success: true, message: "Ride deleted successfully" });

    } catch (error) {
        console.log("Delete ride error:", error);
        res.status(500).json({ success: false, message: "Server error" });
    }
};

exports.getAllRides = async (req, res) => {
    try {
        const page = Math.max(1, parseInt(req.query.page) || 1);
        const limit = Math.min(100, Math.max(1, parseInt(req.query.limit) || 50));
        const skip = (page - 1) * limit;

        const [rides, total] = await Promise.all([
            Ride.find()
                .populate("user", "firstName lastName email")
                .sort({ createdAt: -1 })
                .skip(skip)
                .limit(limit)
                .lean(),
            Ride.countDocuments(),
        ]);

        res.status(200).json({
            success: true,
            rides,
            pagination: {
                page,
                limit,
                total,
                totalPages: Math.max(1, Math.ceil(total / limit)),
            },
        });

    } catch (error) {
        console.log(error);
        res.status(500).json({ success: false, message: "Server error" });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/rides/edit/:id
// Accepts: pickup, destination, date, time, seatsAvailable, notes, distanceKm
// Recalculates: totalEarning = distanceKm * perkmprice
//               (stored so MyRide can display it without re-computing)
// Edit window: up to 1 hour before departure
// ─────────────────────────────────────────────────────────────────────────────
exports.editRide = async (req, res) => {
    try {
        const { id } = req.params;

        const ride = await Ride.findById(id);

        if (!ride) {
            return res.status(404).json({
                success: false,
                message: "Ride not found"
            });
        }

        // ── Ownership check ───────────────────────────────────────────────
        if (ride.user.toString() !== req.user.id) {
            return res.status(403).json({
                success: false,
                message: "Unauthorized"
            });
        }

        // ── Determine the departure datetime to enforce the 1-hour window ─
        // ride.time is stored as "HH:mm" (24-hour, from react-time-picker)
        // Use the *incoming* date/time if provided, otherwise fall back to
        // what is already in the DB — so the window is checked against the
        // NEW departure time the driver is trying to set.
        const dateStr = req.body.date || ride.date;
        const timeStr = req.body.time || ride.time;

        // Interpreted as IST (see util/rideTime.js) — not server-local time,
        // which would be UTC on Render and shift the deadline by 5h30m.
        const rideDateTime = buildDepartureDate(dateStr, timeStr);

        const editDeadline = new Date(rideDateTime.getTime() - 60 * 60 * 1000);

        if (new Date() > editDeadline) {
            return res.status(400).json({
                success: false,
                message: "Ride can no longer be edited (less than 1 hour before departure)"
            });
        }

        // ── Build update object ───────────────────────────────────────────
        const {
            pickup,
            destination,
            date,
            time,
            seatsAvailable,
            notes,
            distanceKm,
            preferences,
        } = req.body;

        const updateFields = {};

        if (pickup) updateFields.pickup = pickup;
        if (destination) updateFields.destination = destination;
        if (date) updateFields.date = date;
        if (time) updateFields.time = time;
        if (seatsAvailable) updateFields.seatsAvailable = Number(seatsAvailable);
        if (notes !== undefined) updateFields.notes = notes;
        if (distanceKm) updateFields.totalDistanceKm = Number(distanceKm);
        if (preferences) updateFields.preferences = preferences;

        // ── Capacity guard: seats can't drop below seats held by pending requests ──
        if (seatsAvailable !== undefined) {
            const held = Number(ride.heldSeats) || 0;
            const newSeats = Number(seatsAvailable);
            if (newSeats < held) {
                return res.status(400).json({
                    success: false,
                    message: "Seats cannot be reduced below the number held by pending booking requests"
                });
            }
        }

        const km = parseFloat(distanceKm) || null;
        const rate = Number(ride.perkmprice);
        const seats = Number(seatsAvailable || ride.seatsAvailable) || 1;

        if (km && rate) {
            const totalRoutePrice = Math.round(km * rate);
            const calculatedPerSeat = Math.round(totalRoutePrice / (seats + 1));

            updateFields.pricePerSeat = calculatedPerSeat;
        }

        // ── Persist ───────────────────────────────────────────────────────
        const updatedRide = await Ride.findByIdAndUpdate(
            id,
            { $set: updateFields },
            { new: true }
        );

        try {
            const passengers = await Booking.find({ ride: id, status: { $in: ["confirmed", "pending"] } }).populate("user", "firstName lastName");
            const rpickup = updatedRide.pickup, rdest = updatedRide.destination;
            const pu = debugPlace("editRide", rpickup);
            const de = debugPlace("editRide", rdest);
            const puStr = placeName(rpickup);
            const deStr = placeName(rdest);
            for (const p of passengers) {
                await Notification.create({
                    user: p.user._id,
                    type: "ride_modified",
                    title: "Ride Modified",
                    message: `Your ride from ${puStr} to ${deStr} has been updated by the driver.`,
                    rideId: id,
                });
                try {
                    await notifyUser(p.user._id, {
                        type: "ride_modified",
                        title: "Ride Modified",
                        body: `Your ride from ${puStr} to ${deStr} has been updated by the driver.`,
                        rideId: id,
                    });
                } catch (pushErr) {
                    console.error("Failed to send push notification:", pushErr);
                }
            }
        } catch (notifErr) {
            console.error("Notification error:", notifErr);
        }

        return res.status(200).json({
            success: true,
            message: "Ride updated successfully",
            data: updatedRide
        });

    } catch (error) {
        console.error("editRide error:", error);
        return res.status(500).json({
            success: false,
            message: "Server error"
        });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/rides/complete/:id  — Mark ride as completed
// ─────────────────────────────────────────────────────────────────────────────
exports.completeRide = async (req, res) => {
    try {
        const ride = await Ride.findById(req.params.id);
        if (!ride) return res.status(404).json({ message: "Ride not found" });
        if (ride.user.toString() !== req.user.id) return res.status(403).json({ message: "Unauthorized" });
        if (ride.status !== "published") return res.status(400).json({ message: "Ride must be published to complete" });

        ride.status = "completed";
        await ride.save();

        await Booking.updateMany(
            { ride: ride._id, status: "confirmed" },
            { $set: { status: "completed" } }
        );

        // Pending requests die with the ride: release held seats, cancel them,
        // and let those passengers know they were not confirmed in time.
        const pendingBookings = await Booking.find({ ride: ride._id, status: "pending" }).populate("user", "firstName lastName");
        if (pendingBookings.length > 0) {
            ride.heldSeats = 0;
            await ride.save();
            await Booking.updateMany(
                { ride: ride._id, status: "pending" },
                { $set: { status: "cancelled" } }
            );
            const puStr = placeName(ride.pickup);
            const deStr = placeName(ride.destination);
            for (const b of pendingBookings) {
                try {
                    await Notification.create({
                        user: b.user._id,
                        type: "ride_cancelled",
                        title: "Ride Cancelled",
                        message: `Your booking request for the ride from ${puStr} to ${deStr} was not confirmed.`,
                        rideId: ride._id,
                    });
                    try {
                        await notifyUser(b.user._id, {
                            type: "ride_cancelled",
                            title: "Ride Cancelled",
                            body: `Your booking request for the ride from ${puStr} to ${deStr} was not confirmed.`,
                            rideId: ride._id,
                        });
                    } catch (pushErr) {
                        console.error("Failed to send push notification:", pushErr);
                    }
                } catch (notifErr) {
                    console.error("Notification error:", notifErr);
                }
            }
        }

        try {
            const bookings = await Booking.find({ ride: ride._id, status: "completed" }).populate("user", "firstName lastName");
            const rpickup = ride.pickup, rdest = ride.destination;
            const puStr = placeName(rpickup);
            const deStr = placeName(rdest);
            for (const b of bookings) {
                await Notification.create({
                    user: b.user._id,
                    type: "ride_completed",
                    title: "Ride Completed",
                    message: `Your ride from ${puStr} to ${deStr} has been marked as completed.`,
                    rideId: ride._id,
                });
                try {
                    await notifyUser(b.user._id, {
                        type: "ride_completed",
                        title: "Ride Completed",
                        body: `Your ride from ${puStr} to ${deStr} has been marked as completed.`,
                        rideId: ride._id,
                    });
                } catch (pushErr) {
                    console.error("Failed to send push notification:", pushErr);
                }
            }
        } catch (notifErr) {
            console.error("Notification error:", notifErr);
        }

        res.json({ success: true, message: "Ride marked as completed" });
    } catch (error) {
        console.error("completeRide error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// PUT /api/rides/cancel/:id  — Soft-cancel a ride (keeps record)
// ─────────────────────────────────────────────────────────────────────────────
exports.cancelRide = async (req, res) => {
    try {
        const ride = await Ride.findById(req.params.id);
        if (!ride) return res.status(404).json({ message: "Ride not found" });
        if (ride.user.toString() !== req.user.id) return res.status(403).json({ message: "Unauthorized" });
        if (ride.status !== "published") return res.status(400).json({ message: "Ride is not published" });

        // Deduct all passenger amounts from totalEarning
        const passengerTotal = ride.passengers.reduce((sum, p) => sum + (p.amountPaid || 0), 0);
        ride.totalEarning = Math.max(0, (ride.totalEarning || 0) - passengerTotal);

        ride.status = "cancelled";
        ride.seatsAvailable = 0;
        await ride.save();

        await Booking.updateMany(
            { ride: ride._id, status: "confirmed" },
            { $set: { status: "cancelled" } }
        );

        // Pending requests are cancelled too and their held seats released.
        const pendingBookings = await Booking.find({ ride: ride._id, status: "pending" }).populate("user", "firstName lastName");
        if (pendingBookings.length > 0) {
            ride.heldSeats = 0;
            await ride.save();
            await Booking.updateMany(
                { ride: ride._id, status: "pending" },
                { $set: { status: "cancelled" } }
            );
            const puStr = placeName(ride.pickup);
            const deStr = placeName(ride.destination);
            for (const b of pendingBookings) {
                try {
                    await Notification.create({
                        user: b.user._id,
                        type: "ride_cancelled",
                        title: "Ride Cancelled",
                        message: `Your booking request for the ride from ${puStr} to ${deStr} was cancelled by the driver.`,
                        rideId: ride._id,
                    });
                    try {
                        await notifyUser(b.user._id, {
                            type: "ride_cancelled",
                            title: "Ride Cancelled",
                            body: `Your booking request for the ride from ${puStr} to ${deStr} was cancelled by the driver.`,
                            rideId: ride._id,
                        });
                    } catch (pushErr) {
                        console.error("Failed to send push notification:", pushErr);
                    }
                } catch (notifErr) {
                    console.error("Notification error:", notifErr);
                }
            }
        }

        try {
            const bookings = await Booking.find({ ride: ride._id, status: "cancelled" }).populate("user", "firstName lastName");
            const rpickup = ride.pickup, rdest = ride.destination;
            const puStr = placeName(rpickup);
            const deStr = placeName(rdest);
            for (const b of bookings) {
                await Notification.create({
                    user: b.user._id,
                    type: "ride_cancelled",
                    title: "Ride Cancelled",
                    message: `Your ride from ${puStr} to ${deStr} has been cancelled.`,
                    rideId: ride._id,
                });
                try {
                    await notifyUser(b.user._id, {
                        type: "ride_cancelled",
                        title: "Ride Cancelled",
                        body: `Your ride from ${puStr} to ${deStr} has been cancelled.`,
                        rideId: ride._id,
                    });
                } catch (pushErr) {
                    console.error("Failed to send push notification:", pushErr);
                }
            }
        } catch (notifErr) {
            console.error("Notification error:", notifErr);
        }

        res.json({ success: true, message: "Ride cancelled successfully" });
    } catch (error) {
        console.error("cancelRide error:", error);
        res.status(500).json({ message: "Server error" });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/rides/:id/start-trip  — Driver starts the trip.
// Marks the trip as started. Pickup codes are per-booking (generated when the
// driver confirms each booking), so this no longer creates a ride-level OTP.
// ─────────────────────────────────────────────────────────────────────────────
exports.startTrip = async (req, res) => {
    try {
        const ride = await Ride.findById(req.params.id);
        if (!ride) return res.status(404).json({ message: "Ride not found" });
        if (ride.user.toString() !== req.user.id) {
            return res.status(403).json({ message: "Unauthorized" });
        }
        if (ride.status !== "published") {
            return res.status(400).json({ message: "Ride must be published to start the trip" });
        }

        // Idempotent: keep the original start time.
        if (!ride.tripStartedAt) {
            ride.tripStartedAt = new Date();
            await ride.save();
        }

        res.status(200).json({
            success: true,
            message: "Trip started",
            tripStartedAt: ride.tripStartedAt,
        });
    } catch (err) {
        console.error("startTrip error:", err);
        res.status(500).json({ message: "Server error" });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// POST /api/rides/:id/verify-otp  — Rapido-style: the driver enters the code
// the passenger shows them. The code belongs to that passenger's confirmed
// booking, so it resolves exactly which passenger is boarding.
// ─────────────────────────────────────────────────────────────────────────────
exports.verifyOtp = async (req, res) => {
    try {
        const { bookingId, otp } = req.body;
        const rideId = req.params.id;

        const ride = await Ride.findById(rideId);
        if (!ride) return res.status(404).json({ message: "Ride not found" });
        if (ride.user.toString() !== req.user.id) {
            return res.status(403).json({ message: "Unauthorized" });
        }
        if (ride.status !== "published") {
            return res.status(400).json({ message: "Ride is not active" });
        }

        const booking = await Booking.findById(bookingId).select("+pickupOtp");
        if (!booking) return res.status(404).json({ message: "Booking not found" });
        if (booking.ride.toString() !== rideId) {
            return res.status(400).json({ message: "Booking does not belong to this ride" });
        }
        if (booking.status !== "confirmed") {
            return res.status(400).json({ message: "Booking is not confirmed" });
        }
        if (booking.pickedUp) {
            return res.status(200).json({ success: true, message: "Pickup already confirmed", pickedUp: true });
        }
        if (!otp || String(otp).trim() !== String(booking.pickupOtp)) {
            return res.status(400).json({ message: "Invalid pickup code" });
        }

        booking.pickedUp = true;
        booking.pickedUpAt = new Date();
        await booking.save();

        // Let the passenger know they're confirmed onboard.
        try {
            const passenger = await User.findById(booking.user).select("firstName lastName");
            const pu = placeName(ride.pickup);
            const de = placeName(ride.destination);
            const message = `You're onboard! Pickup confirmed for ${booking.seatsBooked} seat(s) on the ride from ${pu} to ${de}.`;
            await Notification.create({
                user: booking.user,
                type: "pickup_confirmed",
                title: "Pickup Confirmed",
                message,
                rideId: ride._id,
            });
            try {
                await notifyUser(booking.user, {
                    type: "pickup_confirmed",
                    title: "Pickup Confirmed",
                    body: message,
                    rideId: ride._id,
                });
            } catch (pushErr) {
                console.error("Failed to send push notification:", pushErr);
            }
        } catch (notifErr) {
            console.error("Failed to create pickup notification:", notifErr);
        }

        res.status(200).json({ success: true, message: "Pickup confirmed", pickedUp: true });
    } catch (err) {
        console.error("verifyOtp error:", err);
        res.status(500).json({ message: "Server error" });
    }
};

// ─── GET /api/rides/popular-routes ──────────────────────────────────────────
// Returns top 5 searched routes dynamically from SearchLog.
// If fewer than 5 exist in the DB, the remaining slots are filled with random
// non-duplicate corridor routes from the predefined fallback pool.
const DEFAULT_CORRIDORS = [
    { from: "Jaipur", to: "Delhi" },
    { from: "Delhi", to: "Chandigarh" },
    { from: "Mumbai", to: "Pune" },
    { from: "Bengaluru", to: "Chennai" },
    { from: "Ahmedabad", to: "Surat" },
    { from: "Delhi", to: "Agra" },
    { from: "Pune", to: "Nashik" },
    { from: "Bengaluru", to: "Mysuru" },
    { from: "Hyderabad", to: "Vijayawada" },
    { from: "Kolkata", to: "Durgapur" },
    { from: "Chandigarh", to: "Shimla" },
    { from: "Delhi", to: "Dehradun" },
    { from: "Lucknow", to: "Kanpur" },
    { from: "Indore", to: "Bhopal" },
    { from: "Chennai", to: "Pondicherry" }
];

exports.getPopularRoutes = async (req, res) => {
    try {
        const cached = await cache.getJson("rides:popular-routes");
        if (cached) {
            return res.status(200).json({ success: true, routes: cached, cached: true });
        }

        const topSearches = await SearchLog.aggregate([
            {
                $match: {
                    fromCity: { $exists: true, $nin: ["", "Unknown", null] },
                    toCity: { $exists: true, $nin: ["", "Unknown", null] },
                    $expr: {
                        $ne: [
                            { $toLower: "$fromCity" },
                            { $toLower: "$toCity" }
                        ]
                    }
                }
            },
            {
                $group: {
                    _id: {
                        from: { $trim: { input: "$fromCity" } },
                        to: { $trim: { input: "$toCity" } }
                    },
                    totalSearches: { $sum: 1 },
                    lastSearched: { $max: "$createdAt" }
                }
            },
            { $sort: { totalSearches: -1, lastSearched: -1 } },
            { $limit: 5 }
        ]).read(getAnalyticsReadPreference());

        const result = topSearches.map(item => ({
            from: item._id.from,
            to: item._id.to,
            searches: item.totalSearches
        }));

        if (result.length < 5) {
            const isAlreadyPresent = (r) => result.some(
                existing => existing.from.toLowerCase() === r.from.toLowerCase() &&
                            existing.to.toLowerCase() === r.to.toLowerCase()
            );
            const availableFallbacks = DEFAULT_CORRIDORS.filter(r => !isAlreadyPresent(r));
            const shuffled = availableFallbacks.sort(() => 0.5 - Math.random());
            const needed = 5 - result.length;
            const randomFillers = shuffled.slice(0, needed).map(r => ({
                from: r.from,
                to: r.to,
                searches: 0
            }));
            result.push(...randomFillers);
        }

        await cache.setJson("rides:popular-routes", result, 300);
        res.status(200).json({ success: true, routes: result });
    } catch (err) {
        console.error("[getPopularRoutes] Error:", err);
        const shuffled = [...DEFAULT_CORRIDORS].sort(() => 0.5 - Math.random()).slice(0, 5);
        res.status(200).json({
            success: true,
            routes: shuffled.map(r => ({ ...r, searches: 0 }))
        });
    }
};