# SafarGo Web Platform — Product Requirements Document (PRD)

**Repository:** `d:\SafarGo` (`backend/` + `carpooling/`)  
**Product:** SafarGo — Intercity Carpooling & Verified Ridesharing Web Application  
**Tech Stack:**
- **Frontend (`carpooling/`):** React 18, React Router v7, Tailwind CSS, Axios, Google Maps API (`@react-google-maps/api` — Places & Routes), Leaflet / `react-leaflet`, Recharts, `react-datepicker`, `react-time-picker`, `react-toastify`.
- **Backend (`backend/`):** Node.js, Express 5, MongoDB / Mongoose 9, JWT (`jsonwebtoken`), `bcryptjs`, Cloudinary (`multer-storage-cloudinary` & `multer`), Resend (`resend`) for transactional emails, Firebase Cloud Messaging (FCM HTTP v1) for push notifications, `otp-generator`.
- **Hosting / Config:** `vercel.json` (frontend build config), CORS allowed for `localhost:3000`, `safargo.co.in`, `www.safargo.co.in`, and `saafaargo-three.vercel.app`.

---

## 1. Executive Summary & Product Overview

SafarGo is a non-commercial intercity carpooling platform built for Indian highway corridors (e.g., Delhi–Jaipur, Mumbai–Pune, Bengaluru–Chennai, Ahmedabad–Surat). It connects car owners driving with empty seats (**Drivers**) with travellers going along the same highway or intermediate stopovers (**Passengers**), allowing both sides to split fuel and toll expenses transparently while ensuring safety through government-issued document verification (Driving Licence + Vehicle RC), email OTP verification, ratings, reporting, and trip tracking.

---

## 2. User Roles & Access Control Matrix

At the database level (`backend/models/User.js`), `role` has two values: `"user"` and `"admin"`. Functionally across the web platform, users operate in **four distinct personas/roles**:

### 2.1 Guest / Unauthenticated Visitor
- **Who:** Any visitor browsing without a JWT `token` in `localStorage`.
- **Capabilities:**
  - View public marketing & informational pages: Home (`/`), How It Works (`/how-it-works`), About Us (`/about-us`), Offer Ride landing (`/offer-ride`), Help & FAQs (`/help`), Blogs (`/blog`, `/blog/:id`), Contact Us (`/contact`), Terms of Service (`/terms`), Privacy Policy (`/privacy`).
  - Use the Home search bar (autocomplete via Google Places) and click popular corridors; however, submitting a search redirects to `/login` with `redirect: "/search"` and `searchState`.
  - Subscribe/unsubscribe to the newsletter in the footer (`POST /api/newsletter/subscribe`, `POST /api/newsletter/unsubscribe`).
  - Submit support/contact inquiries (`POST /api/contact`).
  - Tracked anonymously via `visitorId` (UUID stored in `localStorage` under `safar_visitor_id`) and IP via `POST /api/visitor/track-visitor` (skipped on localhost).
  - Sees a one-time-per-session **Role Entry Modal** (`RoleEntryModal.jsx`) upon direct entry to `/` asking *"How are you travelling today?"* (*I'm a Passenger* → stays on `/` to search; *I'm a Driver* → navigates to `/offer-ride`).

### 2.2 Passenger (Authenticated `role: "user"`)
- **Who:** Any logged-in user searching for and booking seats on published rides.
- **Capabilities:**
  - Search available rides by origin, destination, date, preferred time, and seat count (`/search`, `GET /api/rides`).
  - Filter search results by price range, departure time window, and ride preferences (`womenOnly`, `noPets`, `noSmoking`), and sort by departure time, price (asc/desc), or available seats.
  - View detailed ride information (`/rides/:id`), including driver profile, vehicle specs, preferences, route stops with Google Maps links, and existing passengers (with passenger phone numbers masked for non-drivers).
  - Contact a driver via Gmail compose link from search results.
  - Request/book seats on a published ride (`POST /api/rides/:id/book` — creates a `pending` booking request in `rideController.bookRide` and holds `heldSeats`, or extends an existing `confirmed` booking).
  - View booked trips in `/my-trips` or `/dashboard/trips` (`GET /api/bookings/my-trips`) and cancel full or partial seats (`PUT /api/bookings/cancel/:id`).
  - Receive in-app notifications (`/notifications` or `/dashboard/notifications`) and view unread badge in Navbar.
  - Report a driver on a ride (`ReportModal.jsx` → `POST /api/reports`).
  - Manage profile, profile photo, bio, and mobile number (`/profile`, `/profile/edit`, `/dashboard/profile`).

