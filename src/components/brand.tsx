import type { ReactNode } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { Camera, ChevronRight, FileText, type LucideIcon } from 'lucide-react-native';
import { colors, font, radius, shadow, space, type } from '@/theme';

export function ShieldLogo({ size = 28 }: { size?: number }) {
  return (
    <Svg width={size} height={size} viewBox="0 0 1024 1024" accessibilityLabel="Turno Seguro">
      <Path d="M512 150 L790 250 V500 C790 680 670 800 512 870 C354 800 234 680 234 500 V250 Z" fill={colors.teal} />
      <Path d="M392 505 L476 590 L640 420" fill="none" stroke="#fff" strokeWidth={64} strokeLinecap="round" strokeLinejoin="round" />
    </Svg>
  );
}

/** Cabecera azul marino con curva turquesa decorativa (respeta notch / Dynamic Island). */
export function NavyHeader({ children, extraBottom = 56 }: { children: ReactNode; extraBottom?: number }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[styles.header, { paddingTop: insets.top + space.md, paddingBottom: extraBottom }]}>
      <Svg style={StyleSheet.absoluteFill} viewBox="0 0 400 220" preserveAspectRatio="none" pointerEvents="none">
        <Path d="M0 170 C110 120 230 230 400 150 L400 220 L0 220 Z" fill={colors.teal} opacity={0.18} />
        <Path d="M180 0 C260 40 300 110 400 90 L400 0 Z" fill={colors.teal} opacity={0.12} />
      </Svg>
      {children}
    </View>
  );
}

export function BrandRow() {
  return (
    <View style={{ flexDirection: 'row', alignItems: 'center', gap: space.sm }}>
      <ShieldLogo size={30} />
      <Text style={{ fontFamily: font.bold, fontSize: 17, color: colors.white }}>Turno Seguro</Text>
    </View>
  );
}

/** CTA principal «Subir cuadrante», superpuesta a la cabecera. */
export function UploadCTA({ onPress }: { onPress: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel="Subir cuadrante. Foto o PDF, lo organizamos por ti"
      style={({ pressed }) => [styles.cta, pressed && { transform: [{ scale: 0.99 }], opacity: 0.95 }]}
    >
      <View style={styles.ctaIcon}>
        <Camera size={20} color={colors.white} />
        <FileText size={16} color={colors.white} style={{ position: 'absolute', right: 6, bottom: 6 }} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={{ fontFamily: font.bold, fontSize: 18, color: colors.white }}>Subir cuadrante</Text>
        <Text style={{ fontFamily: font.regular, fontSize: 13, color: 'rgba(255,255,255,0.88)' }}>Foto o PDF · lo organizamos por ti</Text>
      </View>
      <ChevronRight size={22} color={colors.white} />
    </Pressable>
  );
}

export function KpiCard({ icon: Icon, label, value, onPress }: { icon: LucideIcon; label: string; value: string; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={`${label}: ${value}`}
      style={({ pressed }) => [styles.kpi, pressed && { opacity: 0.85 }]}
    >
      <View style={styles.kpiIcon}><Icon size={18} color={colors.teal} /></View>
      <Text style={type.kpi} numberOfLines={1} adjustsFontSizeToFit>{value}</Text>
      <Text style={type.small} numberOfLines={2}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  header: {
    backgroundColor: colors.navy,
    paddingHorizontal: space.xl,
    overflow: 'hidden',
    borderBottomLeftRadius: 28,
    borderBottomRightRadius: 28,
  },
  cta: {
    marginTop: -40,
    marginHorizontal: space.lg,
    backgroundColor: colors.teal,
    borderRadius: radius.cta,
    padding: space.lg,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    ...shadow.cta,
  },
  ctaIcon: {
    width: 52,
    height: 52,
    borderRadius: radius.lg,
    backgroundColor: 'rgba(255,255,255,0.18)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  kpi: {
    flex: 1,
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.md,
    gap: 6,
    ...shadow.card,
  },
  kpiIcon: {
    width: 32,
    height: 32,
    borderRadius: radius.sm,
    backgroundColor: colors.tealLight,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
