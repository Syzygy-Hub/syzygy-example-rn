import { ClaudeProvider, CustomLLMProvider, OpenAICompatibleProvider } from 'syzygy-ai-rn';
import type { HttpTransport, LLMProvider } from 'syzygy-ai-rn';
import { StateStore } from 'syzygy-core-rn';

import { DEFAULT_AI_SETTINGS, PROVIDER_TITLES, PROVIDERS } from './aiSettings';
import type { AISettings, AISettingsStore, AssistantProvider, ProviderValues } from './aiSettings';
import { customService } from './customService';

export interface ConfigurationState {
  readonly settings: AISettings;
  /** Which providers have a key. The keys are read only when a request is sent. */
  readonly savedKeys: readonly AssistantProvider[];
}

/** The provider in use, once Demo mode and missing keys are taken into account. */
export interface AssistantChoice extends ProviderValues {
  readonly provider: AssistantProvider;
}

export function chooseProvider(
  isDemoMode: boolean,
  { settings, savedKeys }: ConfigurationState,
): AssistantChoice {
  const usesDemo = isDemoMode || !savedKeys.includes(settings.provider);
  const provider = usesDemo ? 'demo' : settings.provider;
  return { provider, ...settings.values[provider] };
}

export function choiceLabel({ provider, model }: AssistantChoice): string {
  return provider === 'demo'
    ? 'Using: Demo assistant'
    : `Using: ${PROVIDER_TITLES[provider]}, ${model}`;
}

export interface AssistantConfigurationOptions {
  isDemoMode: boolean;
  store: AISettingsStore;
  demoProvider: LLMProvider;
  /** Default: the AI library's own. */
  transport?: HttpTransport;
}

/** The saved AI settings, and the provider they lead to. */
export class AssistantConfiguration {
  readonly state = new StateStore<ConfigurationState, Partial<ConfigurationState>>(
    { settings: DEFAULT_AI_SETTINGS, savedKeys: [] },
    (state, change) => ({ ...state, ...change }),
  );
  /** Called when messages would go somewhere else than before. */
  onProviderChange: () => void = () => {};

  constructor(private readonly options: AssistantConfigurationOptions) {}

  get isDemoMode(): boolean {
    return this.options.isDemoMode;
  }

  get choice(): AssistantChoice {
    return chooseProvider(this.isDemoMode, this.state.state);
  }

  /** Reads what was saved. Never rejects: a key that cannot be read counts as missing. */
  async load(): Promise<void> {
    const { store } = this.options;
    const settings = await store.settings();
    const keys = await Promise.all(PROVIDERS.map((p) => store.key(p).catch(() => undefined)));
    this.state.dispatch({ settings, savedKeys: PROVIDERS.filter((_, i) => keys[i]) });
  }

  async saveSettings(settings: AISettings): Promise<void> {
    await this.options.store.saveSettings(settings);
    this.change({ settings });
  }

  async saveKey(provider: AssistantProvider, key: string): Promise<void> {
    await this.options.store.saveKey(provider, key);
    const others = this.state.state.savedKeys.filter((p) => p !== provider);
    this.change({ savedKeys: [...others, provider] });
  }

  async removeKey(provider: AssistantProvider): Promise<void> {
    await this.options.store.removeKey(provider);
    this.change({ savedKeys: this.state.state.savedKeys.filter((p) => p !== provider) });
  }

  makeProvider(): LLMProvider {
    const { store, demoProvider, transport } = this.options;
    const { provider, address } = this.choice;
    const readKey = (): Promise<string | undefined> => store.key(provider);
    switch (provider) {
      case 'demo':
        return demoProvider;
      case 'openAI':
        return new OpenAICompatibleProvider({ baseUrl: address, apiKey: readKey, transport });
      case 'claude':
        return new ClaudeProvider({ apiKey: readKey, transport });
      case 'custom':
        return new CustomLLMProvider(customService(address, readKey), { transport });
    }
  }

  private change(next: Partial<ConfigurationState>): void {
    const old = this.choice;
    this.state.dispatch(next);
    const { provider, address } = this.choice;
    if (provider !== old.provider || address !== old.address) {
      this.onProviderChange();
    }
  }
}
