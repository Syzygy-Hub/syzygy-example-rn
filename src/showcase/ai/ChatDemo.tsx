import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AIError, FakeLLMProvider } from 'syzygy-ai-rn';
import type { FakeLLMProviderOptions } from 'syzygy-ai-rn';
import {
  darkTheme,
  defaultTheme,
  PrimaryButton,
  radius,
  SecondaryButton,
  spacing,
  SyzygyThemeOverride,
  TextInput,
  useSyzygyTheme,
} from 'syzygy-ui-rn';

import { Line } from '../parts';

import { chatTurn } from './chat';
import type { DemoTheme } from './chat';

const styles = StyleSheet.create({
  panel: { gap: spacing.sm, padding: spacing.md, borderRadius: radius.md },
});

const SLOWLY: FakeLLMProviderOptions = { delayMs: 120 };

/** A chat with the fake. Its tool changes the theme of this panel only. */
export function ChatDemo(): React.JSX.Element {
  const app = useSyzygyTheme().theme;
  const [provider] = useState(() => new FakeLLMProvider(SLOWLY));
  const [chosen, setChosen] = useState<DemoTheme>();
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState('Nothing sent yet');
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);

  const theme = chosen ? { dark: darkTheme, light: defaultTheme }[chosen] : app;

  const send = async (said: string): Promise<void> => {
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setReply('…');
    const handlers = { onReply: setReply, onTheme: setChosen };
    try {
      await chatTurn(provider, said, handlers, controller.signal);
    } catch (error) {
      // A newer message replaces this one; only Stop is reported.
      if (error instanceof AIError && running.current === controller) {
        setReply((text) => `${text}[stopped]`);
      }
    }
  };

  return (
    <SyzygyThemeOverride theme={theme}>
      <View style={[styles.panel, { backgroundColor: theme.colors.background }]}>
        <Line>{reply}</Line>
        <PrimaryButton title="Say hello" onPress={() => send('hello')} />
        <SecondaryButton title="Say: dark mode" onPress={() => send('dark mode')} />
        <SecondaryButton title="Say: light mode" onPress={() => send('light mode')} />
        <SecondaryButton title="Stop" onPress={() => running.current?.abort()} />
        <TextInput label="Your message" value={message} onChangeText={setMessage} />
        <PrimaryButton title="Send" disabled={!message.trim()} onPress={() => send(message)} />
      </View>
    </SyzygyThemeOverride>
  );
}
