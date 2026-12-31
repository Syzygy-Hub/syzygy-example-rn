import * as Keychain from 'react-native-keychain';
import type { SecureStoreAdapter } from 'syzygy-services-rn';

/** Keychain (iOS) and Keystore-encrypted storage (Android) for tokens. */
export const keychainSecureStore: SecureStoreAdapter = {
  async read(key) {
    const item = await Keychain.getGenericPassword({ service: key });
    return item ? item.password : null;
  },
  async write(key, value) {
    await Keychain.setGenericPassword(key, value, {
      service: key,
      accessible: Keychain.ACCESSIBLE.AFTER_FIRST_UNLOCK_THIS_DEVICE_ONLY,
      storage: Keychain.STORAGE_TYPE.AES_GCM_NO_AUTH,
    });
  },
  async delete(key) {
    await Keychain.resetGenericPassword({ service: key });
  },
};
