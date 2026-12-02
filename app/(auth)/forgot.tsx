import { useState } from 'react';
import { Alert, Text } from 'react-native';
import { StackScreen, Field, Button, Notice } from '@/components/ui';
import { authError, sendPasswordReset } from '@/lib/auth';
import { type } from '@/theme';

export default function Forgot() {
  const [email, setEmail] = useState('');
  const [busy, setBusy] = useState(false);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    if (!email.includes('@')) return Alert.alert('Email no válido');
    setBusy(true);
    try {
      await sendPasswordReset(email);
      setSent(true);
    } catch (e) {
      Alert.alert('No se pudo enviar', authError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <StackScreen title="Recuperar contraseña">
      <Text style={type.body}>Te enviaremos un enlace para crear una contraseña nueva.</Text>
      <Field label="Email" value={email} onChangeText={setEmail} keyboardType="email-address" autoCapitalize="none" autoComplete="email" />
      {sent ? <Notice>Si existe una cuenta con ese email, te llegará el enlace en unos minutos. Ábrelo desde este móvil.</Notice> : null}
      <Button title={sent ? 'Reenviar' : 'Enviar enlace'} onPress={submit} loading={busy} />
    </StackScreen>
  );
}
