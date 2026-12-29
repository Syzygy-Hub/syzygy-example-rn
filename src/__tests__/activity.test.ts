import { SyzygyErrorCode } from 'syzygy-foundation-rn';
import { FetchNetworkClient, NetworkError } from 'syzygy-services-rn';

import { ActivityStore } from '../features/activity/ActivityStore';
import { ProfileStore } from '../features/home/ProfileStore';
import { fakeServer } from '../testing/support';

const BASE = 'https://api.example.com';

const page = (number: number, total = 45, size = 20): readonly [number, object] => [
  200,
  {
    items: Array.from({ length: Math.min(size, total - (number - 1) * size) }, (_, i) => ({
      id: String((number - 1) * size + i + 1),
      title: `Item ${(number - 1) * size + i + 1}`,
      created_at: i % 2 ? '2030-01-01T00:00:00Z' : '2030-01-01T00:00:00.123Z',
    })),
    page: number,
    page_size: size,
    total,
  },
];

const pageOf = (url: string): number => Number(/page=(\d+)/.exec(url)?.[1]);

function setUp(route: Parameters<typeof fakeServer>[0]) {
  const server = fakeServer(route);
  const client = new FetchNetworkClient({ fetch: server.fetch, maxRetries: 0 });
  const store = new ActivityStore(client, BASE);
  return { ...server, client, store, list: () => store.state.state.list };
}

it('joins the pages and stops at the last one', async () => {
  const { store, list, calls } = setUp((url) => page(pageOf(url)));
  await store.load();
  expect(calls[0].url).toBe(`${BASE}/items?page=1&page_size=20`);
  await store.loadNext();
  await store.loadNext();
  expect(list().value?.items.map((item) => item.id)).toEqual(
    Array.from({ length: 45 }, (_, i) => String(i + 1)),
  );
  await store.loadNext();
  expect(calls).toHaveLength(3);
});

it('shows an empty list, and one that fills up on refresh', async () => {
  let total = 0;
  const { store, list } = setUp((url) => page(pageOf(url), total));
  await store.load();
  expect(list().status).toBe('empty');
  total = 1;
  await store.refresh();
  expect(list().value?.items).toHaveLength(1);
});

it('keeps the list when a later page fails, and retries that page', async () => {
  let isDown = false;
  const { store, list, calls } = setUp((url) => (isDown ? [500] : page(pageOf(url))));
  await store.load();
  isDown = true;
  await store.loadNext();
  expect(list().status).toBe('failed');
  expect(list().error?.message).toBe('The server had a problem. Please try again later.');
  expect(list().value?.items).toHaveLength(20);
  isDown = false;
  await store.retry();
  expect(list().value?.items).toHaveLength(40);
  expect(pageOf(calls[2].url)).toBe(2);
});

it('keeps the list when a refresh fails, and says so', async () => {
  let isDown = false;
  const { store, list } = setUp((url) => (isDown ? 'offline' : page(pageOf(url))));
  await store.load();
  isDown = true;
  await store.refresh();
  expect(list().status).toBe('loaded');
  expect(store.state.state.refreshError?.message).toContain('You appear to be offline.');
  isDown = false;
  await store.refresh();
  expect(store.state.state.refreshError).toBeUndefined();
});

it('says when the server took too long', async () => {
  const slow = { execute: () => Promise.reject(new NetworkError('x', SyzygyErrorCode.timeout)) };
  const store = new ActivityStore({ ...slow, dispose() {} }, BASE);
  await store.load();
  expect(store.state.state.list.error?.message).toBe(
    'The server took too long to answer. Please try again.',
  );
});

it('keeps showing the list while it refreshes, and drops a page still on its way', async () => {
  let release = (): void => {};
  const { store, list } = setUp(async (url) => {
    if (pageOf(url) === 2) {
      await new Promise<void>((resolve) => (release = resolve));
    }
    return page(pageOf(url));
  });
  await store.load();
  const next = store.loadNext();
  const refresh = store.refresh();
  expect(store.state.state.isRefreshing).toBe(true);
  expect(list().value?.items).toHaveLength(20);
  await refresh;
  release();
  await next;
  expect(store.state.state.isRefreshing).toBe(false);
  expect(list().status).toBe('loaded');
  expect(list().value?.items).toHaveLength(20);
});

it.each([
  ['offline', 'You appear to be offline. Check your connection and try again.'],
  [[200, { items: 'none' }], "The server's answer could not be read."],
  [
    [200, { items: [{ id: '1' }], page: 1, page_size: 20, total: 1 }],
    "The server's answer could not be read.",
  ],
  [[401], 'Your session has ended. Please sign in again.'],
  [[404], 'The server had a problem. Please try again later.'],
] as const)('explains the failure %j', async (answer, message) => {
  const { store, list } = setUp(() => answer);
  await store.load();
  expect(list().error?.message).toBe(message);
  expect(list().value).toBeUndefined();
});

it('ignores an answer that comes after the user signed out', async () => {
  const { store, client, list } = setUp((url) =>
    url.endsWith('/me') ? [200, { name: 'Ann', email: 'a@b.co' }] : page(1),
  );
  const profile = new ProfileStore(client, BASE);
  const loads = [store.load(), profile.load()];
  store.clear();
  profile.clear();
  await Promise.all(loads);
  expect(list().value).toBeUndefined();
  expect(profile.state.state.value).toBeUndefined();

  await profile.load();
  expect(profile.state.state.value).toEqual({ name: 'Ann', email: 'a@b.co' });
});

it('needs a name in the profile', async () => {
  const { client } = setUp(() => [200, { email: 'a@b.co' }]);
  const profile = new ProfileStore(client, BASE);
  await profile.load();
  expect(profile.state.state.status).toBe('failed');
});
