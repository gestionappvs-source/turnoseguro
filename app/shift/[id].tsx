import { Alert, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CalendarDays, Moon, Pencil, Sparkles, Trash2 } from 'lucide-react-native';
import { durationHours, holidaySet, localDateKey, localMonthKey, shiftByDay } from '@engine';
import { toShift } from '@shared/mappers.ts';
import { StackScreen, Button, Card, Dot, ErrorState, IconBubble, Skeleton } from '@/components/ui';
import { IssueCard, KIND_LABEL, LocationLine } from '@/components/domain';
import { useDeleteShift, useEmployers, useMonthModel, useShift } from '@/lib/queries';
import { dayLabel, hours, timeRange } from '@/lib/format';
import { colors, space, type } from '@/theme';

export default function ShiftDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const q = useShift(id);
  const employers = useEmployers();
  const del = useDeleteShift();
  const month = q.data ? localMonthKey(Date.parse(q.data.start_at)) : '1970-01';
  const model = useMonthModel(month);

  if (q.isError) return <StackScreen title="Turno"><ErrorState onRetry={q.refetch} message="Este turno ya no existe o no se pudo cargar." /></StackScreen>;
  if (!q.data) return <StackScreen title="Turno"><Skeleton height={160} /></StackScreen>;

  const s = toShift(q.data);
  const emp = employers.data?.find((e) => e.id === s.employerId);
  const work = s.kind === 'trabajo' || s.kind === 'formacion';
  let night = 0;
  for (const d of shiftByDay(s, holidaySet([])).values()) night += d.night;
  const related = model.issues.filter((i) => i.shiftIds.includes(s.id));

  const remove = () => Alert.alert('Borrar turno', '¿Seguro? Se recalcularán horas, nómina e incidencias.', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Borrar', style: 'destructive', onPress: async () => { await del.mutateAsync(q.data!); router.back(); } },
  ]);

  return (
    <StackScreen title="Detalle del turno">
      <Card style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
          <IconBubble icon={CalendarDays} size={48} />
          <View style={{ flex: 1 }}>
            <Text style={type.h2}>{work ? timeRange(s.start, s.end) : KIND_LABEL[s.kind]}</Text>
            <Text style={type.small}>{dayLabel(localDateKey(Date.parse(s.start)))}{work && localDateKey(Date.parse(s.end)) !== localDateKey(Date.parse(s.start)) ? ' · termina al día siguiente' : ''}</Text>
          </View>
        </View>
        <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
          <Dot color={emp?.color ?? colors.textFaint} size={10} />
          <Text style={type.bodyStrong}>{emp?.name}</Text>
        </View>
        <LocationLine text={s.location} />
        {work && (
          <View style={{ flexDirection: 'row', gap: space.lg }}>
            <Text style={type.small}>Duración: <Text style={type.smallStrong}>{hours(durationHours(s))}</Text></Text>
            {night > 0 && (
              <View style={{ flexDirection: 'row', alignItems: 'center', gap: 4 }}>
                <Moon size={14} color={colors.textMuted} />
                <Text style={type.small}>Nocturnas: <Text style={type.smallStrong}>{hours(night / 60)}</Text></Text>
              </View>
            )}
          </View>
        )}
        {q.data.source === 'ia' && (
          <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
            <Sparkles size={14} color={colors.teal} />
            <Text style={type.small}>Leído del cuadrante{q.data.raw_code ? ` (código ${q.data.raw_code})` : ''}</Text>
          </View>
        )}
      </Card>

      {related.map((i) => <IssueCard key={i.key} issue={i} onPress={() => router.push({ pathname: '/issue/[key]', params: { key: i.key, month } })} />)}

      <Button title="Editar" icon={Pencil} variant="secondary" onPress={() => router.push({ pathname: '/shift/edit', params: { id: s.id } })} />
      <Button title="Borrar turno" icon={Trash2} variant="danger" onPress={remove} loading={del.isPending} />
    </StackScreen>
  );
}
