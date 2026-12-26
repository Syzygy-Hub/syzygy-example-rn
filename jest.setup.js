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
