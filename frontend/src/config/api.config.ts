/**
 * ScholarB Academy API Configuration
 * Resolves API Base URL from NEXT_PUBLIC_API_URL environment variable.
 */
const rawBaseUrl = (
  process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3002/api/v1'
)
  .trim()
  .replace(/\/+$/, '');

export const API_BASE_URL = rawBaseUrl.endsWith('/api/v1')
  ? rawBaseUrl
  : `${rawBaseUrl}/api/v1`;

export const getApiUrl = (endpoint: string): string => {
  const cleanEndpoint = endpoint.startsWith('/') ? endpoint : `/${endpoint}`;
  return `${API_BASE_URL}${cleanEndpoint}`;
};

const DEFAULT_TENANT_SUBDOMAIN = (
  process.env.NEXT_PUBLIC_TENANT_SUBDOMAIN || 'scholarb'
)
  .trim()
  .toLowerCase();

const DEFAULT_TENANT_DOMAIN_MAP: Record<string, string> = {
  'scholarb.com': 'scholarb',
  'www.scholarb.com': 'scholarb',
  'app.scholarb.com': 'scholarb',
  'demo.scholarb.com': 'scholarb',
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
    if (host && sub) merged[host] = sub;
  }
  return merged;
}

export function resolveTenantSubdomainFromHost(rawHost?: string | null): string {
  if (!rawHost) return DEFAULT_TENANT_SUBDOMAIN;
  const hostname = rawHost.split(':')[0].trim().toLowerCase();
  if (!hostname) return DEFAULT_TENANT_SUBDOMAIN;

  const domainMap = parseTenantDomainMap(process.env.NEXT_PUBLIC_TENANT_DOMAIN_MAP);
  if (domainMap[hostname]) return domainMap[hostname];

  if (hostname === 'localhost' || hostname === '127.0.0.1') {
    return DEFAULT_TENANT_SUBDOMAIN;
  }
  if (hostname.endsWith('.localhost')) {
    return hostname.split('.')[0] || DEFAULT_TENANT_SUBDOMAIN;
  }
  return DEFAULT_TENANT_SUBDOMAIN;
}

export function getSubdomain(): string {
  if (typeof window === 'undefined') return DEFAULT_TENANT_SUBDOMAIN;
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

export const SESSION_COOKIE_NAME = 'scholarb_session';

export function setAuthCookie(token: string, maxAgeSeconds: number = 900): void {
  if (typeof document === 'undefined') return;
  const secureFlag =
    typeof window !== 'undefined' && window.location.protocol === 'https:'
      ? '; Secure'
      : '';
  document.cookie = `${SESSION_COOKIE_NAME}=${encodeURIComponent(token)}; path=/; max-age=${maxAgeSeconds}; SameSite=Lax${secureFlag}`;
}

export function clearAuthStorage(): void {
  if (typeof window === 'undefined') return;
  const authKeys = ['auth-user', 'auth-role', 'auth-token', 'activeBranchId'];
  for (const key of authKeys) {
    localStorage.removeItem(key);
    sessionStorage.removeItem(key);
  }
  const secureFlag = window.location.protocol === 'https:' ? '; Secure' : '';
  document.cookie = `${SESSION_COOKIE_NAME}=; path=/; expires=Thu, 01 Jan 1970 00:00:00 GMT; SameSite=Lax${secureFlag}`;
}

let pendingRefreshPromise: Promise<string | null> | null = null;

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
    if (init.body && !(init.body instanceof FormData)) {
      base['Content-Type'] = 'application/json';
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
  const nameEQ = `${SESSION_COOKIE_NAME}=`;
  const ca = document.cookie.split(';');
  for (let i = 0; i < ca.length; i++) {
    const c = ca[i].trim();
    if (c.indexOf(nameEQ) === 0) {
      const val = decodeURIComponent(c.substring(nameEQ.length, c.length));
      if (val && val !== 'null' && val !== 'undefined') return val;
    }
  }
  const localToken = sessionStorage.getItem('auth-token') || localStorage.getItem('auth-token');
  if (localToken && localToken !== 'null' && localToken !== 'undefined') {
    return localToken;
  }
  return '';
}

export function getAuthHeaders(): Record<string, string> {
  const token = getAuthToken();
  const headers: Record<string, string> = {
    'X-Academy-Subdomain': getSubdomain(),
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
  if (typeof body.message === 'string' && body.message.trim()) {
    return body.message;
  }
  return body.error?.message || body.message || fallback;
}
