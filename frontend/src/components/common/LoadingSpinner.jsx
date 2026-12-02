export default function LoadingSpinner({ fullScreen = false, message = 'Loading...' }) {
  return (
    <div className={`spinner-wrap ${fullScreen ? 'fullscreen' : ''}`} role="status" aria-live="polite" aria-label={message || 'Loading'}>
      <div className="spinner" aria-hidden="true" />
      {message && <span style={{ fontSize: '0.9rem' }}>{message}</span>}
    </div>
  );
}
