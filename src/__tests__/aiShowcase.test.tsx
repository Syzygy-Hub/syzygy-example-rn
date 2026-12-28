import React from 'react';
import { Text, TouchableOpacity } from 'react-native';
import ReactTestRenderer from 'react-test-renderer';
import { FakeLLMProvider } from 'syzygy-ai-rn';
import * as UI from 'syzygy-ui-rn';

import { AIShowcaseScreen } from '../showcase/ai/AIShowcaseScreen';
import { chatTurn } from '../showcase/ai/chat';
import { createAIEntries } from '../showcase/ai/entries';

const run = (): Promise<string[]> =>
  Promise.all(
    createAIEntries(() => {})
      .flatMap((e) => [...e.actions])
      .map(async (action) => action.run()),
  );

it('runs every control with made-up servers', async () => {
  expect(await run()).toEqual([
    'set_theme: Done.',
    'Drinks green tea · Likes tea in the morning',
    'password 1.00 · theme 0.33',
    'Reply: Hello from a made-up OpenAI-style server.\nStreamed: Hello from a made-up OpenAI-style server.',
    'Reply: Hello from a made-up Claude server.\nStreamed: Hello from a made-up Claude server.',
    'Reply: Hello from a made-up custom server.\nStreamed: Hello from a made-up custom server.',
  ]);
});

it('changes the theme through the tool call, and stops', async () => {
  const fake = new FakeLLMProvider({ delayMs: 0 });
  const themes: string[] = [];
  const handlers = { onReply: () => {}, onTheme: (theme: string) => themes.push(theme) };
  expect(await chatTurn(fake, 'dark mode', handlers)).toBe('Switching to dark mode. Done.');
  expect(themes).toEqual(['dark']);

  const controller = new AbortController();
  let last = '';
  const stopped = chatTurn(
    fake,
    'hello',
    {
      ...handlers,
      onReply: (text) => {
        last = text;
        controller.abort();
      },
    },
    controller.signal,
  );
  await expect(stopped).rejects.toMatchObject({ code: 'cancelled' });
  expect(last).toBe('This ');
});

it('shows the theme change and the error view on screen', async () => {
  jest.useFakeTimers();
  let screen!: ReactTestRenderer.ReactTestRenderer;
  const props = { navigation: { goBack: () => {} } } as unknown as React.ComponentProps<
    typeof AIShowcaseScreen
  >;
  await ReactTestRenderer.act(() => {
    screen = ReactTestRenderer.create(
      <UI.SyzygyThemeProvider>
        <AIShowcaseScreen {...props} />
      </UI.SyzygyThemeProvider>,
    );
  });
  const texts = () => screen.root.findAllByType(Text);
  const shown = () => texts().map((node) => String(node.props.children));
  const colour = () =>
    [texts().find((n) => n.props.children === 'Chat with the fake')!.props.style].flat(2)[1].color;
  const press = async (label: string) => {
    await ReactTestRenderer.act(async () => {
      screen.root
        .findAllByType(TouchableOpacity)
        .find((node) => node.props.accessibilityLabel === label)!
        .props.onPress();
    });
    await ReactTestRenderer.act(() => jest.advanceTimersByTimeAsync(2000));
  };

  await press('Say: dark mode');
  expect(shown()).toContain('Switching to dark mode. Done.');
  expect(colour()).toBe(UI.darkTheme.colors.textPrimary);
  await press('Say: light mode');
  expect(colour()).toBe(UI.defaultTheme.colors.textPrimary);

  await press('Fail with timeout');
  expect(shown()).toContain('The fake provider was told to fail with timeout');
  expect(shown()).toContain('Something went wrong');

  await ReactTestRenderer.act(() => screen.unmount());
  jest.useRealTimers();
});
