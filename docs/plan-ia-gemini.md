# Plan: apartado «Oráculo» con IA (Gemini) y límites estrictos

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans. Los pasos usan checkboxes (`- [ ]`).

**Fecha:** 2026-12-18 · **Rama de trabajo:** `feat/ai-gemini` desde `dev` · **Estado:** decisiones confirmadas (sección 2). Hechas las fases 1 a 8 (base de datos, Edge Function con cuatro funciones, cliente, consentimiento, Oráculo, alta rápida, plan de objetivo, coach semanal y panel de admin), con tests de base de datos, de la función, de componentes y e2e con Playwright. Hechos también la clave, los modelos y el despliegue de demo (2026-12-23): migraciones aplicadas, `ai-assist` desplegada con `ALLOWED_ORIGIN=http://localhost:3000` e IA encendida en `ai_config`. Falta la prueba manual completa de la Fase 9 desde la app.

**Objetivo:** añadir un apartado de IA (`/app/oracle`) con cuatro funciones que llaman a la API de Gemini **solo desde una Edge Function**, con límites por usuario, límites globales, consentimiento explícito, interruptor de emergencia y tests de cada barrera.

**Proveedor (provisional):** se empieza con la API de Gemini. Tras probarla con datos reales (Fase 9) se revisará si cumple los requisitos de este plan (cuota gratuita, privacidad, calidad y latencia) o si conviene otro proveedor.

**Modelos elegidos (2026-12-23):** `GEMINI_MODELS=gemini-3.1-flash-lite,gemini-3.5-flash-lite`. Prueba real con `scripts/probar-ia.mjs` (una pasada, 6 casos por modelo): el 3.1 dio 6/6 respuestas utilizables en 0,5-1,9 s y sin cortes; el 3.5 dio 3/6, con los otros tres casos en `503` por saturación de Google. Queda el 3.1 como principal y el 3.5 como respaldo. Google retira el 3.1 el 2027-05-07.

