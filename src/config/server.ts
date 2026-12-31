const LOCAL_HTTP = /^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?(\/|$)/i;

/**
 * The API base URL the app may use, without a trailing slash; empty when not
 * configured. Only https, except that debug builds also accept http to this device.
 */
export function resolveBaseUrl(baseUrl: string, isDebug: boolean): string {
  const url = baseUrl.trim().replace(/\/+$/, '');
  const allowed = /^https:\/\/[^/]/i.test(url) || (isDebug && LOCAL_HTTP.test(url));
  return allowed ? url : '';
}

/** Even http to this device must never carry a token. */
export const isHttps = (url: string): boolean => /^https:\/\//i.test(url);
