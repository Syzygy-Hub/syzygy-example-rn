import type { StackScreenProps } from '@react-navigation/stack';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppBar,
  BackButton,
  CardView,
  SecondaryButton,
  spacing,
  useSyzygyTheme,
} from 'syzygy-ui-rn';

import type { RootStackParamList } from '../navigation/AppNavigator';

import { createFoundationEntries, ShowcaseEntry } from './foundation/entries';

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md },
  card: { gap: spacing.sm },
});

function EntryCard({ entry }: { entry: ShowcaseEntry }): React.JSX.Element {
  const { theme } = useSyzygyTheme();
  const [result, setResult] = useState('');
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

export function FoundationShowcaseScreen({
  navigation,
}: StackScreenProps<RootStackParamList, 'Foundation'>): React.JSX.Element {
  const { theme } = useSyzygyTheme();
  const [entries] = useState(createFoundationEntries);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <AppBar title="Foundation" leading={<BackButton onPress={navigation.goBack} />} />
      <ScrollView contentContainerStyle={styles.content}>
        {entries.map((entry) => (
          <EntryCard key={entry.title} entry={entry} />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
