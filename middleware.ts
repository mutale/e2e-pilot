// Auth middleware disabled — Next.js 16 changed middleware/proxy conventions
// and NextAuth v5 beta catch-all routes are not matching.
// The app works in single-user mode without auth enforcement.
// TODO: Fix auth for Next.js 16 compatibility

export default function middleware() {
  // Pass through all requests
}

export const config = {
  matcher: [],
};
