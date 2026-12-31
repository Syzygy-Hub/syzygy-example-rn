/**
 * One entry per public Core feature. `covers` names the exports an entry shows.
 * Anything that would need the device or a server uses a fake.
 */
import {
  AppLifecycleState,
  AppLifecycleTracker,
  ConfigRegistry,
  ConsoleLogDestination,
  Container,
  CoreError,
  createEventChannel,
  Debouncer,
  DeepLinkParser,
  DefaultScheduler,
  EmailValidator,
  EventBus,
  InMemoryFeatureFlagProvider,
  Lifetime,
  Logger,
  LogLevel,
  MaxLengthValidator,
  MinLengthValidator,
  RegexValidator,
  RequiredValidator,
  Router,
  StateStore,
  SYZYGY_CORE_VERSION,
  SyzygyEnvironment,
  Throttler,
  ValidationMode,
  ValidationPipeline,
} from 'syzygy-core-rn';
import type {
  AppLifecycleObserver,
  CancellableTask,
  ConfigKey,
  DeepLinkParserOptions,
  EventChannel,
  EventHandler,
  FeatureFlag,
  FeatureFlagProvider,
  LogDestination,
  RNAppState,
  Route,
  RouteGuard,
  SchedulerProtocol,
  StateListener,
  StateReducer,
  StateSelector,
  Unsubscribe,
} from 'syzygy-core-rn';
import { createSyzygyTimestamp, isRetryable, SystemTimeProvider } from 'syzygy-foundation-rn';

import type { ShowcaseEntry } from '../ShowcaseEntry';

