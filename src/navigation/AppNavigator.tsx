import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import React, { useSyncExternalStore } from 'react';
import { KeyboardAvoidingView, StyleSheet, useColorScheme } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { LoadingView, useSyzygyTheme } from 'syzygy-ui-rn';

import { DemoBadge } from '../demo/DemoBadge';
import { switchingStore } from '../demo/switchDemoMode';
import { AppContainer, DI_KEYS, getAuthService } from '../di/AppModule';
import { ActivityScreen } from '../features/activity/ActivityScreen';
import { AssistantScreen } from '../features/assistant/AssistantScreen';
import { SignInScreen } from '../features/auth/SignInScreen';
import { HomeScreen } from '../features/home/HomeScreen';
import { AISettingsScreen } from '../features/settings/AISettingsScreen';
import type { AppSettings } from '../features/settings/AppSettings';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { EntryScreen } from '../showcase/EntryScreen';
import type { LibraryName } from '../showcase/libraries';
import { LibraryScreen } from '../showcase/LibraryScreen';
import { ShowcaseListScreen } from '../showcase/ShowcaseListScreen';
import { useStore } from '../state/useStore';

export type RootStackParamList = {
  SignIn: undefined;
  Home: undefined;
  Activity: undefined;
  Assistant: undefined;
  Settings: undefined;
  AISettings: undefined;
  Showcase: undefined;
  Library: { library: LibraryName };
  Entry: { library: LibraryName; title: string };
};

const Stack = createStackNavigator<RootStackParamList>();
const styles = StyleSheet.create({ fill: { flex: 1 } });

/** Shows the screens that match the auth state; no screen navigates on sign-in or sign-out. */
function Screens(): React.JSX.Element {
  const auth = getAuthService();
  const status = useSyncExternalStore(auth.subscribe, auth.getStatus);
  const isDark = useColorScheme() === 'dark';
  const { colors } = useSyzygyTheme().theme;
  const base = isDark ? DarkTheme : DefaultTheme;

  return (
    <NavigationContainer
      theme={{
        ...base,
        colors: {
          ...base.colors,
          primary: colors.primary,
          background: colors.background,
          card: colors.surface,
          text: colors.textPrimary,
          border: colors.border,
        },
      }}
    >
      <Stack.Navigator screenOptions={{ headerShown: false }}>
        {status === 'signedIn' ? (
          <>
            <Stack.Screen name="Home" component={HomeScreen} />
            <Stack.Screen name="Activity" component={ActivityScreen} />
            <Stack.Screen name="Assistant" component={AssistantScreen} />
            <Stack.Screen name="Showcase" component={ShowcaseListScreen} />
            <Stack.Screen name="Library" component={LibraryScreen} />
            <Stack.Screen name="Entry" component={EntryScreen} />
          </>
        ) : (
          <Stack.Screen name="SignIn" component={SignInScreen} />
        )}
        {/* The key closes these screens when the user signs in or out. */}
        <Stack.Screen name="Settings" component={SettingsScreen} navigationKey={status} />
        <Stack.Screen name="AISettings" component={AISettingsScreen} navigationKey={status} />
      </Stack.Navigator>
    </NavigationContainer>
  );
}

/** The navigation shell, themed from the UI library, with the Demo badge above it. */
function AppNavigator(): React.JSX.Element {
  const { isSwitching, rebuilds } = useStore(switchingStore);
  const { colors } = useSyzygyTheme().theme;
  if (isSwitching) {
    return <LoadingView style={styles.fill} />;
  }
  const { isDemoMode } = AppContainer.resolve<AppSettings>(DI_KEYS.appSettings);
  return (
    // Around everything, because it measures the keyboard from the top of the window.
    <KeyboardAvoidingView
      key={rebuilds}
      behavior="padding"
      // Shows beside the rounded corners of the keyboard.
      style={[styles.fill, { backgroundColor: colors.background }]}
    >
      {isDemoMode ? <DemoBadge /> : null}
      {/* Measures again below the badge, so the screens do not leave the top space twice. */}
      <SafeAreaProvider style={styles.fill}>
        <Screens />
      </SafeAreaProvider>
    </KeyboardAvoidingView>
  );
}

export default AppNavigator;
