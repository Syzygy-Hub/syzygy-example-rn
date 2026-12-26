/**
 * Dependency wiring: one container, one registration order.
 * `bootstrap()` is awaited before the first screen is shown.
 */
import {
  AppLifecycleTracker,
  ConfigRegistry,
  ConsoleLogDestination,
  Container,
  DefaultScheduler,
  EventBus,
  InMemoryFeatureFlagProvider,
  Lifetime,
  Logger,
  LogLevel,
  Router,
} from 'syzygy-core-rn';
import {
  AuthenticatedNetworkClient,
  FetchNetworkClient,
  JWTAuthProvider,
} from 'syzygy-services-rn';
import type { CrashReporter, FetchFunction, SecureStoreAdapter } from 'syzygy-services-rn';

import { API_BASE_URLS, apiBaseUrlKey, createConfig } from '../config/environment';
import { resolveServer, ServerConfig } from '../config/server';
import { NoopCrashReporter } from '../crash/crashReporting';
import { keychainSecureStore } from '../features/auth/data/keychainSecureStore';
import { AuthService } from '../features/auth/domain/AuthService';
import { FeatureDemos } from '../features/features/domain/FeatureDemos';

export const AppContainer = new Container();

export const DI_KEYS = {
  logger: 'logger',
  crashReporter: 'crashReporter',
  eventBus: 'eventBus',
  scheduler: 'scheduler',
  featureFlagProvider: 'featureFlagProvider',
  configRegistry: 'configRegistry',
  appLifecycleTracker: 'appLifecycleTracker',
  router: 'router',
  serverConfig: 'serverConfig',
  secureStore: 'secureStore',
  networkClient: 'networkClient',
  authProvider: 'authProvider',
  apiClient: 'apiClient',
  authService: 'authService',
  featureDemos: 'featureDemos',
} as const;

/** Replacements used by tests. */
export interface AppOverrides {
  isDebug?: boolean;
  apiBaseUrls?: typeof API_BASE_URLS;
  secureStore?: SecureStoreAdapter;
  fetch?: FetchFunction;
}

export function registerDependencies(overrides: AppOverrides = {}): void {
  const isDebug = overrides.isDebug ?? __DEV__;
  let demoFetch: FetchFunction | undefined;
  // Keep the require inside `if (__DEV__)`: that removes it from release bundles.
  if (__DEV__) {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    demoFetch = require('../features/auth/data/demoTransport').demoFetch;
  }

  const singleton = <T>(key: string, factory: (container: Container) => T): void =>
    AppContainer.register(key, Lifetime.Singleton, factory);

  singleton(DI_KEYS.logger, () => {
    const logger = new Logger();
    // No destination in release: nothing is logged.
    if (isDebug) {
      logger.addDestination(new ConsoleLogDestination(), LogLevel.Debug);
    }
    return logger;
  });
  singleton<CrashReporter>(DI_KEYS.crashReporter, () => new NoopCrashReporter());
  singleton(DI_KEYS.eventBus, () => new EventBus());
  singleton(DI_KEYS.scheduler, () => new DefaultScheduler());
  singleton(DI_KEYS.featureFlagProvider, () => new InMemoryFeatureFlagProvider());
  singleton(DI_KEYS.configRegistry, () => createConfig(isDebug, overrides.apiBaseUrls));
  singleton(DI_KEYS.appLifecycleTracker, () => new AppLifecycleTracker());
  singleton(DI_KEYS.router, () => new Router());
  singleton(DI_KEYS.serverConfig, (c) =>
    resolveServer(
      c.resolve<ConfigRegistry>(DI_KEYS.configRegistry).get(apiBaseUrlKey),
      isDebug,
      demoFetch !== undefined,
    ),
  );
  singleton(DI_KEYS.secureStore, () => overrides.secureStore ?? keychainSecureStore);
  singleton(DI_KEYS.networkClient, (c) => {
    const { mode } = c.resolve<ServerConfig>(DI_KEYS.serverConfig);
    return new FetchNetworkClient({
      fetch: mode === 'demo' ? demoFetch : overrides.fetch,
      logger: isDebug ? c.resolve<Logger>(DI_KEYS.logger) : undefined,
    });
  });
  singleton(DI_KEYS.authProvider, (c) => {
    const { mode, baseUrl } = c.resolve<ServerConfig>(DI_KEYS.serverConfig);
    return new JWTAuthProvider({
      secureStore: c.resolve<SecureStoreAdapter>(DI_KEYS.secureStore),
      refresh: mode === 'unconfigured' ? undefined : { endpoint: `${baseUrl}/auth/refresh` },
      network: c.resolve<FetchNetworkClient>(DI_KEYS.networkClient),
      logger: c.resolve<Logger>(DI_KEYS.logger),
    });
  });
  // Use this client for your own API calls: it adds the token and refreshes it.
  singleton(DI_KEYS.apiClient, (c) => {
    const { baseUrl } = c.resolve<ServerConfig>(DI_KEYS.serverConfig);
    const host = /^https:\/\/([^/:?#]+)/i.exec(baseUrl)?.[1];
    return new AuthenticatedNetworkClient(
      c.resolve<FetchNetworkClient>(DI_KEYS.networkClient),
      c.resolve<JWTAuthProvider>(DI_KEYS.authProvider),
      host ? [host] : [],
    );
  });
  singleton(
    DI_KEYS.authService,
    (c) =>
      new AuthService({
        provider: c.resolve<JWTAuthProvider>(DI_KEYS.authProvider),
        network: c.resolve<FetchNetworkClient>(DI_KEYS.networkClient),
        secureStore: c.resolve<SecureStoreAdapter>(DI_KEYS.secureStore),
        server: c.resolve<ServerConfig>(DI_KEYS.serverConfig),
      }),
  );
  // The Features screen. It talks to an in-app fake server only.
  singleton(
    DI_KEYS.featureDemos,
    (c) => new FeatureDemos({ eventBus: c.resolve<EventBus>(DI_KEYS.eventBus) }),
  );
}

export function getAuthService(): AuthService {
  return AppContainer.resolve<AuthService>(DI_KEYS.authService);
}

/** Registers everything and restores the session. */
export async function bootstrap(overrides?: AppOverrides): Promise<void> {
  registerDependencies(overrides);
  await getAuthService().restore();
}
