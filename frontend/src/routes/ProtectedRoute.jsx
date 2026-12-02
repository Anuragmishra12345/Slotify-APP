import { Navigate, Outlet, useLocation } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import LoadingSpinner from '../components/common/LoadingSpinner';

export default function ProtectedRoute({ children }) {
  const { isAuthenticated, loading, token, sessionError, restoreSession, clearSession } = useAuth();
  const location = useLocation();

  if (loading) {
    return <LoadingSpinner fullScreen message="Verifying your session..." />;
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

  return children || <Outlet />;
}
