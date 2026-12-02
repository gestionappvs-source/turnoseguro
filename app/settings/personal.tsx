import { useEffect, useState } from 'react';
import { Alert, ScrollView, Text } from 'react-native';
import { router } from 'expo-router';
import { StackScreen, Button, Card, Chip, Field } from '@/components/ui';
import { useProfile, useSaveProfile, recalcInBackground } from '@/lib/queries';
import { useQueryClient } from '@tanstack/react-query';
import { PROVINCES } from '@/lib/provinces';
import { currentMonth } from '@/lib/format';
import { space, type } from '@/theme';

const toNum = (s: string) => Number(s.replace(',', '.'));

export default function Personal() {
  const profile = useProfile();
  const save = useSaveProfile();
  const qc = useQueryClient();
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [province, setProvince] = useState<string | null>(null);
  const [irpf, setIrpf] = useState('');
  const [ss, setSs] = useState('');

  useEffect(() => {
    const p = profile.data;
    if (!p) return;
    setFirstName(p.first_name ?? '');
    setLastName(p.last_name ?? '');
    setProvince(p.province);
    setIrpf(String(p.irpf_pct).replace('.', ','));
    setSs(String(p.ss_pct).replace('.', ','));
  }, [profile.data]);

  const submit = async () => {
    const i = toNum(irpf);
    const s = toNum(ss);
    if (!(i >= 0 && i <= 50) || !(s >= 0 && s <= 15)) return Alert.alert('Revisa los porcentajes', 'IRPF entre 0 y 50 %, Seguridad Social entre 0 y 15 %.');
    const p = PROVINCES.find((x) => x.code === province);
    try {
      await save.mutateAsync({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        province: p?.code ?? null,
        region: p?.region ?? null,
        irpf_pct: i,
        ss_pct: s,
      });
      recalcInBackground(qc, [currentMonth()]);
      router.back();
    } catch (e) {
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    }
  };

  return (
    <StackScreen title="Datos personales" footer={<Button title="Guardar" onPress={submit} loading={save.isPending} />}>
      <Card style={{ gap: space.lg }}>
        <Field label="Nombre" value={firstName} onChangeText={setFirstName} hint="Tal como aparece en los cuadrantes de equipo" />
        <Field label="Apellidos" value={lastName} onChangeText={setLastName} />
      </Card>
      <Card style={{ gap: space.md }}>
        <Text style={type.smallStrong}>Provincia (para festivos)</Text>
        <ScrollView style={{ maxHeight: 220 }} nestedScrollEnabled contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
          {PROVINCES.map((p) => <Chip key={p.code} label={p.name} selected={province === p.code} onPress={() => setProvince(p.code)} />)}
        </ScrollView>
      </Card>
      <Card style={{ gap: space.lg }}>
        <Text style={type.h3}>Neto estimado</Text>
        <Field label="IRPF (%)" value={irpf} onChangeText={setIrpf} keyboardType="decimal-pad" hint="Mira el % de retención en tu última nómina" />
        <Field label="Seguridad Social del trabajador (%)" value={ss} onChangeText={setSs} keyboardType="decimal-pad" hint="Valor orientativo por defecto: 6,5 %" />
      </Card>
    </StackScreen>
  );
}
