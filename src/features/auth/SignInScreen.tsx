import type { StackScreenProps } from '@react-navigation/stack';
import React, { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  AppBar,
  GhostButton,
  InlineAlert,
  KeyboardAvoidingScrollView,
  PrimaryButton,
  SecondaryButton,
  SecureInput,
  spacing,
  TextInput,
  useSyzygyTheme,
} from 'syzygy-ui-rn';

import { DEMO_ACCOUNT } from '../../demo/DemoBackend';
import { AppContainer, DI_KEYS, getAuthService } from '../../di/AppModule';
import type { RootStackParamList } from '../../navigation/AppNavigator';
import type { AppSettings } from '../settings/AppSettings';

import { NOT_CONFIGURED_MESSAGE } from './AuthService';

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, gap: spacing.md },
});

export function SignInScreen({
  navigation,
}: StackScreenProps<RootStackParamList, 'SignIn'>): React.JSX.Element {
  const { theme } = useSyzygyTheme();
  const { isDemoMode } = AppContainer.resolve<AppSettings>(DI_KEYS.appSettings);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState(
    AppContainer.resolve(DI_KEYS.apiBaseUrl) ? undefined : NOT_CONFIGURED_MESSAGE,
  );
  const [isSubmitting, setSubmitting] = useState(false);

  const submit = async (): Promise<void> => {
    if (isSubmitting) {
      return;
    }
    setError(undefined);
    setSubmitting(true);
    try {
      // On success the navigator replaces this screen.
      await getAuthService().login(email, password);
    } catch (failure) {
      setError((failure as Error).message);
      setSubmitting(false);
    }
  };

  const fillInDemoAccount = (): void => {
    setEmail(DEMO_ACCOUNT.email);
    setPassword(DEMO_ACCOUNT.password);
    setError(undefined);
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <AppBar
        title="Sign in"
        trailing={
          <GhostButton
            title="Settings"
            onPress={() => navigation.navigate('Settings')}
            disabled={isSubmitting}
          />
        }
      />
      <KeyboardAvoidingScrollView>
        <View style={styles.content}>
          <TextInput
            label="Email"
            value={email}
            onChangeText={setEmail}
            autoCapitalize="none"
            autoCorrect={false}
            keyboardType="email-address"
            textContentType="username"
            editable={!isSubmitting}
          />
          <SecureInput
            label="Password"
            value={password}
            onChangeText={setPassword}
            textContentType="password"
            returnKeyType="done"
            onSubmitEditing={submit}
            editable={!isSubmitting}
          />
          {error ? <InlineAlert variant="error" message={error} /> : null}
          <PrimaryButton title="Sign in" onPress={submit} loading={isSubmitting} />
          {isDemoMode ? (
            <SecondaryButton
              title="Use the demo account"
              onPress={fillInDemoAccount}
              disabled={isSubmitting}
            />
          ) : null}
        </View>
      </KeyboardAvoidingScrollView>
    </SafeAreaView>
  );
}
