import React from 'react';
import { Switch, Text } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { SyzygyThemeProvider } from 'syzygy-ui-rn';

import { createServicesEntries } from '../showcase/services/entries';
import { ShowcaseScreen } from '../showcase/ShowcaseScreen';

it('shows the detector state and follows the switch', async () => {
  let screen!: ReactTestRenderer.ReactTestRenderer;
  await ReactTestRenderer.act(() => {
    screen = ReactTestRenderer.create(
      <SyzygyThemeProvider>
        <ShowcaseScreen title="Services" createEntries={createServicesEntries} onBack={() => {}} />
      </SyzygyThemeProvider>,
    );
  });
  const texts = (): string =>
    screen.root
      .findAllByType(Text)
      .map((node) => String(node.props.children))
      .join('|');
  expect(texts()).toContain('State: connected');

  await ReactTestRenderer.act(() => {
    screen.root.findByType(Switch).props.onValueChange(true);
  });
  expect(texts()).toContain('State: disconnected');
  expect(screen.root.findByType(Switch).props.value).toBe(true);

  await ReactTestRenderer.act(() => screen.unmount());
});
