/**
 * An in-app server for the Features screen. No request leaves the device:
 * `.invalid` never resolves and every call is answered here.
 */
import { FetchFunction, utf8Decode, utf8Encode } from 'syzygy-services-rn';

export const FAKE_HOST = 'features.invalid';
export const FAKE_BASE_URL = `https://${FAKE_HOST}`;
export const FAKE_ITEMS = ['Foundation', 'Core', 'Services', 'AI', 'UI'];

export interface FakeBackend {
  readonly fetch: FetchFunction;
  /** How many refresh requests the server has answered. */
  readonly refreshCount: number;
  /** The first token pair, for signing the demo client in. */
  readonly initialTokens: { accessToken: string; refreshToken: string };
  /** The next `GET /items` answers HTTP 500. */
  failNextItems(): void;
  /** The current access token stops working: protected calls answer 401. */
  expireAccessToken(): void;
}

export function createFakeBackend(latencyMs = 250): FakeBackend {
  let generation = 1;
  let accessToken = 'fake-access-1';
  let refreshCount = 0;
  let failItems = false;

  const respond = async (status: number, body: object): ReturnType<FetchFunction> => {
    await new Promise<void>((resolve) => setTimeout(resolve, latencyMs));
    return {
      status,
      headers: { forEach: () => {} },
      arrayBuffer: async () => new Uint8Array(utf8Encode(JSON.stringify(body))).buffer,
    };
  };

  return {
    initialTokens: { accessToken, refreshToken: 'fake-refresh' },
    get refreshCount() {
      return refreshCount;
    },
    failNextItems() {
      failItems = true;
    },
    expireAccessToken() {
      accessToken = '';
    },
    fetch: (url, init) => {
      if (url === `${FAKE_BASE_URL}/items`) {
        if (failItems) {
          failItems = false;
          return respond(500, { error: 'The server failed on purpose' });
        }
        return respond(200, { items: FAKE_ITEMS });
      }
      if (url === `${FAKE_BASE_URL}/auth/refresh`) {
        const body = init.body ? utf8Decode(new Uint8Array(init.body)) : '';
        if (!body.includes('refresh_token=fake-refresh')) {
          return respond(400, {});
        }
        refreshCount += 1;
        generation += 1;
        accessToken = `fake-access-${generation}`;
        return respond(200, { access_token: accessToken, expires_in: 3600 });
      }
      if (url.startsWith(`${FAKE_BASE_URL}/secure/`)) {
        const sent = init.headers.Authorization;
        return accessToken && sent === `Bearer ${accessToken}`
          ? respond(200, { ok: true })
          : respond(401, {});
      }
      return respond(404, {});
    },
  };
}
