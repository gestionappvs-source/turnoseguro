import { useState } from 'react';
import { Pressable, Text, TextInput, View } from 'react-native';
import { Plus, Trash2 } from 'lucide-react-native';
import type { EmployerRow, ShiftCode } from '@shared/mappers.ts';
import { normalizeTime } from '@shared/normalize.ts';
import { colors, employerPalette, radius, space, type } from '@/theme';
import type { EmployerInput } from '@/lib/queries';
import { Card, Chip, Field, ToggleRow, styles as ui } from './ui';
import { PickerField } from './domain';

const CONTRACTS = [
  { v: 'indefinido', label: 'Indefinido' },
  { v: 'temporal', label: 'Temporal' },
  { v: 'fijo_discontinuo', label: 'Fijo discontinuo' },
];

const toNum = (s: string) => {
  const n = Number(s.replace(',', '.'));
  return Number.isFinite(n) ? n : NaN;
};

export interface EmployerFormValue extends EmployerInput {}

export function emptyEmployer(color: string, agreementId: string | null): EmployerFormValue {
  return {
    name: '',
    color,
    agreement_id: agreementId,
    category: 'vigilante',
    contract_type: 'indefinido',
    jornada_pct: 100,
    seniority_date: null,
    armed: false,
    fixed_extras: [],
    overrides: {},
    shift_codes: {
      M: { start: '06:00', end: '14:00', kind: 'trabajo' },
      T: { start: '14:00', end: '22:00', kind: 'trabajo' },
      N: { start: '22:00', end: '06:00', kind: 'trabajo' },
      L: { kind: 'libre' },
      V: { kind: 'vacaciones' },
    },
  };
}

export function fromRow(r: EmployerRow): EmployerFormValue {
  const { user_id: _u, active: _a, ...rest } = r;
  return rest;
}

export function validateEmployer(v: EmployerFormValue): string | null {
  if (!v.name.trim()) return 'Escribe el nombre de la empresa.';
  if (!(v.jornada_pct > 0 && v.jornada_pct <= 100)) return 'La jornada debe estar entre 1 y 100 %.';
  for (const [code, c] of Object.entries(v.shift_codes)) {
    if ((c.kind === 'trabajo' || c.kind === 'formacion') && (!normalizeTime(c.start) || !normalizeTime(c.end))) {
      return `El código «${code}» necesita hora de inicio y fin (HH:MM).`;
    }
  }
  return null;
}