**Alcance actual:** solo demo en local, sin usuarios externos. Los [términos de Google](https://aistudio.google.com/docs/terms) exigen servicios de pago para ofrecer la app a usuarios del EEE, Suiza o Reino Unido. Antes de abrirla hay que revisar D2 (activar la facturación con un tope bajo) o cambiar de proveedor.

**Tech Stack:** Supabase Edge Functions (Deno), Postgres (RPC `SECURITY DEFINER`), API REST de Gemini (`generateContent`), React 19 + TanStack Query, Vitest, PGlite, `deno test`.

## 1. Estado de partida (verificado el 2026-12-18)

- `pnpm format:check`, `typecheck` y `lint` pasan. `pnpm test`: 22 ficheros, 81 tests en verde con `--maxWorkers=2`. Con los workers por defecto, `pnpm verify` falló en esta máquina por _timeouts_ al arrancar los workers de Vitest (entorno, no código). `test:db` y `build` no se han vuelto a ejecutar aquí; hacerlo en la Fase 0.
- Existe el esqueleto: interfaz `AiProvider`, `edgeFunctionProvider`, `sanitizeSuggestions`, la tabla `ai_usage`, la RPC `consume_ai_quota` y la Edge Function `ai-suggest-rituals`, que responde 501 porque `generateSuggestions` devuelve `null`. `getAiProvider()` no se usa en ninguna pantalla y `VITE_AI_ENABLED=false`.
- Debilidades del esqueleto que este plan corrige:
  1. `consume_ai_quota` cuenta y luego inserta sin bloqueo: dos peticiones simultáneas pueden pasar el límite.
  2. Borra el historial a las 24 h, así que no puede haber límite diario fiable ni mensual.
  3. Un solo límite global de 20/hora, sin distinguir función, sin tope de tokens y sin tope global.
  4. Es ejecutable por `authenticated`: el cliente decide cuándo se «consume» y nadie registra el resultado.
  5. No hay consentimiento, ni interruptor de emergencia, ni saneado en el servidor.
  6. La Edge Function no limita el tamaño del cuerpo ni tiene _timeout_.
- La CSP no cambia: el navegador nunca llama a Google, solo a `*.supabase.co`.

## 2. Decisiones que necesitan confirmación

| #   | Decisión                      | Propuesta                                                                                                                                                                                                                                                                                                                                                                                                                          |
| --- | ----------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| D1  | Modelos                       | **Solo capa gratuita.** Lista ordenada de 2-3 modelos Flash/Flash-Lite gratuitos en el secreto `GEMINI_MODELS` (separados por comas). La función prueba el primero y, si Google responde 429 (cuota) o 5xx, pasa al siguiente; así se reparte el cupo gratuito de cada modelo. **Comprobar en la documentación de Gemini qué modelos tienen capa gratuita y sus límites (RPM, RPD) antes de la Fase 2**; no se fijan en el código. |
| D2  | Quién paga                    | **Nadie: sin pagos.** Clave de Google AI Studio en un proyecto **sin facturación activada**; si se agota la cuota gratuita, Google rechaza y la app muestra «IA agotada hoy». Nunca se activa la facturación en ese proyecto. Cuotas por usuario pequeñas (3.2).                                                                                                                                                                   |
| D3  | Quién puede usar la IA        | Solo usuarios con email confirmado, cuenta de más de 24 h y consentimiento activo en Ajustes. Los administradores pueden desactivarla a un usuario concreto.                                                                                                                                                                                                                                                                       |
| D4  | Idiomas                       | `es` y `en`, el que usa la app en ese momento (lo envía el cliente y se valida contra una lista blanca). Si se añaden más diccionarios a la app, se añade el idioma a la lista blanca y a los textos de la función; nada más.                                                                                                                                                                                                      |
| D5  | Alcance de la primera entrega | Fases 0-5 (infraestructura, sugerencias de rituales y apartado). Alta rápida, plan de objetivo y coach semanal en las fases 6-7, cada una detrás de su propio interruptor.                                                                                                                                                                                                                                                         |
| D6  | Datos que salen hacia Google  | Solo el texto que el usuario escribe y, para el coach, agregados numéricos. Nunca nombre de usuario, email, notas ni publicaciones. **En la capa gratuita Google puede usar las peticiones para mejorar sus productos** (comprobar las condiciones vigentes y si cambian en el EEE/Reino Unido/Suiza): la pantalla de consentimiento debe decirlo claramente.                                                                      |

## 3. Diseño de seguridad y límites

### 3.1 Capas de defensa (de fuera hacia dentro)

1. **Google:** proyecto dedicado **sin facturación**, clave restringida a la API de Gemini. Es el tope real: aunque falle todo lo demás, no puede haber cargos y Google corta al agotar la cuota gratuita.
2. **Interruptor global** `ai_config.enabled`: si es `false`, todas las funciones responden `ai_disabled` sin llamar a Google. Lo cambia un admin desde el panel.
3. **Tope global diario:** `ai_config.global_daily_calls` (y, por modelo, una cifra por debajo del RPD gratuito de Google). Al alcanzarlo, `ai_budget_exhausted` hasta el día siguiente (UTC). Protege contra el registro masivo de cuentas, que ningún límite por usuario detiene, y evita agotar la cuota gratuita compartida por todos.
4. **Límites por usuario y función:** por hora, por día y por mes, más un tope de tokens por día. Valores por defecto en la sección 3.2.
5. **Reserva atómica:** la Edge Function reserva el cupo **antes** de llamar a Google con una RPC que toma un único `pg_advisory_xact_lock` para todas las reservas. Dos peticiones simultáneas no pueden superar el límite.
6. **Elegibilidad:** sesión válida, email confirmado, antigüedad mínima, consentimiento vigente y usuario no suspendido.
7. **Validación de entrada:** cuerpo máximo de 4 KB, `Content-Type: application/json`, campos con lista blanca, longitud máxima por campo, idioma `es|en`.
8. **Llamada acotada:** `AbortController` con 8 s por modelo, `maxOutputTokens` por función, salida JSON con `responseSchema`, hasta 3 modelos por petición ante 404/408/429/5xx o _timeout_, sin _streaming_.
9. **Salida no confiable:** se valida y se recorta en el servidor (módulo compartido con el cliente) y otra vez en el cliente. La IA nunca escribe en la base de datos: propone, el usuario confirma y la acción pasa por las RPC normales (`save_goal`, creación de rituales).
10. **Inyección de instrucciones:** las instrucciones van en `systemInstruction`; el texto del usuario va como dato dentro de un bloque delimitado y el esquema de salida impide texto libre fuera de los campos esperados.
11. **Sin secretos ni PII en registros:** no se guardan _prompts_ ni respuestas; solo función, estado, tokens, latencia y fecha.

### 3.2 Límites por defecto (editables en `ai_config`, con techo fijo en SQL)

| Función           | Hora | Día              | Mes | Tokens de salida  | Notas                                                                                               |
| ----------------- | ---- | ---------------- | --- | ----------------- | --------------------------------------------------------------------------------------------------- |
| `suggest_rituals` | 2    | 4                | 30  | 600               |                                                                                                     |
| `quick_add`       | 4    | 8                | 60  | 200               | Entrada de 120 caracteres                                                                           |
| `goal_plan`       | 1    | 2                | 10  | 800               |                                                                                                     |
| `weekly_coach`    | 1    | 1                | 5   | 500               | Una por semana y usuario; se guarda en el idioma en que se pidió                                    |
| **Total usuario** | 5    | 10               | 80  | 12 000 tokens/día |                                                                                                     |
| **Global**        | —    | 300 llamadas/día | —   | —                 | Calibrar con los RPD gratuitos reales de los modelos elegidos; el tope es por llamada, no por coste |

Los techos absolutos (`least(valor, techo)`) están en la función SQL, de modo que ni un valor mal puesto en `ai_config` permite superar la cuota gratuita. Si una llamada cae al modelo de respaldo cuenta como una sola para el usuario.

### 3.3 Reglas que no se negocian

- La clave de Gemini solo existe como secreto de Supabase (`supabase secrets set GEMINI_API_KEY=...`). Nunca en `.env`, ni en el bundle, ni en el repositorio. Se envía en la cabecera `x-goog-api-key`, no en la URL, para que no aparezca en registros.
- Las RPC de reserva y cierre **no son ejecutables por `authenticated`**: solo por `service_role`, y la Edge Function pasa el `user_id` ya verificado con el JWT. El usuario no puede ni consumir ni «devolver» cupo.
- Cada cambio de seguridad o de reglas lleva test en `supabase/tests/` (regla del proyecto).
- Migraciones nuevas, nunca editar las aplicadas.

## 4. Fases y tareas

### Fase 0 · Preparación

- [x] Crear `feat/ai-gemini` desde `dev`. Ejecutar `pnpm format:check && pnpm typecheck && pnpm lint && pnpm test:db && pnpm build` y `pnpm vitest run --maxWorkers=2`; anotar cualquier fallo previo.
- [x] Responder las decisiones D1-D6 (D2 queda por revisar antes de abrir la app a usuarios del EEE).
- [x] (Manual, usuario) Crear la clave en Google AI Studio sobre un proyecto **sin facturación**, restringirla a la API de Gemini y guardarla solo como secreto de Supabase.
- [x] Leer la documentación vigente de Gemini `generateContent` (cabecera de clave, `systemInstruction`, `generationConfig.responseMimeType`/`responseSchema`, `maxOutputTokens`, `usageMetadata`) y fijar el identificador del modelo.

### Fase 1 · Base de datos: límites, consentimiento y reserva atómica

**Files:** crear `supabase/migrations/20261218000100_ai_limits.sql`, `supabase/tests/ai.test.ts` · modificar `supabase/README.md`, `src/lib/errors.ts`.

- [x] Tests primero (PGlite), en `ai.test.ts`:
  - Un usuario sin consentimiento, sin email confirmado o con menos de 24 h recibe `ai_not_eligible`.
  - Se agota el límite por hora, por día y por mes de una función y el siguiente intento falla con `quota_exceeded` sin insertar fila.
  - El límite de una función no consume el de otra, pero el total de usuario sí se aplica.
  - 10 reservas concurrentes con límite 5: exactamente 5 pasan.
  - Con el interruptor apagado: `ai_disabled`. Con el tope global alcanzado: `ai_budget_exhausted`.
  - `authenticated` y `anon` no pueden ejecutar `ai_reserve` ni `ai_complete`; `service_role` sí.
  - Un usuario no puede leer ni escribir `ai_usage` ni `ai_config` (RLS), y `delete from` de otro usuario no afecta.
  - Un valor de `ai_config` por encima del techo se recorta al techo.
  - Un usuario suspendido o presente en `ai_blocks` no puede reservar.
- [x] Migración:
  - `user_settings.ai_consent_at timestamptz` y tabla `ai_blocks`.
  - `ai_config` (fila única, RLS sin políticas): `enabled`, límites por función, totales por usuario, topes globales.
  - Ampliar `ai_usage`: `feature`, `model`, `status` (`reserved|ok|failed`), `tokens_in`, `tokens_out`, `latency_ms`, `completed_at`. Conservar 35 días; limpieza con `pg_cron` si está disponible o al reservar.
  - `ai_reserve(p_user uuid, p_feature text)` → devuelve `usage_id`. `SECURITY DEFINER`, `search_path` fijo, `pg_advisory_xact_lock` global, comprobaciones de la sección 3.1 y techos con `least`.
  - `ai_complete(p_usage_id, p_status, p_tokens_in, p_tokens_out, p_latency_ms)`: cierra la reserva. Si el estado es `failed` por error de Google, no cuenta para el límite diario (sí para un máximo de 5 fallos por hora, contra bucles de reintentos).
  - `ai_status()` (ejecutable por `authenticated`): devuelve solo para `auth.uid()` el consentimiento, lo que queda por función hoy y el interruptor global. Nada más.
  - `set_ai_consent(p_enabled boolean)` para `authenticated`; revocar elimina el consentimiento y no borra historial.
  - Retirar `consume_ai_quota` (`drop function`) y revocar permisos del resto a `public`/`anon`/`authenticated` según corresponda.
- [x] Añadir `ai_disabled`, `ai_budget_exhausted`, `ai_not_eligible` y `ai_unavailable` a `src/lib/errors.ts` con sus textos en `es.ts` y `en.ts`.
- [x] `pnpm test:db`. Commit `feat(db): add strict AI limits, consent and atomic reservation`.

### Fase 2 · Edge Function `ai-assist`

**Files:** crear `supabase/functions/ai-assist/index.ts`, `supabase/functions/_shared/gemini.ts`, `_shared/aiGuard.ts`, `_shared/aiSchemas.ts` y sus tests `*.test.ts` · retirar `supabase/functions/ai-suggest-rituals/` · modificar `.github/workflows/ci.yml`, `supabase/README.md`.

- [x] Tests con Vitest (`pnpm test:functions`, sin Deno) y `fetch` simulado. La lógica vive en módulos TypeScript puros con dependencias inyectadas y `index.ts` solo hace de pegamento con Deno:
  - Sin `Authorization` → 401. Método distinto de POST → 405. Cuerpo > 4 KB → 413. Campo desconocido o función no permitida → 400.
  - `ai_reserve` rechaza → 429/403 con el código correcto y **sin** llamar a Gemini.
  - Gemini responde 500 dos veces → `ai_unavailable` y la reserva se cierra como `failed`.
  - Gemini tarda más de 8 s → se aborta y se cierra como `failed`.
  - Respuesta con JSON roto, campos extra o textos largos → se sanea o se descarta; nunca se devuelve texto sin validar.
  - La clave no aparece en ninguna respuesta ni en `console.*`.
  - Un texto de usuario que intenta cambiar las instrucciones («ignora lo anterior…») no altera el esquema de salida.
- [x] `_shared/gemini.ts`: cliente mínimo (`fetch`, cabecera `x-goog-api-key`, `AbortController`, lectura de `usageMetadata`) con **cadena de modelos**: lee `GEMINI_MODELS`, prueba cada uno por orden y salta al siguiente ante 429/5xx/_timeout_ (máximo 3 intentos por petición). Si todos fallan, `ai_unavailable`. Registra el modelo que respondió. Sin dependencias nuevas. Test: el primer modelo da 429 y responde el segundo; todos dan 429 y se cierra la reserva como `failed`.
- [x] `_shared/aiGuard.ts`: valida JWT con `getCaller`, cuerpo y tamaño, llama a `ai_reserve` con el cliente `service_role`, ejecuta la función y siempre cierra con `ai_complete` (en `finally`).
- [x] `_shared/aiSchemas.ts`: por función, esquema de entrada, `systemInstruction`, `responseSchema` y saneado de salida. Compartir la lógica de `src/services/ai/sanitize.ts` o duplicarla con un test que compruebe que ambas coinciden.
- [x] `ai-assist/index.ts`: enruta por `feature`, devuelve JSON con `{ data }`; el cupo restante lo da `ai_status`.
- [x] CORS: exigir `ALLOWED_ORIGIN` en producción (sin él, la función responde 500 al arrancar en vez de usar `*`).
- [x] `verify_jwt`: no hace falta `config.toml`; Supabase lo exige por defecto (igual que `delete-account`) y además la función valida el token con `getCaller`.
- [x] Añadir `pnpm test:functions` a `ci.yml` y a `pnpm verify` (cubre `ai-assist`; `delete-account` sigue sin tests).
- [x] Commit `feat(ai): add the Gemini-backed ai-assist Edge Function`.

### Fase 3 · Cliente: servicio, hook y errores

**Files:** modificar `src/services/ai/index.ts`, `types.ts` · crear `src/hooks/useAi.ts`, tests en `src/services/ai/test/` y `src/hooks/test/`.

- [x] Tests: `getAiProvider()` devuelve el proveedor deshabilitado con el flag apagado; `edgeFunctionProvider` mapea 429/403/501 a los errores de `errors.ts`; la salida se vuelve a sanear.
- [x] Extender `AiProvider` con `quickAdd`, `planGoal` y `weeklyCoach` (cada una con su tipo de entrada/salida estricto). Todas llaman a `supabase.functions.invoke('ai-assist', ...)`.
- [x] `useAiStatus()` (consulta `ai_status`) y `useAiConsent()` (mutación `set_ai_consent`), con invalidación de `ai-status`.
- [x] Commit `feat(ai): client provider and hooks for ai-assist`.

### Fase 4 · Ajustes y consentimiento

**Files:** modificar `SettingsPage.tsx`, `es.ts`, `en.ts` · test de página.

- [x] Sección «Inteligencia artificial» en Ajustes: interruptor de consentimiento con texto claro (qué se envía a Google, qué no, límites diarios y cómo revocar).
- [x] Sin consentimiento, el apartado y los botones de IA no se muestran activos y explican por qué.
- [x] Test: activar y desactivar el consentimiento llama a la RPC y actualiza el estado.
- [x] Commit `feat(settings): AI consent toggle`.

### Fase 5 · Apartado Oráculo y sugerencias de rituales (primera entrega)

**Files:** crear `src/features/oracle/pages/OraclePage.tsx`, `src/components/oracle/*` · modificar `src/App.tsx` (ruta lazy y `PAGE_TITLES`), `AppLayout.tsx` (menú, visible solo con `VITE_AI_ENABLED=true`), `es.ts`, `en.ts`.

- [x] Página con medidor de uso («Te quedan 7 de 10 consultas hoy»), estado de consentimiento y estados de error y de límite agotado con `errorMessage(error, t)`.
- [x] Sugerencias: campo de objetivo (200 caracteres), envío, lista con casillas y vista previa; solo se crean los rituales marcados, con las RPC y validaciones existentes. Se pasan al servidor los títulos existentes (máx. 50) para evitar duplicados y se respeta el bloqueo de dificultad `master`.
- [x] Botón de envío deshabilitado mientras hay una petición en curso y tras agotar el cupo (evita doble clic y reintentos).
- [x] Tests de página: estados vacío, cargando, límite alcanzado, error y creación solo de los marcados. Revisión a 390 px y en inglés.
- [x] Commit `feat(oracle): AI ritual suggestions page`.

### Fase 6 · Alta rápida y plan para un objetivo

- [x] `quick_add`: «Leer 20 min cada noche» → `{title, frequency, difficulty}`; rellena el formulario de `HabitsPage` sin guardar. Esquema estricto y validación con `utils/validation.ts`.
- [x] `goal_plan`: desde `GoalsPage`, propone rituales vinculados, `target_value` y fecha; el usuario edita y confirma, y solo entonces se llama a `save_goal`. Validar que `target_value` y fecha caben en los límites de `save_goal`.
- [x] Tests de servidor (Deno) y de cliente por función. Commits `feat(habits): AI quick add` y `feat(goals): AI goal plan`.

### Fase 7 · Coach semanal

- [x] Migración con `ai_coach_reports (user_id, week_start, content, created_at, unique(user_id, week_start))`, RLS de solo lectura del propio usuario; escritura únicamente por `service_role`.
- [x] La Edge Function calcula los agregados en el servidor (`my_stats`, cumplimiento por ritual y día de la semana) y envía solo números a Gemini. Si ya existe el informe de la semana, lo devuelve sin llamar a Google ni gastar cupo.
- [x] Tarjeta en el Altar o el Oráculo con el último informe. Tests: una sola llamada por semana y usuario, sin nombres ni textos libres en el _prompt_.
- [x] Commit `feat(oracle): weekly AI coach`.

### Fase 8 · Administración y observabilidad

- [x] RPC `admin_ai_overview()` y `admin_set_ai_config()` (con registro de auditoría): llamadas y tokens de hoy y del mes, usuarios con más consumo, errores por tipo, interruptor global y límites.
- [x] Pestaña «IA» en `AdminPage` con el interruptor de emergencia y la posibilidad de bloquear a un usuario (`ai_blocks`).
- [x] Alerta en `error_logs` cuando se alcanza el 80 % del tope global.
- [x] Tests de permisos: un no administrador no puede leer ni cambiar nada.
- [x] Commit `feat(admin): AI usage overview and kill switch`.

### Fase 9 · Documentación, verificación y despliegue

- [x] Actualizar `README.md` (funcionalidad y sección de seguridad), `supabase/README.md` (migraciones, función `ai-assist`, secretos `GEMINI_API_KEY`, `GEMINI_MODELS`, `ALLOWED_ORIGIN`), `.env.example`, `CLAUDE.md` (sección AI) y marcar los puntos hechos en `features.md` sección 12.
- [x] Todas las comprobaciones de `pnpm verify` en verde, lanzadas por separado (2026-12-23).
- [ ] Prueba manual en un proyecto de Supabase de pruebas con una clave de pruebas: agotar cada límite, apagar el interruptor, revocar el consentimiento, enviar una entrada con instrucciones maliciosas y confirmar en el panel de Google que las llamadas por modelo coinciden con `ai_usage`.
- [x] Despliegue (solo demo local): `supabase secrets set ...`, `supabase functions deploy ai-assist`, aplicar migraciones, activar `VITE_AI_ENABLED=true` solo en el entorno que corresponda. Empezar con límites bajos y subirlos tras una semana de datos.

## 5. Riesgos

| Riesgo                                                                                         | Mitigación                                                                                                                        |
| ---------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| Registro masivo de cuentas para saltar los límites                                             | Tope global, email confirmado, antigüedad mínima, consentimiento, cuota en Google y alerta                                        |
| Condición de carrera al reservar cupo                                                          | `pg_advisory_xact_lock` global; PGlite ejecuta en serie, así que el bloqueo no tiene test automático                              |
| Agotar la cuota gratuita de Google                                                             | Cuotas por usuario pequeñas, tope global por debajo del RPD, cadena de modelos de respaldo, interruptor, mensaje «IA agotada hoy» |
| Inyección de instrucciones en el texto del usuario                                             | `systemInstruction`, esquema de salida, validación servidor y cliente, la IA no escribe en la base                                |
| Fuga de la clave                                                                               | Solo secreto del servidor, cabecera y no URL, sin registrar peticiones, rotación documentada                                      |
| Datos personales enviados a un tercero (la capa gratuita puede usarlos para mejorar productos) | Solo entrada explícita y agregados, consentimiento informado que lo advierte, sin guardar _prompts_                               |
| Google caído o lento                                                                           | _Timeout_ de 8 s por modelo, modelo de respaldo, errores que no consumen cupo diario, mensaje claro en la interfaz                |
| Respuesta inapropiada o inútil                                                                 | Vista previa obligatoria, saneado, y la persona confirma siempre antes de crear nada                                              |

## 6. Criterios de aceptación

- Con `VITE_AI_ENABLED=false` o el interruptor apagado no sale ninguna llamada a Google. Nunca se activa la facturación del proyecto de Google.
- Ninguna ruta del cliente contiene claves ni llama a un modelo; la CSP no cambia.
- Superar cualquier límite devuelve un error traducido y **no** llama a Gemini ni gasta cupo.
- 10 peticiones simultáneas con cupo 5 consumen exactamente 5.
- El usuario no puede ejecutar `ai_reserve`/`ai_complete` ni leer `ai_usage`/`ai_config`.
- Cada función tiene tests de servidor, de cliente y de base de datos; `pnpm verify` (incluye `test:functions`) pasa en CI.
- La documentación describe la configuración, los límites y cómo apagar la IA.