### 2.3 Driver (Authenticated `role: "user"` offering rides & managing vehicles)
- **Who:** Any logged-in `"user"` who registers a vehicle and publishes rides. No separate database `role` is required—any user can act as both Driver and Passenger.
- **Driver Verification States (`User.js`):**
  - `driverVerificationStatus`: `"none"` | `"pending"` | `"verified"` | `"rejected"`
  - `driverVerified`: `Boolean` (`true` only after admin approval)
  - `driverDocuments`: `{ dlImage, rcImage, submittedAt }` (uploaded to Cloudinary under `driver_documents` via `driverDocUpload.js`)
- **Capabilities:**
  - Add, edit, and delete vehicles in their garage (`/vehicle/add`, `/vehicle/edit/:id`, `/profile`).
  - Complete the 4-stage multi-step **Publish Ride Wizard** (`/offer-ride` → `/offer-ride/pickup` → `/offer-ride/destination` → `/offer-ride/route-preview` → `/offer-ride/stop-over` → `/offer-ride/prices` → `/offer-ride/car` → `/offer-ride/preferences` → `/offer-ride/date-seat` → `/offer-ride/ride-review`) with automatic `sessionStorage`/`localStorage` draft persistence (`safargo_publish_draft`).
  - Upload Driving Licence (DL) and Vehicle RC documents at the final review step (`POST /api/rides/driver/submit-documents`) if not yet verified.
    - **Unverified / Pending Driver:** Ride is saved with `status: "pending"` (hidden from passenger search). Once admin approves the driver, all pending rides automatically flip to `status: "published"`.
    - **Verified Driver:** Ride is immediately saved with `status: "published"` and visible in passenger search.
  - View published rides (`/my-rides` or `/dashboard/rides`), inspect ride details including passenger phone numbers (`/rides/:id`), edit rides up to **1 hour before departure** (`/edit-ride/:id`, `PUT /api/rides/edit/:id`), mark rides as completed (`PUT /api/rides/complete/:id`), or cancel rides (`PUT /api/rides/cancel/:id`).
  - View earnings, completed trips, active rides, and seats shared in the Driver Wallet (`/dashboard/wallet`, dynamically shown in sidebar when user has ≥ 1 ride).
  - Report passengers on their ride (`ReportModal.jsx` → `POST /api/reports`).

