import * as crypto from 'crypto';

/**
 * Recursively convert BigInt values to string for safe JSON serialization.
 */
export function serializeBigInt<T>(value: T): T {
  if (typeof value === 'bigint') {
    return value.toString() as unknown as T;
  }
  if (value instanceof Date) {
    return value;
  }
  if (Array.isArray(value)) {
    return value.map((item) => serializeBigInt(item)) as unknown as T;
  }
  if (value && typeof value === 'object') {
    const out: Record<string, any> = {};
    for (const [k, v] of Object.entries(value)) {
      out[k] = serializeBigInt(v);
    }
    return out as T;
  }
  return value;
}

/**
 * Group monetary rows strictly by ISO-4217 currency code.
 * Never sums different currencies together.
 */
export function groupTotalsByCurrency<T extends { currency: string }>(
  rows: T[],
  amountSelector: (row: T) => bigint,
): Record<string, string> {
  const map: Record<string, bigint> = {};
  for (const row of rows) {
    const code = (row.currency || 'USD').toUpperCase();
    map[code] = (map[code] || 0n) + amountSelector(row);
  }
  const result: Record<string, string> = {};
  for (const [k, v] of Object.entries(map)) {
    result[k] = v.toString();
  }
  return result;
}

/**
 * Compute hourly tutor earnings using integer arithmetic (BigInt) with half-up rounding.
 */
export function computeHourlyEarningMinor(
  hourlyRateMinor: bigint,
  billableMinutes: number,
): bigint {
  if (billableMinutes <= 0 || hourlyRateMinor <= 0n) return 0n;
  const mins = BigInt(billableMinutes);
  return (hourlyRateMinor * mins + 30n) / 60n;
}

/**
 * CSV formula-injection safe cell escaping (OWASP CSV injection prevention).
 */
export function csvEscape(value: unknown): string {
  let str = value === null || value === undefined ? '' : String(value);
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\n\r]/.test(str)) {
    str = `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

export function buildSafeCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(csvEscape).join(',')];
  for (const row of rows) {
    lines.push(row.map(csvEscape).join(','));
  }
  return lines.join('\r\n');
}

/**
 * AES-256-GCM encryption for integration secrets stored in DB.
 */
export function encryptSecretJson(payload: Record<string, any>): string {
  const rawKey = process.env.CONFIG_ENCRYPTION_KEY;
  if (!rawKey || rawKey.length < 32) {
    throw new Error(
      'CONFIG_ENCRYPTION_KEY (min 32 chars) must be set to store encrypted secrets.',
    );
  }
  const key = crypto.createHash('sha256').update(rawKey).digest();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const encrypted = Buffer.concat([
    cipher.update(JSON.stringify(payload), 'utf8'),
    cipher.final(),
  ]);
  const tag = cipher.getAuthTag();
  return `${iv.toString('base64')}.${tag.toString('base64')}.${encrypted.toString('base64')}`;
}

export function decryptSecretJson(cipherText: string): Record<string, any> {
  const rawKey = process.env.CONFIG_ENCRYPTION_KEY;
  if (!rawKey || rawKey.length < 32) {
    throw new Error('CONFIG_ENCRYPTION_KEY is not configured.');
  }
  const [ivB64, tagB64, dataB64] = cipherText.split('.');
  const key = crypto.createHash('sha256').update(rawKey).digest();
  const decipher = crypto.createDecipheriv(
    'aes-256-gcm',
    key,
    Buffer.from(ivB64, 'base64'),
  );
  decipher.setAuthTag(Buffer.from(tagB64, 'base64'));
  const plain = Buffer.concat([
    decipher.update(Buffer.from(dataB64, 'base64')),
    decipher.final(),
  ]);
  return JSON.parse(plain.toString('utf8'));
}
