// Flujo de subida: empresa y mes → captura → subida privada → lectura con IA → revisión.
import { useEffect, useState } from 'react';
import { ActivityIndicator, Alert, Linking, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { Camera, FileText, Image as ImageIcon } from 'lucide-react-native';
import { StackScreen, Button, Card, Chip, Notice } from '@/components/ui';
import { MonthSwitcher } from '@/components/domain';
import { useAuth } from '@/lib/auth';
import { useEmployers } from '@/lib/queries';
import { extractSchedule, pickFile, PermissionError, uploadSchedule, type Source } from '@/lib/upload';
import { currentMonth, monthLabel } from '@/lib/format';
import { colors, space, type } from '@/theme';

type Phase = 'setup' | 'uploading' | 'reading';

const SOURCES: { s: Source; label: string; icon: typeof Camera }[] = [
  { s: 'camera', label: 'Foto', icon: Camera },
  { s: 'gallery', label: 'Galería', icon: ImageIcon },
  { s: 'file', label: 'PDF', icon: FileText },
];

export default function UploadScreen() {
  const params = useLocalSearchParams<{ source?: Source; month?: string }>();
  const { session } = useAuth();
  const employers = useEmployers();
  const qc = useQueryClient();
  const [source, setSource] = useState<Source>(params.source ?? 'camera');
  const [month, setMonth] = useState(params.month ?? currentMonth());
  const [employerId, setEmployerId] = useState<string | null>(null);
  const [phase, setPhase] = useState<Phase>('setup');
  const list = employers.data ?? [];

  useEffect(() => {
    if (!employerId && list.length === 1) setEmployerId(list[0].id);
  }, [list, employerId]);

  const start = async () => {
    if (!employerId || !session) return;
    let uploadId: string | null = null;
    try {
      const file = await pickFile(source);
      if (!file) return;
      setPhase('uploading');
      uploadId = await uploadSchedule({ userId: session.user.id, employerId, month, file });
      setPhase('reading');
      await extractSchedule(uploadId);
      qc.invalidateQueries({ queryKey: ['upload', uploadId] });
      router.replace(`/review/${uploadId}`);
    } catch (e) {
      setPhase('setup');
      if (e instanceof PermissionError) {
        Alert.alert('Permiso necesario', e.message, [
          { text: 'Cancelar', style: 'cancel' },
          { text: 'Abrir Ajustes', onPress: () => Linking.openSettings() },
        ]);
        return;
      }
      Alert.alert(
        'No hemos podido leer el cuadrante',
        `${e instanceof Error ? e.message : String(e)}\n\nPuedes reintentar con otra foto o meter los turnos a mano.`,
        [
          { text: 'Meter a mano', onPress: () => router.replace({ pathname: '/shift/edit', params: { date: `${month}-01`, employerId } }) },
          { text: 'Reintentar', style: 'cancel' },
        ],
      );
    }
  };

  if (phase !== 'setup') {
    return (
      <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: space.xxl, gap: space.lg, backgroundColor: colors.bg }}>
        <ActivityIndicator size="large" color={colors.teal} />
        <Text style={type.h2} accessibilityLiveRegion="polite">{phase === 'uploading' ? 'Subiendo cuadrante…' : 'Leyendo tus turnos…'}</Text>
        <Text style={[type.small, { textAlign: 'center' }]}>
          {phase === 'reading' ? 'Puede tardar hasta 20 segundos. Después podrás revisarlo todo antes de guardar.' : 'Tu archivo se guarda de forma privada.'}
        </Text>
      </View>
    );
  }

  if (!employers.isLoading && list.length === 0) {
    return (
      <StackScreen title="Subir cuadrante">
        <Text style={type.body}>Primero añade la empresa a la que pertenece el cuadrante.</Text>
        <Button title="Añadir empresa" onPress={() => router.replace('/employer/new')} />
      </StackScreen>
    );
  }

  return (
    <StackScreen
      title="Subir cuadrante"
      footer={<Button title={`Continuar · ${SOURCES.find((s) => s.s === source)?.label}`} onPress={start} disabled={!employerId} />}
    >
      {list.length > 1 && (
        <Card style={{ gap: space.md }}>
          <Text style={type.h3}>¿De qué empresa es?</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {list.map((e) => <Chip key={e.id} label={e.name} color={e.color} selected={employerId === e.id} onPress={() => setEmployerId(e.id)} />)}
          </View>
        </Card>
      )}
      <Card style={{ gap: space.md }}>
        <Text style={type.h3}>¿De qué mes?</Text>
        <MonthSwitcher month={month} onChange={setMonth} />
      </Card>
      <Card style={{ gap: space.md }}>
        <Text style={type.h3}>Desde</Text>
        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {SOURCES.map((o) => <Chip key={o.s} label={o.label} selected={source === o.s} onPress={() => setSource(o.s)} />)}
        </View>
      </Card>
      <Notice>
        Consejos: foto recta, con buena luz y sin reflejos, que se vea tu nombre y todo {monthLabel(month).toLowerCase()}. Sirven también capturas de la app o web de tu empresa.
      </Notice>
    </StackScreen>
  );
}
