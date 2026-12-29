/** The logic behind the Together page: library calls only, no React. */
import { AIError, LLMMessage, OpenAICompatibleProvider } from 'syzygy-ai-rn';
import type { HttpTransport } from 'syzygy-ai-rn';
import { createEventChannel, EventBus, StateStore } from 'syzygy-core-rn';
import type { SubscriptionToken } from 'syzygy-core-rn';
import { createNetworkRequest } from 'syzygy-foundation-rn';
import {
  AuthenticatedNetworkClient,
  FetchNetworkClient,
  JWTAuthProvider,
  NetworkError,
  utf8Decode,
} from 'syzygy-services-rn';
import type { SecureStoreAdapter } from 'syzygy-services-rn';

import { createFakeBackend, FAKE_BASE_URL, FAKE_HOST, FakeBackend } from './fakeBackend';
import { createFakeChatTransport } from './fakeChatTransport';

export const PARALLEL_REQUESTS = 5;

export const pingChannel = createEventChannel<{ number: number }>('together:ping');

export interface DemoState {
  items: string[];
  itemsError?: string;
  loadingItems: boolean;
  tokenExpired: boolean;
  sending: boolean;
  tokenResult?: { succeeded: number; sent: number; refreshes: number };
  received: string[];
  reply: string;
  replyStatus: 'idle' | 'streaming' | 'done' | 'cancelled' | 'failed';
}

const INITIAL: DemoState = {
  items: [],
  loadingItems: false,
  tokenExpired: false,
  sending: false,
  received: [],
  reply: '',
  replyStatus: 'idle',
};

export type CounterAction = 'increment' | 'decrement' | 'reset';

export function counterReducer(state: { count: number }, action: CounterAction): { count: number } {
  switch (action) {
    case 'increment':
      return { count: state.count + 1 };
    case 'decrement':
      return { count: state.count - 1 };
    case 'reset':
      return { count: 0 };
  }
}

/** Keeps the demo tokens in memory, away from the real session in the keychain. */
function memoryStore(): SecureStoreAdapter {
  const values = new Map<string, string>();
  return {
    read: async (key) => values.get(key) ?? null,
    write: async (key, value) => {
      values.set(key, value);
    },
    delete: async (key) => {
      values.delete(key);
    },
  };
}

export interface TogetherDemosOptions {
  eventBus: EventBus;
  backend?: FakeBackend;
  chatTransport?: HttpTransport;
}

export class TogetherDemos {
  readonly state = new StateStore<DemoState, Partial<DemoState>>(INITIAL, (state, patch) => ({
    ...state,
    ...patch,
  }));
  readonly counter = new StateStore({ count: 0 }, counterReducer);

  private readonly eventBus: EventBus;
  private readonly backend: FakeBackend;
  private readonly network: FetchNetworkClient;
  private readonly auth: JWTAuthProvider;
  private readonly api: AuthenticatedNetworkClient;
  private readonly chat: OpenAICompatibleProvider;
  private published = 0;
  private stream?: AbortController;
  private readonly subscription: SubscriptionToken;

  constructor(options: TogetherDemosOptions) {
    this.eventBus = options.eventBus;
    this.backend = options.backend ?? createFakeBackend();
    // No automatic retries, so that the error and the Retry button can be seen.
    this.network = new FetchNetworkClient({ fetch: this.backend.fetch, maxRetries: 0 });
    this.auth = new JWTAuthProvider({
      secureStore: memoryStore(),
      network: this.network,
      refresh: { endpoint: `${FAKE_BASE_URL}/auth/refresh` },
    });
    this.auth.authenticate(this.backend.initialTokens);
    this.api = new AuthenticatedNetworkClient(this.network, this.auth, [FAKE_HOST]);
    this.chat = new OpenAICompatibleProvider({
      baseUrl: `${FAKE_BASE_URL}/v1`,
      providerName: 'fake',
      transport: options.chatTransport ?? createFakeChatTransport(),
    });
    this.subscription = this.eventBus.subscribe(pingChannel, (event) => {
      const received = [`Ping ${event.number} received`, ...this.state.state.received];
      this.state.dispatch({ received: received.slice(0, 3) });
    });
  }

  /** Stops the running reply and the subscription. Call it when the page closes. */
  dispose(): void {
    this.cancelStream();
    this.subscription.cancel();
  }

  // Networking

  async loadItems(options: { serverError?: boolean } = {}): Promise<void> {
    if (this.state.state.loadingItems) {
      return;
    }
    if (options.serverError) {
      this.backend.failNextItems();
    }
    this.state.dispatch({ loadingItems: true, items: [], itemsError: undefined });
    try {
      const response = await this.network.execute(get(`${FAKE_BASE_URL}/items`));
      const { items } = JSON.parse(utf8Decode(response.data));
      this.state.dispatch({ items, loadingItems: false });
    } catch (error) {
      const status = error instanceof NetworkError ? error.statusCode : undefined;
      this.state.dispatch({
        itemsError: status ? `The server answered HTTP ${status}.` : 'The request failed.',
        loadingItems: false,
      });
    }
  }

  // Token refresh

  expireAccessToken(): void {
    this.backend.expireAccessToken();
    this.state.dispatch({ tokenExpired: true, tokenResult: undefined });
  }

  async sendParallelRequests(): Promise<void> {
    if (this.state.state.sending) {
      return;
    }
    this.state.dispatch({ sending: true, tokenResult: undefined });
    const before = this.backend.refreshCount;
    const results = await Promise.allSettled(
      Array.from({ length: PARALLEL_REQUESTS }, (_, i) =>
        this.api.execute(get(`${FAKE_BASE_URL}/secure/${i + 1}`)),
      ),
    );
    this.state.dispatch({
      sending: false,
      tokenExpired: false,
      tokenResult: {
        succeeded: results.filter((result) => result.status === 'fulfilled').length,
        sent: results.length,
        refreshes: this.backend.refreshCount - before,
      },
    });
  }

  // Events

  publishPing(): void {
    this.published += 1;
    this.eventBus.publish(pingChannel, { number: this.published });
  }

  // Streaming

  async startStream(): Promise<void> {
    if (this.stream) {
      return;
    }
    const controller = new AbortController();
    this.stream = controller;
    this.state.dispatch({ reply: '', replyStatus: 'streaming' });
    try {
      const events = this.chat.stream({
        model: 'fake-model',
        messages: [new LLMMessage('user', 'Say hello')],
        signal: controller.signal,
      });
      for await (const event of events) {
        if (event.type === 'textDelta') {
          this.state.dispatch({ reply: this.state.state.reply + event.text });
        }
      }
      this.state.dispatch({ replyStatus: 'done' });
    } catch (error) {
      const cancelled = error instanceof AIError && error.code === 'cancelled';
      this.state.dispatch({ replyStatus: cancelled ? 'cancelled' : 'failed' });
    } finally {
      this.stream = undefined;
    }
  }

  cancelStream(): void {
    this.stream?.abort();
  }
}

function get(url: string) {
  return createNetworkRequest({ url, method: 'GET', headers: {} });
}
