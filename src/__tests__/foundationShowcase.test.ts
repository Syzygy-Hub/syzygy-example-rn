import * as Foundation from 'syzygy-foundation-rn';
import * as Testing from 'syzygy-foundation-rn/testing';

import { createFoundationEntries } from '../showcase/foundation/entries';

const entries = createFoundationEntries();

const run = (title: string, label: string): string | Promise<string> => {
  const action = entries.find((e) => e.title === title)?.actions.find((a) => a.label === label);
  if (!action) throw new Error(`No action ${title} / ${label}`);
  return action.run();
};

it('covers every value Foundation exports', () => {
  const covered = new Set(entries.flatMap((e) => [...e.covers]));
  const exported = [...Object.keys(Foundation), ...Object.keys(Testing)];
  expect(exported.filter((name) => !covered.has(name))).toEqual([]);
});

it('runs every control and shows a result', async () => {
  for (const action of createFoundationEntries().flatMap((e) => [...e.actions])) {
    expect(await action.run()).toBeTruthy();
  }
});

it('shows the 3.5.7 behaviour', () => {
  expect(run('appendPage', 'Load next page')).toBe('loaded · page 1: item 1, item 2');
  const two = 'loaded · page 2: item 1, item 2, item 3, item 4';
  expect(run('appendPage', 'Load next page')).toBe(two);
  expect(run('appendPage', 'Repeat last page')).toBe(two);
  run('LoadState', 'Succeed');
  expect(run('LoadState', 'Fail')).toContain('failed · value: news');
  expect(run('isRetryable', 'Check codes')).toContain('forbidden: do not retry');
  expect(run('DateFormatting', 'Format two hours ago')).toContain('relative: 2 hours ago');
});
