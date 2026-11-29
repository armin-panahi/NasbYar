export function formatRelativeTime(date: Date): string {
  return new Intl.DateTimeFormat('fa-IR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDuration(durationMs = 0): string {
  if (durationMs < 1000) return `${Math.max(1, durationMs)} میلی‌ثانیه`;
  return `${(durationMs / 1000).toFixed(1)} ثانیه`;
}

export function normalizeVersion(value: string): string {
  return value.trim() || 'نامشخص';
}