### 2.4 Admin (`role: "admin"`)
- **Who:** Platform operators whose `User.role === "admin"`.
- **Frontend Guard:** `AdminRoute.jsx` checks `localStorage.user.role === "admin"`, otherwise redirects to `/`.
- **Capabilities (via `/admin/*` using `AdminLayout.jsx`):**
  - **Operations Command (`/admin/dashboard`):** Live KPIs (rides, seats booked, users, verified drivers, search demand, unmet demand rate), 1-day/7-day/30-day visitor AreaChart, action-required alert banner, top driver supply corridors, top searched demand corridors, live activity feed, recent visitor sessions table, CSV export, and print view.
  - **Search Demand Intelligence (`/admin/search-demand`):** Inspect all logged passenger searches (`SearchLog`), filter by All / Unmet Demand (`resultsCount === 0`) / Rides Found, view top searched corridors, export CSV, and click any logged-in user row to compose a Gmail outreach email.
  - **Driver KYC Verification (`/admin/verify`):** Review Pending, Approved, and Rejected drivers; inspect uploaded DL & RC images/PDFs in a full-screen lightbox/QuickLook modal; approve (`PATCH /api/admin/drivers/:userId/approve`, which also bulk-publishes pending rides) or reject (`PATCH /api/admin/drivers/:userId/reject`); export CSV and print.
  - **Highway Rides Management (`/admin/rides`):** View all platform rides (`GET /api/rides/admin/all`), filter by All / Active / Completed / Cancelled, switch Table/Grid view, inspect ride stopovers/driver/car details, email driver via Gmail, delete rides (`DELETE /api/rides/delete/:id`), export CSV, and print.
  - **User Directory (`/admin/users`):** Paginated, searchable directory of all users; filter by All / Verified / Drivers / Passengers / Restricted; inspect user stats (total bookings, completed rides, cancelled rides, reports via `GET /api/users/:id/stats`); block or unblock users (`PUT /api/users/block/:id`, preventing self-block); export CSV and print.
  - **Editorial Blogs (`/admin/blogs`, `/admin/blogs/create`, `/admin/blogs/edit/:id`):** Create, edit, preview, and delete HTML blog posts; upload featured images to Cloudinary (`POST /api/blogs/upload-image`, max 5 MB).
  - **Newsletter Subscribers (`/admin/subscribers`):** View active subscribers, search by email, and export CSV.
  - **Contact Inquiries (`/admin/contacts`):** View all contact & unblock requests filtered by category (`general`, `support`, `bug`, `unblock_request`) and inspect full message details.

### 2.5 Blocked Account State (`status: "block"`)
- If an admin blocks a user (`User.status = "block"`), attempting to log in returns HTTP `403` with `blocked: true`.
- The login screen opens `BlockedUserModal.jsx`, allowing the blocked user to submit an `unblock_request` message directly to `/api/contact` for admin review.

---

## 3. Core Architecture & Route Map

### 3.1 Frontend Routing (`carpooling/src/App.js`)
Routes are split into two layouts:
1. **`MainLayout` (with `Navbar` + `Footer`):**
   - Public: `/`, `/offer-ride`, `/search`, `/about-us`, `/how-it-works`, `/login`, `/register`, `/verify-otp`, `/forgot-password`, `/reset-password`, `/terms`, `/privacy`, `/blog`, `/blog/:id`, `/help`, `/contact`, `*` (NotFound).
   - Authenticated / User Pages: `/profile` (`ProtectedRoute`), `/profile/edit` (`ProtectedRoute`), `/notifications` (`ProtectedRoute`), `/profile/manage-car`, `/vehicle/add`, `/vehicle/edit/:id`, `/my-rides`, `/edit-ride/:id`, `/my-trips`, `/rides/:id`.
   - Note: `/admin/blogs/create` is also mounted under `MainLayout`.
2. **`PlainLayout` (no `Navbar` / `Footer`):**
   - **Publish Ride Wizard:** `/offer-ride/pickup`, `/offer-ride/destination`, `/offer-ride/route-preview`, `/offer-ride/stop-over`, `/offer-ride/prices`, `/offer-ride/car`, `/offer-ride/preferences`, `/offer-ride/date-seat`, `/offer-ride/ride-review`.
   - **User Portal (`/dashboard`, `ProtectedRoute`):** `/dashboard/profile`, `/dashboard/rides`, `/dashboard/trips`, `/dashboard/notifications`, `/dashboard/wallet`.
   - **Admin Command (`/admin`, `AdminRoute`):** `/admin/dashboard`, `/admin/users`, `/admin/rides`, `/admin/blogs`, `/admin/blogs/edit/:id`, `/admin/subscribers`, `/admin/contacts`, `/admin/verify`, `/admin/search-demand`.

