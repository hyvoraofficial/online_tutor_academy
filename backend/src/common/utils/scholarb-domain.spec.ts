import {
  formatInTimezone,
  localDateTimeToUtc,
  intervalsOverlap,
  expandRecurringOccurrences,
  isValidIanaTimezone,
} from './timezone.util';
import {
  computeHourlyEarningMinor,
  groupTotalsByCurrency,
  csvEscape,
  buildSafeCsv,
} from './money.util';

describe('ScholarB International Timezone & DST Handling (BR-07)', () => {
  it('validates IANA timezone identifiers', () => {
    expect(isValidIanaTimezone('Asia/Kolkata')).toBe(true);
    expect(isValidIanaTimezone('America/New_York')).toBe(true);
    expect(isValidIanaTimezone('Europe/London')).toBe(true);
    expect(isValidIanaTimezone('Invalid/Zone')).toBe(false);
  });

  it('converts same UTC session accurately between New York (EST/EDT) and India (IST)', () => {
    // 2026-01-15 15:00 UTC -> 10:00 EST (UTC-5) in New York, 20:30 IST (UTC+5:30) in India
    const winterUtc = new Date('2026-01-15T15:00:00.000Z');
    const nyWinter = formatInTimezone(winterUtc, 'America/New_York');
    const inWinter = formatInTimezone(winterUtc, 'Asia/Kolkata');
    expect(nyWinter.localTime).toBe('10:00');
    expect(inWinter.localTime).toBe('20:30');

    // 2026-07-15 15:00 UTC -> 11:00 EDT (UTC-4) in New York (DST active), 20:30 IST in India
    const summerUtc = new Date('2026-07-15T15:00:00.000Z');
    const nySummer = formatInTimezone(summerUtc, 'America/New_York');
    const inSummer = formatInTimezone(summerUtc, 'Asia/Kolkata');
    expect(nySummer.localTime).toBe('11:00');
    expect(inSummer.localTime).toBe('20:30');
  });

  it('handles date rollover across midnight between timezones', () => {
    // 2026-05-10 21:00 UTC -> 2026-05-11 02:30 IST
    const utc = new Date('2026-05-10T21:00:00.000Z');
    const ist = formatInTimezone(utc, 'Asia/Kolkata');
    expect(ist.localDate).toBe('2026-05-11');
    expect(ist.localTime).toBe('02:30');
  });

  it('detects US DST spring-forward nonexistent local time safely', () => {
    // 2026-03-08 02:30 does not exist in America/New_York
    const res = localDateTimeToUtc('2026-03-08', '02:30', 'America/New_York');
    expect(res.dstWarning).toBeDefined();
  });

  it('expands recurring schedules preserving origin IANA timezone across DST shift', () => {
    // Sundays 10:00 in America/New_York spanning 2026-03-08 DST transition
    const occs = expandRecurringOccurrences({
      dayOfWeek: 0,
      localStartTime: '10:00',
      durationMinutes: 60,
      originTimezone: 'America/New_York',
      startsOn: new Date('2026-03-01T00:00:00Z'),
      maxOccurrences: 3,
    });
    expect(occs).toHaveLength(3);
    // Before DST: 10:00 EST = 15:00 UTC; after DST: 10:00 EDT = 14:00 UTC
    expect(occs[0].startAt.getUTCHours()).toBe(15);
    expect(occs[1].startAt.getUTCHours()).toBe(14);
    expect(occs[2].startAt.getUTCHours()).toBe(14);
  });

  it('detects overlapping UTC booking intervals accurately', () => {
    const a1 = new Date('2026-05-01T10:00:00Z');
    const a2 = new Date('2026-05-01T11:00:00Z');
    const b1 = new Date('2026-05-01T10:30:00Z');
    const b2 = new Date('2026-05-01T11:30:00Z');
    const c1 = new Date('2026-05-01T11:00:00Z');
    const c2 = new Date('2026-05-01T12:00:00Z');
    expect(intervalsOverlap(a1, a2, b1, b2)).toBe(true);
    expect(intervalsOverlap(a1, a2, c1, c2)).toBe(false); // back-to-back allowed
  });
});

describe('ScholarB Financial & Compensation Precision (BR-09, BR-10, BR-11)', () => {
  it('computes hourly tutor earnings with integer BigInt arithmetic (no floats)', () => {
    // $30.00/hr (3000 cents) for 60 min -> 3000
    expect(computeHourlyEarningMinor(3000n, 60)).toBe(3000n);
    // $30.00/hr for 30 min -> 1500
    expect(computeHourlyEarningMinor(3000n, 30)).toBe(1500n);
    // $30.00/hr for 45 min -> 2250
    expect(computeHourlyEarningMinor(3000n, 45)).toBe(2250n);
    // Zero/negative minutes -> 0
    expect(computeHourlyEarningMinor(3000n, 0)).toBe(0n);
  });

  it('keeps different currencies strictly separated', () => {
    const totals = groupTotalsByCurrency(
      [
        { currency: 'USD', amt: 10000n },
        { currency: 'USD', amt: 5500n },
        { currency: 'INR', amt: 80000n },
        { currency: 'GBP', amt: 4000n },
      ],
      (r) => r.amt,
    );
    expect(totals).toEqual({
      USD: '15500',
      INR: '80000',
      GBP: '4000',
    });
  });

  it('neutralizes CSV formula injection payloads (OWASP)', () => {
    expect(csvEscape('=SUM(A1:A2)')).toBe("'=SUM(A1:A2)");
    expect(csvEscape('+1234')).toBe("'+1234");
    expect(csvEscape('@cmd')).toBe("'@cmd");
    expect(csvEscape('-5')).toBe("'-5");
    expect(buildSafeCsv(['Name', 'Formula'], [['Alice', '=cmd()']])).toContain("'=cmd()");
  });
});
