/** Features that use several libraries at once. Everything runs against fakes in the app. */
import React, { useEffect, useState } from 'react';
import { StyleSheet, useColorScheme, View } from 'react-native';
import {
  Badge,
  ErrorStateView,
  InlineAlert,
  PrimaryButton,
  SecondaryButton,
  spacing,
  SyzygyThemeOverride,
  useSyzygyTheme,
} from 'syzygy-ui-rn';

import { ChoicePicker } from '../../components/ChoicePicker';
import { AppContainer, DI_KEYS } from '../../di/AppModule';
import { useStore } from '../../state/useStore';
import { Line, Result } from '../parts';
import type { ShowcaseEntry } from '../ShowcaseEntry';

import { previewTheme, THEME_CHOICES } from './themes';
import type { ThemeChoice } from './themes';
import { PARALLEL_REQUESTS, TogetherDemos } from './TogetherDemos';

const styles = StyleSheet.create({
  stack: { gap: spacing.sm },
  preview: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
});

/** The logic and its state, for as long as the page is open. */
function useDemos() {
  const [demos] = useState(
    () => new TogetherDemos({ eventBus: AppContainer.resolve(DI_KEYS.eventBus) }),
  );
  useEffect(() => () => demos.dispose(), [demos]);
  return { demos, state: useStore(demos.state) };
}

function NetworkingDemo(): React.JSX.Element {
  const { demos, state } = useDemos();
  return (
    <View style={styles.stack}>
      <PrimaryButton
        title="Load items"
        loading={state.loadingItems}
        onPress={() => demos.loadItems()}
      />
      <SecondaryButton
        title="Load with a server error"
        disabled={state.loadingItems}
        onPress={() => demos.loadItems({ serverError: true })}
      />
      {state.items.length > 0 ? <Result>{`Loaded: ${state.items.join(', ')}`}</Result> : null}
      {state.itemsError ? (
        <ErrorStateView
          title="Could not load"
          subtitle={state.itemsError}
          onRetryPress={() => demos.loadItems()}
        />
      ) : null}
    </View>
  );
}

function TokenRefreshDemo(): React.JSX.Element {
  const { demos, state } = useDemos();
  const { tokenResult } = state;
  return (
    <View style={styles.stack}>
      <SecondaryButton title="Expire access token" onPress={() => demos.expireAccessToken()} />
      <PrimaryButton
        title={`Send ${PARALLEL_REQUESTS} requests`}
        loading={state.sending}
        onPress={() => demos.sendParallelRequests()}
      />
      {state.tokenExpired ? <InlineAlert variant="warning" message="Access token expired" /> : null}
      {tokenResult ? (
        <Result>
          {`Refreshes: ${tokenResult.refreshes}. Succeeded: ` +
            `${tokenResult.succeeded} of ${tokenResult.sent}.`}
        </Result>
      ) : null}
    </View>
  );
}

function EventsDemo(): React.JSX.Element {
  const { demos, state } = useDemos();
  return (
    <View style={styles.stack}>
      <PrimaryButton title="Publish event" onPress={() => demos.publishPing()} />
      <Result>{state.received.join('\n') || 'Nothing received yet'}</Result>
    </View>
  );
}

function StateDemo(): React.JSX.Element {
  const { demos } = useDemos();
  const { count } = useStore(demos.counter);
  return (
    <View style={styles.stack}>
      <Result>{`Count: ${count}`}</Result>
      <PrimaryButton title="Add one" onPress={() => demos.counter.dispatch('increment')} />
      <SecondaryButton title="Take one" onPress={() => demos.counter.dispatch('decrement')} />
      <SecondaryButton title="Reset" onPress={() => demos.counter.dispatch('reset')} />
    </View>
  );
}

function StreamingDemo(): React.JSX.Element {
  const { demos, state } = useDemos();
  return (
    <View style={styles.stack}>
      {state.replyStatus === 'streaming' ? (
        <SecondaryButton title="Cancel" onPress={() => demos.cancelStream()} />
      ) : (
        <PrimaryButton title="Stream a reply" onPress={() => demos.startStream()} />
      )}
      {state.reply ? <Result>{state.reply}</Result> : null}
      {state.replyStatus === 'done' ? <InlineAlert variant="success" message="Done" /> : null}
      {state.replyStatus === 'cancelled' ? (
        <InlineAlert variant="info" message="Cancelled" />
      ) : null}
      {state.replyStatus === 'failed' ? (
        <InlineAlert variant="error" message="The reply failed" />
      ) : null}
    </View>
  );
}

const THEME_TITLES: Record<ThemeChoice, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
  custom: 'Custom',
};

function ThemePreview(): React.JSX.Element {
  const app = useSyzygyTheme().theme;
  const isDark = useColorScheme() === 'dark';
  const [choice, setChoice] = useState<ThemeChoice>('system');
  const theme = previewTheme(choice, app, isDark);

  return (
    <View style={styles.stack}>
      <ChoicePicker
        label="Theme"
        options={THEME_CHOICES}
        optionTitle={(option) => THEME_TITLES[option]}
        selection={choice}
        onSelectionChange={setChoice}
      />
      <SyzygyThemeOverride theme={theme}>
        <View
          style={[
            styles.preview,
            { backgroundColor: theme.colors.background, borderColor: theme.colors.border },
          ]}
        >
          <Badge text={THEME_TITLES[choice]} />
          <Line>Text, badge and notice take their colours from this theme.</Line>
          <InlineAlert variant="info" message="A notice" />
        </View>
      </SyzygyThemeOverride>
    </View>
  );
}

export function createTogetherEntries(): ShowcaseEntry[] {
  return [
    {
      title: 'Networking',
      description: 'Services: FetchNetworkClient against a server inside the app.',
      covers: ['FetchNetworkClient', 'ErrorStateView'],
      render: () => <NetworkingDemo />,
    },
    {
      title: 'Token refresh',
      description: 'Services: five requests at once share one refresh when the token has expired.',
      covers: ['JWTAuthProvider', 'AuthenticatedNetworkClient'],
      render: () => <TokenRefreshDemo />,
    },
    {
      title: 'Events',
      description: 'Core: publish on the EventBus; a subscriber lists what arrives.',
      covers: ['EventBus', 'createEventChannel'],
      render: () => <EventsDemo />,
    },
    {
      title: 'State',
      description: 'Core: a StateStore counter.',
      covers: ['StateStore'],
      render: () => <StateDemo />,
    },
    {
      title: 'Streaming',
      description: 'AI: OpenAICompatibleProvider with a fake HttpTransport.',
      covers: ['OpenAICompatibleProvider', 'HttpTransport'],
      render: () => <StreamingDemo />,
    },
    {
      title: 'Theme',
      description: 'UI: a panel in system, light, dark, or a custom light and dark pair.',
      covers: ['SyzygyThemeOverride', 'copyWith', 'defaultTheme', 'darkTheme'],
      render: () => <ThemePreview />,
    },
  ];
}
