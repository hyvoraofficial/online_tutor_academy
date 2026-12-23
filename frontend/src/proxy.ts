import { NextResponse } from 'next/server';
import type { NextRequest } from 'next/server';
import { resolveTenantSubdomainFromHost, SESSION_COOKIE_NAME } from './config/api.config';

export function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const hostname = request.headers.get('host') || 'localhost:3001';
  const subdomain = resolveTenantSubdomainFromHost(hostname);

  const requestHeaders = new Headers(request.headers);
  requestHeaders.set('x-academy-subdomain', subdomain);

  // Super Admin portal and standalone Parent portal are retired — block all access.
  if (pathname.startsWith('/super-admin') || pathname.startsWith('/parent')) {
    const loginUrl = request.nextUrl.clone();
    loginUrl.pathname = '/login';
    loginUrl.search = '';
    return NextResponse.redirect(loginUrl);
  }

  const protectedRoutes = ['/admin', '/tutor', '/teacher', '/student'];
  const isProtectedRoute = protectedRoutes.some((route) => pathname.startsWith(route));

  if (isProtectedRoute) {
    const authToken = request.cookies.get(SESSION_COOKIE_NAME)?.value;
    if (!authToken) {
      const loginUrl = request.nextUrl.clone();
      loginUrl.pathname = '/login';
      loginUrl.search = '';
      loginUrl.searchParams.set('returnUrl', pathname);
      return NextResponse.redirect(loginUrl);
    }
  }

  return NextResponse.next({
    request: { headers: requestHeaders },
  });
}

export const config = {
  matcher: ['/((?!api|_next/static|_next/image|favicon.ico).*)'],
};
