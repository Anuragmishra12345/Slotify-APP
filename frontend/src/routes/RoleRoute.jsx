import { Navigate, Outlet } from 'react-router-dom';
import { getLandingPathForRole, useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/common/LoadingSpinner';

export default function RoleRoute({ allowedRoles = [], children }) {
  const { isAuthenticated, user, loading } = useAuth();

  if (loading) {
    return <LoadingSpinner fullScreen message="Checking permissions..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    return <Navigate to={getLandingPathForRole(user?.role)} replace />;
  }

  return children || <Outlet />;
}
