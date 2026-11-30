# Sports Slotify (`Slotify-APP`)

**Sports Slotify** is a full-stack, microservices-based sports venue discovery and real-time court/ground slot booking platform built with **Java 22, Spring Boot, Spring Cloud Gateway, OpenFeign, Spring Security (JWT), MySQL 8**, and **React 19 + Vite**.

It enables **Customers** to discover approved sports arenas, inspect real-time date-wise slot availability, and book courts/grounds without double-booking conflicts; **Venue Managers** to register facilities, configure 7-day operating schedules, manage courts/turfs and pricing, block maintenance windows, and track reservations; and **Platform Admins** to moderate venue listings, inspect user directories, and monitor cross-service platform metrics.

---

## Table of Contents

1. [System Architecture](#system-architecture)
2. [Core Features & Business Rules](#core-features--business-rules)
3. [Technology Stack](#technology-stack)
4. [Project Directory Structure](#project-directory-structure)
5. [How Everything Works Under the Hood](#how-everything-works-under-the-hood)
6. [Complete Backend REST API Reference (39 Endpoints)](#complete-backend-rest-api-reference-39-endpoints)
7. [Frontend Pages & API Integration Map (17 Pages)](#frontend-pages--api-integration-map-17-pages)
8. [Local Setup & Installation Guide](#local-setup--installation-guide)
9. [Default Seeded Data & Test Credentials](#default-seeded-data--test-credentials)
10. [Running Unit Tests](#running-unit-tests)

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

### 2. Zero Double-Booking Concurrency Protection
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
* Venue Managers are exempt from the 2-hour window for their own venues so they can handle on-site cancellations or weather disruptions.

---

## Technology Stack

### Backend
* **Language & Runtime:** Java 22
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
│   │       │   │   ├── security/                 # AuthenticatedUser, JwtAuthenticationFilter, JwtService, SecurityConfig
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
│   │       │   │   ├── config/SportSeeder.java
│   │       │   │   ├── controller/
│   │       │   │   │   ├── PublicVenueController.java
│   │       │   │   │   ├── ManagerVenueController.java
│   │       │   │   │   ├── AdminVenueController.java
│   │       │   │   │   └── InternalVenueController.java
│   │       │   │   ├── dto/                      # VenueRequest/Response, ResourceRequest/Response, OperatingHourDto, Internal DTOs
│   │       │   │   ├── entity/                   # Sport, Venue, VenueStatus, Resource, ResourceType, OperatingHour
│   │       │   │   ├── exception/                # ApiException, GlobalExceptionHandler
│   │       │   │   ├── repository/               # SportRepository, VenueRepository, ResourceRepository, OperatingHourRepository
│   │       │   │   ├── security/                 # AuthenticatedUser, JwtAuthenticationFilter, JwtService, SecurityConfig
│   │       │   │   └── service/                  # VenueService, ResourceService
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
│           │   │   ├── client/                   # AuthServiceClient, VenueServiceClient (OpenFeign)
│           │   │   ├── controller/
│           │   │   │   ├── AvailabilityController.java
│           │   │   │   ├── BookingController.java
│           │   │   │   ├── ManagerBookingController.java
│           │   │   │   └── AdminDashboardController.java
│           │   │   ├── dto/                      # AvailabilityResponse, SlotDto, CreateBookingRequest, BookingResponse, AdminDashboardResponse
│           │   │   ├── entity/                   # Booking, BookingStatus, BlockedPeriod, ResourceLock
│           │   │   ├── exception/                # ApiException, GlobalExceptionHandler
│           │   │   ├── repository/               # BookingRepository, BlockedPeriodRepository, ResourceLockRepository
│           │   │   ├── security/                 # AuthenticatedUser, JwtAuthenticationFilter, JwtService, SecurityConfig
│           │   │   └── service/                  # AvailabilityService, BookingService, BlockedPeriodService, AdminDashboardService
│           │   └── resources/application.yml
│           └── test/java/com/anurag/booking_service/
│               └── AvailabilityAndBookingServiceTest.java
│
└── frontend/                                     # React 19 + Vite (Port 5173)
    ├── index.html
    ├── package.json
    ├── vite.config.js
    └── src/
        ├── api/                                  # Axios instance & domain API modules (authApi, venueApi, bookingApi)
        ├── components/                           # Navbar, Footer, ProtectedRoute, SlotGrid, StatusBadge
        ├── context/                              # AuthContext (JWT persistence, user state, login/logout)
        ├── pages/                                # All 17 Public, Customer, Manager & Admin pages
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

3. **CORS Architecture:**
    * CORS is configured exclusively in `api-gateway` (`http://localhost:5173`) and explicitly disabled (`cors.disable()`) in `auth-service`, `venue-service`, and `booking-service` to prevent duplicate `Access-Control-Allow-Origin` response headers.

---

## Complete Backend REST API Reference (39 Endpoints)

All public and role-protected endpoints are accessed through **`http://localhost:8080`**. Internal endpoints (`/api/internal/**`) are used for service-to-service OpenFeign communication.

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

### 2. `venue-service` — 19 Endpoints (`V1`–`V19`)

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

### 3. `booking-service` — 11 Endpoints (`B1`–`B11`)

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

---

## Frontend Pages & API Integration Map (17 Pages)

The React 19 + Vite frontend (`http://localhost:5173`) organizes user journeys across **17 pages** protected by role-aware routing:

| # | Route Path | Page Name | Role Access | Backend APIs Consumed |
| :--- | :--- | :--- | :--- | :--- |
| **1** | `/` | **Home & Featured Arenas** | Public | `V1`, `V2` |
| **2** | `/venues` | **Browse & Filter Venues** | Public | `V1`, `V2` |
| **3** | `/venues/:venueId` | **Venue Details & Courts** | Public | `V3`, `V4` |
| **4** | `/venues/:venueId/resources/:resourceId` | **Slot Availability & Booking Checkout** | Public / `CUSTOMER` | `V3`, `V4`, `B1`, `B5` |
| **5** | `/login` | **Sign In** | Public | `A2` |
| **6** | `/register` | **Create Account (`CUSTOMER` / `MANAGER`)** | Public | `A1` |
| **7** | `/profile` | **My Account Profile** | Authenticated | `A3`, `A5`, `A6` |
| **8** | `/bookings` | **My Bookings (`ALL` / `UPCOMING` / `PAST` / `CANCELLED`)** | `CUSTOMER` | `B6`, `B8` |
| **9** | `/bookings/:bookingId` | **Booking Confirmation & Receipt** | `CUSTOMER` | `B7`, `B8` |
| **10** | `/manager/venues` | **Manager Dashboard & Venue Portfolio** | `MANAGER` | `V6`, `B9` |
| **11** | `/manager/venues/new` | **Register New Sports Venue** | `MANAGER` | `V1`, `V5` |
| **12** | `/manager/venues/:venueId/edit` | **Edit Venue & 7-Day Operating Hours** | `MANAGER` | `V1`, `V6`, `V7`, `V8` |
| **13** | `/manager/venues/:venueId/resources` | **Manage Courts, Pricing & Availability** | `MANAGER` | `V1`, `V9`, `V10`, `V11`, `V12` |
| **14** | `/manager/venues/:venueId/blocks` | **Maintenance & Schedule Blocking** | `MANAGER` | `V9`, `B2`, `B3`, `B4` |
| **15** | `/manager/bookings` | **Venue Reservations & Attendance** | `MANAGER` | `V6`, `B9`, `B10`, `B8` |
| **16** | `/admin/dashboard` | **Platform Admin Control Center** | `ADMIN` | `B11` |
| **17** | `/admin/venues` & `/admin/users` | **Venue Moderation Queue & User Directory** | `ADMIN` | `V13`, `V14`, `V15`, `V16`, `A7` |

---

## Local Setup & Installation Guide

### Prerequisites
* **Java Development Kit (JDK) 22** (or JDK 17+)
* **Maven 3.9+** (or included `./mvnw` wrapper)
* **MySQL Server 8.0+**
* **Node.js 20+ & npm** (for the React 19 + Vite frontend)

### Step 1: Create Isolated MySQL Databases
Open MySQL Workbench or your MySQL CLI and execute:

```sql
CREATE DATABASE IF NOT EXISTS slotify_auth_db;
CREATE DATABASE IF NOT EXISTS slotify_venue_db;
CREATE DATABASE IF NOT EXISTS slotify_booking_db;
```

### Step 2: Configure Environment Variables
Each backend service reads database credentials and JWT settings from `application.yml` using Spring Boot environment variable placeholders:

```bash
export DB_USERNAME=root
export DB_PASSWORD=your_mysql_password
export JWT_SECRET=U2xvdGlmeVN1cGVyU2VjcmV0S2V5Rm9ySldUU2lnbmluZzIwMjZNaWNyb3NlcnZpY2Vz
```
*(In IntelliJ IDEA, add `DB_PASSWORD=your_mysql_password` under **Run $\rightarrow$ Edit Configurations $\rightarrow$ Environment variables** for `AuthServiceApplication`, `VenueServiceApplication`, and `BookingServiceApplication`.)*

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

### Step 4: Start the React 19 + Vite Frontend
```bash
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser. All frontend API calls route automatically to `http://localhost:8080`.

---

## Default Seeded Data & Test Credentials

On first startup, the backend automatically seeds baseline reference data:

* **Default Platform Admin (`AdminSeeder` in `auth-service`):**
    * **Email:** `admin@slotify.com`
    * **Password:** `Admin@123`
    * **Role:** `ADMIN`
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