const describeError = (action: () => unknown): string => {
  try {
    action();
    return 'no error';
  } catch (error) {
    if (!(error instanceof CoreError)) return 'unexpected error';
    return `${error.code}: ${error.message} · retryable: ${isRetryable(error)}`;
  }
};

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** A fresh set of entries with their own state. */
export function createCoreEntries(): ShowcaseEntry[] {
  // Configuration and feature flags
  const apiUrl: ConfigKey<string> = { name: 'apiUrl', defaultValue: 'https://fake.invalid' };
  const config = new ConfigRegistry();
  config.setForEnvironment(apiUrl, 'http://localhost:3000', SyzygyEnvironment.debug);
  const newHome: FeatureFlag<boolean> = { key: 'new_home', defaultValue: false };
  const flags = new InMemoryFeatureFlagProvider();
  const readFlag = (provider: FeatureFlagProvider): boolean => provider.value(newHome);
  let overridden = false;

  // Dependency injection
  const container = new Container();
  let built = 0;
  container.register('singleton', Lifetime.Singleton, () => ++built);
  container.register('transient', Lifetime.Transient, () => ++built);
  container.register('scoped', Lifetime.Scoped, () => ++built);

  // Event bus
  const ping: EventChannel<number> = createEventChannel('showcase.ping');
  const bus = new EventBus();
  let pings = 0;

  // State
  const add: StateReducer<number, number> = (count, step) => count + step;
  const isEven: StateSelector<number, boolean> = (count) => count % 2 === 0;
  const store = new StateStore(0, add);

  // Lifecycle, fed by a fake AppState
  let emit: (state: string) => void = () => undefined;
  const fakeAppState: RNAppState = {
    currentState: 'active',
    addEventListener: (_type, handler) => {
      emit = handler;
      return { remove: () => (emit = () => undefined) };
    },
  };
  const { tracker } = AppLifecycleTracker.fromAppState(fakeAppState);
  const seen: AppLifecycleState[] = [];
  const observer: AppLifecycleObserver = { onLifecycleChange: (state) => seen.push(state) };
  tracker.addObserver(observer);

  // Navigation
  const router = new Router();
  const guard: RouteGuard = { canNavigate: (to) => to.path !== '/admin' };
  router.addGuard(guard);
  const linkOptions: DeepLinkParserOptions = { ignoredHosts: ['app'] };
  const links = new DeepLinkParser(linkOptions);
  links.register('/user/:id', (parameters) => ({ path: '/user', parameters }));
  const go = (path: string): string => {
    const route: Route = { path, parameters: {} };
    const allowed = router.push(route);
    return `${allowed ? 'opened' : 'blocked'} ${path} · depth: ${router.stackDepth}`;
  };

  return [
    {
      title: 'Errors',
      description: 'CoreError: what Core throws, with a code and a severity.',
      covers: ['CoreError'],
      actions: [
        {
          label: 'Resolve a missing key',
          run: () => describeError(() => new Container().resolve('missing')),
        },
        {
          label: 'Use after dispose',
          run: () =>
            describeError(() => {
              const disposed = new EventBus();
              disposed.dispose();
              disposed.publish('x', 1);
            }),
        },
      ],
    },
    {
      title: 'Configuration',
      description: 'ConfigRegistry: typed values that can differ by SyzygyEnvironment.',
      covers: ['ConfigRegistry', 'ConfigKey', 'SyzygyEnvironment'],
      actions: [
        {
          label: 'Switch environment',
          run: () => {
            config.switchEnvironment(
              SyzygyEnvironment.isDebug(config.environment)
                ? SyzygyEnvironment.production
                : SyzygyEnvironment.debug,
            );
            return `${config.environment}: ${config.get(apiUrl)}`;
          },
        },
      ],
    },
    {
      title: 'Dependency injection',
      description: 'Container: singleton, scoped and transient lifetimes, with cycle detection.',
      covers: ['Container', 'Lifetime'],
      actions: [
        {
          label: 'Resolve twice',
          run: () => {
            const child = container.createChildContainer();
            return ['singleton', 'scoped', 'transient']
              .map((key) => {
                const first = container.resolve<number>(key);
                const second = child.resolve<number>(key);
                return `${key}: parent #${first}, child #${second}`;
              })
              .join('\n');
          },
        },
        {
          label: 'Make a cycle',
          run: () =>
            describeError(() => {
              const cyclic = new Container();
              cyclic.register('a', Lifetime.Singleton, (c) => c.resolve('a'));
              cyclic.resolve('a');
            }),
        },
      ],
    },
    {
      title: 'Event bus',
      description: 'EventBus: publish and subscribe over a typed EventChannel.',
      covers: [
        'EventBus',
        'createEventChannel',
        'EventChannel',
        'EventHandler',
        'SubscriptionToken',
      ],
      actions: [
        {
          label: 'Publish ping',
          run: () =>
            new Promise<string>((resolve) => {
              const handler: EventHandler<number> = (n) => {
                token.cancel();
                resolve(`Received ping ${n}`);
              };
              const token = bus.subscribe(ping, handler);
              bus.publish(ping, ++pings);
            }),
        },
      ],
    },
    {
      title: 'Feature flags',
      description: 'FeatureFlagProvider: a typed FeatureFlag with a local override.',
      covers: ['FeatureFlag', 'FeatureFlagProvider', 'InMemoryFeatureFlagProvider'],
      actions: [
        {
          label: 'Toggle override',
          run: () => {
            overridden = !overridden;
            if (overridden) flags.setOverride(newHome, true);
            else flags.clearOverride(newHome);
            return `new_home: ${readFlag(flags)} · override: ${overridden}`;
          },
        },
      ],
    },
    {
      title: 'Lifecycle',
      description:
        'AppLifecycleTracker: foreground and background, driven here by a fake AppState.',
      covers: ['AppLifecycleTracker', 'AppLifecycleState', 'AppLifecycleObserver', 'RNAppState'],
      actions: [
        {
          label: 'Send to background and back',
          run: () => {
            emit('background');
            emit('active');
            return `now: ${tracker.currentState} · seen: ${seen.slice(-2).join(', ')}`;
          },
        },
      ],
    },
    {
      title: 'Logging',
      description: 'Logger: levels, a LogDestination, and timestamps from a clock you can swap.',
      covers: ['Logger', 'LogDestination', 'LogLevel', 'ConsoleLogDestination'],
      actions: [
        {
          label: 'Log with a fixed clock',
          run: () => {
            const lines: string[] = [];
            const destination: LogDestination = {
              write: (message, level, _metadata, timestamp) =>
                lines.push(`${timestamp.toDate().toISOString()} ${LogLevel[level]} ${message}`),
            };
            const clock = new SystemTimeProvider();
            const logger = new Logger({
              now: () => createSyzygyTimestamp(0),
              since: (timestamp) => clock.since(timestamp),
            });
            logger.addDestination(destination, LogLevel.Info);
            logger.debug('hidden');
            logger.info('Server started');
            return lines.join('\n');
          },
        },
        {
          label: 'Print to the console',
          run: () => {
            const logger = new Logger();
            logger.addDestination(new ConsoleLogDestination());
            logger.info('Hello from the Core showcase');
            return 'Printed to the console';
          },
        },
      ],
    },
    {
      title: 'Navigation and deep links',
      description: 'Router: a Route stack with a RouteGuard, and a DeepLinkParser.',
      covers: ['Router', 'Route', 'RouteGuard', 'DeepLinkParser', 'DeepLinkParserOptions'],
      actions: [
        { label: 'Open profile', run: () => go('/profile') },
        { label: 'Open admin', run: () => go('/admin') },
        {
          label: 'Go back',
          run: () => {
            const left = router.pop();
            return `left ${left?.path ?? 'nothing'} · depth: ${router.stackDepth}`;
          },
        },
        {
          label: 'Parse a link',
          run: () => {
            const route = links.parse('myapp://app/user/42?from=showcase');
            return route ? `${route.path} id=${route.parameters.id}` : 'no match';
          },
        },
      ],
    },
    {
      title: 'Scheduling',
      description: 'DefaultScheduler, Debouncer and Throttler: delay, debounce and throttle.',
      covers: [
        'DefaultScheduler',
        'SchedulerProtocol',
        'CancellableTask',
        'Debouncer',
        'Throttler',
      ],
      actions: [
        {
          label: 'Schedule and cancel',
          run: async () => {
            const scheduler: SchedulerProtocol = new DefaultScheduler(new SystemTimeProvider());
            let ran = 0;
            scheduler.schedule(20, () => ran++);
            const task: CancellableTask = scheduler.schedule(20, () => ran++);
            task.cancel();
            await wait(60);
            return `ran ${ran} of 2 · second cancelled: ${task.isCancelled}`;
          },
        },
        {
          label: 'Debounce three calls',
          run: async () => {
            const debouncer = new Debouncer(20);
            const ran: number[] = [];
            [1, 2, 3].forEach((n) => debouncer.call(() => ran.push(n)));
            await wait(60);
            return `ran call ${ran.join(', ')} only`;
          },
        },
        {
          label: 'Throttle three calls',
          run: () => {
            const throttler = new Throttler(1000, new SystemTimeProvider());
            let ran = 0;
            [1, 2, 3].forEach(() => throttler.call(() => ran++));
            return `ran ${ran} of 3`;
          },
        },
      ],
    },
    {
      title: 'State',
      description: 'StateStore: a StateReducer with StateSelector subscriptions.',
      covers: ['StateStore', 'StateReducer', 'StateSelector', 'StateListener', 'Unsubscribe'],
      actions: [
        {
          label: 'Add one',
          run: () => {
            let parity = 'unchanged';
            const listener: StateListener<boolean> = (even) => {
              parity = even ? 'now even' : 'now odd';
            };
            const stop: Unsubscribe = store.select(isEven).subscribe(listener);
            store.dispatch(1);
            stop();
            return `count: ${store.state} · ${parity}`;
          },
        },
      ],
    },
    {
      title: 'Validation',
      description: 'ValidationPipeline: built-in rules, stopping at the first or run all together.',
      covers: [
        'ValidationPipeline',
        'ValidationMode',
        'ValidationRule',
        'ValidationResult',
        'RequiredValidator',
        'MinLengthValidator',
        'MaxLengthValidator',
        'EmailValidator',
        'RegexValidator',
      ],
      actions: [
        ...['ada_1', 'A!'].map((value) => ({
          label: `Check username "${value}"`,
          run: () => {
            const result = new ValidationPipeline<string>(ValidationMode.CollectAll)
              .add(new RequiredValidator())
              .add(new MinLengthValidator(3))
              .add(new MaxLengthValidator(20))
              .add(new RegexValidator(/[a-z0-9_]+/, 'Use letters, digits or _'))
              .validate(value);
            return result.isValid ? 'valid' : result.messages.join(', ');
          },
        })),
        {
          label: 'Check an email',
          run: () => {
            const result = new EmailValidator(true).validate('ada..l@example.com');
            return result.isValid ? 'valid' : result.messages.join(', ');
          },
        },
      ],
    },
    {
      title: 'Version',
      description: 'SYZYGY_CORE_VERSION: the version of the library in this app.',
      covers: ['SYZYGY_CORE_VERSION'],
      actions: [{ label: 'Show version', run: () => `Core ${SYZYGY_CORE_VERSION}` }],
    },
  ];
}
