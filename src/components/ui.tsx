import { useEffect, useRef, type ReactNode } from 'react';
import {
  ActivityIndicator,
  Animated,
  Pressable,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  View,
  type StyleProp,
  type TextInputProps,
  type ViewStyle,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { ChevronLeft, ChevronRight, CloudOff, RefreshCw, type LucideIcon } from 'lucide-react-native';
import { router } from 'expo-router';
import { useNetInfo } from '@react-native-community/netinfo';
import { colors, font, radius, shadow, space, type } from '@/theme';

export function Card({ children, style, onPress }: { children: ReactNode; style?: StyleProp<ViewStyle>; onPress?: () => void }) {
  if (onPress) {
    return (
      <Pressable onPress={onPress} style={({ pressed }) => [styles.card, style, pressed && { opacity: 0.85 }]} accessibilityRole="button">
        {children}
      </Pressable>
    );
  }
  return <View style={[styles.card, style]}>{children}</View>;
}

export function IconBubble({ icon: Icon, color = colors.teal, bg = colors.tealLight, size = 40 }: { icon: LucideIcon; color?: string; bg?: string; size?: number }) {
  return (
    <View style={{ width: size, height: size, borderRadius: radius.md, backgroundColor: bg, alignItems: 'center', justifyContent: 'center' }}>
      <Icon size={size * 0.5} color={color} strokeWidth={2} />
    </View>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger';
export function Button({
  title, onPress, variant = 'primary', loading, disabled, icon: Icon, style,
}: { title: string; onPress: () => void; variant?: Variant; loading?: boolean; disabled?: boolean; icon?: LucideIcon; style?: StyleProp<ViewStyle> }) {
  const v = {
    primary: { bg: colors.teal, fg: colors.white, border: colors.teal },
    secondary: { bg: colors.white, fg: colors.navy, border: colors.border },
    ghost: { bg: 'transparent', fg: colors.teal, border: 'transparent' },
    danger: { bg: colors.white, fg: colors.red, border: colors.redBg },
  }[variant];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || loading, busy: loading }}
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: v.bg, borderColor: v.border },
        (disabled || loading) && { opacity: 0.5 },
        pressed && { opacity: 0.8 },
        style,
      ]}
    >
      {loading ? <ActivityIndicator color={v.fg} /> : (
        <>
          {Icon && <Icon size={18} color={v.fg} />}
          <Text style={[styles.buttonText, { color: v.fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Field({ label, error, hint, ...props }: TextInputProps & { label: string; error?: string | null; hint?: string }) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={type.smallStrong}>{label}</Text>
      <TextInput
        placeholderTextColor={colors.textFaint}
        style={[styles.input, error ? { borderColor: colors.red } : null]}
        accessibilityLabel={label}
        {...props}
      />
      {error ? <Text style={[type.small, { color: colors.red }]}>{error}</Text> : hint ? <Text style={type.small}>{hint}</Text> : null}
    </View>
  );
}

export function SectionTitle({ children, action, onAction }: { children: ReactNode; action?: string; onAction?: () => void }) {
  return (
    <View style={styles.sectionRow}>
      <Text style={type.h3} accessibilityRole="header">{children}</Text>
      {action && <Text style={[type.smallStrong, { color: colors.teal }]} onPress={onAction}>{action}</Text>}
    </View>
  );
}

export function Row({ label, value, onPress, icon: Icon, danger, right }: { label: string; value?: string; onPress?: () => void; icon?: LucideIcon; danger?: boolean; right?: ReactNode }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [styles.row, pressed && { backgroundColor: colors.bg }]} accessibilityRole={onPress ? 'button' : undefined}>
      {Icon && <Icon size={20} color={danger ? colors.red : colors.teal} />}
      <Text style={[type.body, { flex: 1 }, danger && { color: colors.red }]}>{label}</Text>
      {value ? <Text style={type.small}>{value}</Text> : null}
      {right}
      {onPress && !right ? <ChevronRight size={18} color={colors.textFaint} /> : null}
    </Pressable>
  );
}

export function ToggleRow({ label, value, onChange, hint }: { label: string; value: boolean; onChange: (v: boolean) => void; hint?: string }) {
  return (
    <View style={[styles.row, { alignItems: 'center' }]}>
      <View style={{ flex: 1 }}>
        <Text style={type.body}>{label}</Text>
        {hint ? <Text style={type.small}>{hint}</Text> : null}
      </View>
      <Switch value={value} onValueChange={onChange} trackColor={{ true: colors.teal, false: colors.border }} accessibilityLabel={label} />
    </View>
  );
}

export function Chip({ label, selected, onPress, color }: { label: string; selected?: boolean; onPress?: () => void; color?: string }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={[styles.chip, selected && { backgroundColor: colors.navy, borderColor: colors.navy }]}
    >
      {color && <View style={[styles.dot, { backgroundColor: color }]} />}
      <Text style={[type.smallStrong, selected && { color: colors.white }]}>{label}</Text>
    </Pressable>
  );
}

