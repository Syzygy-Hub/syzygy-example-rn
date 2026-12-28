/**
 * One entry per UI feature added in 3.5.7, with its states. `covers` names the
 * exports an entry shows. Everything runs against fakes inside the app.
 */
import React, { useState } from 'react';
import { Image, Modal, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  appendPage,
  BaseLogger,
  createPage,
  createSyzygyTimestamp,
  LoadState,
  SyzygyErrorCode,
  SyzygyErrorSeverity,
  ValidationResult,
} from 'syzygy-foundation-rn';
import type { LogEntry, Page, SyzygyError, ValidationRule } from 'syzygy-foundation-rn';
import { ReportedConnectivityProvider } from 'syzygy-services-rn';
import { InMemoryAnalyticsProvider } from 'syzygy-services-rn/testing';
import {
  ConnectivityBanner,
  DatePickerField,
  formatPhoneNumber,
  FormattedDateText,
  FormField,
  LazyImageView,
  LoadStateView,
  PagedList,
  PhoneInput,
  PrimaryButton,
  SecondaryButton,
  spacing,
  SyzygyDateFormatter,
  SyzygyErrorStateView,
  TextInput,
  useSyzygyTheme,
  validationMessages,
} from 'syzygy-ui-rn';

import type { ShowcaseEntry } from '../foundation/entries';

const styles = StyleSheet.create({
  stack: { gap: spacing.sm },
  screen: { flex: 1, padding: spacing.md, gap: spacing.sm },
  list: { flex: 1 },
  row: { paddingVertical: spacing.lg },
  image: { width: 96, height: 96 },
});

const rule = (check: (value: string) => boolean, message: string): ValidationRule<string> => ({
  validate: (value) =>
    check(value) ? ValidationResult.valid() : ValidationResult.invalid([message]),
});

export const EMAIL_RULES = [
  rule((v) => v.length > 0, 'Enter an email'),
  rule((v) => v.includes('@'), 'An email needs an @'),
];

const failure = (code: SyzygyErrorCode, message: string): SyzygyError =>
  Object.assign(new Error(message), { code, severity: SyzygyErrorSeverity.Error });

const TIMEOUT = failure(SyzygyErrorCode.timeout, 'The server took too long.');
const FORBIDDEN = failure(SyzygyErrorCode.forbidden, 'You may not see this.');

function Label({ children }: { children: string }): React.JSX.Element {
  const { theme } = useSyzygyTheme();
  return (
    <Text style={[theme.typography.body, { color: theme.colors.textPrimary }]}>{children}</Text>
  );
}

function FormDemo(): React.JSX.Element {
  const [email, setEmail] = useState('');
  const [submitted, setSubmitted] = useState(false);

  return (
    <View style={styles.stack}>
      <FormField label="Email" value={email} rules={EMAIL_RULES} showErrors={submitted}>
        <TextInput
          label=""
          accessibilityLabel="Email"
          autoCapitalize="none"
          value={email}
          onChangeText={setEmail}
        />
      </FormField>
      <PrimaryButton title="Submit" onPress={() => setSubmitted(true)} />
    </View>
  );
}

function ErrorViewDemo(): React.JSX.Element {
  const [retries, setRetries] = useState(0);
  const retry = () => setRetries((n) => n + 1);

  return (
    <View>
      <SyzygyErrorStateView error={TIMEOUT} onRetryPress={retry} />
      <SyzygyErrorStateView error={FORBIDDEN} onRetryPress={retry} />
      <Label>{`Retries: ${retries}`}</Label>
    </View>
  );
}

function LoadStateDemo(): React.JSX.Element {
  const loaded = LoadState.loaded('Three orders');
  const states: [string, LoadState<string>][] = [
    ['Loading', LoadState.loading()],
    ['Loaded', loaded],
    ['Empty', LoadState.empty()],
    ['Failed', LoadState.failed(TIMEOUT)],
    ['Failed refresh', loaded.fail(TIMEOUT)],
  ];
  const [state, setState] = useState(states[0][1]);

  return (
    <View style={styles.stack}>
      {states.map(([name, next]) => (
        <SecondaryButton key={name} title={`Show: ${name}`} onPress={() => setState(next)} />
      ))}
      <LoadStateView
        state={state}
        retry={() => setState(loaded)}
        content={(value) => <Label>{value}</Label>}
      />
    </View>
  );
}

