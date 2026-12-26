import type { StackScreenProps } from '@react-navigation/stack';
import React from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppBar,
  BackButton,
  DestructiveButton,
  ListRow,
  spacing,
  useSyzygyTheme,
} from 'syzygy-ui-rn';

import { version } from '../../../package.json';
import { getAuthService } from '../../di/AppModule';
import type { RootStackParamList } from '../../navigation/AppNavigator';

const styles = StyleSheet.create({
  screen: { flex: 1 },
  footer: { padding: spacing.md },
});

export function SettingsScreen({
  navigation,
}: StackScreenProps<RootStackParamList, 'Settings'>): React.JSX.Element {
  const { theme } = useSyzygyTheme();
  const auth = getAuthService();

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <AppBar title="Settings" leading={<BackButton onPress={navigation.goBack} />} />
      <ScrollView>
        <ListRow title="Version" subtitle={version} />
        <ListRow title="Server" subtitle={auth.serverMode === 'demo' ? 'Demo mode' : 'Remote'} />
        <View style={styles.footer}>
          <DestructiveButton title="Sign out" onPress={() => auth.logout()} />
        </View>
      </ScrollView>
    </SafeAreaView>
  );
}
