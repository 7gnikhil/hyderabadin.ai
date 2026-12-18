/** @type {import('next').NextConfig} */
const securityHeaders = [
  // No X-Powered-By header (set by poweredByHeader: false below).
  {
    key: "Content-Security-Policy",
    // Next.js needs 'unsafe-inline' for its own scripts/styles; the real
    // XSS defence here is React escaping (no dangerouslySetInnerHTML
    // anywhere in the app) plus the admin token on all mutating routes.
    // frame-ancestors 'none' stops the dashboard being iframed (clickjacking).
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'",
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: https:",
      "connect-src 'self'",
      "font-src 'self'",
      "frame-ancestors 'none'",
      "base-uri 'self'",
      "form-action 'self'",
    ].join("; "),
  },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
  // Render serves the site over HTTPS, so HSTS is safe here.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
];

const nextConfig = {
  poweredByHeader: false,
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};
export default nextConfig;