/** A fixed "now", so the relative text is always the same. */
const NOW = createSyzygyTimestamp(Date.UTC(2030, 0, 15, 12));
const EARLIER = createSyzygyTimestamp(Date.UTC(2030, 0, 15, 9));

function DateDemo(): React.JSX.Element {
  const [formatter] = useState(() => new SyzygyDateFormatter());

  return (
    <View style={styles.stack}>
      {(['short', 'medium', 'time', 'relative'] as const).map((dateStyle) => (
        <FormattedDateText
          key={dateStyle}
          timestamp={EARLIER}
          now={NOW}
          dateStyle={dateStyle}
          formatter={formatter}
        />
      ))}
      <DatePickerField
        label="Delivery date"
        date={EARLIER.toDate()}
        formatter={formatter}
        dateStyle="medium"
      />
    </View>
  );
}

const PAGE_SIZE = 8;
const TOTAL = 24;

/** A fake server page. */
export const demoPage = (pageNumber: number): Page<string> =>
  createPage({
    items: Array.from(
      { length: PAGE_SIZE },
      (_, i) => `Order ${(pageNumber - 1) * PAGE_SIZE + i + 1}`,
    ),
    totalCount: TOTAL,
    pageNumber,
    pageSize: PAGE_SIZE,
  });

function PagedListDemo(): React.JSX.Element {
  const { theme } = useSyzygyTheme();
  const [open, setOpen] = useState(false);
  const [state, setState] = useState<LoadState<Page<string>>>(() => LoadState.loaded(demoPage(1)));
  const [failed, setFailed] = useState(false);

  // The third page fails the first time it is asked for, to show Retry.
  const load = () => {
    const pageNumber = (state.value?.pageNumber ?? 0) + 1;
    setState(state.startLoading());
    setTimeout(() => {
      if (pageNumber === 3 && !failed) {
        setFailed(true);
        setState((current) => current.fail(TIMEOUT));
      } else {
        setState((current) => appendPage(current, demoPage(pageNumber)));
      }
    }, 500);
  };

  return (
    <View>
      <SecondaryButton title="Open the list" onPress={() => setOpen(true)} />
      <Modal visible={open} animationType="slide" onRequestClose={() => setOpen(false)}>
        <SafeAreaView style={[styles.screen, { backgroundColor: theme.colors.background }]}>
          <SecondaryButton title="Close" onPress={() => setOpen(false)} />
          <PagedList
            style={styles.list}
            state={state}
            loadNext={load}
            retry={load}
            row={(item) => (
              <View style={styles.row}>
                <Label>{item}</Label>
              </View>
            )}
          />
        </SafeAreaView>
      </Modal>
    </View>
  );
}

