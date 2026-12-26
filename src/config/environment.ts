import { ConfigKey, ConfigRegistry, SyzygyEnvironment } from 'syzygy-core-rn';

/**
 * Point the app at your server here: one API base URL per environment.
 * `development` is used by debug builds, `production` by release builds.
 * Use https; empty means "not configured" (debug builds then run in demo mode).
 */
export const API_BASE_URLS = {
  development: '',
  production: '',
};

export const apiBaseUrlKey: ConfigKey<string> = { name: 'apiBaseUrl', defaultValue: '' };

export function createConfig(
  isDebug: boolean,
  urls: typeof API_BASE_URLS = API_BASE_URLS,
): ConfigRegistry {
  const config = new ConfigRegistry(
    isDebug ? SyzygyEnvironment.debug : SyzygyEnvironment.production,
  );
  config.setForEnvironment(apiBaseUrlKey, urls.development, SyzygyEnvironment.debug);
  config.setForEnvironment(apiBaseUrlKey, urls.production, SyzygyEnvironment.production);
  return config;
}
