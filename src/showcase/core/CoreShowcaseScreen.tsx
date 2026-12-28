import type { StackScreenProps } from '@react-navigation/stack';
import React from 'react';

import type { RootStackParamList } from '../../navigation/AppNavigator';
import { ShowcaseScreen } from '../ShowcaseScreen';

import { createCoreEntries } from './entries';

export function CoreShowcaseScreen({
  navigation,
}: StackScreenProps<RootStackParamList, 'Core'>): React.JSX.Element {
  return (
    <ShowcaseScreen title="Core" createEntries={createCoreEntries} onBack={navigation.goBack} />
  );
}
