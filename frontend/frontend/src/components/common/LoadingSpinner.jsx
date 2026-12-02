export default function LoadingSpinner({ fullScreen = false, message = 'Loading...' }) {
  return (
    <div className={`spinner-wrap ${fullScreen ? 'fullscreen' : ''}`} role="status">
      <div className="spinner" />
      {message && <span style={{ fontSize: '0.9rem' }}>{message}</span>}
    </div>
  );
}
