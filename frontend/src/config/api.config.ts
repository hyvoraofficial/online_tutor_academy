/**
 * HYVORA EduERP API Configuration
 * Resolves API Base URL from NEXT_PUBLIC_API_URL environment variable,
 * falling back to local NestJS development server URL.
 */
const rawBaseUrl = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3002/api/v1').trim().replace(/\/+$/, '');

export const API_BASE_URL = rawBaseUrl.endsWith('/api/v1')
  ? rawBaseUrl
  : `${rawBaseUrl}/api/v1`;

export const getApiUrl = (endpoint: string): string => {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${API_BASE_URL}${cleanEndpoint}`;
};

/**
 * Explicit default domain-to-tenant subdomain mappings.
 * Extendable via NEXT_PUBLIC_TENANT_DOMAIN_MAP (JSON or comma-separated host=subdomain).
 */
const DEFAULT_TENANT_DOMAIN_MAP: Record<string, string> = {
  'eduerp.hyvorademo.in': 'hyvora',
};

function parseTenantDomainMap(raw?: string): Record<string, string> {
  const merged: Record<string, string> = { ...DEFAULT_TENANT_DOMAIN_MAP };
  if (!raw || !raw.trim()) return merged;
  const trimmed = raw.trim();
  if (trimmed.startsWith('{')) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && typeof parsed === 'object') {
        for (const [host, sub] of Object.entries(parsed)) {
          if (typeof host === 'string' && typeof sub === 'string' && host.trim() && sub.trim()) {
            merged[host.trim().toLowerCase()] = sub.trim().toLowerCase();
          }
        }
      }
      return merged;
    } catch {
      return merged;
    }
  }
  for (const pair of trimmed.split(',')) {
    const [host, sub] = pair.split('=').map((s) => s?.trim().toLowerCase());
    if (host && sub) {
      merged[host] = sub;
    }
  }
  return merged;
}

export function resolveTenantSubdomainFromHost(rawHost?: string | null): string {
  if (!rawHost) return 'hyvora';
  const hostname = rawHost.split(':')[0].trim().toLowerCase();
  if (!hostname) return 'hyvora';

  // 1. Explicit configurable domain-to-tenant mapping (e.g. eduerp.hyvorademo.in -> hyvora)
  const domainMap = parseTenantDomainMap(process.env.NEXT_PUBLIC_TENANT_DOMAIN_MAP);
  if (domainMap[hostname]) {
    return domainMap[hostname];
  }

  // 2. Local development hostnames (e.g. acme.localhost -> acme, localhost -> hyvora)
  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return 'hyvora';
  }
  if (hostname.endsWith('.localhost')) {
    const parts = hostname.split('.');
    return parts[0] || 'hyvora';
  }

  const parts = hostname.split('.');

  // 3. Multi-tenant subdomains on shared hosting platforms (e.g. tenant.app.vercel.app)
  if (hostname.endsWith('.vercel.app') || hostname.endsWith('.onrender.com')) {
    if (parts.length > 3) {
      return parts[0];
    }
    return 'hyvora';
  }

  // 4. Customer-specific subdomains (e.g. acme.hyvorademo.in, acme.hyvora.io)
  if (parts.length > 2 && parts[0] !== 'www' && parts[0] !== 'app') {
    return parts[0];
  }

  return 'hyvora';
}

export function getSubdomain(): string {
  if (typeof window === 'undefined') return 'hyvora';
  return resolveTenantSubdomainFromHost(window.location.hostname);
}

export function safeExternalUrl(rawUrl?: string | null): string | null {
  if (!rawUrl || typeof rawUrl !== 'string') return null;
  const trimmed = rawUrl.trim();
  if (!trimmed) return null;
  try {
    const parsed = new URL(
      trimmed,
      typeof window !== 'undefined' ? window.location.origin : 'https://localhost',
    );
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.href;
    }
    return null;
  } catch {
    return null;
  }
}

export function setAuthCookie(token: string, maxAgeSeconds: number = 604800): void {
  if (typeof document === 'undefined') return;
  const secureFlag =
    typeof window !== 'undefined' && window.location.protocol === 'https:'
      ? '; Secure'
      : '';
  document.cookie = `mock-auth-token=${encodeURIComponent(token)}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax${secureFlag}`;
}

export function clearAuthStorage(): void {
  if (typeof window === 'undefined') return;
  const authKeys = ['auth-user', 'auth-role', 'auth-token', 'activeBranchId'];
  for (const key of authKeys) {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  }
  const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `mock-auth-token=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${secureFlag}`;
}

let pendingRefreshPromise: Promise<string | null> | null = null;

/**
 * Single-flight refresh token rotation using HttpOnly cookie.
 * Concurrent callers share the same in-flight refresh promise.
 */
export async function refreshAccessToken(): Promise<string | null> {
  if (typeof window === 'undefined') return null;
  if (pendingRefreshPromise) return pendingRefreshPromise;

  pendingRefreshPromise = (async () => {
    try {
      const res = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Academy-Subdomain': getSubdomain(),
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({}),
      });
      if (!res.ok) return null;
      const body = await res.json();
      const newToken = body?.data?.accessToken;
      if (typeof newToken === 'string' && newToken) {
        setAuthCookie(newToken, 900);
        try {
          sessionStorage.setItem('auth-token', newToken);
          localStorage.setItem('auth-token', newToken);
        } catch {}
        return newToken;
      }
      return null;
    } catch {
      return null;
    } finally {
      pendingRefreshPromise = null;
    }
  })();

  return pendingRefreshPromise;
}

/**
 * Authenticated fetch wrapper sending HttpOnly cookies + CSRF header + Bearer token
 * and performing one automatic token refresh on 401.
 */
export async function apiFetch(
  endpointOrUrl: string,
  init: RequestInit = {},
): Promise<Response> {
  const url = endpointOrUrl.startsWith('http')
    ? endpointOrUrl
    : getApiUrl(endpointOrUrl);

  const buildHeaders = (overrideToken?: string): Record<string, string> => {
    const base: Record<string, string> = {
      ...getAuthHeaders(),
      'X-Requested-With': 'XMLHttpRequest',
    };
    if (overrideToken) {
      base['Authorization'] = `Bearer ${overrideToken}`;
    }
    if (init.headers) {
      const extra = new Headers(init.headers);
      extra.forEach((v, k) => {
        base[k] = v;
      });
    }
    return base;
  };

  let res = await fetch(url, {
    ...init,
    credentials: 'include',
    headers: buildHeaders(),
  });

  if (res.status === 401) {
    const refreshed = await refreshAccessToken();
    if (refreshed) {
      res = await fetch(url, {
        ...init,
        credentials: 'include',
        headers: buildHeaders(refreshed),
      });
    }
  }

  return res;
}

export function getAuthToken(): string {
  if (typeof window === 'undefined') return '';

  const nameEQ = 'mock-auth-token=';
  const ca = document.cookie.split(';');
  for (let i = 0; i < ca.length; i++) {
    const c = ca[i].trim();
    if (c.indexOf(nameEQ) === 0) {
      const val = decodeURIComponent(c.substring(nameEQ.length, c.length));
      if (val && val !== 'null' && val !== 'undefined') return val;
    }
  }

  const localToken = localStorage.getItem('auth-token');
  if (localToken && localToken !== 'null' && localToken !== 'undefined') {
    return localToken;
  }

  try {
    const authUserStr = localStorage.getItem('auth-user');
    if (authUserStr) {
      const parsed = JSON.parse(authUserStr);
      if (parsed.token) return parsed.token;
    }
  } catch {}

  return '';
}

export function getAuthHeaders(): Record<string, string> {
  const token = getAuthToken();
  const subdomain = getSubdomain();
  const headers: Record<string, string> = {
    'X-Academy-Subdomain': subdomain,
  };
  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }
  return headers;
}

export function getApiErrorMessage(
  body: any,
  fallback: string = 'An unexpected error occurred.',
): string {
  if (!body) return fallback;

  if (body.error?.details) {
    if (Array.isArray(body.error.details) && body.error.details.length > 0) {
      return body.error.details.join(', ');
    }
    if (typeof body.error.details === 'object') {
      const msgs = Object.values(body.error.details).flat().filter(Boolean);
      if (msgs.length > 0) return msgs.join(', ');
    }
    if (typeof body.error.details === 'string' && body.error.details.trim()) {
      return body.error.details;
    }
  }

  if (body.error?.message && body.error.message !== 'Validation failed.') {
    return body.error.message;
  }

  if (Array.isArray(body.message) && body.message.length > 0) {
    return body.message.join(', ');
  }

  if (
    typeof body.message === 'string' &&
    body.message.trim() &&
    body.message !== 'Validation failed.'
  ) {
    return body.message;
  }

  return body.error?.message || body.message || fallback;
}
