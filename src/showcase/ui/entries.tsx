/**
 * The new features of 3.5.7, then a gallery with every component. `covers` names
 * the exports an entry shows. Everything runs against fakes inside the app.
 */
import React from 'react';
import { StyleSheet, View } from 'react-native';
import type { ConnectivityState } from 'syzygy-foundation-rn';
import { ReportedConnectivityProvider } from 'syzygy-services-rn';
import {
  colors,
  ConnectivityBanner,
  currencyFractionDigits,
  darkColors,
  formatPhoneNumber,
  getColors,
  lightColors,
  parseCurrencyInput,
  PrimaryButton,
  sanitizeOneTimeCode,
  sanitizePhoneNumber,
  scorePasswordStrength,
  SecondaryButton,
  spacing,
  validationMessages,
  withAlpha,
} from 'syzygy-ui-rn';
import type { CurrencyParseOptions, CurrencyParseResult } from 'syzygy-ui-rn';

import type { ShowcaseEntry } from '../ShowcaseEntry';

import { DateDemo, EMAIL_RULES, FormDemo, InputsDemo, PhoneDemo } from './fieldDemos';
import {
  ButtonsDemo,
  DisplayDemo,
  FeedbackDemo,
  LayoutDemo,
  NavigationDemo,
  OverlaysDemo,
} from './gallery';
import { ImageDemo } from './ImageDemo';
import { createRecorder } from './recorder';
import { ErrorViewDemo, LoadStateDemo, PagedListDemo } from './stateDemos';
import { ThemeDemo } from './ThemeDemo';

const styles = StyleSheet.create({ stack: { gap: spacing.sm } });

const CONNECTIVITY_STATES: ConnectivityState[] = ['disconnected', 'connected', 'unknown'];

