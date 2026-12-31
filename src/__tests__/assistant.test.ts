import { AIError } from 'syzygy-ai-rn';
import type { LLMProvider, LLMRequest, LLMResponse, ToolCall } from 'syzygy-ai-rn';
import { InMemoryStorageProvider } from 'syzygy-services-rn/testing';

import { DEMO_ACCOUNT } from '../demo/DemoBackend';
import { switchDemoMode } from '../demo/switchDemoMode';
import { AppContainer, bootstrap, DI_KEYS, getAuthService } from '../di/AppModule';
import { AISettingsStore } from '../features/assistant/aiSettings';
import { AssistantConfiguration } from '../features/assistant/AssistantConfiguration';
import { AssistantStore, MAX_TOOL_ROUNDS } from '../features/assistant/AssistantStore';
import { runTool } from '../features/assistant/setThemeTool';
import type { AppSettings } from '../features/settings/AppSettings';
import { memorySecureStore, wait } from '../testing/support';

const call = (theme: unknown, name = 'set_theme'): ToolCall => ({
  id: 'c1',
  name,
  arguments: { theme } as ToolCall['arguments'],
});

const answer = (content: string, toolCalls: ToolCall[] = []): LLMResponse => ({
  content,
  parts: content ? [{ type: 'text', text: content }] : [],
  toolCalls,
});

/** Answers each request with the next of `answers`; the last one repeats. */
function scripted(...answers: (LLMResponse | Error)[]) {
  const requests: LLMRequest[] = [];
  const provider: LLMProvider = {
    complete: () => Promise.reject(new Error('not used')),
    async *stream(request) {
      requests.push(request);
      const next = answers[Math.min(requests.length, answers.length) - 1];
      if (next instanceof Error) {
        throw next;
      }
      for (const text of next.content.match(/\S+\s*/g) ?? []) {
        await wait(1);
        yield { type: 'textDelta', text };
      }
      yield { type: 'done', response: next };
    },
  };
  return { provider, requests };
}

function chat(demoProvider: LLMProvider) {
  const themes: string[] = [];
  const storage = new InMemoryStorageProvider();
  const configuration = new AssistantConfiguration({
    isDemoMode: true,
    store: new AISettingsStore(storage, storage),
    demoProvider,
  });
  const store = new AssistantStore(configuration, (theme) => themes.push(theme));
  return {
    store,
    themes,
    state: () => store.state.state,
    texts: () => store.state.state.messages.map((message) => message.text),
  };
}

it('streams the reply and sends the conversation along', async () => {
  const { provider, requests } = scripted(answer('Hello there'), answer('Fine'));
  const { store, texts, state } = chat(provider);
  const seen = new Set<string>();
  store.state.subscribe(({ messages }) => seen.add(messages[1]?.text));
  await store.send('  hi  ');
  expect(seen).toContain('Hello ');
  await store.send('and you?');
  expect(texts()).toEqual(['hi', 'Hello there', 'and you?', 'Fine']);
  expect(requests[1].messages.map(({ role, text }) => [role, text])).toEqual([
    ['user', 'hi'],
    ['assistant', 'Hello there'],
    ['user', 'and you?'],
  ]);
  expect(requests[0].tools?.map((tool) => tool.name)).toEqual(['set_theme']);
  expect(state()).toMatchObject({ isReplying: false, error: undefined });
});

it('sends no empty message, and one at a time', async () => {
  const { provider, requests } = scripted(answer('Hello there'));
  const { store, texts } = chat(provider);
  await store.send('   ');
  expect(texts()).toEqual([]);
  const first = store.send('one');
  await store.send('two');
  await first;
  expect(requests).toHaveLength(1);
  store.clear();
  expect(texts()).toEqual([]);
});