/** Keeps what was logged and tracked, to show it on screen. */
function createRecorder() {
  const listeners = new Set<(text: string) => void>();
  const lines: string[] = [];
  const add = (line: string) => {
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
    lines,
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

/**
 * The app's own picture. In a debug build the local Metro server has it; in a
 * release build it is a bundled resource, which the image view does not load.
 */
// eslint-disable-next-line @typescript-eslint/no-require-imports
const appImage = (): string => Image.resolveAssetSource(require('./sample.png'))?.uri ?? '';

/** Nothing listens on this port of the device itself. */
const MISSING_IMAGE = 'http://localhost:9/missing.png';
const REFUSED_IMAGE = 'file:///private/photo.png';

function ImageDemo({
  recorder,
}: {
  recorder: ReturnType<typeof createRecorder>;
}): React.JSX.Element {
  const [shown, setShown] = useState(false);
  const images = [
    ['The app’s own image (debug builds)', appImage()],
    ['An address that fails', MISSING_IMAGE],
    ['A file address, not loaded', REFUSED_IMAGE],
  ];

  if (!shown) {
    return <SecondaryButton title="Load the images" onPress={() => setShown(true)} />;
  }
  return (
    <View style={styles.stack}>
      {images.map(([name, uri]) => (
        <View key={name}>
          <Label>{name}</Label>
          <LazyImageView
            uri={uri}
            accessibilityLabel={name}
            style={styles.image}
            logger={recorder.logger}
            analytics={recorder.analytics}
          />
        </View>
      ))}
    </View>
  );
}

function PhoneDemo(): React.JSX.Element {
  const [number, setNumber] = useState('9876543210');
  return <PhoneInput value={number} onChangeText={setNumber} />;
}

/** A fresh set of entries with their own state. */
export function createUIEntries(): ShowcaseEntry[] {
  const connectivity = new ReportedConnectivityProvider();
  connectivity.report('connected');
  const taps = createRecorder();
  const images = createRecorder();

  return [
    {
      title: 'Forms',
      description: 'A field checks its value with your rules; Submit shows errors at once.',
      covers: ['FormField', 'validationMessages'],
      render: () => <FormDemo />,
      actions: [
        {
          label: 'Check an empty value',
          run: () => validationMessages('', EMAIL_RULES).join(' · '),
        },
      ],
    },
    {
      title: 'Error view',
      description: 'Retry shows for a timeout, not for a forbidden request.',
      covers: ['SyzygyErrorStateView'],
      render: () => <ErrorViewDemo />,
      actions: [],
    },
    {
      title: 'Offline banner',
      description: 'Follows a connectivity provider. The switch plays the detector.',
      covers: ['ConnectivityBanner'],
      render: () => <ConnectivityBanner provider={connectivity} />,
      watch: (show) => connectivity.subscribe((state) => show(`State: ${state}`)),
      toggle: {
        label: 'Pretend offline',
        onChange: (offline) => connectivity.report(offline ? 'disconnected' : 'connected'),
      },
      actions: [],
    },
    {
      title: 'Load state',
      description: 'One view for loading, content, empty and failure.',
      covers: ['LoadStateView'],
      render: () => <LoadStateDemo />,
      actions: [],
    },
    {
      title: 'Dates',
      description: 'Four styles, from the device’s locale. “Now” is fixed here.',
      covers: ['SyzygyDateFormatter', 'FormattedDateText', 'DatePickerField'],
      render: () => <DateDemo />,
      actions: [],
    },
    {
      title: 'Paged list',
      description: 'Scroll to the end for more. A fake server fails page 3 once.',
      covers: ['PagedList'],
      render: () => <PagedListDemo />,
      actions: [],
    },
    {
      title: 'Logging and tracking',
      description: 'Only a button with a tracking name is recorded, never its title.',
      covers: ['TrackingProps'],
      watch: taps.watch,
      render: () => (
        <View style={styles.stack}>
          <PrimaryButton
            title="Tracked button"
            trackingName="showcase_save"
            logger={taps.logger}
            analytics={taps.analytics}
            onPress={() => {}}
          />
          <SecondaryButton
            title="Untracked button"
            logger={taps.logger}
            analytics={taps.analytics}
            onPress={() => {}}
          />
        </View>
      ),
      actions: [],
    },
    {
      title: 'Images',
      description: 'http and https only, 15 seconds at most; a failure is logged without its path.',
      covers: ['LazyImageView'],
      watch: images.watch,
      render: () => <ImageDemo recorder={images} />,
      actions: [],
    },
    {
      title: 'Phone numbers',
      description: 'Grouped by the chosen country when the field is not focused.',
      covers: ['formatPhoneNumber', 'PhoneInput'],
      render: () => <PhoneDemo />,
      actions: [
        {
          label: 'Format examples',
          run: () =>
            [
              formatPhoneNumber('5551234567', '+1'),
              formatPhoneNumber('2079460958', '+44'),
              formatPhoneNumber('9876543210', '+91'),
              formatPhoneNumber('12345678', '+49'),
            ].join(' · '),
        },
      ],
    },
  ];
}
