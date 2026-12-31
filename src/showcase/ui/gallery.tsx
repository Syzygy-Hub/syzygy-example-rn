/** Every other component, live, with its main states. */
import React, { useState } from 'react';
import { Animated, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import {
  Accordion,
  ActionSheet,
  AdaptiveStack,
  AppBar,
  Avatar,
  AvatarGroup,
  BackButton,
  Badge,
  BottomSheet,
  Breadcrumbs,
  CardView,
  Chip,
  CircularProgress,
  ColorSwatch,
  ConfirmDialog,
  CountBadge,
  crossFadeTransition,
  DestructiveButton,
  DividerLine,
  EmptyStateView,
  ErrorStateView,
  fadeThroughTransition,
  FloatingActionButton,
  FloatingTabBar,
  FlowLayout,
  GhostButton,
  IconButton,
  InlineAlert,
  KeyboardAvoidingScrollView,
  LabeledDivider,
  ListRow,
  LoadingView,
  ModalDialog,
  modalPresentationTransition,
  NetworkStatusBanner,
  PageControl,
  PagerView,
  Popover,
  PrimaryButton,
  ProgressBar,
  PullToRefresh,
  SafeAreaWrapper,
  scaleTransition,
  SecondaryButton,
  SectionHeader,
  SideMenu,
  SkeletonView,
  slideTransition,
  slideVerticalTransition,
  Snackbar,
  spacing,
  StarRatingView,
  StatsCard,
  StepIndicator,
  StickyHeader,
  TabBar,
  TextInput,
  Timeline,
  ToastView,
  Tooltip,
  useSyzygyTheme,
} from 'syzygy-ui-rn';
import type { TabBarItem } from 'syzygy-ui-rn';

import { Group, Line, Result } from '../parts';

const styles = StyleSheet.create({
  stack: { gap: spacing.md },
  row: { flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', gap: spacing.sm },
  icon: { fontSize: 20 },
  fill: { flex: 1 },
  belowAbout: { paddingHorizontal: spacing.md, paddingBottom: spacing.md },
  page: { padding: spacing.lg },
});

function Icon({ children, color }: { children: string; color?: string }): React.JSX.Element {
  const { colors } = useSyzygyTheme().theme;
  return (
    // The components around an icon keep their size, so the icon does too.
    <Text allowFontScaling={false} style={[styles.icon, { color: color ?? colors.primary }]}>
      {children}
    </Text>
  );
}

export function ButtonsDemo(): React.JSX.Element {
  const { colors } = useSyzygyTheme().theme;
  const [last, setLast] = useState('Nothing tapped yet');
  const tap = (name: string) => () => setLast(`Tapped: ${name}`);
  return (
    <View style={styles.stack}>
      <Result>{last}</Result>
      <PrimaryButton title="Primary" onPress={tap('Primary')} />
      <SecondaryButton title="Secondary" onPress={tap('Secondary')} />
      <DestructiveButton title="Destructive" onPress={tap('Destructive')} />
      <GhostButton title="Ghost" onPress={tap('Ghost')} />
      <Group title="Disabled and loading">
        <PrimaryButton title="Disabled" disabled onPress={tap('Disabled')} />
        <PrimaryButton title="Loading" loading onPress={tap('Loading')} />
      </Group>
      <Group title="Icon buttons">
        <View style={styles.row}>
          <IconButton icon={<Icon>★</Icon>} accessibilityLabel="Star" onPress={tap('Star')} />
          <IconButton
            icon={<Icon>★</Icon>}
            accessibilityLabel="Star, disabled"
            disabled
            onPress={tap('Star')}
          />
          <FloatingActionButton
            icon={<Icon color={colors.onPrimary}>＋</Icon>}
            accessibilityLabel="Add"
            onPress={tap('Add')}
          />
        </View>
      </Group>
    </View>
  );
}

export function FeedbackDemo({ about }: { about: React.ReactNode }): React.JSX.Element {
  const [isShown, setShown] = useState(false);
  const [message, setMessage] = useState('Nothing yet');
  const [areaMessage, setAreaMessage] = useState('Nothing yet');
  const [progress, setProgress] = useState(0.4);
  const [isRefreshing, setRefreshing] = useState(false);
  const refresh = (): void => {
    setRefreshing(true);
    setTimeout(() => {
      setRefreshing(false);
      setMessage('Refreshed');
    }, 600);
  };
  return (
    <PullToRefresh style={styles.fill} refreshing={isRefreshing} onRefresh={refresh}>
      {about}
      <View style={[styles.stack, styles.belowAbout]}>
        <Line>Pull this page down to refresh</Line>
        <PrimaryButton title="Show a snackbar" onPress={() => setShown(true)} />
        <Snackbar
          message="Message archived"
          actionLabel="Undo"
          onAction={() => setMessage('Undone')}
          isVisible={isShown}
          onDismiss={() => setShown(false)}
        />
        <Result>{message}</Result>
        <Group title="Messages">
          {(['info', 'success', 'warning', 'error'] as const).map((variant) => (
            <InlineAlert key={variant} variant={variant} message={`An alert: ${variant}`} />
          ))}
          {(['success', 'warning', 'error'] as const).map((variant) => (
            <ToastView key={variant} variant={variant} message={`A toast: ${variant}`} />
          ))}
          <NetworkStatusBanner isOffline />
        </Group>
        <Group title="Progress">
          <ProgressBar progress={progress} />
          <View style={styles.row}>
            <CircularProgress progress={progress} />
            <CircularProgress />
            <SkeletonView shape="circle" width={48} height={48} />
            <SkeletonView width={120} height={20} />
          </View>
          <SecondaryButton
            title="More progress"
            onPress={() => setProgress((now) => (now >= 1 ? 0 : Math.min(1, now + 0.2)))}
          />
          <LoadingView message="Loading orders" />
        </Group>
        <Group title="Whole areas">
          <EmptyStateView
            icon={<Icon>☆</Icon>}
            title="No favourites"
            subtitle="Tap a star to add one."
            ctaLabel="Add one"
            onCtaPress={() => setAreaMessage('Added')}
          />
          <ErrorStateView
            title="Could not load"
            subtitle="The server did not answer."
            onRetryPress={() => setAreaMessage('Tried again')}
          />
          <Result>{areaMessage}</Result>
        </Group>
      </View>
    </PullToRefresh>
  );
}

export function DisplayDemo(): React.JSX.Element {
  const { colors } = useSyzygyTheme().theme;
  const [rating, setRating] = useState(3);
  const [chips, setChips] = useState(['tea', 'coffee']);
  const [page, setPage] = useState(0);
  return (
    <View style={styles.stack}>
      <Group title="Rating">
        <StarRatingView rating={rating} onRatingChanged={setRating} />
        <StarRatingView rating={4} />
        <Result>{`Rating: ${rating}`}</Result>
      </Group>
      <Group title="Badges and chips">
        <View style={styles.row}>
          {(['primary', 'success', 'warning', 'error'] as const).map((variant) => (
            <Badge key={variant} text={variant} variant={variant} />
          ))}
          <CountBadge count={3} />
          <CountBadge count={120} maxDisplayCount={99} />
          <CountBadge />
        </View>
        <View style={styles.row}>
          {chips.map((text) => (
            <Chip
              key={text}
              text={text}
              onRemove={() => setChips(chips.filter((chip) => chip !== text))}
            />
          ))}
          <Chip text="fixed" />
        </View>
      </Group>
      <Group title="People and colours">
        <View style={styles.row}>
          {(['small', 'medium', 'large'] as const).map((size) => (
            <Avatar key={size} initials="AL" size={size} accessibilityLabel="Ada Lovelace" />
          ))}
          <AvatarGroup
            max={2}
            avatars={[{ initials: 'AL' }, { initials: 'GH' }, { initials: 'KJ' }]}
          />
          <ColorSwatch color={colors.primary} label="Primary" isSelected />
          <ColorSwatch color={colors.success} shape="square" label="Success" />
        </View>
      </Group>
      <Group title="Rows and cards">
        <SectionHeader title="Orders" actionLabel="Next page" onActionPress={() => setPage(1)} />
        <ListRow title="A row" subtitle="With a subtitle" trailing={<Badge text="new" />} />
        <DividerLine />
        <CardView>
          <Line>A card holds any content.</Line>
        </CardView>
        <View style={styles.row}>
          <StatsCard label="Sales" value="42" trend="up" trendValue="8%" />
          <StatsCard label="Returns" value="3" trend="down" trendValue="2%" />
          <StatsCard label="Visits" value="120" trend="neutral" />
        </View>
        <PageControl pageCount={3} currentPage={page} onPageChange={setPage} />
      </Group>
      <Group title="Sections and time">
        <Accordion
          initiallyOpenKeys={['one']}
          sections={[
            { key: 'one', title: 'Open at first', content: <Line>The first answer</Line> },
            { key: 'two', title: 'Closed at first', content: <Line>The second answer</Line> },
          ]}
        />
        <Timeline
          events={[
            { key: '1', title: 'Ordered', timestamp: '09:00' },
            { key: '2', title: 'Sent', subtitle: 'By bicycle', timestamp: '11:30' },
          ]}
        />
      </Group>
    </View>
  );
}

const TABS: TabBarItem<string>[] = [
  { tag: 'home', label: 'Home', icon: <Icon>⌂</Icon> },
  { tag: 'saved', label: 'Saved', icon: <Icon>★</Icon> },
];
const STEPS = ['Cart', 'Address', 'Pay'];
const DISTANCE = 200;

const TRANSITIONS = {
  slide: (progress: Animated.Value) => slideTransition(progress, 'leftToRight', DISTANCE),
  slideVertical: (progress: Animated.Value) =>
    slideVerticalTransition(progress, 'topToBottom', DISTANCE),
  crossFade: crossFadeTransition,
  fadeThrough: (progress: Animated.Value) => fadeThroughTransition(progress, 'in'),
  modal: (progress: Animated.Value) => modalPresentationTransition(progress, DISTANCE),
  scale: scaleTransition,
};
type TransitionName = keyof typeof TRANSITIONS;

function Transitions(): React.JSX.Element {
  const { animation } = useSyzygyTheme().theme;
  const [progress] = useState(() => new Animated.Value(1));
  const [name, setName] = useState<TransitionName>('slide');
  const play = (next: TransitionName): void => {
    setName(next);
    progress.setValue(0);
    Animated.timing(progress, {
      toValue: 1,
      duration: animation.duration.slow,
      useNativeDriver: true,
    }).start();
  };
  return (
    <Group title="Transitions">
      <FlowLayout>
        {(Object.keys(TRANSITIONS) as TransitionName[]).map((next) => (
          <GhostButton key={next} title={next} onPress={() => play(next)} />
        ))}
      </FlowLayout>
      <Animated.View style={TRANSITIONS[name](progress)}>
        <CardView>
          <Line>{`Shown with: ${name}`}</Line>
        </CardView>
      </Animated.View>
    </Group>
  );
}

export function NavigationDemo(): React.JSX.Element {
  const [tab, setTab] = useState('home');
  const [step, setStep] = useState(0);
  const [page, setPage] = useState(0);
  const [isOpen, setOpen] = useState(false);
  const [last, setLast] = useState('Nothing opened yet');
  return (
    <View style={styles.stack}>
      <Group title="Bars">
        <AppBar title="Title" leading={<BackButton onPress={() => setLast('Went back')} />} />
        <Breadcrumbs
          items={['Shop', 'Tea', 'Green'].map((label) => ({
            label,
            onPress: () => setLast(`Opened: ${label}`),
          }))}
        />
        <Result>{last}</Result>
        <TabBar items={TABS} selection={tab} onSelectionChange={setTab} />
        <FloatingTabBar items={TABS} selection={tab} onSelectionChange={setTab} />
        <FloatingTabBar
          items={TABS}
          selection={tab}
          onSelectionChange={setTab}
          showLabels={false}
        />
        <Result>{`Tab: ${tab}`}</Result>
      </Group>
      <Group title="Steps and pages">
        <StepIndicator steps={STEPS} currentStep={step} />
        <SecondaryButton
          title="Next step"
          onPress={() => setStep((now) => (now + 1) % STEPS.length)}
        />
        <PagerView currentPage={page} onPageChange={setPage}>
          {STEPS.map((name) => (
            <View key={name} style={styles.page}>
              <Line>{`Swipe: ${name}`}</Line>
            </View>
          ))}
        </PagerView>
        <PageControl pageCount={STEPS.length} currentPage={page} onPageChange={setPage} />
      </Group>
      <SecondaryButton title="Open the side menu" onPress={() => setOpen(true)} />
      <SideMenu isOpen={isOpen} onClose={() => setOpen(false)}>
        <ListRow title="Close the menu" onPress={() => setOpen(false)} />
      </SideMenu>
      <Transitions />
    </View>
  );
}

type Overlay = 'dialog' | 'confirm' | 'bottomSheet' | 'actionSheet';

export function OverlaysDemo(): React.JSX.Element {
  const [open, setOpen] = useState<Overlay>();
  const [last, setLast] = useState('Nothing chosen yet');
  const close = (result: string) => (): void => {
    setOpen(undefined);
    setLast(result);
  };
  return (
    <View style={styles.stack}>
      <SecondaryButton title="Open a dialog" onPress={() => setOpen('dialog')} />
      <SecondaryButton title="Ask to confirm" onPress={() => setOpen('confirm')} />
      <SecondaryButton title="Open a bottom sheet" onPress={() => setOpen('bottomSheet')} />
      <SecondaryButton title="Open an action sheet" onPress={() => setOpen('actionSheet')} />
      <Result>{last}</Result>
      <Popover trigger={<Badge text="Tap for a popover" />}>
        <Line>A popover beside its trigger</Line>
      </Popover>
      <Tooltip label="A tooltip">
        <Badge text="Hold for a tooltip" variant="success" />
      </Tooltip>

      <ModalDialog visible={open === 'dialog'} onDismiss={close('Dialog dismissed')}>
        <Line>Any content in a dialog</Line>
        <PrimaryButton title="Done" onPress={close('Dialog done')} />
      </ModalDialog>
      <ConfirmDialog
        visible={open === 'confirm'}
        title="Delete the draft?"
        message="It cannot be brought back."
        confirmLabel="Delete"
        isDestructive
        onConfirm={close('Confirmed')}
        onCancel={close('Cancelled')}
      />
      <BottomSheet visible={open === 'bottomSheet'} onDismiss={close('Sheet dismissed')}>
        <Line>Any content in a sheet</Line>
        <PrimaryButton title="Done" onPress={close('Sheet done')} />
      </BottomSheet>
      <ActionSheet
        visible={open === 'actionSheet'}
        onClose={() => setOpen(undefined)}
        actions={[
          { label: 'Share', onPress: close('Shared') },
          { label: 'Delete', isDestructive: true, onPress: close('Deleted') },
        ]}
      />
    </View>
  );
}

export function LayoutDemo(): React.JSX.Element {
  const box = { height: 160 * useWindowDimensions().fontScale };
  const [isNarrow, setNarrow] = useState(false);
  const [text, setText] = useState('');
  return (
    <View style={styles.stack}>
      <Group title="Adaptive stack">
        <SecondaryButton
          title={isNarrow ? 'Make room for a row' : 'Make it narrow'}
          onPress={() => setNarrow(!isNarrow)}
        />
        <AdaptiveStack breakpoint={isNarrow ? Number.MAX_SAFE_INTEGER : 0}>
          <Badge text="one" />
          <Badge text="two" variant="success" />
        </AdaptiveStack>
        <Result>{isNarrow ? 'Shown as a column' : 'Shown as a row'}</Result>
      </Group>
      <Group title="Flow layout">
        <FlowLayout>
          {['wraps', 'onto', 'as many', 'lines', 'as', 'it needs', 'to fit'].map((word) => (
            <Chip key={word} text={word} />
          ))}
        </FlowLayout>
      </Group>
      <Group title="Labelled dividers">
        {(['leading', 'center', 'trailing'] as const).map((alignment) => (
          <LabeledDivider key={alignment} label={alignment} alignment={alignment} />
        ))}
      </Group>
      <Group title="Sticky header">
        <StickyHeader style={box} header={<SectionHeader title="Stays at the top" />}>
          {[1, 2, 3, 4, 5, 6].map((n) => (
            <ListRow key={n} title={`Row ${n}`} />
          ))}
        </StickyHeader>
      </Group>
      <Group title="Keyboard and safe area">
        <View style={box}>
          <KeyboardAvoidingScrollView>
            <TextInput label="Stays above the keyboard" value={text} onChangeText={setText} />
          </KeyboardAvoidingScrollView>
        </View>
        <View style={box}>
          <SafeAreaWrapper>
            <Line>Keeps clear of the notch when it fills the screen</Line>
          </SafeAreaWrapper>
        </View>
      </Group>
    </View>
  );
}
