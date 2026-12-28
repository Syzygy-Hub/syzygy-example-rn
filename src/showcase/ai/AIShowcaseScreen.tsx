import type { StackScreenProps } from '@react-navigation/stack';
import React, { useState } from 'react';
import { darkTheme, defaultTheme, SyzygyThemeOverride, useSyzygyTheme } from 'syzygy-ui-rn';

import type { RootStackParamList } from '../../navigation/AppNavigator';
import { ShowcaseScreen } from '../ShowcaseScreen';

import type { DemoTheme } from './chat';
import { createAIEntries } from './entries';

export function AIShowcaseScreen({
  navigation,
}: StackScreenProps<RootStackParamList, 'AI'>): React.JSX.Element {
  const app = useSyzygyTheme().theme;
  // Set by the fake's tool call; it changes this page only.
  const [chosen, setChosen] = useState<DemoTheme>();
  const theme = chosen ? (chosen === 'dark' ? darkTheme : defaultTheme) : app;

  return (
    <SyzygyThemeOverride theme={theme}>
      <ShowcaseScreen
        title="AI"
        createEntries={() => createAIEntries(setChosen)}
        onBack={navigation.goBack}
      />
    </SyzygyThemeOverride>
  );
}
