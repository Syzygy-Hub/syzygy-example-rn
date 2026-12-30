import type { StackScreenProps } from '@react-navigation/stack';
import React, { useEffect, useRef, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  GhostButton,
  LoadingView,
  PrimaryButton,
  radius,
  SecondaryButton,
  spacing,
  SyzygyErrorStateView,
  TextInput,
  useSyzygyTheme,
} from 'syzygy-ui-rn';

import { ScreenHeader } from '../../components/ScreenHeader';
import { useLargeText } from '../../components/useLargeText';
import { AppContainer, DI_KEYS } from '../../di/AppModule';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import { useStore } from '../../state/useStore';

import { choiceLabel, chooseProvider } from './AssistantConfiguration';
import type { AssistantConfiguration } from './AssistantConfiguration';
import type { AssistantStore, ChatMessage } from './AssistantStore';

const styles = StyleSheet.create({
  screen: { flex: 1 },
  using: { paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  messages: { padding: spacing.md, gap: spacing.sm },
  hint: { textAlign: 'center', paddingVertical: spacing.xl },
  bubble: { padding: spacing.sm, borderRadius: radius.md, overflow: 'hidden' },
  fromUser: { alignSelf: 'flex-end', marginLeft: spacing.xl },
  fromAssistant: { alignSelf: 'flex-start', marginRight: spacing.xl },
  inputBar: { flexDirection: 'row', alignItems: 'flex-end', gap: spacing.sm, padding: spacing.md },
  input: { flex: 1 },
});

function Bubble({ message }: { message: ChatMessage }): React.JSX.Element {
  const { colors, typography } = useSyzygyTheme().theme;
  return (
    <Text
      selectable
      accessibilityLabel={`${message.isFromUser ? 'You' : 'Assistant'}: ${message.text}`}
      style={[
        typography.body,
        styles.bubble,
        message.isFromUser ? styles.fromUser : styles.fromAssistant,
        {
          color: colors.textPrimary,
          backgroundColor: message.isFromUser ? colors.primaryMuted : colors.surface,
        },
      ]}
    >
      {message.text}
    </Text>
  );
}

export function AssistantScreen({
  navigation,
}: StackScreenProps<RootStackParamList, 'Assistant'>): React.JSX.Element {
  const { colors, typography } = useSyzygyTheme().theme;
  const configuration = AppContainer.resolve<AssistantConfiguration>(
    DI_KEYS.assistantConfiguration,
  );
  const choice = chooseProvider(configuration.isDemoMode, useStore(configuration.state));
  const store = AppContainer.resolve<AssistantStore>(DI_KEYS.assistantStore);
  const { messages, isReplying, error } = useStore(store.state);
  const [input, setInput] = useState('');
  const isLargeText = useLargeText();
  const list = useRef<React.ComponentRef<typeof ScrollView>>(null);

  // Leaving the screen stops a running reply.
  useEffect(() => store.stop, [store]);

  const send = (): void => {
    if (input.trim() && !isReplying) {
      setInput('');
      store.send(input);
    }
  };

  const using = (
    <Text style={[typography.footnote, styles.using, { color: colors.textSecondary }]}>
      {choiceLabel(choice)}
    </Text>
  );
  const clearButton = (
    <GhostButton title="Clear chat" onPress={store.clear} disabled={messages.length === 0} />
  );

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: colors.background }]}>
      <ScreenHeader
        title="Assistant"
        onBack={navigation.goBack}
        trailing={isLargeText ? null : clearButton}
      />
      {isLargeText ? null : using}
      <ScrollView
        ref={list}
        style={styles.screen}
        contentContainerStyle={styles.messages}
        keyboardShouldPersistTaps="handled"
        onContentSizeChange={() => {
          if (messages.length > 0) {
            list.current?.scrollToEnd();
          }
        }}
      >
        {/* Large text leaves no room for these above the list. */}
        {isLargeText ? using : null}
        {isLargeText ? clearButton : null}
        {messages.length === 0 ? (
          <Text style={[typography.body, styles.hint, { color: colors.textSecondary }]}>
            {'Ask something, or try "dark mode".'}
          </Text>
        ) : null}
        {messages.map((message) => (
          <Bubble key={message.id} message={message} />
        ))}
        {isReplying && messages[messages.length - 1]?.isFromUser ? <LoadingView /> : null}
        {error ? <SyzygyErrorStateView error={error} onRetryPress={() => store.retry()} /> : null}
      </ScrollView>
      <View style={styles.inputBar}>
        <TextInput
          style={styles.input}
          label="Message"
          value={input}
          onChangeText={setInput}
          returnKeyType="send"
          submitBehavior="submit"
          onSubmitEditing={send}
        />
        {isReplying ? (
          <SecondaryButton title="Stop" onPress={store.stop} />
        ) : (
          <PrimaryButton title="Send" onPress={send} disabled={!input.trim()} />
        )}
      </View>
    </SafeAreaView>
  );
}
