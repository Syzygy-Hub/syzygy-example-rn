import type { StackScreenProps } from '@react-navigation/stack';
import React from 'react';
import { Modal, Switch, Text, TouchableOpacity } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import * as AI from 'syzygy-ai-rn';
import * as Core from 'syzygy-core-rn';
import * as Foundation from 'syzygy-foundation-rn';
import * as FoundationTesting from 'syzygy-foundation-rn/testing';
import * as Services from 'syzygy-services-rn';
import * as ServicesTesting from 'syzygy-services-rn/testing';
import * as UI from 'syzygy-ui-rn';

import { notShown } from '../../showcase-coverage.json';
import { AppContainer, registerDependencies } from '../di/AppModule';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { EntryScreen } from '../showcase/EntryScreen';
import { LIBRARIES, LIBRARY_NAMES } from '../showcase/libraries';
import type { LibraryName } from '../showcase/libraries';

const EXPORTS: Record<LibraryName, object[]> = {
  together: [], // It mixes the libraries below.
  foundation: [Foundation, FoundationTesting],
  core: [Core],
  services: [Services, ServicesTesting],
  ui: [UI],
  ai: [AI],
};

const excused = new Set<string>(notShown.flatMap((group) => group.names));
const globalFetch = jest.fn();
const realFetch = globalThis.fetch;
let screen: ReactTestRenderer.ReactTestRenderer;

const render = (element: React.JSX.Element): Promise<void> =>
  act(async () => {
    screen = ReactTestRenderer.create(<UI.SyzygyThemeProvider>{element}</UI.SyzygyThemeProvider>);
  });

function open(library: LibraryName, title: string): Promise<void> {
  const props = {
    navigation: { goBack: () => {} },
    route: { params: { library, title } },
  } as unknown as StackScreenProps<RootStackParamList, 'Entry'>;
  return render(<EntryScreen {...props} />);
}

const texts = (): string[] =>
  screen.root.findAllByType(Text).map((node) => [node.props.children].flat().join(''));

const wait = (ms: number): Promise<void> => act(() => jest.advanceTimersByTimeAsync(ms));

/** Presses a control by its label, and lets timers and promises run. */
async function press(label: string, waitMs = 2500): Promise<void> {
  const control = screen.root
    .findAllByType(TouchableOpacity)
    .find((node) => node.props.accessibilityLabel === label);
  if (!control) {
    throw new Error(`No control "${label}" in: ${texts().join(' | ')}`);
  }
  await act(async () => {
    control.props.onPress(); // Not awaited: it may wait for the timers below.
  });
  await wait(waitMs);
}

/** Everything on the page as text, with the values of its controls. */
const page = (): string =>
  JSON.stringify([
    texts(),
    screen.root
      .findAll(() => true)
      .map(({ props }) => {
        const { value, visible, progress, uri, accessibilityState } = props;
        return [typeof value === 'object' ? '' : value, visible, progress, uri, accessibilityState];
      }),
  ]);

const firstControl = (): string => {
  const [control] = screen.root
    .findAllByType(TouchableOpacity)
    .filter((node) => node.props.onPress && !node.props.disabled)
    .filter((node) => node.props.accessibilityLabel !== 'Back')
    // A choice that is already made leads to nothing new.
    .filter((node) => !node.props.accessibilityState?.selected);
  return control.props.accessibilityLabel;
};

beforeEach(() => {
  registerDependencies();
  jest.useFakeTimers();
  globalThis.fetch = globalFetch;
  jest.spyOn(console, 'log').mockImplementation(() => {});
  jest.spyOn(console, 'error').mockImplementation(() => {});
});

afterEach(() => {
  act(() => screen?.unmount());
  AppContainer.resetRegistrations();
  jest.useRealTimers();
  jest.restoreAllMocks();
  globalThis.fetch = realFetch;
  expect(globalFetch).not.toHaveBeenCalled();
});

describe.each(LIBRARY_NAMES)('%s', (library) => {
  const entries = LIBRARIES[library].createEntries();

  it('shows every value the library exports, or says why not', () => {
    const covered = new Set(entries.flatMap((entry) => entry.covers));
    const missing = EXPORTS[library]
      .flatMap((module) => Object.keys(module))
      .filter((name) => !covered.has(name) && !excused.has(`${library}.${name}`));
    expect(missing).toEqual([]);
  });

  it.each(entries.map((entry) => entry.title))(
    'opens "%s", and its first control works',
    async (title) => {
      await open(library, title);
      const entry = entries.find((candidate) => candidate.title === title)!;
      expect(texts()).toEqual(expect.arrayContaining([title, entry.description]));
      const before = page();
      await press(firstControl());
      expect(page()).not.toBe(before);
    },
  );

  it('runs every action', async () => {
    jest.useRealTimers();
    for (const action of LIBRARIES[library].createEntries().flatMap((e) => e.actions ?? [])) {
      expect(await action.run()).toBeTruthy();
    }
  });
});

