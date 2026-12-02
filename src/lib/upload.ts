// Subida de cuadrantes: captura → compresión → Storage privado → extracción con IA.
import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import { File } from 'expo-file-system';
import type { ReviewRow } from '@shared/normalize.ts';
import { callFunction, supabase } from './supabase';

export type Source = 'camera' | 'gallery' | 'file';

export interface PickedFile {
  uri: string;
  kind: 'imagen' | 'pdf';
  mime: 'image/jpeg' | 'application/pdf';
  size?: number;
}

const MAX_SIDE = 2000;
const MAX_PDF_BYTES = 15 * 1024 * 1024;

export class PermissionError extends Error {}

/** Abre cámara, galería o selector de archivos. Devuelve null si el usuario cancela. */
export async function pickFile(source: Source): Promise<PickedFile | null> {
  if (source === 'camera') {
    const perm = await ImagePicker.requestCameraPermissionsAsync();
    if (!perm.granted) throw new PermissionError('Necesitamos permiso de cámara para fotografiar el cuadrante. Puedes activarlo en Ajustes.');
    const res = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 });
    if (res.canceled) return null;
    return compressImage(res.assets[0].uri);
  }
  if (source === 'gallery') {
    const res = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], quality: 1 });
    if (res.canceled) return null;
    return compressImage(res.assets[0].uri);
  }
  const res = await DocumentPicker.getDocumentAsync({
    type: ['application/pdf', 'image/*'],
    copyToCacheDirectory: true,
  });
  if (res.canceled) return null;
  const asset = res.assets[0];
  if (asset.mimeType === 'application/pdf' || asset.name.toLowerCase().endsWith('.pdf')) {
    if (asset.size && asset.size > MAX_PDF_BYTES) throw new Error('El PDF pesa más de 15 MB. Prueba a exportarlo con menos páginas.');
    return { uri: asset.uri, kind: 'pdf', mime: 'application/pdf', size: asset.size };
  }
  return compressImage(asset.uri);
}

/** Lado mayor a ~2.000 px y JPEG (convierte también HEIC). */
export async function compressImage(uri: string): Promise<PickedFile> {
  const ctx = ImageManipulator.manipulate(uri);
  const original = await ctx.renderAsync();
  const { width, height } = original;
  let image = original;
  if (Math.max(width, height) > MAX_SIDE) {
    const resized = ImageManipulator.manipulate(uri);
    resized.resize(width >= height ? { width: MAX_SIDE } : { height: MAX_SIDE });
    image = await resized.renderAsync();
  }
  const saved = await image.saveAsync({ compress: 0.82, format: SaveFormat.JPEG });
  return { uri: saved.uri, kind: 'imagen', mime: 'image/jpeg' };
}

/** Crea el registro, sube el archivo al bucket privado y devuelve el id de subida. */
export async function uploadSchedule(params: { userId: string; employerId: string; month: string; file: PickedFile }): Promise<string> {
  const { userId, employerId, month, file } = params;
  const { data: row, error } = await supabase
    .from('schedule_uploads')
    .insert({ user_id: userId, employer_id: employerId, month, file_type: file.kind })
    .select('id')
    .single();
  if (error || !row) throw new Error(error?.message ?? 'No se pudo crear la subida');

  const path = `${userId}/${row.id}.${file.kind === 'pdf' ? 'pdf' : 'jpg'}`;
  const bytes = await new File(file.uri).bytes();
  const up = await supabase.storage.from('schedules').upload(path, bytes, { contentType: file.mime, upsert: true });
  if (up.error) throw new Error(`No se pudo subir el archivo: ${up.error.message}`);
  await supabase.from('schedule_uploads').update({ file_path: path }).eq('id', row.id);
  return row.id;
}

export interface ExtractResult {
  rows: ReviewRow[];
  personFound: boolean;
  notes: string | null;
}

export const extractSchedule = (uploadId: string) => callFunction<ExtractResult>('extract-schedule', { uploadId });

export const confirmSchedule = (uploadId: string, rows: ReviewRow[], newCodes: Record<string, unknown>) =>
  callFunction<{ saved: number; issues: unknown[] }>('confirm-upload', { uploadId, rows, newCodes });
