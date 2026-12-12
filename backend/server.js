const express = require('express');
const connectDB = require("./config/db");
const cors = require('cors');
const compression = require('compression');
const zlib = require('zlib');

// Login and Register routes
const authRoutes = require("./routes/authRoutes");
const userRoutes = require("./routes/userRoutes");
const vehicleRoutes = require("./routes/vehicleRoutes");
const rideRoutes = require("./routes/rideRoutes");
const bookingRoutes = require("./routes/bookingRoutes");
const blogRoutes = require("./routes/blogRoutes");
const newsletterRoutes = require("./routes/newsletterRoutes");
const contactRoutes = require("./routes/contactRoutes")
const adminRoutes = require("./routes/adminRoutes")

connectDB();

require('dotenv').config();

const app = express();

// const allowedOrigins = [
//     "http://localhost:3000",
//     "https://saafaargo.vercel.app"
// ];

app.use(cors({
    origin: [
        "http://localhost:3000",
        "https://safargo.co.in",
        "https://www.safargo.co.in",
        "https://saafaargo-three.vercel.app"
    ],
    credentials: true
}));

app.use(compression({
    threshold: 1024,
    filter: (req, res) => {
        if (req.headers['x-no-compression']) {
            return false;
        }
        return compression.filter(req, res);
    },
    brotli: {
        params: {
            [zlib.constants.BROTLI_PARAM_QUALITY]: 4,
        },
    },
}));


app.use(express.json());

// Request logger (temporary, for debugging)
app.use((req, res, next) => {
    console.log(`[REQ] ${new Date().toISOString()} ${req.method} ${req.originalUrl}`);
    next();
});

// Use auth routes
app.use('/api/auth', authRoutes);  // https://localhost:5000/api/auth/register or login

// User profile routes
app.use('/api/users', userRoutes);  // https://localhost:5000/api/users/profile

//Vehicle routes

app.use('/api/vehicles', vehicleRoutes)

//Add Ride Api

app.use("/api/rides", rideRoutes);

app.use("/api/visitor", require("./routes/visitorRoutes"));

app.use("/api/bookings", bookingRoutes);

app.use("/api/blogs", blogRoutes);

app.use("/api/newsletter", newsletterRoutes);

app.use("/api/contact", contactRoutes)

app.use("/api/admin" , adminRoutes)

app.use("/api/reports", require("./routes/reportRoutes"));

app.use("/api/notifications", require("./routes/notificationRoutes"));

app.use("/api/ratings", require("./routes/ratingRoutes"));

const { startDepartureReminderJob } = require("./util/departureReminder");

const PORT = process.env.PORT || 5000;

app.listen(PORT, () => {
    console.log(`Server running on port ${PORT}`);
    startDepartureReminderJob();
});