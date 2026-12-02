import { Linking, Text, View } from 'react-native';
import { StackScreen, Card, Chip, ToggleRow, styles as ui } from '@/components/ui';
import { useProfile, useSaveProfile } from '@/lib/queries';
import { space, type, colors } from '@/theme';

const LEADS = [
  { m: 30, label: '30 min' },
  { m: 60, label: '1 h' },
  { m: 120, label: '2 h' },
  { m: 240, label: '4 h' },
  { m: 720, label: '12 h' },
];

export default function NotificationsSettings() {
  const profile = useProfile();
  const save = useSaveProfile();
  const p = profile.data;
  if (!p) return <StackScreen title="Notificaciones">{null}</StackScreen>;

  return (
    <StackScreen title="Notificaciones">
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <ToggleRow label="Recordatorio del próximo turno" value={p.notify_shifts} onChange={(v) => save.mutate({ notify_shifts: v })} />
        <View style={ui.divider} />
        <ToggleRow label="Aviso de incidencia nueva" value={p.notify_issues} onChange={(v) => save.mutate({ notify_issues: v })} hint="Solapes, descansos cortos, turnos largos…" />
      </Card>
      {p.notify_shifts && (
        <Card style={{ gap: space.md }}>
          <Text style={type.smallStrong}>Avisarme antes del turno</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {LEADS.map((l) => <Chip key={l.m} label={l.label} selected={p.notify_shift_minutes === l.m} onPress={() => save.mutate({ notify_shift_minutes: l.m })} />)}
          </View>
        </Card>
      )}
      {!p.push_token && (
        <Text style={type.small}>
          Las notificaciones están desactivadas en este móvil.{' '}
          <Text style={{ color: colors.teal }} onPress={() => Linking.openSettings()}>Activarlas en Ajustes</Text>
        </Text>
      )}
    </StackScreen>
  );
}
