/**
 * One entry per Services module, plus redaction and online/offline. `covers`
 * names the exports an entry shows. No request leaves the device: every network,
 * socket, store and sensor here is an in-app fake.
 */
import {
  createNetworkRequest,
  createStorageKey,
  createSyzygyTimestamp,
  stringStorageCodec,
  SyzygyDuration,
} from 'syzygy-foundation-rn';
import type { ConnectivityState, TimeProvider } from 'syzygy-foundation-rn';
import {
  AuthenticatedNetworkClient,
  AuthError,
  BACKOFF_BASE_MS,
  BACKOFF_CAP_MS,
  BACKOFF_MULTIPLIER,
  createAlertNotification,
  createMessageNotification,
  createNotificationPayload,
  createSilentNotification,
  DefaultDeviceProvider,
  DefaultPushProvider,
  extractExpFromJwt,
  FetchNetworkClient,
  isHostAllowed,
  isSensitiveKey,
  JWTAuthProvider,
  MAX_RETRY_ATTEMPTS,
  NativeWebSocketProvider,
  NetworkError,
  NetworkRemoteConfigProvider,
  parseNotificationPayload,
  PollingConnectivityProvider,
  PUSH_TOKEN_STORAGE_IDENTIFIER,
  REDACTED,
  redactHeaders,
  redactProperties,
  redactUrl,
  ReportedConnectivityProvider,
  retryDelayMs,
  SECURE_STORAGE_INDEX_KEY,
  SecureStorageProvider,
  SENSITIVE_KEYS,
  urlConnectivityCheck,
  utf8Decode,
  utf8Encode,
  WebSocketError,
} from 'syzygy-services-rn';
import type {
  BackoffClock,
  BiometricAuthenticator,
  Breadcrumb,
  ConnectivityCheck,
  CrashReporter,
  CrashUserContext,
  DefaultDeviceProviderOptions,
  DeviceProvider,
  ExtendedAnalyticsProvider,
  FetchNetworkClientOptions,
  FetchResponseLike,
  FileProvider,
  JWTAuthProviderOptions,
  MessageHandler,
  NativeWebSocketProviderOptions,
  NetworkRemoteConfigProviderOptions,
  NotificationHandler,
  NotificationPayload,
  PushAdapter,
  PushProvider,
  RemoteConfigProvider,
  RequestInterceptor,
  SecureStoreAdapter,
  StateChangeHandler,
  TokenListener,
  TokenRefreshConfig,
  WebSocketConnectionState,
  WebSocketFactory,
  WebSocketLike,
  WebSocketProvider,
} from 'syzygy-services-rn';
import {
  ConsoleAnalyticsProvider,
  ConsoleCrashReporter,
  InMemoryAnalyticsProvider,
  InMemoryCrashReporter,
  InMemoryPushProvider,
  InMemoryRemoteConfigProvider,
  InMemoryStorageProvider,
  InMemoryWebSocketProvider,
} from 'syzygy-services-rn/testing';
import type { CrashRecord, ErrorRecord } from 'syzygy-services-rn/testing';

import type { ShowcaseEntry } from '../ShowcaseEntry';
import { createFakeBackend, FAKE_BASE_URL, FAKE_HOST } from '../together/fakeBackend';

const get = (url: string): ReturnType<typeof createNetworkRequest> =>
  createNetworkRequest({ url, method: 'GET', headers: {} });

/** A fake HTTP response. */
const reply = async (status: number, body = ''): Promise<FetchResponseLike> => ({
  status,
  headers: { forEach: () => undefined },
  arrayBuffer: async () => new Uint8Array(utf8Encode(body)).buffer,
});

/** A clock that always shows 2030-01-01. */
const fixedClock: TimeProvider = {
  now: () => createSyzygyTimestamp(Date.UTC(2030, 0, 1)),
  since: (timestamp) =>
    SyzygyDuration.milliseconds(Date.UTC(2030, 0, 1) - timestamp.millisecondsSinceEpoch),
};

/** Stands in for the Keychain or Keystore. */
function fakeSecureStore(): SecureStoreAdapter {
  const values = new Map<string, string>();
  return {
    read: async (key) => values.get(key) ?? null,
    write: async (key, value) => {
      values.set(key, value);
    },
    delete: async (key) => {
      values.delete(key);
    },
  };
}

