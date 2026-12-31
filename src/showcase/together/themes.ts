import { copyWith, darkTheme, defaultTheme } from 'syzygy-ui-rn';
import type { SyzygyTheme } from 'syzygy-ui-rn';

/** The themes of the Theme card. They change its preview panel only. */
export const THEME_CHOICES = ['system', 'light', 'dark', 'custom'] as const;
export type ThemeChoice = (typeof THEME_CHOICES)[number];

const customLightTheme = copyWith(defaultTheme, {
  colors: {
    primary: '#00695C',
    primaryMuted: '#D5EEEA',
    background: '#F1F8F6',
    link: '#00695C',
  },
  radius: { md: 20 },
});

const customDarkTheme = copyWith(darkTheme, {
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

/** `system` keeps the app's own theme; `custom` has a light and a dark version. */
export function previewTheme(choice: ThemeChoice, app: SyzygyTheme, isDark: boolean): SyzygyTheme {
  switch (choice) {
    case 'system':
      return app;
    case 'light':
      return defaultTheme;
    case 'dark':
      return darkTheme;
    case 'custom':
      return isDark ? customDarkTheme : customLightTheme;
  }
}
