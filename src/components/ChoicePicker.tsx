import React from 'react';
import { Dropdown, SegmentedControl } from 'syzygy-ui-rn';

import { useLargeText } from './useLargeText';

interface ChoicePickerProps<T> {
  readonly label: string;
  readonly options: readonly T[];
  readonly optionTitle: (option: T) => string;
  readonly selection: T;
  readonly onSelectionChange: (option: T) => void;
}

/** A segmented control, or a dropdown when the text is too large for its segments. */
export function ChoicePicker<T>({
  label,
  options,
  ...props
}: ChoicePickerProps<T>): React.JSX.Element {
  return useLargeText() ? (
    <Dropdown label={label} options={[...options]} {...props} />
  ) : (
    <SegmentedControl options={[...options]} {...props} />
  );
}
