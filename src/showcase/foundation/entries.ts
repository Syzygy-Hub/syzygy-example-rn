/**
 * One entry per public Foundation feature. `covers` names the exports an entry
 * shows. Anything that would need a server or hardware uses a fake.
 */
import type React from 'react';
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
  LogEntry,
  Page,
  SyzygyConfiguration,
  SyzygyDateStyle,
  ValidationRule,
  WebSocketMessage,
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

import { showcaseDateFormatting } from './showcaseDateFormatting';

export interface ShowcaseAction {
  readonly label: string;
  readonly run: () => string | Promise<string>;
}

export interface ShowcaseEntry {
  readonly title: string;
  readonly description: string;
  readonly covers: readonly string[];
  readonly actions: readonly ShowcaseAction[];
  /** Live components, shown above the switch and the buttons. */
  readonly render?: () => React.ReactNode;
  /** A switch, off at first. */
  readonly toggle?: { readonly label: string; readonly onChange: (on: boolean) => void };
  /** Shows a changing value while the card is on screen; returns how to stop. */
  readonly watch?: (show: (text: string) => void) => () => void;
}

const STYLES: SyzygyDateStyle[] = ['short', 'medium', 'time', 'relative'];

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
  const storage = new MockStorageProvider();
  const counterKey = createStorageKey<number>('showcase.counter', 0);
  const socket = new MockWebSocketProvider();
  const connectivity = new MockConnectivityProvider();
  const auth = new MockAuthProvider();
  const logger = new MockLogger();
  const analytics = new SpyAnalyticsProvider();

  return [
    {
      title: 'LoadState',
      description: 'Screen state that keeps the last value during a refresh or failure.',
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
      title: 'appendPage',
      description: 'Joins the next page onto the list and ignores repeated page numbers.',
      covers: ['appendPage', 'createPage'],
      actions: [
        { label: 'Load next page', run: () => addPage(nextPage()) },
        { label: 'Repeat last page', run: () => addPage(Math.max(1, nextPage() - 1)) },
        { label: 'Reload page 1', run: () => addPage(1) },
      ],
    },
    {
      title: 'isRetryable',
      description: 'Says whether an error code is worth trying again.',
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
      title: 'DateFormatting',
      description: 'A date formatting contract; this one is written in the showcase.',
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
      title: 'SyzygyID',
      description: 'Typed identifiers, with a generator you can replace.',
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
      title: 'Pagination',
      description: 'A page of results and the request for one.',
      covers: ['Page', 'PaginationRequest', 'createPaginationRequest', 'pagesEqual'],
      actions: [
        {
          label: 'Describe page 2',
          run: () => {
            const request = createPaginationRequest({ pageNumber: 2, pageSize: 10 });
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
      title: 'Time',
      description: 'Timestamps, durations and a clock you can swap.',
      covers: ['TimeProvider', 'SystemTimeProvider', 'SyzygyDuration', 'FixedTimeProvider'],
      actions: [
        {
          label: 'System clock',
          run: () => new SystemTimeProvider().now().toDate().toISOString(),
        },
        {
          label: 'Fixed clock',
          run: () => {
            const clock = new FixedTimeProvider(createSyzygyTimestamp(90_000));
            const since = clock.since(createSyzygyTimestamp(0));
            return `${since.seconds} s = ${SyzygyDuration.seconds(since.seconds).minutes} min`;
          },
        },
      ],
    },
    {
      title: 'Validation',
      description: 'A rule interface and its valid or invalid result.',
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
      title: 'Networking',
      description: 'Request, response and client contract, answered by a fake server.',
      covers: [
        'NetworkClientProtocol',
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
          const client = new MockNetworkClient();
          const request = createNetworkRequest({
            url: 'https://fake.invalid/items',
            method: NetworkMethod.GET,
            headers: {},
          });
          const queued = createNetworkResponse({
            statusCode,
            data: new Uint8Array(),
            headers: {},
          });
          client.responses.push(queued);
          const response = await client.execute(request);
          return (
            `${request.method} ${response.statusCode} · success: ${response.isSuccess}` +
            ` · server error: ${response.isServerError}` +
            ` · same request: ${networkRequestsEqual(request, client.requests[0])}` +
            ` · same response: ${networkResponsesEqual(queued, response)}`
          );
        },
      })),
    },
    {
      title: 'Storage',
      description: 'Typed keys and codecs over fake in-memory storage.',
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
            const json = createStorageKey('j', 0, jsonStorageCodec<number>());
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
      title: 'Authentication',
      description: 'Tokens, auth state and a fake provider.',
      covers: ['AuthProvider', 'AuthState', 'AuthToken', 'isExpired', 'MockAuthProvider'],
      actions: [
        {
          label: 'Sign in',
          run: () => {
            auth.authenticate(Fixtures.authToken());
            const token = AuthState.token(auth.state);
            return `${auth.state.kind} · expired: ${token ? isExpired(token) : 'no token'}`;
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
      title: 'Analytics',
      description: 'Typed events, recorded by a spy instead of being sent.',
      covers: [
        'AnalyticsProvider',
        'AnalyticsEvent',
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
            const event = createAnalyticsEvent('showcase_tap', { tags: ['a'] });
            analytics.track(event);
            return (
              `Recorded: ${analytics.eventsNamed('showcase_tap').length}` +
              ` · equals itself: ${analyticsEventsEqual(event, event)}` +
              ` · values equal: ${analyticsValuesEqual(['a'], event.properties.tags)}`
            );
          },
        },
      ],
    },
    {
      title: 'Logging',
      description: 'A logger contract with levels, kept in memory here.',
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
            new LineLogger().info('Hello');
            return lines.join('\n');
          },
        },
      ],
    },
    {
      title: 'Connectivity',
      description: 'Online or offline state, switched by hand on a fake.',
      covers: [
        'ConnectivityProvider',
        'ConnectivityState',
        'isConnected',
        'MockConnectivityProvider',
      ],
      actions: [
        {
          label: 'Toggle connection',
          run: () => {
            connectivity.setState(connectivity.isConnected ? 'disconnected' : 'connected');
            return `${connectivity.state} · connected: ${isConnected(connectivity.state)}`;
          },
        },
      ],
    },
    {
      title: 'WebSocket',
      description: 'A socket contract with a fake server that echoes.',
      covers: [
        'WebSocketProvider',
        'WebSocketMessage',
        'WebSocketConnectionState',
        'WebSocketError',
        'MockWebSocketProvider',
      ],
      actions: [
        {
          label: 'Connect and echo',
          run: async () => {
            let received: WebSocketMessage = '';
            await socket.connect('wss://fake.invalid');
            const stop = socket.onMessage((message) => (received = message));
            await socket.sendText('ping');
            socket.simulateMessage('pong');
            stop();
            return `${socket.connectionState} · received: ${received}`;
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
      description: 'Environment, build info and version values an app passes around.',
      covers: ['SyzygyConfiguration', 'SyzygyBuildInfo', 'SyzygyEnvironment', 'SyzygyVersion'],
      actions: [
        {
          label: 'Show configuration',
          run: () => {
            const config: SyzygyConfiguration = {
              environment: SyzygyEnvironment.debug,
              baseURL: 'https://fake.invalid',
              buildInfo: { appName: 'Example', bundleId: 'demo', buildNumber: '1', version: '1.0' },
              version: SyzygyVersion.current,
            };
            const older = SyzygyVersion.create(3, 5, 0);
            return (
              `${config.environment} · debug: ${SyzygyEnvironment.isDebug(config.environment)}` +
              `\n${config.buildInfo.appName} ${config.buildInfo.version}` +
              `\nFoundation ${SyzygyVersion.toString(config.version)}` +
              ` · newer than 3.5.0: ${SyzygyVersion.compare(config.version, older) > 0}`
            );
          },
        },
      ],
    },
    {
      title: 'Errors',
      description: 'One error shape with a code and a severity.',
      covers: ['SyzygyError', 'SyzygyErrorCode', 'SyzygyErrorSeverity', 'SyzygyFoundationError'],
      actions: (['network', 'cancelled'] as const).map((kind) => ({
        label: `Make a ${kind} error`,
        run: () => {
          const error = new SyzygyFoundationError(kind);
          return `${error.code} · severity: ${SyzygyErrorSeverity[error.severity]}`;
        },
      })),
    },
    {
      title: 'Test fixtures',
      description: 'Ready-made values for tests, from the testing module.',
      covers: ['Fixtures', 'FixtureProvider'],
      actions: [
        {
          label: 'Show fixtures',
          run: () =>
            `${Fixtures.syzygyId()}\n${Fixtures.networkRequest().url}` +
            `\n${Fixtures.logEntry().message}`,
        },
      ],
    },
  ];
}
