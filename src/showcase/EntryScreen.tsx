import type { StackScreenProps } from '@react-navigation/stack';
import React, { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SecondaryButton, spacing, useSyzygyTheme } from 'syzygy-ui-rn';

import type { RootStackParamList } from '../navigation/AppNavigator';

import { LIBRARIES } from './libraries';
import { Page, Result } from './parts';
import type { ShowcaseEntry } from './ShowcaseEntry';

const styles = StyleSheet.create({
  fill: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md },
});

/** What the entry is about, its controls, and what they led to. */
function EntryContent({ entry }: { entry: ShowcaseEntry }): React.JSX.Element {
  const { colors, typography } = useSyzygyTheme().theme;
  const [result, setResult] = useState('');
  const [live, setLive] = useState('');
  useEffect(() => entry.watch?.(setLive), [entry]);

  const about = (
    <>
      <Text style={[typography.body, { color: colors.textSecondary }]}>{entry.description}</Text>
      <Text style={[typography.footnote, { color: colors.textSecondary }]}>
        {`Shows: ${entry.covers.join(', ')}`}
      </Text>
    </>
  );
  if (entry.fillsPage) {
    return (
      <View style={styles.fill}>
        <View style={styles.content}>{about}</View>
        {entry.render?.()}
      </View>
    );
  }
  return (
    <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      {about}
      {entry.render?.()}
      {entry.actions?.map((action) => (
        <SecondaryButton
          key={action.label}
          title={action.label}
          onPress={async () => setResult(await action.run())}
        />
      ))}
      {live ? <Result>{live}</Result> : null}
      {result ? <Result>{result}</Result> : null}
    </ScrollView>
  );
}

export function EntryScreen({
  navigation,
  route,
}: StackScreenProps<RootStackParamList, 'Entry'>): React.JSX.Element {
  const { library, title } = route.params;
  const [entry] = useState(() =>
    LIBRARIES[library].createEntries().find((candidate) => candidate.title === title),
  );
  return (
    <Page title={title} onBack={navigation.goBack}>
      {entry ? <EntryContent entry={entry} /> : null}
    </Page>
  );
}
