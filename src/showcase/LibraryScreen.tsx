import type { StackScreenProps } from '@react-navigation/stack';
import React, { useState } from 'react';
import { ScrollView } from 'react-native';
import { ListRow } from 'syzygy-ui-rn';

import type { RootStackParamList } from '../navigation/AppNavigator';

import { LIBRARIES } from './libraries';
import { Page } from './parts';

/** The entries of one library. */
export function LibraryScreen({
  navigation,
  route,
}: StackScreenProps<RootStackParamList, 'Library'>): React.JSX.Element {
  const { library } = route.params;
  const { title, createEntries } = LIBRARIES[library];
  const [entries] = useState(createEntries);

  return (
    <Page title={title} onBack={navigation.goBack}>
      <ScrollView>
        {entries.map((entry) => (
          <ListRow
            key={entry.title}
            title={entry.title}
            subtitle={entry.description}
            onPress={() => navigation.navigate('Entry', { library, title: entry.title })}
          />
        ))}
      </ScrollView>
    </Page>
  );
}
