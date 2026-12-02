// Revisión de los turnos leídos por la IA. Nada entra en el calendario sin confirmar.
import { useEffect, useMemo, useState } from 'react';
import { Alert, Pressable, Text, TextInput, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { AlertTriangle, CheckCircle2, Plus, Trash2 } from 'lucide-react-native';
import { addDays } from '@engine';
import type { ReviewRow } from '@shared/normalize.ts';
import { normalizeTime } from '@shared/normalize.ts';
import type { ShiftCode } from '@shared/mappers.ts';
import { StackScreen, Button, Card, Chip, ErrorState, IconBubble, Notice, Skeleton, styles as ui } from '@/components/ui';
import { KIND_LABEL } from '@/components/domain';
import { useEmployers, useUpload } from '@/lib/queries';
import { confirmSchedule } from '@/lib/upload';
import { dayLabel, monthLabel } from '@/lib/format';
import { colors, radius, space, type } from '@/theme';

const KINDS: ReviewRow['kind'][] = ['trabajo', 'libre', 'vacaciones', 'baja', 'formacion'];
const timed = (k: ReviewRow['kind']) => k === 'trabajo' || k === 'formacion';

export default function Review() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const upload = useUpload(id);
  const employers = useEmployers();
  const qc = useQueryClient();
  const [rows, setRows] = useState<ReviewRow[] | null>(null);
  const [codes, setCodes] = useState<Record<string, ShiftCode>>({});
  const [editing, setEditing] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [done, setDone] = useState<{ saved: number; issues: number } | null>(null);

  const employer = employers.data?.find((e) => e.id === upload.data?.employer_id);

  useEffect(() => {
    if (upload.data?.ai_result?.rows && rows === null) setRows(upload.data.ai_result.rows as ReviewRow[]);
  }, [upload.data, rows]);

  const unknown = useMemo(() => [...new Set((rows ?? []).filter((r) => r.unknownCode && r.code).map((r) => r.code!))], [rows]);
  const flagged = (rows ?? []).filter((r) => r.needsReview).length;

  const patch = (i: number, p: Partial<ReviewRow>) =>
    setRows((rs) => rs!.map((r, j) => (j === i ? { ...r, ...p, needsReview: false, confidence: 1 } : r)));

  const defineCode = (code: string, def: ShiftCode) => {
    setCodes((c) => ({ ...c, [code]: def }));
    setRows((rs) => rs!.map((r) => r.code === code ? {
      ...r,
      kind: def.kind,
      startTime: timed(def.kind) ? def.start ?? null : null,
      endTime: timed(def.kind) ? def.end ?? null : null,
      unknownCode: false,
      needsReview: false,
    } : r));
  };

  const confirm = async () => {
    if (!rows || !id) return;
    if (unknown.length) return Alert.alert('Faltan códigos', `Indica qué significa ${unknown.join(', ')} para poder guardar.`);
    const bad = rows.findIndex((r) => timed(r.kind) && (!r.startTime || !r.endTime));
    if (bad >= 0) {
      setEditing(bad);
      return Alert.alert('Falta una hora', `Revisa el turno del ${dayLabel(rows[bad].date)}.`);
    }
    setSaving(true);
    try {
      const res = await confirmSchedule(id, rows, codes);
      await qc.invalidateQueries();
      setDone({ saved: res.saved, issues: res.issues.length });
    } catch (e) {
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    } finally {
      setSaving(false);
    }
  };

  if (done) {
    return (
      <StackScreen title="Cuadrante guardado" footer={
        <View style={{ gap: space.sm }}>
          <Button title="Ver calendario" onPress={() => router.replace('/(tabs)/calendar')} />
          <Button title="Ir a inicio" variant="secondary" onPress={() => router.replace('/(tabs)')} />
        </View>
      }>
        <Card style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xxl }}>
          <IconBubble icon={CheckCircle2} size={64} color={colors.green} bg={colors.greenBg} />
          <Text style={type.h2}>{done.saved} días guardados</Text>
          <Text style={[type.body, { textAlign: 'center' }]}>
            {done.issues === 0 ? 'No vemos incidencias en este mes.' : `Hemos detectado ${done.issues} posible${done.issues > 1 ? 's' : ''} incidencia${done.issues > 1 ? 's' : ''}. Revísalas en «Ver análisis».`}
          </Text>
        </Card>
      </StackScreen>
    );
  }

  if (upload.isError) return <StackScreen title="Revisar turnos"><ErrorState onRetry={upload.refetch} /></StackScreen>;
  if (!rows || !upload.data) return <StackScreen title="Revisar turnos"><Skeleton height={60} /><Skeleton height={300} /></StackScreen>;

  const ai = upload.data.ai_result;

  return (
    <StackScreen
      title={`${employer?.name ?? 'Cuadrante'} · ${monthLabel(upload.data.month)}`}
      footer={<Button title={`Confirmar ${rows.length} días`} onPress={confirm} loading={saving} />}
    >
      {ai?.person_found === false && (
        <Notice tone="warn">No hemos encontrado tu nombre en el cuadrante. Comprueba que el nombre de tu perfil coincide o mete los turnos a mano.</Notice>
      )}
      {ai?.notes ? <Notice>{ai.notes}</Notice> : null}
      <Text style={type.body}>
        Revisa los turnos antes de guardarlos.{flagged > 0 ? ` Hay ${flagged} marcados en ámbar que conviene comprobar.` : ''}
      </Text>

      {unknown.map((code) => <DefineCode key={code} code={code} onDefine={(d) => defineCode(code, d)} />)}

      <Card style={{ paddingVertical: space.xs, paddingHorizontal: 0 }}>
        {rows.map((r, i) => (
          <View key={`${r.date}-${i}`}>
            {i > 0 && <View style={ui.divider} />}
            <Pressable
              onPress={() => setEditing(editing === i ? null : i)}
              style={[{ flexDirection: 'row', alignItems: 'center', gap: space.md, padding: space.md, paddingHorizontal: space.lg }, r.needsReview && { backgroundColor: colors.amberBg }]}
              accessibilityRole="button"
              accessibilityHint="Toca para editar"
            >
              <View style={{ width: 92 }}>
                <Text style={type.smallStrong}>{dayLabel(r.date)}</Text>
                {r.code ? <Text style={type.caption}>Código {r.code}</Text> : null}
              </View>
              <Text style={[type.body, { flex: 1 }]}>
                {timed(r.kind) ? (r.startTime && r.endTime ? `${r.startTime}–${r.endTime}` : 'Falta la hora') : KIND_LABEL[r.kind]}
              </Text>
              {r.needsReview && <AlertTriangle size={18} color={colors.amber} />}
            </Pressable>
            {editing === i && (
              <RowEditor
                row={r}
                onChange={(p) => patch(i, p)}
                onDelete={() => { setRows(rows.filter((_, j) => j !== i)); setEditing(null); }}
              />
            )}
          </View>
        ))}
      </Card>
      <Button
        title="Añadir día"
        icon={Plus}
        variant="secondary"
        onPress={() => {
          const last = rows[rows.length - 1]?.date ?? `${upload.data!.month}-01`;
          const date = rows.length ? addDays(last, 1) : last;
          if (!date.startsWith(upload.data!.month)) return;
          setRows([...rows, { date, startTime: null, endTime: null, kind: 'trabajo', location: null, code: null, confidence: 1, unknownCode: false, needsReview: true }]);
          setEditing(rows.length);
        }}
      />
    </StackScreen>
  );
}

