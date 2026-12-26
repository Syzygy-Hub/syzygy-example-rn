import type { StackScreenProps } from '@react-navigation/stack';
import React, { useEffect, useSyncExternalStore } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { StateStore } from 'syzygy-core-rn';
import {
  AppBar,
  BackButton,
  CardView,
  ErrorStateView,
  InlineAlert,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
  spacing,
  useSyzygyTheme,
} from 'syzygy-ui-rn';

import { AppContainer, DI_KEYS } from '../../../di/AppModule';
import type { RootStackParamList } from '../../../navigation/AppNavigator';
import { chooseTheme, THEME_CHOICES, ThemeChoice, useThemeChoice } from '../../../theme';
import { FeatureDemos, PARALLEL_REQUESTS } from '../domain/FeatureDemos';

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md },
  card: { gap: spacing.sm },
});

const THEME_TITLES: Record<ThemeChoice, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
  custom: 'Custom',
};

function useStore<S, A>(store: StateStore<S, A>): S {
  return useSyncExternalStore(
    (listener) => store.subscribe(listener),
    () => store.state,
  );
}

/** A title, the content and nothing else. */
function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}): React.JSX.Element {
  const { theme } = useSyzygyTheme();
  return (
    <CardView>
      <View style={styles.card}>
        <Text
          accessibilityRole="header"
          style={[theme.typography.headline, { color: theme.colors.textPrimary }]}
        >
          {title}
        </Text>
        {children}
      </View>
    </CardView>
  );
}

function Line({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { theme } = useSyzygyTheme();
  return (
    <Text style={[theme.typography.body, { color: theme.colors.textPrimary }]}>{children}</Text>
  );
}

export function FeaturesScreen({
  navigation,
}: StackScreenProps<RootStackParamList, 'Features'>): React.JSX.Element {
  const { theme } = useSyzygyTheme();
  const demos = AppContainer.resolve<FeatureDemos>(DI_KEYS.featureDemos);
  const state = useStore(demos.state);
  const { count } = useStore(demos.counter);
  const themeChoice = useThemeChoice();

  useEffect(() => () => demos.cancelStream(), [demos]);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <AppBar title="Features" leading={<BackButton onPress={navigation.goBack} />} />
      <ScrollView contentContainerStyle={styles.content}>
        <Section title="Networking">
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
          {state.items.length > 0 ? <Line>{`Loaded: ${state.items.join(', ')}`}</Line> : null}
          {state.itemsError ? (
            <ErrorStateView
              title="Could not load"
              subtitle={state.itemsError}
              onRetryPress={() => demos.loadItems()}
            />
          ) : null}
        </Section>

        <Section title="Token refresh">
          <SecondaryButton title="Expire access token" onPress={() => demos.expireAccessToken()} />
          <PrimaryButton
            title={`Send ${PARALLEL_REQUESTS} requests`}
            loading={state.sending}
            onPress={() => demos.sendParallelRequests()}
          />
          {state.tokenExpired ? (
            <InlineAlert variant="warning" message="Access token expired" />
          ) : null}
          {state.tokenResult ? (
            <Line>
              {`Refreshes: ${state.tokenResult.refreshes}. Succeeded: ` +
                `${state.tokenResult.succeeded} of ${state.tokenResult.sent}.`}
            </Line>
          ) : null}
        </Section>

        <Section title="Events">
          <PrimaryButton title="Publish event" onPress={() => demos.publishPing()} />
          <Line>{state.received.join('\n') || 'Nothing received yet'}</Line>
        </Section>

        <Section title="State">
          <Line>{`Count: ${count}`}</Line>
          <PrimaryButton title="Add one" onPress={() => demos.counter.dispatch('increment')} />
          <SecondaryButton title="Take one" onPress={() => demos.counter.dispatch('decrement')} />
          <SecondaryButton title="Reset" onPress={() => demos.counter.dispatch('reset')} />
        </Section>

        <Section title="Streaming">
          {state.replyStatus === 'streaming' ? (
            <SecondaryButton title="Cancel" onPress={() => demos.cancelStream()} />
          ) : (
            <PrimaryButton title="Stream a reply" onPress={() => demos.startStream()} />
          )}
          {state.reply ? <Line>{state.reply}</Line> : null}
          {state.replyStatus === 'done' ? <InlineAlert variant="success" message="Done" /> : null}
          {state.replyStatus === 'cancelled' ? (
            <InlineAlert variant="info" message="Cancelled" />
          ) : null}
          {state.replyStatus === 'failed' ? (
            <InlineAlert variant="error" message="The reply failed" />
          ) : null}
        </Section>

        <Section title="Theme">
          <SegmentedControl
            options={[...THEME_CHOICES]}
            optionTitle={(option) => THEME_TITLES[option]}
            selection={themeChoice}
            onSelectionChange={chooseTheme}
          />
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}