/** Stands in for a file library: files live in memory. */
function fakeFiles(): FileProvider {
  const files = new Map<string, Uint8Array>();
  const read = async (path: string): Promise<Uint8Array> => {
    const data = files.get(path);
    if (!data) throw new Error(`No file ${path}`);
    return data;
  };
  return {
    read,
    write: async (path, data) => {
      files.set(path, data);
    },
    delete: async (path) => files.delete(path),
    exists: (path) => files.has(path),
    mkdir: async () => undefined,
    rmdir: async (dir) => {
      [...files.keys()].filter((p) => p.startsWith(`${dir}/`)).forEach((p) => files.delete(p));
    },
    move: async (from, to) => {
      files.set(to, await read(from));
      files.delete(from);
    },
    copy: async (from, to) => {
      files.set(to, await read(from));
    },
    tempDir: () => '/tmp',
  };
}

/** A socket that opens at once and echoes what is sent. */
const echoSocket: WebSocketFactory = () => {
  const socket: WebSocketLike = {
    binaryType: 'arraybuffer',
    onopen: null,
    onclose: null,
    onerror: null,
    onmessage: null,
    send: (data) => socket.onmessage?.({ data }),
    close: () => undefined,
  };
  setTimeout(() => socket.onopen?.({}), 0);
  return socket;
};

const CONNECTIVITY_STATES: ConnectivityState[] = ['disconnected', 'connected', 'unknown'];

function leaveTrail(reporter: CrashReporter, user: CrashUserContext): void {
  reporter.setUserContext(user);
  reporter.leaveBreadcrumb('Opened showcase');
}

async function register(provider: PushProvider): Promise<string> {
  let heard: string | null = null;
  const listener: TokenListener = (token) => (heard = token);
  const stop = provider.onTokenChange(listener);
  const granted = await provider.requestPermission();
  provider.registerToken('fake-device-token');
  stop();
  return `permission: ${granted} · token: ${heard}`;
}

