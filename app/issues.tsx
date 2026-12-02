// «Ver análisis»: lista de incidencias del mes detectadas por el motor de reglas.
import { useState } from 'react';
import { Text } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { CheckCircle2 } from 'lucide-react-native';
import { StackScreen, Chip, EmptyState, ErrorState, Notice, Skeleton } from '@/components/ui';
import { IssueCard, MonthSwitcher } from '@/components/domain';
import { useMonthModel } from '@/lib/queries';
import { currentMonth } from '@/lib/format';
import { type } from '@/theme';

export default function Issues() {
  const params = useLocalSearchParams<{ month?: string }>();
  const [month, setMonth] = useState(params.month ?? currentMonth());
  const [showAll, setShowAll] = useState(false);
  const model = useMonthModel(month);
  const list = showAll ? model.issues : model.openIssues;
  const hidden = model.issues.length - model.openIssues.length;

  return (
    <StackScreen title="Revisión del cuadrante">
      <MonthSwitcher month={month} onChange={setMonth} />
      <Notice>Son posibles incumplimientos: puede haber excepciones (trabajo a turnos, urgencias o pactos). Revísalos con tu empresa o tu representación sindical.</Notice>
      {model.isError ? <ErrorState onRetry={model.refetch} /> : model.isLoading ? <Skeleton height={200} /> : (
        <>
          {hidden > 0 && <Chip label={showAll ? 'Ocultar revisadas' : `Ver también ${hidden} revisada${hidden > 1 ? 's' : ''}`} onPress={() => setShowAll(!showAll)} />}
          {list.length === 0 ? (
            <EmptyState icon={CheckCircle2} title="Todo correcto" text="No vemos incidencias en tus turnos de este mes." />
          ) : list.map((i) => (
            <IssueCard key={i.key} issue={i} onPress={() => router.push({ pathname: '/issue/[key]', params: { key: i.key, month } })} />
          ))}
          {list.length > 0 && <Text style={type.small}>Toca una incidencia para ver los turnos implicados.</Text>}
        </>
      )}
    </StackScreen>
  );
}
