import type { StackScreenProps } from '@react-navigation/stack';
import React from 'react';
import { ScrollView, StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { AppBar, BackButton, ListRow, useSyzygyTheme } from 'syzygy-ui-rn';

import type { RootStackParamList } from '../navigation/AppNavigator';

const styles = StyleSheet.create({ screen: { flex: 1 } });

const PAGES = [
  ['Together', 'Features that use several libraries'],
  ['Foundation', 'Contracts and shared types'],
  ['Core', 'Logic without I/O'],
  ['Services', 'Network, storage, auth and more'],
  ['UI', 'Themed components'],
  ['AI', 'Providers, memory and agents'],
] as const;

export function ShowcaseListScreen({
  navigation,
}: StackScreenProps<RootStackParamList, 'Showcase'>): React.JSX.Element {
  const { colors } = useSyzygyTheme().theme;
  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <AppBar title="Showcase" leading={<BackButton onPress={navigation.goBack} />} />
      <ScrollView>
        {PAGES.map(([page, summary]) => (
          <ListRow
            key={page}
            title={page}
            subtitle={summary}
            onPress={() => navigation.navigate(page)}
          />
        ))}
      </ScrollView>
    </SafeAreaView>
  );
}
