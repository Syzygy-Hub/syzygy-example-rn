import type { StackScreenProps } from '@react-navigation/stack';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, useColorScheme, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppBar,
  BackButton,
  Badge,
  CardView,
  ErrorStateView,
  InlineAlert,
  PrimaryButton,
  SecondaryButton,
  SegmentedControl,
  spacing,
  SyzygyThemeOverride,
  useSyzygyTheme,
} from 'syzygy-ui-rn';

import { AppContainer, DI_KEYS } from '../../di/AppModule';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import { useStore } from '../../state/useStore';

import { previewTheme, THEME_CHOICES } from './themes';
import type { ThemeChoice } from './themes';
import { PARALLEL_REQUESTS, TogetherDemos } from './TogetherDemos';

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md },
  card: { gap: spacing.sm },
  preview: {
    padding: spacing.md,
    gap: spacing.sm,
    borderRadius: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
  },
});

const THEME_TITLES: Record<ThemeChoice, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
  custom: 'Custom',
};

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

function ThemePreview(): React.JSX.Element {
  const app = useSyzygyTheme().theme;
  const isDark = useColorScheme() === 'dark';
  const [choice, setChoice] = useState<ThemeChoice>('system');
  const theme = previewTheme(choice, app, isDark);

  return (
    <>
      <SegmentedControl
        options={[...THEME_CHOICES]}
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
    </>
  );
}

/** Features that use several libraries at once. Everything runs against fakes in the app. */
export function TogetherScreen({
  navigation,
}: StackScreenProps<RootStackParamList, 'Together'>): React.JSX.Element {
  const { theme } = useSyzygyTheme();
  // State of this page only: it is gone when the page closes.
  const [demos] = useState(
    () => new TogetherDemos({ eventBus: AppContainer.resolve(DI_KEYS.eventBus) }),
  );
  const state = useStore(demos.state);
  const { count } = useStore(demos.counter);

  useEffect(() => () => demos.dispose(), [demos]);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <AppBar title="Together" leading={<BackButton onPress={navigation.goBack} />} />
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
          <ThemePreview />
        </Section>
      </ScrollView>
    </SafeAreaView>
  );
}
