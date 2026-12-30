import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { AIError, FakeLLMProvider, LLMMessage } from 'syzygy-ai-rn';
import type { AIErrorCode } from 'syzygy-ai-rn';
import type { SyzygyError } from 'syzygy-foundation-rn';
import { SecondaryButton, spacing, SyzygyErrorStateView } from 'syzygy-ui-rn';

import { Result } from '../parts';

const styles = StyleSheet.create({ stack: { gap: spacing.sm } });

const FAILURES: [title: string, code: AIErrorCode][] = [
  ['Bad key', 'authentication'],
  ['Rate limited', 'rate_limited'],
  ['No network', 'network'],
  ['Timeout', 'timeout'],
];

/** Calls the fake, which fails when it is given a code. */
async function call(failWith?: AIErrorCode): Promise<string> {
  const provider = new FakeLLMProvider({ delayMs: 0, failWith });
  const messages = [new LLMMessage('user', 'Hello')];
  return (await provider.complete({ model: 'fake', messages })).content;
}

/** Each button makes a call that fails. Retry makes it again, and it succeeds. */
export function ErrorDemo(): React.JSX.Element {
  const [error, setError] = useState<SyzygyError>();
  const [status, setStatus] = useState('No call yet');

  const run = async (failWith?: AIErrorCode): Promise<void> => {
    try {
      setStatus(await call(failWith));
      setError(undefined);
    } catch (failure) {
      if (failure instanceof AIError) {
        setStatus(`${failure.code} becomes ${failure.foundationCode} in Foundation`);
        setError(failure.toSyzygyError());
      }
    }
  };

  return (
    <View style={styles.stack}>
      {FAILURES.map(([title, code]) => (
        <SecondaryButton key={code} title={title} onPress={() => run(code)} />
      ))}
      {error ? <SyzygyErrorStateView error={error} onRetryPress={() => run()} /> : null}
      <Result>{status}</Result>
    </View>
  );
}
