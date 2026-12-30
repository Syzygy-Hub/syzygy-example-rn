import { useWindowDimensions } from 'react-native';

/** Whether the text size chosen in the system settings is too large for side-by-side controls. */
export function useLargeText(): boolean {
  return useWindowDimensions().fontScale > 1.4;
}
