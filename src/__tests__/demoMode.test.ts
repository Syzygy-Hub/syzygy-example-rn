import { Alert, Appearance } from 'react-native';
import { createStorageKey } from 'syzygy-foundation-rn';
import { InMemoryStorageProvider } from 'syzygy-services-rn/testing';

import { DEMO_ACCOUNT } from '../demo/DemoBackend';
import { switchDemoMode, switchingStore } from '../demo/switchDemoMode';
import { AppContainer, AppOverrides, bootstrap, DI_KEYS, getAuthService } from '../di/AppModule';
import type { ActivityStore } from '../features/activity/ActivityStore';
import type { ProfileStore } from '../features/home/ProfileStore';
import { AppSettings } from '../features/settings/AppSettings';
import { fakeServer, memorySecureStore, realMode, SERVER_URLS, tokens } from '../testing/support';

const DEMO_MODE = createStorageKey<unknown>('demo_mode');

const activity = () => AppContainer.resolve<ActivityStore>(DI_KEYS.activityStore);
const profile = () => AppContainer.resolve<ProfileStore>(DI_KEYS.profileStore);
const signInToDemo = () => getAuthService().login(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password);

/** Every place the app keeps something, and a real server that must not be called. */
function device(overrides: AppOverrides = {}) {
  const server = fakeServer(() => tokens());
  const secureStore = memorySecureStore();
  const storage = new InMemoryStorageProvider();
  const parts = {
    apiBaseUrls: SERVER_URLS,
    fetch: server.fetch,
    secureStore,
    storage,
    demoDelayMs: 0,
  };
  return { ...parts, calls: server.calls, overrides: { ...parts, ...overrides } };
}

const tokensIn = (values: Map<string, string>, word: string): string[] =>
  [...values.values()].filter((value) => value.startsWith(word));

afterEach(() => {
  AppContainer.resetRegistrations();
  jest.restoreAllMocks();
});

it.each([true, false])('is on at the first start (debug %s)', async (isDebug) => {
  const { overrides } = device({ isDebug });
  await bootstrap(overrides);
  expect(AppContainer.resolve<AppSettings>(DI_KEYS.appSettings).isDemoMode).toBe(true);
  expect(AppContainer.resolve(DI_KEYS.apiBaseUrl)).toBe('https://demo.invalid');
});

it('sends nothing to the real server, also with an address set', async () => {
  const globalFetch = jest.spyOn(globalThis, 'fetch');
  const { overrides, calls } = device();
  await bootstrap(overrides);
  await expect(getAuthService().login('me@example.com', 'secret')).rejects.toThrow(
    'Wrong email or password.',
  );
  await signInToDemo();
  await AppContainer.resolve<{ refresh(): Promise<unknown> }>(DI_KEYS.authProvider).refresh();
  await Promise.all([profile().load(), activity().load()]);
  await activity().loadNext();
  expect(profile().state.state.value?.name).toBe('Demo User');
  expect(activity().state.state.list.value?.items).toHaveLength(40);
  await getAuthService().logout();

  expect(calls).toHaveLength(0);
  expect(globalFetch).not.toHaveBeenCalled();
});

it('keeps the demo session across a restart', async () => {
  const { overrides } = device();
  await bootstrap(overrides);
  await signInToDemo();
  AppContainer.resetRegistrations();
  await bootstrap(overrides);
  expect(getAuthService().getStatus()).toBe('signedIn');
  await profile().load();
  expect(profile().state.state.value?.name).toBe('Demo User');
});

it('clears the user and the list on sign-out', async () => {
  await bootstrap(device().overrides);
  await signInToDemo();
  await Promise.all([profile().load(), activity().load()]);
  await getAuthService().logout();
  expect(profile().state.state.value).toBeUndefined();
  expect(activity().state.state.list.value).toBeUndefined();
});

it('removes the demo session before it saves that Demo mode is off', async () => {
  const { overrides, storage, secureStore } = device();
  await bootstrap(overrides);
  await signInToDemo();
  expect(tokensIn(secureStore.values, 'demo-')).toHaveLength(2);

  const atSave: { left: number; isSwitching: boolean }[] = [];
  const set = storage.set.bind(storage);
  jest.spyOn(storage, 'set').mockImplementation(async (value, key) => {
    atSave.push({ left: secureStore.values.size, isSwitching: switchingStore.state.isSwitching });
    await set(value, key);
  });
  await switchDemoMode(false);

  expect(atSave).toEqual([{ left: 0, isSwitching: true }]);
  expect(switchingStore.state.isSwitching).toBe(false);
  expect(await storage.get(DEMO_MODE)).toBe(false);
  expect(AppContainer.resolve(DI_KEYS.apiBaseUrl)).toBe('https://api.example.com');
  expect(getAuthService().getStatus()).toBe('signedOut');
});

