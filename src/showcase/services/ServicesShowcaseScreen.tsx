import type { StackScreenProps } from '@react-navigation/stack';
import React from 'react';

import type { RootStackParamList } from '../../navigation/AppNavigator';
import { ShowcaseScreen } from '../ShowcaseScreen';

import { createServicesEntries } from './entries';

export function ServicesShowcaseScreen({
  navigation,
}: StackScreenProps<RootStackParamList, 'Services'>): React.JSX.Element {
  return (
    <ShowcaseScreen
      title="Services"
      createEntries={createServicesEntries}
      onBack={navigation.goBack}
    />
  );
}
