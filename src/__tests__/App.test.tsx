import React from 'react';
import { Dimensions, Modal, Switch, Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { Dropdown, PagedList, SegmentedControl } from 'syzygy-ui-rn';

import App from '../../App';
import { AppContainer } from '../di/AppModule';
import { asyncStorageProvider } from '../storage/asyncStorageProvider';

let app: ReactTestRenderer.ReactTestRenderer;

// Real time: long enough for the requests and the screen transition.
const settle = (): Promise<void> =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 900)));

async function launch(): Promise<void> {
  await act(async () => {
    app = ReactTestRenderer.create(<App />);
  });
  await settle();
}

const shown = (): string[] =>
  app.root.findAllByType(Text).map((node) => [node.props.children].flat().join(''));

/** The control on the top screen: the last one with this title or label. */
async function press(title: string): Promise<void> {
  const controls = app.root.findAll(
    (node) =>
      typeof node.props.onPress === 'function' &&
      [node.props.title, node.props.accessibilityLabel].includes(title),
  );
  if (controls.length === 0) {
    throw new Error(`No control "${title}" in: ${shown().join(' | ')}`);
  }
  await act(async () => {
    await controls[controls.length - 1].props.onPress();
  });
  await settle();
}

const type = (label: string, value: string): void => {
  const [input] = app.root.findAll((node) => node.props.label === label && node.props.onChangeText);
  act(() => input.props.onChangeText(value));
};

/** Badges a screen reader finds: accessible, and not inside a hidden or grouped view. */
const badges = (): number =>
  app.root.findAll((node) => {
    if (node.type !== ('View' as never) || node.props.accessibilityLabel !== 'Demo mode is on') {
      return false;
    }
    for (let parent = node.parent; parent; parent = parent.parent) {
      const { accessible, accessibilityElementsHidden, importantForAccessibility } = parent.props;
      const isHidden =
        accessibilityElementsHidden || importantForAccessibility === 'no-hide-descendants';
      if (typeof parent.type === 'string' && (accessible || isHidden)) {
        return false;
      }
    }
    return node.props.accessible;
  }).length;

const setDemoMode = async (isOn: boolean): Promise<void> => {
  await act(async () => {
    app.root.findByType(Switch).props.onValueChange(isOn);
  });
  await settle();
};

beforeEach(() => asyncStorageProvider.clear());
afterEach(async () => {
  await act(() => app.unmount());
  AppContainer.resetRegistrations();
});

it('goes through every screen with the demo account', async () => {
  const fetchSpy = jest.spyOn(globalThis, 'fetch');
  await launch();
  expect(shown()).toEqual(expect.arrayContaining(['Demo', 'Sign in', 'Use the demo account']));
  expect(badges()).toBe(1);

  type('Email', 'demo@syzygy.dev');
  type('Password', 'wrong-password');
  await press('Sign in');
  expect(shown()).toContain('Wrong email or password.');

  await press('Use the demo account');
  expect(shown()).not.toContain('Wrong email or password.');
  await press('Sign in');
  expect(shown()).toContain('Hello, Demo User');

  await press('Activity');
  expect(shown()).toEqual(expect.arrayContaining(['Activity 1', '5 min. ago']));
  expect(app.root.findByType(PagedList).props.onRefresh).toBeDefined();
  await press('Back');
  expect(shown()).toContain('Hello, Demo User');

  await press('Assistant');
  expect(shown()).toEqual(
    expect.arrayContaining(['Using: Demo assistant', 'Ask something, or try "dark mode".']),
  );
  type('Message', 'dark mode');
  await press('Send');
  expect(shown()).toEqual(expect.arrayContaining(['Switching to dark mode.', 'Done.']));
  expect(shown()).not.toContain('Stop');
  type('Message', 'hello');
  const [send] = app.root.findAll((node) => node.props.title === 'Send' && node.props.onPress);
  await act(async () => send.props.onPress());
  expect(shown()).toContain('Stop');
  await press('Stop');
  expect(shown()).toContain('Send');
  await press('Clear chat');
  expect(shown()).toContain('Ask something, or try "dark mode".');
  await press('Back');

  await press('Showcase');
  await press('Together, Features that use several libraries');
  await press('State, Core: a StateStore counter.');
  await press('Add one');
  expect(shown()).toContain('Count: 1');
  await press('Back');
  await press('Back');
  await press('Core, Logic without I/O');
  await press('Version, SYZYGY_CORE_VERSION: the version of the library in this app.');
  await press('Show version');
  expect(shown()).toContain('Core 3.5.7');
  expect(badges()).toBe(1);
  await press('Back');
  await press('Back');
  await press('Back');

  await press('Settings');
  await press('AI Settings, Using: Demo assistant');
  expect(shown()).toContain('Demo mode is on, so the demo assistant is used.');
  await press('Back');
  expect(shown()).toEqual(expect.arrayContaining(['Version', '3.5.7', 'Server', 'Debug']));
  await press('Sign out');
  expect(shown()).toContain('Use the demo account');
  expect(shown()).not.toContain('Hello, Demo User');
  expect(fetchSpy).not.toHaveBeenCalled();
}, 60000);

it('makes room for very large text', async () => {
  const window = Dimensions.get('window');
  Dimensions.set({ window: { ...window, fontScale: 3 } });
  try {
    await launch();
    await press('Use the demo account');
    await press('Sign in');
    await press('Assistant');
    expect(shown()).toEqual(expect.arrayContaining(['Using: Demo assistant', 'Clear chat']));
    expect(shown()).not.toContain('Back');
    await press('Back');
    await press('Settings');
    expect(app.root.findAllByType(SegmentedControl)).toHaveLength(0);
    expect(app.root.findByType(Dropdown).props.label).toBe('Theme');
    await press('Sign out');
  } finally {
    Dimensions.set({ window });
  }
}, 60000);

it('asks before turning Demo mode off, then shows Sign in without the badge', async () => {
  await launch();
  await press('Use the demo account');
  await press('Sign in');
  await press('Settings');

  const dialog = () => app.root.findAllByType(Modal).filter((node) => node.props.visible);
  await setDemoMode(false);
  expect(dialog()).toHaveLength(1);
  expect(shown()).toEqual(
    expect.arrayContaining([
      'Turn off Demo mode?',
      'You will be signed out and the demo data is cleared.',
    ]),
  );
  await press('Cancel');
  expect(dialog()).toHaveLength(0);
  expect(app.root.findByType(Switch).props.value).toBe(true);

  await setDemoMode(false);
  await press('Turn off');
  expect(badges()).toBe(0);
  expect(shown()).toContain('Sign in');
  expect(shown()).not.toContain('Use the demo account');
  expect(shown()).toContain('API base URL not configured'); // At once, before an attempt.
  type('Email', 'demo@syzygy.dev');
  type('Password', 'demo1234');
  await press('Sign in');
  expect(shown()).toContain('API base URL not configured');

  await press('Settings');
  expect(shown()).toContain('Not configured');
  await setDemoMode(true);
  expect(badges()).toBe(1);
  expect(shown()).toContain('Use the demo account');
}, 60000);
