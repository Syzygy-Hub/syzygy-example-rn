import type { StackScreenProps } from '@react-navigation/stack';
import React from 'react';
import { ScrollView } from 'react-native';
import { ListRow } from 'syzygy-ui-rn';

import type { RootStackParamList } from '../navigation/AppNavigator';

import { LIBRARIES, LIBRARY_NAMES } from './libraries';
import { Page } from './parts';

export function ShowcaseListScreen({
  navigation,
}: StackScreenProps<RootStackParamList, 'Showcase'>): React.JSX.Element {
  return (
    <Page title="Showcase" onBack={navigation.goBack}>
      <ScrollView>
        <ListRow
          title="Together"
          subtitle="Features that use several libraries"
          onPress={() => navigation.navigate('Together')}
        />
        {LIBRARY_NAMES.map((library) => (
          <ListRow
            key={library}
            title={LIBRARIES[library].title}
            subtitle={LIBRARIES[library].summary}
            onPress={() => navigation.navigate('Library', { library })}
          />
        ))}
      </ScrollView>
    </Page>
  );
}
