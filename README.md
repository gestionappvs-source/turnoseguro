# Turno Seguro

App móvil (iOS y Android) para vigilantes de seguridad privada en España: sube el cuadrante de una o dos empresas, lo unifica en un calendario, detecta solapes y días libres, revisa incidencias y estima el salario del mes.

Stack del briefing: **React Native + Expo (TypeScript, Expo Router)** · **Supabase** (Auth, Postgres con RLS, Storage privado, Edge Functions, pg_cron) · **IA con visión** solo desde Edge Function · **EAS Build/Submit**.

## Estructura

```
app/                         Pantallas (Expo Router)
  (auth)/                    Bienvenida (3 slides), login, registro, recuperar contraseña
  (tabs)/                    Inicio (dashboard), Calendario, Nómina, Perfil
  onboarding.tsx             Datos + provincia + privacidad + primera empresa
  upload.tsx                 Subida: empresa y mes → foto/galería/PDF → IA
  review/[id].tsx            Revisión editable (filas en ámbar, códigos nuevos) → confirmación
  shift/[id].tsx, edit.tsx   Detalle y alta/edición manual de turno
  issues.tsx, issue/[key]    «Ver análisis» e incidencia
  employer/[id].tsx          Ficha de empresa (convenio, jornada, pluses, leyenda de códigos)
  settings/                  Datos personales/IRPF, notificaciones, privacidad, ayuda
src/
  theme.ts                   Tokens visuales de la sección 2
  components/                UI propia (sin librería de componentes)
  lib/                       Supabase, auth, consultas (TanStack Query + caché offline), subida, push
supabase/
  migrations/                Esquema + RLS + bucket privado · datos 2026 · pg_cron
  functions/
    _shared/engine/          MOTOR DE CÁLCULO (puro, compartido app ⇄ servidor) + tests
    _shared/normalize.ts     Normalización de la salida de la IA + tests
    extract-schedule/        Lee el cuadrante con IA (salida JSON validada con Zod)
    confirm-upload/          Guarda turnos confirmados, aprende códigos y recalcula
    recalc-month/            Recalcula nómina e incidencias tras cambios
    notify-shifts/           Recordatorio push del próximo turno (pg_cron)
    delete-account/          Borrado real de cuenta y archivos
```

## Flujo de trabajo (sin depender de ningún ordenador)

- **El código vive en GitHub** (`gestionappvs-source/turnoseguro`, rama `main`).
- **Cada push a `main`** lanza el workflow `.eas/workflows/publicar-actualizacion.yml`: Expo publica una actualización (EAS Update, canal `preview`) y las apps de prueba instaladas la descargan al abrirse.
- **Compilar la app de pruebas** solo hace falta cuando cambian piezas nativas (módulos, permisos, icono) o la versión de `app.json`: en expo.dev → Workflows → «Compilar app de pruebas», o *Build from GitHub* con el perfil `preview`.
- Las variables `EXPO_PUBLIC_*` están guardadas en Expo (Environment variables), no en el repositorio.
- No hay `package-lock.json` en el repositorio: EAS instala las dependencias con `npm install` según los rangos de `package.json`.

## Puesta en marcha

Requisitos: Node 22, cuenta de Expo, Supabase CLI.

```bash
npm run setup                 # instala dependencias con las versiones del SDK de Expo
cp .env.example .env          # rellenar URL y anon key de Supabase, IDs de Google…
npm run test:engine           # 16 pruebas del motor y del normalizador
npx expo prebuild && npx expo run:ios   # o: eas build --profile development
```

> Apple, Google, notificaciones y la cámara usan módulos nativos: hace falta **development build** (EAS o `expo run`), no Expo Go.

### Backend (proyecto Supabase propio, región UE)

```bash
supabase link --project-ref <ref>
supabase db push                                   # migraciones
supabase secrets set ANTHROPIC_API_KEY=… CRON_SECRET=… ANTHROPIC_MODEL=claude-sonnet-5-5
supabase functions deploy extract-schedule confirm-upload recalc-month notify-shifts delete-account
```

Después, en el panel: activar proveedores Apple y Google en Auth, añadir `turnoseguro://**` a las URLs de redirección y crear los secretos de Vault `project_url` y `cron_secret` (ver `migrations/…_cron.sql`).

## Motor de cálculo

`supabase/functions/_shared/engine` es una función pura sin dependencias que usan **igual** la app (para mostrar cifras al instante y sin conexión) y el servidor (para guardar estimaciones, incidencias y enviar avisos).

- Hora peninsular calculada sin `Intl` (idéntica en Hermes y Deno), con cambio de hora.
- Turnos con inicio/fin absolutos; las horas se reparten minuto a minuto por día natural y por mes.
- Nocturnas 22:00–06:00; fin de semana y festivos con los festivos nacionales + de la comunidad + de la provincia del usuario.
- Nómina: base, peligrosidad (o armado), transporte, vestuario, nocturnidad, fin de semana/festivo, quinquenios, horas extra sobre la jornada de referencia prorrateada, pagas extra (mar/jul/dic) y prorrata informativa; neto con SS e IRPF ajustables. El usuario puede sobrescribir importes por empresa.
- Reglas: solape, descanso < 13 h (aviso misma empresa / info entre empresas), exceso de horas, turno > 12 h, 7+ días seguidos. Textos con «revisa», nunca «ilegal». Umbrales en `DEFAULT_RULES`.
- Tests: medianoche y fin de mes, cambio de hora de marzo y octubre, festivo autonómico, jornada parcial, solape parcial entre empresas, mes sin turnos, paga extra y antigüedad, importes propios.

## Pendiente antes de publicar

1. **Verificar importes 2026 contra el anexo del BOE** (`migrations/…_seed_2026.sql`): son las cifras del briefing, marcadas como pendientes.
2. Cargar festivos autonómicos y locales 2026–2027 (`holidays`, scope `autonomico`/`local`).
3. Prueba de concepto de extracción (fase 1): 30 cuadrantes reales → ≥ 95 % de días correctos, < 20 s. El coste por lectura queda en `schedule_uploads.ai_usage` (fijar `AI_PRICE_*`).
4. Rellenar `app.json` (projectId de EAS, esquema iOS de Google), `eas.json` (ascAppId, cuenta de servicio de Play) y las URLs de privacidad/términos/soporte.
5. Fichas de tienda: App Privacy, Seguridad de los datos, cuenta demo para revisión, enlace web de borrado de cuenta.
6. Decisiones abiertas de la sección 11 (modelo de negocio, conservar imágenes por defecto, convenios de empresa, otras categorías).

## Notas de diseño

- Sin mockup en el repositorio: la UI sigue la tabla de componentes y los tokens de la sección 2. Sustituir valores en `src/theme.ts` cuando diseño los valide; el icono de `assets/` es provisional.
- La app nunca llama a la IA ni tiene claves privadas: solo `EXPO_PUBLIC_*` (URL y anon key).
- Nada entra en el calendario sin confirmación del usuario. Re-subir el cuadrante de un mes sustituye los turnos leídos por IA de esa empresa y mes (los manuales se conservan).
- Al cerrar sesión o borrar la cuenta se vacía la caché local.