### 3.2 Backend API Endpoints (`backend/server.js`)
| Prefix | Route File | Key Endpoints & Purpose |
| :--- | :--- | :--- |
| `/api/auth` | `authRoutes.js` | `POST /check-email`, `POST /send-otp`, `POST /register`, `POST /login`, `POST /change-email`, `POST /forgot-password-otp`, `POST /reset-password` |
| `/api/users` | `userRoutes.js` | `GET /` (paginated users), `GET /profile`, `GET /me`, `PUT /profile`, `PUT /remove-profile-pic`, `PUT /me/device-token`, `PUT /block/:id`, `GET /:id/stats` |
| `/api/vehicles` | `vehicleRoutes.js` | `POST /`, `GET /`, `GET /available`, `GET /:id`, `PUT /:id`, `DELETE /:id` |
| `/api/rides` | `rideRoutes.js` | `POST /`, `GET /` (optionalAuth), `GET /popular-routes`, `GET /my-rides`, `GET /today`, `GET /admin/all`, `GET /:id`, `POST /:id/book`, `PUT /edit/:id`, `PUT /complete/:id`, `PUT /cancel/:id`, `DELETE /delete/:id`, `POST /driver/submit-documents`, `GET /driver/verification-status`, `POST /:id/start-trip`, `POST /:id/verify-otp` |
| `/api/bookings` | `bookingRoutes.js` | `POST /rides/:id/book`, `GET /my-trips`, `PUT /cancel/:id`, `GET /requests`, `POST /:id/accept`, `POST /:id/decline` |
| `/api/admin` | `adminRoutes.js` | `GET /drivers`, `PATCH /drivers/:userId/approve`, `PATCH /drivers/:userId/reject`, `GET /dashboard`, `GET /recent-activities`, `GET /search-analytics` |
| `/api/blogs` | `blogRoutes.js` | `POST /upload-image`, `POST /`, `GET /`, `GET /id/:id`, `PUT /:id`, `DELETE /:id` |
| `/api/newsletter` | `newsletterRoutes.js` | `POST /subscribe`, `POST /unsubscribe`, `GET /` |
| `/api/contact` | `contactRoutes.js` | `POST /`, `GET /` |
| `/api/reports` | `reportRoutes.js` | `POST /` |
| `/api/notifications` | `notificationRoutes.js` | `GET /`, `PUT /read/:id`, `PUT /read-all` |
| `/api/ratings` | `ratingRoutes.js` | `POST /`, `GET /mine` |
| `/api/visitor` | `visitorRoutes.js` | `POST /track-visitor`, `GET /today`, `GET /total`, `GET /stats`, `GET /recent` |

---

## 4. End-to-End Working Flows

### 4.1 Authentication & Account Recovery Flow
1. **Registration (`/register` → `/verify-otp`):**
   - User fills `firstName`, `lastName`, `email`, `mobile`, `password` (min 8 chars), optional `profilePic`, and accepts Terms & Privacy Policy.
   - Frontend calls `POST /api/auth/send-otp`. Backend ensures email is unregistered, generates a 6-digit numeric OTP (`Otp` model with 5-minute MongoDB TTL `expires: 300`), and sends an HTML verification email via **Resend** (`noreply@safargo.co.in`).
   - User enters OTP on `/verify-otp` and submits `multipart/form-data` to `POST /api/auth/register`.
   - Backend validates email/mobile uniqueness, verifies latest OTP, hashes password (`bcryptjs`, salt 10), uploads optional `profilePic` to Cloudinary (`profile_pics`), creates `User`, deletes OTPs, issues a 7-day JWT token, and returns `{ token, user }`.
   - Frontend stores `token` and `user` in `localStorage`, dispatches `authChange` event, and redirects either to `/` or back to `/search` if registration started from a ride search.
2. **Login (`/login`):**
   - Submits `{ email, password }` to `POST /api/auth/login`.
   - If `user.status === "block"`, returns `403` and triggers `BlockedUserModal` (allowing the user to submit an `unblock_request` via `/api/contact`).
   - On success, stores `token` and `user` in `localStorage`, dispatches `authChange`, and redirects to `/` or pending `searchState`.
