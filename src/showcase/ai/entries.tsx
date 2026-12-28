/**
 * One entry per AI feature added in 3.5.7, plus the agent and the OpenAI-style
 * connector. `covers` names the exports an entry shows. No key, no real server.
 */
import React, { useEffect, useRef, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import {
  Agent,
  AIError,
  FakeLLMProvider,
  InMemoryMemoryManager,
  InMemoryRAGProvider,
  LLMMessage,
} from 'syzygy-ai-rn';
import type { AIErrorCode, LLMProvider } from 'syzygy-ai-rn';
import { SyzygyTimestamp } from 'syzygy-foundation-rn';
import type { SyzygyError } from 'syzygy-foundation-rn';
import {
  PrimaryButton,
  SecondaryButton,
  spacing,
  SyzygyErrorStateView,
  TextInput,
  useSyzygyTheme,
} from 'syzygy-ui-rn';

import type { ShowcaseEntry } from '../foundation/entries';

import { chatTurn } from './chat';
import type { DemoTheme } from './chat';
import { claude, custom, openAIStyle } from './connectors';

const styles = StyleSheet.create({ stack: { gap: spacing.sm } });

function Label({ children }: { children: string }): React.JSX.Element {
  const { theme } = useSyzygyTheme();
  return (
    <Text style={[theme.typography.body, { color: theme.colors.textPrimary }]}>{children}</Text>
  );
}

function ChatDemo({ onTheme }: { onTheme: (theme: DemoTheme) => void }): React.JSX.Element {
  const [provider] = useState(() => new FakeLLMProvider({ delayMs: 120 }));
  const [message, setMessage] = useState('');
  const [reply, setReply] = useState('');
  const running = useRef<AbortController | null>(null);
  useEffect(() => () => running.current?.abort(), []);

  const send = async (said: string) => {
    running.current?.abort();
    const controller = new AbortController();
    running.current = controller;
    setReply('');
    const handlers = { onReply: setReply, onTheme };
    try {
      await chatTurn(provider, said, handlers, controller.signal);
    } catch (error) {
      if (!(error instanceof AIError)) throw error;
      // A newer message replaces this one; only Stop is reported.
      if (running.current === controller) setReply((text) => `${text}[stopped]`);
    }
  };

  return (
    <View style={styles.stack}>
      <TextInput
        label="Message"
        accessibilityLabel="Message"
        value={message}
        onChangeText={setMessage}
      />
      <PrimaryButton title="Send" onPress={() => send(message)} />
      <SecondaryButton title="Say: dark mode" onPress={() => send('dark mode')} />
      <SecondaryButton title="Say: light mode" onPress={() => send('light mode')} />
      <SecondaryButton title="Stop" onPress={() => running.current?.abort()} />
      {reply ? <Label>{reply}</Label> : null}
    </View>
  );
}

const ERRORS: AIErrorCode[] = ['timeout', 'network', 'authentication', 'rate_limited'];

function ErrorDemo(): React.JSX.Element {
  const [shown, setShown] = useState<{ code: AIErrorCode; error: SyzygyError }>();
  const [tries, setTries] = useState(0);

  const fail = async (code: AIErrorCode) => {
    setTries((n) => n + 1);
    try {
      await new FakeLLMProvider({ failWith: code }).complete({
        model: 'fake',
        messages: [new LLMMessage('user', 'Hello')],
      });
    } catch (error) {
      if (!(error instanceof AIError)) throw error;
      setShown({ code, error: error.toSyzygyError() });
    }
  };

  return (
    <View style={styles.stack}>
      {ERRORS.map((code) => (
        <SecondaryButton key={code} title={`Fail with ${code}`} onPress={() => fail(code)} />
      ))}
      {shown ? (
        <SyzygyErrorStateView error={shown.error} onRetryPress={() => fail(shown.code)} />
      ) : null}
      <Label>{`Calls: ${tries}`}</Label>
    </View>
  );
}

async function askBoth(provider: LLMProvider): Promise<string> {
  const request = { model: 'demo', messages: [new LLMMessage('user', 'Hello')] };
  const whole = await provider.complete(request);
  let streamed = '';
  for await (const event of provider.stream(request)) {
    if (event.type === 'textDelta') streamed += event.text;
  }
  return `Reply: ${whole.content}\nStreamed: ${streamed}`;
}

const connector = (
  title: string,
  description: string,
  name: string,
  create: () => LLMProvider,
): ShowcaseEntry => ({
  title,
  description,
  covers: [name],
  actions: [{ label: `Ask ${title}`, run: () => askBoth(create()) }],
});

/** A fresh set of entries with their own state. */
export function createAIEntries(onTheme: (theme: DemoTheme) => void): ShowcaseEntry[] {
  const memory = new InMemoryMemoryManager();
  const rag = new InMemoryRAGProvider();
  const ready = (async () => {
    for (const [id, content] of [
      ['1', 'Likes tea in the morning'],
      ['2', 'Lives near the sea'],
      ['3', 'Drinks green tea'],
    ]) {
      await memory.add({ id, content, type: 'fact', timestamp: SyzygyTimestamp.now() });
    }
    await rag.add({ id: 'password', text: 'Reset your password in Settings' });
    await rag.add({ id: 'theme', text: 'Change the theme in Settings' });
  })();

  return [
    {
      title: 'Chat with the fake',
      description: 'Streams a word at a time. “dark mode” and “light mode” call a tool.',
      covers: ['FakeLLMProvider'],
      render: () => <ChatDemo onTheme={onTheme} />,
      actions: [],
    },
    {
      title: 'Errors',
      description: 'A chosen AIError in the Foundation error view; retry only if it can help.',
      covers: ['AIError'],
      render: () => <ErrorDemo />,
      actions: [],
    },
    {
      title: 'Agent',
      description: 'Runs the tool the fake asks for, then answers.',
      covers: ['Agent'],
      actions: [
        {
          label: 'Ask the agent for dark mode',
          run: async () => {
            const agent = new Agent({
              provider: new FakeLLMProvider({ delayMs: 0 }),
              model: 'fake',
            });
            const result = await agent.run({
              input: 'dark mode',
              tools: [
                {
                  name: 'set_theme',
                  description: 'Sets the theme of this page',
                  inputSchema: { type: 'object' },
                  execute: async (args) => {
                    onTheme(args.theme === 'light' ? 'light' : 'dark');
                    return { output: 'ok' };
                  },
                },
              ],
            });
            return `${result.steps[0]?.toolCall.name}: ${result.finalAnswer}`;
          },
        },
      ],
    },
    {
      title: 'Memory',
      description: 'Kept in memory only; ranked by the words it shares with the query.',
      covers: ['InMemoryMemoryManager'],
      actions: [
        {
          label: 'Recall “green tea”',
          run: async () => {
            await ready;
            return (await memory.retrieve('green tea', 5)).map((e) => e.content).join(' · ');
          },
        },
      ],
    },
    {
      title: 'Search',
      description: 'Keyword search; the score is the share of the query’s words found.',
      covers: ['InMemoryRAGProvider'],
      actions: [
        {
          label: 'Search “reset password settings”',
          run: async () => {
            await ready;
            return (await rag.retrieve('reset password settings'))
              .map((c) => `${c.id} ${c.score.toFixed(2)}`)
              .join(' · ');
          },
        },
      ],
    },
    connector(
      'OpenAI-style',
      'Against a made-up reply inside the app.',
      'OpenAICompatibleProvider',
      openAIStyle,
    ),
    connector('Claude', 'Against a made-up reply inside the app.', 'ClaudeProvider', claude),
    connector(
      'Custom',
      'You describe the request and reply. Also made up.',
      'CustomLLMProvider',
      custom,
    ),
  ];
}
