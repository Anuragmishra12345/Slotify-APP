# Sports Slotify — Complete Technical and User Documentation

**Sports Slotify** is a full-stack, microservices-based sports venue discovery and real-time court/ground slot booking platform built with **Java 21 (JDK 22 also usable), Spring Boot, Spring Cloud Gateway, OpenFeign, Spring Security (JWT), MySQL 8**, and **React 19 + Vite**.

It enables **Customers** to discover approved sports arenas, inspect real-time date-wise slot availability, and book courts/grounds without double-booking conflicts; **Venue Managers** to register facilities, configure 7-day operating schedules, manage courts/turfs and pricing, block maintenance windows, and track reservations; and **Platform Admins** to moderate venue listings, inspect user directories, and monitor cross-service platform metrics.

> **Source and verification:** Based on Slotify-APP(2).zip and the updated README. The admin image API correction supplied after that archive is documented separately. Source inspection is not a successful build or test run. The archive contains a stale venue test constructor; see the testing chapter.

---

## Table of Contents

1. [System Architecture](#system-architecture)
2. [Core Features & Business Rules](#core-features--business-rules)
3. [Technology Stack](#technology-stack)
4. [Project Directory Structure](#project-directory-structure)
5. [How Everything Works Under the Hood](#how-everything-works-under-the-hood)
6. [Complete Backend REST API Reference (46 Endpoints)](#complete-backend-rest-api-reference-46-endpoints)
7. [Frontend Pages & API Integration Map (18 Pages)](#frontend-pages--api-integration-map-18-pages)
8. [Local Setup & Installation Guide](#local-setup--installation-guide)
9. [Default Seeded Data & Admin Access](#default-seeded-data--admin-access)
10. [Running Unit Tests](#running-unit-tests)
11. [How to Use Sports Slotify](#how-to-use-sports-slotify)
12. [Verification and Troubleshooting](#verification-and-troubleshooting)
13. [Deployment and Security Notes](#deployment-and-security-notes)

---

## System Architecture

Sports Slotify follows the **Database-per-Service** microservices pattern behind a single reactive API Gateway entry point:

```text
                        ┌────────────────────────────────────┐
                        │       React 19 + Vite Client       │
                        │       (http://localhost:5173)      │
                        └─────────────────┬──────────────────┘
                                          │ HTTP / JSON + Bearer JWT
                                          ▼
                        ┌────────────────────────────────────┐
                        │     api-gateway (Port 8080)        │
                        │  Spring Cloud Reactive Gateway     │
                        │  • Centralized CORS Policy         │
                        │  • Path-Based Predicate Routing    │
                        └──────┬──────────┬──────────┬───────┘
                               │          │          │
             ┌─────────────────┘          │          └─────────────────┐
             ▼                            ▼                            ▼
┌─────────────────────────┐  ┌─────────────────────────┐  ┌─────────────────────────┐
│  auth-service (8081)    │  │  venue-service (8082)   │  │ booking-service (8083)  │
│  • Registration & Login │  │  • Sports & Venues      │  │  • Slot Availability    │
│  • BCrypt & JWT Issuer  │  │  • 7-Day Operating Hrs  │  │  • Pessimistic Locking  │
│  • User Profiles & RBAC │  │  • Courts / Resources   │  │  • Blocked Maintenance  │
│  • Admin User Directory │  │  • Admin Moderation     │  │  • Bookings & Cutoff    │
└────────────┬────────────┘  └────────────┬────────────┘  └───────┬─────────┬───────┘
             │                            │                       │         │
             │                            │   OpenFeign REST      │         │
             │                            │◄──────────────────────┘         │
             │◄───────────────────────────┼─────────────────────────────────┘
             ▼                            ▼                                 ▼
   ┌──────────────────┐         ┌──────────────────┐              ┌──────────────────┐
   │ slotify_auth_db  │         │ slotify_venue_db │              │slotify_booking_db│
   │   (MySQL 8.0)    │         │   (MySQL 8.0)    │              │   (MySQL 8.0)    │
   └──────────────────┘         └──────────────────┘              └──────────────────┘
```

Booking Service calls Auth and Venue Services; Venue Service also calls Booking Service to check active reservations before incompatible changes. Internal requests use `X-Internal-API-Key` and are not routed through the public gateway. Venue images are stored in the Venue Service database.

### Microservices Overview

| Service | Port | MySQL Database | Responsibility |
| :--- | :--- | :--- | :--- |
| **`api-gateway`** | `8080` | *None* | Single entry point for the React client; handles CORS globally and routes `/api/**` traffic to downstream services. |
| **`auth-service`** | `8081` | `slotify_auth_db` | User registration (`CUSTOMER` / `MANAGER`), BCrypt password hashing, JWT generation, profile updates, and admin user search. |
| **`venue-service`** | `8082` | `slotify_venue_db` | Master sports catalog, venue onboarding, 7-day operating hours, court/turf resource management, and admin approval/rejection/suspension. |
| **`booking-service`** | `8083` | `slotify_booking_db` | Dynamic slot calculation, double-booking prevention via pessimistic database locks, maintenance blocking, customer booking lifecycle, and admin analytics. |

---

## Core Features & Business Rules

### 1. Role-Based Access Control (RBAC)
* **Public (Unauthenticated):** Browse sports, search `APPROVED` venues by city/sport/keyword, view venue details and active courts, and inspect date-wise slot availability.
* **`CUSTOMER`:** Book available slots, view bookings filtered by `ALL`, `UPCOMING`, `PAST`, or `CANCELLED`, view booking receipts (`SLT-XXXXXXXX`), and cancel confirmed bookings.
* **`MANAGER`:** Register new sports venues, edit venue details, customize 7-day weekly operating hours, add/edit/toggle courts and pricing, block maintenance windows, and mark reservations as `COMPLETED`, `NO_SHOW`, or `CANCELLED`.
* **`ADMIN`:** Review and moderate venue submissions (`APPROVE`, `REJECT` with reason, `SUSPEND`), search the user directory by role or keyword, and view platform-wide cross-service metrics.

### 2. Double-Booking Concurrency Protection
* Every bookable resource maintains a dedicated lock row in `slotify_booking_db.resource_locks`.
* When a customer submits a booking, `booking-service` acquires a **`LockModeType.PESSIMISTIC_WRITE`** (`SELECT ... FOR UPDATE`) lock on that resource before checking overlapping bookings and blocked periods—serializing concurrent requests for the exact same court and time window.

### 3. Automated Slot Generation & Pricing Engine
* Slots are computed dynamically on demand from the venue's day-of-week `OperatingHour` window and the resource's `slotDurationMinutes` (e.g., `60` mins from `06:00` to `22:00` generates 16 slots).
* Each slot is evaluated in real time against:
    1. Current server timestamp (`Past time slot`)
    2. Manager maintenance blocks (`Maintenance / Blocked`)
    3. Existing `CONFIRMED` bookings (`Already Booked`)
* Prices are calculated strictly on the backend (`hourlyPrice * durationMinutes / 60`) to prevent client-side price tampering.

### 4. Venue Moderation & Resubmission Lifecycle
* Newly created venues start in `PENDING` status and remain hidden from public search until an `ADMIN` approves them.
* If an `ADMIN` rejects a venue with feedback (`rejectionReason`), editing and saving the venue automatically resets its status to `PENDING` for re-review.

### 5. Cancellation Cutoff Policy
* Customers can cancel a `CONFIRMED` booking only if the current time is at least **2 hours** (`app.booking.cancellation-cutoff-hours=2`) prior to `startAt`.
* Venue Managers are exempt from the 2-hour window for their own venues but may cancel only before the booking starts. Customers may cancel exactly at the cutoff. Managers may mark a confirmed booking completed or no-show only at or after its end. Terminal statuses cannot be changed.

### 6. Venue Cover Images
* One uploaded image per venue, stored as a MySQL `LONGBLOB` in `venue_images`, separate from venue metadata.
* JPEG, PNG and WebP, maximum 5 MB; declared MIME type and file signature are checked. External HTTP(S) image URLs remain supported.
* Managers can upload, replace, preview and delete their own images; admins can preview images for all statuses. Public uploaded images are available only for approved venues.
* Save a new venue before uploading its image. If upload fails, retry the image operation rather than creating a duplicate venue.

### 7. Booking Consistency and Time Rules
* Booking and maintenance creation share the resource lock. Booking times use Asia/Kolkata by default, same-day intervals and minute precision.
* Upcoming or ongoing confirmed bookings prevent incompatible changes to venue hours, sports, address/city, resource sport/type/capacity/slot duration, deactivation and venue rejection/suspension. Name and price changes remain allowed; existing booking amounts are retained.
* Default hour changes update weekly days still matching the previous defaults; customized days are preserved.
* Conflicting changes return `409`; unavailable booking validation returns `503`. These cross-service prechecks are not atomic with booking creation, so a concurrent configuration change can still race a new booking.
* The frontend uses shared time formatting, role-aware image previews, request cancellation and centralized error handling. A timed-out mutation may have succeeded; check the current state before retrying.

---

## Technology Stack

### Backend
* **Language & Runtime:** Java 21 (JDK 22 also usable)
* **Framework:** Spring Boot 4.2.0
* **API Gateway:** Spring Cloud Gateway (Reactive WebFlux)
* **Inter-Service Communication:** Spring Cloud OpenFeign (`@FeignClient`)
* **Security:** Spring Security 7 (Stateless Session Policy) + JJWT `0.13.0` (HMAC-SHA256) + BCrypt
* **Persistence:** Spring Data JPA, Hibernate ORM 7, HikariCP, MySQL Connector/J
* **Validation & Utilities:** Jakarta Bean Validation, Lombok
* **Testing:** JUnit 5, Mockito (`mockito-junit-jupiter`)

### Frontend
* **Framework:** React 19 + Vite
* **Routing:** React Router v7 (`BrowserRouter`, protected role-based route guards)
* **HTTP Client:** Axios (with centralized request interceptor attaching `Authorization: Bearer <token>` and 401 auto-logout handling)
* **Styling:** Responsive CSS3 / Modern Dashboard UI

### Database
* **RDBMS:** MySQL 8.0 (`slotify_auth_db`, `slotify_venue_db`, `slotify_booking_db`)

---

## Project Directory Structure

```text
Slotify-APP/
├── .gitignore
├── README.md
├── backend/
│   ├── api-gateway/                              # Port 8080
│   │   ├── pom.xml
│   │   └── src/main/
│   │       ├── java/com/anurag/api_gateway/
│   │       │   └── ApiGatewayApplication.java
│   │       └── resources/
│   │           └── application.yml               # Gateway routes & global CORS config
│   │
│   ├── auth-service/                             # Port 8081 (slotify_auth_db)
│   │   ├── pom.xml
│   │   └── src/
│   │       ├── main/
│   │       │   ├── java/com/anurag/auth_service/
│   │       │   │   ├── AuthServiceApplication.java
│   │       │   │   ├── config/AdminSeeder.java
│   │       │   │   ├── controller/
│   │       │   │   │   ├── AuthController.java
│   │       │   │   │   ├── UserController.java
│   │       │   │   │   └── InternalUserController.java
│   │       │   │   ├── dto/                      # AuthResponse, LoginRequest, RegisterRequest, UpdateProfileRequest, UserDto
│   │       │   │   ├── entity/                   # Role, User
│   │       │   │   ├── exception/                # ApiException, GlobalExceptionHandler
│   │       │   │   ├── repository/               # UserRepository
│   │       │   │   ├── security/                 # AuthenticatedUser, JwtAuthenticationFilter, JwtService, SecurityConfig, InternalApiKeyAuthenticationFilter
│   │       │   │   └── service/                  # AuthService
│   │       │   └── resources/application.yml
│   │       └── test/java/com/anurag/auth_service/
│   │           └── AuthServiceTest.java
│   │
│   ├── venue-service/                            # Port 8082 (slotify_venue_db)
│   │   ├── pom.xml
│   │   └── src/
│   │       ├── main/
│   │       │   ├── java/com/anurag/venue_service/
│   │       │   │   ├── VenueServiceApplication.java
│   │       │   │   ├── client/                   # BookingServiceClient, FeignClientConfig
│   │       │   │   ├── config/SportSeeder.java
│   │       │   │   ├── controller/
│   │       │   │   │   ├── PublicVenueController.java
│   │       │   │   │   ├── ManagerVenueController.java
│   │       │   │   │   ├── AdminVenueController.java
│   │       │   │   │   └── InternalVenueController.java
│   │       │   │   ├── dto/                      # VenueRequest/Response, ResourceRequest/Response, OperatingHourDto, Internal DTOs
│   │       │   │   ├── entity/                   # Sport, Venue, VenueStatus, Resource, ResourceType, OperatingHour, VenueImage
│   │       │   │   ├── exception/                # ApiException, GlobalExceptionHandler
│   │       │   │   ├── repository/               # SportRepository, VenueRepository, ResourceRepository, OperatingHourRepository, VenueImageRepository
│   │       │   │   ├── security/                 # AuthenticatedUser, JwtAuthenticationFilter, JwtService, SecurityConfig, InternalApiKeyAuthenticationFilter
│   │       │   │   └── service/                  # VenueService, ResourceService, ImageUploadService, BookingValidationService
│   │       │   └── resources/application.yml
│   │       └── test/java/com/anurag/venue_service/
│   │           └── VenueAndResourceServiceTest.java
│   │
│   └── booking-service/                          # Port 8083 (slotify_booking_db)
│       ├── pom.xml
│       └── src/
│           ├── main/
│           │   ├── java/com/anurag/booking_service/
│           │   │   ├── BookingServiceApplication.java
│           │   │   ├── client/                   # AuthServiceClient, VenueServiceClient, FeignClientConfig (OpenFeign)
│           │   │   ├── controller/
│           │   │   │   ├── AvailabilityController.java
│           │   │   │   ├── BookingController.java
│           │   │   │   ├── ManagerBookingController.java
│           │   │   │   ├── AdminDashboardController.java
│           │   │   │   └── InternalBookingController.java
│           │   │   ├── dto/                      # AvailabilityResponse, SlotDto, CreateBookingRequest, BookingResponse, AdminDashboardResponse
│           │   │   ├── entity/                   # Booking, BookingStatus, BlockedPeriod, ResourceLock
│           │   │   ├── exception/                # ApiException, GlobalExceptionHandler
│           │   │   ├── repository/               # BookingRepository, BlockedPeriodRepository, ResourceLockRepository
│           │   │   ├── security/                 # AuthenticatedUser, JwtAuthenticationFilter, JwtService, SecurityConfig, InternalApiKeyAuthenticationFilter
│           │   │   └── service/                  # AvailabilityService, BookingService, BlockedPeriodService, AdminDashboardService, ResourceLockService, BookingConsistencyService
│           │   └── resources/application.yml
│           └── test/java/com/anurag/booking_service/
│               └── AvailabilityAndBookingServiceTest.java
│
└── frontend/                                     # React 19 + Vite (Port 5173)
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── api/                                  # Axios instance & domain API modules (authApi, venueApi, bookingApi, adminApi)
        ├── components/                           # Navbar, Footer, ProtectedRoute, SlotGrid, StatusBadge
        ├── context/                              # AuthContext (JWT persistence, user state, login/logout)
        ├── pages/                                # All 18 Public, Customer, Manager & Admin pages
        ├── routes/                               # ProtectedRoute, RoleRoute
        ├── utils/                                # dateTime.js, imageUtils.js
        ├── index.css
        ├── App.jsx
        └── main.jsx
```

---

## How Everything Works Under the Hood

1. **Authentication & Stateless JWT Propagation:**
    * When a user logs in via `POST /api/auth/login`, `auth-service` validates the password using `BCryptPasswordEncoder` and signs a JWT containing `userId`, `sub` (email), `name`, and `role` (`CUSTOMER`, `MANAGER`, or `ADMIN`).
    * The React frontend stores the JWT and attaches `Authorization: Bearer <token>` to every request sent to `api-gateway` (`8080`).
    * `api-gateway` forwards the `Authorization` header intact to `auth-service`, `venue-service`, or `booking-service`. Each downstream service shares the same Base64 HMAC secret (`app.jwt.secret`) and independently parses the token in `JwtAuthenticationFilter` to populate Spring Security's `SecurityContextHolder` without making extra auth network calls per request.

2. **Booking Flow & Cross-Service Orchestration:**
    * When a customer selects a date on a court (`GET /api/resources/{resourceId}/availability?date=YYYY-MM-DD`), `booking-service` calls `venue-service` via **OpenFeign** (`GET /api/internal/resources/{resourceId}`) to fetch the venue's `APPROVED` status, active flag, hourly price, slot duration, and day-of-week operating hours.
    * When the customer clicks **Confirm Booking** (`POST /api/bookings`), `booking-service`:
        1. Re-validates venue approval, operating hours, and slot duration alignment via OpenFeign.
        2. Acquires a **pessimistic write lock** on `resource_locks` for `resourceId`.
        3. Verifies zero overlap with `blocked_periods` and `CONFIRMED` rows in `bookings` using strict interval overlap math (`startA < endB && endA > startB`).
        4. Calculates the authoritative fee on the server, generates a unique reference (`SLT-XXXXXXXX`), persists the booking, and releases the lock on transaction commit.

3. **Internal authentication and image flow:**
    * Feign clients attach the shared internal API key. Downstream security checks the key independently of user JWTs.
    * Uploads use multipart form data (`file`); the Venue Service stores bytes and metadata and sets the relative image URL `/api/venues/{venueId}/image`. Protected previews use authenticated blob requests.
    * Before incompatible venue/resource changes, Venue Service checks Booking Service for confirmed bookings with `endAt` after the current time.

4. **CORS Architecture:**
    * CORS is configured exclusively in `api-gateway` (`http://localhost:5173`) and explicitly disabled (`cors.disable()`) in `auth-service`, `venue-service`, and `booking-service` to prevent duplicate `Access-Control-Allow-Origin` response headers.

---

## Complete Backend REST API Reference (46 Endpoints)

All public and role-protected endpoints are accessed through **`http://localhost:8080`**. Internal endpoints (`/api/internal/**`) are used for service-to-service OpenFeign communication on the owning service port with `X-Internal-API-Key`, not through the gateway. The updated API inventory contains 39 user-facing and 7 internal endpoints (46 total).

### 1. `auth-service` — 9 Endpoints (`A1`–`A9`)

| ID | Method | Endpoint | Access Role | Description |
| :--- | :--- | :--- | :--- | :--- |
| **A1** | `POST` | `/api/auth/register` | Public | Register a new `CUSTOMER` or `MANAGER` account (`ADMIN` self-registration blocked). |
| **A2** | `POST` | `/api/auth/login` | Public | Authenticate credentials and return JWT token + user profile. |
| **A3** | `GET` | `/api/auth/me` | Authenticated | Fetch currently authenticated user's details from JWT. |
| **A4** | `POST` | `/api/auth/logout` | Authenticated | Stateless logout confirmation endpoint. |
| **A5** | `GET` | `/api/users/me` | Authenticated | Read own user profile details. |
| **A6** | `PATCH` | `/api/users/me` | Authenticated | Update allowed profile fields (`name`, `phone`). |
| **A7** | `GET` | `/api/admin/users` | `ADMIN` | List all users with optional `?search=` (name/email) and `?role=` filters. |
| **A8** | `GET` | `/api/internal/users/{userId}` | Internal (Feign) | Fetch user summary by ID for booking enrichment. |
| **A9** | `GET` | `/api/internal/users/count` | Internal (Feign) | Return total registered user count for Admin Dashboard. |

### 2. `venue-service` — 24 Endpoints (`V1`–`V24`)

| ID | Method | Endpoint | Access Role | Description |
| :--- | :--- | :--- | :--- | :--- |
| **V1** | `GET` | `/api/sports` | Public | List all available sports sorted alphabetically. |
| **V2** | `GET` | `/api/venues` | Public | Search & filter `APPROVED` venues (`?city=`, `?sportId=`, `?search=`). |
| **V3** | `GET` | `/api/venues/{venueId}` | Public | Get full details, rules, starting price, and operating hours of an `APPROVED` venue. |
| **V4** | `GET` | `/api/venues/{venueId}/resources` | Public | List active bookable courts/grounds/turfs for an `APPROVED` venue. |
| **V5** | `POST` | `/api/manager/venues` | `MANAGER` | Create a new venue (`PENDING` status) and auto-initialize 7-day operating hours. |
| **V6** | `GET` | `/api/manager/venues` | `MANAGER` | List all venues owned by the logged-in manager. |
| **V7** | `PUT` | `/api/manager/venues/{venueId}` | `MANAGER` | Update owned venue details (resets `REJECTED` status back to `PENDING`). |
| **V8** | `PUT` | `/api/manager/venues/{venueId}/operating-hours` | `MANAGER` | Save custom 7-day weekly opening/closing hours and closed days. |
| **V9** | `GET` | `/api/manager/venues/{venueId}/resources` | `MANAGER` | List all resources (active and inactive) for an owned venue. |
| **V10** | `POST` | `/api/manager/venues/{venueId}/resources` | `MANAGER` | Add a court/ground/lane/turf/table with capacity, hourly price, and slot duration. |
| **V11** | `PUT` | `/api/manager/resources/{resourceId}` | `MANAGER` | Update an owned resource's sport, pricing, capacity, or slot duration. |
| **V12** | `PATCH` | `/api/manager/resources/{resourceId}/toggle-active` | `MANAGER` | Activate or deactivate a resource for booking. |
| **V13** | `GET` | `/api/admin/venues` | `ADMIN` | List all venues across the platform with optional `?status=` filter. |
| **V14** | `PATCH` | `/api/admin/venues/{venueId}/approve` | `ADMIN` | Approve a venue so it becomes publicly visible and bookable. |
| **V15** | `PATCH` | `/api/admin/venues/{venueId}/reject` | `ADMIN` | Reject a venue submission with an optional rejection reason. |
| **V16** | `PATCH` | `/api/admin/venues/{venueId}/suspend` | `ADMIN` | Suspend an existing venue from public listings and new bookings. |
| **V17** | `GET` | `/api/internal/resources/{resourceId}` | Internal (Feign) | Provide resource, parent venue status, and weekly schedule to `booking-service`. |
| **V18** | `GET` | `/api/internal/venues/manager/{managerId}` | Internal (Feign) | Return owned venue IDs and names for manager authorization checks. |
| **V19** | `GET` | `/api/internal/venues/stats` | Internal (Feign) | Return `pendingVenues`, `approvedVenues`, and `totalVenues` counts. |
| **V20** | `GET` | `/api/venues/{venueId}/image` | Public | Read uploaded image of an approved venue. |
| **V21** | `POST` | `/api/manager/venues/{venueId}/image` | `MANAGER` | Upload or replace owned venue image (multipart `file`). |
| **V22** | `GET` | `/api/manager/venues/{venueId}/image` | `MANAGER` | Preview owned venue image. |
| **V23** | `DELETE` | `/api/manager/venues/{venueId}/image` | `MANAGER` | Delete owned uploaded image. |
| **V24** | `GET` | `/api/admin/venues/{venueId}/image` | `ADMIN` | Preview uploaded image regardless of venue status. |

### 3. `booking-service` — 13 Endpoints (`B1`–`B13`)

| ID | Method | Endpoint | Access Role | Description |
| :--- | :--- | :--- | :--- | :--- |
| **B1** | `GET` | `/api/resources/{resourceId}/availability` | Public | Compute date-wise slots (`?date=YYYY-MM-DD`) with availability and pricing. |
| **B2** | `POST` | `/api/manager/resources/{resourceId}/blocked-periods` | `MANAGER` | Block a date/time range for maintenance (fails with `409` if booking exists). |
| **B3** | `GET` | `/api/manager/venues/{venueId}/blocked-periods` | `MANAGER` | List all maintenance/blocked periods for an owned venue. |
| **B4** | `DELETE` | `/api/manager/blocked-periods/{id}` | `MANAGER` | Delete a blocked period to reopen slots for booking. |
| **B5** | `POST` | `/api/bookings` | `CUSTOMER` | Create a confirmed booking using pessimistic locking and overlap validation. |
| **B6** | `GET` | `/api/bookings/my` | `CUSTOMER` | List customer's bookings filtered by `?filter=ALL\|UPCOMING\|PAST\|CANCELLED`. |
| **B7** | `GET` | `/api/bookings/{bookingId}` | Authenticated | View full booking details (enforces customer/manager ownership). |
| **B8** | `PATCH` | `/api/bookings/{bookingId}/cancel` | `CUSTOMER` / `MANAGER` | Cancel a confirmed booking (enforces 2-hour cutoff for customers). |
| **B9** | `GET` | `/api/manager/bookings` | `MANAGER` | View bookings across manager's venues (`?venueId=`, `?status=`, `?date=`). |
| **B10** | `PATCH` | `/api/manager/bookings/{bookingId}/status` | `MANAGER` | Mark a booking as `COMPLETED`, `NO_SHOW`, or `CANCELLED`. |
| **B11** | `GET` | `/api/admin/dashboard` | `ADMIN` | Aggregate platform KPIs and recent enriched bookings across all 3 services. |
| **B12** | `GET` | `/api/internal/bookings/venues/{venueId}/has-active` | Internal (Feign) | Boolean: venue has upcoming or ongoing confirmed bookings. |
| **B13** | `GET` | `/api/internal/bookings/resources/{resourceId}/has-active` | Internal (Feign) | Boolean: resource has upcoming or ongoing confirmed bookings. |

---

## Frontend Pages & API Integration Map (18 Pages)

The React 19 + Vite frontend (`http://localhost:5173`) organizes user journeys across **18 pages** protected by role-aware routing:

| # | Route Path | Page Name | Role Access | Backend APIs Consumed |
| :--- | :--- | :--- | :--- | :--- |
| **1** | `/` | **Home & Featured Arenas** | Public | V1, V2, V20 |
| **2** | `/venues` | **Browse & Filter Venues** | Public | V1, V2, V20 |
| **3** | `/venues/:venueId` | **Venue Details & Courts** | Public | V3, V4, V20 |
| **4** | `/venues/:venueId/availability` | **Slot Selection** | Public | V3, V4, B1, V20 |
| **5** | `/login` | **Sign In** | Public | A2 |
| **6** | `/register` | **Create Account** | Public | A1 |
| **7** | `/profile` | **My Account Profile** | Authenticated | A3, A5, A6 |
| **8** | `/bookings/review` | **Booking Review** | CUSTOMER | B5, V20 |
| **9** | `/bookings/success/:bookingId` | **Booking Confirmation & Receipt** | CUSTOMER | B7, V20 |
| **10** | `/my-bookings` | **My Bookings** | CUSTOMER | B6, B8 |
| **11** | `/manager/dashboard` | **Manager Dashboard** | MANAGER | V6, B9 |
| **12** | `/manager/venues` | **Create & Edit Venues** | MANAGER | V1, V5–V7, V21–V23 |
| **13** | `/manager/resources` | **Manage Courts & Pricing** | MANAGER | V1, V6, V9–V12 |
| **14** | `/manager/schedule` | **Operating Hours & Maintenance** | MANAGER | V6, V8, V9, B2–B4 |
| **15** | `/manager/bookings` | **Reservations & Attendance** | MANAGER | V6, B9, B10 |
| **16** | `/admin/dashboard` | **Admin Dashboard** | ADMIN | B11 |
| **17** | `/admin/venues/review` | **Venue Moderation** | ADMIN | V13–V16, V24 |
| **18** | `/admin/overview` | **Platform Overview & User Directory** | ADMIN | A7, B11 |

---

## Local Setup & Installation Guide

### Prerequisites
* **JDK 21 or 22** (Maven targets Java 21)
* **Maven 3.9+** (or included `./mvnw` wrapper)
* **MySQL Server 8.0+**
* **Node.js 20+ & npm** (for the React 19 + Vite frontend)

### Step 0: Clone the repository

```bash
git clone https://github.com/Anuragmishra12345/Slotify-APP.git
cd Slotify-APP
```

### Step 1: Create Isolated MySQL Databases
Open MySQL Workbench or your MySQL CLI and execute:

```sql
CREATE DATABASE IF NOT EXISTS slotify_auth_db;
CREATE DATABASE IF NOT EXISTS slotify_venue_db;
CREATE DATABASE IF NOT EXISTS slotify_booking_db;
```

### Step 2: Configure Environment Variables
Each backend service reads database credentials and JWT settings from `application.yml` using Spring Boot environment variable placeholders:

Generate two independent random secrets. Use the same JWT secret and internal key across all three domain services; never expose either to the frontend.

**Windows PowerShell (from the repository root):**

```powershell
function New-SlotifySecret {
    $rng = [System.Security.Cryptography.RandomNumberGenerator]::Create()
    $bytes = New-Object byte[] 32
    try { $rng.GetBytes($bytes); [Convert]::ToBase64String($bytes) }
    finally { $rng.Dispose() }
}
$env:DB_USERNAME = 'root'
$env:DB_PASSWORD = Read-Host 'MySQL password'
$env:JWT_SECRET = New-SlotifySecret
$env:INTERNAL_API_KEY = New-SlotifySecret
$env:ADMIN_EMAIL = Read-Host 'Admin email'
$env:ADMIN_PASSWORD = Read-Host 'Admin password'
$env:ADMIN_NAME = 'Platform Admin'
```

**Linux/macOS (Bash):**

```bash
export DB_USERNAME=root
read -rsp 'MySQL password: ' DB_PASSWORD; echo; export DB_PASSWORD
export JWT_SECRET="$(openssl rand -base64 32)"
export INTERNAL_API_KEY="$(openssl rand -base64 32)"
read -rp 'Admin email: ' ADMIN_EMAIL; export ADMIN_EMAIL
read -rsp 'Admin password: ' ADMIN_PASSWORD; echo; export ADMIN_PASSWORD
export ADMIN_NAME='Platform Admin'
```

| Variable | Required by | Purpose |
| --- | --- | --- |
| `DB_USERNAME`, `DB_PASSWORD` | Auth, Venue, Booking | MySQL credentials |
| `JWT_SECRET` | Auth, Venue, Booking | Shared Base64 signing key |
| `INTERNAL_API_KEY` | Auth, Venue, Booking | Shared internal authentication key |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Auth | Initial administrator credentials |
| `ADMIN_NAME` | Auth | Optional display name |
| `BOOKING_SERVICE_URL` | Venue | Optional, defaults to `http://localhost:8083` |
| `BOOKING_TIMEZONE` | Booking | Optional, defaults to `Asia/Kolkata` |
| `AUTH_DB_URL`, `VENUE_DB_URL`, `BOOKING_DB_URL` | Corresponding service | Optional JDBC URL overrides |
| `VITE_API_BASE_URL` | Frontend | Optional gateway URL, defaults to `http://localhost:8080` |

Environment variables are process-scoped. Start all services from processes inheriting these values, or copy the same values into each IntelliJ Run Configuration (Run → Edit Configurations → Environment variables). Do not regenerate keys separately for each service. Gateway needs no database credentials. Keep credentials outside version control.

### Step 3: Start All 4 Backend Microservices
Start each Spring Boot service in its own terminal (or via IntelliJ IDEA Run Configurations):

```bash
# Terminal 1: API Gateway (Port 8080)
cd backend/api-gateway && ./mvnw spring-boot:run

# Terminal 2: Auth Service (Port 8081)
cd backend/auth-service && ./mvnw spring-boot:run

# Terminal 3: Venue Service (Port 8082)
cd backend/venue-service && ./mvnw spring-boot:run

# Terminal 4: Booking Service (Port 8083)
cd backend/booking-service && ./mvnw spring-boot:run
```

On Windows use `.\mvnw.cmd spring-boot:run` in each service directory. In IntelliJ, select JDK 21 or 22, reload Maven, configure each application and start Auth, Venue, Booking, then Gateway. Wait for all four services to finish startup before using the frontend.

### Step 4: Start the React 19 + Vite Frontend
```bash
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser. All frontend API calls route automatically to `http://localhost:8080`.

---

## Default Seeded Data & Admin Access

On first startup, the backend automatically seeds baseline reference data:

* **Platform Admin (`AdminSeeder` in `auth-service`):**
    * Email and password are configured using `ADMIN_EMAIL` and `ADMIN_PASSWORD`.
    * Role: `ADMIN`. Public registration cannot create administrators.
    * Seeding creates the account if absent; changing environment variables does not reset an existing account's password. Use a fresh local database only when data loss is acceptable.
* **Default Sports Catalog (`SportSeeder` in `venue-service`):**
    * `Badminton`, `Football`, `Tennis`, `Cricket`, `Basketball`, `Swimming`, `Table Tennis`

---

## Running Unit Tests

Each domain microservice includes a **JUnit 5 + Mockito** unit test suite covering business logic, authorization rules, overlap calculations, double-booking conflict prevention, and cancellation cutoff enforcement:

```bash
# Run AuthService unit tests (registration, duplicate email, admin self-register block, login)
cd backend/auth-service && ./mvnw test

# Run VenueService & ResourceService unit tests (venue creation, 7-day schedule, ownership checks, approval)
cd backend/venue-service && ./mvnw test

# Run AvailabilityService & BookingService unit tests (overlap math, pessimistic booking, 409 conflict, 2h cutoff)
cd backend/booking-service && ./mvnw test
```

For Windows, run `.\mvnw.cmd test` from each service directory. Include Gateway compilation/tests as well. Context tests may require MySQL and the configured environment variables. Existing unit tests may need constructor/mock updates for newly introduced dependencies; passing tests have not been confirmed for the final version.

## How to Use Sports Slotify

### 1. Venue Manager — create a bookable facility

1. Open `http://localhost:5173`, select Register and create a Manager account.
2. Sign in and open **Manage Venues** from the manager dashboard.
3. Create a venue with name, city, address, description, sports, rules and default opening/closing times. Optionally add a map link and upload a JPEG, PNG or WebP cover image (up to 5 MB), or supply an external image URL.
4. Save the venue. It starts as `PENDING`; it will not appear in public search until approved. If image upload fails after saving, retry the image operation on the existing venue.
5. Open **Resources** (`/manager/resources`), select your venue and add a court, turf, ground or other supported resource. Set sport, type, capacity, hourly price and slot duration. Keep it active for booking.
6. Open **Schedule** (`/manager/schedule`) to customize weekly hours and closed days. Add maintenance blocks for future intervals when needed; conflicting confirmed bookings prevent blocking.
7. Wait for admin approval. If rejected, read the reason, edit the venue and save to resubmit it.
8. Use **Bookings** (`/manager/bookings`) to inspect reservations by venue, date and status. Cancel before the start or mark completed/no-show after the end. Use the dashboard to monitor activity.

### 2. Platform Admin — approve and monitor venues

1. Sign out of the manager account (or use a separate browser profile). Sign in using the configured seeded admin email and password.
2. Open **Venue Review** (`/admin/venues/review`), filter pending venues and inspect their details and uploaded cover images.
3. Approve a valid venue to make it public. Reject incomplete submissions with a reason. Suspend a venue when appropriate; existing upcoming/ongoing confirmed bookings must first be resolved under the current policy.
4. Open **Admin Dashboard** (`/admin/dashboard`) to inspect platform metrics and recent bookings, and **Overview** (`/admin/overview`) to inspect the user directory and available filters.

### 3. Customer — discover, book and manage reservations

1. Register a Customer account and sign in (public browsing is also available without signing in).
2. Search for the approved venue by city, sport or keyword. Open its details and select an active resource.
3. Choose a future date and an available slot. Past, booked and maintenance-blocked slots cannot be reserved.
4. Proceed to booking review, verify the resource, date, time and price, and confirm. The server validates availability again and calculates the final amount.
5. View the confirmation and booking reference (`SLT-...`). Open **My Bookings** (`/my-bookings`) to view upcoming, past or cancelled reservations and receipts.
6. Cancel a confirmed reservation before its start and at least two hours in advance (default policy). Update your name/phone under Profile and sign out when finished.

The booking amount is calculated by the application; no payment gateway or online payment collection is documented.

### Example end-to-end demonstration

Create a badminton venue in Bhopal as a manager, set hours to 06:00–22:00, add an active court at ₹600/hour with 60-minute slots, and upload a cover image. Approve the venue as admin. As a customer, choose an available future one-hour slot and confirm the ₹600 booking. Verify the same slot is unavailable to another customer, the manager can see the reservation, and the admin dashboard reflects the booking. Attempt to deactivate the court while the reservation is active; expect a conflict. Cancel before the cutoff and check availability again.

## Verification and Troubleshooting

### Build and acceptance checklist

From each backend service directory run `./mvnw clean test` (Windows: `.\mvnw.cmd clean test`). From `frontend` run `npm install` and `npm run build`. Use `npm run dev` for the normal local UI.

| Test | Expected result |
| --- | --- |
| Customer, manager and admin login | Correct role access and dashboard |
| Unauthorized role or other manager's venue | Access denied |
| Internal request without correct key | Rejected; gateway does not expose internal routes |
| Pending venue public search / image | Not publicly available |
| Upload, replace, restart and delete image | Image persists in MySQL; replacement retains one row; delete removes uploaded image |
| Invalid/oversized upload | Rejected; maximum 5 MB |
| Two simultaneous bookings for same resource and interval | One succeeds, other conflicts |
| Adjacent non-overlapping slots | Both can succeed |
| Booking versus overlapping maintenance block | Only one succeeds |
| Cancellation at cutoff / after cutoff | Allowed at exact cutoff; rejected after it |
| Complete/no-show before end | Rejected |
| Incompatible change with confirmed future booking | `409 Conflict` |
| Booking Service unavailable during protected change | `503 Service Unavailable` |
| Frontend production build and mobile layout | Build succeeds and role workflows remain usable |

These are expected acceptance criteria, not recorded test results. Run concurrency checks against real MySQL with independent requests, not only mocks.

### Common issues

| Issue | What to check |
| --- | --- |
| Database connection failed | MySQL running, database names, JDBC URL and credentials |
| JWT rejected | Same Base64 JWT secret in all three services; sign in again after rotation |
| Internal calls fail | Same internal API key, correct Feign URL, service running |
| Venue not visible | Admin approval, active resources and applicable search filters |
| Image upload fails | MIME/signature, 5 MB limit, multipart `file`, MySQL `max_allowed_packet` large enough |
| Browser network/CORS error | Gateway on 8080, frontend on 5173, gateway CORS configuration |
| Port already in use | Stop conflicting process or coordinate port/URL configuration |
| Booking timed out | Check My Bookings before retrying to avoid ambiguous duplicate attempts |
| Admin cannot sign in | Check seeded account and Auth Service logs; environment changes do not reset existing passwords |

## Deployment and Security Notes

* Keep the gateway as the public API entry point; restrict direct access to domain service ports and databases. Use HTTPS and private service networking in deployed environments.
* Configure the frontend gateway URL at build time and configure gateway CORS for the deployed frontend origin. Serve the Vite `dist/` directory with SPA fallback routing.
* Use strong independent secrets, least-privilege database accounts, backups and controlled schema migrations for production. Never commit real credentials, `.env` files containing secrets, IDE workspace settings, database dumps, `node_modules` or build outputs. Rotate any previously exposed credentials.
* The current architecture uses shared internal authentication and browser JWT storage; production hardening may require stronger service identity and token/session controls. Cross-service validation is not a distributed transaction.
* Before publishing, verify the final code, build results, endpoint inventory and all role workflows. This README is a local setup and usage guide, not a claim of production readiness.


## Project purpose and development journey

Sports Slotify addresses the difficulty of finding sports facilities and coordinating reservations without conflicting bookings. Its scope is discovery, venue administration, scheduling and reservation management; it does not implement payment processing. The amount on a receipt is the calculated booking fee, not proof of payment.

The implementation evolved from the core registration, venue and booking workflows to independent services, JWT role checks, internal API authentication, deterministic time handling, resource-level database locks, booking lifecycle validation, cross-service configuration checks, MySQL cover-image storage and frontend reliability improvements. This is a description of the development stages, not a claim that each stage has passed integration testing.

## Database design and entity relationships

| Database | Table | Purpose and important fields |
|---|---|---|
| Auth | users | ID, name, unique email, phone, password hash, role, active flag, creation time |
| Venue | sports | Sport ID, name, icon |
| Venue | venues | Manager ID, name, address, city, description, map/image URLs, rules, status, rejection reason, default hours |
| Venue | venue_sports | Many-to-many association between venues and sports |
| Venue | operating_hours | Venue ID, day of week, opening/closing times, closed flag; one row per venue/day |
| Venue | resources | Venue and sport IDs, name, type, capacity, hourly price, duration, active flag |
| Venue | venue_images | Unique venue ID, filename, MIME type, byte size, LONGBLOB bytes, upload timestamp |
| Booking | bookings | Customer, venue and resource IDs, reference, names, start/end, amount, status, creation time |
| Booking | blocked_periods | Resource/venue IDs, resource name, start/end, reason |
| Booking | resource_locks | Resource ID primary key, last update timestamp; coordination row |

```mermaid
erDiagram
    VENUES ||--o{ OPERATING_HOURS : schedules
    VENUES ||--o{ RESOURCES : contains
    SPORTS ||--o{ RESOURCES : categorizes
    VENUES ||--o{ VENUE_SPORTS : supports
    SPORTS ||--o{ VENUE_SPORTS : maps
    VENUES ||--o| VENUE_IMAGES : cover
```

User IDs in venue and booking records and resource IDs in booking records are logical cross-service references, not cross-database foreign keys. Booking snapshots preserve historical names and amounts. The service owning a database is responsible for its writes.

## Detailed implementation walkthrough

### Backend layers

Controllers translate HTTP requests into service calls; DTOs define request and response contracts; services enforce business rules and transactions; repositories perform JPA queries and locking; entities map database rows; security filters authenticate requests; exception handlers translate domain exceptions into HTTP responses. Lombok generates boilerplate including required-argument constructors. Feign clients communicate across service boundaries rather than reading another service's database.

### Authentication and authorization

Registration validates input, rejects duplicate emails and public ADMIN registration, hashes the password with BCrypt and returns a signed JWT and user DTO. Login verifies the stored hash and account state. Downstream services validate the shared JWT signature and role. Ownership checks additionally restrict managers to their own venues and customers to their own bookings. Logout clears client state; stateless logout does not revoke an already issued token. Internal endpoints require the separate X-Internal-API-Key credential and are not intended to be routed publicly. Keep both credentials server-side, use TLS in deployment and rotate leaked secrets.

### Availability and booking algorithm

1. Fetch resource, parent venue and weekly hours through Feign. Require an approved venue and active resource.
2. Select the requested day's hours, falling back to defaults where appropriate. A closed day produces no bookable slots.
3. Advance a LocalDateTime cursor by the resource duration while the slot end is within closing time. Evaluate past time, maintenance and confirmed bookings.
4. On booking submission, validate same-day interval, minute precision, positive duration, alignment to opening time and future start. Do not trust client price.
5. Within a READ_COMMITTED transaction initialize the resource lock row with an upsert, then acquire its pessimistic write lock. Recheck time and overlapping confirmed bookings and maintenance. Persist only if valid.
6. Calculate amount = hourly price × minutes / 60, rounded to two decimals. Generate the booking reference and commit.

Example: 06:00–22:00 with 60-minute slots yields 16 candidate intervals. At ₹500/hour, 18:00–19:00 costs ₹500. An existing 18:00–19:00 booking conflicts with 18:30–19:30 but not 19:00–20:00. The overlap predicate is `aStart < bEnd && aEnd > bStart`. Maintenance creation uses the same resource lock. Booking status changes use a separate booking-row lock. These mechanisms are designed to serialize conflicting writes; actual MySQL concurrency must be tested.

### Lifecycle and cross-service consistency

CONFIRMED may transition to CANCELLED before start (customer cutoff two hours, equality permitted), or COMPLETED/NO_SHOW after the end by the owning manager. Terminal states cannot be changed. Venue configuration checks call Booking Service for confirmed bookings whose end is after now. Resource sport/type/capacity/duration changes and deactivation, venue location/sport/hours changes and rejection/suspension are blocked when relevant active bookings exist. Price and descriptive edits remain allowed. A failed booking verification rejects the protected change with 503. This is a precheck, not a distributed transaction: simultaneous new booking and venue modification can still race.

### Image persistence and preview

Manager creates a venue, then uploads multipart field `file` (JPEG/PNG/WebP, maximum 5 MB). The service validates size and file signatures, locks the venue, saves or replaces its single image row, and sets `/api/venues/{id}/image`. Public preview requires APPROVED; manager preview requires ownership; admin preview accepts all venue statuses. Protected previews use Axios Blob responses and temporary object URLs, which are revoked when no longer needed. Delete removes the image row and clears the generated URL when applicable. External URLs are also supported; switching to an external URL relies on the frontend's follow-up deletion, so a failed deletion can leave an unused BLOB. Signature checks are not full image decoding.

**Known archive discrepancy:** `adminApi.js` in the ZIP lacks `getAdminVenueImage`. The subsequent correction adds a GET to `/api/admin/venues/${venueId}/image` with `responseType: 'blob'`, an image Accept header and forwarded request configuration. Verify that this correction is present locally.

### Frontend implementation

React Router separates public, authenticated and role-restricted routes. AuthContext manages persisted session data and restoration; Axios attaches JWT, handles errors and supports cancellation. The venue, booking, auth and admin API modules encapsulate endpoint calls. Shared VenueImage handles protected previews and fallback rendering. dateTime utilities interpret naive booking timestamps in Asia/Kolkata; imageUtils validates file size/type and resolves generated image paths. Booking review submits resource ID and start/end, while the backend determines the fee. UI loading, error and empty states support the role dashboards. A timeout is ambiguous: check existing bookings before resubmitting.

## JUnit and Mockito — detailed test inventory

**Source audit: 8 Java test files, 31 declared `@Test` methods: 27 Mockito unit tests and 4 Spring Boot context smoke tests.** No Surefire reports were present in the archive. These are implemented test counts, not passed test counts.

| Module | Test file | Tests | Type |
|---|---|---:|---|
| Gateway | ApiGatewayApplicationTests.java | 1 | Context |
| Auth | AuthServiceApplicationTests.java | 1 | Context |
| Auth | AuthServiceTest.java | 5 | Mockito |
| Venue | VenueServiceApplicationTests.java | 1 | Context |
| Venue | VenueAndResourceServiceTest.java | 5 | Mockito |
| Booking | BookingServiceApplicationTests.java | 1 | Context |
| Booking | AvailabilityAndBookingServiceTest.java | 15 | Mockito |
| Booking | ResourceLockServiceTest.java | 2 | Mockito |
| Total | 8 files | 31 | 27 unit + 4 context |

### How the test framework works

JUnit Jupiter discovers `@Test` methods and runs `@BeforeEach` before each test. `@ExtendWith(MockitoExtension.class)` initializes mocks. `@Mock` substitutes repositories, Feign clients or security collaborators; `@InjectMocks` constructs the service under test where used. `when(...).thenReturn(...)` supplies controlled responses, `thenAnswer` simulates persistence, `assertEquals` and `assertTrue` check results, `assertThrows` checks failure paths, `verify` and `never` check interactions, and `inOrder` checks call order. The booking tests manually construct services with a fixed Clock (2026-12-02 10:00 IST) and set the two-hour cutoff via ReflectionTestUtils. Mock tests do not connect to MySQL or other running services. Context tests use `@SpringBootTest` to attempt application startup and require appropriate environment configuration.

### ApiGatewayApplicationTests.java — 1 test(s)

| Test method | What it verifies |
|---|---|
| `contextLoads` | Spring application context can initialize; no explicit business assertions. |

### AuthServiceApplicationTests.java — 1 test(s)

| Test method | What it verifies |
|---|---|
| `contextLoads` | Spring application context can initialize; no explicit business assertions. |

### AuthServiceTest.java — 5 test(s)

| Test method | What it verifies |
|---|---|
| `register_ValidCustomer_ReturnsTokenAndUser` | Valid customer registration returns mocked JWT and customer DTO; verifies save. |
| `register_DuplicateEmail_ThrowsConflict` | Duplicate email throws 409; verifies no save. |
| `register_AdminRole_ThrowsBadRequest` | ADMIN self-registration throws 400. |
| `login_ValidCredentials_ReturnsToken` | Valid credentials return mocked admin JWT and role. |
| `login_WrongPassword_ThrowsUnauthorized` | Wrong password throws 401. |

### AvailabilityAndBookingServiceTest.java — 15 test(s)

| Test method | What it verifies |
|---|---|
| `overlapCheck_OverlappingAndBackToBack_BehavesCorrectly` | Overlapping intervals conflict; adjacent intervals do not. |
| `createBooking_ValidSlot_ReturnsConfirmedBooking` | Valid slot creates confirmed booking. |
| `createBooking_SlotAlreadyBooked_ThrowsConflict` | Existing booking conflict throws 409. |
| `cancelBooking_WithinTwoHourCutoff_ThrowsBadRequest` | Customer cancellation within two hours throws 400. |
| `availability_LateClosingTime_GeneratesCorrectSlots` | Late closing time produces correct slots. |
| `createBooking_InvalidSlotAlignment_ThrowsBadRequest` | Misaligned slot rejected with 400. |
| `createBooking_InvalidSeconds_ThrowsBadRequest` | Nonzero seconds rejected with 400. |
| `createBooking_AcquiresLockBeforeConflictChecks` | Resource lock acquired before conflict checks. |
| `cancelBooking_ExactlyTwoHoursBeforeStart_Succeeds` | Exactly two hours before start cancellation succeeds. |
| `updateBookingStatus_FutureBookingCannotBeCompleted` | Future booking cannot be completed. |
| `updateBookingStatus_CancelledBookingCannotBeModified` | Cancelled booking cannot be modified. |
| `updateBookingStatus_OngoingBookingCannotBeMarkedNoShow` | Ongoing booking cannot be marked no-show. |
| `cancelBooking_ManagerCannotCancelStartedBooking` | Manager cannot cancel started booking. |
| `updateBookingStatus_EndedBookingCanBeCompleted` | Ended booking can be completed. |
| `updateBookingStatus_EndedBookingCanBeMarkedNoShow` | Ended booking can be marked no-show. |

### BookingServiceApplicationTests.java — 1 test(s)

| Test method | What it verifies |
|---|---|
| `contextLoads` | Spring application context can initialize; no explicit business assertions. |

### ResourceLockServiceTest.java — 2 test(s)

| Test method | What it verifies |
|---|---|
| `acquireResourceLock_InitializesAndLocksResource` | Verifies initializeLock precedes findByIdForUpdate using inOrder. |
| `acquireResourceLock_MissingLock_ThrowsException` | Missing lock after initialization throws IllegalStateException. |

### VenueAndResourceServiceTest.java — 5 test(s)

| Test method | What it verifies |
|---|---|
| `createVenue_ValidRequest_SavesAsPendingWith7DayHours` | Valid venue starts PENDING with seven operating-hour records. |
| `updateVenue_DifferentManager_ThrowsForbidden` | Different manager update must throw 403. |
| `getPublicVenue_PendingStatus_ThrowsNotFound` | Pending venue public lookup returns 404. |
| `approveVenue_ValidId_ChangesStatusToApproved` | Approval changes status to APPROVED. |
| `addResource_OwnerManager_CreatesActiveResource` | Owner creates active resource with expected ID and name. |

### VenueServiceApplicationTests.java — 1 test(s)

| Test method | What it verifies |
|---|---|
| `contextLoads` | Spring application context can initialize; no explicit business assertions. |

### Test suite blocker found during source inspection

`VenueAndResourceServiceTest` constructs ResourceService with four arguments, but the current service has five required dependencies. Add a `@Mock BookingValidationService bookingValidationService` and pass it as the fifth constructor argument. Also mock `VenueImageRepository` for the injected VenueService. The ownership-update and approval tests must stub `venueRepository.findByIdForUpdate(10L)` rather than `findById(10L)`, because the updated service uses a pessimistic venue lookup. Keep other stubs unchanged where the actual method still uses findById. These are test maintenance fixes, not new application features. Until corrected, Maven test compilation is expected to fail for Venue Service.

### Running and interpreting tests

From each backend module run `./mvnw test` (Windows: `.\mvnw.cmd test`). To run only the booking unit suites use `.\mvnw.cmd "-Dtest=AvailabilityAndBookingServiceTest,ResourceLockServiceTest" test`. For Auth use `-Dtest=AuthServiceTest`; for Venue use `-Dtest=VenueAndResourceServiceTest` after correcting the test. Context tests need configured databases and secrets. Inspect `target/surefire-reports` for actual counts of tests, failures, errors and skipped cases. A successful unit suite does not prove SQL locking, real JWT signatures, HTTP routing or browser behavior. No coverage percentage is available.

### Remaining verification matrix (manual/integration; not counted as existing tests)

| Scenario | Expected result |
|---|---|
| Two simultaneous overlapping bookings for same resource | One success, one 409 |
| Adjacent slots or different resources | Both succeed if otherwise valid |
| Booking versus maintenance race | Only one overlapping write succeeds |
| Internal endpoint missing/wrong key | Rejected; correct key accepted |
| Manager accessing another manager's venue | Forbidden |
| Pending venue image public/manager/admin | Public 404; owner and admin 200 |
| Invalid image type or oversized file | 400/415 or 413 as applicable |
| Replace image, restart service, delete | One image row; persists across restart; delete removes it |
| Protected resource or schedule change with confirmed booking | 409 |
| Booking service unavailable during protected edit | 503 |
| Browser customer, manager, admin journeys | Correct routing, data, error handling and images |
| Frontend npm run build | Successful production bundle |

## Final scope and limitations

The project is a local-development sports reservation system, not a certified production deployment. No payment gateway, distributed transaction coordinator, or automated browser suite is claimed. The test inventory does not include dedicated image upload, internal filter, cross-service validation or frontend test classes. Keep secrets out of source and IDE workspace files, avoid committing node_modules and target directories, and verify the latest local build before publishing. The documentation changes do not modify application code.
