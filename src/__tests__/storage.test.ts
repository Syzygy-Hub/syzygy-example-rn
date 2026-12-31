import { createAsyncStorage } from '@react-native-async-storage/async-storage';
import { createStorageKey } from 'syzygy-foundation-rn';

import { asyncStorageProvider as storage } from '../storage/asyncStorageProvider';

const values = createAsyncStorage('settings');

it('keeps values under their own names', async () => {
  const key = createStorageKey<boolean>('demo_mode', true);
  expect(await storage.get(key)).toBe(true);
  await storage.set(false, key);
  expect(await values.getItem('demo_mode')).toBe('false');
  expect(await storage.get(key)).toBe(false);
  await storage.remove(key);
  expect(await storage.get(key)).toBe(true);
});

it('rejects a value it cannot read, and clears', async () => {
  const key = createStorageKey<boolean>('broken');
  await values.setItem('broken', '{');
  await expect(storage.get(key)).rejects.toMatchObject({ code: { rawValue: 'decoding_failed' } });
  await storage.clear();
  expect(await storage.get(key)).toBeUndefined();
});
