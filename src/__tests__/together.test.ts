import { EventBus } from 'syzygy-core-rn';

import { createFakeBackend, FAKE_ITEMS } from '../showcase/together/fakeBackend';
import { createFakeChatTransport, FAKE_ANSWER } from '../showcase/together/fakeChatTransport';
import { PARALLEL_REQUESTS, TogetherDemos } from '../showcase/together/TogetherDemos';
import { wait } from '../testing/support';

function makeDemos() {
  const backend = createFakeBackend(1);
  const demos = new TogetherDemos({
    eventBus: new EventBus(),
    backend,
    chatTransport: createFakeChatTransport(2),
  });
  return { backend, demos, state: () => demos.state.state };
}

it('loads items, shows a server error and succeeds on retry', async () => {
  const { demos, state } = makeDemos();

  await demos.loadItems();
  expect(state().items).toEqual(FAKE_ITEMS);

  await demos.loadItems({ serverError: true });
  expect(state().itemsError).toBe('The server answered HTTP 500.');
  expect(state().items).toEqual([]);

  await demos.loadItems();
  expect(state().itemsError).toBeUndefined();
  expect(state().items).toEqual(FAKE_ITEMS);
});

it('refreshes exactly once for concurrent requests after the token expires', async () => {
  const { backend, demos, state } = makeDemos();
  const all = { succeeded: PARALLEL_REQUESTS, sent: PARALLEL_REQUESTS };

  await demos.sendParallelRequests();
  expect(state().tokenResult).toEqual({ ...all, refreshes: 0 });

  for (const total of [1, 2]) {
    demos.expireAccessToken();
    await demos.sendParallelRequests();
    expect(state().tokenResult).toEqual({ ...all, refreshes: 1 });
    expect(backend.refreshCount).toBe(total);
  }
});

it('delivers published events to the subscriber', async () => {
  const { demos, state } = makeDemos();

  demos.publishPing();
  demos.publishPing();
  await wait(0);

  expect(state().received).toEqual(['Ping 2 received', 'Ping 1 received']);

  demos.dispose();
  demos.publishPing();
  await wait(0);
  expect(state().received).toHaveLength(2);
});

it('updates the counter store', () => {
  const { demos } = makeDemos();
  const seen: number[] = [];
  demos.counter.subscribe(({ count }) => seen.push(count));

  demos.counter.dispatch('increment');
  demos.counter.dispatch('increment');
  demos.counter.dispatch('decrement');
  demos.counter.dispatch('reset');

  expect(seen).toEqual([1, 2, 1, 0]);
});

it('streams the reply in pieces', async () => {
  const { demos, state } = makeDemos();
  const lengths = new Set<number>();
  demos.state.subscribe(({ reply }) => lengths.add(reply.length));

  await demos.startStream();

  expect(state().replyStatus).toBe('done');
  expect(state().reply).toBe(FAKE_ANSWER);
  expect(lengths.size).toBeGreaterThan(5);
});

it('cancels a stream and can start again', async () => {
  const { demos, state } = makeDemos();

  const running = demos.startStream();
  await wait(20);
  demos.cancelStream();
  await running;

  expect(state().replyStatus).toBe('cancelled');
  const partial = state().reply;
  expect(partial.length).toBeGreaterThan(0);
  expect(partial.length).toBeLessThan(FAKE_ANSWER.length);
  await wait(20);
  expect(state().reply).toBe(partial);

  await demos.startStream();
  expect(state().reply).toBe(FAKE_ANSWER);
});
