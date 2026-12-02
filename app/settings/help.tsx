import { Linking, Text, View } from 'react-native';
import Constants from 'expo-constants';
import { FileText, Mail } from 'lucide-react-native';
import { StackScreen, Card, Row, styles as ui } from '@/components/ui';
import { space, type } from '@/theme';

const FAQ = [
  ['¿El salario es exacto?', 'No. Es una estimación orientativa con las tablas del convenio estatal. Tu nómina oficial manda. Si tu empresa paga distinto, ajusta los importes en la ficha de la empresa.'],
  ['La foto no se lee bien', 'Haz la foto recta, con luz y sin reflejos. Si sigue fallando, puedes meter los turnos a mano desde el Calendario.'],
  ['¿Mi empresa ve lo que subo?', 'No. Turno Seguro es tu herramienta personal: tu empresa no tiene acceso a tus datos.'],
  ['¿Qué significa una incidencia?', 'Es un posible incumplimiento (descanso corto, solape, exceso de horas…). Puede haber excepciones: revísalo con tu empresa o tu representación sindical.'],
];

export default function Help() {
  const support = process.env.EXPO_PUBLIC_SUPPORT_EMAIL ?? '';
  return (
    <StackScreen title="Ayuda y legal">
      {FAQ.map(([q, a]) => (
        <Card key={q} style={{ gap: space.sm }}>
          <Text style={type.bodyStrong}>{q}</Text>
          <Text style={type.small}>{a}</Text>
        </Card>
      ))}
      <Card style={{ padding: 0, overflow: 'hidden' }}>
        <Row label="Escribir a soporte" icon={Mail} onPress={() => Linking.openURL(`mailto:${support}`)} />
        <View style={ui.divider} />
        <Row label="Aviso legal" icon={FileText} onPress={() => Linking.openURL(process.env.EXPO_PUBLIC_TERMS_URL ?? '')} />
      </Card>
      <Text style={[type.small, { textAlign: 'center' }]}>Turno Seguro {Constants.expoConfig?.version}</Text>
    </StackScreen>
  );
}
