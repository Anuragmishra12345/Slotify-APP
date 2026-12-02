import { Inbox } from 'lucide-react';

export default function EmptyState({
  icon: Icon = Inbox,
  title = 'No results found',
  description = 'Try adjusting your filters or check back later.',
  action = null,
}) {
  return (
    <div
      className="card"
      style={{
        padding: '44px 24px',
        textAlign: 'center',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        gap: '10px',
        minWidth: 0,
        overflowWrap: 'anywhere',
      }}
    >
      <div
        style={{
          width: 48,
          height: 48,
          borderRadius: '12px',
          background: 'var(--bg-subtle)',
          color: 'var(--text-muted)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
        }}
      >
        <Icon size={22} aria-hidden="true" />
      </div>
      <h3 style={{ fontSize: '1.05rem', margin: '4px 0 0' }}>{title}</h3>
      <p style={{ maxWidth: 420, margin: 0, fontSize: '0.9rem' }}>{description}</p>
      {action && <div style={{ marginTop: 10 }}>{action}</div>}
    </div>
  );
}
