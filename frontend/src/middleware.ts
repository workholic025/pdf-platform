// No server-side auth guards here.
//
// The `doxpdf_refresh` cookie has path="/api/v1/auth" on the backend, so the
// browser only sends it with requests to /api/v1/auth/* — never to Next.js
// routes like /dashboard.  Checking for the cookie here would always return
// false and cause an infinite redirect loop after login.
//
// Auth protection for /dashboard is handled client-side in
// src/app/(dashboard)/layout.tsx using AuthContext (which calls /auth/refresh
// on mount — a request that DOES receive the cookie).

import { NextResponse } from "next/server";
export function middleware() { return NextResponse.next(); }
export const config = { matcher: [] };
