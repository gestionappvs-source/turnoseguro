import { useState } from 'react';
import { RefreshControl, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { Wallet } from 'lucide-react-native';
import type { PayrollEstimate } from '@engine';
import { Card, Dot, EmptyState, ErrorState, Notice, OfflineBanner, Skeleton } from '@/components/ui';
import { MonthSwitcher } from '@/components/domain';
import { useMonthModel, useProfile } from '@/lib/queries';
import { currentMonth, euros, hours, num } from '@/lib/format';
import { colors, font, space, type } from '@/theme';

export default function PayrollScreen() {
  const [month, setMonth] = useState(currentMonth());
  const model = useMonthModel(month);
  const profile = useProfile();
  const many = model.estimates.length > 1;

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <OfflineBanner />
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 48 }} refreshControl={<RefreshControl refreshing={false} onRefresh={model.refetch} />}>
        <MonthSwitcher month={month} onChange={setMonth} />
        <Notice tone="warn">Estimación orientativa: no sustituye a tu nómina ni a asesoramiento laboral.</Notice>

        {model.isError && !model.estimates.length ? (
          <ErrorState onRetry={model.refetch} />
        ) : model.isLoading ? (
          <>
            <Skeleton height={140} />
            <Skeleton height={260} />
          </>
        ) : model.estimates.length === 0 ? (
          <EmptyState icon={Wallet} title="Sin datos de nómina" text="Añade una empresa con su convenio en Perfil para calcular tu salario estimado." />
        ) : (
          <>
            <Card style={{ backgroundColor: colors.navy, borderColor: colors.navy, gap: space.md }}>
              <Text style={[type.small, { color: 'rgba(255,255,255,0.75)' }]}>{many ? 'Total de tus empresas' : model.estimates[0] && model.employers[0]?.name}</Text>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-end' }}>
                <View>
                  <Text style={[type.caption, { color: 'rgba(255,255,255,0.7)' }]}>BRUTO ESTIMADO</Text>
                  <Text style={{ fontFamily: font.bold, fontSize: 32, color: colors.white }}>{euros(model.total.gross, 2)}</Text>
                </View>
                <View style={{ alignItems: 'flex-end' }}>
                  <Text style={[type.caption, { color: 'rgba(255,255,255,0.7)' }]}>NETO APROX.</Text>
                  <Text style={{ fontFamily: font.bold, fontSize: 20, color: colors.teal }}>{euros(model.total.net, 2)}</Text>
                </View>
              </View>
              <Text style={[type.small, { color: 'rgba(255,255,255,0.75)' }]}>
                {hours(model.total.hours.total)} · {hours(model.total.hours.night)} nocturnas · {hours(model.total.hours.weekendHoliday)} fin de semana/festivo
              </Text>
            </Card>

            {model.estimates.map((e) => {
              const emp = model.employers.find((x) => x.id === e.employerId);
              return <EmployerBreakdown key={e.employerId} estimate={e} name={emp?.name ?? ''} color={emp?.color ?? colors.teal} onEdit={() => router.push(`/employer/${e.employerId}`)} />;
            })}

            <Text style={type.small}>
              Neto calculado con Seguridad Social {num(Number(profile.data?.ss_pct ?? 6.5), 2)} % e IRPF {num(Number(profile.data?.irpf_pct ?? 10), 2)} %.{' '}
              <Text style={{ color: colors.teal }} onPress={() => router.push('/settings/personal')}>Ajustar IRPF</Text>
            </Text>
          </>
        )}
      </ScrollView>
    </SafeAreaView>
  );
}

function EmployerBreakdown({ estimate: e, name, color, onEdit }: { estimate: PayrollEstimate; name: string; color: string; onEdit: () => void }) {
  return (
    <Card style={{ gap: space.sm }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <Dot color={color} size={10} />
        <Text style={[type.h3, { flex: 1 }]}>{name}</Text>
        <Text style={[type.smallStrong, { color: colors.teal }]} onPress={onEdit}>Editar importes</Text>
      </View>
      <Text style={type.small}>
        {hours(e.hours.total)} de {hours(e.hours.reference)} de referencia{e.hours.extra > 0 ? ` · ${hours(e.hours.extra)} extra` : ''}
      </Text>
      <View style={{ height: 1, backgroundColor: colors.border, marginVertical: space.xs }} />
      {e.lines.filter((l) => !l.info).map((l) => (
        <Line key={l.concept} concept={l.concept} detail={l.units !== undefined && l.price !== undefined ? `${num(l.units, l.units % 1 ? 2 : 0)} × ${euros(l.price, 2)}` : undefined} amount={l.amount} />
      ))}
      <View style={{ height: 1, backgroundColor: colors.border, marginVertical: space.xs }} />
      <Line concept="Bruto" amount={e.gross} strong />
      <Line concept="Seguridad Social" amount={-e.socialSecurity} />
      <Line concept="IRPF" amount={-e.irpf} />
      <Line concept="Neto aproximado" amount={e.net} strong />
      {e.lines.filter((l) => l.info).map((l) => (
        <Text key={l.concept} style={[type.small, { marginTop: space.xs }]}>{l.concept}: {euros(l.amount, 2)}/mes</Text>
      ))}
    </Card>
  );
}

function Line({ concept, detail, amount, strong }: { concept: string; detail?: string; amount: number; strong?: boolean }) {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', paddingVertical: 3 }}>
      <View style={{ flex: 1 }}>
        <Text style={strong ? type.bodyStrong : type.body}>{concept}</Text>
        {detail ? <Text style={type.small}>{detail}</Text> : null}
      </View>
      <Text style={[strong ? type.bodyStrong : type.body, amount < 0 && { color: colors.textMuted }]}>{euros(amount, 2)}</Text>
    </View>
  );
}
