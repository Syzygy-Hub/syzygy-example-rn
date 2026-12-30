import { AppContainer, AppOverrides, bootstrap, DI_KEYS, getAuthService } from '../di/AppModule';
import { AuthFailure } from '../features/auth/AuthService';
import {
  fakeServer as server,
  memorySecureStore,
  realMode,
  tokens,
  wait,
} from '../testing/support';

const ok = (): ReturnType<typeof server> => server(() => tokens(3600));

async function start(overrides: AppOverrides = {}) {
  await bootstrap(await realMode(overrides));
  return getAuthService();
}

const reason = (promise: Promise<void>): Promise<string> =>
  promise.then(
    () => 'none',
    (error: AuthFailure) => error.reason,
  );

afterEach(() => AppContainer.resetRegistrations());

it('signs in and stores the session securely', async () => {
  const store = memorySecureStore();
  const api = ok();
  const auth = await start({ secureStore: store, fetch: api.fetch });
  expect(auth.getStatus()).toBe('signedOut');

  await auth.login(' me@example.com ', 'secret');

  expect(auth.getStatus()).toBe('signedIn');
  expect(api.calls[0].url).toBe('https://api.example.com/auth/login');
  expect(JSON.parse(api.calls[0].body)).toEqual({ email: 'me@example.com', password: 'secret' });
  expect([...store.values.values()]).toEqual(expect.arrayContaining(['access', 'refresh']));
});

it.each([
  ['credentials', [401]],
  ['server', [500]],
  ['server', [200, { access_token: 'access' }]],
  ['offline', 'offline'],
] as const)('reports a %s failure', async (expected, result) => {
  const api = server(() => result);
  const auth = await start({ fetch: api.fetch });

  expect(await reason(auth.login('me@example.com', 'secret'))).toBe(expected);
  expect(auth.getStatus()).toBe('signedOut');
});

it('restores the session at the next launch', async () => {
  const store = memorySecureStore();
  await (await start({ secureStore: store, fetch: ok().fetch })).login('a@b.co', 'secret');
  AppContainer.resetRegistrations();

  const api = ok();
  const auth = await start({ secureStore: store, fetch: api.fetch });

  expect(auth.getStatus()).toBe('signedIn');
  expect(api.calls).toHaveLength(0);
});

it('signs out when the refresh token is rejected', async () => {
  const store = memorySecureStore();
  await (
    await start({ secureStore: store, fetch: server(() => tokens(-1)).fetch })
  ).login('a@b.co', 'secret');
  // A login without a future expiry: force the stored token to be expired.
  store.values.set('syzygy.auth.expiresAt', '1');
  AppContainer.resetRegistrations();

  const api = server(() => [400]);
  const auth = await start({ secureStore: store, fetch: api.fetch });
  await wait();

  expect(api.calls[0].url).toBe('https://api.example.com/auth/refresh');
  expect(api.calls[0].body).toContain('grant_type=refresh_token');
  expect(auth.getStatus()).toBe('signedOut');
  expect([...store.values.values()]).not.toContain('refresh');
});

it('does not send the refresh token over http', async () => {
  const api = ok();
  const store = memorySecureStore();
  const overrides = {
    isDebug: true,
    apiBaseUrls: { development: 'http://localhost:8080', production: '' },
    secureStore: store,
    fetch: api.fetch,
  };
  await (await start(overrides)).login('a@b.co', 'secret');
  store.values.set('syzygy.auth.expiresAt', '1');
  AppContainer.resetRegistrations();
  api.calls.length = 0;

  await start(overrides);
  await wait();

  expect(api.calls).toHaveLength(0);
});

it('keeps an expired session while offline', async () => {
  const store = memorySecureStore();
  await (await start({ secureStore: store, fetch: ok().fetch })).login('a@b.co', 'secret');
  store.values.set('syzygy.auth.expiresAt', '1');
  AppContainer.resetRegistrations();

  const api = server(() => 'offline');
  const auth = await start({ secureStore: store, fetch: api.fetch });

  expect(auth.getStatus()).toBe('signedIn');
});

