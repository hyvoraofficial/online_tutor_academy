/**
 * International timezone utilities using standard IANA identifiers & Intl API.
 * Zero fixed manual hour offsets; safe across DST spring-forward/fall-back.
 */

export const SUPPORTED_EXAMPLE_TIMEZONES = [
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

export function isValidIanaTimezone(tz: string): boolean {
  if (!tz || typeof tz !== 'string') return false;
  try {
    Intl.DateTimeFormat(undefined, { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

export function normalizeTimezone(tz?: string | null, fallback = 'UTC'): string {
  if (tz && isValidIanaTimezone(tz)) return tz;
  return isValidIanaTimezone(fallback) ? fallback : 'UTC';
}

export function formatInTimezone(
  utcDate: Date | string,
  timeZone: string,
): {
  isoUtc: string;
  localDate: string;
  localTime: string;
  timeZoneName: string;
  formatted: string;
} {
  const date = typeof utcDate === 'string' ? new Date(utcDate) : utcDate;
  const tz = normalizeTimezone(timeZone);

  const dateFmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: tz,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const timeFmt = new Intl.DateTimeFormat('en-GB', {
    timeZone: tz,
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });
  const zoneFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    timeZoneName: 'short',
  });
  const tzPart =
    zoneFmt.formatToParts(date).find((p) => p.type === 'timeZoneName')?.value || tz;

  const fullFmt = new Intl.DateTimeFormat('en-US', {
    timeZone: tz,
    weekday: 'short',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    timeZoneName: 'short',
  });

  return {
    isoUtc: date.toISOString(),
    localDate: dateFmt.format(date),
    localTime: timeFmt.format(date),
    timeZoneName: tzPart,
    formatted: fullFmt.format(date),
  };
}

/**
 * Convert a local wall-clock date (YYYY-MM-DD) + time (HH:mm) in an IANA timezone
 * into a UTC Date using iterative offset resolution (DST-safe).
 */
export function localDateTimeToUtc(
  dateStr: string,
  timeStr: string,
  timeZone: string,
): { utcDate: Date; dstWarning?: string } {
  const tz = normalizeTimezone(timeZone);
  const [y, m, d] = dateStr.split('-').map(Number);
  const [hh, mm] = timeStr.split(':').map(Number);
  const targetAsUtcMs = Date.UTC(y, m - 1, d, hh, mm, 0, 0);

  const getOffsetMs = (utcMs: number): number => {
    const dt = new Date(utcMs);
    const parts = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hour12: false,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    }).formatToParts(dt);
    const map: Record<string, number> = {};
    for (const p of parts) {
      if (p.type !== 'literal') map[p.type] = Number(p.value);
    }
    const hourVal = map.hour === 24 ? 0 : map.hour;
    const asUtc = Date.UTC(
      map.year,
      map.month - 1,
      map.day,
      hourVal,
      map.minute,
      map.second,
    );
    return asUtc - utcMs;
  };

  let guess = targetAsUtcMs - getOffsetMs(targetAsUtcMs);
  const refinedOffset = getOffsetMs(guess);
  const finalUtcMs = targetAsUtcMs - refinedOffset;

  // Detect DST spring-forward nonexistent local time
  const verify = formatInTimezone(new Date(finalUtcMs), tz);
  const expectedTime = `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')}`;
  const dstWarning =
    verify.localTime !== expectedTime
      ? `Local time ${dateStr} ${expectedTime} in ${tz} shifted due to daylight saving transition (resolved to ${verify.localDate} ${verify.localTime} ${verify.timeZoneName}).`
      : undefined;

  return { utcDate: new Date(finalUtcMs), dstWarning };
}

export function intervalsOverlap(
  aStart: Date,
  aEnd: Date,
  bStart: Date,
  bEnd: Date,
): boolean {
  return aStart.getTime() < bEnd.getTime() && bStart.getTime() < aEnd.getTime();
}

export function expandRecurringOccurrences(params: {
  dayOfWeek: number; // 0=Sun..6=Sat
  localStartTime: string; // HH:mm
  durationMinutes: number;
  originTimezone: string;
  startsOn: Date;
  endsOn?: Date | null;
  maxOccurrences?: number;
}): Array<{ startAt: Date; endAt: Date; dstWarning?: string }> {
  const maxOcc = params.maxOccurrences ?? 12;
  const results: Array<{ startAt: Date; endAt: Date; dstWarning?: string }> = [];
  const cursor = new Date(params.startsOn);
  const endBound = params.endsOn
    ? new Date(params.endsOn)
    : new Date(params.startsOn.getTime() + 180 * 24 * 3600 * 1000);

  // Align to matching UTC calendar day-of-week scan
  let safety = 0;
  while (cursor <= endBound && results.length < maxOcc && safety < 400) {
    safety++;
    if (cursor.getUTCDay() === params.dayOfWeek) {
      const dateStr = cursor.toISOString().slice(0, 10);
      const { utcDate, dstWarning } = localDateTimeToUtc(
        dateStr,
        params.localStartTime,
        params.originTimezone,
      );
      const endAt = new Date(
        utcDate.getTime() + params.durationMinutes * 60 * 1000,
      );
      results.push({ startAt: utcDate, endAt, dstWarning });
    }
    cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return results;
}
