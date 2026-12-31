import type { StackScreenProps } from '@react-navigation/stack';
import React from 'react';
import { Text } from 'react-native';
import ReactTestRenderer, { act } from 'react-test-renderer';
import { InMemoryStorageProvider } from 'syzygy-services-rn/testing';
import { SyzygyThemeProvider } from 'syzygy-ui-rn';

import { switchDemoMode } from '../demo/switchDemoMode';
import { AppContainer, AppOverrides, bootstrap, DI_KEYS } from '../di/AppModule';
import { DEFAULT_AI_SETTINGS, isValidAddress, PROVIDERS } from '../features/assistant/aiSettings';
import type { AssistantProvider } from '../features/assistant/aiSettings';
import { choiceLabel, chooseProvider } from '../features/assistant/AssistantConfiguration';
import type { AssistantConfiguration } from '../features/assistant/AssistantConfiguration';
import type { AssistantStore } from '../features/assistant/AssistantStore';
import { AISettingsScreen } from '../features/settings/AISettingsScreen';
import type { RootStackParamList } from '../navigation/AppNavigator';
import { fakeAITransport, fakeServer, memorySecureStore, realMode } from '../testing/support';

const KEY = 'made-up-key-for-tests-1234';
const DOTS = '••••••••';

let screen: ReactTestRenderer.ReactTestRenderer | undefined;
const configuration = () =>
  AppContainer.resolve<AssistantConfiguration>(DI_KEYS.assistantConfiguration);
const assistant = () => AppContainer.resolve<AssistantStore>(DI_KEYS.assistantStore);

/** An app with everything it keeps, and an AI server that answers with `body`. */
async function start(isDemoMode: boolean, status = 200, body = '') {
  const secureStore = memorySecureStore();
  const storage = new InMemoryStorageProvider();
  const { transport, requests } = fakeAITransport(status, body);
  const { fetch, calls } = fakeServer(() => [200]);
  const parts: AppOverrides = {
    isDebug: true,
    storage,
    secureStore,
    fetch,
    aiTransport: transport,
    demoDelayMs: 0,
  };
  await bootstrap(isDemoMode ? parts : await realMode(parts));
  return { parts, secureStore, storage, requests, calls };
}

async function open(): Promise<void> {
  const props = { navigation: { goBack: () => {} } } as unknown as StackScreenProps<
    RootStackParamList,
    'AISettings'
  >;
  await act(async () => {
    screen = ReactTestRenderer.create(
      <SyzygyThemeProvider>
        <AISettingsScreen {...props} />
      </SyzygyThemeProvider>,
    );
  });
}

const find = (prop: string, value: string, handler: string) => {
  const [node] = screen!.root.findAll(
    (n) => n.props[prop] === value && typeof n.props[handler] === 'function',
  );
  if (!node) {
    throw new Error(`Nothing with ${prop} "${value}"`);
  }
  return node;
};
const shown = (): string[] =>
  screen!.root.findAllByType(Text).map((node) => [node.props.children].flat().join(''));
const type = (label: string, text: string) =>
  act(() => find('label', label, 'onChangeText').props.onChangeText(text));
const value = (label: string): string => find('label', label, 'onChangeText').props.value;
const press = (title: string) =>
  act(async () => {
    await find('title', title, 'onPress').props.onPress();
  });
const choose = (provider: AssistantProvider) =>
  act(() => find('label', 'Provider', 'onSelectionChange').props.onSelectionChange(provider));

/** Fills in the form for a real provider and saves it. */
async function saveProvider(provider: AssistantProvider): Promise<void> {
  await open();
  choose(provider);
  if (provider !== 'claude') {
    type(provider === 'openAI' ? 'Base URL' : 'URL', 'https://h.test/v1');
  }
  type('Model', 'm1');
  type('API key', KEY);
  await press('Save');
}

afterEach(() => {
  act(() => screen?.unmount());
  screen = undefined;
  AppContainer.resetRegistrations();
  jest.restoreAllMocks();
});

describe.each(PROVIDERS)('with %s chosen', (provider) => {
  it.each([
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ])('picks the provider in use (Demo mode %s, key %s)', (isDemoMode, hasKey) => {
    const settings = { ...DEFAULT_AI_SETTINGS, provider };
    const choice = chooseProvider(isDemoMode, { settings, savedKeys: hasKey ? [provider] : [] });
    expect(choice.provider).toBe(isDemoMode || !hasKey ? 'demo' : provider);
  });
});

it('names the provider in use', () => {
  expect(choiceLabel({ provider: 'demo', address: '', model: '' })).toBe('Using: Demo assistant');
  expect(choiceLabel({ provider: 'claude', address: '', model: 'm1' })).toBe('Using: Claude, m1');
});