it('keeps a real session, unused, while Demo mode is on', async () => {
  const { overrides, calls, secureStore } = device();
  await bootstrap(await realMode(overrides));
  await getAuthService().login('me@example.com', 'secret');
  expect(calls).toHaveLength(1);

  await switchDemoMode(true);
  expect(getAuthService().getStatus()).toBe('signedOut');
  expect(secureStore.values.get('syzygy.auth.accessToken')).toBe('access');
  await signInToDemo();
  await profile().load();

  await switchDemoMode(false);
  expect(getAuthService().getStatus()).toBe('signedIn');
  expect(tokensIn(secureStore.values, 'demo-')).toEqual([]);
  expect(secureStore.values.get('syzygy.auth.accessToken')).toBe('access');
  expect(calls).toHaveLength(1);
});

it('turns off even if the demo session cannot be removed, and removes it when turned on', async () => {
  const { overrides, storage, secureStore } = device();
  await bootstrap(overrides);
  await signInToDemo();
  const remove = jest.spyOn(secureStore, 'delete').mockRejectedValue(new Error('locked'));
  await switchDemoMode(false);
  expect(await storage.get(DEMO_MODE)).toBe(false);
  expect(getAuthService().getStatus()).toBe('signedOut');
  expect(tokensIn(secureStore.values, 'demo-')).toHaveLength(2);

  remove.mockRestore();
  await switchDemoMode(true);
  expect(tokensIn(secureStore.values, 'demo-')).toEqual([]);
  expect(getAuthService().getStatus()).toBe('signedOut');
});

it('refuses the demo account when it is off and no address is set', async () => {
  const none = { development: '', production: '' };
  const { overrides } = device({ apiBaseUrls: none });
  await bootstrap(overrides);
  await switchDemoMode(false);
  await expect(signInToDemo()).rejects.toThrow(/^API base URL not configured$/);
});

it('stays on, signed out, when the change cannot be saved', async () => {
  const alert = jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const { overrides, storage } = device();
  await bootstrap(overrides);
  await signInToDemo();
  jest.spyOn(storage, 'set').mockRejectedValue(new Error('disk full'));
  await switchDemoMode(false);
  expect(alert).toHaveBeenCalledWith(
    'Demo mode',
    'Demo mode could not be changed. Please try again.',
  );
  expect(AppContainer.resolve<AppSettings>(DI_KEYS.appSettings).isDemoMode).toBe(true);
  expect(getAuthService().getStatus()).toBe('signedOut');
  expect(switchingStore.state.isSwitching).toBe(false);
});

it('stays off, signed in, when turning it on cannot be saved', async () => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  const { overrides, storage } = device();
  await bootstrap(await realMode(overrides));
  await getAuthService().login('me@example.com', 'secret');
  jest.spyOn(storage, 'set').mockRejectedValue(new Error('disk full'));
  await switchDemoMode(true);
  expect(AppContainer.resolve<AppSettings>(DI_KEYS.appSettings).isDemoMode).toBe(false);
  expect(getAuthService().getStatus()).toBe('signedIn');
});

it('ignores a second change while one is running', async () => {
  const { overrides, storage } = device();
  await bootstrap(overrides);
  const first = switchDemoMode(false);
  await switchDemoMode(true);
  await first;
  expect(await storage.get(DEMO_MODE)).toBe(false);
});

describe('settings', () => {
  it.each([
    ['nothing', undefined, true],
    ['false', false, false],
    ['true', true, true],
    ['a wrong type', 'off', true],
  ])('reads %s', async (_name, saved, expected) => {
    const storage = new InMemoryStorageProvider();
    if (saved !== undefined) {
      await storage.set(saved, DEMO_MODE);
    }
    const settings = new AppSettings(storage);
    await settings.load();
    expect(settings.isDemoMode).toBe(expected);
  });

  it('means on when the value cannot be read', async () => {
    const storage = new InMemoryStorageProvider();
    jest.spyOn(storage, 'get').mockRejectedValue(new Error('unreadable'));
    const settings = new AppSettings(storage);
    await settings.load();
    expect(settings.isDemoMode).toBe(true);
    expect(settings.appearance.state).toBe('system');
  });

  it('keeps the appearance across restarts, sign-out and a change of Demo mode', async () => {
    const setColorScheme = jest.spyOn(Appearance, 'setColorScheme').mockImplementation(() => {});
    const { overrides } = device();
    const settings = () => AppContainer.resolve<AppSettings>(DI_KEYS.appSettings);
    await bootstrap(overrides);
    await signInToDemo();
    await settings().setAppearance('dark');
    expect(setColorScheme).toHaveBeenLastCalledWith('dark');
    await getAuthService().logout();
    await switchDemoMode(false);
    expect(settings().appearance.state).toBe('dark');
    await settings().setAppearance('system');
    expect(setColorScheme).toHaveBeenLastCalledWith('unspecified');
  });
});
