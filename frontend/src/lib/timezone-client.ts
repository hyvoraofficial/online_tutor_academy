export const IANA_TIMEZONES = [
  'UTC',
  'Asia/Kolkata',
  'America/New_York',
  'America/Chicago',
  'America/Denver',
  'America/Los_Angeles',
  'Europe/London',
  'Europe/Paris',
  'Asia/Dubai',
  'Asia/Singapore',
  'Australia/Sydney',
  'Pacific/Auckland',
] as const;

export function detectBrowserTimezone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function formatSessionInTimezone(isoUtc: string | Date, timeZone: string): string {
  try {
    const dt = typeof isoUtc === 'string' ? new Date(isoUtc) : isoUtc;
    return new Intl.DateTimeFormat('en-US', {
      timeZone: timeZone || 'UTC',
      weekday: 'short',
      month: 'short',
      day: 'numeric',
      hour: 'numeric',
      minute: '2-digit',
      timeZoneName: 'short',
    }).format(dt);
  } catch {
    return String(isoUtc);
  }
}

export function formatMinorMoney(minor: string | number | bigint, currency = 'USD'): string {
  const num = Number(minor || 0) / 100;
  try {
    return new Intl.NumberFormat('en-US', {
      style: 'currency',
      currency: (currency || 'USD').toUpperCase(),
    }).format(num);
  } catch {
    return `${currency} ${num.toFixed(2)}`;
  }
}

export function formatMinutesToHours(minutes: number): string {
  const m = Number(minutes || 0);
  const hrs = Math.floor(Math.abs(m) / 60);
  const rem = Math.abs(m) % 60;
  const sign = m < 0 ? '-' : '';
  return rem === 0 ? `${sign}${hrs}h` : `${sign}${hrs}h ${rem}m`;
}

/** OWASP formula-injection safe CSV export */
export function downloadSafeCsv(filename: string, headers: string[], rows: unknown[][]): void {
  const esc = (v: unknown) => {
    let s = v === null || v === undefined ? '' : String(v);
    if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`;
    if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
    return s;
  };
  const csv = [headers.map(esc).join(','), ...rows.map((r) => r.map(esc).join(','))].join('\r\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
