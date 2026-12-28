import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppBar,
  BackButton,
  CardView,
  SecondaryButton,
  spacing,
  ToggleSwitch,
  useSyzygyTheme,
} from 'syzygy-ui-rn';

import type { ShowcaseEntry } from './foundation/entries';

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md },
  card: { gap: spacing.sm },
});

function EntryCard({ entry }: { entry: ShowcaseEntry }): React.JSX.Element {
  const { theme } = useSyzygyTheme();
  const [result, setResult] = useState('');
  const [live, setLive] = useState('');
  const [on, setOn] = useState(false);
  useEffect(() => entry.watch?.(setLive), [entry]);
  const text = { color: theme.colors.textPrimary };

  return (
    <CardView>
      <View style={styles.card}>
        <Text accessibilityRole="header" style={[theme.typography.headline, text]}>
          {entry.title}
        </Text>
        <Text style={[theme.typography.body, { color: theme.colors.textSecondary }]}>
          {entry.description}
        </Text>
        {live ? (
          <Text accessibilityLiveRegion="polite" style={[theme.typography.body, text]}>
            {live}
          </Text>
        ) : null}
        {entry.render?.()}
        {entry.toggle ? (
          <ToggleSwitch
            label={entry.toggle.label}
            value={on}
            onValueChange={(value) => {
              setOn(value);
              entry.toggle?.onChange(value);
            }}
          />
        ) : null}
        {entry.actions.map((action) => (
          <SecondaryButton
            key={action.label}
            title={action.label}
            onPress={async () => setResult(await action.run())}
          />
        ))}
        {result ? (
          <Text accessibilityLiveRegion="polite" style={[theme.typography.body, text]}>
            {result}
          </Text>
        ) : null}
      </View>
    </CardView>
  );
}

/** A library's showcase page: one card for each entry. */
export function ShowcaseScreen({
  title,
  createEntries,
  onBack,
}: {
  title: string;
  createEntries: () => ShowcaseEntry[];
  onBack: () => void;
}): React.JSX.Element {
  const { theme } = useSyzygyTheme();
  const [entries] = useState(createEntries);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <AppBar title={title} leading={<BackButton onPress={onBack} />} />
      <ScrollView contentContainerStyle={styles.content}>
        {entries.map((entry) => (
          <EntryCard key={entry.title} entry={entry} />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
