import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { getLandingPathForRole, useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/common/LoadingSpinner';

export default function RoleRoute({ allowedRoles = [], children }) {
  const { isAuthenticated, user, loading, token, sessionError, restoreSession, clearSession } = useAuth();

  const location = useLocation();

  if (loading) {
    return <LoadingSpinner fullScreen message="Checking permissions..." />;
  }

  if (!isAuthenticated && token && sessionError) {
    return (
      <div className="session-recovery card card-body" role="alert">
        <h2>Unable to verify your session</h2>
        <p>{sessionError}</p>
        <div className="session-recovery-actions">
          <button type="button" className="btn btn-primary" onClick={restoreSession}>Retry</button>
          <button type="button" className="btn btn-secondary" onClick={clearSession}>Sign in again</button>
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  if (allowedRoles.length > 0 && !allowedRoles.includes(user?.role)) {
    return <Navigate to={getLandingPathForRole(user?.role)} replace />;
  }

  return children || <Outlet />;
}
