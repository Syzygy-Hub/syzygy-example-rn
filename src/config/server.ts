/**
 * The API base URL the app may use, without a trailing slash; empty when not
 * configured. Release builds accept only https.
 */
export function resolveBaseUrl(baseUrl: string, isDebug: boolean): string {
  const url = baseUrl.trim().replace(/\/+$/, '');
  const allowed = /^https:\/\/[^/]/i.test(url) || (isDebug && /^http:\/\/[^/]/i.test(url));
  return allowed ? url : '';
}

/** Debug builds may use http, which must never carry a token. */
export const isHttps = (url: string): boolean => /^https:\/\//i.test(url);
