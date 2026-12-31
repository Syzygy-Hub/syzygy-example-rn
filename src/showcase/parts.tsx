/** Small pieces shared by the showcase pages. */
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { radius, spacing, useSyzygyTheme } from 'syzygy-ui-rn';

import { ScreenHeader } from '../components/ScreenHeader';

const styles = StyleSheet.create({
  fill: { flex: 1 },
  group: { gap: spacing.sm },
  result: { padding: spacing.sm, borderRadius: radius.md, overflow: 'hidden' },
});

/** The frame of every showcase page. */
export function Page({
  title,
  onBack,
  children,
}: {
  title: string;
  onBack: () => void;
  children: React.ReactNode;
}): React.JSX.Element {
  const { colors } = useSyzygyTheme().theme;
  return (
    <SafeAreaView style={[styles.fill, { backgroundColor: colors.background }]}>
      <ScreenHeader title={title} onBack={onBack} />
      {children}
    </SafeAreaView>
  );
}

export function Line({ children }: { children: React.ReactNode }): React.JSX.Element {
  const { colors, typography } = useSyzygyTheme().theme;
  return <Text style={[typography.body, { color: colors.textPrimary }]}>{children}</Text>;
}

/** What a control led to. */
export function Result({ children }: { children: string }): React.JSX.Element {
  const { colors, typography } = useSyzygyTheme().theme;
  return (
    <Text
      accessibilityLiveRegion="polite"
      style={[
        typography.body,
        styles.result,
        { color: colors.textPrimary, backgroundColor: colors.surface },
      ]}
    >
      {children}
    </Text>
  );
}

/** A few related components under their name. */
export function Group({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}): React.JSX.Element {
  const { colors, typography } = useSyzygyTheme().theme;
  return (
    <View style={styles.group}>
      <Text accessibilityRole="header" style={[typography.headline, { color: colors.textPrimary }]}>
        {title}
      </Text>
      {children}
    </View>
  );
}
