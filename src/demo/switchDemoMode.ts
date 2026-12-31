import { Alert } from 'react-native';
import { StateStore } from 'syzygy-core-rn';
import { SecureStorageProvider } from 'syzygy-services-rn';
import type { CrashReporter, SecureStoreAdapter } from 'syzygy-services-rn';

import { AppContainer, DI_KEYS, getAuthService, rebuildDependencies } from '../di/AppModule';
import type { AppSettings } from '../features/settings/AppSettings';

/**
 * `isSwitching` is true while the dependencies are replaced: the navigator then
 * shows no screen. `rebuilds` goes up with each change, so it starts afresh.
 */
export const switchingStore = new StateStore<
  { isSwitching: boolean; rebuilds: number },
  'start' | 'finish'
>({ isSwitching: false, rebuilds: 0 }, ({ rebuilds }, action) =>
  action === 'start'
    ? { isSwitching: true, rebuilds }
    : { isSwitching: false, rebuilds: rebuilds + 1 },
);

/** Deletes the stored demo tokens. A real session has other names and is never touched. */
async function removeDemoSession(): Promise<void> {
  const store = AppContainer.resolve<SecureStoreAdapter>(DI_KEYS.demoSecureStore);
  await new SecureStorageProvider(store).clear();
}

/**
 * Turns Demo mode on or off and builds the dependencies again. The demo session
 * goes before the new value is saved, so a crash part-way leaves the app signed
 * out in Demo mode.
 */
export async function switchDemoMode(isOn: boolean): Promise<void> {
  if (switchingStore.state.isSwitching) {
    return;
  }
  const crashReporter = AppContainer.resolve<CrashReporter>(DI_KEYS.crashReporter);
  switchingStore.dispatch('start'); // Unmounts every screen, which stops its work.
  if (!isOn) {
    await getAuthService().logout();
  }
  // Also when turning it on, in case this failed when it was turned off. A failure
  // is harmless: demo tokens are only ever read while Demo mode is on.
  await removeDemoSession().catch((error: Error) => crashReporter.recordError(error));
  try {
    await AppContainer.resolve<AppSettings>(DI_KEYS.appSettings).saveDemoMode(isOn);
  } catch (error) {
    crashReporter.recordError(error as Error);
    Alert.alert('Demo mode', 'Demo mode could not be changed. Please try again.');
  }
  await rebuildDependencies();
  switchingStore.dispatch('finish');
}