it('logs out while offline', async () => {
  let online = true;
  const api = server(() => (online ? tokens(3600) : 'offline'));
  const store = memorySecureStore();
  const auth = await start({ secureStore: store, fetch: api.fetch });
  await auth.login('a@b.co', 'secret');
  online = false;

  await auth.logout();

  expect(auth.getStatus()).toBe('signedOut');
  expect([...store.values.values()]).not.toContain('access');
  const last = api.calls[api.calls.length - 1];
  expect(last.url).toBe('https://api.example.com/auth/logout');
  expect(last.headers.Authorization).toBe('Bearer access');
});

it('does not send the token over http when it logs out', async () => {
  const api = ok();
  const apiBaseUrls = { development: 'http://localhost:8080', production: '' };
  const auth = await start({ isDebug: true, apiBaseUrls, fetch: api.fetch });
  await auth.login('a@b.co', 'secret');

  await auth.logout();

  expect(auth.getStatus()).toBe('signedOut');
  const last = api.calls[api.calls.length - 1];
  expect(last.url).toBe('http://localhost:8080/auth/logout');
  expect(JSON.stringify(last)).not.toContain('access');
});

it('returns to signed out when an API call cannot refresh', async () => {
  const api = server((url) =>
    url.endsWith('/auth/login') ? tokens(3600) : [url.endsWith('/me') ? 401 : 400],
  );
  const auth = await start({ fetch: api.fetch });
  await auth.login('a@b.co', 'secret');

  const client = AppContainer.resolve<{ execute(r: object): Promise<unknown> }>(DI_KEYS.apiClient);
  await expect(
    client.execute({
      url: 'https://api.example.com/me',
      method: 'GET',
      headers: {},
      timeoutSeconds: 5,
    }),
  ).rejects.toThrow('HTTP 401');

  expect(auth.getStatus()).toBe('signedOut');
});

it.each([true, false])('needs a server address (debug %s)', async (isDebug) => {
  const api = ok();
  const none = { development: '', production: '' };
  const auth = await start({ isDebug, apiBaseUrls: none, fetch: api.fetch });

  await expect(auth.login('demo@syzygy.dev', 'demo1234')).rejects.toThrow(
    /^API base URL not configured$/,
  );
  expect(auth.getStatus()).toBe('signedOut');
  expect(api.calls).toHaveLength(0);
});

it('does not carry a session over to another server', async () => {
  const secureStore = memorySecureStore();
  await (await start({ secureStore, fetch: ok().fetch })).login('a@b.co', 'secret');
  AppContainer.resetRegistrations();

  const other = { development: 'https://other.example', production: 'https://other.example' };
  const auth = await start({ secureStore, apiBaseUrls: other, fetch: ok().fetch });

  expect(auth.getStatus()).toBe('signedOut');
});

it('refuses plain http in a release build', async () => {
  const http = { development: 'http://x.example', production: 'http://x.example' };
  const auth = await start({ isDebug: false, apiBaseUrls: http, fetch: ok().fetch });
  expect(await reason(auth.login('a@b.co', 'secret'))).toBe('notConfigured');
});

it('sends nothing to another host over http in a debug build', async () => {
  const secureStore = memorySecureStore();
  await (await start({ secureStore, fetch: ok().fetch })).login('a@b.co', 'secret');
  // The same expired session, now with an http address: nothing to refresh or sign out from.
  secureStore.values.set('syzygy.auth.server', 'http://x.example');
  secureStore.values.set('syzygy.auth.expiresAt', '1');
  AppContainer.resetRegistrations();
  const api = ok();
  const apiBaseUrls = { development: 'http://x.example', production: '' };
  const auth = await start({ isDebug: true, secureStore, apiBaseUrls, fetch: api.fetch });

  expect(auth.getStatus()).toBe('signedOut');
  expect(await reason(auth.login('a@b.co', 'secret'))).toBe('notConfigured');
  await auth.logout();
  await wait();

  expect(api.calls).toHaveLength(0);
});
