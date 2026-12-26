import {
  AuthState,
  createNetworkRequest,
  createSyzygyTimestamp,
  SyzygyErrorCode,
} from 'syzygy-foundation-rn';
import type { AuthToken, NetworkClientProtocol } from 'syzygy-foundation-rn';
import { JWTAuthProvider, NetworkError, utf8Decode, utf8Encode } from 'syzygy-services-rn';
import type { SecureStoreAdapter } from 'syzygy-services-rn';

import type { ServerConfig } from '../../../config/server';

export type AuthStatus = 'restoring' | 'signedOut' | 'signedIn';

export type AuthFailureReason = 'input' | 'credentials' | 'offline' | 'server' | 'notConfigured';

const MESSAGES: Record<AuthFailureReason, string> = {
  input: 'Enter your email and password.',
  credentials: 'Wrong email or password.',
  offline: 'You appear to be offline. Check your connection and try again.',
  server: 'The server could not complete the request. Please try again.',
  notConfigured: 'API base URL not configured.',
};

export class AuthFailure extends Error {
  constructor(readonly reason: AuthFailureReason) {
    super(MESSAGES[reason]);
    this.name = 'AuthFailure';
  }
}

/** Which server the stored session belongs to. */
export const SESSION_SERVER_KEY = 'syzygy.auth.server';

export interface AuthServiceOptions {
  provider: JWTAuthProvider;
  /** A plain (unauthenticated) client, for login and logout. */
  network: NetworkClientProtocol;
  secureStore: SecureStoreAdapter;
  server: ServerConfig;
}

/** The single source of auth state: navigation follows `getStatus()`. */
export class AuthService {
  private ready = false;
  private restoring?: Promise<void>;
  private readonly listeners = new Set<() => void>();

  constructor(private readonly options: AuthServiceOptions) {
    options.provider.subscribe(() => this.emit());
  }

  get serverMode(): ServerConfig['mode'] {
    return this.options.server.mode;
  }

  readonly getStatus = (): AuthStatus => {
    if (!this.ready) {
      return 'restoring';
    }
    // `expired` and `refreshing` still count as signed in: offline keeps the session.
    return this.options.provider.state.kind === 'unauthenticated' ? 'signedOut' : 'signedIn';
  };

  readonly subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  /** Loads the stored session once. Never rejects. */
  restore(): Promise<void> {
    this.restoring ??= this.load().then(() => {
      this.ready = true;
      this.emit();
    });
    return this.restoring;
  }

  /** @throws {@link AuthFailure} */
  async login(email: string, password: string): Promise<void> {
    const { provider, secureStore, server } = this.options;
    if (server.mode === 'unconfigured') {
      throw new AuthFailure('notConfigured');
    }
    if (!email.trim() || !password) {
      throw new AuthFailure('input');
    }
    await this.restore();
    try {
      const token = await this.requestToken(email.trim(), password);
      await secureStore.write(SESSION_SERVER_KEY, server.baseUrl);
      provider.authenticate(token);
      await provider.flush();
    } catch (error) {
      throw toFailure(error);
    }
  }

  /** Signs out locally first, so it works offline; then tells the server (best effort). */
  async logout(): Promise<void> {
    const { provider, network, server } = this.options;
    const token = AuthState.token(provider.state);
    provider.signOut();
    await provider.flush();
    if (!token || server.mode === 'unconfigured') {
      return;
    }
    try {
      await network.execute(
        createNetworkRequest({
          url: `${server.baseUrl}/auth/logout`,
          method: 'POST',
          headers: { Authorization: `Bearer ${token.accessToken}` },
          timeoutSeconds: 10,
        }),
      );
    } catch {
      // The local session is already gone.
    }
  }

  private async load(): Promise<void> {
    const { provider, secureStore, server } = this.options;
    await provider.restore();
    const token = AuthState.token(provider.state);
    if (!token) {
      return;
    }
    // A session from another server (or from demo mode) must not carry over.
    const owner = await secureStore.read(SESSION_SERVER_KEY).catch(() => null);
    const expired = provider.state.kind === 'expired';
    if (
      server.mode === 'unconfigured' ||
      owner !== server.baseUrl ||
      (expired && !token.refreshToken)
    ) {
      provider.signOut();
      await provider.flush();
    } else if (expired) {
      // Not awaited: a rejected refresh token signs out, offline keeps the session.
      provider.refresh().catch(() => {});
    }
  }

  private async requestToken(email: string, password: string): Promise<AuthToken> {
    const { network, server } = this.options;
    const response = await network.execute(
      createNetworkRequest({
        url: `${server.baseUrl}/auth/login`,
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
        body: utf8Encode(JSON.stringify({ email, password })),
      }),
    );
    const json = JSON.parse(utf8Decode(response.data));
    const { access_token: access, refresh_token: refresh, expires_in: expiresIn } = json ?? {};
    if (typeof access !== 'string' || !access || typeof refresh !== 'string' || !refresh) {
      throw new AuthFailure('server');
    }
    const seconds = Number(expiresIn);
    return {
      accessToken: access,
      refreshToken: refresh,
      expiresAt:
        Number.isFinite(seconds) && seconds > 0
          ? createSyzygyTimestamp(Date.now() + seconds * 1000)
          : undefined,
    };
  }

  private emit(): void {
    this.listeners.forEach((listener) => listener());
  }
}

function toFailure(error: unknown): AuthFailure {
  if (error instanceof AuthFailure) {
    return error;
  }
  if (error instanceof NetworkError) {
    if ([400, 401, 403].includes(error.statusCode ?? 0)) {
      return new AuthFailure('credentials');
    }
    if (
      error.code.equals(SyzygyErrorCode.networkUnavailable) ||
      error.code.equals(SyzygyErrorCode.timeout)
    ) {
      return new AuthFailure('offline');
    }
  }
  return new AuthFailure('server');
}
