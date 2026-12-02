import { useState } from 'react';
import { Alert, KeyboardAvoidingView, Platform, Text, View } from 'react-native';
import { router } from 'expo-router';
import { StackScreen, Field, Button, Notice } from '@/components/ui';
import { SocialButtons } from '@/components/SocialButtons';
import { authError, signUpWithEmail } from '@/lib/auth';
import { colors, space, type } from '@/theme';

export default function Register() {
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    if (!firstName.trim()) return Alert.alert('Falta tu nombre', 'Lo usamos para encontrarte en los cuadrantes de equipo.');
    if (!email.includes('@')) return Alert.alert('Email no válido');
    if (password.length < 8) return Alert.alert('Contraseña demasiado corta', 'Usa al menos 8 caracteres.');
    setBusy(true);
    try {
      const { needsConfirmation } = await signUpWithEmail(email, password, firstName, lastName);
      if (needsConfirmation) setSent(true);
    } catch (e) {
      Alert.alert('No se pudo crear la cuenta', authError(e));
    } finally {
      setBusy(false);
    }
  };

  if (sent) {
    return (
      <StackScreen title="Confirma tu email">
        <Text style={type.h1}>Revisa tu correo</Text>
        <Text style={type.body}>Te hemos enviado un enlace a {email}. Ábrelo desde este móvil para activar tu cuenta.</Text>
        <Button title="Ir a entrar" variant="secondary" onPress={() => router.replace('/(auth)/login')} />
      </StackScreen>
    );
  }

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
      <StackScreen title="Crear cuenta">
        <Text style={type.h1}>Empieza en 1 minuto</Text>
        <View style={{ flexDirection: 'row', gap: space.md }}>
          <View style={{ flex: 1 }}><Field label="Nombre" value={firstName} onChangeText={setFirstName} autoComplete="given-name" /></View>
          <View style={{ flex: 1 }}><Field label="Apellidos" value={lastName} onChangeText={setLastName} autoComplete="family-name" /></View>
        </View>
        <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
        <Field label="Contraseña" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" hint="Mínimo 8 caracteres" />
        <Notice>No te pedimos DNI, TIP ni número de afiliación.</Notice>
        <Button title="Crear cuenta" onPress={submit} loading={busy} />
        <SocialButtons />
        <Text style={[type.small, { textAlign: 'center' }]}>
          ¿Ya tienes cuenta? <Text style={{ color: colors.teal }} onPress={() => router.replace('/(auth)/login')}>Entra</Text>
        </Text>
      </StackScreen>
    </KeyboardAvoidingView>
  );
}
