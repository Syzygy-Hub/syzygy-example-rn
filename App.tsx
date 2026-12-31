import React, { useEffect, useState } from 'react';
import { StatusBar, StyleSheet, useColorScheme } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import type { CrashReporter } from 'syzygy-services-rn';
import { LoadingView, SyzygyThemeProvider } from 'syzygy-ui-rn';

import { installCrashHook } from './src/crash/crashReporting';
import { AppContainer, bootstrap, DI_KEYS } from './src/di/AppModule';
import AppNavigator from './src/navigation/AppNavigator';

const styles = StyleSheet.create({ root: { flex: 1 } });

function App(): React.JSX.Element {
  const isDarkMode = useColorScheme() === 'dark';
  const [isReady, setReady] = useState(false);

  useEffect(() => {
    const started = bootstrap();
    const crashReporter = AppContainer.resolve<CrashReporter>(DI_KEYS.crashReporter);
    installCrashHook(crashReporter);
    started
      .catch((error: Error) => crashReporter.recordError(error))
      .then(() => setReady(true));
  }, []);

  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <SyzygyThemeProvider>
          <StatusBar barStyle={isDarkMode ? 'light-content' : 'dark-content'} />
          {isReady ? <AppNavigator /> : <LoadingView />}
        </SyzygyThemeProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

export default App;
