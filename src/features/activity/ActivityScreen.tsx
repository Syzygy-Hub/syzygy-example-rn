import type { StackScreenProps } from '@react-navigation/stack';
import React, { useEffect } from 'react';
import { StyleSheet } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { SyzygyTimestamp } from 'syzygy-foundation-rn';
import {
  InlineAlert,
  ListRow,
  PagedList,
  PullToRefresh,
  SyzygyDateFormatter,
  useSyzygyTheme,
} from 'syzygy-ui-rn';

import { ScreenHeader } from '../../components/ScreenHeader';
import { AppContainer, DI_KEYS } from '../../di/AppModule';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import { useStore } from '../../state/useStore';

import type { ActivityStore } from './ActivityStore';

const styles = StyleSheet.create({ fill: { flex: 1 } });
const dates = new SyzygyDateFormatter();

export function ActivityScreen({
  navigation,
}: StackScreenProps<RootStackParamList, 'Activity'>): React.JSX.Element {
  const { colors } = useSyzygyTheme().theme;
  const store = AppContainer.resolve<ActivityStore>(DI_KEYS.activityStore);
  const { list, isRefreshing, refreshError } = useStore(store.state);
  const now = SyzygyTimestamp.now();

  useEffect(() => {
    if (store.state.state.list.value === undefined) {
      store.load();
    }
  }, [store]);

  const content = (
    <PagedList
      style={styles.fill}
      state={list}
      loadNext={store.loadNext}
      retry={store.retry}
      refreshing={isRefreshing}
      onRefresh={store.refresh}
      keyExtractor={(item) => item.id}
      emptyTitle="No activity yet"
      row={(item) => (
        <ListRow title={item.title} subtitle={dates.format(item.createdAt, 'relative', now)} />
      )}
    />
  );

  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScreenHeader title="Activity" onBack={navigation.goBack} />
      {refreshError ? <InlineAlert variant="error" message={refreshError.message} /> : null}
      {list.status === 'empty' ? (
        // The empty view does not scroll by itself.
        <PullToRefresh style={styles.fill} refreshing={isRefreshing} onRefresh={store.refresh}>
          {content}
        </PullToRefresh>
      ) : (
        content
      )}
    </SafeAreaView>
  );
}
