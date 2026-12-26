export type ServerMode = 'remote' | 'demo' | 'unconfigured';

export interface ServerConfig {
  readonly mode: ServerMode;
  /** Without a trailing slash; empty when unconfigured. */
  readonly baseUrl: string;
}

/** `.invalid` never resolves, so demo requests cannot leave the device. */
export const DEMO_BASE_URL = 'https://demo.invalid';

/**
 * Release builds accept only https. Demo mode needs a debug build, an empty base
 * URL and the demo transport (which is not part of release bundles).
 */
export function resolveServer(
  baseUrl: string,
  isDebug: boolean,
  hasDemoTransport: boolean,
): ServerConfig {
  const url = baseUrl.trim().replace(/\/+$/, '');
  if (/^https:\/\/[^/]/i.test(url) || (isDebug && /^http:\/\/[^/]/i.test(url))) {
    return { mode: 'remote', baseUrl: url };
  }
  if (url === '' && isDebug && hasDemoTransport) {
    return { mode: 'demo', baseUrl: DEMO_BASE_URL };
  }
  return { mode: 'unconfigured', baseUrl: '' };
}
