import { BaseLogger } from 'syzygy-foundation-rn';
import type { LogEntry } from 'syzygy-foundation-rn';
import { InMemoryAnalyticsProvider } from 'syzygy-services-rn/testing';

/** Keeps what was logged and tracked, to show it on screen. */
export function createRecorder() {
  const listeners = new Set<(text: string) => void>();
  const lines: string[] = [];
  const add = (line: string): void => {
    lines.push(line);
    listeners.forEach((show) => show(lines.slice(-4).join('\n')));
  };
  class Logger extends BaseLogger {
    log(entry: LogEntry): void {
      add(`log ${entry.message} ${JSON.stringify(entry.metadata)}`);
    }
  }
  class Analytics extends InMemoryAnalyticsProvider {
    track(event: Parameters<InMemoryAnalyticsProvider['track']>[0]): void {
      super.track(event);
      add(`track ${event.name} ${JSON.stringify(event.properties)}`);
    }
  }
  return {
    logger: new Logger(),
    analytics: new Analytics(),
    watch: (show: (text: string) => void) => {
      listeners.add(show);
      return () => {
        listeners.delete(show);
      };
    },
  };
}

export type Recorder = ReturnType<typeof createRecorder>;
