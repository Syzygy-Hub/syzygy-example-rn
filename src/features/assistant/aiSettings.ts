import { createStorageKey, stringStorageCodec } from 'syzygy-foundation-rn';
import type { StorageKey, StorageProvider } from 'syzygy-foundation-rn';

export const PROVIDERS = ['demo', 'openAI', 'claude', 'custom'] as const;
export type AssistantProvider = (typeof PROVIDERS)[number];

export const PROVIDER_TITLES: Record<AssistantProvider, string> = {
  demo: 'Demo',
  openAI: 'OpenAI-style',
  claude: 'Claude',
  custom: 'Custom',
};

/** What the address field is called, for the providers that have one. */
export const ADDRESS_LABELS: Partial<Record<AssistantProvider, string>> = {
  openAI: 'Base URL',
  custom: 'URL',
};

export interface ProviderValues {
  readonly address: string;
  readonly model: string;
}

/** The values of "AI Settings" that are not secret. Each provider keeps its own. */
export interface AISettings {
  readonly provider: AssistantProvider;
  readonly values: Readonly<Record<AssistantProvider, ProviderValues>>;
}

export const DEFAULT_AI_SETTINGS: AISettings = {
  provider: 'demo',
  values: {
    demo: { address: '', model: '' },
    openAI: { address: 'https://api.openai.com/v1', model: '' },
    claude: { address: '', model: 'claude-opus-5-6' },
    custom: { address: '', model: '' },
  },
};

const ADDRESS = /^(https?):\/\/(\[[0-9a-f:.]+\]|[^\s\\/?#@:[\]]+)(?::\d{1,5})?(?:[/?#][^\s\\]*)?$/i;
const THIS_DEVICE = ['localhost', '127.0.0.1', '[::1]'];

/** `https`, or `http` to this device only; no user name or password. */
export function isValidAddress(text: string): boolean {
  const [, scheme, host] = ADDRESS.exec(text) ?? [];
  return scheme?.toLowerCase() === 'https' || THIS_DEVICE.includes(host?.toLowerCase());
}

const SETTINGS_KEY = createStorageKey<Partial<AISettings>>('ai_settings');

const apiKeyEntry = (provider: AssistantProvider): StorageKey<string> =>
  createStorageKey(`api_key.${provider}`, undefined, stringStorageCodec);

/** Keeps the settings in ordinary storage and the keys in secure storage, one entry each. */
export class AISettingsStore {
  constructor(private readonly plain: StorageProvider, private readonly secure: StorageProvider) {}

  /** Never rejects: what cannot be read has its starting value. */
  async settings(): Promise<AISettings> {
    const saved = await this.plain.get(SETTINGS_KEY).catch(() => undefined);
    return {
      provider: PROVIDERS.find((p) => p === saved?.provider) ?? DEFAULT_AI_SETTINGS.provider,
      values: { ...DEFAULT_AI_SETTINGS.values, ...saved?.values },
    };
  }

  key(provider: AssistantProvider): Promise<string | undefined> {
    return this.secure.get(apiKeyEntry(provider));
  }

  async saveKey(provider: AssistantProvider, key: string): Promise<void> {
    await this.secure.set(key, apiKeyEntry(provider));
  }

  async saveSettings(settings: AISettings): Promise<void> {
    await this.plain.set(settings, SETTINGS_KEY);
  }

  removeKey(provider: AssistantProvider): Promise<void> {
    return this.secure.remove(apiKeyEntry(provider));
  }
}
