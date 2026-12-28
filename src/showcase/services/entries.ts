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
import type { TimeProvider } from 'syzygy-foundation-rn';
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
  BiometricAuthenticator,
  FetchFunction,
  FileProvider,
  SecureStoreAdapter,
  WebSocketLike,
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

import {
  createFakeBackend,
  FAKE_BASE_URL,
  FAKE_HOST,
} from '../../features/features/data/fakeBackend';
import type { ShowcaseEntry } from '../foundation/entries';

const get = (url: string): ReturnType<typeof createNetworkRequest> =>
  createNetworkRequest({ url, method: 'GET', headers: {} });

/** A fake HTTP response. */
const reply = (status: number, body = ''): ReturnType<FetchFunction> =>
  Promise.resolve({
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
function echoSocket(): WebSocketLike {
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
  const auth = new JWTAuthProvider({
    storage: new InMemoryStorageProvider(),
    network,
    refresh: { endpoint: `${FAKE_BASE_URL}/auth/refresh` },
    biometric,
  });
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
  const device = new DefaultDeviceProvider({
    storage: new InMemoryStorageProvider(),
    appVersion: '3.5.7',
    osVersion: 'fake',
    isSimulator: true,
  });

  const remote = new NetworkRemoteConfigProvider({
    configUrl: `${FAKE_BASE_URL}/config`,
    network: new FetchNetworkClient({ fetch: () => reply(200, '{"banner":"Hello","limit":5}') }),
    timeProvider: fixedClock,
  });

  const analytics = new InMemoryAnalyticsProvider(fixedClock);
  const crashes = new InMemoryCrashReporter(fixedClock);

  const connectivity = new ReportedConnectivityProvider();
  connectivity.report('connected');

  return [
    {
      title: 'Networking',
      description: 'A fetch client with typed errors and retries, answered by a fake server.',
      covers: [
        'FetchNetworkClient',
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
      description: 'Tokens, refresh and a biometric check. The server and sensor are fakes.',
      covers: [
        'JWTAuthProvider',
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
      title: 'Secure storage',
      description: 'Key-value storage over the app’s secure store, faked here in memory.',
      covers: ['SecureStorageProvider', 'SECURE_STORAGE_INDEX_KEY', 'InMemoryStorageProvider'],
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
      description: 'The file contract. React Native needs a file library; this one is in memory.',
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
      description: 'Permission, token and routing. No push service: notifications are made here.',
      covers: [
        'DefaultPushProvider',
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
            const stop = push.onNotification((payload) => (route = payload.route ?? 'none'));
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
            const payload = parseNotificationPayload({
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
          label: 'Register without an adapter',
          run: async () => {
            const plain = new DefaultPushProvider(undefined, new InMemoryStorageProvider());
            const granted = await plain.requestPermission();
            plain.registerToken('fake-device-token');
            await plain.flush();
            return (
              `permission: ${granted} · token: ${plain.deviceToken} · ` +
              `stored as ${PUSH_TOKEN_STORAGE_IDENTIFIER}`
            );
          },
        },
      ],
    },
    {
      title: 'Device',
      description: 'An installation ID and app details. The device values are fakes.',
      covers: ['DefaultDeviceProvider'],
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
      description: 'Typed values with a cache, from a fake server.',
      covers: ['NetworkRemoteConfigProvider', 'InMemoryRemoteConfigProvider'],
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
      description: 'Screen views and events, kept in memory with sensitive values redacted.',
      covers: ['InMemoryAnalyticsProvider', 'ConsoleAnalyticsProvider'],
      actions: [
        {
          label: 'Track a screen',
          run: () => {
            analytics.trackScreen('Showcase', { email: 'ada@example.com' });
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
      description: 'Breadcrumbs and reports, kept on the device with secrets redacted.',
      covers: ['InMemoryCrashReporter', 'ConsoleCrashReporter'],
      actions: [
        {
          label: 'Record an error',
          run: () => {
            crashes.leaveBreadcrumb('Opened showcase');
            crashes.recordError(new Error('Pretend failure'), { token: 'abc' });
            const last = crashes.breadcrumbs[crashes.breadcrumbs.length - 1];
            return (
              `token: ${crashes.errors[crashes.errors.length - 1].metadata.token} · ` +
              `breadcrumb at ${new Date(last.timestamp).toISOString().slice(0, 10)}`
            );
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
      description: 'Connect, send and receive over a fake socket that echoes.',
      covers: ['NativeWebSocketProvider', 'InMemoryWebSocketProvider', 'WebSocketError'],
      actions: [
        {
          label: 'Send and receive',
          run: async () => {
            const socket = new NativeWebSocketProvider({ webSocketFactory: echoSocket });
            let received = '';
            socket.onMessage((message) => (received = String(message)));
            await socket.connect('wss://socket.invalid');
            await socket.sendText('ping');
            socket.dispose();
            return `echo: ${received}`;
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
      description: 'Secrets are hidden in URLs, headers and properties before they are logged.',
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
      title: 'Online/offline',
      description:
        'Your own detector reports the state; here the switch does. Polling uses a fake server.',
      covers: [
        'ReportedConnectivityProvider',
        'PollingConnectivityProvider',
        'urlConnectivityCheck',
      ],
      watch: (show) => connectivity.subscribe((state) => show(`State: ${state}`)),
      toggle: {
        label: 'Pretend offline',
        onChange: (offline) => connectivity.report(offline ? 'disconnected' : 'connected'),
      },
      actions: [
        {
          label: 'Poll a fake server',
          run: async () => {
            const check = urlConnectivityCheck(`${FAKE_BASE_URL}/ping`, () => reply(204));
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
