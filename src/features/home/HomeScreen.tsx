import type { StackScreenProps } from '@react-navigation/stack';
import React, { useEffect } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppBar,
  InlineAlert,
  ListRow,
  SecondaryButton,
  spacing,
  useSyzygyTheme,
} from 'syzygy-ui-rn';

import { AppContainer, DI_KEYS } from '../../di/AppModule';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import { useStore } from '../../state/useStore';

import type { ProfileStore } from './ProfileStore';

const styles = StyleSheet.create({
  screen: { flex: 1 },
  header: { padding: spacing.md, gap: spacing.sm },
});

export function HomeScreen({
  navigation,
}: StackScreenProps<RootStackParamList, 'Home'>): React.JSX.Element {
  const { theme } = useSyzygyTheme();
  const store = AppContainer.resolve<ProfileStore>(DI_KEYS.profileStore);
  const profile = useStore(store.state);

  useEffect(() => {
    if (store.state.state.value === undefined) {
      store.load();
    }
  }, [store]);

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <AppBar title="Home" />
      <ScrollView>
        <View style={styles.header}>
          <Text
            accessibilityRole="header"
            style={[theme.typography.title, { color: theme.colors.textPrimary }]}
          >
            {profile.value ? `Hello, ${profile.value.name}` : 'Hello'}
          </Text>
          {profile.status === 'failed' ? (
            <>
              <InlineAlert variant="error" message={profile.error.message} />
              <SecondaryButton title="Retry" onPress={() => store.load()} />
            </>
          ) : null}
        </View>
        <ListRow title="Activity" onPress={() => navigation.navigate('Activity')} />
        <ListRow title="Assistant" onPress={() => navigation.navigate('Assistant')} />
        <ListRow title="Showcase" onPress={() => navigation.navigate('Showcase')} />
        <ListRow title="Settings" onPress={() => navigation.navigate('Settings')} />
      </ScrollView>
    </SafeAreaView>
  );
}
