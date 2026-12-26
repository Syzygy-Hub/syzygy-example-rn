import { FetchFunction, utf8Decode, utf8Encode } from 'syzygy-services-rn';
import type { SecureStoreAdapter } from 'syzygy-services-rn';

import { AppContainer, AppOverrides, bootstrap, DI_KEYS, getAuthService } from '../di/AppModule';
import { AuthFailure } from '../features/auth/domain/AuthService';

const urls = { development: 'https://api.example.com/', production: 'https://api.example.com' };

function memoryStore(): SecureStoreAdapter & { values: Map<string, string> } {
  const values = new Map<string, string>();
  return {
    values,
    read: async (key) => values.get(key) ?? null,
    write: async (key, value) => {
      values.set(key, value);
    },
    delete: async (key) => {
      values.delete(key);
    },
  };
}

interface Call {
  url: string;
  body: string;
  headers: Record<string, string>;
}

/** A fake server: `route` returns a status (and JSON), or `'offline'`. */
function server(route: (url: string) => [number, object?] | 'offline'): {
  fetch: FetchFunction;
  calls: Call[];
} {
  const calls: Call[] = [];
  const fetch: FetchFunction = async (url, init) => {
    const body = init.body ? utf8Decode(new Uint8Array(init.body)) : '';
    calls.push({ url, body, headers: init.headers });
    const result = route(url);
    if (result === 'offline') {
      throw new TypeError('Network request failed');
    }
    const [status, json] = result;
    return {
      status,
      headers: { forEach: () => {} },
      arrayBuffer: async () => new Uint8Array(utf8Encode(JSON.stringify(json ?? {}))).buffer,
    };
  };
  return { fetch, calls };
}

const tokens = (expiresIn: number): [number, object] => [
  200,
  { access_token: 'access', refresh_token: 'refresh', expires_in: expiresIn },
];

const ok = (): ReturnType<typeof server> => server(() => tokens(3600));

async function start(overrides: AppOverrides = {}) {
  await bootstrap({ apiBaseUrls: urls, secureStore: memoryStore(), ...overrides });
  return getAuthService();
}

const reason = (promise: Promise<void>): Promise<string> =>
  promise.then(
    () => 'none',
    (error: AuthFailure) => error.reason,
  );

const settle = (): Promise<void> => new Promise((resolve) => setTimeout(resolve, 20));

afterEach(() => AppContainer.resetRegistrations());

it('signs in and stores the session securely', async () => {
  const store = memoryStore();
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
  const api = server(() => result as [number, object?] | 'offline');
  const auth = await start({ fetch: api.fetch });

  expect(await reason(auth.login('me@example.com', 'secret'))).toBe(expected);
  expect(auth.getStatus()).toBe('signedOut');
});

it('restores the session at the next launch', async () => {
  const store = memoryStore();
  await (await start({ secureStore: store, fetch: ok().fetch })).login('a@b.co', 'secret');
  AppContainer.resetRegistrations();

  const api = ok();
  const auth = await start({ secureStore: store, fetch: api.fetch });

  expect(auth.getStatus()).toBe('signedIn');
  expect(api.calls).toHaveLength(0);
});

it('signs out when the refresh token is rejected', async () => {
  const store = memoryStore();
  await (
    await start({ secureStore: store, fetch: server(() => tokens(-1)).fetch })
  ).login('a@b.co', 'secret');
  // A login without a future expiry: force the stored token to be expired.
  store.values.set('syzygy.auth.expiresAt', '1');
  AppContainer.resetRegistrations();

  const api = server(() => [400]);
  const auth = await start({ secureStore: store, fetch: api.fetch });
  await settle();

  expect(api.calls[0].url).toBe('https://api.example.com/auth/refresh');
  expect(api.calls[0].body).toContain('grant_type=refresh_token');
  expect(auth.getStatus()).toBe('signedOut');
  expect([...store.values.values()]).not.toContain('refresh');
});

it('keeps an expired session while offline', async () => {
  const store = memoryStore();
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
  const store = memoryStore();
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

describe('demo mode', () => {
  const none = { development: '', production: '' };

  it('accepts exactly the demo account', async () => {
    const auth = await start({ apiBaseUrls: none });
    expect(auth.serverMode).toBe('demo');
    expect(await reason(auth.login('demo@syzygy.dev', 'demo12345'))).toBe('credentials');
    expect(await reason(auth.login('other@syzygy.dev', 'demo1234'))).toBe('credentials');

    await auth.login('demo@syzygy.dev', 'demo1234');
    expect(auth.getStatus()).toBe('signedIn');
    await auth.logout();
    expect(auth.getStatus()).toBe('signedOut');
  });

  it('is refused by a release build without a base URL', async () => {
    const api = ok();
    const auth = await start({ isDebug: false, apiBaseUrls: none, fetch: api.fetch });

    await expect(auth.login('demo@syzygy.dev', 'demo1234')).rejects.toThrow(
      'API base URL not configured.',
    );
    expect(auth.getStatus()).toBe('signedOut');
    expect(api.calls).toHaveLength(0);
  });

  it.each([none, urls])('does not carry a demo session into a release build', async (release) => {
    const store = memoryStore();
    await (
      await start({ apiBaseUrls: none, secureStore: store })
    ).login('demo@syzygy.dev', 'demo1234');
    AppContainer.resetRegistrations();

    const auth = await start({ isDebug: false, apiBaseUrls: release, secureStore: store });

    expect(auth.getStatus()).toBe('signedOut');
  });
});

it('refuses plain http in a release build', async () => {
  const http = { development: 'http://x.example', production: 'http://x.example' };
  const auth = await start({ isDebug: false, apiBaseUrls: http, fetch: ok().fetch });
  expect(await reason(auth.login('a@b.co', 'secret'))).toBe('notConfigured');
});
