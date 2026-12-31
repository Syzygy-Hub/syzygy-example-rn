/**
 * The composition root: every dependency is registered here, and nowhere else.
 * `bootstrap()` is awaited before the first screen is shown. In Demo mode the
 * network client talks to the in-app `DemoBackend` and nothing leaves the device.
 */
import { AppState } from 'react-native';
import { FakeLLMProvider, InMemoryMemoryManager } from 'syzygy-ai-rn';
import type { HttpTransport, LLMProvider, MemoryManager } from 'syzygy-ai-rn';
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
import type { AnalyticsProvider, StorageProvider } from 'syzygy-foundation-rn';
import {
  AuthenticatedNetworkClient,
  FetchNetworkClient,
  JWTAuthProvider,
  ReportedConnectivityProvider,
  SecureStorageProvider,
} from 'syzygy-services-rn';
import type { CrashReporter, FetchFunction, SecureStoreAdapter } from 'syzygy-services-rn';
import { ConsoleAnalyticsProvider } from 'syzygy-services-rn/testing';

import { API_BASE_URLS, apiBaseUrlKey, createConfig } from '../config/environment';
import { isHttps, resolveBaseUrl } from '../config/server';
import { NoopCrashReporter } from '../crash/crashReporting';
import { DEMO_BASE_URL, DemoBackend } from '../demo/DemoBackend';
import { ActivityStore } from '../features/activity/ActivityStore';
import { AISettingsStore } from '../features/assistant/aiSettings';
import { AssistantConfiguration } from '../features/assistant/AssistantConfiguration';
import { AssistantStore } from '../features/assistant/AssistantStore';
import { AuthService } from '../features/auth/AuthService';
import { ProfileStore } from '../features/home/ProfileStore';
import { AppSettings } from '../features/settings/AppSettings';
import { asyncStorageProvider } from '../storage/asyncStorageProvider';
import { keychainSecureStore } from '../storage/keychainSecureStore';
import { prefixedSecureStore } from '../storage/prefixedSecureStore';

export const AppContainer = new Container();

export const DI_KEYS = {
  logger: 'logger',
  configRegistry: 'configRegistry',
  apiBaseUrl: 'apiBaseUrl',
  crashReporter: 'crashReporter',
  storage: 'storage',
  secureStore: 'secureStore',
  demoSecureStore: 'demoSecureStore',
  secureStorage: 'secureStorage',
  networkClient: 'networkClient',
  authProvider: 'authProvider',
  apiClient: 'apiClient',
  connectivity: 'connectivity',
  analytics: 'analytics',
  eventBus: 'eventBus',
  featureFlagProvider: 'featureFlagProvider',
  scheduler: 'scheduler',
  appLifecycleTracker: 'appLifecycleTracker',
  router: 'router',
  llmProvider: 'llmProvider',
  memoryManager: 'memoryManager',
  appSettings: 'appSettings',
  authService: 'authService',
  profileStore: 'profileStore',
  activityStore: 'activityStore',
  assistantConfiguration: 'assistantConfiguration',
  assistantStore: 'assistantStore',
} as const;

/** Replacements used by tests. */
export interface AppOverrides {
  isDebug?: boolean;
  apiBaseUrls?: typeof API_BASE_URLS;
  storage?: StorageProvider;
  secureStore?: SecureStoreAdapter;
  fetch?: FetchFunction;
  /** How long the demo backend and the demo assistant wait before each piece. */
  demoDelayMs?: number;
  /** How the assistant reaches a real provider. Demo mode never uses it. */
  aiTransport?: HttpTransport;
}

/** Drops analytics events. Release builds use it until you register your own. */
const silentAnalytics: AnalyticsProvider = {
  track() {},
  identify() {},
  reset() {},
};

/** One for the life of the app: the crash hook in `App.tsx` keeps using it. */
const crashReporter: CrashReporter = new NoopCrashReporter();

/** What `rebuildDependencies()` has to stop. */
const disposers: (() => void)[] = [];
let currentOverrides: AppOverrides | undefined;

