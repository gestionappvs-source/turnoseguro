// Alta y edición de empresa (id = "new" para crear).
import { useEffect, useState } from 'react';
import { Alert } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { Trash2 } from 'lucide-react-native';
import { StackScreen, Button, Skeleton } from '@/components/ui';
import { EmployerForm, emptyEmployer, fromRow, validateEmployer, type EmployerFormValue } from '@/components/EmployerForm';
import { useDeleteEmployer, useEmployers, useReference, useSaveEmployer } from '@/lib/queries';
import { employerPalette } from '@/theme';

export default function EmployerScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const isNew = id === 'new';
  const employers = useEmployers();
  const ref = useReference();
  const save = useSaveEmployer();
  const del = useDeleteEmployer();
  const [value, setValue] = useState<EmployerFormValue | null>(null);

  useEffect(() => {
    if (value || !employers.data) return;
    if (isNew) {
      const used = new Set(employers.data.map((e) => e.color));
      setValue(emptyEmployer(employerPalette.find((c) => !used.has(c)) ?? employerPalette[1], ref.data?.agreements[0]?.id ?? null));
    } else {
      const row = employers.data.find((e) => e.id === id);
      if (row) setValue(fromRow(row));
    }
  }, [employers.data, ref.data, id, isNew, value]);

  const submit = async () => {
    if (!value) return;
    const err = validateEmployer(value);
    if (err) return Alert.alert('Revisa los datos', err);
    try {
      await save.mutateAsync(value);
      router.back();
    } catch (e) {
      Alert.alert('No se pudo guardar', e instanceof Error ? e.message : String(e));
    }
  };

  const remove = () => Alert.alert(
    'Eliminar empresa',
    'Se borrarán también sus turnos, cuadrantes y estimaciones. No se puede deshacer.',
    [
      { text: 'Cancelar', style: 'cancel' },
      { text: 'Eliminar', style: 'destructive', onPress: async () => { await del.mutateAsync(id); router.back(); } },
    ],
  );

  return (
    <StackScreen title={isNew ? 'Nueva empresa' : value?.name || 'Empresa'} footer={<Button title="Guardar" onPress={submit} loading={save.isPending} disabled={!value} />}>
      {!value ? <Skeleton height={400} /> : (
        <>
          <EmployerForm value={value} onChange={setValue} agreements={ref.data?.agreements ?? []} />
          {!isNew && <Button title="Eliminar empresa" icon={Trash2} variant="danger" onPress={remove} loading={del.isPending} />}
        </>
      )}
    </StackScreen>
  );
}
