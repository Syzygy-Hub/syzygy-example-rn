/** Views driven by Foundation state: errors, load states and pages. */
import React, { useState } from 'react';
import { ScrollView, StyleSheet, View } from 'react-native';
import {
  appendPage,
  createPage,
  LoadState,
  SyzygyErrorCode,
  SyzygyErrorSeverity,
} from 'syzygy-foundation-rn';
import type { Page, SyzygyError } from 'syzygy-foundation-rn';
import {
  ListRow,
  LoadStateView,
  PagedList,
  SecondaryButton,
  spacing,
  SyzygyErrorStateView,
} from 'syzygy-ui-rn';

import { Line, Result } from '../parts';

const styles = StyleSheet.create({
  stack: { gap: spacing.sm },
  list: { flex: 1 },
  about: { flexGrow: 0, maxHeight: '50%' },
  button: { marginHorizontal: spacing.md },
});

const failure = (code: SyzygyErrorCode, message: string): SyzygyError =>
  Object.assign(new Error(message), { code, severity: SyzygyErrorSeverity.Error });

const TIMEOUT = failure(SyzygyErrorCode.timeout, 'The server took too long.');
const FORBIDDEN = failure(SyzygyErrorCode.forbidden, 'You may not see this.');

export function ErrorViewDemo(): React.JSX.Element {
  const [retries, setRetries] = useState(0);
  const retry = (): void => setRetries((n) => n + 1);

  return (
    <View>
      <SyzygyErrorStateView error={TIMEOUT} onRetryPress={retry} />
      <SyzygyErrorStateView error={FORBIDDEN} onRetryPress={retry} />
      <Result>{`Retries: ${retries}`}</Result>
    </View>
  );
}

const LOADED = LoadState.loaded('Three orders');
const STATES: [name: string, state: LoadState<string>][] = [
  ['Loaded', LOADED],
  ['Loading', LoadState.loading()],
  ['Empty', LoadState.empty()],
  ['Failed', LoadState.failed(TIMEOUT)],
  ['Failed refresh', LOADED.fail(TIMEOUT)],
];

export function LoadStateDemo(): React.JSX.Element {
  const [state, setState] = useState<LoadState<string>>(LoadState.loading());

  return (
    <View style={styles.stack}>
      {STATES.map(([name, next]) => (
        <SecondaryButton key={name} title={`Show: ${name}`} onPress={() => setState(next)} />
      ))}
      <LoadStateView
        state={state}
        retry={() => setState(LOADED)}
        content={(value) => <Line>{value}</Line>}
      />
    </View>
  );
}

const PAGE_SIZE = 15;
const TOTAL = 45;

/** A page from a fake server. */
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

/** Loads pages as you scroll. The third page fails the first time, to show Retry. */
export function PagedListDemo({ about }: { about: React.ReactNode }): React.JSX.Element {
  const [state, setState] = useState<LoadState<Page<string>>>(LoadState.loading());
  const [hasFailed, setFailed] = useState(false);
  const [isRefreshing, setRefreshing] = useState(false);

  const load = (): void => {
    const next = (state.value?.pageNumber ?? 0) + 1;
    setState(state.startLoading());
    setTimeout(() => {
      if (next === 3 && !hasFailed) {
        setFailed(true);
        setState((current) => current.fail(TIMEOUT));
      } else {
        setState((current) => appendPage(current, demoPage(next)));
      }
    }, 500);
  };
  const refresh = (): void => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
      setState((current) => appendPage(current, demoPage(1)));
    }, 500);
  };

  return (
    <View style={styles.list}>
      {/* Scrolls by itself, so that very large text leaves room for the list. */}
      <ScrollView style={styles.about}>{about}</ScrollView>
      {state.value ? null : (
        <SecondaryButton title="Load the first page" onPress={load} style={styles.button} />
      )}
      {state.value ? (
        <PagedList
          style={styles.list}
          state={state}
          loadNext={load}
          retry={load}
          refreshing={isRefreshing}
          onRefresh={refresh}
          row={(item) => <ListRow title={item} />}
        />
      ) : null}
    </View>
  );
}
