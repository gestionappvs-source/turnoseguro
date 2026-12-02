import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Text } from 'react-native';
import { router } from 'expo-router';
import { StackScreen, Field, Button } from '@/components/ui';
import { SocialButtons } from '@/components/SocialButtons';
import { authError, signInWithEmail } from '@/lib/auth';
import { colors, type } from '@/theme';

export default function Login() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async () => {
    if (!email.includes('@') || password.length < 6) {
      Alert.alert('Revisa los datos', 'Escribe tu email y tu contraseña.');
      return;
    }
    setBusy(true);
    try {
      await signInWithEmail(email, password);
    } catch (e) {
      Alert.alert('No se pudo entrar', authError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StackScreen title="Entrar">
        <Text style={type.h1}>Hola de nuevo</Text>
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress" />
        <Field label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" textContentType="password" onSubmitEditing={submit} />
        <Text style={[type.smallStrong, { color: colors.teal }]} onPress={() => router.push('/(auth)/forgot')}>¿Has olvidado la contraseña?</Text>
        <Button title="Entrar" onPress={submit} loading={busy} />
        <SocialButtons />
        <Text style={[type.small, { textAlign: 'center' }]}>
          ¿No tienes cuenta? <Text style={{ color: colors.teal }} onPress={() => router.replace('/(auth)/register')}>Créala</Text>
        </Text>
      </StackScreen>
    </KeyboardAvoidingView>
  );
}
