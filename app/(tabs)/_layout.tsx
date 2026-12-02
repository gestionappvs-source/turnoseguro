import { Tabs } from 'expo-router';
import { Text, View } from 'react-native';
import { CalendarDays, Home, User, Wallet, type LucideIcon } from 'lucide-react-native';
import { colors, font } from '@/theme';

const icon = (Icon: LucideIcon) => ({ color, focused }: { color: string; focused: boolean }) => (
  <Icon size={24} color={color} strokeWidth={focused ? 2.4 : 2} />
);

/** Etiqueta con indicador inferior turquesa en la pestaña activa. */
const label = (text: string) => ({ focused, color }: { focused: boolean; color: string }) => (
  <View style={{ alignItems: 'center', gap: 3 }}>
    <Text style={{ fontFamily: font.semibold, fontSize: 11, color }}>{text}</Text>
    <View style={{ width: 18, height: 3, borderRadius: 2, backgroundColor: focused ? colors.teal : 'transparent' }} />
  </View>
);

export default function TabsLayout() {
  return (
    <Tabs
      screenOptions={{
        headerShown: false,
        tabBarActiveTintColor: colors.teal,
        tabBarInactiveTintColor: colors.textFaint,
        tabBarStyle: { borderTopColor: colors.border, backgroundColor: colors.white, paddingTop: 6 },
      }}
    >
      <Tabs.Screen name="index" options={{ title: 'Inicio', tabBarIcon: icon(Home), tabBarLabel: label('Inicio') }} />
      <Tabs.Screen name="calendar" options={{ title: 'Calendario', tabBarIcon: icon(CalendarDays), tabBarLabel: label('Calendario') }} />
      <Tabs.Screen name="payroll" options={{ title: 'Nómina', tabBarIcon: icon(Wallet), tabBarLabel: label('Nómina') }} />
      <Tabs.Screen name="profile" options={{ title: 'Perfil', tabBarIcon: icon(User), tabBarLabel: label('Perfil') }} />
    </Tabs>
  );
}