3. **Forgot & Reset Password (`/forgot-password` → `/reset-password`):**
   - User submits email to `POST /api/auth/forgot-password-otp`. Backend clears old OTPs and emails a 6-digit OTP.
   - On `/reset-password`, user submits `{ email, otp, password }` to `POST /api/auth/reset-password`, which verifies OTP, updates hashed password, deletes OTPs, and redirects to `/login`.

---

### 4.2 Passenger Discovery, Search & Booking Flow
```
[Home /] ──(Enter from, to, date, time, seats)──▶ [Auth Check]
                                                      │
               ┌──(No token)──▶ [/login] ─────────────┤
               │                                      ▼
               └──(Token present)──────────────▶ [/search]
                                                      │
     ┌──(GET /api/rides + async SearchLog)────────────┘
     ▼
[Enrich with Google Directions + Segment Pricing]
     │
     ├──▶ (0 results) ──▶ "Trip not found / Request Active" card
     └──▶ (≥1 results) ─▶ Filter/Sort ─▶ Click Card ─▶ [/rides/:id]
                                                           │
                                              (POST /api/rides/:id/book)
                                                           ▼
                                                     [/my-trips]
```
1. **Home Search & Popular Corridors (`Home.jsx`):**
   - Fetches top 5 dynamic routes from `GET /api/rides/popular-routes` (aggregated from `SearchLog`, backfilled from `DEFAULT_CORRIDORS` if fewer than 5).
   - Uses Google Maps Places Autocomplete (`country: "in"`) for `from` and `to`, plus date picker, 30-min interval time picker, and seat selector (1–8 seats).
   - Unauthenticated users are routed to `/login` with `searchState` preserved and automatically forwarded to `/search` upon login.
2. **Ride Matching & Dynamic Pricing (`rideController.getRides` + `Search.jsx`):**
   - Backend queries rides with `status: "published"` and `(seatsAvailable - heldSeats) >= requestedSeats`, matching `date`, time filters, and preferences.
   - `isRouteMatch()` matches `from` against `[pickup, ...stops]` and `to` against `[...stops, destination]` using normalized substring/word matching, ensuring stop order (`fromStopIdx < toStopIdx`).
   - Backend computes `segmentPrice` (`segmentDistance * perkmprice`) and `userPickupTime` / `userDropTime`, strips `pickupOtp`, attaches driver `totalRides`, and asynchronously writes a `SearchLog` document (tracking `resultsCount` for Admin Search Demand).
   - Frontend `Search.jsx` further enriches rides via `getCityRouteInfo` and divides `segmentPrice` across `(totalSeats + 1)` (driver + passenger seats) to display per-seat fare.
3. **Ride Details & Booking (`RideDeatil.jsx`):**
   - Displays driver info, car details, preferences, interactive route timeline with Google Maps external links, and passenger list (phones hidden from non-drivers).
   - Selecting seats and clicking **Book Now** calls `POST /api/rides/:id/book` with `{ seats, segmentPrice, from, to }`.
   - **Backend Booking Lifecycle (`rideController.bookRide` & `bookingController.js`):**
     - New requests create a `Booking` with `status: "pending"`, increment `ride.heldSeats`, and send an in-app + FCM push notification (`booking_request`) to the driver.
     - Driver acceptance (`POST /api/bookings/:id/accept`) sets `status: "confirmed"`, generates a unique 4-digit per-booking `pickupOtp`, deducts `ride.seatsAvailable`, releases `ride.heldSeats`, adds the passenger to `ride.passengers`, adds `amountPaid` to `ride.totalEarning`, and notifies the passenger (`booking_confirmed`).
     - Driver rejection (`POST /api/bookings/:id/decline`) sets `status: "declined"`, releases `ride.heldSeats`, and notifies the passenger (`booking_declined`).
     - *(Note: The web UI `RideDeatil.jsx` currently submits to `/rides/:id/book` and navigates straight to `/my-trips`, while `MyTrips.jsx` displays bookings and allows full or partial seat cancellation via `PUT /api/bookings/cancel/:id`, which restores `seatsAvailable` or releases `heldSeats`, deducts `totalEarning`, and notifies the driver.)*

