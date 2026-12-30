/**
 * One entry per public Foundation feature. `covers` names the exports an entry
 * shows. Anything that would need a server or hardware uses a fake.
 */
import {
  areLoadStatesEqual,
  analyticsEventsEqual,
  analyticsValuesEqual,
  appendPage,
  AuthState,
  BaseLogger,
  createAnalyticsEvent,
  createNetworkRequest,
  createNetworkResponse,
  createPage,
  createPaginationRequest,
  createStorageKey,
  createSyzygyTimestamp,
  decodeStorageValue,
  encodeStorageValue,
  isConnected,
  isExpired,
  isRetryable,
  jsonStorageCodec,
  LoadState,
  LogLevel,
  NetworkMethod,
  networkRequestsEqual,
  networkResponsesEqual,
  pagesEqual,
  stringStorageCodec,
  SystemTimeProvider,
  SyzygyDuration,
  SyzygyEnvironment,
  SyzygyErrorCode,
  SyzygyErrorSeverity,
  SyzygyFoundationError,
  SyzygyID,
  SyzygyStorageError,
  SyzygyTimestamp,
  SyzygyVersion,
  ValidationResult,
  WebSocketError,
} from 'syzygy-foundation-rn';
import type {
  AnalyticsEvent,
  AnalyticsProperties,
  AnalyticsProvider,
  AnalyticsValue,
  AuthProvider,
  AuthStateListener,
  AuthToken,
  ConnectivityProvider,
  ConnectivityState,
  ConnectivityStateListener,
  LogEntry,
  LoggerProtocol,
  MessageHandler,
  NetworkClientProtocol,
  NetworkRequest,
  NetworkResponse,
  Page,
  PaginationRequest,
  StateChangeHandler,
  StorageCodec,
  StorageKey,
  StorageProvider,
  SyzygyBuildInfo,
  SyzygyConfiguration,
  SyzygyDateStyle,
  SyzygyError,
  SyzygyFoundationErrorKind,
  TimeProvider,
  ValidationRule,
  WebSocketConnectionState,
  WebSocketMessage,
  WebSocketProvider,
} from 'syzygy-foundation-rn';
import {
  FixedTimeProvider,
  Fixtures,
  MockAuthProvider,
  MockConnectivityProvider,
  MockLogger,
  MockNetworkClient,
  MockStorageProvider,
  MockWebSocketProvider,
  SpyAnalyticsProvider,
} from 'syzygy-foundation-rn/testing';
import type { FixtureProvider } from 'syzygy-foundation-rn/testing';

import type { ShowcaseEntry } from '../ShowcaseEntry';

import { showcaseDateFormatting } from './showcaseDateFormatting';

const STYLES: SyzygyDateStyle[] = ['short', 'medium', 'time', 'relative'];
const ERROR_KINDS: SyzygyFoundationErrorKind[] = ['network', 'cancelled'];

function tellTime(clock: TimeProvider): string {
  const start = createSyzygyTimestamp(0);
  const hours = Math.floor(clock.since(start).seconds / 3600);
  return `${clock.now().toDate().toISOString()} · ${hours} h since 1970`;
}

