import React from 'react';
import { Image, Switch, Text, TouchableOpacity } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import * as UI from 'syzygy-ui-rn';

import { ShowcaseScreen } from '../showcase/ShowcaseScreen';
import { createUIEntries, demoPage } from '../showcase/ui/entries';

const render = async (): Promise<ReactTestRenderer.ReactTestRenderer> => {
  let screen!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    screen = ReactTestRenderer.create(
      <UI.SyzygyThemeProvider>
        <ShowcaseScreen title="UI" createEntries={createUIEntries} onBack={() => {}} />
      </UI.SyzygyThemeProvider>,
    );
  });
  return screen;
};

const texts = (screen: ReactTestRenderer.ReactTestRenderer): string =>
  screen.root
    .findAllByType(Text)
    .map((node) => String(node.props.children))
    .join('|');

const press = (screen: ReactTestRenderer.ReactTestRenderer, label: string) =>
  ReactTestRenderer.act(async () => {
    screen.root
      .findAllByType(TouchableOpacity)
      .find((node) => node.props.accessibilityLabel === label)!
      .props.onPress();
  });

it('has an entry for each 3.5.7 feature', () => {
  const covered = new Set(createUIEntries().flatMap((e) => [...e.covers]));
  const added = [
    'validationMessages',
    'formatPhoneNumber',
    'SyzygyDateFormatter',
    'FormattedDateText',
    'PagedList',
    'SyzygyErrorStateView',
    'ConnectivityBanner',
    'LoadStateView',
  ];
  expect(added.filter((name) => !(name in UI) || !covered.has(name))).toEqual([]);
});

it('runs every control', async () => {
  const results: string[] = [];
  for (const action of createUIEntries().flatMap((e) => [...e.actions])) {
    results.push(await action.run());
  }
  expect(results).toEqual([
    'Enter an email · An email needs an @',
    '(555) 123 - 4567 · 20 7946 0958 · 98765 43210 · 123 456 78',
  ]);
  expect(demoPage(3).hasNextPage).toBe(false);
});

it('shows the states on screen', async () => {
  const screen = await render();
  expect(texts(screen)).not.toContain('No internet connection');
  await ReactTestRenderer.act(() => {
    screen.root.findByType(Switch).props.onValueChange(true);
  });
  expect(texts(screen)).toContain('No internet connection');

  await press(screen, 'Submit');
  expect(texts(screen)).toContain('Enter an email');

  await press(screen, 'Show: Failed refresh');
  expect(texts(screen)).toContain('Three orders');
  expect(texts(screen)).toContain('The server took too long.');

  await press(screen, 'Untracked button');
  expect(texts(screen)).not.toContain('button_tap');
  await press(screen, 'Tracked button');
  expect(texts(screen)).toContain('track button_tap {"button":"showcase_save"}');

  await press(screen, 'Load the images');
  expect(texts(screen)).toContain('"reason":"unsupported_address"');
  expect(screen.root.findAllByType(Image).length).toBeGreaterThan(0);

  await ReactTestRenderer.act(() => screen.unmount());
});
