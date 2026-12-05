export type SecurityHeader = { key: string; value: string };

/**
 * Security headers for every route (A02, docs/security.md).
 *
 * The CSP is static, not nonce-based: nonces force dynamic rendering, and the
 * Next.js CSP guide says Partial Prerendering is incompatible with them, while
 * this app runs Cache Components with PPR. So scripts and styles allow
 * 'unsafe-inline' (Next.js inlines its bootstrap scripts). 'unsafe-eval' is only
 * for development (React's dev tooling). Images come from our own origin, where
 * next/image proxies the listing photos.
 */
export function buildSecurityHeaders({
  isDev,
}: {
  isDev: boolean;
}): SecurityHeader[] {
  const directives = [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self' 'unsafe-inline'",
    "img-src 'self' blob: data:",
    "font-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    ...(isDev ? [] : ["upgrade-insecure-requests"]),
  ];
  return [
    { key: "Content-Security-Policy", value: directives.join("; ") },
    { key: "X-Content-Type-Options", value: "nosniff" },
    { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  ];
}
