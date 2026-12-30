/* eslint-env jest */
// In-memory stand-in for the native keychain.
jest.mock('react-native-keychain', () => {
  const values = new Map();
  return {
    ACCESSIBLE: {},
    STORAGE_TYPE: {},
    getGenericPassword: async ({ service }) =>
      values.has(service) ? { password: values.get(service) } : false,
    setGenericPassword: async (_username, password, { service }) => values.set(service, password),
    resetGenericPassword: async ({ service }) => values.delete(service),
  };
});

jest.mock(
  'react-native-safe-area-context',
  () =>
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    require('react-native-safe-area-context/jest/mock').default,
);

// In-memory stand-in for ordinary app storage. Storages with the same name share their values.
jest.mock('@react-native-async-storage/async-storage', () => {
  const storages = new Map();
  return {
    createAsyncStorage: (name) => {
      const values = storages.get(name) ?? new Map();
      storages.set(name, values);
      return {
        getItem: async (key) => values.get(key) ?? null,
        setItem: async (key, value) => void values.set(key, value),
        removeItem: async (key) => void values.delete(key),
        clear: async () => values.clear(),
      };
    },
  };
});

// Stands in for the native image server of the "Images" showcase page.
// eslint-disable-next-line @typescript-eslint/no-require-imports
require('react-native').NativeModules.ShowcaseImageServer = {
  start: async () => 50123,
  stop: () => {},
};

// The preset's window has very large text, which has layouts of its own.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const { Dimensions } = require('react-native');
Dimensions.set({ window: { ...Dimensions.get('window'), fontScale: 1 } });
