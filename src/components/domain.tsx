import { useState } from 'react';
import { Modal, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import DateTimePicker from '@react-native-community/datetimepicker';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertTriangle, Camera, ChevronLeft, ChevronRight, FileText, Image as ImageIcon, Info, MapPin } from 'lucide-react-native';
import { addMonths, formatHHMM, type Shift } from '@engine';
import type { EmployerRow } from '@shared/mappers.ts';
import { colors, radius, space, type } from '@/theme';
import { monthLabel, relativeDay } from '@/lib/format';
import type { Source } from '@/lib/upload';
import type { IssueView } from '@/lib/queries';
import { Card, Dot, IconBubble } from './ui';

export function MonthSwitcher({ month, onChange }: { month: string; onChange: (m: string) => void }) {
  return (
    <View style={styles.switcher}>
      <Pressable onPress={() => onChange(addMonths(month, -1))} hitSlop={12} accessibilityLabel="Mes anterior" accessibilityRole="button">
        <ChevronLeft size={24} color={colors.navy} />
      </Pressable>
      <Text style={[type.h3, { minWidth: 160, textAlign: 'center' }]} accessibilityLiveRegion="polite">{monthLabel(month)}</Text>
      <Pressable onPress={() => onChange(addMonths(month, 1))} hitSlop={12} accessibilityLabel="Mes siguiente" accessibilityRole="button">
        <ChevronRight size={24} color={colors.navy} />
      </Pressable>
    </View>
  );
}

export const KIND_LABEL: Record<Shift['kind'], string> = {
  trabajo: 'Trabajo',
  libre: 'Libre',
  vacaciones: 'Vacaciones',
  baja: 'Baja',
  formacion: 'Formación',
};

export function ShiftItem({ shift, employer, onPress, showDay }: { shift: Shift; employer?: EmployerRow; onPress?: () => void; showDay?: boolean }) {
  const start = Date.parse(shift.start);
  const isWork = shift.kind === 'trabajo' || shift.kind === 'formacion';
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [styles.shift, pressed && { opacity: 0.8 }]} accessibilityRole="button">
      <View style={[styles.bar, { backgroundColor: employer?.color ?? colors.textFaint }]} />
      <View style={{ flex: 1, gap: 2 }}>
        <Text style={type.bodyStrong}>
          {showDay ? `${relativeDay(start)} · ` : ''}
          {isWork ? `${formatHHMM(start)}–${formatHHMM(Date.parse(shift.end))}` : KIND_LABEL[shift.kind]}
        </Text>
        <Text style={type.small} numberOfLines={1}>
          {[employer?.name, shift.location, shift.kind === 'formacion' ? 'Formación' : null].filter(Boolean).join(' · ')}
        </Text>
      </View>
      <ChevronRight size={18} color={colors.textFaint} />
    </Pressable>
  );
}

export function IssueCard({ issue, onPress }: { issue: IssueView; onPress?: () => void }) {
  const warn = issue.severity === 'aviso';
  return (
    <Card onPress={onPress} style={{ flexDirection: 'row', gap: space.md, opacity: issue.status === 'abierta' ? 1 : 0.6 }}>
      <IconBubble icon={warn ? AlertTriangle : Info} color={warn ? colors.amber : colors.teal} bg={warn ? colors.amberBg : colors.tealLight} />
      <View style={{ flex: 1, gap: 4 }}>
        <Text style={type.bodyStrong}>{issue.title}</Text>
        <Text style={type.small}>{issue.message}</Text>
        {issue.status !== 'abierta' && <Text style={type.caption}>{issue.status === 'revisada' ? 'REVISADA' : 'DESCARTADA'}</Text>}
      </View>
    </Card>
  );
}

export function EmployerLegend({ employers }: { employers: EmployerRow[] }) {
  return (
    <View style={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.md }}>
      {employers.map((e) => (
        <View key={e.id} style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
          <Dot color={e.color} size={10} />
          <Text style={type.small}>{e.name}</Text>
        </View>
      ))}
      <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
        <Dot color={colors.amber} size={10} />
        <Text style={type.small}>Solape</Text>
      </View>
    </View>
  );
}

