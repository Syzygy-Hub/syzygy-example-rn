/**
 * The in-app server for Demo mode. It answers every request the app makes and
 * has no way to pass one on. It is part of release builds.
 */
import { SystemTimeProvider, SyzygyID } from 'syzygy-foundation-rn';
import type { TimeProvider } from 'syzygy-foundation-rn';
import { FetchFunction, utf8Decode, utf8Encode } from 'syzygy-services-rn';

/** `.invalid` is a reserved domain that no real server can have. */
export const DEMO_BASE_URL = 'https://demo.invalid';
export const DEMO_ACCOUNT = { email: 'demo@syzygy.dev', password: 'demo1234' } as const;

const USER = { name: 'Demo User', email: DEMO_ACCOUNT.email };
const ITEM_COUNT = 45;
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

// A token names its session, and an access token also says when it ends. That way a
// stored session still works after the app restarts, with nothing kept here.
const ACCESS_TOKEN = /^Bearer demo-access\.([\w-]+)\.(\d+)$/;
const REFRESH_TOKEN = /^demo-refresh\.([\w-]+)$/;

type Answer = [status: number, json?: object];

export class DemoBackend {
  private readonly endedSessions = new Set<string>();

  /** `delayMs` is a short wait before each answer, so that loading states can be seen. */
  constructor(
    private readonly delayMs = 250,
    private readonly time: TimeProvider = new SystemTimeProvider(),
  ) {}

  /** Stands in for the global `fetch`. */
  readonly fetch: FetchFunction = async (url, init) => {
    await new Promise<void>((resolve) => setTimeout(resolve, this.delayMs));
    const [status, json] = url.startsWith(`${DEMO_BASE_URL}/`)
      ? this.answer(init.method, url.slice(DEMO_BASE_URL.length), init.headers, init.body)
      : [404];
    return {
      status,
      headers: { forEach: () => {} },
      arrayBuffer: async () => new Uint8Array(utf8Encode(json ? JSON.stringify(json) : '')).buffer,
    };
  };

  private answer(
    method: string,
    target: string,
    headers: Record<string, string>,
    data?: ArrayBuffer,
  ): Answer {
    const [path, query = ''] = target.split('?');
    const body = data ? utf8Decode(new Uint8Array(data)) : '';
    const session = this.signedInSession(headers.Authorization ?? '');
    switch (`${method} ${path}`) {
      case 'POST /auth/login':
        return isDemoAccount(body) ? this.tokens(SyzygyID.generate().rawValue) : [401];
      case 'POST /auth/refresh':
        return this.refresh(parameter(body, 'refresh_token'));
      case 'POST /auth/logout':
        if (session) {
          this.endedSessions.add(session);
        }
        return [204];
      case 'GET /me':
        return session ? [200, USER] : [401];
      case 'GET /items':
        return session ? [200, this.items(query)] : [401];
      default:
        return [404];
    }
  }

  private refresh(token: string): Answer {
    const session = REFRESH_TOKEN.exec(token)?.[1];
    return session && !this.endedSessions.has(session) ? this.tokens(session) : [401];
  }

  private tokens(session: string): Answer {
    return [
      200,
      {
        access_token: `demo-access.${session}.${this.now() + HOUR}`,
        refresh_token: `demo-refresh.${session}`,
        expires_in: HOUR / 1000,
      },
    ];
  }

  private signedInSession(authorization: string): string | undefined {
    const [, session, expiry] = ACCESS_TOKEN.exec(authorization) ?? [];
    const isValid = Number(expiry) > this.now() && !this.endedSessions.has(session);
    return isValid ? session : undefined;
  }

  private items(query: string): object {
    const page = Math.max(1, Number(parameter(query, 'page')) || 1);
    const pageSize = Math.max(1, Number(parameter(query, 'page_size')) || 20);
    const newest = this.now() - 5 * MINUTE;
    const items = Array.from({ length: ITEM_COUNT }, (_, i) => ({
      id: String(i + 1),
      title: `Activity ${i + 1}`,
      created_at: new Date(newest - i * HOUR).toISOString(),
    })).slice((page - 1) * pageSize, page * pageSize);
    return { items, page, page_size: pageSize, total: ITEM_COUNT };
  }

  private now(): number {
    return this.time.now().millisecondsSinceEpoch;
  }
}

function isDemoAccount(body: string): boolean {
  try {
    const { email, password } = JSON.parse(body);
    return email === DEMO_ACCOUNT.email && password === DEMO_ACCOUNT.password;
  } catch {
    return false;
  }
}

/** One parameter of a query or form body. */
function parameter(text: string, name: string): string {
  const pair = text.split('&').find((part) => part.startsWith(`${name}=`));
  return decodeURIComponent(pair?.slice(name.length + 1) ?? '');
}
