import type { StackScreenProps } from '@react-navigation/stack';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import type { ConfigRegistry } from 'syzygy-core-rn';
import type { CrashReporter } from 'syzygy-services-rn';
import {
  AppBar,
  BackButton,
  ConfirmDialog,
  DestructiveButton,
  ListRow,
  SectionHeader,
  SegmentedControl,
  spacing,
  ToggleSwitch,
  useSyzygyTheme,
} from 'syzygy-ui-rn';

import { version } from '../../../package.json';
import { switchDemoMode } from '../../demo/switchDemoMode';
import { AppContainer, DI_KEYS, getAuthService } from '../../di/AppModule';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import { useStore } from '../../state/useStore';

import { APPEARANCES } from './AppSettings';
import type { AppearanceChoice, AppSettings } from './AppSettings';

const styles = StyleSheet.create({
  screen: { flex: 1 },
  section: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
});

const APPEARANCE_TITLES: Record<AppearanceChoice, string> = {
  system: 'System',
  light: 'Light',
  dark: 'Dark',
};

function serverTitle(isDemoMode: boolean): string {
  return isDemoMode ? 'Demo' : AppContainer.resolve<string>(DI_KEYS.apiBaseUrl) || 'Not configured';
}

export function SettingsScreen({
  navigation,
}: StackScreenProps<RootStackParamList, 'Settings'>): React.JSX.Element {
  const { theme } = useSyzygyTheme();
  const auth = getAuthService();
  const settings = AppContainer.resolve<AppSettings>(DI_KEYS.appSettings);
  const { environment } = AppContainer.resolve<ConfigRegistry>(DI_KEYS.configRegistry);
  const appearance = useStore(settings.appearance);
  const [isAsking, setAsking] = useState(false);

  const changeAppearance = (choice: AppearanceChoice): void => {
    // The look has changed even if it could not be saved for the next start.
    settings
      .setAppearance(choice)
      .catch((error: Error) =>
        AppContainer.resolve<CrashReporter>(DI_KEYS.crashReporter).recordError(error),
      );
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <AppBar title="Settings" leading={<BackButton onPress={navigation.goBack} />} />
      <ScrollView>
        <ToggleSwitch
          style={styles.section}
          label="Demo mode"
          value={settings.isDemoMode}
          onValueChange={(isOn) => (isOn ? switchDemoMode(true) : setAsking(true))}
        />
        <SectionHeader title="Appearance" />
        <View style={styles.section}>
          <SegmentedControl
            options={[...APPEARANCES]}
            optionTitle={(choice) => APPEARANCE_TITLES[choice]}
            selection={appearance}
            onSelectionChange={changeAppearance}
          />
        </View>
        <SectionHeader title="About" />
        <ListRow title="Version" subtitle={version} />
        <ListRow
          title="Environment"
          subtitle={environment[0].toUpperCase() + environment.slice(1)}
        />
        <ListRow title="Server" subtitle={serverTitle(settings.isDemoMode)} />
        {auth.getStatus() === 'signedIn' ? (
          <View style={styles.section}>
            <DestructiveButton title="Sign out" onPress={() => auth.logout()} />
          </View>
        ) : null}
      </ScrollView>
      <ConfirmDialog
        visible={isAsking}
        title="Turn off Demo mode?"
        message="You will be signed out and the demo data is cleared."
        confirmLabel="Turn off"
        cancelLabel="Cancel"
        isDestructive
        onConfirm={() => switchDemoMode(false)}
        onCancel={() => setAsking(false)}
      />
    </SafeAreaView>
  );
}
