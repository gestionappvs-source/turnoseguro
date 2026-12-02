// Destino del enlace de confirmación de email (turnoseguro://auth-callback?code=…).
import { useEffect, useState } from 'react';
import { ActivityIndicator, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { exchangeCode, authError } from '@/lib/auth';
import { Button } from '@/components/ui';
import { colors, space, type } from '@/theme';

export default function AuthCallback() {
  const { code, error_description } = useLocalSearchParams<{ code?: string; error_description?: string }>();
  const [error, setError] = useState<string | null>(error_description ?? null);

  useEffect(() => {
    if (!code) return;
    exchangeCode(code).catch((e) => setError(authError(e)));
  }, [code]);

  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl, gap: space.lg, backgroundColor: colors.bg }}>
      {error ? (
        <>
          <Text style={[type.body, { textAlign: 'center' }]}>{error}</Text>
          <Button title="Ir a entrar" onPress={() => router.replace('/(auth)/login')} />
        </>
      ) : (
        <>
          <ActivityIndicator color={colors.teal} />
          <Text style={type.small}>Activando tu cuenta…</Text>
        </>
      )}
    </View>
  );
}
