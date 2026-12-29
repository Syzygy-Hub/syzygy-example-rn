import { FakeLLMProvider } from 'syzygy-ai-rn';

import { resolveBaseUrl } from '../config/server';
import { AppContainer, bootstrap, DI_KEYS, registerDependencies } from '../di/AppModule';
import { fakeServer, realMode } from '../testing/support';

afterEach(() => AppContainer.resetRegistrations());

describe.each([true, false])('with isDebug %s', (isDebug) => {
  it.each(Object.values(DI_KEYS))('resolves %s', (key) => {
    registerDependencies({ isDebug });
    expect(AppContainer.resolve(key)).toBeDefined();
  });
});

it('uses the fake AI provider', () => {
  registerDependencies();
  expect(AppContainer.resolve(DI_KEYS.llmProvider)).toBeInstanceOf(FakeLLMProvider);
});

it('starts without configuration and sends nothing', async () => {
  const { fetch, calls } = fakeServer(() => [200]);
  const apiBaseUrls = { development: '', production: '' };
  await bootstrap(await realMode({ isDebug: false, apiBaseUrls, fetch }));
  expect(AppContainer.resolve(DI_KEYS.apiBaseUrl)).toBe('');
  expect(calls).toHaveLength(0);
});

it.each([
  [' https://api.example.com/ ', false, 'https://api.example.com'],
  ['http://localhost:8080', true, 'http://localhost:8080'],
  ['http://api.example.com', false, ''],
  ['https://', false, ''],
  ['', true, ''],
])('resolves the base URL %p (debug %s)', (url, isDebug, expected) => {
  expect(resolveBaseUrl(url, isDebug)).toBe(expected);
});
