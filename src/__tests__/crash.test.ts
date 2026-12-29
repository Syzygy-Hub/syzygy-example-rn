import { installCrashHook, NoopCrashReporter } from '../crash/crashReporting';

it('passes uncaught errors to the reporter, then to the previous handler', () => {
  const previous = jest.fn();
  ErrorUtils.setGlobalHandler(previous);
  const reporter = new NoopCrashReporter();
  const record = jest.spyOn(reporter, 'recordError');
  const error = new Error('boom');

  installCrashHook(reporter);
  ErrorUtils.getGlobalHandler()(error, true);

  expect(record).toHaveBeenCalledWith(error, { fatal: 'true' });
  expect(previous).toHaveBeenCalledWith(error, true);
});
