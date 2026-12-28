import type { StackScreenProps } from '@react-navigation/stack';
import React from 'react';

import type { RootStackParamList } from '../../navigation/AppNavigator';
import { ShowcaseScreen } from '../ShowcaseScreen';

import { createUIEntries } from './entries';

export function UIShowcaseScreen({
  navigation,
}: StackScreenProps<RootStackParamList, 'UI'>): React.JSX.Element {
  return <ShowcaseScreen title="UI" createEntries={createUIEntries} onBack={navigation.goBack} />;
}
