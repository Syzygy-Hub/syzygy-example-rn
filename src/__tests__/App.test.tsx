import React from 'react';
import ReactTestRenderer, { act } from 'react-test-renderer';

import App from '../../App';
import { FeaturesScreen } from '../features/features/presentation/FeaturesScreen';
import { chooseTheme, customLightTheme } from '../theme';

// Real time: long enough for the restore and the screen transition.
const settle = (): Promise<void> =>
  act(() => new Promise<void>((resolve) => setTimeout(resolve, 600)));

it('goes from login to home and back with the demo account', async () => {
  let app!: ReactTestRenderer.ReactTestRenderer;
  await act(async () => {
    app = ReactTestRenderer.create(<App />);
  });
  await settle();
  const shown = (): string => JSON.stringify(app.toJSON());
  const press = async (title: string): Promise<void> => {
    const [button] = app.root.findAll((node) => node.props.title === title && node.props.onPress);
    await act(async () => {
      await button.props.onPress();
    });
    await settle();
  };
  const type = (label: string, value: string): void => {
    const [input] = app.root.findAll(
      (node) => node.props.label === label && node.props.onChangeText,
    );
    act(() => input.props.onChangeText(value));
  };

  expect(shown()).toContain('Demo mode');
  type('Email', 'demo@syzygy.dev');
  type('Password', 'wrong-password');
  await press('Sign in');
  expect(shown()).toContain('Wrong email or password.');

  type('Password', 'demo1234');
  await press('Sign in');
  expect(shown()).toContain('You are signed in.');

  await press('Features');
  expect(shown()).toContain('Token refresh');
  await press('Load items');
  expect(shown()).toContain('Loaded: ');
  await press('Publish event');
  expect(shown()).toContain('Ping 1 received');
  act(() => chooseTheme('custom'));
  expect(shown()).toContain(customLightTheme.colors.background);
  act(() => chooseTheme('system'));
  act(() => app.root.findByType(FeaturesScreen).props.navigation.goBack());
  await settle();

  await press('Sign out');
  expect(shown()).toContain('Demo mode');
  act(() => app.unmount());
}, 30000);
