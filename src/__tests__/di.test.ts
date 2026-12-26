import { AppContainer, DI_KEYS, registerDependencies } from '../di/AppModule';

afterEach(() => AppContainer.resetRegistrations());

it.each(Object.values(DI_KEYS))('resolves %s', (key) => {
  registerDependencies();
  expect(AppContainer.resolve(key)).toBeDefined();
});
