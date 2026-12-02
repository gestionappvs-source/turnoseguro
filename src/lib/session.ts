import AsyncStorage from '@react-native-async-storage/async-storage';
import type { QueryClient } from '@tanstack/react-query';

/** Borra la caché local (datos personales) al cerrar sesión o borrar la cuenta. */
export async function clearLocalData(qc: QueryClient) {
  qc.clear();
  await AsyncStorage.removeItem('ts-cache-v1');
}