function RowEditor({ row, onChange, onDelete }: { row: ReviewRow; onChange: (p: Partial<ReviewRow>) => void; onDelete: () => void }) {
  const [start, setStart] = useState(row.startTime ?? '');
  const [end, setEnd] = useState(row.endTime ?? '');
  return (
    <View style={{ padding: space.lg, paddingTop: 0, gap: space.md, backgroundColor: colors.bg }}>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginTop: space.md }}>
        {KINDS.map((k) => <Chip key={k} label={KIND_LABEL[k]} selected={row.kind === k} onPress={() => onChange({ kind: k })} />)}
      </View>
      {timed(row.kind) && (
        <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
          <TextInput style={[ui.input, { flex: 1 }]} value={start} placeholder="Inicio 22:00" placeholderTextColor={colors.textFaint} keyboardType="numbers-and-punctuation"
            onChangeText={setStart} onBlur={() => { const t = normalizeTime(start); if (t) { setStart(t); onChange({ startTime: t }); } }} accessibilityLabel="Hora de inicio" />
          <Text style={type.small}>a</Text>
          <TextInput style={[ui.input, { flex: 1 }]} value={end} placeholder="Fin 06:00" placeholderTextColor={colors.textFaint} keyboardType="numbers-and-punctuation"
            onChangeText={setEnd} onBlur={() => { const t = normalizeTime(end); if (t) { setEnd(t); onChange({ endTime: t }); } }} accessibilityLabel="Hora de fin" />
        </View>
      )}
      {timed(row.kind) && row.startTime && row.endTime && row.endTime <= row.startTime && (
        <Text style={type.small}>Termina al día siguiente.</Text>
      )}
      <TextInput style={ui.input} defaultValue={row.location ?? ''} placeholder="Servicio o ubicación (opcional)" placeholderTextColor={colors.textFaint}
        onEndEditing={(e) => onChange({ location: e.nativeEvent.text.trim() || null })} />
      <Pressable onPress={onDelete} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }} accessibilityRole="button">
        <Trash2 size={18} color={colors.red} />
        <Text style={[type.smallStrong, { color: colors.red }]}>Quitar este día</Text>
      </Pressable>
    </View>
  );
}

