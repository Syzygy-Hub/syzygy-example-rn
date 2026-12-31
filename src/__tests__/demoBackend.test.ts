import { createSyzygyTimestamp } from 'syzygy-foundation-rn';
import { FixedTimeProvider } from 'syzygy-foundation-rn/testing';
import { utf8Decode, utf8Encode } from 'syzygy-services-rn';

import { DEMO_ACCOUNT, DEMO_BASE_URL, DemoBackend } from '../demo/DemoBackend';

const START = Date.UTC(2030, 0, 1, 12);
const HOUR = 3_600_000;

function setUp() {
  const time = new FixedTimeProvider(createSyzygyTimestamp(START));
  const backend = new DemoBackend(0, time);
  const send = async (
    method: string,
    path: string,
    body = '',
    token = '',
    base = DEMO_BASE_URL,
  ) => {
    const response = await backend.fetch(base + path, {
      method,
      headers: token ? { Authorization: `Bearer ${token}` } : {},
      body: new Uint8Array(utf8Encode(body)).buffer,
      signal: new AbortController().signal,
    });
    const text = utf8Decode(new Uint8Array(await response.arrayBuffer()));
    return { status: response.status, json: text ? JSON.parse(text) : undefined };
  };
  const signIn = async () =>
    (await send('POST', '/auth/login', JSON.stringify(DEMO_ACCOUNT))).json as {
      access_token: string;
      refresh_token: string;
      expires_in: number;
    };
  const advance = (ms: number): void => {
    time.fixedTime = createSyzygyTimestamp(START + ms);
  };
  return { send, signIn, advance };
}

it('signs in the demo account only', async () => {
  const { send, signIn } = setUp();
  const session = await signIn();
  const id = session.refresh_token.split('.')[1];
  expect(id).toBeTruthy();
  expect(session.refresh_token).toBe(`demo-refresh.${id}`);
  expect(session.access_token).toBe(`demo-access.${id}.${START + HOUR}`);
  expect(session.expires_in).toBe(3600);
  for (const body of [
    '{"email":"demo@syzygy.dev","password":"wrong"}',
    '{"email":"me@example.com","password":"demo1234"}',
    'not json',
  ]) {
    expect((await send('POST', '/auth/login', body)).status).toBe(401);
  }
});

it('refreshes with its own refresh token only', async () => {
  const { send, signIn } = setUp();
  const { refresh_token: own } = await signIn();
  const refresh = (token: string) =>
    send('POST', '/auth/refresh', `grant_type=refresh_token&refresh_token=${token}`);
  expect((await refresh(own)).json.access_token).toMatch(/^demo-access\./);
  expect((await refresh('real-token')).status).toBe(401);
  expect((await send('POST', '/auth/refresh')).status).toBe(401);
});

it('answers /me and /items for a demo token that has not expired', async () => {
  const { send, signIn, advance } = setUp();
  const { access_token: token } = await signIn();
  expect((await send('GET', '/me', '', token)).json).toEqual({
    name: 'Demo User',
    email: 'demo@syzygy.dev',
  });
  for (const path of ['/me', '/items']) {
    expect((await send('GET', path)).status).toBe(401);
    expect((await send('GET', path, '', 'real-token')).status).toBe(401);
  }
  advance(HOUR);
  expect((await send('GET', '/me', '', token)).status).toBe(401);
});

it('has 45 items, an hour apart, newest first', async () => {
  const { send, signIn } = setUp();
  const { access_token: token } = await signIn();
  const page = async (number: number) =>
    (await send('GET', `/items?page=${number}&page_size=20`, '', token)).json;

  const first = await page(1);
  expect(first).toMatchObject({ page: 1, page_size: 20, total: 45 });
  expect(first.items).toHaveLength(20);
  expect(first.items[0]).toEqual({
    id: '1',
    title: 'Activity 1',
    created_at: new Date(START - 5 * 60_000).toISOString(),
  });
  expect(Date.parse(first.items[0].created_at) - Date.parse(first.items[1].created_at)).toBe(HOUR);
  expect((await page(3)).items.map((item: { title: string }) => item.title)).toEqual(
    [41, 42, 43, 44, 45].map((n) => `Activity ${n}`),
  );
  expect((await page(4)).items).toEqual([]);
});

it('refuses a session that signed out', async () => {
  const { send, signIn } = setUp();
  const { access_token: access, refresh_token: refresh } = await signIn();
  const other = await signIn();
  expect((await send('POST', '/auth/logout', '', access)).status).toBe(204);
  expect((await send('GET', '/me', '', access)).status).toBe(401);
  expect((await send('POST', '/auth/refresh', `refresh_token=${refresh}`)).status).toBe(401);
  expect((await send('GET', '/me', '', other.access_token)).status).toBe(200);
});

it('answers 404 for an unknown path or another host', async () => {
  const { send, signIn } = setUp();
  const { access_token: token } = await signIn();
  expect((await send('GET', '/unknown', '', token)).status).toBe(404);
  expect((await send('DELETE', '/me', '', token)).status).toBe(404);
  expect((await send('GET', '/me', '', token, 'https://api.example.com')).status).toBe(404);
  expect((await send('GET', '/me', '', token, 'https://demo.invalid.example.com')).status).toBe(
    404,
  );
});
