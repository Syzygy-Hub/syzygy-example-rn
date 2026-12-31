/** Fakes shared by the tests. Not part of the app. */
import type { HttpTransport, TransportRequest } from 'syzygy-ai-rn';
import { FetchFunction, utf8Decode, utf8Encode } from 'syzygy-services-rn';
import type { SecureStoreAdapter } from 'syzygy-services-rn';
import { InMemoryStorageProvider } from 'syzygy-services-rn/testing';

import type { AppOverrides } from '../di/AppModule';
import { AppSettings } from '../features/settings/AppSettings';

export function memorySecureStore(): SecureStoreAdapter & { values: Map<string, string> } {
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

type Answer = readonly [status: number, json?: object] | 'offline';

/** A fake server that answers with a status (and JSON), or not at all. */
export function fakeServer(route: (url: string) => Answer | Promise<Answer>): {
  fetch: FetchFunction;
  calls: Call[];
} {
  const calls: Call[] = [];
  const fetch: FetchFunction = async (url, init) => {
    const body = init.body ? utf8Decode(new Uint8Array(init.body)) : '';
    calls.push({ url, body, headers: init.headers });
    const answer = await route(url);
    if (answer === 'offline') {
      throw new TypeError('Network request failed');
    }
    const [status, json] = answer;
    return {
      status,
      headers: { forEach: () => {} },
      arrayBuffer: async () => new Uint8Array(utf8Encode(JSON.stringify(json ?? {}))).buffer,
    };
  };
  return { fetch, calls };
}

export const tokens = (expiresIn = 3600): Answer => [
  200,
  { access_token: 'access', refresh_token: 'refresh', expires_in: expiresIn },
];

export const SERVER_URLS = {
  development: 'https://api.example.com/',
  production: 'https://api.example.com',
};

/** Overrides for an app with Demo mode off and a server address. */
export async function realMode(overrides: AppOverrides = {}): Promise<AppOverrides> {
  const storage = overrides.storage ?? new InMemoryStorageProvider();
  await new AppSettings(storage).saveDemoMode(false);
  return {
    apiBaseUrls: SERVER_URLS,
    secureStore: memorySecureStore(),
    ...overrides,
    storage,
  };
}

export const wait = (ms = 20): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

/** An AI server that answers every request with the same status and body. */
export function fakeAITransport(
  status: number,
  body: string,
): { transport: HttpTransport; requests: TransportRequest[] } {
  const requests: TransportRequest[] = [];
  const transport: HttpTransport = {
    send(request, handlers) {
      requests.push(request);
      const timer = setTimeout(() => {
        handlers.onHead(status, { 'content-type': 'text/event-stream' });
        handlers.onText(body);
        handlers.onComplete();
      }, 0);
      return () => clearTimeout(timer);
    },
  };
  return { transport, requests };
}