it.each([
  ['https://api.example.com/v1', true],
  ['HTTPS://h.test:8443', true],
  ['http://localhost:8080/v1', true],
  ['http://127.0.0.1', true],
  ['http://[::1]:1234', true],
  ['http://api.example.com', false],
  ['http://localhost.example.com', false],
  ['http://127.0.0.1.example.com', false],
  ['https://', false],
  ['https://user:pw@h.test', false],
  ['http://localhost@example.com', false],
  ['https://h.test/a b', false],
  ['https:\\\\h.test', false],
  ['ftp://h.test', false],
  ['h.test', false],
  ['', false],
])('checks the address %p: %s', (address, expected) => {
  expect(isValidAddress(address)).toBe(expected);
});

it('starts with the values from the specification', async () => {
  await start(false);
  await open();
  expect(shown()).toEqual(
    expect.arrayContaining([
      'Using: Demo assistant',
      'A key stored on a device can be extracted. A production app should call its own server.',
    ]),
  );
  choose('openAI');
  expect([value('Base URL'), value('Model'), value('API key')]).toEqual([
    'https://api.openai.com/v1',
    '',
    '',
  ]);
  choose('claude');
  expect(value('Model')).toBe('claude-opus-5-6');
  expect(() => value('Base URL')).toThrow();
  choose('custom');
  expect([value('URL'), value('Model')]).toEqual(['', '']);
});

it('needs a model and a valid address', async () => {
  const { storage } = await start(false);
  const set = jest.spyOn(storage, 'set');
  await open();
  choose('custom');
  type('URL', 'http://h.test');
  type('API key', KEY);
  await press('Save');
  expect(shown()).toEqual(
    expect.arrayContaining(['Enter a model.', 'Enter a valid https address.']),
  );
  expect(set).not.toHaveBeenCalled();
  expect(configuration().state.state.savedKeys).toEqual([]);
});

it('keeps the key in secure storage only, and never shows it', async () => {
  const { secureStore, storage } = await start(false);
  const set = jest.spyOn(storage, 'set');
  await saveProvider('claude');

  expect(shown()).toEqual(expect.arrayContaining(['Saved', DOTS, 'Key saved']));
  expect(shown()).toContain('Using: Claude, m1');
  expect(value('API key')).toBe('');
  expect(JSON.stringify(screen!.toJSON())).not.toContain(KEY.slice(0, 8));
  expect(secureStore.values.get('ai.api_key.claude')).toBe(KEY);
  expect(set).toHaveBeenCalledTimes(1);
  expect(JSON.stringify(set.mock.calls)).not.toContain(KEY);
});

it('hides what is typed and turns suggestions off', async () => {
  await start(false);
  await open();
  choose('claude');
  const [field] = screen!.root.findAll((n) => n.props.secureTextEntry === true);
  expect(field.props).toMatchObject({
    autoCorrect: false,
    spellCheck: false,
    autoComplete: 'off',
    autoCapitalize: 'none',
  });
  expect(find('accessibilityLabel', 'Show key', 'onPress')).toBeDefined();
});

it('keeps values for each provider, and drops a typed key with the provider', async () => {
  await start(false);
  await saveProvider('openAI');
  choose('custom');
  expect(shown()).not.toContain('Key saved');
  type('Model', 'draft');
  type('API key', KEY);
  choose('openAI');
  expect([value('Model'), value('API key')]).toEqual(['m1', '']);
  expect(shown()).toContain('Key saved');
  await press('Save');
  const { settings, savedKeys } = configuration().state.state;
  expect(settings.values.custom.model).toBe(''); // Only the provider on screen is saved.
  expect(savedKeys).toEqual(['openAI']);
});

it('survives a restart, sign-out and a change of Demo mode', async () => {
  const { parts } = await start(false);
  await saveProvider('claude');
  act(() => screen?.unmount());
  await switchDemoMode(true);
  expect(configuration().choice.provider).toBe('demo');
  await switchDemoMode(false);
  AppContainer.resetRegistrations();
  await bootstrap(parts);
  expect(configuration().choice).toEqual({ provider: 'claude', address: '', model: 'm1' });
});

it('goes back to the demo assistant when the key is removed', async () => {
  const { secureStore } = await start(false);
  await saveProvider('claude');
  await press('Remove key');
  expect(secureStore.values.has('ai.api_key.claude')).toBe(false);
  expect(shown()).toContain('Using: Demo assistant');
  expect(shown()).not.toContain('Key saved');
});

