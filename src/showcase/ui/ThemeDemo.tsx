import React, { useState } from 'react';
import { Animated, StyleSheet, Text, View } from 'react-native';
import {
  Badge,
  borderWidth,
  ColorSwatch,
  copyWith,
  darkTheme,
  darkThemeColors,
  defaultAnimation,
  defaultElevation,
  defaultSpacing,
  defaultTheme,
  duration,
  easing,
  elevation,
  fontSizes,
  fontWeights,
  highContrastTheme,
  highContrastTypography,
  iconSize,
  InlineAlert,
  lineHeights,
  opacity,
  PrimaryButton,
  radius,
  scrimColor,
  SecondaryButton,
  sharpRadius,
  spacing,
  SyzygyThemeOverride,
  SyzygyThemeProvider,
  useSyzygyStrings,
  useSyzygyTheme,
} from 'syzygy-ui-rn';
import type { SyzygyTheme, SyzygyThemeOverrides } from 'syzygy-ui-rn';

import { ChoicePicker } from '../../components/ChoicePicker';
import { Group, Result } from '../parts';

/** Built from parts: any part can be replaced on its own. */
const FROM_PARTS: SyzygyTheme = {
  colors: darkThemeColors,
  radius: sharpRadius,
  typography: highContrastTypography,
  spacing: defaultSpacing,
  elevation: defaultElevation,
  animation: defaultAnimation,
};

/** Changes a few values and keeps the rest. */
const TEAL: SyzygyThemeOverrides = {
  colors: { primary: '#00695C', primaryMuted: '#D5EEEA', link: '#00695C' },
  radius: { md: radius.xl },
};

const THEMES = {
  Light: defaultTheme,
  Dark: darkTheme,
  Contrast: highContrastTheme,
  Teal: copyWith(defaultTheme, TEAL),
  Parts: FROM_PARTS,
};
type ThemeName = keyof typeof THEMES;

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm },
  panel: { gap: spacing.sm, padding: spacing.md, borderWidth: borderWidth.thick },
  token: {
    padding: spacing.md,
    borderRadius: radius.md,
    ...elevation.md,
  },
  tokenText: {
    fontSize: fontSizes.lg,
    fontWeight: fontWeights.semibold,
    lineHeight: lineHeights.lg,
  },
  icon: { fontSize: iconSize.xl },
  faded: { opacity: opacity.secondary },
});

/** Reads everything it shows from the theme around it. */
function ThemePanel(): React.JSX.Element {
  const { theme } = useSyzygyTheme();
  const strings = useSyzygyStrings();
  const { colors, typography } = theme;
  const text = { color: colors.textPrimary };
  return (
    <View
      style={[
        styles.panel,
        {
          backgroundColor: colors.background,
          borderColor: colors.border,
          borderRadius: theme.radius.md,
        },
      ]}
    >
      <Text style={[typography.title, text]}>Title</Text>
      <Text style={[typography.body, text]}>Body text</Text>
      <Text style={[typography.caption, { color: colors.textSecondary }]}>Caption</Text>
      <View style={styles.row}>
        {[colors.primary, colors.success, colors.warning, colors.error].map((color, i) => (
          <ColorSwatch key={i} color={color} />
        ))}
        <ColorSwatch color={scrimColor(colors)} shape="square" />
      </View>
      <PrimaryButton title={strings.retry} onPress={() => {}} />
      <InlineAlert variant="warning" message="A notice" />
      <SyzygyThemeOverride theme={highContrastTheme}>
        <Badge text="Always high contrast" />
      </SyzygyThemeOverride>
    </View>
  );
}

/** The fixed values, for styles outside a theme. */
function FixedTokens(): React.JSX.Element {
  const { colors } = useSyzygyTheme().theme;
  const [shift] = useState(() => new Animated.Value(0));
  const move = (): void => {
    shift.setValue(0);
    Animated.timing(shift, {
      toValue: spacing.xxxl,
      duration: duration.slow,
      easing: easing.decelerate,
      useNativeDriver: true,
    }).start();
  };
  return (
    <Group title="Fixed tokens">
      <View style={[styles.token, { backgroundColor: colors.surface }]}>
        <Text style={[styles.tokenText, { color: colors.textPrimary }]}>
          fontSizes, fontWeights, lineHeights, spacing, radius and elevation
        </Text>
        <Text style={[styles.icon, { color: colors.primary }]}>★</Text>
        <Text style={[styles.faded, { color: colors.textPrimary }]}>opacity: secondary</Text>
      </View>
      <Animated.View style={[styles.row, { transform: [{ translateX: shift }] }]}>
        <Badge text="duration and easing" />
      </Animated.View>
      <SecondaryButton title="Move" onPress={move} />
    </Group>
  );
}

export function ThemeDemo(): React.JSX.Element {
  const [name, setName] = useState<ThemeName>('Light');
  return (
    <View style={styles.stack}>
      <ChoicePicker
        label="Panel theme"
        options={Object.keys(THEMES) as ThemeName[]}
        optionTitle={(option) => option}
        selection={name}
        onSelectionChange={setName}
      />
      <Result>{`Panel theme: ${name}`}</Result>
      <SyzygyThemeProvider theme={THEMES[name]} strings={{ retry: 'Once more' }}>
        <ThemePanel />
      </SyzygyThemeProvider>
      <FixedTokens />
    </View>
  );
}
