import { StateStore } from 'syzygy-core-rn';
import { LoadState } from 'syzygy-foundation-rn';
import type { NetworkClientProtocol, SyzygyError } from 'syzygy-foundation-rn';

import { getJson } from '../../network/api';

export interface Profile {
  readonly name: string;
  readonly email: string;
}

function parseProfile({ name, email }: Record<string, unknown>): Profile {
  if (typeof name !== 'string' || typeof email !== 'string') {
    throw new TypeError('name and email are needed');
  }
  return { name, email };
}

/** The signed-in user, from `GET /me`. */
export class ProfileStore {
  readonly state = new StateStore<LoadState<Profile>, LoadState<Profile>>(
    LoadState.loading(),
    (_, next) => next,
  );
  /** Counts loads, so an answer that comes after `clear()` or a newer load is dropped. */
  private run = 0;

  constructor(private readonly client: NetworkClientProtocol, private readonly baseUrl: string) {}

  /** Never rejects: a failure is part of the state. */
  async load(): Promise<void> {
    const run = ++this.run;
    this.state.dispatch(this.state.state.startLoading());
    let next: LoadState<Profile>;
    try {
      next = LoadState.loaded(await getJson(this.client, `${this.baseUrl}/me`, parseProfile));
    } catch (error) {
      next = this.state.state.fail(error as SyzygyError);
    }
    if (run === this.run) {
      this.state.dispatch(next);
    }
  }

  clear(): void {
    this.run += 1;
    this.state.dispatch(LoadState.loading());
  }
}
