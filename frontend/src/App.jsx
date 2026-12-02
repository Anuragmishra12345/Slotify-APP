import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import Navbar from './components/layout/Navbar';
import Footer from './components/layout/Footer';
import ProtectedRoute from './routes/ProtectedRoute';
import RoleRoute from './routes/RoleRoute';

// Public Pages (1 - 4)
import HomePage from './pages/public/HomePage';
import VenueResultsPage from './pages/public/VenueResultsPage';
import VenueDetailsPage from './pages/public/VenueDetailsPage';
import SlotSelectionPage from './pages/public/SlotSelectionPage';

// Auth Pages (8a - 8b)
import LoginPage from './pages/auth/LoginPage';
import RegisterPage from './pages/auth/RegisterPage';

// Customer & Shared Authenticated Pages (5, 6, 7, 9)
import BookingReviewPage from './pages/customer/BookingReviewPage';
import BookingSuccessPage from './pages/customer/BookingSuccessPage';
import MyBookingsPage from './pages/customer/MyBookingsPage';
import ProfilePage from './pages/customer/ProfilePage';

// Manager Pages (10 - 14)
import ManagerDashboardPage from './pages/manager/ManagerDashboardPage';
import VenueManagementPage from './pages/manager/VenueManagementPage';
import ResourceManagementPage from './pages/manager/ResourceManagementPage';
import ScheduleManagementPage from './pages/manager/ScheduleManagementPage';
import ManagerBookingsPage from './pages/manager/ManagerBookingsPage';

// Admin Pages (15 - 17)
import AdminDashboardPage from './pages/admin/AdminDashboardPage';
import AdminVenueReviewPage from './pages/admin/AdminVenueReviewPage';
import AdminOverviewPage from './pages/admin/AdminOverviewPage';

export default function App() {
  return (
    <BrowserRouter>
      <AuthProvider>
        <div className="app-shell">
          <Navbar />
          <div className="main-content">
            <Routes>
              {/* Public Routes */}
              <Route path="/" element={<HomePage />} />
              <Route path="/venues" element={<VenueResultsPage />} />
              <Route path="/venues/:venueId" element={<VenueDetailsPage />} />
              <Route path="/venues/:venueId/availability" element={<SlotSelectionPage />} />

              {/* Auth Routes */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />

              {/* Authenticated Routes (Any Role) */}
              <Route element={<ProtectedRoute />}>
                <Route path="/profile" element={<ProfilePage />} />
              </Route>

              {/* Customer Routes */}
              <Route element={<RoleRoute allowedRoles={['CUSTOMER']} />}>
                <Route path="/bookings/review" element={<BookingReviewPage />} />
                <Route path="/bookings/success/:bookingId" element={<BookingSuccessPage />} />
                <Route path="/my-bookings" element={<MyBookingsPage />} />
              </Route>

              {/* Manager Routes */}
              <Route element={<RoleRoute allowedRoles={['MANAGER']} />}>
                <Route path="/manager/dashboard" element={<ManagerDashboardPage />} />
                <Route path="/manager/venues" element={<VenueManagementPage />} />
                <Route path="/manager/resources" element={<ResourceManagementPage />} />
                <Route path="/manager/schedule" element={<ScheduleManagementPage />} />
                <Route path="/manager/bookings" element={<ManagerBookingsPage />} />
              </Route>

              {/* Admin Routes */}
              <Route element={<RoleRoute allowedRoles={['ADMIN']} />}>
                <Route path="/admin/dashboard" element={<AdminDashboardPage />} />
                <Route path="/admin/venues/review" element={<AdminVenueReviewPage />} />
                <Route path="/admin/overview" element={<AdminOverviewPage />} />
              </Route>

              {/* Fallback */}
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </div>
          <Footer />
        </div>
      </AuthProvider>
    </BrowserRouter>
  );
}