/** A fresh set of entries with their own state. */
export function createServicesEntries(): ShowcaseEntry[] {
  // Networking and auth, against the app's fake backend
  const backend = createFakeBackend(0);
  const network = new FetchNetworkClient({ fetch: backend.fetch });
  const biometric: BiometricAuthenticator = {
    isAvailable: () => true,
    authenticate: async () => true,
  };
  const refresh: TokenRefreshConfig = { endpoint: `${FAKE_BASE_URL}/auth/refresh` };
  const authOptions: JWTAuthProviderOptions = {
    storage: new InMemoryStorageProvider(),
    network,
    refresh,
    biometric,
  };
  const auth = new JWTAuthProvider(authOptions);
  const api = new AuthenticatedNetworkClient(network, auth, [FAKE_HOST]);
  const signIn = async (): Promise<void> => {
    await auth.restore();
    auth.authenticate(backend.initialTokens);
    await auth.flush();
  };

  const secure = new SecureStorageProvider(fakeSecureStore());
  const note = createStorageKey<string>('showcase.note', undefined, stringStorageCodec);
  const files = fakeFiles();

  const push = new InMemoryPushProvider();
  const deviceOptions: DefaultDeviceProviderOptions = {
    storage: new InMemoryStorageProvider(),
    appVersion: '3.5.7',
    osVersion: 'fake',
    isSimulator: true,
  };
  const device: DeviceProvider = new DefaultDeviceProvider(deviceOptions);

  const remoteOptions: NetworkRemoteConfigProviderOptions = {
    configUrl: `${FAKE_BASE_URL}/config`,
    network: new FetchNetworkClient({ fetch: () => reply(200, '{"banner":"Hello","limit":5}') }),
    timeProvider: fixedClock,
  };
  const remote: RemoteConfigProvider = new NetworkRemoteConfigProvider(remoteOptions);

  const analytics = new InMemoryAnalyticsProvider(fixedClock);
  const crashes = new InMemoryCrashReporter(fixedClock);

  const connectivity = new ReportedConnectivityProvider();
  connectivity.report('connected');

  return [
    {
      title: 'Networking',
      description:
        'FetchNetworkClient: typed NetworkErrors, retries and interceptors, with a fake server.',
      covers: [
        'FetchNetworkClient',
        'FetchNetworkClientOptions',
        'RequestInterceptor',
        'BackoffClock',
        'NetworkError',
        'retryDelayMs',
        'BACKOFF_BASE_MS',
        'BACKOFF_MULTIPLIER',
        'BACKOFF_CAP_MS',
        'MAX_RETRY_ATTEMPTS',
        'utf8Decode',
        'utf8Encode',
      ],
      actions: [
        {
          label: 'Load items',
          run: async () => {
            const response = await network.execute(get(`${FAKE_BASE_URL}/items`));
            return `${response.statusCode} ${utf8Decode(response.data)}`;
          },
        },
        {
          label: 'Ask for a missing page',
          run: async () => {
            try {
              await network.execute(get(`${FAKE_BASE_URL}/missing`));
              return 'no error';
            } catch (error) {
              if (!(error instanceof NetworkError)) return 'unexpected error';
              return `${error.code.rawValue}: ${error.message}`;
            }
          },
        },
        {
          label: 'Retry a failing server',
          run: async () => {
            const waits: number[] = [];
            const backoffClock: BackoffClock = async (ms) => void waits.push(ms);
            const addLanguage: RequestInterceptor = {
              intercept: (request) => ({
                ...request,
                headers: { ...request.headers, 'Accept-Language': 'en' },
              }),
            };
            const seen: string[] = [];
            const options: FetchNetworkClientOptions = {
              interceptors: [addLanguage],
              backoffClock,
              fetch: async (_url, { headers }) => {
                seen.push(headers['Accept-Language']);
                return reply(seen.length < 3 ? 503 : 200);
              },
            };
            const { statusCode } = await new FetchNetworkClient(options).execute(
              get(FAKE_BASE_URL),
            );
            return `${statusCode} after ${waits.length} retries · language sent: ${seen[0]}`;
          },
        },
        {
          label: 'Show retry rules',
          run: () =>
            `up to ${MAX_RETRY_ATTEMPTS} retries · base ${BACKOFF_BASE_MS} ms · ` +
            `×${BACKOFF_MULTIPLIER} · cap ${BACKOFF_CAP_MS} ms · ` +
            `Retry-After 2 waits ${retryDelayMs(0, '2')} ms`,
        },
      ],
    },
    {
      title: 'Authentication',
      description:
        'JWTAuthProvider and AuthenticatedNetworkClient. The server and sensor are fakes.',
      covers: [
        'JWTAuthProvider',
        'JWTAuthProviderOptions',
        'TokenRefreshConfig',
        'BiometricAuthenticator',
        'AuthenticatedNetworkClient',
        'isHostAllowed',
        'AuthError',
        'extractExpFromJwt',
      ],
      actions: [
        {
          label: 'Call with an expired token',
          run: async () => {
            await signIn();
            backend.expireAccessToken();
            const response = await api.execute(get(`${FAKE_BASE_URL}/secure/me`));
            return `${response.statusCode} after ${backend.refreshCount} refresh(es)`;
          },
        },
        {
          label: 'Refresh when signed out',
          run: async () => {
            await auth.restore();
            auth.signOut();
            try {
              await auth.refresh();
              return 'refreshed';
            } catch (error) {
              return error instanceof AuthError ? error.message : 'unexpected error';
            }
          },
        },
        {
          label: 'Check biometrics (fake)',
          run: async () =>
            `available: ${auth.canUseBiometric()} · passed: ` +
            `${await auth.authenticateWithBiometric('Unlock')} · ` +
            'a yes/no check only: it does not protect the token',
        },
        {
          label: 'Check token and host',
          run: () => {
            const exp = extractExpFromJwt('e30.eyJleHAiOjE4OTM0NTYwMDB9.x');
            return (
              `expires ${exp?.toDate().toISOString().slice(0, 10)} · ` +
              `token sent to ${FAKE_HOST}: ${isHostAllowed(FAKE_BASE_URL, [FAKE_HOST])}`
            );
          },
        },
      ],
    },
    {
      title: 'Storage',
      description: 'SecureStorageProvider over a SecureStoreAdapter, faked here in memory.',
      covers: [
        'SecureStorageProvider',
        'SecureStoreAdapter',
        'SECURE_STORAGE_INDEX_KEY',
        'InMemoryStorageProvider',
      ],
      actions: [
        {
          label: 'Save and read',
          run: async () => {
            await secure.set('kept', note);
            return `read: ${await secure.get(note)} · index: ${SECURE_STORAGE_INDEX_KEY}`;
          },
        },
        {
          label: 'Clear',
          run: async () => {
            await secure.clear();
            return `read: ${(await secure.get(note)) ?? 'nothing'}`;
          },
        },
      ],
    },
    {
      title: 'Files',
      description:
        'FileProvider, the file contract. An app connects a file library; this one is in memory.',
      covers: ['FileProvider'],
      actions: [
        {
          label: 'Write, move and read',
          run: async () => {
            await files.write('/tmp/a.txt', utf8Encode('file text'));
            await files.move('/tmp/a.txt', '/tmp/b.txt');
            const data = await files.read('/tmp/b.txt');
            return `b.txt: ${utf8Decode(data)} · a.txt exists: ${files.exists('/tmp/a.txt')}`;
          },
        },
      ],
    },
    {
      title: 'Push notifications',
      description:
        'DefaultPushProvider over a PushAdapter. The adapter and the notifications are fakes.',
      covers: [
        'DefaultPushProvider',
        'PushProvider',
        'PushAdapter',
        'NotificationPayload',
        'NotificationHandler',
        'TokenListener',
        'InMemoryPushProvider',
        'parseNotificationPayload',
        'createNotificationPayload',
        'createAlertNotification',
        'createMessageNotification',
        'createSilentNotification',
        'PUSH_TOKEN_STORAGE_IDENTIFIER',
      ],
      actions: [
        {
          label: 'Receive a notification',
          run: () => {
            let route = 'none';
            const handler: NotificationHandler = (payload) => (route = payload.route ?? 'none');
            const stop = push.onNotification(handler);
            push.simulateNotification(
              createNotificationPayload('Hi', 'There', { route: '/inbox' }),
            );
            stop();
            return `route: ${route}`;
          },
        },
        {
          label: 'Parse an APNs payload',
          run: () => {
            const payload: NotificationPayload = parseNotificationPayload({
              aps: { alert: { title: 'Sale', body: 'Today' } },
              url: '/sale',
            });
            return `${payload.title}: ${payload.body} → ${payload.route}`;
          },
        },
        {
          label: 'Build the other kinds',
          run: () =>
            [
              createAlertNotification('Alert', 'Check this'),
              createMessageNotification('Ada', 'Hello', 't1'),
              createSilentNotification({ sync: 'now' }),
            ]
              .map((payload) => payload.data.type)
              .join(', '),
        },
        {
          label: 'Register with a fake adapter',
          run: async () => {
            const adapter: PushAdapter = { requestPermission: async () => true };
            const provider = new DefaultPushProvider(adapter, new InMemoryStorageProvider());
            return register(provider).then(async (text) => {
              await provider.flush();
              return `${text} · stored as ${PUSH_TOKEN_STORAGE_IDENTIFIER}`;
            });
          },
        },
      ],
    },
    {
      title: 'Device',
      description:
        'DeviceProvider: an installation ID and app details. The device values are fakes.',
      covers: ['DeviceProvider', 'DefaultDeviceProvider', 'DefaultDeviceProviderOptions'],
      actions: [
        {
          label: 'Read the device',
          run: async () =>
            `${device.platform} ${device.osVersion} · app ${device.appVersion} · ` +
            `simulator: ${device.isSimulator} · id ${await device.deviceId}`,
        },
      ],
    },
    {
      title: 'Remote config',
      description: 'RemoteConfigProvider: typed values with a cache, from a fake server.',
      covers: [
        'RemoteConfigProvider',
        'NetworkRemoteConfigProvider',
        'InMemoryRemoteConfigProvider',
      ],
      actions: [
        {
          label: 'Fetch',
          run: async () => {
            await remote.fetch();
            return `banner: ${remote.getString('banner')} · limit: ${remote.getInt('limit')}`;
          },
        },
        {
          label: 'Use seeded values',
          run: async () => {
            const seeded = new InMemoryRemoteConfigProvider({ dark: true }, fixedClock);
            await seeded.fetch();
            const fetched = new Date(seeded.lastFetchTime ?? 0).toISOString().slice(0, 10);
            return `dark: ${seeded.getBoolean('dark')} · fetched ${fetched}`;
          },
        },
      ],
    },
    {
      title: 'Analytics',
      description:
        'ExtendedAnalyticsProvider: events and screen views, in memory, with secrets hidden.',
      covers: [
        'ExtendedAnalyticsProvider',
        'InMemoryAnalyticsProvider',
        'ConsoleAnalyticsProvider',
      ],
      actions: [
        {
          label: 'Track a screen',
          run: () => {
            const provider: ExtendedAnalyticsProvider = analytics;
            provider.trackScreen('Showcase', { email: 'ada@example.com' });
            const event = analytics.events[analytics.events.length - 1];
            return (
              `${event.name} · email: ${String(event.properties.email)} · ` +
              `events: ${analytics.events.length}`
            );
          },
        },
        {
          label: 'Track to the console',
          run: () => {
            new ConsoleAnalyticsProvider().trackScreen('Showcase');
            return 'Printed to the console in debug builds';
          },
        },
      ],
    },
    {
      title: 'Crash reporting',
      description: 'CrashReporter: breadcrumbs and reports, kept in memory, with secrets hidden.',
      covers: [
        'CrashReporter',
        'Breadcrumb',
        'CrashUserContext',
        'InMemoryCrashReporter',
        'CrashRecord',
        'ErrorRecord',
        'ConsoleCrashReporter',
      ],
      actions: [
        {
          label: 'Record an error',
          run: () => {
            const user: CrashUserContext = { userId: 'user-42' };
            leaveTrail(crashes, user);
            crashes.recordError(new Error('Pretend failure'), { token: 'abc' });
            const last: ErrorRecord = crashes.errors[crashes.errors.length - 1];
            const crumb: Breadcrumb = crashes.breadcrumbs[crashes.breadcrumbs.length - 1];
            return (
              `token: ${last.metadata.token} · ` +
              `breadcrumb at ${new Date(crumb.timestamp).toISOString().slice(0, 10)}`
            );
          },
        },
        {
          label: 'Report a crash',
          run: () => {
            crashes.reportCrash('Pretend crash at https://api.invalid/?token=abc');
            const last: CrashRecord = crashes.crashes[crashes.crashes.length - 1];
            return last.message;
          },
        },
        {
          label: 'Report to the console',
          run: () => {
            new ConsoleCrashReporter().leaveBreadcrumb('Showcase breadcrumb');
            return 'Printed to the console';
          },
        },
      ],
    },
    {
      title: 'WebSocket',
      description: 'NativeWebSocketProvider over a fake socket that echoes.',
      covers: [
        'WebSocketProvider',
        'NativeWebSocketProvider',
        'NativeWebSocketProviderOptions',
        'WebSocketFactory',
        'WebSocketLike',
        'InMemoryWebSocketProvider',
        'WebSocketError',
      ],
      actions: [
        {
          label: 'Send and receive',
          run: async () => {
            const options: NativeWebSocketProviderOptions = { webSocketFactory: echoSocket };
            const socket: WebSocketProvider = new NativeWebSocketProvider(options);
            const states: WebSocketConnectionState[] = [];
            const onState: StateChangeHandler = (state) => states.push(state);
            let received = '';
            const onMessage: MessageHandler = (message) => (received = String(message));
            socket.onStateChange(onState);
            socket.onMessage(onMessage);
            await socket.connect('wss://socket.invalid');
            await socket.sendText('ping');
            socket.disconnect();
            return `echo: ${received} · ${states.join(', ')}`;
          },
        },
        {
          label: 'Send before connecting',
          run: async () => {
            try {
              await new InMemoryWebSocketProvider().sendText('early');
              return 'sent';
            } catch (error) {
              return error instanceof WebSocketError ? error.message : 'unexpected error';
            }
          },
        },
      ],
    },
    {
      title: 'Redaction',
      description:
        'redactUrl, redactHeaders and redactProperties hide secrets before they are logged.',
      covers: [
        'redactUrl',
        'redactHeaders',
        'redactProperties',
        'isSensitiveKey',
        'SENSITIVE_KEYS',
        'REDACTED',
      ],
      actions: [
        {
          label: 'Redact a URL',
          run: () => redactUrl('https://ada:pw@api.invalid/search?q=shoes&key=abc&otp=1234'),
        },
        {
          label: 'Redact an address with a space',
          run: () => {
            const { page } = redactProperties({
              page: 'https://api.invalid/login?password=correct horse',
            });
            return page;
          },
        },
        {
          label: 'Redact headers and properties',
          run: () =>
            JSON.stringify({
              headers: redactHeaders({ Authorization: 'Bearer abc', Accept: 'text/plain' }),
              properties: redactProperties({ user: { cvv: '123' }, page: 2 }),
            }),
        },
        {
          label: 'Count the names',
          run: () =>
            `${SENSITIVE_KEYS.length} names become ${REDACTED} · ` +
            `X-Auth-Token sensitive: ${isSensitiveKey('X-Auth-Token')}`,
        },
      ],
    },
    {
      title: 'Online and offline',
      description: 'ReportedConnectivityProvider: your detector reports the state; here you do.',
      covers: [
        'ReportedConnectivityProvider',
        'PollingConnectivityProvider',
        'ConnectivityCheck',
        'urlConnectivityCheck',
      ],
      watch: (show) => connectivity.subscribe((state) => show(`State: ${state}`)),
      actions: [
        ...CONNECTIVITY_STATES.map((state) => ({
          label: `Report ${state}`,
          run: () => {
            connectivity.report(state);
            return `connected: ${connectivity.isConnected}`;
          },
        })),
        {
          label: 'Poll a fake server',
          run: async () => {
            const check: ConnectivityCheck = urlConnectivityCheck(`${FAKE_BASE_URL}/ping`, () =>
              reply(204),
            );
            const polling = new PollingConnectivityProvider(check);
            await polling.refresh();
            const state = polling.state;
            polling.dispose();
            return `polled: ${state}`;
          },
        },
      ],
    },
  ];
}
