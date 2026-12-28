import { DarkTheme, DefaultTheme, NavigationContainer } from '@react-navigation/native';
import { createStackNavigator } from '@react-navigation/stack';
import React, { useSyncExternalStore } from 'react';
import { useColorScheme } from 'react-native';
import { useSyzygyTheme } from 'syzygy-ui-rn';

import { getAuthService } from '../di/AppModule';
import { LoginScreen } from '../features/auth/presentation/LoginScreen';
import { FeaturesScreen } from '../features/features/presentation/FeaturesScreen';
import { HomeScreen } from '../features/home/presentation/HomeScreen';
import { SettingsScreen } from '../features/settings/SettingsScreen';
import { AIShowcaseScreen } from '../showcase/ai/AIShowcaseScreen';
import { CoreShowcaseScreen } from '../showcase/core/CoreShowcaseScreen';
import { FoundationShowcaseScreen } from '../showcase/FoundationShowcaseScreen';
import { ServicesShowcaseScreen } from '../showcase/services/ServicesShowcaseScreen';
import { UIShowcaseScreen } from '../showcase/ui/UIShowcaseScreen';

export type RootStackParamList = {
  Login: undefined;
  Home: undefined;
  Features: undefined;
  Settings: undefined;
  Foundation: undefined;
  Core: undefined;
  Services: undefined;
  UI: undefined;
  AI: undefined;
};

const Stack = createStackNavigator<RootStackParamList>();

/** Shows the screens that match the auth state; no screen navigates on login or logout. */
function AppNavigator(): React.JSX.Element {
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
            <Stack.Screen name="Features" component={FeaturesScreen} />
            <Stack.Screen name="Settings" component={SettingsScreen} />
            <Stack.Screen name="Foundation" component={FoundationShowcaseScreen} />
            <Stack.Screen name="Core" component={CoreShowcaseScreen} />
            <Stack.Screen name="Services" component={ServicesShowcaseScreen} />
            <Stack.Screen name="UI" component={UIShowcaseScreen} />
            <Stack.Screen name="AI" component={AIShowcaseScreen} />
          </>
        ) : (
          <Stack.Screen name="Login" component={LoginScreen} />
        )}
      </Stack.Navigator>
    </NavigationContainer>
  );
}

export default AppNavigator;
