import type { CrashReporter } from 'syzygy-services-rn';

/**
 * Default crash hook: reports nothing. Implement `CrashReporter` with the vendor
 * of your choice and register it in `src/di/AppModule.ts`.
 */
export class NoopCrashReporter implements CrashReporter {
  reportCrash(): void {}
  recordError(): void {}
  setUserContext(): void {}
  setMetadata(): void {}
  leaveBreadcrumb(): void {}
  clearBreadcrumbs(): void {}
}

/** Forwards uncaught JavaScript errors to `reporter`, then to the previous handler. */
export function installCrashHook(reporter: CrashReporter): void {
  const previous = ErrorUtils.getGlobalHandler();
  ErrorUtils.setGlobalHandler((error: Error, isFatal?: boolean) => {
    reporter.recordError(error, { fatal: String(isFatal === true) });
    previous(error, isFatal);
  });
}
