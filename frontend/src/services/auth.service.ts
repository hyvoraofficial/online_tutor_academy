import { UserRole } from '@/config/roles';
import { UserSession } from '@/store/useAuthStore';
import { API_BASE_URL, getSubdomain, setAuthCookie, clearAuthStorage, apiFetch } from '@/config/api.config';

export interface LoginResponse {
  user: UserSession & { isDefaultPassword?: boolean };
  role: UserRole;
  token: string;
  refreshToken: string;
}

export const authService = {
  login: async (email: string, password: string, role: UserRole): Promise<LoginResponse> => {
    const subdomain = getSubdomain();
    
    let response: Response;
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 12000);

      response = await fetch(`${API_BASE_URL}/auth/login`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          'Content-Type': 'application/json',
          'X-Academy-Subdomain': subdomain,
          'X-Requested-With': 'XMLHttpRequest',
        },
        body: JSON.stringify({ email, password, role }),
        signal: controller.signal,
      });
      clearTimeout(timeoutId);
    } catch (netErr: any) {
      if (netErr.name === 'AbortError') {
        throw new Error(`Authentication request timed out. Could not reach backend API at ${API_BASE_URL}`);
      }
      throw new Error(`Cannot connect to backend server (${API_BASE_URL}). Please verify your backend deployment URL and network connection.`);
    }

    let body: any;
    try {
      body = await response.json();
    } catch (e) {
      throw new Error(`Invalid server response received from ${API_BASE_URL}`);
    }

    if (!response.ok || !body.success) {
      throw new Error(body.error?.message || body.message || 'Invalid email or password.');
    }

    const { tokens, user } = body.data;

    // Save auth token in browser cookies (Secure over HTTPS) and localStorage for middleware and API verification
    setAuthCookie(tokens.accessToken, 604800);
    try {
      localStorage.setItem('auth-token', tokens.accessToken);
    } catch (e) {}

    return {
      user: {
        id: user.id,
        email: user.email,
        firstName: user.firstName,
        lastName: user.lastName,
        academyId: user.academyId,
        isDefaultPassword: user.isDefaultPassword,
      },
      role: (user.role as UserRole) || role,
      token: tokens.accessToken,
      refreshToken: tokens.refreshToken,
    };
  },

  me: async (): Promise<(UserSession & { role: UserRole; isDefaultPassword?: boolean }) | null> => {
    try {
      const response = await apiFetch('/auth/me', { method: 'GET' });
      if (!response.ok) return null;
      const body = await response.json();
      if (!body?.success || !body?.data?.id) return null;
      return body.data;
    } catch {
      return null;
    }
  },

  logout: async (token: string): Promise<void> => {
    try {
      await fetch(`${API_BASE_URL}/auth/logout`, {
        method: 'POST',
        credentials: 'include',
        headers: {
          ...(token ? { Authorization: `Bearer ${token}` } : {}),
          'X-Academy-Subdomain': getSubdomain(),
          'X-Requested-With': 'XMLHttpRequest',
        },
      });
    } catch (err) {
      console.error('Logout request failed:', err);
    } finally {
      clearAuthStorage();
    }
  },
};
