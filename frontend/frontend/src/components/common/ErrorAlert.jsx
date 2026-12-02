import { AlertCircle, X } from 'lucide-react';

export default function ErrorAlert({ message, onDismiss, variant = 'error' }) {
  if (!message) return null;

  return (
    <div className={`alert alert-${variant}`} role="alert">
      <AlertCircle size={18} style={{ flexShrink: 0, marginTop: 2 }} />
      <div style={{ flex: 1 }}>{message}</div>
      {onDismiss && (
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss"
          style={{
            background: 'transparent',
            border: 'none',
            cursor: 'pointer',
            color: 'inherit',
            padding: 2,
          }}
        >
          <X size={16} />
        </button>
      )}
    </div>
  );
}
