import { createAsyncStorage } from '@react-native-async-storage/async-storage';
import { decodeStorageValue, encodeStorageValue } from 'syzygy-foundation-rn';
import type { StorageProvider } from 'syzygy-foundation-rn';

const values = createAsyncStorage('settings');

/** Ordinary app storage that survives a restart. Not encrypted: no tokens, no keys. */
export const asyncStorageProvider: StorageProvider = {
  async get(key) {
    const raw = await values.getItem(key.identifier);
    return raw === null ? key.defaultValue : decodeStorageValue(key, raw);
  },
  async set(value, key) {
    await values.setItem(key.identifier, encodeStorageValue(key, value));
  },
  async remove(key) {
    await values.removeItem(key.identifier);
  },
  async clear() {
    await values.clear();
  },
};
