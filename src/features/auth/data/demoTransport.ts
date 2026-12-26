/**
 * Fake server for demo mode. Loaded only behind `__DEV__` (see AppModule), so
 * Metro leaves it out of release bundles.
 */
import { FetchFunction, utf8Decode, utf8Encode } from 'syzygy-services-rn';

const EMAIL = 'demo@syzygy.dev';
const PASSWORD = 'demo1234';
const ACCESS_TOKEN = 'demo-access-token';
const REFRESH_TOKEN = 'demo-refresh-token';

function respond(status: number, body?: object): ReturnType<FetchFunction> {
  const bytes = utf8Encode(body ? JSON.stringify(body) : '');
  return Promise.resolve({
    status,
    headers: { forEach: () => {} },
    arrayBuffer: () => Promise.resolve(new Uint8Array(bytes).buffer),
  });
}

const tokens = {
  access_token: ACCESS_TOKEN,
  refresh_token: REFRESH_TOKEN,
  expires_in: 3600,
};

export const demoFetch: FetchFunction = (url, init) => {
  const body = init.body ? utf8Decode(new Uint8Array(init.body)) : '';
  if (url.endsWith('/auth/login')) {
    const { email, password } = JSON.parse(body);
    return email === EMAIL && password === PASSWORD ? respond(200, tokens) : respond(401);
  }
  if (url.endsWith('/auth/refresh')) {
    return body.includes(`refresh_token=${REFRESH_TOKEN}`) ? respond(200, tokens) : respond(400);
  }
  return url.endsWith('/auth/logout') ? respond(204) : respond(404);
};
