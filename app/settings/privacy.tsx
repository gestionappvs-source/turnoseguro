// Privacidad y datos: conservar imágenes, exportar mis datos y eliminar cuenta (RGPD + tiendas).
import { useState } from 'react';
import { Alert, Linking, Text, View } from 'react-native';
import { useQueryClient } from '@tanstack/react-query';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { Download, FileText, Trash2 } from 'lucide-react-native';
import { StackScreen, Button, Card, Row, ToggleRow, styles as ui } from '@/components/ui';
import { useProfile, useSaveProfile } from '@/lib/queries';
import { callFunction, supabase } from '@/lib/supabase';
import { signOut } from '@/lib/auth';
import { clearLocalData } from '@/lib/session';
import { space, type } from '@/theme';

async function exportData() {
  const tables = ['profiles', 'employers', 'shifts', 'schedule_uploads', 'payroll_estimates', 'issues'] as const;
  const out: Record<string, unknown> = { exported_at: new Date().toISOString(), app: 'Turno Seguro' };
  for (const t of tables) {
    const { data, error } = await supabase.from(t).select('*');
    if (error) throw new Error(error.message);
    out[t] = data;
  }
  const file = new File(Paths.cache, `turno-seguro-datos-${new Date().toISOString().slice(0, 10)}.json`);
  if (file.exists) file.delete();
  file.create();
  file.write(JSON.stringify(out, null, 2));
  await Sharing.shareAsync(file.uri, { mimeType: 'application/json', dialogTitle: 'Exportar mis datos' });
}

export default function Privacy() {
  const profile = useProfile();
  const save = useSaveProfile();
  const qc = useQueryClient();
  const [busy, setBusy] = useState<'export' | 'delete' | null>(null);

  const onExport = async () => {
    setBusy('export');
    try { await exportData(); } catch (e) { Alert.alert('No se pudo exportar', e instanceof Error ? e.message : String(e)); }
    setBusy(null);
  };

  const onDelete = () => Alert.alert(
    'Eliminar cuenta',
    'Borraremos tu cuenta, tus empresas, turnos, cuadrantes e imágenes. No se puede deshacer.',
    [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Eliminar definitivamente',
        style: 'destructive',
        onPress: async () => {
          setBusy('delete');
          try {
            await callFunction('delete-account', {});
            await clearLocalData(qc);
            await signOut();
          } catch (e) {
            Alert.alert('No se pudo eliminar', e instanceof Error ? e.message : String(e));
            setBusy(null);
          }
        },
      },
    ],
  );

  return (
    <StackScreen title="Privacidad y datos">
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <ToggleRow
          label="Conservar las imágenes de los cuadrantes"
          hint="Por defecto se borran al confirmar los turnos"
          value={!!profile.data?.keep_uploads}
          onChange={(v) => save.mutate({ keep_uploads: v })}
        />
      </Card>
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <Row label="Política de privacidad" icon={FileText} onPress={() => Linking.openURL(process.env.EXPO_PUBLIC_PRIVACY_URL ?? '')} />
        <View style={ui.divider} />
        <Row label="Términos de uso" icon={FileText} onPress={() => Linking.openURL(process.env.EXPO_PUBLIC_TERMS_URL ?? '')} />
      </Card>
      <Text style={type.small}>Tus datos se guardan en la UE. No pedimos DNI, TIP, número de afiliación ni cuenta bancaria.</Text>
      <View style={{ gap: space.md }}>
        <Button title="Exportar mis datos (JSON)" icon={Download} variant="secondary" onPress={onExport} loading={busy === 'export'} />
        <Button title="Eliminar mi cuenta" icon={Trash2} variant="danger" onPress={onDelete} loading={busy === 'delete'} />
      </View>
    </StackScreen>
  );
}
