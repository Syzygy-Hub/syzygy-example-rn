import React from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { Badge, spacing, useSyzygyTheme } from 'syzygy-ui-rn';

const styles = StyleSheet.create({
  strip: { alignItems: 'center', paddingVertical: spacing.xs },
  badge: { alignSelf: 'center' },
});

/** A strip of its own above every screen, so it never covers a control. */
export function DemoBadge(): React.JSX.Element {
  const { colors } = useSyzygyTheme().theme;
  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{ backgroundColor: colors.surface }}>
      <View style={styles.strip}>
        <Badge text="Demo" accessibilityLabel="Demo mode is on" style={styles.badge} />
      </View>
    </SafeAreaView>
  );
}