/** A fresh set of entries with their own state. */
export function createUIEntries(): ShowcaseEntry[] {
  const connectivity = new ReportedConnectivityProvider();
  const taps = createRecorder();
  const images = createRecorder();

  return [
    {
      title: 'Screen state',
      description: 'LoadStateView: one view for loading, content, empty and failure.',
      covers: ['LoadStateView'],
      render: () => <LoadStateDemo />,
    },
    {
      title: 'Error view',
      description: 'SyzygyErrorStateView: Retry shows for a timeout, not for a refusal.',
      covers: ['SyzygyErrorStateView'],
      render: () => <ErrorViewDemo />,
    },
    {
      title: 'Forms',
      description: 'FormField checks its value with your rules; Submit shows errors at once.',
      covers: ['FormField', 'validationMessages'],
      render: () => <FormDemo />,
      actions: [
        {
          label: 'Check an empty value',
          run: () => validationMessages('', EMAIL_RULES).join(' · '),
        },
      ],
    },
    {
      title: 'Dates',
      description:
        'SyzygyDateFormatter in four styles and any locale. Relative words come from your own strings; “now” is fixed here.',
      covers: ['SyzygyDateFormatter', 'FormattedDateText', 'DatePickerField'],
      render: () => <DateDemo />,
    },
    {
      title: 'Images',
      description: 'LazyImageView: http and https only. The pictures come from inside the app.',
      covers: ['LazyImageView'],
      watch: images.watch,
      render: () => <ImageDemo recorder={images} />,
    },
    {
      title: 'Phone numbers',
      description: 'PhoneInput groups the number for the country while it is not being edited.',
      covers: ['formatPhoneNumber', 'sanitizePhoneNumber', 'PhoneInput', 'DEFAULT_PHONE_COUNTRIES'],
      render: () => <PhoneDemo />,
      actions: [
        {
          label: 'Format examples',
          run: () =>
            [
              formatPhoneNumber('5551234567', '+1'),
              formatPhoneNumber('2079460958', '+44'),
              formatPhoneNumber('9876543210', '+91'),
              formatPhoneNumber('12345678', '+49'),
            ].join(' · '),
        },
        { label: 'Clean up a number', run: () => sanitizePhoneNumber('(+44) 20 7946-0958') },
      ],
    },
    {
      title: 'Paged list',
      description: 'PagedList: scroll for more, pull to refresh. A fake server fails page 3 once.',
      covers: ['PagedList'],
      fillsPage: true,
      render: (about) => <PagedListDemo about={about} />,
    },
    {
      title: 'Offline banner',
      description: 'ConnectivityBanner follows a ConnectivityProvider. You play the detector.',
      covers: ['ConnectivityBanner'],
      render: () => <ConnectivityBanner provider={connectivity} />,
      watch: (show) => connectivity.subscribe((state) => show(`State: ${state}`)),
      actions: CONNECTIVITY_STATES.map((state) => ({
        label: `Report ${state}`,
        run: () => {
          connectivity.report(state);
          return state === 'disconnected' ? 'The banner shows' : 'No banner';
        },
      })),
    },
    {
      title: 'Logging and tracking',
      description: 'TrackingProps: only a button with a trackingName is recorded, never its title.',
      covers: ['TrackingProps'],
      watch: taps.watch,
      render: () => (
        <View style={styles.stack}>
          <PrimaryButton
            title="Tracked button"
            trackingName="showcase_save"
            logger={taps.logger}
            analytics={taps.analytics}
            onPress={() => {}}
          />
          <SecondaryButton
            title="Untracked button"
            logger={taps.logger}
            analytics={taps.analytics}
            onPress={() => {}}
          />
        </View>
      ),
    },
    {
      title: 'Buttons',
      description: 'PrimaryButton, SecondaryButton and the rest, also disabled and loading.',
      covers: [
        'PrimaryButton',
        'SecondaryButton',
        'DestructiveButton',
        'GhostButton',
        'IconButton',
        'FloatingActionButton',
      ],
      render: () => <ButtonsDemo />,
    },
    {
      title: 'Inputs',
      description: 'TextInput, ToggleSwitch, Dropdown and every other input, and their parsers.',
      covers: [
        'TextInput',
        'SecureInput',
        'PasswordStrengthIndicator',
        'scorePasswordStrength',
        'TextArea',
        'SearchInput',
        'ToggleSwitch',
        'CheckboxInput',
        'RadioButtonInput',
        'SegmentedControl',
        'Dropdown',
        'SliderInput',
        'QuantityStepper',
        'CurrencyInput',
        'parseCurrencyInput',
        'currencyFractionDigits',
        'OTPInput',
        'sanitizeOneTimeCode',
        'TagInput',
        'TimePickerField',
      ],
      render: () => <InputsDemo />,
      actions: [
        {
          label: 'Parse “1.234,56” as euros',
          run: () => {
            const options: CurrencyParseOptions = { locale: 'de-DE', currency: 'EUR' };
            const { value }: CurrencyParseResult = parseCurrencyInput('1.234,56', options);
            return `${value} · yen have ${currencyFractionDigits('JPY')} decimals`;
          },
        },
        {
          label: 'Clean up a code, rate a password',
          run: () =>
            `${sanitizeOneTimeCode('12 34-56')} · “tea” scores ${scorePasswordStrength(
              'tea',
            )} of 3`,
        },
      ],
    },
    {
      title: 'Feedback',
      description: 'Snackbar, InlineAlert, ToastView, progress, and views for whole areas.',
      covers: [
        'Snackbar',
        'InlineAlert',
        'ToastView',
        'NetworkStatusBanner',
        'ProgressBar',
        'CircularProgress',
        'SkeletonView',
        'LoadingView',
        'EmptyStateView',
        'ErrorStateView',
        'PullToRefresh',
      ],
      fillsPage: true,
      render: (about) => <FeedbackDemo about={about} />,
    },
    {
      title: 'Display',
      description: 'Badge, Avatar, ListRow, StatsCard, Timeline and more.',
      covers: [
        'StarRatingView',
        'Badge',
        'CountBadge',
        'Chip',
        'Avatar',
        'AvatarGroup',
        'ColorSwatch',
        'SectionHeader',
        'ListRow',
        'DividerLine',
        'CardView',
        'StatsCard',
        'PageControl',
        'Accordion',
        'Timeline',
      ],
      render: () => <DisplayDemo />,
    },
    {
      title: 'Navigation',
      description: 'AppBar, TabBar, PagerView, SideMenu and six ready-made transitions.',
      covers: [
        'AppBar',
        'BackButton',
        'Breadcrumbs',
        'TabBar',
        'TabBarItem',
        'FloatingTabBar',
        'StepIndicator',
        'PagerView',
        'SideMenu',
        'slideTransition',
        'slideVerticalTransition',
        'crossFadeTransition',
        'fadeThroughTransition',
        'modalPresentationTransition',
        'scaleTransition',
      ],
      render: () => <NavigationDemo />,
    },
    {
      title: 'Overlays',
      description: 'ModalDialog, ConfirmDialog, BottomSheet, ActionSheet, Popover and Tooltip.',
      covers: ['ModalDialog', 'ConfirmDialog', 'BottomSheet', 'ActionSheet', 'Popover', 'Tooltip'],
      render: () => <OverlaysDemo />,
    },
    {
      title: 'Layout',
      description: 'AdaptiveStack, FlowLayout, StickyHeader, LabeledDivider and safe areas.',
      covers: [
        'AdaptiveStack',
        'FlowLayout',
        'StickyHeader',
        'LabeledDivider',
        'KeyboardAvoidingScrollView',
        'SafeAreaWrapper',
      ],
      render: () => <LayoutDemo />,
    },
    {
      title: 'Theme and tokens',
      description:
        'SyzygyTheme in light, dark, high contrast and your own. Only the panel changes.',
      covers: [
        'SyzygyThemeProvider',
        'SyzygyThemeOverride',
        'useSyzygyTheme',
        'useSyzygyStrings',
        'copyWith',
        'defaultTheme',
        'darkTheme',
        'highContrastTheme',
        'darkThemeColors',
        'sharpRadius',
        'highContrastTypography',
        'defaultSpacing',
        'defaultElevation',
        'defaultAnimation',
        'scrimColor',
        'spacing',
        'radius',
        'elevation',
        'borderWidth',
        'opacity',
        'iconSize',
        'fontSizes',
        'fontWeights',
        'lineHeights',
        'duration',
        'easing',
        'colors',
        'lightColors',
        'darkColors',
        'getColors',
        'withAlpha',
      ],
      render: () => <ThemeDemo />,
      actions: [
        {
          label: 'Read colours outside a component',
          run: () =>
            `light ${lightColors.primary} · dark ${darkColors.primary} · ` +
            `warning: ${colors.light.warning} · no scheme: ${
              getColors(null).primary
            } · half: ${withAlpha(lightColors.primary, 0.5)}`,
        },
      ],
    },
  ];
}
