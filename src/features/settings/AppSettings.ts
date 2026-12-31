import { Appearance as SystemAppearance } from 'react-native';
import { StateStore } from 'syzygy-core-rn';
import { createStorageKey } from 'syzygy-foundation-rn';
import type { StorageProvider } from 'syzygy-foundation-rn';

export const APPEARANCES = ['system', 'light', 'dark'] as const;
export type AppearanceChoice = (typeof APPEARANCES)[number];

const DEMO_MODE_KEY = createStorageKey<unknown>('demo_mode');
const APPEARANCE_KEY = createStorageKey<unknown>('appearance');

/** The choices that are kept across restarts and sign-out. */
export class AppSettings {
  readonly appearance = new StateStore<AppearanceChoice, AppearanceChoice>(
    'system',
    (_, choice) => choice,
  );
  private demoMode = true;

  constructor(
    private readonly storage: StorageProvider,
    private readonly reportError: (error: Error) => void = () => {},
  ) {}

  /** On unless it was turned off. Change it with `switchDemoMode`. */
  get isDemoMode(): boolean {
    return this.demoMode;
  }

  /** Reads the saved values. Never rejects: an unreadable value means the default. */
  async load(): Promise<void> {
    this.demoMode = (await this.storage.get(DEMO_MODE_KEY).catch(() => true)) !== false;
    const saved = await this.storage.get(APPEARANCE_KEY).catch(() => undefined);
    this.applyAppearance(APPEARANCES.find((choice) => choice === saved) ?? 'system');
  }

  /** Takes effect the next time the dependencies are built. */
  async saveDemoMode(isOn: boolean): Promise<void> {
    await this.storage.set(isOn, DEMO_MODE_KEY);
  }

  /**
   * Changes the look at once, then saves it. Never rejects: the look has changed
   * even if it could not be saved for the next start.
   */
  async setAppearance(choice: AppearanceChoice): Promise<void> {
    this.applyAppearance(choice);
    await this.storage.set(choice, APPEARANCE_KEY).catch(this.reportError);
  }

  /** App-wide, so the theme, the status bar and the navigator all follow. */
  private applyAppearance(choice: AppearanceChoice): void {
    SystemAppearance.setColorScheme(choice === 'system' ? 'unspecified' : choice);
    this.appearance.dispatch(choice);
  }
}
