import { Alert, ScrollView, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useQueryClient } from '@tanstack/react-query';
import { clearLocalData } from '@/lib/session';
import { Bell, Building2, HelpCircle, LogOut, Plus, Shield, UserRound } from 'lucide-react-native';
import { Card, Dot, OfflineBanner, Row, SectionTitle, styles as ui } from '@/components/ui';
import { useAuth, signOut } from '@/lib/auth';
import { useEmployers, useProfile } from '@/lib/queries';
import { provinceByCode } from '@/lib/provinces';
import { colors, space, type } from '@/theme';

export default function ProfileScreen() {
  const { session } = useAuth();
  const profile = useProfile();
  const employers = useEmployers();
  const qc = useQueryClient();
  const p = profile.data;
  const list = employers.data ?? [];

  const logout = () => Alert.alert('Cerrar sesión', '¿Seguro que quieres salir?', [
    { text: 'Cancelar', style: 'cancel' },
    { text: 'Salir', style: 'destructive', onPress: async () => { await clearLocalData(qc); await signOut(); } },
  ]);

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={['top']}>
      <OfflineBanner />
      <ScrollView contentContainerStyle={{ padding: space.lg, gap: space.lg, paddingBottom: 48 }}>
        <View style={{ gap: 2 }}>
          <Text style={type.h1}>{[p?.first_name, p?.last_name].filter(Boolean).join(' ') || 'Tu perfil'}</Text>
          <Text style={type.small}>{session?.user.email}{p?.province ? ` · ${provinceByCode(p.province)?.name}` : ''}</Text>
        </View>

        <SectionTitle>Mis empresas</SectionTitle>
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          {list.map((e, i) => (
            <View key={e.id}>
              {i > 0 && <View style={ui.divider} />}
              <Row
                label={e.name}
                value={Number(e.jornada_pct) === 100 ? 'Completa' : `${Number(e.jornada_pct)} %`}
                icon={Building2}
                onPress={() => router.push(`/employer/${e.id}`)}
                right={<Dot color={e.color} size={12} />}
              />
            </View>
          ))}
          {list.length < 2 && (
            <>
              {list.length > 0 && <View style={ui.divider} />}
              <Row label="Añadir empresa" icon={Plus} onPress={() => router.push('/employer/new')} />
            </>
          )}
        </Card>

        <SectionTitle>Ajustes</SectionTitle>
        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <Row label="Datos personales" icon={UserRound} onPress={() => router.push('/settings/personal')} />
          <View style={ui.divider} />
          <Row label="Notificaciones" icon={Bell} onPress={() => router.push('/settings/notifications')} />
          <View style={ui.divider} />
          <Row label="Privacidad y datos" icon={Shield} onPress={() => router.push('/settings/privacy')} />
          <View style={ui.divider} />
          <Row label="Ayuda y legal" icon={HelpCircle} onPress={() => router.push('/settings/help')} />
        </Card>

        <Card style={{ padding: 0, overflow: 'hidden' }}>
          <Row label="Cerrar sesión" icon={LogOut} danger onPress={logout} />
        </Card>
      </ScrollView>
    </SafeAreaView>
  );
}
