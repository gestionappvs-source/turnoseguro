#!/usr/bin/env bash
# Instala las dependencias con las versiones compatibles con el SDK de Expo del proyecto.
# `expo install` elige la versión correcta de cada paquete nativo.
set -euo pipefail
npm install
npx expo install \
  react react-native react-dom react-native-web \
  expo-router expo-dev-client expo-linking expo-constants expo-status-bar expo-splash-screen expo-system-ui \
  react-native-screens react-native-safe-area-context react-native-gesture-handler react-native-reanimated \
  react-native-svg \
  expo-image-picker expo-image-manipulator expo-document-picker expo-file-system expo-sharing \
  expo-notifications expo-device expo-apple-authentication expo-web-browser expo-crypto \
  @react-native-async-storage/async-storage @react-native-community/netinfo \
  @react-native-community/datetimepicker @react-native-google-signin/google-signin \
  @expo-google-fonts/inter expo-font
npm install \
  @supabase/supabase-js react-native-url-polyfill \
  @tanstack/react-query @tanstack/react-query-persist-client @tanstack/query-async-storage-persister \
  lucide-react-native \
  @sentry/react-native \
  base64-arraybuffer
npx expo install --fix
if [ ! -f .env ]; then cp .env.example .env; echo "✔ Creado .env con la configuración del proyecto Supabase."; fi
echo "✔ Dependencias instaladas."
