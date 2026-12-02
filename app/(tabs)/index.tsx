import { useCallback, useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { AlertTriangle, CalendarDays, CheckCircle2, ChevronRight, Clock, Euro, ListChecks } from 'lucide-react-native';
import { toShift } from '@shared/mappers.ts';
import { BrandRow, KpiCard, NavyHeader, UploadCTA } from '@/components/brand';
import { Card, EmptyState, ErrorState, IconBubble, OfflineBanner, SectionTitle, Skeleton } from '@/components/ui';
import { useUploadSheet } from '@/components/useUploadSheet';
import { LocationLine } from '@/components/domain';
import { useMonthModel, useNextShift, useProfile } from '@/lib/queries';
import { currentMonth, euros, hours, longDate, relativeDay, timeRange } from '@/lib/format';
import { colors, font, space, type } from '@/theme';

export default function Dashboard() {
  const month = currentMonth();
  const profile = useProfile();
  const model = useMonthModel(month);
  const next = useNextShift();
  const upload = useUploadSheet(month);
  const [refreshing, setRefreshing] = useState(false);

  useFocusEffect(useCallback(() => {
    setStatusBarStyle('light');
    return () => setStatusBarStyle('dark');
  }, []));

  const onRefresh = async () => {
    setRefreshing(true);
    model.refetch();
    await next.refetch();
    setRefreshing(false);
  };

  const name = profile.data?.first_name ?? '';
  const nextShift = next.data ? toShift(next.data) : null;
  const nextEmployer = model.employers.find((e) => e.id === next.data?.employer_id);
  const open = model.openIssues;
  const hasData = model.shifts.length > 0;

  return (
    <View style={{ flex: 1, backgroundColor: colors.bg }}>
      <ScrollView
        contentContainerStyle={{ paddingBottom: space.xxxl }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.white} />}
      >
        {/* 1 · Cabecera */}
        <NavyHeader>
          <BrandRow />
          <Text style={{ fontFamily: font.bold, fontSize: 26, color: colors.white, marginTop: space.xl }} accessibilityRole="header">
            Hola{name ? `, ${name}` : ''}
          </Text>
          <Text style={{ fontFamily: font.regular, fontSize: 15, color: 'rgba(255,255,255,0.75)', marginTop: 2 }}>{longDate()}</Text>
        </NavyHeader>

        {/* 2 · CTA principal */}
        <UploadCTA onPress={upload.open} />
        <OfflineBanner />

        <View style={{ padding: space.lg, gap: space.lg }}>
          {model.isError && !hasData ? (
            <ErrorState onRetry={model.refetch} />
          ) : model.isLoading ? (
            <>
              <Skeleton height={22} width={120} />
              <View style={{ flexDirection: 'row', gap: space.md }}>
                {[0, 1, 2].map((i) => <Skeleton key={i} height={110} style={{ flex: 1 }} width={undefined} />)}
              </View>
              <Skeleton height={84} />
              <Skeleton height={84} />
            </>
          ) : !hasData && !nextShift ? (
            <EmptyState
              icon={CalendarDays}
              title="Aún no hay cuadrante este mes"
              text="Haz una foto o sube el PDF de tu cuadrante y verás aquí tus horas, tu salario estimado y tu próximo turno."
            />
          ) : (
            <>
              {/* 3 · Este mes */}
              <SectionTitle>Este mes</SectionTitle>
              <View style={{ flexDirection: 'row', gap: space.md }}>
                <KpiCard icon={Clock} label="Horas previstas" value={hours(model.total.hours.total)} onPress={() => router.push('/(tabs)/calendar')} />
                <KpiCard icon={Euro} label="Salario estimado" value={euros(model.total.gross)} onPress={() => router.push('/(tabs)/payroll')} />
                <KpiCard icon={ListChecks} label="Turnos" value={String(model.total.hours.shifts)} onPress={() => router.push('/(tabs)/calendar')} />
              </View>

              {/* 4 · Próximo turno */}
              <SectionTitle>Tu próximo turno</SectionTitle>
              {nextShift ? (
                <Card onPress={() => router.push(`/shift/${nextShift.id}`)} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  <IconBubble icon={CalendarDays} size={48} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={type.h3}>{relativeDay(Date.parse(nextShift.start))} · {timeRange(nextShift.start, nextShift.end)}</Text>
                    <Text style={[type.smallStrong, { color: nextEmployer?.color ?? colors.textMuted }]}>{nextEmployer?.name}</Text>
                    <LocationLine text={nextShift.location} />
                  </View>
                  <ChevronRight size={20} color={colors.textFaint} />
                </Card>
              ) : (
                <Card><Text style={type.small}>No tienes turnos próximos. Sube el cuadrante del mes que viene.</Text></Card>
              )}

              {/* 5 · Revisión del cuadrante */}
              <SectionTitle>Revisión del cuadrante</SectionTitle>
              {open.length > 0 ? (
                <Card onPress={() => router.push({ pathname: '/issues', params: { month } })} style={{ flexDirection: 'row', alignItems: 'center', gap: space.md }}>
                  <IconBubble icon={AlertTriangle} color={colors.amber} bg={colors.amberBg} size={48} />
                  <View style={{ flex: 1, gap: 2 }}>
                    <Text style={type.h3}>{open.length === 1 ? '1 posible incidencia' : `${open.length} posibles incidencias`}</Text>
                    <Text style={type.small} numberOfLines={1}>{[...new Set(open.map((i) => i.title))].join(' · ')}</Text>
                    <Text style={[type.smallStrong, { color: colors.teal, marginTop: 4 }]}>Ver análisis</Text>
                  </View>
                  <ChevronRight size={20} color={colors.textFaint} />
                </Card>
              ) : (
                <Card style={{ flexDirection: 'row', alignItems: 'center', gap: space.md, backgroundColor: colors.greenBg, borderColor: colors.greenBg }}>
                  <IconBubble icon={CheckCircle2} color={colors.green} bg={colors.white} size={48} />
                  <View style={{ flex: 1 }}>
                    <Text style={[type.h3, { color: colors.green }]}>Todo correcto</Text>
                    <Text style={type.small}>No vemos incidencias en tu cuadrante de este mes.</Text>
                  </View>
                </Card>
              )}
              {model.missingTable && (
                <Text style={type.small}>No hay tabla salarial cargada para tu convenio y año: el salario puede salir a 0.</Text>
              )}
            </>
          )}
        </View>
      </ScrollView>
      {upload.sheet}
    </View>
  );
}