/** Formulario de empresa: datos de contrato, pluses propios y leyenda de códigos de turno. */
export function EmployerForm({ value, onChange, agreements }: {
  value: EmployerFormValue;
  onChange: (v: EmployerFormValue) => void;
  agreements: { id: string; name: string }[];
}) {
  const set = <K extends keyof EmployerFormValue>(k: K, v: EmployerFormValue[K]) => onChange({ ...value, [k]: v });
  const [pctText, setPctText] = useState(String(value.jornada_pct));
  const [baseText, setBaseText] = useState(value.overrides?.baseMonthly ? String(value.overrides.baseMonthly) : '');
  const full = Number(value.jornada_pct) === 100;

  return (
    <View style={{ gap: space.lg }}>
      <Card style={{ gap: space.lg }}>
        <Field label="Nombre de la empresa" value={value.name} onChangeText={(t) => set('name', t)} placeholder="p. ej. Securitas" maxLength={80} />
        <View style={{ gap: 6 }}>
          <Text style={type.smallStrong}>Color en el calendario</Text>
          <View style={{ flexDirection: 'row', gap: space.md }}>
            {employerPalette.map((c) => (
              <Pressable
                key={c}
                onPress={() => set('color', c)}
                accessibilityRole="button"
                accessibilityLabel={`Color ${c}`}
                accessibilityState={{ selected: value.color === c }}
                style={{ width: 34, height: 34, borderRadius: 17, backgroundColor: c, borderWidth: 3, borderColor: value.color === c ? colors.navy : 'transparent' }}
              />
            ))}
          </View>
        </View>
        {agreements.length > 0 && (
          <View style={{ gap: 6 }}>
            <Text style={type.smallStrong}>Convenio</Text>
            {agreements.map((a) => (
              <Chip key={a.id} label={a.name} selected={value.agreement_id === a.id} onPress={() => set('agreement_id', a.id)} />
            ))}
          </View>
        )}
        <View style={{ gap: 6 }}>
          <Text style={type.smallStrong}>Categoría</Text>
          <View style={{ flexDirection: 'row', gap: space.sm }}>
            <Chip label="Vigilante de seguridad" selected />
          </View>
          <Text style={type.small}>Escoltas, explosivos y otras categorías llegarán más adelante.</Text>
        </View>
        <ToggleRow label="Servicio armado" value={value.armed} onChange={(v) => set('armed', v)} hint="Cambia el plus de peligrosidad" />
      </Card>

      <Card style={{ gap: space.lg }}>
        <Text style={type.h3}>Contrato</Text>
        <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {CONTRACTS.map((c) => (
            <Chip key={c.v} label={c.label} selected={value.contract_type === c.v} onPress={() => set('contract_type', c.v)} />
          ))}
        </View>
        <ToggleRow
          label="Jornada completa"
          value={full}
          onChange={(v) => { set('jornada_pct', v ? 100 : 50); setPctText(v ? '100' : '50'); }}
        />
        {!full && (
          <Field
            label="Porcentaje de jornada"
            keyboardType="decimal-pad"
            value={pctText}
            onChangeText={(t) => { setPctText(t); const n = toNum(t); if (!Number.isNaN(n)) set('jornada_pct', n); }}
            hint="p. ej. 50 si trabajas media jornada"
          />
        )}
        <PickerField
          label="Fecha de antigüedad"
          mode="date"
          value={value.seniority_date ? new Date(`${value.seniority_date}T12:00:00`) : new Date()}
          onChange={(d) => set('seniority_date', `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`)}
        />
      </Card>

      <Card style={{ gap: space.md }}>
        <Text style={type.h3}>Importes propios</Text>
        <Text style={type.small}>Rellena solo si tu empresa paga distinto del convenio estatal (convenio propio o pluses de servicio).</Text>
        <Field
          label="Salario base mensual (opcional)"
          keyboardType="decimal-pad"
          placeholder="Según convenio"
          value={baseText}
          onChangeText={(t) => {
            setBaseText(t);
            const n = toNum(t);
            const { baseMonthly: _b, ...rest } = value.overrides ?? {};
            set('overrides', t.trim() && !Number.isNaN(n) ? { ...rest, baseMonthly: n } : rest);
          }}
        />
        {value.fixed_extras.map((fx, i) => (
          <View key={i} style={{ flexDirection: 'row', gap: space.sm, alignItems: 'center' }}>
            <TextInput
              style={[ui.input, { flex: 2 }]}
              placeholder="Concepto"
              placeholderTextColor={colors.textFaint}
              value={fx.concept}
              onChangeText={(t) => set('fixed_extras', value.fixed_extras.map((f, j) => (j === i ? { ...f, concept: t } : f)))}
            />
            <TextInput
              style={[ui.input, { flex: 1 }]}
              placeholder="€/mes"
              keyboardType="decimal-pad"
              placeholderTextColor={colors.textFaint}
              defaultValue={fx.amount ? String(fx.amount).replace('.', ',') : ''}
              onChangeText={(t) => set('fixed_extras', value.fixed_extras.map((f, j) => (j === i ? { ...f, amount: toNum(t) || 0 } : f)))}
            />
            <Pressable onPress={() => set('fixed_extras', value.fixed_extras.filter((_, j) => j !== i))} hitSlop={8} accessibilityLabel="Quitar plus">
              <Trash2 size={20} color={colors.red} />
            </Pressable>
          </View>
        ))}
        <Chip label="+ Añadir plus fijo" onPress={() => set('fixed_extras', [...value.fixed_extras, { concept: '', amount: 0 }])} />
      </Card>

      <ShiftCodesEditor codes={value.shift_codes} onChange={(c) => set('shift_codes', c)} />
    </View>
  );
}

