import React from 'react';
import { AppBar, BackButton } from 'syzygy-ui-rn';

import { useLargeText } from './useLargeText';

interface ScreenHeaderProps {
  readonly title: string;
  readonly onBack: () => void;
  readonly trailing?: React.ReactNode;
}

/** The bar of every screen that can go back. With large text only the arrow of "Back" shows. */
export function ScreenHeader({ title, onBack, trailing }: ScreenHeaderProps): React.JSX.Element {
  const label = useLargeText() ? '' : undefined;
  return (
    <AppBar
      title={title}
      leading={<BackButton onPress={onBack} label={label} accessibilityLabel="Back" />}
      trailing={trailing}
    />
  );
}
