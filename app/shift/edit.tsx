// Alta y edición manual de turnos (también plan B si la lectura con IA falla).
import { useEffect, useState } from 'react';
import { Alert, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { formatHHMM, localDateKey, localToUtc, addDays } from '@engine';
import type { ShiftRow } from '@shared/mappers.ts';
import { StackScreen, Button, Card, Chip, Field } from '@/components/ui';
import { KIND_LABEL, PickerField } from '@/components/domain';
import { useEmployers, useSaveShift, useShift } from '@/lib/queries';
import { today } from '@/lib/format';
import { space, type } from '@/theme';

const KINDS: ShiftRow['kind'][] = ['trabajo', 'libre', 'vacaciones', 'baja', 'formacion'];
const pad = (n: number) => String(n).padStart(2, '0');
const dateToKey = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const keyToDate = (k: string) => new Date(`${k}T12:00:00`);
const timeToDate = (t: string) => { const [h, m] = t.split(':').map(Number); const d = new Date(); d.setHours(h, m, 0, 0); return d; };
const dateToTime = (d: Date) => `${pad(d.getHours())}:${pad(d.getMinutes())}`;

export default function EditShift() {
  const params = useLocalSearchParams<{ id?: string; date?: string; employerId?: string }>();
  const existing = useShift(params.id);
  const employers = useEmployers();
  const save = useSaveShift();
  const list = employers.data ?? [];

  const [employerId, setEmployerId] = useState<string | null>(params.employerId ?? null);
  const [kind, setKind] = useState<ShiftRow['kind']>('trabajo');
  const [date, setDate] = useState(params.date ?? today());
  const [start, setStart] = useState('22:00');
  const [end, setEnd] = useState('06:00');
  const [location, setLocation] = useState('');

  useEffect(() => {
    if (!employerId && list.length) setEmployerId(list[0].id);
  }, [list, employerId]);

  useEffect(() => {
    const s = existing.data;
    if (!s) return;
    setEmployerId(s.employer_id);
    setKind(s.kind);
    setDate(localDateKey(Date.parse(s.start_at)));
    setStart(formatHHMM(Date.parse(s.start_at)));
    setEnd(formatHHMM(Date.parse(s.end_at)));
    setLocation(s.location ?? '');
  }, [existing.data]);

  const timed = kind === 'trabajo' || kind === 'formacion';

  const submit = async () => {
    if (!employerId) return Alert.alert('Elige la empresa');
    let start_at: number;
    let end_at: number;
    if (timed) {
      if (start === end) return Alert.alert('Revisa las horas', 'El inicio y el fin no pueden ser iguales.');
      start_at = localToUtc(date, start);
      end_at = localToUtc(end <= start ? addDays(date, 1) : date, end);
    } else {
      start_at = localToUtc(date, '00:00');
      end_at = localToUtc(addDays(date, 1), '00:00');
    }
    try {
      await save.mutateAsync({
        id: params.id,
        employer_id: employerId,
        kind,
        start_at: new Date(start_at).toISOString(),
        end_at: new Date(end_at).toISOString(),
        location: location.trim() || null,
      });
      router.back();
    } catch (e) {
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <StackScreen
      title={params.id ? 'Editar turno' : 'Añadir turno'}
      footer={<Button title="Guardar" onPress={submit} loading={save.isPending} />}
    >
      {list.length > 1 && (
        <Card style={{ gap: space.md }}>
          <Text style={type.smallStrong}>Empresa</Text>
          <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {list.map((e) => <Chip key={e.id} label={e.name} color={e.color} selected={employerId === e.id} onPress={() => setEmployerId(e.id)} />)}
          </View>
        </Card>
      )}
      <Card style={{ gap: space.md }}>
        <Text style={type.smallStrong}>Tipo</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {KINDS.map((k) => <Chip key={k} label={KIND_LABEL[k]} selected={kind === k} onPress={() => setKind(k)} />)}
        </View>
      </Card>
      <Card style={{ gap: space.md }}>
        <PickerField label="Día" mode="date" value={keyToDate(date)} onChange={(d) => setDate(dateToKey(d))} />
        {timed && (
          <>
            <View style={{ flexDirection: 'row', gap: space.md }}>
              <PickerField label="Inicio" mode="time" value={timeToDate(start)} onChange={(d) => setStart(dateToTime(d))} />
              <PickerField label="Fin" mode="time" value={timeToDate(end)} onChange={(d) => setEnd(dateToTime(d))} />
            </View>
            {end <= start && <Text style={type.small}>Termina al día siguiente.</Text>}
          </>
        )}
      </Card>
      {timed && <Field label="Servicio o ubicación (opcional)" value={location} onChangeText={setLocation} placeholder="p. ej. Centro comercial Norte" />}
    </StackScreen>
  );
}
