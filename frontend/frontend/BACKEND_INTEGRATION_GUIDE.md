# Backend-to-Frontend Integration Guide (Sports Slotify)

This guide explains exactly where and how the Spring Boot backend (via `api-gateway` on port `8080`) connects to the React 19 + Vite frontend (`http://localhost:5173`).

---

## 1. Base URL, CORS & Proxy Configuration

1. **Centralized Axios Client** (`src/api/axiosClient.js`):
   - `baseURL` defaults to `http://localhost:8080` (or `import.meta.env.VITE_API_BASE_URL` from `.env`).
   - Every outgoing request automatically attaches:
     ```
     Authorization: Bearer <JWT>
     ```
     read from `localStorage.getItem('slotify_token')`.
   - Any `401 Unauthorized` response (except `/api/auth/login` and `/api/auth/register`) clears `localStorage` and fires `slotify:unauthorized` to log the user out cleanly.

2. **Vite Dev Proxy** (`vite.config.js`):
   - Proxies `/api/**` requests to `http://localhost:8080` when running `npm run dev` on port `5173`.
   - Ensure `api-gateway` (`application.yml`) allows CORS from `http://localhost:5173` with `Authorization` and `Content-Type` headers.

---

## 2. Where Each Backend Microservice Connects

### A. `auth-service` (Port `8081` → `src/api/authApi.js` & `src/api/adminApi.js`)

| ID | Method & Endpoint | Frontend Module & Method | Used In |
| :--- | :--- | :--- | :--- |
| **A1** | `POST /api/auth/register` | `authApi.register(payload)` | `RegisterPage.jsx` (via `AuthContext.register`) |
| **A2** | `POST /api/auth/login` | `authApi.login(payload)` | `LoginPage.jsx` (via `AuthContext.login`) |
| **A3** | `GET /api/auth/me` | `authApi.getMe()` | `AuthContext.jsx` (on app mount to restore JWT session) |
| **A4** | `POST /api/auth/logout` | `authApi.logout()` | `Navbar.jsx`, `ProfilePage.jsx` (via `AuthContext.logout`) |
| **A5** | `GET /api/users/me` | `authApi.getProfile()` | `ProfilePage.jsx` |
| **A6** | `PATCH /api/users/me` | `authApi.updateProfile(payload)` | `ProfilePage.jsx` |
| **A7** | `GET /api/admin/users?search=&role=` | `adminApi.getUsers(params)` | `AdminOverviewPage.jsx` |

> **Expected Auth Payload:** `A1` & `A2` must return `{ "token": "<JWT>", "user": { "id", "name", "email", "phone", "role" } }`.

---

### B. `venue-service` (Port `8082` → `src/api/venueApi.js` & `src/api/adminApi.js`)

