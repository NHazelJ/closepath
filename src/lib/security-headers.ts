export type SecurityHeader = { key: string; value: string };

/** Stub (red): #12 security headers (A02). */
export function buildSecurityHeaders(options: {
  isDev: boolean;
}): SecurityHeader[] {
  void options;
  return [];
}
