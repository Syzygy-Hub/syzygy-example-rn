import React, { useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import {
  InlineAlert,
  KeyboardAvoidingScrollView,
  PrimaryButton,
  SecureInput,
  spacing,
  TextInput,
  useSyzygyTheme,
} from 'syzygy-ui-rn';

import { displayName } from '../../../../app.json';
import { getAuthService } from '../../../di/AppModule';

const styles = StyleSheet.create({
  screen: { flex: 1 },
  content: { padding: spacing.md, paddingTop: spacing.xxl, gap: spacing.md },
});

export function LoginScreen(): React.JSX.Element {
  const auth = getAuthService();
  const { theme } = useSyzygyTheme();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string>();
  const [isSubmitting, setSubmitting] = useState(false);

  const submit = async (): Promise<void> => {
    if (isSubmitting) {
      return;
    }
    setError(undefined);
    setSubmitting(true);
    try {
      // On success the navigator replaces this screen.
      await auth.login(email, password);
    } catch (failure) {
      setError((failure as Error).message);
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={[styles.screen, { backgroundColor: theme.colors.background }]}>
      <KeyboardAvoidingScrollView>
        <View style={styles.content}>
          <Text style={[theme.typography.title, { color: theme.colors.textPrimary }]}>
            {displayName}
          </Text>
          {auth.serverMode === 'demo' ? <InlineAlert variant="info" message="Demo mode" /> : null}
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
        </View>
      </KeyboardAvoidingScrollView>
    </SafeAreaView>
  );
}