const STREAMED = 'Streamed: Hello from a made-up';

it.each([
  ['core', 'Errors', 'Resolve a missing key', 'not_registered'],
  ['core', 'Dependency injection', 'Make a cycle', 'circular_dependency'],
  ['core', 'Logging', 'Log with a fixed clock', '1970-01-01T00:00:00.000Z Info Server started'],
  ['core', 'Version', 'Show version', 'Core 3.5.7'],
  ['foundation', 'Retryable errors', 'Check codes', 'forbidden: do not retry'],
  ['foundation', 'Date formatting', 'Format two hours ago', 'relative: 2 hours ago'],
  ['foundation', 'Version', 'Compare with 3.5.0', 'Foundation 3.5.7 · newer: true'],
  ['services', 'Networking', 'Ask for a missing page', 'not_found: HTTP 404'],
  ['services', 'Networking', 'Retry a failing server', '200 after 2 retries · language sent: en'],
  ['services', 'Authentication', 'Call with an expired token', '200 after 1 refresh(es)'],
  ['services', 'Redaction', 'Redact an address with a space', '/login?password=<redacted>'],
  ['services', 'Crash reporting', 'Report a crash', 'https://api.invalid/?token=<redacted>'],
  ['services', 'Online and offline', 'Poll a fake server', 'polled: connected'],
  ['services', 'WebSocket', 'Send and receive', 'echo: ping'],
  ['ui', 'Phone numbers', 'Format examples', '(555) 123 - 4567 · 20 7946 0958 · 98765 43210'],
  ['ui', 'Inputs', 'Parse “1.234,56” as euros', '1234.56 · yen have 0 decimals'],
  ['ai', 'Memory', 'Recall “green tea”', 'Drinks green tea · Likes tea in the morning'],
  ['ai', 'Memory', 'Recall “green” in “design”', 'Prefers green'],
  ['ai', 'Search', 'Only good matches', 'password 1.00'],
  ['ai', 'OpenAI-style connector', 'Ask and stream', `${STREAMED} OpenAI-style server.`],
  ['ai', 'Claude connector', 'Ask and stream', `${STREAMED} Claude server.`],
  ['ai', 'Custom connector', 'Ask and stream', `${STREAMED} custom server.`],
  ['ai', 'Agent', 'Ask for dark mode', 'completed: Done.'],
  ['ai', 'Agent', 'Refuse the tool', 'set_theme: denied'],
  ['together', 'Networking', 'Load items', 'Loaded: Foundation, Core, Services, AI, UI'],
  ['together', 'Networking', 'Load with a server error', 'The server answered HTTP 500.'],
  ['together', 'Token refresh', 'Expire access token', 'Access token expired'],
  ['together', 'Events', 'Publish event', 'Ping 1 received'],
  ['together', 'State', 'Add one', 'Count: 1'],
] as const)('%s, %s, "%s" shows: %s', async (library, title, label, expected) => {
  await open(library, title);
  await press(label);
  expect(texts().join('\n')).toContain(expected);
});

it.each([
  ['services', 'Online and offline'],
  ['ui', 'Offline banner'],
] as const)('shows all three states: %s, %s', async (library, title) => {
  await open(library, title);
  for (const state of ['disconnected', 'connected', 'unknown']) {
    await press(`Report ${state}`);
    expect(texts()).toContain(`State: ${state}`);
    if (library === 'ui') {
      expect(texts().includes('No internet connection')).toBe(state === 'disconnected');
    }
  }
});

const colourOf = (text: string): string => {
  const node = screen.root.findAllByType(Text).find((n) => n.props.children === text)!;
  return [node.props.style].flat(2)[1].color;
};

it('streams a reply in "Together"', async () => {
  await open('together', 'Streaming');
  await press('Stream a reply', 5000);
  expect(texts()).toContain('Done');
});

