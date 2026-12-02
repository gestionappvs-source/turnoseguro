import { useEffect, useState } from 'react';
import { Alert, Linking, Pressable, ScrollView, Text, View } from 'react-native';
import { Check } from 'lucide-react-native';
import { StackScreen, Field, Button, Card, Chip, Notice } from '@/components/ui';
import { EmployerForm, emptyEmployer, validateEmployer, type EmployerFormValue } from '@/components/EmployerForm';
import { useProfile, useReference, useSaveEmployer, useSaveProfile } from '@/lib/queries';
import { PROVINCES } from '@/lib/provinces';
import { employerPalette, colors, radius, space, type } from '@/theme';

const TERMS_VERSION = process.env.EXPO_PUBLIC_TERMS_VERSION ?? '2026-12';

export default function Onboarding() {
  const profile = useProfile();
  const ref = useReference();
  const saveProfile = useSaveProfile();
  const saveEmployer = useSaveEmployer();
  const [step, setStep] = useState(0);
  const [firstName, setFirstName] = useState('');
  const [lastName, setLastName] = useState('');
  const [province, setProvince] = useState<string | null>(null);
  const [filter, setFilter] = useState('');
  const [accepted, setAccepted] = useState(false);
  const [employer, setEmployer] = useState<EmployerFormValue>(emptyEmployer(employerPalette[0], null));

  useEffect(() => {
    const p = profile.data;
    if (p) {
      setFirstName((v) => v || p.first_name || '');
      setLastName((v) => v || p.last_name || '');
    }
  }, [profile.data]);
  useEffect(() => {
    const first = ref.data?.agreements[0]?.id;
    if (first && !employer.agreement_id) setEmployer((e) => ({ ...e, agreement_id: first }));
  }, [ref.data, employer.agreement_id]);

  const next = async () => {
    if (step === 0) {
      if (!firstName.trim() || !lastName.trim()) return Alert.alert('Nombre y apellidos', 'Los usamos para localizar tu fila en los cuadrantes de equipo.');
      if (!province) return Alert.alert('Elige tu provincia', 'La necesitamos para los festivos.');
      return setStep(1);
    }
    if (step === 1) {
      if (!accepted) return Alert.alert('Acepta los términos para continuar');
      return setStep(2);
    }
    const err = validateEmployer(employer);
    if (err) return Alert.alert('Revisa la empresa', err);
    try {
      const p = PROVINCES.find((x) => x.code === province)!;
      await saveProfile.mutateAsync({
        first_name: firstName.trim(),
        last_name: lastName.trim(),
        province: p.code,
        region: p.region,
        terms_version: TERMS_VERSION,
        terms_accepted_at: new Date().toISOString(),
      });
      await saveEmployer.mutateAsync(employer);
      await saveProfile.mutateAsync({ onboarded: true });
    } catch (e) {
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    }
  };

  const titles = ['Tus datos', 'Privacidad', 'Tu primera empresa'];
  const busy = saveProfile.isPending || saveEmployer.isPending;

  return (
    <StackScreen
      title={`${titles[step]} · ${step + 1}/3`}
      footer={
        <View style={{ flexDirection: 'row', gap: space.md }}>
          {step > 0 && <Button title="Atrás" variant="secondary" onPress={() => setStep(step - 1)} style={{ flex: 1 }} />}
          <Button title={step === 2 ? 'Empezar' : 'Continuar'} onPress={next} loading={busy} style={{ flex: 2 }} />
        </View>
      }
    >
      {step === 0 && (
        <>
          <Field label="Nombre" value={firstName} onChangeText={setFirstName} autoComplete="given-name" />
          <Field label="Apellidos" value={lastName} onChangeText={setLastName} autoComplete="family-name" />
          <Text style={type.smallStrong}>Provincia donde trabajas</Text>
          <Field label="Buscar provincia" value={filter} onChangeText={setFilter} placeholder="Escribe para filtrar" />
          <ScrollView style={{ maxHeight: 260 }} nestedScrollEnabled contentContainerStyle={{ flexDirection: 'row', flexWrap: 'wrap', gap: space.sm }}>
            {PROVINCES.filter((p) => p.name.toLowerCase().includes(filter.trim().toLowerCase())).map((p) => (
              <Chip key={p.code} label={p.name} selected={province === p.code} onPress={() => setProvince(p.code)} />
            ))}
          </ScrollView>
        </>
      )}
      {step === 1 && (
        <>
          <Card style={{ gap: space.md }}>
            <Text style={type.bodyStrong}>Así tratamos tus datos</Text>
            <Text style={type.small}>• Tus cuadrantes y turnos se guardan cifrados en servidores de la UE.</Text>
            <Text style={type.small}>• La imagen del cuadrante se borra al confirmar, salvo que elijas conservarla.</Text>
            <Text style={type.small}>• La lectura con IA la hace un proveedor que no entrena con tus datos.</Text>
            <Text style={type.small}>• Puedes exportar tus datos o borrar tu cuenta cuando quieras desde Perfil.</Text>
            <Text style={type.small}>• El salario es una estimación orientativa: no sustituye a tu nómina ni a asesoramiento laboral.</Text>
          </Card>
          <Pressable
            onPress={() => setAccepted(!accepted)}
            style={{ flexDirection: 'row', gap: space.md, alignItems: 'flex-start' }}
            accessibilityRole="checkbox"
            accessibilityState={{ checked: accepted }}
          >
            <View style={{ width: 24, height: 24, borderRadius: radius.sm / 2, borderWidth: 2, borderColor: colors.teal, backgroundColor: accepted ? colors.teal : colors.white, alignItems: 'center', justifyContent: 'center' }}>
              {accepted && <Check size={16} color={colors.white} />}
            </View>
            <Text style={[type.body, { flex: 1 }]}>
              Acepto los{' '}
              <Text style={{ color: colors.teal }} onPress={() => Linking.openURL(process.env.EXPO_PUBLIC_TERMS_URL ?? '')}>términos de uso</Text>
              {' '}y la{' '}
              <Text style={{ color: colors.teal }} onPress={() => Linking.openURL(process.env.EXPO_PUBLIC_PRIVACY_URL ?? '')}>política de privacidad</Text>.
            </Text>
          </Pressable>
        </>
      )}
      {step === 2 && (
        <>
          <Notice>Podrás añadir una segunda empresa más tarde desde Perfil.</Notice>
          <EmployerForm value={employer} onChange={setEmployer} agreements={ref.data?.agreements ?? []} />
        </>
      )}
    </StackScreen>
  );
}