export function LocationLine({ text }: { text?: string | null }) {
  if (!text) return null;
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: 6 }}>
      <MapPin size={14} color={colors.textMuted} />
      <Text style={type.small} numberOfLines={1}>{text}</Text>
    </View>
  );
}

/** Hoja de acciones para subir: hacer foto / galería / PDF o archivo. */
export function SourceSheet({ visible, onClose, onPick }: { visible: boolean; onClose: () => void; onPick: (s: Source) => void }) {
  const insets = useSafeAreaInsets();
  const opts: { s: Source; label: string; icon: typeof Camera }[] = [
    { s: 'camera', label: 'Hacer foto', icon: Camera },
    { s: 'gallery', label: 'Elegir de galería', icon: ImageIcon },
    { s: 'file', label: 'Elegir PDF o archivo', icon: FileText },
  ];
  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <Pressable style={styles.backdrop} onPress={onClose} accessibilityLabel="Cerrar" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + space.lg }]}>
        <View style={styles.grabber} />
        <Text style={[type.h3, { marginBottom: space.sm }]}>Subir cuadrante</Text>
        {opts.map((o) => (
          <Pressable
            key={o.s}
            onPress={() => { onClose(); onPick(o.s); }}
            style={({ pressed }) => [styles.sheetRow, pressed && { backgroundColor: colors.bg }]}
            accessibilityRole="button"
          >
            <IconBubble icon={o.icon} />
            <Text style={type.bodyStrong}>{o.label}</Text>
          </Pressable>
        ))}
        <Pressable onPress={onClose} style={[styles.sheetRow, { justifyContent: 'center' }]} accessibilityRole="button">
          <Text style={[type.bodyStrong, { color: colors.textMuted }]}>Cancelar</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

/** Selector de fecha u hora nativo, con botón visible en ambas plataformas. */
export function PickerField({ label, value, mode, onChange }: { label: string; value: Date; mode: 'date' | 'time'; onChange: (d: Date) => void }) {
  const [open, setOpen] = useState(false);
  const pad = (n: number) => String(n).padStart(2, '0');
  const text = mode === 'time'
    ? `${pad(value.getHours())}:${pad(value.getMinutes())}`
    : `${pad(value.getDate())}/${pad(value.getMonth() + 1)}/${value.getFullYear()}`;
  return (
    <View style={{ flex: 1, gap: 6 }}>
      <Text style={type.smallStrong}>{label}</Text>
      <Pressable onPress={() => setOpen(true)} style={styles.pickerBtn} accessibilityRole="button" accessibilityLabel={`${label}: ${text}`}>
        <Text style={type.body}>{text}</Text>
      </Pressable>
      {open && (
        <DateTimePicker
          value={value}
          mode={mode}
          is24Hour
          locale="es-ES"
          minuteInterval={mode === 'time' ? 5 : undefined}
          display={Platform.OS === 'ios' ? 'spinner' : 'default'}
          onChange={(e, d) => {
            if (Platform.OS === 'android') setOpen(false);
            if (e.type === 'set' && d) onChange(d);
            if (e.type === 'dismissed') setOpen(false);
          }}
        />
      )}
      {open && Platform.OS === 'ios' && (
        <Text style={[type.smallStrong, { color: colors.teal, textAlign: 'right' }]} onPress={() => setOpen(false)}>Listo</Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  switcher: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: space.md },
  shift: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md },
  bar: { width: 4, alignSelf: 'stretch', borderRadius: 2 },
  backdrop: { flex: 1, backgroundColor: 'rgba(11,37,69,0.4)' },
  sheet: {
    backgroundColor: colors.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: space.xl,
    gap: space.xs,
  },
  grabber: { alignSelf: 'center', width: 40, height: 4, borderRadius: 2, backgroundColor: colors.border, marginBottom: space.md },
  sheetRow: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderRadius: radius.md },
  pickerBtn: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    paddingHorizontal: space.lg,
    justifyContent: 'center',
  },
});
