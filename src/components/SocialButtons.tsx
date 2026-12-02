import { useEffect, useState } from 'react';
import { Alert, Platform, Text, View } from 'react-native';
import * as AppleAuthentication from 'expo-apple-authentication';
import { appleAvailable, authError, signInWithApple, signInWithGoogle } from '@/lib/auth';
import { colors, radius, space, type } from '@/theme';
import { Button } from './ui';

/** Sign in with Apple (iOS) + Google. Apple es obligatorio en iOS si se ofrece Google. */
/** Apple y Google se activan con EXPO_PUBLIC_ENABLE_SOCIAL=true cuando estén configurados. */
const ENABLED = process.env.EXPO_PUBLIC_ENABLE_SOCIAL === 'true';

export function SocialButtons() {
  if (!ENABLED) return null;
  return <SocialButtonsInner />;
}

function SocialButtonsInner() {
  const [apple, setApple] = useState(false);
  const [busy, setBusy] = useState(false);
  useEffect(() => { appleAvailable().then(setApple); }, []);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true);
    try {
      await fn();
    } catch (e) {
      const code = (e as { code?: string }).code;
      if (code !== 'ERR_REQUEST_CANCELED' && code !== 'SIGN_IN_CANCELLED' && code !== '-5') Alert.alert('No se pudo iniciar sesión', authError(e));
    } finally {
      setBusy(false);
    }
  };

  return (
    <View style={{ gap: space.md }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
        <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
        <Text style={type.small}>o continúa con</Text>
        <View style={{ flex: 1, height: 1, backgroundColor: colors.border }} />
      </View>
      {Platform.OS === 'ios' && apple && (
        <AppleAuthentication.AppleAuthenticationButton
          buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
          buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
          cornerRadius={radius.md}
          style={{ height: 50 }}
          onPress={() => run(signInWithApple)}
        />
      )}
      <Button title="Continuar con Google" variant="secondary" loading={busy} onPress={() => run(signInWithGoogle)} />
    </View>
  );
}
