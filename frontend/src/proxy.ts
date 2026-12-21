import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { resolveTenantSubdomainFromHost } from '@/config/api.config';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hostname = request.headers.get('host') || 'localhost:3001';

  // Use shared explicit domain-to-tenant mapping and subdomain resolution
  const subdomain = resolveTenantSubdomainFromHost(hostname);

  // Pass request with custom subdomain header
  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-academy-subdomain', subdomain);

  // Check auth cookie token
  const token = request.cookies.get('mock-auth-token')?.value;

  // Protect protected route paths
  if (
    pathname.startsWith('/admin') ||
    pathname.startsWith('/student') ||
    pathname.startsWith('/teacher') ||
    pathname.startsWith('/super-admin')
  ) {
    if (!token) {
      const loginUrl = new URL('/login', request.url);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next({
    request: {
      headers: requestHeaders,
    },
  });
}

export const config = {
  matcher: [
    '/((?!_next/static|_next/image|favicon.ico|api).*)',
  ],
};
