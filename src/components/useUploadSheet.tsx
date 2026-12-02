import { useState } from 'react';
import { router } from 'expo-router';
import { SourceSheet } from './domain';

/** CTA «Subir cuadrante»: hoja de acciones y paso al flujo de subida. */
export function useUploadSheet(month?: string) {
  const [visible, setVisible] = useState(false);
  const sheet = (
    <SourceSheet
      visible={visible}
      onClose={() => setVisible(false)}
      onPick={(source) => router.push({ pathname: '/upload', params: { source, ...(month ? { month } : {}) } })}
    />
  );
  return { open: () => setVisible(true), sheet };
}
