# Cómo ver Turno Seguro en tu móvil (versión de prueba)

Esta versión usa solo email y contraseña. La lectura de cuadrantes con IA queda para más adelante; mientras tanto, los turnos se meten a mano.

## 1. Una sola vez: preparar el Mac

1. Instala **Node.js 22 (LTS)** desde https://nodejs.org.
2. Abre la app **Terminal** y entra en la carpeta del proyecto:

   ```bash
   cd ~/"SELBA IDEA/TURNO SEGURO/turno-seguro"
   ```

3. Instala las dependencias (tarda unos minutos):

   ```bash
   npm run setup
   ```

4. Instala la herramienta de Expo e inicia sesión con tu cuenta de expo.dev:

   ```bash
   npm install -g eas-cli
   eas login
   eas init
   ```

   `eas init` vincula el proyecto con tu cuenta de Expo. Si pregunta si crear el proyecto, responde que sí.

## 2. En Supabase (2 ajustes, una sola vez)

Entra con la cuenta **gestionappvs@gmail.com** en
https://supabase.com/dashboard/project/uwvekrkulahjnwphuuln/auth/url-configuration

- **Site URL:** `turnoseguro://`
- **Redirect URLs:** añade `turnoseguro://**` y `exp://**`

Para las pruebas, en **Authentication → Sign In / Providers → Email** desactiva **Confirm email**. Así puedes crear cuentas de prueba sin esperar el correo. Antes de publicar se vuelve a activar.

## 3. Compilar la app de prueba para Android

```bash
eas build --profile development --platform android
```

Tarda unos 15-20 minutos en la nube de Expo. Al terminar, te da un **enlace y un código QR**: ábrelo con el móvil Android y se instala.

## 4. Abrir la app

En el Mac, dentro de la carpeta del proyecto:

```bash
npx expo start
```

Abre en el móvil la app «Turno Seguro» que acabas de instalar: se conecta a tu Mac y carga la última versión del código. El Mac y el móvil tienen que estar en la misma red wifi.

## Si algo falla

Copia el mensaje de la Terminal (o haz una foto del error en el móvil) y pégamelo en el chat.

## iPhone

Necesita la cuenta de **Apple Developer** (99 €/año). Con ella:

```bash
eas device:create
eas build --profile development --platform ios
```