export function registerDependencies(overrides: AppOverrides = {}): void {
  const isDebug = overrides.isDebug ?? __DEV__;

  const singleton = <T>(key: string, factory: (container: Container) => T): void =>
    AppContainer.register(key, Lifetime.Singleton, factory);
  // Read when a dependency is first used, after `bootstrap()` has loaded the settings.
  const isDemo = (c: Container): boolean => c.resolve<AppSettings>(DI_KEYS.appSettings).isDemoMode;

  // Logging, configuration and crash reporting.
  singleton(DI_KEYS.logger, () => {
    const logger = new Logger();
    // No destination in release: nothing is logged.
    if (isDebug) {
      logger.addDestination(new ConsoleLogDestination(), LogLevel.Debug);
    }
    return logger;
  });
  singleton(DI_KEYS.configRegistry, () => createConfig(isDebug, overrides.apiBaseUrls));
  singleton(DI_KEYS.apiBaseUrl, (c) =>
    isDemo(c)
      ? DEMO_BASE_URL
      : resolveBaseUrl(
          c.resolve<ConfigRegistry>(DI_KEYS.configRegistry).get(apiBaseUrlKey),
          isDebug,
        ),
  );
  singleton(DI_KEYS.crashReporter, () => crashReporter);

  // Storage. `storage` is not encrypted: tokens and keys belong in `secureStorage`.
  singleton(DI_KEYS.storage, () => overrides.storage ?? asyncStorageProvider);
  singleton(
    DI_KEYS.appSettings,
    (c) =>
      new AppSettings(c.resolve<StorageProvider>(DI_KEYS.storage), (error) =>
        crashReporter.recordError(error),
      ),
  );
  // Demo tokens have names of their own, so a real session is kept while Demo mode is on.
  const realSecureStore = overrides.secureStore ?? keychainSecureStore;
  singleton(DI_KEYS.demoSecureStore, () => prefixedSecureStore(realSecureStore, 'demo.'));
  singleton(DI_KEYS.secureStore, (c) =>
    isDemo(c) ? c.resolve<SecureStoreAdapter>(DI_KEYS.demoSecureStore) : realSecureStore,
  );
  singleton(
    DI_KEYS.secureStorage,
    (c) => new SecureStorageProvider(c.resolve<SecureStoreAdapter>(DI_KEYS.secureStore)),
  );

  // Network and auth.
  singleton(
    DI_KEYS.networkClient,
    (c) =>
      new FetchNetworkClient({
        fetch: isDemo(c) ? new DemoBackend(overrides.demoDelayMs).fetch : overrides.fetch,
        logger: isDebug ? c.resolve<Logger>(DI_KEYS.logger) : undefined,
      }),
  );
  singleton(DI_KEYS.authProvider, (c) => {
    const baseUrl = c.resolve<string>(DI_KEYS.apiBaseUrl);
    return new JWTAuthProvider({
      secureStore: c.resolve<SecureStoreAdapter>(DI_KEYS.secureStore),
      // Without an https address there is nothing to refresh against.
      refresh: isHttps(baseUrl) ? { endpoint: `${baseUrl}/auth/refresh` } : undefined,
      network: c.resolve<FetchNetworkClient>(DI_KEYS.networkClient),
      logger: c.resolve<Logger>(DI_KEYS.logger),
    });
  });
  // Use this client for your own API calls: it adds the token and refreshes it.
  singleton(DI_KEYS.apiClient, (c) => {
    const baseUrl = c.resolve<string>(DI_KEYS.apiBaseUrl);
    const host = /^https:\/\/([^/:?#]+)/i.exec(baseUrl)?.[1];
    return new AuthenticatedNetworkClient(
      c.resolve<FetchNetworkClient>(DI_KEYS.networkClient),
      c.resolve<JWTAuthProvider>(DI_KEYS.authProvider),
      host ? [host] : [],
    );
  });

  // Online/offline: `unknown` until the app reports a state.
  singleton(DI_KEYS.connectivity, () => new ReportedConnectivityProvider());
  singleton<AnalyticsProvider>(DI_KEYS.analytics, () =>
    isDebug ? new ConsoleAnalyticsProvider() : silentAnalytics,
  );

  // Core pieces.
  singleton(DI_KEYS.eventBus, () => new EventBus());
  singleton(DI_KEYS.featureFlagProvider, () => new InMemoryFeatureFlagProvider());
  singleton(DI_KEYS.scheduler, () => new DefaultScheduler());
  singleton(DI_KEYS.appLifecycleTracker, () => {
    const { tracker, remove } = AppLifecycleTracker.fromAppState(AppState);
    disposers.push(remove);
    return tracker;
  });
  singleton(DI_KEYS.router, () => new Router());

  // AI: the fake provider needs no key or network.
  singleton<LLMProvider>(
    DI_KEYS.llmProvider,
    () => new FakeLLMProvider({ delayMs: overrides.demoDelayMs }),
  );
  singleton(DI_KEYS.memoryManager, () => new InMemoryMemoryManager());

  // The app's own services and data.
  singleton(
    DI_KEYS.authService,
    (c) =>
      new AuthService({
        provider: c.resolve<JWTAuthProvider>(DI_KEYS.authProvider),
        network: c.resolve<FetchNetworkClient>(DI_KEYS.networkClient),
        secureStorage: c.resolve<SecureStorageProvider>(DI_KEYS.secureStorage),
        baseUrl: c.resolve<string>(DI_KEYS.apiBaseUrl),
      }),
  );
  singleton(
    DI_KEYS.profileStore,
    (c) => new ProfileStore(c.resolve(DI_KEYS.apiClient), c.resolve(DI_KEYS.apiBaseUrl)),
  );
  singleton(
    DI_KEYS.activityStore,
    (c) => new ActivityStore(c.resolve(DI_KEYS.apiClient), c.resolve(DI_KEYS.apiBaseUrl)),
  );
  singleton(DI_KEYS.assistantConfiguration, (c) => {
    // API keys have names of their own, untouched by sign-out and Demo mode.
    const keys = new SecureStorageProvider(prefixedSecureStore(realSecureStore, 'ai.'));
    return new AssistantConfiguration({
      isDemoMode: isDemo(c),
      store: new AISettingsStore(c.resolve<StorageProvider>(DI_KEYS.storage), keys),
      demoProvider: c.resolve<LLMProvider>(DI_KEYS.llmProvider),
      transport: overrides.aiTransport,
    });
  });
  singleton(DI_KEYS.assistantStore, (c) => {
    const configuration = c.resolve<AssistantConfiguration>(DI_KEYS.assistantConfiguration);
    const settings = c.resolve<AppSettings>(DI_KEYS.appSettings);
    const store = new AssistantStore(configuration, (choice) => settings.setAppearance(choice));
    configuration.onProviderChange = store.clear;
    return store;
  });
}

export function getAuthService(): AuthService {
  return AppContainer.resolve<AuthService>(DI_KEYS.authService);
}

/** Registers everything, starts lifecycle tracking, and loads the settings and the session. */
export async function bootstrap(overrides?: AppOverrides): Promise<void> {
  currentOverrides = overrides;
  registerDependencies(overrides);
  AppContainer.resolve<AppLifecycleTracker>(DI_KEYS.appLifecycleTracker);
  await AppContainer.resolve<AppSettings>(DI_KEYS.appSettings).load();
  await AppContainer.resolve<AssistantConfiguration>(DI_KEYS.assistantConfiguration).load();
  const auth = getAuthService();
  // However the user is signed out, nothing of theirs stays behind.
  auth.subscribe(() => {
    if (auth.getStatus() === 'signedOut') {
      AppContainer.resolve<ProfileStore>(DI_KEYS.profileStore).clear();
      AppContainer.resolve<ActivityStore>(DI_KEYS.activityStore).clear();
      AppContainer.resolve<AssistantStore>(DI_KEYS.assistantStore).clear();
      AppContainer.resolve<MemoryManager>(DI_KEYS.memoryManager).clear();
    }
  });
  await auth.restore();
}

/** Stops the present dependencies and builds new ones, for a change of Demo mode. */
export async function rebuildDependencies(): Promise<void> {
  AppContainer.resolve<AssistantStore>(DI_KEYS.assistantStore).clear();
  AppContainer.resolve<AuthenticatedNetworkClient>(DI_KEYS.apiClient).dispose();
  AppContainer.resolve<FetchNetworkClient>(DI_KEYS.networkClient).dispose();
  disposers.splice(0).forEach((dispose) => dispose());
  AppContainer.resetRegistrations();
  await bootstrap(currentOverrides);
}
