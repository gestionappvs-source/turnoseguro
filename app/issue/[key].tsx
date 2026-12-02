import { Alert, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { AlertTriangle, Check, Info, X } from 'lucide-react-native';
import { StackScreen, Button, Card, IconBubble, Skeleton } from '@/components/ui';
import { ShiftItem } from '@/components/domain';
import { useMonthModel, useSetIssueStatus } from '@/lib/queries';
import { colors, space, type } from '@/theme';

const RULE_HELP: Record<string, string> = {
  solape: 'Dos turnos coinciden en el tiempo. No puedes estar en dos servicios a la vez: avisa a una de las empresas.',
  descanso_jornadas: 'El convenio estatal fija un descanso mínimo de 13 horas entre el fin de una jornada y el inicio de la siguiente (el Estatuto de los Trabajadores, 12 horas).',
  descanso_empresas: 'Con pluriempleo, cada empresa solo ve su cuadrante. Aquí te avisamos de que entre ambas apenas descansas.',
  exceso_horas: 'Superas la jornada de referencia del mes. Las horas de más podrían ser horas extra y deberían pagarse o compensarse.',
  turno_largo: 'El turno supera las 12 horas. Revisa si está pactado y cómo se compensa.',
  sin_descanso_semanal: 'Llevas 7 o más días seguidos trabajando. Revisa cuándo disfrutas el descanso semanal.',
};

export default function IssueDetail() {
  const { key, month } = useLocalSearchParams<{ key: string; month: string }>();
  const model = useMonthModel(month);
  const setStatus = useSetIssueStatus();
  const issue = model.issues.find((i) => i.key === key);
  const empById = new Map(model.employers.map((e) => [e.id, e]));

  if (!issue) return <StackScreen title="Incidencia">{model.isLoading ? <Skeleton height={160} /> : <Text style={type.body}>Esta incidencia ya no aparece: puede que hayas corregido los turnos.</Text>}</StackScreen>;

  const warn = issue.severity === 'aviso';
  const update = async (status: 'abierta' | 'revisada' | 'descartada') => {
    if (!issue.id) return Alert.alert('Un momento', 'Estamos sincronizando tus incidencias. Inténtalo en unos segundos.');
    await setStatus.mutateAsync({ id: issue.id, status });
    router.back();
  };
  const shifts = model.shifts.filter((s) => issue.shiftIds.includes(s.id));

  return (
    <StackScreen title={issue.title}>
      <Card style={{ gap: space.md }}>
        <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
          <IconBubble icon={warn ? AlertTriangle : Info} color={warn ? colors.amber : colors.teal} bg={warn ? colors.amberBg : colors.tealLight} size={48} />
          <Text style={[type.h3, { flex: 1 }]}>{issue.title}</Text>
        </View>
        <Text style={type.body}>{issue.message}</Text>
        <Text style={type.small}>{RULE_HELP[issue.rule]}</Text>
      </Card>
      {shifts.length > 0 && (
        <Card style={{ paddingVertical: space.xs }}>
          {shifts.map((s) => <ShiftItem key={s.id} shift={s} showDay employer={empById.get(s.employerId)} onPress={() => router.push(`/shift/${s.id}`)} />)}
        </Card>
      )}
      {issue.status === 'abierta' ? (
        <>
          <Button title="Marcar como revisada" icon={Check} onPress={() => update('revisada')} loading={setStatus.isPending} />
          <Button title="Descartar" icon={X} variant="secondary" onPress={() => update('descartada')} />
        </>
      ) : (
        <Button title="Volver a abrir" variant="secondary" onPress={() => update('abierta')} />
      )}
    </StackScreen>
  );
}
