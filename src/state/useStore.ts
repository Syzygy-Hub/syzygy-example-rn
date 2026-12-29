import { useSyncExternalStore } from 'react';
import type { StateStore } from 'syzygy-core-rn';

/** The state of a Core `StateStore`; the component renders again when it changes. */
export function useStore<S, A>(store: StateStore<S, A>): S {
  return useSyncExternalStore(
    (listener) => store.subscribe(listener),
    () => store.state,
  );
}