export const Dot = ({ color, size = 8 }: { color: string; size?: number }) => (
  <View style={{ width: size, height: size, borderRadius: size / 2, backgroundColor: color }} />
);

/** Pantalla apilada con cabecera simple (título + volver). */
export function StackScreen({ title, children, scroll = true, footer, right }: { title: string; children: ReactNode; scroll?: boolean; footer?: ReactNode; right?: ReactNode }) {
  const Body = scroll ? ScrollView : View;
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top', 'left', 'right']}>
      <View style={styles.stackHeader}>
        <Pressable onPress={() => (router.canGoBack() ? router.back() : router.replace('/'))} hitSlop={12} accessibilityLabel="Volver" accessibilityRole="button">
          <ChevronLeft size={26} color={colors.navy} />
        </Pressable>
        <Text style={[type.h3, { flex: 1 }]} numberOfLines={1} accessibilityRole="header">{title}</Text>
        {right}
      </View>
      <OfflineBanner />
      <Body style={{ flex: 1 }} contentContainerStyle={scroll ? { padding: space.lg, gap: space.lg, paddingBottom: 48 } : undefined} keyboardShouldPersistTaps="handled">
        {children}
      </Body>
      {footer ? <SafeAreaView edges={['bottom']} style={styles.footer}>{footer}</SafeAreaView> : null}
    </SafeAreaView>
  );
}

export function Skeleton({ height = 20, width = '100%', style }: { height?: number; width?: number | `${number}%`; style?: StyleProp<ViewStyle> }) {
  const opacity = useRef(new Animated.Value(0.5)).current;
  useEffect(() => {
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(opacity, { toValue: 1, duration: 700, useNativeDriver: true }),
      Animated.timing(opacity, { toValue: 0.5, duration: 700, useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [opacity]);
  return <Animated.View style={[{ height, width, borderRadius: radius.sm, backgroundColor: colors.border, opacity }, style]} />;
}

export function ErrorState({ message = 'No hemos podido cargar tus datos.', onRetry }: { message?: string; onRetry: () => void }) {
  return (
    <Card style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xxl }}>
      <Text style={[type.body, { textAlign: 'center' }]}>{message}</Text>
      <Button title="Reintentar" icon={RefreshCw} variant="secondary" onPress={onRetry} />
    </Card>
  );
}

export function EmptyState({ icon, title, text, action }: { icon: LucideIcon; title: string; text: string; action?: ReactNode }) {
  return (
    <Card style={{ alignItems: 'center', gap: space.md, paddingVertical: space.xxl }}>
      <IconBubble icon={icon} size={52} />
      <Text style={[type.h3, { textAlign: 'center' }]}>{title}</Text>
      <Text style={[type.small, { textAlign: 'center' }]}>{text}</Text>
      {action}
    </Card>
  );
}

export function OfflineBanner() {
  const net = useNetInfo();
  if (net.isConnected !== false) return null;
  return (
    <View style={styles.offline} accessibilityLiveRegion="polite">
      <CloudOff size={16} color={colors.amberText} />
      <Text style={[type.small, { color: colors.amberText, flex: 1 }]}>Sin conexión. Ves tus últimos datos guardados.</Text>
    </View>
  );
}

export function Notice({ children, tone = 'info' }: { children: ReactNode; tone?: 'info' | 'warn' }) {
  const warn = tone === 'warn';
  return (
    <View style={[styles.notice, { backgroundColor: warn ? colors.amberBg : colors.tealLight }]}>
      <Text style={[type.small, { color: warn ? colors.amberText : colors.tealDark }]}>{children}</Text>
    </View>
  );
}

export const styles = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: colors.border,
    padding: space.lg,
    ...shadow.card,
  },
  button: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    paddingHorizontal: space.xl,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: space.sm,
  },
  buttonText: { fontFamily: font.semibold, fontSize: 16 },
  input: {
    minHeight: 50,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
    paddingHorizontal: space.lg,
    fontFamily: font.regular,
    fontSize: 16,
    color: colors.text,
  },
  sectionRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.md,
    paddingVertical: 14,
    paddingHorizontal: space.lg,
    minHeight: 52,
  },
  chip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.white,
  },
  dot: { width: 8, height: 8, borderRadius: 4 },
  stackHeader: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.md,
  },
  footer: {
    padding: space.lg,
    paddingTop: space.md,
    backgroundColor: colors.white,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    gap: space.sm,
  },
  offline: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    backgroundColor: colors.amberBg,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
  },
  notice: { borderRadius: radius.md, padding: space.md },
  divider: { height: 1, backgroundColor: colors.border, marginLeft: space.lg },
});