---

### 4.3 Driver Ride Publishing & Lifecycle Flow
1. **Vehicle Registration (`/vehicle/add`, `/vehicle/edit/:id`, `/profile`):**
   - Drivers register cars (`brand`, `model`, `color`, `numberPlate` [unique], `seats`) via `POST /api/vehicles`.
2. **4-Step Publish Ride Wizard (`/offer-ride` → `/offer-ride/*`):**
   - **Landing (`/offer-ride`):** Enter origin/destination (`LocationInput` + Google Places) or pick a quick-fill corridor. Requires login token to proceed.
   - **Step 1 — Route (`/offer-ride/pickup` → `/offer-ride/destination` → `/offer-ride/route-preview`):** Interactive `GoogleMapPicker` for exact pickup & drop-off pins, followed by `GoogleRouteMap` showing driving distance (`cityDistance` / `routeInfo.distance`) and estimated duration.
   - **Step 2 — Stops & Fare (`/offer-ride/stop-over` → `/offer-ride/prices`):**
     - Automatically detects cities from `CITY_CENTERS` within 25 km of the decoded Google route polyline; driver can pick 0 stops (non-stop), individual stops, or all stops.
     - Price slider (`₹1`–`₹12/km`, recommended cap `₹9/km`, default `₹6/km`) calculates per-seat prices per segment: `Math.max(30, Math.round((scaledKm * ratePerKm) / (seats + 1)))`.
   - **Step 3 — Car & Rules (`/offer-ride/car` → `/offer-ride/preferences`):**
     - Choose a registered car (`GET /api/vehicles/available`) or jump to `/vehicle/add` (draft preserved).
     - Toggle ride preferences: `womenOnly`, `noPets`, `noSmoking`, `noFood`, `musicFriendly`, `talkFriendly`.
   - **Step 4 — Schedule & Publish (`/offer-ride/date-seat` → `/offer-ride/ride-review`):**
     - Select departure date (Today / Tomorrow / +2 Days / DatePicker), departure time (`TimePicker`), and seats offered (1–4).
     - On **Publish**, checks `GET /api/rides/driver/verification-status`:
       - If `driverVerified === true`: calls `POST /api/rides` → ride created as `status: "published"` → navigates to `/my-rides`.
       - If `driverVerificationStatus === "pending"`: calls `POST /api/rides` → ride saved as `status: "pending"` → displays `PendingBanner`.
       - If unverified (`"none"` or `"rejected"`): opens `DocumentUploadModal` requiring **DL** and **RC** (JPG/PNG/PDF ≤ 5 MB) → submits `POST /api/rides/driver/submit-documents` → saves ride as `status: "pending"` → displays `PendingBanner`.
3. **Managing Published Rides (`/my-rides`, `/edit-ride/:id`):**
   - **Edit:** Allowed up to **1 hour before departure** (enforced in IST `Asia/Kolkata` on backend via `buildDepartureDate`). Editing notifies all `confirmed` and `pending` passengers (`ride_modified`).
   - **Complete (`PUT /api/rides/complete/:id`):** Marks ride and confirmed bookings as `completed`, cancels lingering `pending` requests, releases `heldSeats`, and sends `ride_completed` notifications.
   - **Cancel (`PUT /api/rides/cancel/:id`):** Soft-cancels ride (`status: "cancelled"`, `seatsAvailable: 0`), deducts passenger payments from `totalEarning`, cancels confirmed & pending bookings, and sends `ride_cancelled` notifications.

---

### 4.4 Automated Background Jobs & Notifications
- **Departure Reminder Job (`backend/util/departureReminder.js`):**
  - Started automatically on server boot (`server.js`). Runs every **60 seconds**.
  - Finds `published` rides departing within the next **30 minutes** (in IST `+05:30`) where `departureReminderSent !== true`, flags `departureReminderSent = true`, and sends both in-app `Notification` records and FCM push notifications (`ride_departure_reminder`) to the driver and all `confirmed` passengers.