const KINDS: ShiftCode['kind'][] = ['trabajo', 'libre', 'vacaciones', 'baja', 'formacion'];
const KIND_SHORT: Record<ShiftCode['kind'], string> = { trabajo: 'Trabajo', libre: 'Libre', vacaciones: 'Vacac.', baja: 'Baja', formacion: 'Formac.' };

export function ShiftCodesEditor({ codes, onChange }: { codes: Record<string, ShiftCode>; onChange: (c: Record<string, ShiftCode>) => void }) {
  const entries = Object.entries(codes);
  const [newCode, setNewCode] = useState('');
  const update = (code: string, patch: Partial<ShiftCode>) => onChange({ ...codes, [code]: { ...codes[code], ...patch } });
  return (
    <Card style={{ gap: space.md }}>
      <Text style={type.h3}>Leyenda de turnos</Text>
      <Text style={type.small}>Los códigos que usa esta empresa en el cuadrante. Ayudan a la IA a leerlo bien.</Text>
      {entries.map(([code, c]) => {
        const timed = c.kind === 'trabajo' || c.kind === 'formacion';
        return (
          <View key={code} style={{ gap: space.sm, paddingBottom: space.sm, borderBottomWidth: 1, borderBottomColor: colors.border }}>
            <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
              <View style={{ minWidth: 40, paddingVertical: 6, borderRadius: radius.sm, backgroundColor: colors.tealLight, alignItems: 'center' }}>
                <Text style={[type.bodyStrong, { color: colors.tealDark }]}>{code}</Text>
              </View>
              {timed && (
                <>
                  <TextInput style={[ui.input, { flex: 1, minHeight: 42 }]} value={c.start ?? ''} placeholder="06:00" placeholderTextColor={colors.textFaint}
                    onChangeText={(t) => update(code, { start: t })} onBlur={() => update(code, { start: normalizeTime(c.start) ?? c.start })} accessibilityLabel={`Inicio ${code}`} />
                  <Text style={type.small}>a</Text>
                  <TextInput style={[ui.input, { flex: 1, minHeight: 42 }]} value={c.end ?? ''} placeholder="14:00" placeholderTextColor={colors.textFaint}
                    onChangeText={(t) => update(code, { end: t })} onBlur={() => update(code, { end: normalizeTime(c.end) ?? c.end })} accessibilityLabel={`Fin ${code}`} />
                </>
              )}
              {!timed && <View style={{ flex: 1 }} />}
              <Pressable onPress={() => { const { [code]: _x, ...rest } = codes; onChange(rest); }} hitSlop={8} accessibilityLabel={`Quitar código ${code}`}>
                <Trash2 size={18} color={colors.textFaint} />
              </Pressable>
            </View>
            <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: 6 }}>
              {KINDS.map((k) => (
                <Chip key={k} label={KIND_SHORT[k]} selected={c.kind === k} onPress={() => update(code, { kind: k })} />
              ))}
            </View>
          </View>
        );
      })}
      <View style={{ flexDirection: 'row', gap: space.sm }}>
        <TextInput
          style={[ui.input, { flex: 1 }]}
          placeholder="Nuevo código (p. ej. T2)"
          placeholderTextColor={colors.textFaint}
          autoCapitalize="characters"
          maxLength={6}
          value={newCode}
          onChangeText={setNewCode}
        />
        <Pressable
          onPress={() => {
            const c = newCode.trim().toUpperCase();
            if (!c || codes[c]) return;
            onChange({ ...codes, [c]: { kind: 'trabajo', start: '', end: '' } });
            setNewCode('');
          }}
          style={[ui.button, { backgroundColor: colors.tealLight, borderColor: colors.tealLight, paddingHorizontal: space.lg }]}
          accessibilityLabel="Añadir código"
        >
          <Plus size={20} color={colors.tealDark} />
        </Pressable>
      </View>
    </Card>
  );
}