it('says when the key cannot be saved or removed, and saves nothing else', async () => {
  const { secureStore, storage } = await start(false);
  const set = jest.spyOn(storage, 'set');
  const write = jest.spyOn(secureStore, 'write').mockRejectedValue(new Error('locked'));
  await saveProvider('claude');
  expect(shown()).toContain('The key could not be saved, so nothing was saved.');
  expect(set).not.toHaveBeenCalled();
  expect(configuration().choice.provider).toBe('demo');

  write.mockRestore();
  await press('Save');
  jest.spyOn(secureStore, 'delete').mockRejectedValue(new Error('locked'));
  await press('Remove key');
  expect(shown()).toEqual(expect.arrayContaining(['The key could not be removed.', 'Key saved']));
});

it('keeps the key when only the settings cannot be saved', async () => {
  const { secureStore, storage } = await start(false);
  const set = jest.spyOn(storage, 'set').mockRejectedValue(new Error('disk full'));
  await saveProvider('claude');
  expect(shown()).toEqual(
    expect.arrayContaining(['The settings could not be saved. Please try again.', 'Key saved']),
  );
  expect(shown()).not.toContain('Saved');
  expect(value('API key')).toBe('');
  expect(secureStore.values.get('ai.api_key.claude')).toBe(KEY);
  expect(configuration().state.state.settings).toEqual(DEFAULT_AI_SETTINGS);

  set.mockRestore();
  await press('Save');
  expect(shown()).toEqual(expect.arrayContaining(['Saved', 'Using: Claude, m1']));
});

it('clears the chat when the provider or address changes, not for a new model', async () => {
  await start(false, 200, 'data: {"text":"Hi"}\n\ndata: [DONE]\n\n');
  await saveProvider('custom');
  await assistant().send('hi');
  const count = () => assistant().state.state.messages.length;
  expect(count()).toBe(2);
  type('Model', 'm2');
  await press('Save');
  expect(count()).toBe(2);
  type('URL', 'https://other.test');
  await press('Save');
  expect(count()).toBe(0);
  await assistant().send('hi');
  await press('Remove key');
  expect(count()).toBe(0);
});

it('never uses a real provider in Demo mode, also with a key saved', async () => {
  const { requests, calls } = await start(true);
  await saveProvider('claude');
  expect(shown()).toEqual(
    expect.arrayContaining([
      'Saved',
      'Using: Demo assistant',
      'Demo mode is on, so the demo assistant is used.',
    ]),
  );
  await assistant().send('hi');
  expect(assistant().state.state.messages[1].text).toBe(
    'This is a demo reply. No AI service is connected.',
  );
  expect(requests).toHaveLength(0);
  expect(calls).toHaveLength(0);
});

it.each([
  ['openAI', 'https://h.test/v1/chat/completions', 'authorization', `Bearer ${KEY}`],
  ['claude', 'https://api.anthropic.com/v1/messages', 'x-api-key', KEY],
  ['custom', 'https://h.test/v1', 'authorization', `Bearer ${KEY}`],
] as const)('sends the key of %s, and never shows it', async (provider, url, header, sent) => {
  const logged: unknown[] = [];
  for (const method of ['log', 'warn', 'error'] as const) {
    jest.spyOn(console, method).mockImplementation((...args) => void logged.push(...args));
  }
  const { requests } = await start(false, 401, `{"error":{"message":"Bad key ${KEY}"}}`);
  await saveProvider(provider);
  await assistant().send('hi');

  expect(requests[0].url).toBe(url);
  expect(requests[0].headers[header]).toBe(sent);
  expect(requests[0].body).not.toContain(KEY);
  const { error } = assistant().state.state;
  expect(error?.code.rawValue).toBe('unauthenticated');
  expect(`${error?.message} ${error?.stack} ${JSON.stringify(error)}`).not.toContain(KEY);
  expect(logged.map((line) => `${line} ${JSON.stringify(line)}`).join()).not.toContain(KEY);
});

describe('the custom template', () => {
  it('speaks its format', async () => {
    const body = 'data: {"text":"Hello "}\n\ndata: {"text":"there."}\n\ndata: [DONE]\n\n';
    const { requests } = await start(false, 200, body);
    await saveProvider('custom');
    await assistant().send('hi');
    expect(assistant().state.state).toMatchObject({
      error: undefined,
      messages: [{ text: 'hi' }, { text: 'Hello there.' }],
    });
    expect(JSON.parse(requests[0].body)).toEqual({
      model: 'm1',
      messages: [{ role: 'user', content: 'hi' }],
      stream: true,
    });
  });

  it('reads a whole reply', async () => {
    await start(false, 200, '{"text":"Hi"}');
    await saveProvider('custom');
    const { content } = await configuration()
      .makeProvider()
      .complete({ model: 'm1', messages: [] });
    expect(content).toBe('Hi');
  });

  it('reports a reply without text', async () => {
    await start(false, 200, 'data: {"message":"Hi"}\n\n');
    await saveProvider('custom');
    await assistant().send('hi');
    expect(assistant().state.state.error?.message).toBe('The reply has no text');
  });
});