- **In-App Notification Center (`/notifications` & `/dashboard/notifications`):**
  - Navbar polls `GET /api/notifications` every 30 seconds for unread badge count.
  - Supports marking individual notifications or all notifications as read (`PUT /api/notifications/read/:id`, `PUT /api/notifications/read-all`).

---

### 4.5 Admin Operations & Verification Flow
1. **Driver KYC Approval (`DriverVerify.jsx`):**
   - Admin views Pending / Approved / Rejected drivers (`GET /api/admin/drivers`).
   - Opens Inspector Modal to zoom/preview DL & RC (images in lightbox or PDFs in iframe).
   - Approving (`PATCH /api/admin/drivers/:userId/approve`) sets `driverVerified = true`, `driverVerificationStatus = "verified"`, and **bulk-updates all `pending` rides by that driver to `published`**.
   - Rejecting (`PATCH /api/admin/drivers/:userId/reject`) sets `driverVerified = false`, `driverVerificationStatus = "rejected"`.
2. **Search Demand & Supply Gap Detection (`SearchDemand.jsx` & `Dashboard.jsx`):**
   - Every passenger search with `from` & `to` logs `fromCity`, `toCity`, `routeKey`, `travelDate`, `travelTime`, `seats`, `resultsCount`, `userId`, and `ip` to `SearchLog`.
   - Admin identifies unmet corridors (`resultsCount === 0`) and can trigger a pre-filled Gmail outreach message to the searching user.
3. **Content, Moderation & Support:**
   - **Users (`/admin/users`):** Inspect user activity stats and block/unblock accounts (`PUT /api/users/block/:id`).
   - **Rides (`/admin/rides`):** Audit and delete ride listings (`DELETE /api/rides/delete/:id`).
   - **Blogs (`/admin/blogs`):** Full CRUD with HTML toolbar, live preview, view counter (`views`), and Cloudinary image optimization.
   - **Contacts & Subscribers (`/admin/contacts`, `/admin/subscribers`):** Review support/bug/unblock inquiries and export newsletter subscribers.

---

## 5. Core Data Models (`backend/models/`)

| Model | Key Fields & Enums |
| :--- | :--- |
| **`User`** | `firstName`, `lastName`, `email` (unique), `mobile`, `password`, `bio`, `role` (`user`/`admin`), `profilePic`, `status` (`active`/`block`), `isVerified`, `verificationStatus` (`none`/`pending`/`approved`/`rejected`), `driverVerified`, `driverVerificationStatus` (`none`/`pending`/`verified`/`rejected`), `driverDocuments` (`dlImage`, `rcImage`, `submittedAt`), `ratingAvg`, `ratingCount`, `deviceToken[]`, `emergencyContacts[]` |
| **`Vehicle`** | `userId` (ref `User`), `brand`, `model`, `color`, `numberPlate` (unique), `seats`, `isActive`, `isInUse`, `currentRideId` |
| **`Ride`** | `user` (ref `User`), `pickup`, `destination`, `stops[]`, `date`, `time`, `seatsAvailable`, `totalSeats`, `heldSeats`, `car`, `perkmprice` (default `9`), `preferences` (`womenOnly`, `noPets`, `noSmoking`, `noFood`, `musicFriendly`, `talkFriendly`), `totalDistanceKm`, `status` (`pending`/`published`/`cancelled`/`completed`), `pricePerSeat`, `totalEarning`, `departureReminderSent`, `tripStartedAt`, `pickupOtp`, `passengers[]` |
| **`Booking`** | `ride` (ref `Ride`), `user` (ref `User`), `name`, `phone`, `email`, `from`, `to`, `seatsBooked`, `amountPaid`, `status` (`pending`/`confirmed`/`cancelled`/`declined`/`completed`), `pickupOtp` (`select: false`), `pickedUp`, `pickedUpAt` |
| **`Notification`** | `user` (ref `User`), `type` (`ride_modified`, `ride_cancelled`, `ride_completed`, `ride_booked`, `booking_request`, `booking_confirmed`, `booking_declined`, `ride_departure_reminder`, `pickup_confirmed`), `title`, `message`, `rideId`, `read` |
| **`Rating`** | `ride`, `rater`, `ratee`, `score` (1–5), `review` (required if `score <= 3`); unique compound index `{ ride, rater, ratee }` |
| **`Report`** | `reportedUser`, `reportedBy`, `ride`, `reason`, `description` |
| **`SearchLog`** | `from`, `to`, `fromCity`, `toCity`, `routeKey`, `travelDate`, `travelTime`, `seats`, `resultsCount`, `userId`, `ip`, `userAgent` |
| **`Visitor`** | `ip`, `visitorId`, `date`, `count`, `userId`, `email`; unique index `{ visitorId, date, email }` |
| **`Blog`** | `title`, `slug` (unique), `content`, `image`, `author`, `tags[]`, `views` |
| **`Contact`** | `name`, `email`, `mobile`, `category` (`general`/`support`/`bug`/`unblock_request`), `message` |
| **`Newsletter`** | `email` (unique, lowercase), `subscribed` |
| **`Otp`** | `email`, `otp`, `createdAt` (TTL 300s / 5 min) |

