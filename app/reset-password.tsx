// Destino del enlace de recuperación (turnoseguro://reset-password?code=…).
import { useEffect, useState } from 'react';
import { Alert, Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { StackScreen, Field, Button } from '@/components/ui';
import { authError, exchangeCode } from '@/lib/auth';
import { supabase } from '@/lib/supabase';
import { type } from '@/theme';

export default function ResetPassword() {
  const { code } = useLocalSearchParams<{ code?: string }>();
  const [ready, setReady] = useState(false);
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!code) return setReady(true);
    exchangeCode(code).then(() => setReady(true)).catch((e) => Alert.alert('Enlace caducado', authError(e)));
  }, [code]);

  const submit = async () => {
    if (password.length < 8) return Alert.alert('Usa al menos 8 caracteres');
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) return Alert.alert('No se pudo cambiar', authError(error));
    Alert.alert('Contraseña cambiada');
    router.replace('/(tabs)');
  };

  return (
    <StackScreen title="Nueva contraseña">
      <Text style={type.body}>Escribe tu nueva contraseña.</Text>
      <Field label="Contraseña nueva" value={password} onChangeText={setPassword} secureTextEntry autoComplete="new-password" />
      <Button title="Guardar" onPress={submit} loading={busy} disabled={!ready} />
    </StackScreen>
  );
}
