import * as Core from 'syzygy-core-rn';

import { createCoreEntries } from '../showcase/core/entries';

const entries = createCoreEntries();

const run = (title: string, label: string): string | Promise<string> => {
  const action = entries.find((e) => e.title === title)?.actions.find((a) => a.label === label);
  if (!action) throw new Error(`No action ${title} / ${label}`);
  return action.run();
};

beforeAll(() => jest.spyOn(console, 'log').mockImplementation(() => undefined));
afterAll(() => jest.restoreAllMocks());

it('covers every value Core exports', () => {
  const covered = new Set(entries.flatMap((e) => [...e.covers]));
  expect(Object.keys(Core).filter((name) => !covered.has(name))).toEqual([]);
});

it('runs every control and shows a result', async () => {
  for (const action of createCoreEntries().flatMap((e) => [...e.actions])) {
    expect(await action.run()).toBeTruthy();
  }
});

it('shows the 3.5.7 behaviour', () => {
  expect(run('Errors', 'Resolve a missing key')).toContain('not_registered');
  expect(run('Errors', 'Use after dispose')).toContain('disposed');
  expect(run('Errors', 'Show version')).toBe('Core 3.5.7');
  expect(run('Dependency injection', 'Make a cycle')).toContain('circular_dependency');
  expect(run('Logging', 'Log with a fixed clock')).toBe(
    '1970-01-01T00:00:00.000Z Info Server started',
  );
});