---

## 6. Implemented Backend Capabilities vs. Web UI Notes (Observed Audit)

During full-codebase inspection, the following architectural and parity details were observed:
1. **Booking Request Approval & Pickup OTP Handshake:**
   - The backend supports a full driver approval workflow (`GET /api/bookings/requests`, `POST /api/bookings/:id/accept`, `POST /api/bookings/:id/decline`) and Rapido-style 4-digit per-booking pickup OTP verification (`POST /api/rides/:id/start-trip`, `POST /api/rides/:id/verify-otp`).
   - On the web frontend, `RideDeatil.jsx` posts to `POST /api/rides/:id/book` (which sets the booking to `pending` and holds seats), and `MyTrips.jsx` displays `confirmed`/`completed`/`cancelled` badges—while driver accept/decline, `pending` badge styling, and pickup OTP verification UI are currently backend-ready (likely consumed by the mobile app) and not yet surfaced in the web `RideDeatil.jsx` / `MyRide.jsx` / `MyTrips.jsx` views.
2. **Ratings & Today's Rides:**
   - Backend provides `POST /api/ratings`, `GET /api/ratings/mine`, and `GET /api/rides/today`, plus `emergencyContacts` and `PUT /api/auth/change-email` + `PUT /api/users/me/device-token` on `User`; these are not yet wired into web frontend UI screens (profile currently displays static `4.8 Rating`, `12 Trips`, `24 Passengers` pills in `ProfilePage.jsx`).
3. **Admin Route Middleware:**
   - Frontend enforces admin access via `AdminRoute.jsx` (`user.role === "admin"`). On the backend, `adminRoutes.js`, `userRoutes.js` (`GET /`, `PUT /block/:id`), `rideRoutes.js` (`GET /admin/all`), `blogRoutes.js`, `contactRoutes.js` (`GET /`), and `newsletterRoutes.js` (`GET /`) do not attach `adminMiddleware.js` / `isAdmin.js` on the Express route chain (and `authMiddleware.js` sets `req.user = { id }` without `role`), which is an important security hardening item to address before production scaling.
4. **Placeholder / Incomplete Web Routes:**
   - `/profile/manage-car` (`ManageCar.jsx`) is a placeholder component (vehicle management lives in `ProfilePage.jsx`, `AddVehicle.jsx`, and `EditVehicle.jsx`).
   - Footer links to `/cookies` (`Cookie Settings`), which currently falls through to the `*` `NotFound` route.
   - `admin/subscribers` UI has a Remove button calling `DELETE /api/newsletter/:id`, though `newsletterRoutes.js` currently only exposes `/subscribe`, `/unsubscribe`, and `GET /`.
