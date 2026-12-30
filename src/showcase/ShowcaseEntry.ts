import type React from 'react';

export interface ShowcaseAction {
  readonly label: string;
  /** Does the work and says what came of it. */
  readonly run: () => string | Promise<string>;
}

/** One feature of a library, on a page of its own. */
export interface ShowcaseEntry {
  readonly title: string;
  readonly description: string;
  /** The exports it shows, by name. */
  readonly covers: readonly string[];
  readonly actions?: readonly ShowcaseAction[];
  /** Live components, shown above the actions. */
  readonly render?: (about: React.ReactNode) => React.ReactNode;
  /** Shows a changing value while the page is open; returns how to stop. */
  readonly watch?: (show: (text: string) => void) => () => void;
  /** Set when `render` scrolls by itself: it gets the whole page and shows `about` itself. */
  readonly fillsPage?: boolean;
}
