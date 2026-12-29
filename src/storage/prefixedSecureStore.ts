import type { SecureStoreAdapter } from 'syzygy-services-rn';

/** `store` with every name prefixed, so two sets of tokens never mix. */
export function prefixedSecureStore(store: SecureStoreAdapter, prefix: string): SecureStoreAdapter {
  return {
    read: (key) => store.read(prefix + key),
    write: (key, value) => store.write(prefix + key, value),
    delete: (key) => store.delete(prefix + key),
  };
}
