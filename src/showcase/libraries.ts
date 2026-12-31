import { createAIEntries } from './ai/entries';
import { createCoreEntries } from './core/entries';
import { createFoundationEntries } from './foundation/entries';
import { createServicesEntries } from './services/entries';
import type { ShowcaseEntry } from './ShowcaseEntry';
import { createTogetherEntries } from './together/entries';
import { createUIEntries } from './ui/entries';

/** A page of the showcase: one for each library, and one that mixes them. */
interface Library {
  readonly title: string;
  readonly summary: string;
  /** A fresh set of entries, each with its own state. */
  readonly createEntries: () => ShowcaseEntry[];
}

export const LIBRARIES = {
  together: {
    title: 'Together',
    summary: 'Features that use several libraries',
    createEntries: createTogetherEntries,
  },
  foundation: {
    title: 'Foundation',
    summary: 'Contracts and shared types',
    createEntries: createFoundationEntries,
  },
  core: { title: 'Core', summary: 'Logic without I/O', createEntries: createCoreEntries },
  services: {
    title: 'Services',
    summary: 'Network, storage, auth and more',
    createEntries: createServicesEntries,
  },
  ui: { title: 'UI', summary: 'Themed components', createEntries: createUIEntries },
  ai: { title: 'AI', summary: 'Providers, memory and agents', createEntries: createAIEntries },
} satisfies Record<string, Library>;

export type LibraryName = keyof typeof LIBRARIES;
export const LIBRARY_NAMES = Object.keys(LIBRARIES) as LibraryName[];
