import * as Services from 'syzygy-services-rn';
import * as Testing from 'syzygy-services-rn/testing';

import { createServicesEntries } from '../showcase/services/entries';

const entries = createServicesEntries();

const run = async (title: string, label: string): Promise<string> => {
  const action = entries.find((e) => e.title === title)?.actions.find((a) => a.label === label);
  if (!action) throw new Error(`No action ${title} / ${label}`);
  return action.run();
};

const realFetch = globalThis.fetch;
const realFetchCalls = jest.fn();

beforeAll(() => {
  globalThis.fetch = realFetchCalls;
  jest.spyOn(console, 'log').mockImplementation(() => undefined);
  jest.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterAll(() => {
  globalThis.fetch = realFetch;
  jest.restoreAllMocks();
});

it('covers every value Services exports', () => {
  const covered = new Set(entries.flatMap((e) => [...e.covers]));
  const exported = [...Object.keys(Services), ...Object.keys(Testing)];
  expect(exported.filter((name) => !covered.has(name))).toEqual([]);
});

it('runs every control without a real request', async () => {
  for (const action of createServicesEntries().flatMap((e) => [...e.actions])) {
    expect(await action.run()).toBeTruthy();
  }
  expect(realFetchCalls).not.toHaveBeenCalled();
});

it('shows the results', async () => {
  expect(await run('Networking', 'Ask for a missing page')).toBe('not_found: HTTP 404');
  expect(await run('Authentication', 'Call with an expired token')).toBe('200 after 1 refresh(es)');
  expect(await run('Redaction', 'Redact a URL')).toBe(
    'https://<redacted>@api.invalid/search?q=shoes&key=<redacted>&otp=<redacted>',
  );
  expect(await run('Crash reporting', 'Record an error')).toBe(
    'token: <redacted> · breadcrumb at 2030-01-01',
  );
  expect(await run('Online/offline', 'Poll a fake server')).toBe('polled: connected');
});

it('follows the Pretend offline switch', () => {
  const entry = createServicesEntries().find((e) => e.title === 'Online/offline');
  const shown: string[] = [];
  const stop = entry?.watch?.((text) => shown.push(text));
  entry?.toggle?.onChange(true);
  entry?.toggle?.onChange(false);
  stop?.();
  entry?.toggle?.onChange(true);
  expect(shown).toEqual(['State: connected', 'State: disconnected', 'State: connected']);
});
