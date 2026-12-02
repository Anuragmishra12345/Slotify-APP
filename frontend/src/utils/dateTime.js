export const BOOKING_TIMEZONE = 'Asia/Kolkata';

export const BOOKING_TIMEZONE_OFFSET = '+05:30';

export const CANCELLATION_CUTOFF_HOURS = 2;

export const CANCELLATION_CUTOFF_MS =
  CANCELLATION_CUTOFF_HOURS * 60 * 60 * 1000;

// Parse backend booking timestamps
export function parseBookingTime(value) {
  if (value == null || value === '') {
    return NaN;
  }

  if (value instanceof Date) {
    return value.getTime();
  }

  if (typeof value === 'number') {
    return Number.isFinite(value) ? value : NaN;
  }

  if (typeof value !== 'string') {
    return NaN;
  }

  const normalized = value.trim().replace(' ', 'T');

  // Timestamp already contains timezone information
  const hasTimezone =
    /(?:Z|[+-]\d{2}:?\d{2})$/i.test(normalized);

  if (hasTimezone) {
    return Date.parse(normalized);
  }

  // Date-only value
  if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    return Date.parse(
      `${normalized}T00:00:00${BOOKING_TIMEZONE_OFFSET}`
    );
  }

  // Backend LocalDateTime without timezone
  return Date.parse(
    `${normalized}${BOOKING_TIMEZONE_OFFSET}`
  );
}

// Format date and time in IST
export function formatDateTime(value) {
  const timestamp = parseBookingTime(value);

  if (!Number.isFinite(timestamp)) {
    return '—';
  }

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: BOOKING_TIMEZONE,
    dateStyle: 'medium',
    timeStyle: 'short',
  }).format(timestamp);
}

// Format only date
export function formatDate(value) {
  const timestamp = parseBookingTime(value);

  if (!Number.isFinite(timestamp)) {
    return '—';
  }

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: BOOKING_TIMEZONE,
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(timestamp);
}

// Format only time
export function formatTime(value) {
  const timestamp = parseBookingTime(value);

  if (!Number.isFinite(timestamp)) {
    return '—';
  }

  return new Intl.DateTimeFormat('en-IN', {
    timeZone: BOOKING_TIMEZONE,
    hour: '2-digit',
    minute: '2-digit',
    hour12: true,
  }).format(timestamp);
}

// Format LocalTime values such as 09:00:00
export function formatLocalTime(value) {
  if (
    typeof value !== 'string' ||
    !/^\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(value)
  ) {
    return '—';
  }

  return formatTime(`2000-01-01T${value}`);
}

// Return today's date in IST as YYYY-MM-DD
export function getTodayIsoDate(now = Date.now()) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: BOOKING_TIMEZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);

  const year = parts.find(
    (part) => part.type === 'year'
  ).value;

  const month = parts.find(
    (part) => part.type === 'month'
  ).value;

  const day = parts.find(
    (part) => part.type === 'day'
  ).value;

  return `${year}-${month}-${day}`;
}

// Check whether a booking time has passed
export function isPastTime(value, now = Date.now()) {
  const timestamp = parseBookingTime(value);

  return Number.isFinite(timestamp) &&
    timestamp <= now;
}

// Calculate customer cancellation deadline
export function getCancellationDeadline(startAt) {
  const startTime = parseBookingTime(startAt);

  if (!Number.isFinite(startTime)) {
    return NaN;
  }

  return startTime - CANCELLATION_CUTOFF_MS;
}

// Customer cancellation eligibility
export function canCustomerCancelBooking(
  booking,
  now = Date.now()
) {
  if (!booking || booking.status !== 'CONFIRMED') {
    return false;
  }

  const startTime = parseBookingTime(booking.startAt);
  const endTime = parseBookingTime(booking.endAt);

  if (
    !Number.isFinite(startTime) ||
    !Number.isFinite(endTime) ||
    endTime <= startTime
  ) {
    return false;
  }

  return (
    now < startTime &&
    now <= getCancellationDeadline(booking.startAt)
  );
}

// Manager booking action eligibility
export function getManagerBookingActions(
  booking,
  now = Date.now()
) {
  const noActions = {
    canCancel: false,
    canComplete: false,
    canMarkNoShow: false,
    isInProgress: false,
  };

  if (!booking || booking.status !== 'CONFIRMED') {
    return noActions;
  }

  const startTime = parseBookingTime(booking.startAt);
  const endTime = parseBookingTime(booking.endAt);

  const validWindow =
    Number.isFinite(startTime) &&
    Number.isFinite(endTime) &&
    endTime > startTime;

  if (!validWindow) {
    return noActions;
  }

  return {
    canCancel: now < startTime,
    canComplete: now >= endTime,
    canMarkNoShow: now >= endTime,
    isInProgress: now >= startTime && now < endTime,
  };
}