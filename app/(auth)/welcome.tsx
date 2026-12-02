import { useRef, useState } from 'react';
import { Dimensions, FlatList, Text, View } from 'react-native';
import { router, useFocusEffect } from 'expo-router';
import { setStatusBarStyle } from 'expo-status-bar';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { CalendarCheck, Camera, Euro, type LucideIcon } from 'lucide-react-native';
import { useCallback } from 'react';
import { BrandRow } from '@/components/brand';
import { Button } from '@/components/ui';
import { colors, font, space } from '@/theme';

const SLIDES: { icon: LucideIcon; title: string; text: string }[] = [
  { icon: Camera, title: 'Sube la foto, nosotros lo organizamos', text: 'Foto, PDF o captura del cuadrante de tu empresa. Leemos tus turnos en segundos.' },
  { icon: CalendarCheck, title: 'Tus dos empresas en un solo calendario', text: 'Ve de un vistazo tus turnos, tus días libres y si algún turno se pisa con otro.' },
  { icon: Euro, title: 'Cuánto vas a cobrar, al momento', text: 'Horas, nocturnidad, festivos y salario estimado según el convenio. Y avisos si algo no cuadra.' },
];

const W = Dimensions.get('window').width;

export default function Welcome() {
  const insets = useSafeAreaInsets();
  const [index, setIndex] = useState(0);
  const list = useRef<FlatList>(null);
  useFocusEffect(useCallback(() => { setStatusBarStyle('light'); return () => setStatusBarStyle('dark'); }, []));
  const last = index === SLIDES.length - 1;

  return (
    <View style={{ flex: 1, backgroundColor: colors.navy, paddingTop: insets.top + space.lg, paddingBottom: insets.bottom + space.lg }}>
      <View style={{ paddingHorizontal: space.xl }}><BrandRow /></View>
      <FlatList
        ref={list}
        data={SLIDES}
        horizontal
        pagingEnabled
        showsHorizontalScrollIndicator={false}
        keyExtractor={(s) => s.title}
        onMomentumScrollEnd={(e) => setIndex(Math.round(e.nativeEvent.contentOffset.x / W))}
        renderItem={({ item }) => (
          <View style={{ width: W, padding: space.xxl, justifyContent: 'center', gap: space.lg }}>
            <View style={{ width: 88, height: 88, borderRadius: 24, backgroundColor: 'rgba(26,158,150,0.22)', alignItems: 'center', justifyContent: 'center' }}>
              <item.icon size={44} color={colors.teal} />
            </View>
            <Text style={{ fontFamily: font.bold, fontSize: 28, lineHeight: 34, color: colors.white }}>{item.title}</Text>
            <Text style={{ fontFamily: font.regular, fontSize: 16, lineHeight: 23, color: 'rgba(255,255,255,0.8)' }}>{item.text}</Text>
          </View>
        )}
      />
      <View style={{ flexDirection: 'row', justifyContent: 'center', gap: 8, marginBottom: space.xl }}>
        {SLIDES.map((s, i) => (
          <View key={s.title} style={{ width: i === index ? 22 : 8, height: 8, borderRadius: 4, backgroundColor: i === index ? colors.teal : 'rgba(255,255,255,0.3)' }} />
        ))}
      </View>
      <View style={{ paddingHorizontal: space.xl, gap: space.md }}>
        <Button
          title={last ? 'Crear cuenta' : 'Siguiente'}
          onPress={() => (last ? router.push('/(auth)/register') : list.current?.scrollToIndex({ index: index + 1 }))}
        />
        <Button title="Ya tengo cuenta" variant="ghost" onPress={() => router.push('/(auth)/login')} style={{ borderColor: 'transparent' }} />
      </View>
    </View>
  );
}