| ID | Method & Endpoint | Frontend Module & Method | Used In |
| :--- | :--- | :--- | :--- |
| **V1** | `GET /api/sports` | `venueApi.getSports()` | `HomePage.jsx`, `VenueResultsPage.jsx`, `VenueManagementPage.jsx`, `ResourceManagementPage.jsx` |
| **V2** | `GET /api/venues?city=&sportId=&search=` | `venueApi.getPublicVenues(params)` | `HomePage.jsx`, `VenueResultsPage.jsx` |
| **V3** | `GET /api/venues/{venueId}` | `venueApi.getPublicVenueById(venueId)` | `VenueDetailsPage.jsx`, `SlotSelectionPage.jsx` |
| **V4** | `GET /api/venues/{venueId}/resources` | `venueApi.getPublicVenueResources(venueId)` | `VenueDetailsPage.jsx`, `SlotSelectionPage.jsx` |
| **V5** | `POST /api/manager/venues` | `venueApi.createManagerVenue(payload)` | `VenueManagementPage.jsx` |
| **V6** | `GET /api/manager/venues` | `venueApi.getManagerVenues()` | `ManagerDashboardPage.jsx`, `VenueManagementPage.jsx`, `ResourceManagementPage.jsx`, `ScheduleManagementPage.jsx`, `ManagerBookingsPage.jsx` |
| **V7** | `PUT /api/manager/venues/{venueId}` | `venueApi.updateManagerVenue(venueId, payload)` | `VenueManagementPage.jsx` |
| **V8** | `PUT /api/manager/venues/{venueId}/operating-hours` | `venueApi.updateOperatingHours(venueId, hoursList)` | `ScheduleManagementPage.jsx` |
| **V9** | `GET /api/manager/venues/{venueId}/resources` | `venueApi.getManagerVenueResources(venueId)` | `ResourceManagementPage.jsx`, `ScheduleManagementPage.jsx` |
| **V10** | `POST /api/manager/venues/{venueId}/resources` | `venueApi.createResource(venueId, payload)` | `ResourceManagementPage.jsx` |
| **V11** | `PUT /api/manager/resources/{resourceId}` | `venueApi.updateResource(resourceId, payload)` | `ResourceManagementPage.jsx` |
| **V12** | `PATCH /api/manager/resources/{resourceId}/toggle-active` | `venueApi.toggleResourceActive(resourceId)` | `ResourceManagementPage.jsx` |
| **V13** | `GET /api/admin/venues?status=` | `adminApi.getVenues(status)` | `AdminDashboardPage.jsx`, `AdminVenueReviewPage.jsx`, `AdminOverviewPage.jsx` |
| **V14** | `PATCH /api/admin/venues/{venueId}/approve` | `adminApi.approveVenue(venueId)` | `AdminVenueReviewPage.jsx`, `AdminOverviewPage.jsx` |
| **V15** | `PATCH /api/admin/venues/{venueId}/reject` | `adminApi.rejectVenue(venueId, reason)` | `AdminVenueReviewPage.jsx` |
| **V16** | `PATCH /api/admin/venues/{venueId}/suspend` | `adminApi.suspendVenue(venueId, reason)` | `AdminOverviewPage.jsx` |

---

### C. `booking-service` (Port `8083` → `src/api/bookingApi.js` & `src/api/adminApi.js`)

| ID | Method & Endpoint | Frontend Module & Method | Used In |
| :--- | :--- | :--- | :--- |
| **B1** | `GET /api/resources/{resourceId}/availability?date=YYYY-MM-DD` | `bookingApi.getResourceAvailability(resourceId, date)` | `SlotSelectionPage.jsx` |
| **B2** | `POST /api/manager/resources/{resourceId}/blocked-periods` | `bookingApi.createBlockedPeriod(resourceId, payload)` | `ScheduleManagementPage.jsx` |
| **B3** | `GET /api/manager/venues/{venueId}/blocked-periods` | `bookingApi.getVenueBlockedPeriods(venueId)` | `ScheduleManagementPage.jsx` |
| **B4** | `DELETE /api/manager/blocked-periods/{id}` | `bookingApi.deleteBlockedPeriod(id)` | `ScheduleManagementPage.jsx` |
| **B5** | `POST /api/bookings` | `bookingApi.createBooking(payload)` | `BookingReviewPage.jsx` |
| **B6** | `GET /api/bookings/my?filter=ALL\|UPCOMING\|PAST\|CANCELLED` | `bookingApi.getMyBookings(filter)` | `MyBookingsPage.jsx` |
| **B7** | `GET /api/bookings/{bookingId}` | `bookingApi.getBookingById(bookingId)` | `BookingSuccessPage.jsx`, `MyBookingsPage.jsx` |
| **B8** | `PATCH /api/bookings/{bookingId}/cancel` | `bookingApi.cancelBooking(bookingId)` | `MyBookingsPage.jsx` |
| **B9** | `GET /api/manager/bookings?venueId=&status=&date=` | `bookingApi.getManagerBookings(params)` | `ManagerDashboardPage.jsx`, `ManagerBookingsPage.jsx` |
| **B10** | `PATCH /api/manager/bookings/{bookingId}/status` | `bookingApi.updateManagerBookingStatus(bookingId, status)` | `ManagerBookingsPage.jsx` |
| **B11** | `GET /api/admin/dashboard` | `adminApi.getDashboard()` | `AdminDashboardPage.jsx` |

> **Note:** Internal OpenFeign endpoints (`A8`, `A9`, `V17`, `V18`, `V19`) are strictly backend-to-backend and are never called from the React frontend.

---

## 3. Running Locally

```bash
cd frontend
cp .env.example .env
npm install
npm run dev
```

Frontend runs at `http://localhost:5173` and connects to `api-gateway` at `http://localhost:8080`.
