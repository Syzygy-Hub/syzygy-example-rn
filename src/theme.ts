/**
 * The theme choice made on the Features screen. Light and dark are set app-wide
 * through `Appearance`, so the status bar and navigator follow; the custom
 * light and dark themes are handed to `SyzygyThemeProvider`.
 */
import { useSyncExternalStore } from 'react';
import { Appearance } from 'react-native';
import { StateStore } from 'syzygy-core-rn';
import { copyWith, darkTheme, defaultTheme } from 'syzygy-ui-rn';

export const THEME_CHOICES = ['system', 'light', 'dark', 'custom'] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];

export const customLightTheme = copyWith(defaultTheme, {
  colors: {
    primary: '#00695C',
    primaryMuted: '#D5EEEA',
    background: '#F1F8F6',
    link: '#00695C',
  },
  radius: { md: 20 },
});

export const customDarkTheme = copyWith(darkTheme, {
  colors: {
    primary: '#6FDCC8',
    onPrimary: '#00201B',
    primaryMuted: '#0C3B34',
    background: '#04110F',
    surface: '#0E221F',
    link: '#6FDCC8',
  },
  radius: { md: 20 },
});

export const themeStore = new StateStore<ThemeChoice, ThemeChoice>('system', (_, choice) => choice);

export function chooseTheme(choice: ThemeChoice): void {
  Appearance.setColorScheme(choice === 'light' || choice === 'dark' ? choice : 'unspecified');
  themeStore.dispatch(choice);
}

export function useThemeChoice(): ThemeChoice {
  return useSyncExternalStore(
    (listener) => themeStore.subscribe(listener),
    () => themeStore.state,
  );
}
