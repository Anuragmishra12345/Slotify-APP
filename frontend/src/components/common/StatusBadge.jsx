const STATUS_MAP = {
  APPROVED: { label: 'Approved', variant: 'success' },
  CONFIRMED: { label: 'Confirmed', variant: 'success' },
  COMPLETED: { label: 'Completed', variant: 'info' },
  ACTIVE: { label: 'Active', variant: 'success' },
  AVAILABLE: { label: 'Available', variant: 'success' },

  PENDING: { label: 'Pending Approval', variant: 'warning' },
  NO_SHOW: { label: 'No Show', variant: 'warning' },

  REJECTED: { label: 'Rejected', variant: 'danger' },
  SUSPENDED: { label: 'Suspended', variant: 'danger' },
  CANCELLED: { label: 'Cancelled', variant: 'danger' },
  INACTIVE: { label: 'Inactive', variant: 'neutral' },
  BOOKED: { label: 'Booked', variant: 'neutral' },
};

export default function StatusBadge({ status, label }) {
  const key = String(status || '').toUpperCase();
  const config = STATUS_MAP[key] || { label: status || 'Unknown', variant: 'neutral' };

  return (
    <span className={`badge badge-${config.variant}`}>
      {label || config.label}
    </span>
  );
}