function DefineCode({ code, onDefine }: { code: string; onDefine: (d: ShiftCode) => void }) {
  const [kind, setKind] = useState<ShiftCode['kind']>('trabajo');
  const [start, setStart] = useState('');
  const [end, setEnd] = useState('');
  const save = () => {
    if (timed(kind)) {
      const s = normalizeTime(start);
      const e = normalizeTime(end);
      if (!s || !e) return Alert.alert('Escribe las horas', 'Formato HH:MM, por ejemplo 22:00 y 06:00.');
      onDefine({ kind, start: s, end: e });
    } else onDefine({ kind });
  };
  return (
    <Card style={{ gap: space.md, borderColor: colors.amber }}>
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
        <View style={{ paddingHorizontal: 10, paddingVertical: 4, borderRadius: radius.sm, backgroundColor: colors.amberBg }}>
          <Text style={[type.bodyStrong, { color: colors.amberText }]}>{code}</Text>
        </View>
        <Text style={[type.bodyStrong, { flex: 1 }]}>¿Qué significa este código?</Text>
      </View>
      <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
        {KINDS.map((k) => <Chip key={k} label={KIND_LABEL[k]} selected={kind === k} onPress={() => setKind(k)} />)}
      </View>
      {timed(kind) && (
        <View style={{ flexDirection: 'row', gap: space.md, alignItems: 'center' }}>
          <TextInput style={[ui.input, { flex: 1 }]} value={start} onChangeText={setStart} placeholder="06:00" placeholderTextColor={colors.textFaint} keyboardType="numbers-and-punctuation" />
          <Text style={type.small}>a</Text>
          <TextInput style={[ui.input, { flex: 1 }]} value={end} onChangeText={setEnd} placeholder="14:00" placeholderTextColor={colors.textFaint} keyboardType="numbers-and-punctuation" />
        </View>
      )}
      <Text style={type.small}>Lo guardaremos en la leyenda de la empresa para la próxima vez.</Text>
      <Button title="Aplicar" variant="secondary" onPress={save} />
    </Card>
  );
}