it('themes only the panel in "Together"', async () => {
  await open('together', 'Theme');
  await press('Dark');
  expect(colourOf('Text, badge and notice take their colours from this theme.')).toBe(
    UI.darkTheme.colors.textPrimary,
  );
  expect(colourOf('UI: a panel in system, light, dark, or a custom light and dark pair.')).toBe(
    UI.defaultTheme.colors.textSecondary,
  );
});

it('chats, changes the theme of its panel, and stops', async () => {
  await open('ai', 'Chat');
  await press('Say: dark mode');
  expect(colourOf('Switching to dark mode. Done.')).toBe(UI.darkTheme.colors.textPrimary);
  const [description] = LIBRARIES.ai.createEntries().map((entry) => entry.description);
  expect(colourOf(description)).toBe(UI.defaultTheme.colors.textSecondary);

  await press('Say hello', 300);
  await press('Stop');
  expect(texts().some((text) => text.endsWith('[stopped]'))).toBe(true);
});

it.each([
  ['Bad key', false],
  ['Rate limited', true],
  ['No network', true],
  ['Timeout', true],
])('shows the error "%s", with Retry only if it helps: %s', async (label, canRetry) => {
  await open('ai', 'Errors');
  await press(label);
  expect(texts()).toContain('Something went wrong');
  expect(texts().includes('Retry')).toBe(canRetry);
  if (canRetry) {
    await press('Retry');
    expect(texts()).not.toContain('Something went wrong');
    expect(texts()).toContain('This is a demo reply. No AI service is connected.');
  }
});

it('loads, fails and refuses images', async () => {
  await open('ui', 'Images');
  await press('Load the images');
  const addresses = screen.root.findAllByType(UI.LazyImageView).map((node) => node.props.uri);
  expect(addresses).toEqual([
    'http://127.0.0.1:50123/photo.png',
    'http://127.0.0.1:50123/missing.png',
    'file:///private/photo.png',
  ]);
  expect(texts().join()).toContain('unsupported_address');
});

it('pages through the list, with one failure to retry', async () => {
  await open('ui', 'Paged list');
  await press('Load the first page');
  const list = () => screen.root.findByType(UI.PagedList).props;
  const items = (): number => list().state.value.items.length;
  const run = (work: () => void): Promise<void> =>
    act(async () => {
      work();
      await jest.advanceTimersByTimeAsync(600);
    });
  expect(items()).toBe(15);
  await run(() => list().loadNext());
  await run(() => list().loadNext());
  expect(texts()).toContain('The server took too long.');
  await press('Retry');
  expect(items()).toBe(45);
  await run(() => list().onRefresh());
  expect(items()).toBe(15);
});

it('refreshes the feedback page', async () => {
  await open('ui', 'Feedback');
  await act(async () => screen.root.findByType(UI.PullToRefresh).props.onRefresh());
  await wait(600);
  expect(texts()).toContain('Refreshed');
});

it('switches the locale of the dates', async () => {
  await open('ui', 'Dates');
  expect(texts()).toContain('Jan 15, 2030');
  await press('Deutsch');
  expect(texts()).toContain('15. Jan. 2030');
});

it('records only the tracked button', async () => {
  await open('ui', 'Logging and tracking');
  await press('Untracked button');
  expect(texts().join()).not.toContain('button_tap');
  await press('Tracked button');
  expect(texts().join()).toContain('track button_tap {"button":"showcase_save"');
});

it.each([
  ['Open a dialog', 'Done', 'Dialog done'],
  ['Ask to confirm', 'Delete', 'Confirmed'],
  ['Open a bottom sheet', 'Done', 'Sheet done'],
  ['Open an action sheet', 'Share', 'Shared'],
])('opens and closes an overlay: %s', async (label, choice, result) => {
  await open('ui', 'Overlays');
  const visible = (): number =>
    screen.root.findAllByType(Modal).filter((node) => node.props.visible).length;
  await press(label);
  expect(visible()).toBe(1);
  await press(choice);
  expect(visible()).toBe(0);
  expect(texts()).toContain(result);
});

it('shows the panel in each theme', async () => {
  await open('ui', 'Theme and tokens');
  for (const theme of ['Dark', 'Contrast', 'Teal', 'Parts', 'Light']) {
    await press(theme);
    expect(texts()).toContain(`Panel theme: ${theme}`);
  }
  expect(texts()).toContain('Once more');
});

it('has inputs that change what they show', async () => {
  await open('ui', 'Inputs');
  await act(async () => screen.root.findByType(Switch).props.onValueChange(true));
  await press('Large');
  expect(texts()).toContain('Large · Tea · on');
});
