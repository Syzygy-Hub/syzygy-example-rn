import type { StackScreenProps } from '@react-navigation/stack';
import React from 'react';

import type { RootStackParamList } from '../../navigation/AppNavigator';
import { ShowcaseScreen } from '../ShowcaseScreen';

import { createFoundationEntries } from './entries';

export function FoundationShowcaseScreen({
  navigation,
}: StackScreenProps<RootStackParamList, 'Foundation'>): React.JSX.Element {
  return (
    <ShowcaseScreen
      title="Foundation"
      createEntries={createFoundationEntries}
      onBack={navigation.goBack}
    />
  );
}
