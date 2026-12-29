import { clsx } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs) {
  return twMerge(clsx(inputs));
}

export function formatMinutes(totalMinutes = 0) {
  const mins = Math.max(0, Math.round(totalMinutes));
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  if (h === 0) return `${m}m`;
  if (m === 0) return `${h}h`;
  return `${h}h ${m}m`;
}

export function formatCountdown(deadlineIso, nowMs = Date.now()) {
  if (!deadlineIso) return { label: 'No deadline', overdue: false, urgent: false };
  const target = new Date(deadlineIso).getTime();
  const diffMs = target - nowMs;
  const overdue = diffMs < 0;
  const absMins = Math.floor(Math.abs(diffMs) / 60000);
  const days = Math.floor(absMins / (60 * 24));
  const hours = Math.floor((absMins % (60 * 24)) / 60);
  const mins = absMins % 60;

  let text;
  if (days > 0) {
    text = `${days}d ${hours}h`;
  } else if (hours > 0) {
    text = `${hours}h ${mins}m`;
  } else {
    text = `${Math.max(1, mins)}m`;
  }

  return {
    label: overdue ? `Overdue by ${text}` : `${text} left`,
    overdue,
    urgent: !overdue && diffMs < 24 * 60 * 60 * 1000,
  };
}

export function getInitials(name = '') {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || '')
    .join('') || 'U';
}

export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  return (
    error?.response?.data?.message ||
    error?.message ||
    fallback
  );
}
