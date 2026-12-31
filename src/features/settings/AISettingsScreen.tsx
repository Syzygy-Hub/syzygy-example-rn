import type { StackScreenProps } from '@react-navigation/stack';
import React, { useState } from 'react';
import { Keyboard, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  Dropdown,
  InlineAlert,
  PrimaryButton,
  SecondaryButton,
  SecureInput,
  spacing,
  SyzygyThemeProvider,
  TextInput,
  useSyzygyTheme,
} from 'syzygy-ui-rn';

import { ScreenHeader } from '../../components/ScreenHeader';
import { AppContainer, DI_KEYS } from '../../di/AppModule';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import { useStore } from '../../state/useStore';
import {
  ADDRESS_LABELS,
  isValidAddress,
  PROVIDER_TITLES,
  PROVIDERS,
} from '../assistant/aiSettings';
import type { AssistantProvider, ProviderValues } from '../assistant/aiSettings';
import { choiceLabel, chooseProvider } from '../assistant/AssistantConfiguration';
import type { AssistantConfiguration } from '../assistant/AssistantConfiguration';

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md },
});

/** The key field is made for passwords, so its button is renamed for screen readers. */
const KEY_STRINGS = { showPassword: 'Show key', hidePassword: 'Hide key' };

/** Suggestions and spelling would keep or send what is typed. */
const PLAIN_INPUT = {
  autoCapitalize: 'none',
  autoCorrect: false,
  autoComplete: 'off',
  spellCheck: false,
} as const;

interface Messages {
  readonly address?: string;
  readonly model?: string;
  readonly success?: string;
  readonly failure?: string;
}

export function AISettingsScreen({
  navigation,
}: StackScreenProps<RootStackParamList, 'AISettings'>): React.JSX.Element {
  const { theme } = useSyzygyTheme();
  const configuration = AppContainer.resolve<AssistantConfiguration>(
    DI_KEYS.assistantConfiguration,
  );
  const saved = useStore(configuration.state);
  const [provider, setProvider] = useState(saved.settings.provider);
  // What is being edited, for every provider. Only the one on screen is saved.
  const [drafts, setDrafts] = useState(saved.settings.values);
  const [key, setKey] = useState('');
  const [messages, setMessages] = useState<Messages>({});

  const { address, model } = drafts[provider];
  const addressLabel = ADDRESS_LABELS[provider];
  const edit = (change: Partial<ProviderValues>): void =>
    setDrafts({ ...drafts, [provider]: { ...drafts[provider], ...change } });

  const changeProvider = (next: AssistantProvider): void => {
    if (next !== provider) {
      setProvider(next);
      setKey(''); // A typed key belongs to the provider it was typed for.
      setMessages({});
    }
  };

  const save = async (): Promise<void> => {
    Keyboard.dismiss(); // It would cover the result.
    const values = { address: address.trim(), model: model.trim() };
    const problems: Messages = {
      model: provider !== 'demo' && !values.model ? 'Enter a model.' : undefined,
      address:
        addressLabel && !isValidAddress(values.address)
          ? 'Enter a valid https address.'
          : undefined,
    };
    setMessages(problems);
    if (problems.model || problems.address) {
      return;
    }
    try {
      // The key first: when that fails, nothing else is saved.
      if (key.trim()) {
        await configuration.saveKey(provider, key.trim());
        setKey('');
      }
    } catch {
      setMessages({ failure: 'The key could not be saved, so nothing was saved.' });
      return;
    }
    const { settings } = configuration.state.state;
    try {
      await configuration.saveSettings({
        provider,
        values: { ...settings.values, [provider]: values },
      });
      setMessages({ success: 'Saved' });
    } catch {
      setMessages({ failure: 'The settings could not be saved. Please try again.' });
    }
  };

  const removeKey = async (): Promise<void> => {
    setMessages({});
    try {
      await configuration.removeKey(provider);
    } catch {
      setMessages({ failure: 'The key could not be removed.' });
    }
  };

  const body = [theme.typography.body, { color: theme.colors.textPrimary }];
  const secondary = [theme.typography.body, { color: theme.colors.textSecondary }];

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <ScreenHeader title="AI Settings" onBack={navigation.goBack} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <Text style={body}>{choiceLabel(chooseProvider(configuration.isDemoMode, saved))}</Text>
        {configuration.isDemoMode ? (
          <Text style={secondary}>Demo mode is on, so the demo assistant is used.</Text>
        ) : null}
        <Dropdown
          label="Provider"
          selection={provider}
          options={[...PROVIDERS]}
          optionTitle={(option) => PROVIDER_TITLES[option]}
          onSelectionChange={changeProvider}
        />
        {addressLabel ? (
          <TextInput
            {...PLAIN_INPUT}
            label={addressLabel}
            value={address}
            onChangeText={(text) => edit({ address: text })}
            error={messages.address}
            placeholder="https://"
            keyboardType="url"
          />
        ) : null}
        {provider === 'demo' ? null : (
          <>
            <TextInput
              {...PLAIN_INPUT}
              label="Model"
              value={model}
              onChangeText={(text) => edit({ model: text })}
              error={messages.model}
            />
            <SyzygyThemeProvider theme={theme} strings={KEY_STRINGS}>
              <SecureInput
                {...PLAIN_INPUT}
                key={provider}
                label="API key"
                value={key}
                onChangeText={setKey}
                textContentType="none"
                importantForAutofill="no"
              />
            </SyzygyThemeProvider>
          </>
        )}
        {saved.savedKeys.includes(provider) ? (
          <>
            <View accessible accessibilityLabel="Key saved">
              <Text style={body}>••••••••</Text>
              <Text style={secondary}>Key saved</Text>
            </View>
            <SecondaryButton title="Remove key" onPress={removeKey} />
          </>
        ) : null}
        <InlineAlert
          variant="warning"
          message="A key stored on a device can be extracted. A production app should call its own server."
        />
        {messages.success ? <InlineAlert variant="success" message={messages.success} /> : null}
        {messages.failure ? <InlineAlert variant="error" message={messages.failure} /> : null}
        <PrimaryButton title="Save" onPress={save} />
      </ScrollView>
    </SafeAreaView>
  );
}
