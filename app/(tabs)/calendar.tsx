import { useMemo, useState } from 'react';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Plus, Upload } from 'lucide-react-native';
import { weekdayOf } from '@engine';
import { Button, Card, Chip, ErrorState, OfflineBanner, Skeleton } from '@/components/ui';
import { EmployerLegend, MonthSwitcher, ShiftItem } from '@/components/domain';
import { useUploadSheet } from '@/components/useUploadSheet';
import { useMonthModel } from '@/lib/queries';
import { currentMonth, dayLabel, today, WEEKDAYS_SHORT } from '@/lib/format';
import { colors, font, radius, space, type } from '@/theme';

type View_ = 'mes' | 'lista' | 'libres';

export default function CalendarScreen() {
  const [month, setMonth] = useState(currentMonth());
  const [filter, setFilter] = useState<string | null>(null);
  const [mode, setMode] = useState<View_>('mes');
  const [selected, setSelected] = useState<string>(today());
  const model = useMonthModel(month);
  const upload = useUploadSheet(month);
  const empById = useMemo(() => new Map(model.employers.map((e) => [e.id, e])), [model.employers]);

  const days = useMemo(() => model.calendar.map((d) => {
    const ids = filter ? d.employerIds.filter((id) => id === filter) : d.employerIds;
    const shifts = filter ? d.shifts.filter((s) => s.employerId === filter) : d.shifts;
    return { ...d, employerIds: ids, shifts, worked: ids.length > 0, free: ids.length === 0 };
  }), [model.calendar, filter]);

  const worked = days.filter((d) => d.worked).length;
  const free = days.filter((d) => d.free);
  const overlaps = days.filter((d) => d.overlap).length;
  const lead = days.length ? (weekdayOf(days[0].date) + 6) % 7 : 0; // semana empieza en lunes
  const t = today();
  const selectedDay = days.find((d) => d.date === selected);

  const changeMonth = (m: string) => {
    setMonth(m);
    setSelected(m === currentMonth() ? t : `${m}-01`);
  };

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <OfflineBanner />
      <ScrollView
        contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={false} onRefresh={model.refetch} />}
      >
        <MonthSwitcher month={month} onChange={changeMonth} />

        <View style={{ flexDirection: 'row', gap: space.sm }}>
          {(['mes', 'lista', 'libres'] as View_[]).map((m) => (
            <Chip key={m} label={{ mes: 'Mes', lista: 'Lista', libres: 'Mis libres' }[m]} selected={mode === m} onPress={() => setMode(m)} />
          ))}
        </View>

        {model.employers.length > 1 && (
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: space.sm }}>
            <Chip label="Todas" selected={!filter} onPress={() => setFilter(null)} />
            {model.employers.map((e) => (
              <Chip key={e.id} label={e.name} color={e.color} selected={filter === e.id} onPress={() => setFilter(e.id)} />
            ))}
          </ScrollView>
        )}

        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Stat n={worked} label="trabajados" />
          <Stat n={free.length} label="libres" />
          <Stat n={overlaps} label="solapes" warn={overlaps > 0} />
        </View>

        {model.isError && !model.shifts.length ? (
          <ErrorState onRetry={model.refetch} />
        ) : model.isLoading ? (
          <Skeleton height={320} />
        ) : mode === 'mes' ? (
          <>
            <Card style={{ padding: space.md }}>
              <View style={styles.week}>
                {WEEKDAYS_SHORT.map((w) => <Text key={w} style={[type.caption, styles.cellHead]}>{w}</Text>)}
              </View>
              <View style={styles.grid}>
                {Array.from({ length: lead }).map((_, i) => <View key={`pad${i}`} style={styles.cell} />)}
                {days.map((d) => {
                  const isSel = d.date === selected;
                  const isToday = d.date === t;
                  return (
                    <Pressable
                      key={d.date}
                      onPress={() => setSelected(d.date)}
                      style={styles.cell}
                      accessibilityRole="button"
                      accessibilityLabel={`${dayLabel(d.date)}: ${d.worked ? `trabajas en ${d.employerIds.map((id) => empById.get(id)?.name).join(' y ')}` : 'libre'}${d.overlap ? ', solape' : ''}${d.holiday ? `, festivo ${d.holiday}` : ''}`}
                      accessibilityState={{ selected: isSel }}
                    >
                      <View style={[
                        styles.dayCircle,
                        d.worked && { backgroundColor: colors.tealLight },
                        isToday && { borderColor: colors.teal, borderWidth: 2 },
                        isSel && { backgroundColor: colors.navy },
                      ]}>
                        <Text style={[
                          styles.dayNum,
                          d.free && { color: colors.textMuted },
                          d.holiday && { color: colors.red },
                          isSel && { color: colors.white },
                        ]}>{Number(d.date.slice(8))}</Text>
                      </View>
                      <View style={styles.dots}>
                        {d.employerIds.map((id) => <View key={id} style={[styles.dot, { backgroundColor: empById.get(id)?.color ?? colors.textFaint }]} />)}
                        {d.overlap && <View style={[styles.dot, { backgroundColor: colors.amber }]} />}
                      </View>
                    </Pressable>
                  );
                })}
              </View>
            </Card>
            <EmployerLegend employers={filter ? model.employers.filter((e) => e.id === filter) : model.employers} />

            {selectedDay && (
              <Card style={{ gap: space.xs }}>
                <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
                  <Text style={type.h3}>{dayLabel(selectedDay.date)}</Text>
                  <Pressable onPress={() => router.push({ pathname: '/shift/edit', params: { date: selectedDay.date } })} hitSlop={8} accessibilityLabel="Añadir turno este día">
                    <Plus size={22} color={colors.teal} />
                  </Pressable>
                </View>
                {selectedDay.holiday && <Text style={[type.small, { color: colors.red }]}>Festivo · {selectedDay.holiday}</Text>}
                {selectedDay.shifts.length === 0 && <Text style={type.small}>{selectedDay.worked ? 'Termina el turno de la noche anterior.' : 'Día libre.'}</Text>}
                {selectedDay.shifts.map((s) => (
                  <ShiftItem key={s.id} shift={s} employer={empById.get(s.employerId)} onPress={() => router.push(`/shift/${s.id}`)} />
                ))}
              </Card>
            )}
          </>
        ) : mode === 'lista' ? (
          <Card style={{ paddingVertical: space.xs }}>
            {days.filter((d) => d.shifts.length).length === 0 && <Text style={[type.small, { paddingVertical: space.md }]}>Sin turnos este mes.</Text>}
            {days.filter((d) => d.shifts.length).map((d) => (
              <View key={d.date} style={{ paddingTop: space.sm }}>
                <Text style={[type.caption, { color: d.overlap ? colors.amberText : colors.textMuted }]}>
                  {dayLabel(d.date).toUpperCase()}{d.overlap ? ' · SOLAPE' : ''}{d.holiday ? ' · FESTIVO' : ''}
                </Text>
                {d.shifts.map((s) => <ShiftItem key={s.id} shift={s} employer={empById.get(s.employerId)} onPress={() => router.push(`/shift/${s.id}`)} />)}
              </View>
            ))}
          </Card>
        ) : (
          <Card style={{ gap: space.md }}>
            <Text style={type.h3}>{free.length} días libres</Text>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
              {free.map((d) => (
                <View key={d.date} style={styles.freeChip}>
                  <Text style={type.smallStrong}>{dayLabel(d.date)}</Text>
                </View>
              ))}
            </View>
          </Card>
        )}

        <View style={{ flexDirection: 'row', gap: space.md }}>
          <Button title="Subir cuadrante" icon={Upload} onPress={upload.open} style={{ flex: 1 }} />
          <Button title="Añadir turno" icon={Plus} variant="secondary" onPress={() => router.push({ pathname: '/shift/edit', params: { date: selected } })} style={{ flex: 1 }} />
        </View>
      </ScrollView>
      {upload.sheet}
    </SafeAreaView>
  );
}

function Stat({ n, label, warn }: { n: number; label: string; warn?: boolean }) {
  return (
    <View style={[styles.stat, warn && { backgroundColor: colors.amberBg, borderColor: colors.amberBg }]}>
      <Text style={[type.kpi, { fontSize: 20 }, warn && { color: colors.amberText }]}>{n}</Text>
      <Text style={type.small}>{label}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  week: { flexDirection: 'row', marginBottom: space.sm },
  cellHead: { width: `${100 / 7}%`, textAlign: 'center' },
  grid: { flexDirection: 'row', flexWrap: 'wrap' },
  cell: { width: `${100 / 7}%`, alignItems: 'center', paddingVertical: 4, minHeight: 52 },
  dayCircle: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  dayNum: { fontFamily: font.semibold, fontSize: 15, color: colors.navy },
  dots: { flexDirection: 'row', gap: 3, height: 8, marginTop: 3 },
  dot: { width: 6, height: 6, borderRadius: 3 },
  stat: { flex: 1, backgroundColor: colors.white, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, padding: space.md, alignItems: 'center' },
  freeChip: { backgroundColor: colors.greenBg, borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 6 },
});