describe('the theme tool', () => {
  it.each(['dark', 'light', 'system'])('sets %s', (theme) => {
    const set = jest.fn();
    expect(runTool(call(theme), set)).toEqual({
      toolCallId: 'c1',
      content: `The theme is now ${theme}.`,
    });
    expect(set).toHaveBeenCalledWith(theme);
  });

  it.each([
    [call('pink'), 'theme must be dark, light or system.'],
    [call('Dark'), 'theme must be dark, light or system.'],
    [call(1), 'theme must be dark, light or system.'],
    [call(undefined), 'theme must be dark, light or system.'],
    [call('dark', 'delete_files'), 'There is no such tool.'],
  ])('refuses %j', async (bad, content) => {
    const { provider, requests } = scripted(answer('', [bad]), answer('Sorry.'));
    const { store, themes, texts } = chat(provider);
    await store.send('go');
    expect(themes).toEqual([]);
    expect(requests[1].messages[2].toolCallResult).toEqual({
      toolCallId: 'c1',
      content,
      isError: true,
    });
    expect(texts()).toEqual(['go', 'Sorry.']);
  });

  it('runs at most 5 rounds for one message', async () => {
    const { provider, requests } = scripted(answer('', [call('dark')]));
    const { store, themes, state } = chat(provider);
    await store.send('go');
    expect(themes).toHaveLength(MAX_TOOL_ROUNDS);
    expect(requests).toHaveLength(MAX_TOOL_ROUNDS + 1);
    expect(state().error?.message).toBe('The assistant used too many tools for one message.');
    expect(state().error?.code.rawValue).toBe('decoding_failed'); // Not retryable.
  });
});

it('says when the reply is empty', async () => {
  const { store, state } = chat(scripted(answer('')).provider);
  await store.send('hi');
  expect(state().error?.message).toBe('The assistant sent an empty reply.');
});

it('stops, keeps what arrived and goes on from there', async () => {
  const { provider, requests } = scripted(answer('one two three four five six'), answer('Ok'));
  const { store, state, texts } = chat(provider);
  const running = store.send('count');
  while (state().messages.length < 2) {
    await wait(1);
  }
  store.stop();
  const partial = texts()[1];
  expect(state().isReplying).toBe(false);
  await store.send('go on');
  await running;
  expect(partial.length).toBeLessThan('one two three four five six'.length);
  expect(texts()).toEqual(['count', partial, 'go on', 'Ok']);
  expect(requests[1].messages.map((message) => message.text)).toEqual(['count', partial, 'go on']);
  expect(state().error).toBeUndefined();
});

it('sends the same message once more on retry, without repeating it', async () => {
  const { provider, requests } = scripted(new AIError('timeout', 'Too slow'), answer('Hello'));
  const { store, state, texts } = chat(provider);
  await store.send('hi');
  expect(state().error).toMatchObject({ message: 'Too slow', code: { rawValue: 'timeout' } });
  await store.retry();
  expect(state().error).toBeUndefined();
  expect(texts()).toEqual(['hi', 'Hello']);
  expect(requests[1].messages.map((message) => message.text)).toEqual(['hi']);
});

it('is cleared at sign-out and when Demo mode changes', async () => {
  const store = () => AppContainer.resolve<AssistantStore>(DI_KEYS.assistantStore);
  const signIn = () => getAuthService().login(DEMO_ACCOUNT.email, DEMO_ACCOUNT.password);
  await bootstrap({
    storage: new InMemoryStorageProvider(),
    secureStore: memorySecureStore(),
    demoDelayMs: 0,
  });
  await signIn();
  await store().send('dark mode');
  expect(store().state.state.messages.map((message) => message.text)).toEqual([
    'dark mode',
    'Switching to dark mode.',
    'Done.',
  ]);
  const settings = AppContainer.resolve<AppSettings>(DI_KEYS.appSettings);
  expect(settings.appearance.state).toBe('dark');

  await getAuthService().logout();
  expect(store().state.state.messages).toEqual([]);

  await signIn();
  const old = store();
  const running = old.send('hello');
  await switchDemoMode(false);
  await running;
  expect(old.state.state.messages).toEqual([]);
  expect(store().state.state.messages).toEqual([]);
  AppContainer.resetRegistrations();
});
