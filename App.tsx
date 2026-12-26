import React, { useEffect, useState } from 'react';
import { StatusBar, StyleSheet, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { CrashReporter } from 'syzygy-services-rn';
import { LoadingView, SyzygyThemeProvider } from 'syzygy-ui-rn';

import { installCrashHook } from './src/crash/crashReporting';
import { AppContainer, bootstrap, DI_KEYS } from './src/di/AppModule';
import AppNavigator from './src/navigation/AppNavigator';
import { customDarkTheme, customLightTheme, useThemeChoice } from './src/theme';

const styles = StyleSheet.create({ root: { flex: 1 } });

function App(): React.JSX.Element {
  const isDarkMode = useColorScheme() === 'dark';
  const [isReady, setReady] = useState(false);
  const isCustom = useThemeChoice() === 'custom';

  useEffect(() => {
    const started = bootstrap();
    installCrashHook(AppContainer.resolve<CrashReporter>(DI_KEYS.crashReporter));
    started.then(() => setReady(true));
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <SyzygyThemeProvider
          lightTheme={isCustom ? customLightTheme : undefined}
          darkTheme={isCustom ? customDarkTheme : undefined}
        >
          <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
          {isReady ? <AppNavigator /> : <LoadingView />}
        </SyzygyThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default App;