/** A fresh set of entries with their own state. */
export function createFoundationEntries(): ShowcaseEntry[] {
  // LoadState and appendPage
  let screen = LoadState.loading<string>();
  let list = LoadState.loading<Page<string>>();
  const describeScreen = (): string =>
    `${screen.status} · value: ${screen.value ?? 'none'} · isLoading: ${screen.isLoading}` +
    (screen.error ? ` · error: ${screen.error.code}` : '') +
    ` · mapped: ${screen.map((v) => v.toUpperCase()).value ?? 'none'}`;
  const addPage = (pageNumber: number): string => {
    const items = [1, 2].map((i) => `item ${(pageNumber - 1) * 2 + i}`);
    list = appendPage(list, createPage({ items, totalCount: 6, pageNumber, pageSize: 2 }));
    const page = list.value;
    return page
      ? `${list.status} · page ${page.pageNumber}: ${page.items.join(', ')}`
      : list.status;
  };
  const nextPage = (): number => (list.value?.pageNumber ?? 0) + 1;

  // Fakes
  const storage: StorageProvider = new MockStorageProvider();
  const counterKey: StorageKey<number> = createStorageKey<number>('showcase.counter', 0);
  const socket = new MockWebSocketProvider();
  const connectivity = new MockConnectivityProvider();
  const auth: AuthProvider = new MockAuthProvider();
  const logger = new MockLogger();
  const analytics = new SpyAnalyticsProvider();

  return [
    {
      title: 'Load state',
      description: 'LoadState: screen state that keeps the last value during a refresh or failure.',
      covers: ['LoadState', 'areLoadStatesEqual'],
      actions: [
        {
          label: 'Compare two failures',
          run: () => {
            const failed = () => LoadState.failed<string>(new SyzygyFoundationError('timeout'));
            return `Same error, same state: ${areLoadStatesEqual(failed(), failed())}`;
          },
        },
        {
          label: 'Start loading',
          run: () => {
            screen = screen.startLoading();
            return describeScreen();
          },
        },
        {
          label: 'Succeed',
          run: () => {
            screen = screen.succeed('news');
            return describeScreen();
          },
        },
        {
          label: 'Succeed empty',
          run: () => {
            screen = screen.succeed('', true);
            return describeScreen();
          },
        },
        {
          label: 'Fail',
          run: () => {
            screen = screen.fail(new SyzygyFoundationError('timeout'));
            return describeScreen();
          },
        },
      ],
    },
    {
      title: 'Paging',
      description:
        'appendPage joins the next Page onto the list; a PaginationRequest asks for one.',
      covers: [
        'appendPage',
        'createPage',
        'Page',
        'PaginationRequest',
        'createPaginationRequest',
        'pagesEqual',
      ],
      actions: [
        { label: 'Load next page', run: () => addPage(nextPage()) },
        { label: 'Repeat last page', run: () => addPage(Math.max(1, nextPage() - 1)) },
        { label: 'Reload page 1', run: () => addPage(1) },
        {
          label: 'Describe page 2',
          run: () => {
            const request: PaginationRequest = createPaginationRequest({
              pageNumber: 2,
              pageSize: 10,
            });
            const page = createPage({ items: ['a'], totalCount: 25, ...request });
            return (
              `page ${page.pageNumber} of ${page.totalPages} · next: ${page.hasNextPage}` +
              ` · previous: ${page.hasPreviousPage} · empty: ${page.isEmpty}` +
              ` · equals itself: ${pagesEqual(page, page)}`
            );
          },
        },
      ],
    },
    {
      title: 'Retryable errors',
      description: 'isRetryable says whether an error code is worth trying again.',
      covers: ['isRetryable'],
      actions: [
        {
          label: 'Check codes',
          run: () =>
            [
              SyzygyErrorCode.timeout,
              SyzygyErrorCode.serverError,
              SyzygyErrorCode.networkUnavailable,
              SyzygyErrorCode.forbidden,
            ]
              .map((code) => `${code}: ${isRetryable(code) ? 'retry' : 'do not retry'}`)
              .join('\n'),
        },
        {
          label: 'Check an error',
          run: () =>
            `Network error retryable: ${isRetryable(new SyzygyFoundationError('network'))}`,
        },
      ],
    },
    {
      title: 'Date formatting',
      description: 'The DateFormatting contract; this formatter is written in the showcase.',
      covers: ['DateFormatting', 'SyzygyDateStyle', 'createSyzygyTimestamp', 'SyzygyTimestamp'],
      actions: [
        {
          label: 'Format two hours ago',
          run: () => {
            const now = SyzygyTimestamp.now();
            const then = createSyzygyTimestamp(now.millisecondsSinceEpoch - 2 * 3_600_000);
            return STYLES.map(
              (style) => `${style}: ${showcaseDateFormatting.format(then, style, now)}`,
            ).join('\n');
          },
        },
      ],
    },
    {
      title: 'IDs',
      description: 'SyzygyID: typed identifiers, with a generator you can replace.',
      covers: ['SyzygyID'],
      actions: [
        { label: 'Generate', run: () => SyzygyID.generate<'User'>().rawValue },
        {
          label: 'Use a fixed generator',
          run: () => {
            SyzygyID.setGenerator(() => 'user-42');
            const id = SyzygyID.generate<'User'>();
            SyzygyID.setGenerator(undefined);
            return `${id} · equals user-42: ${id.equals(new SyzygyID<'User'>('user-42'))}`;
          },
        },
      ],
    },
    {
      title: 'Time',
      description: 'SyzygyTimestamp, and a TimeProvider you can swap for a fixed one.',
      covers: ['TimeProvider', 'SystemTimeProvider', 'FixedTimeProvider'],
      actions: [
        { label: 'System clock', run: () => tellTime(new SystemTimeProvider()) },
        {
          label: 'Fixed clock',
          run: () => tellTime(new FixedTimeProvider(createSyzygyTimestamp(90_000))),
        },
      ],
    },
    {
      title: 'Duration',
      description: 'SyzygyDuration: a length of time, read in any unit.',
      covers: ['SyzygyDuration'],
      actions: [
        {
          label: 'Convert 90 seconds',
          run: () => {
            const length = SyzygyDuration.seconds(90);
            return `${length.seconds} s = ${length.minutes} min = ${length.milliseconds} ms`;
          },
        },
      ],
    },
    {
      title: 'Validation contract',
      description: 'A ValidationRule and its valid or invalid ValidationResult.',
      covers: ['ValidationRule', 'ValidationResult'],
      actions: ['ada@example.com', 'ada'].map((value) => ({
        label: `Check "${value}"`,
        run: () => {
          const email: ValidationRule<string> = {
            validate: (text) =>
              text.includes('@')
                ? ValidationResult.valid()
                : ValidationResult.invalid(['Enter an email address']),
          };
          const result = email.validate(value);
          return result.isValid ? 'valid' : result.messages.join(', ');
        },
      })),
    },
    {
      title: 'Network contract',
      description:
        'NetworkClientProtocol with its NetworkRequest and NetworkResponse, answered by a fake.',
      covers: [
        'NetworkClientProtocol',
        'NetworkRequest',
        'NetworkResponse',
        'NetworkMethod',
        'createNetworkRequest',
        'createNetworkResponse',
        'networkRequestsEqual',
        'networkResponsesEqual',
        'MockNetworkClient',
      ],
      actions: [200, 503].map((statusCode) => ({
        label: `Get a ${statusCode}`,
        run: async () => {
          const fake = new MockNetworkClient();
          const client: NetworkClientProtocol = fake;
          const request: NetworkRequest = createNetworkRequest({
            url: 'https://fake.invalid/items',
            method: NetworkMethod.GET,
            headers: {},
          });
          const queued: NetworkResponse = createNetworkResponse({
            statusCode,
            data: new Uint8Array(),
            headers: {},
          });
          fake.responses.push(queued);
          const response = await client.execute(request);
          return (
            `${request.method} ${response.statusCode} · success: ${response.isSuccess}` +
            ` · server error: ${response.isServerError}` +
            ` · same request: ${networkRequestsEqual(request, fake.requests[0])}` +
            ` · same response: ${networkResponsesEqual(queued, response)}`
          );
        },
      })),
    },
    {
      title: 'Storage contract',
      description:
        'StorageProvider with a typed StorageKey and its StorageCodec, over a fake in memory.',
      covers: [
        'StorageProvider',
        'StorageKey',
        'StorageCodec',
        'createStorageKey',
        'jsonStorageCodec',
        'stringStorageCodec',
        'encodeStorageValue',
        'decodeStorageValue',
        'SyzygyStorageError',
        'MockStorageProvider',
      ],
      actions: [
        {
          label: 'Add one and save',
          run: async () => {
            const next = ((await storage.get(counterKey)) ?? 0) + 1;
            await storage.set(next, counterKey);
            return `Stored: ${encodeStorageValue(counterKey, next)}`;
          },
        },
        {
          label: 'Decode both codecs',
          run: () => {
            const codec: StorageCodec<number> = jsonStorageCodec();
            const json = createStorageKey('j', 0, codec);
            const text = createStorageKey('s', '', stringStorageCodec);
            return `json: ${decodeStorageValue(json, '7')} · string: ${decodeStorageValue(
              text,
              'hi',
            )}`;
          },
        },
        {
          label: 'Read a corrupt value',
          run: () => {
            try {
              decodeStorageValue(counterKey, '{');
              return 'decoded';
            } catch (error) {
              return error instanceof SyzygyStorageError ? error.message : 'unexpected error';
            }
          },
        },
      ],
    },
    {
      title: 'Auth contract',
      description: 'AuthProvider with its AuthState and AuthToken, on a fake.',
      covers: [
        'AuthProvider',
        'AuthState',
        'AuthStateListener',
        'AuthToken',
        'isExpired',
        'MockAuthProvider',
      ],
      actions: [
        {
          label: 'Sign in',
          run: () => {
            const token: AuthToken = Fixtures.authToken();
            const heard: string[] = [];
            const listener: AuthStateListener = (state) => heard.push(state.kind);
            const stop = auth.subscribe(listener);
            auth.authenticate(token);
            stop();
            const current = AuthState.token(auth.state);
            return `heard: ${heard.join(', ')} · expired: ${current ? isExpired(current) : '-'}`;
          },
        },
        {
          label: 'Sign out',
          run: () => {
            auth.signOut();
            return auth.state.kind;
          },
        },
      ],
    },
    {
      title: 'Analytics contract',
      description: 'AnalyticsProvider and a typed AnalyticsEvent, recorded by a spy, not sent.',
      covers: [
        'AnalyticsProvider',
        'AnalyticsEvent',
        'AnalyticsProperties',
        'AnalyticsValue',
        'createAnalyticsEvent',
        'analyticsValuesEqual',
        'analyticsEventsEqual',
        'SpyAnalyticsProvider',
      ],
      actions: [
        {
          label: 'Track an event',
          run: () => {
            const tags: AnalyticsValue = ['a'];
            const properties: AnalyticsProperties = { tags };
            const event: AnalyticsEvent = createAnalyticsEvent('showcase_tap', properties);
            const provider: AnalyticsProvider = analytics;
            provider.track(event);
            return (
              `Recorded: ${analytics.eventsNamed('showcase_tap').length}` +
              ` · equals itself: ${analyticsEventsEqual(event, event)}` +
              ` · values equal: ${analyticsValuesEqual(tags, event.properties.tags)}`
            );
          },
        },
      ],
    },
    {
      title: 'Logging contract',
      description: 'LoggerProtocol with a LogLevel for each LogEntry, kept in memory here.',
      covers: ['LoggerProtocol', 'BaseLogger', 'LogLevel', 'LogEntry', 'MockLogger'],
      actions: [
        {
          label: 'Log a warning',
          run: () => {
            logger.warning('Low battery');
            const last = logger.entries[logger.entries.length - 1];
            return `${LogLevel[last.level]}: ${last.message} · entries: ${logger.entries.length}`;
          },
        },
        {
          label: 'Own logger',
          run: () => {
            const lines: string[] = [];
            class LineLogger extends BaseLogger {
              log(entry: LogEntry): void {
                lines.push(`[${LogLevel[entry.level]}] ${entry.message}`);
              }
            }
            const own: LoggerProtocol = new LineLogger();
            own.info('Hello');
            return lines.join('\n');
          },
        },
      ],
    },
    {
      title: 'Connectivity contract',
      description: 'ConnectivityProvider and its ConnectivityState, switched by hand on a fake.',
      covers: [
        'ConnectivityProvider',
        'ConnectivityState',
        'ConnectivityStateListener',
        'isConnected',
        'MockConnectivityProvider',
      ],
      actions: [
        {
          label: 'Toggle connection',
          run: () => {
            const provider: ConnectivityProvider = connectivity;
            const heard: ConnectivityState[] = [];
            const listener: ConnectivityStateListener = (state) => heard.push(state);
            const stop = provider.subscribe(listener);
            connectivity.setState(provider.isConnected ? 'disconnected' : 'connected');
            stop();
            return `heard: ${heard.join(', ')} · connected: ${isConnected(provider.state)}`;
          },
        },
      ],
    },
    {
      title: 'WebSocket contract',
      description: 'WebSocketProvider and its WebSocketMessage, with a fake server that answers.',
      covers: [
        'WebSocketProvider',
        'WebSocketMessage',
        'WebSocketConnectionState',
        'MessageHandler',
        'StateChangeHandler',
        'WebSocketError',
        'MockWebSocketProvider',
      ],
      actions: [
        {
          label: 'Connect and echo',
          run: async () => {
            const provider: WebSocketProvider = socket;
            const states: WebSocketConnectionState[] = [];
            const messages: WebSocketMessage[] = [];
            const onState: StateChangeHandler = (state) => states.push(state);
            const onMessage: MessageHandler = (message) => messages.push(message);
            const stops = [provider.onStateChange(onState), provider.onMessage(onMessage)];
            await provider.connect('wss://fake.invalid');
            await provider.sendText('ping');
            socket.simulateMessage('pong');
            stops.forEach((stop) => stop());
            return `${
              states.join(', ') || provider.connectionState
            } · received: ${messages.join()}`;
          },
        },
        {
          label: 'Send while closed',
          run: async () => {
            socket.disconnect();
            try {
              await socket.sendText('ping');
              return 'sent';
            } catch (error) {
              return error instanceof WebSocketError ? error.message : 'unexpected error';
            }
          },
        },
      ],
    },
    {
      title: 'Configuration',
      description:
        'SyzygyConfiguration: the SyzygyEnvironment and SyzygyBuildInfo an app passes around.',
      covers: ['SyzygyConfiguration', 'SyzygyBuildInfo', 'SyzygyEnvironment'],
      actions: [
        {
          label: 'Show configuration',
          run: () => {
            const buildInfo: SyzygyBuildInfo = {
              appName: 'Example',
              bundleId: 'demo',
              buildNumber: '1',
              version: '1.0',
            };
            const config: SyzygyConfiguration = {
              environment: SyzygyEnvironment.debug,
              baseURL: 'https://fake.invalid',
              buildInfo,
              version: SyzygyVersion.current,
            };
            return (
              `${config.environment} · debug: ${SyzygyEnvironment.isDebug(config.environment)}` +
              `\n${config.buildInfo.appName} ${config.buildInfo.version}`
            );
          },
        },
      ],
    },
    {
      title: 'Version',
      description: 'SyzygyVersion: version numbers that compare in the right order.',
      covers: ['SyzygyVersion'],
      actions: [
        {
          label: 'Compare with 3.5.0',
          run: () => {
            const older = SyzygyVersion.create(3, 5, 0);
            const isNewer = SyzygyVersion.compare(SyzygyVersion.current, older) > 0;
            return `Foundation ${SyzygyVersion.toString(
              SyzygyVersion.current,
            )} · newer: ${isNewer}`;
          },
        },
      ],
    },
    {
      title: 'Errors',
      description: 'SyzygyError: one error shape with a SyzygyErrorCode and a severity.',
      covers: [
        'SyzygyError',
        'SyzygyErrorCode',
        'SyzygyErrorSeverity',
        'SyzygyFoundationError',
        'SyzygyFoundationErrorKind',
      ],
      actions: ERROR_KINDS.map((kind) => ({
        label: `Make a ${kind} error`,
        run: () => {
          const error: SyzygyError = new SyzygyFoundationError(kind);
          return `${error.code} · severity: ${SyzygyErrorSeverity[error.severity]}`;
        },
      })),
    },
    {
      title: 'Test fixtures',
      description: 'Fixtures and your own FixtureProvider: ready-made values for tests.',
      covers: ['Fixtures', 'FixtureProvider'],
      actions: [
        {
          label: 'Show fixtures',
          run: () =>
            `${Fixtures.syzygyId()}\n${Fixtures.networkRequest().url}` +
            `\n${Fixtures.logEntry().message}`,
        },
        {
          label: 'Use an own fixture',
          run: () => {
            const user: FixtureProvider<{ name: string }> = { fixture: () => ({ name: 'Ada' }) };
            return user.fixture().name;
          },
        },
      ],
    },
  ];
}
