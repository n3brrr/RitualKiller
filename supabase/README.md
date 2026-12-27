# Supabase

## Migraciones

Aplica todas las migraciones de `supabase/migrations/` en orden, con la CLI de
Supabase (`supabase db push`) o pegando los archivos en el SQL Editor:

| Migración                                             | Contenido                                                                                                                                                                         |
| ----------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `20261113000100_schema.sql`                           | Tablas, catálogo de la tienda y trigger `handle_new_user`.                                                                                                                        |
| `20261113000200_rls.sql`                              | Políticas RLS iniciales.                                                                                                                                                          |
| `20261113000300_functions.sql`                        | RPC iniciales (completar, comprar, admin...).                                                                                                                                     |
| `20261116000100_ai_quota.sql`                         | Tabla y cuota iniciales de IA (sustituidas por `20261218000100`).                                                                                                                 |
| `20261116000200_security_hardening.sql`               | Bloqueo de escrituras directas, reglas de rituales, `public_profiles`, límites y permisos.                                                                                        |
| `20261116000300_gameplay_rules.sql`                   | Zona horaria, ventana hoy/ayer, rachas desde el historial, efectos de objetos y archivado.                                                                                        |
| `20261116000400_progress_and_import.sql`              | Esencia acumulada, logros en servidor, estadísticas, objetivos con `goal_rituals` e importación.                                                                                  |
| `20261116000500_account.sql`                          | Perfil y ajustes garantizados, idioma en `profiles.locale`, retirada de `delete_my_data`.                                                                                         |
| `20261116000600_moderation_and_profiles.sql`          | Suspensiones, acciones de moderación auditadas y perfiles públicos ampliados.                                                                                                     |
| `20261118000100_social_notifications_and_streaks.sql` | Rango por esencia acumulada en `public_profiles`, notificaciones sociales y rachas con _gaps-and-islands_.                                                                        |
| `20261218000100_ai_limits.sql`                        | Límites estrictos de IA: interruptor, tope global, cuotas por usuario y función, consentimiento y reserva atómica (`ai_reserve`, solo `service_role`). Retira `consume_ai_quota`. |
| `20261218000200_ai_coach_and_admin.sql`               | Informe semanal del coach (solo agregados numéricos), aviso al 80 % del tope global y controles de IA para administradores.                                                       |
| `20261223000100_ai_review_fixes.sql`                  | Cupo restante real en `ai_status`, bloqueados siempre visibles en el panel y 5 informes del coach al mes.                                                                         |
| `20261224000100_protect_best_streak.sql`              | `best_streak` solo lo calcula el servidor.                                                                                                                                        |
| `20261224000200_close_api_bypasses.sql`               | Perfiles y vistas sin escritura directa, funciones cerradas a `anon`, fechas del servidor en los límites y rachas sin historial importado.                                        |
| `20261224000300_ai_call_limits.sql`                   | El tope global de IA cuenta todas las llamadas a Google (`ai_daily_calls`), también las fallidas; máximo de fallos diarios por usuario.                                           |
| `20261224000400_rate_limit_events.sql`                | Los límites contra el spam cuentan eventos que el usuario no puede borrar; la poción ignora el historial importado.                                                               |
| `20261224000500_ai_consent_withdrawal.sql`            | Retirar el permiso de IA borra los informes semanales; no se guardan informes sin permiso.                                                                                        |
| `20261227000100_error_alerts.sql`                     | Avisa a los administradores de los errores nuevos (`error_alerts`) y limita cuántos puede registrar cada persona.                                                                 |
| `20261227000200_demo_account.sql`                     | Cuenta de prueba compartida (`profiles.is_demo`): credenciales bloqueadas, sin contacto con otras personas, tope de filas y reinicio (`reset_demo_account`).                      |

Las migraciones nuevas adaptan los datos existentes: rellenan los perfiles o
ajustes que falten, evalúan los logros ya conseguidos, migran los objetivos al nuevo
modelo y limpian datos forjados (ventajas con multiplicador imposible, reportes
duplicados, avatares no `https`). Cada archivo debe aplicarse una sola vez.

### Tests de la base de datos

`pnpm test:db` aplica todas las migraciones sobre un Postgres en memoria (PGlite,
sin Docker) con un _stub_ mínimo de Supabase (`tests/support/supabase-stub.sql`) y
ejecuta los tests de `supabase/tests/` como los roles `anon` y `authenticated`.

## Cuenta de prueba (opcional)

`20261227000200_demo_account.sql` añade `profiles.is_demo`: bloquea las credenciales de esa cuenta, la aísla de las demás personas, limita sus filas y permite reiniciarla.

**El orden importa:** si las variables llegan a la web antes de marcar la cuenta, publicas una cuenta normal que cualquiera puede quedarse.

1. Aplica `20261227000200_demo_account.sql`.
2. En Authentication → Users → Add user, crea el usuario con el correo confirmado. Usa un buzón tuyo (ahí llegan los correos de recuperación) y una contraseña que no uses en otro sitio.
3. En el SQL Editor, ponle nombre y márcala:

   ```sql
   update public.profiles set username = 'cuenta_de_prueba', is_demo = true
   where id = (select id from auth.users where email = 'el-correo@example.com');
   ```

4. Comprueba que está protegida: entra con ella y, en la consola del navegador o con `curl`, intenta cambiar la contraseña (`PUT /auth/v1/user`). Tiene que fallar con `demo_account`.
5. Define `VITE_DEMO_EMAIL` y `VITE_DEMO_PASSWORD` y vuelve a desplegar la web.

Si activas las _passkeys_ de Supabase Auth después de aplicar la migración, comprueba antes que la cuenta de prueba no puede registrar una.

**Para retirarla o cambiar su contraseña**, bórrala y crea otra. Nunca la dejes con `is_demo = false`: su contraseña ya la conoce cualquiera. Las dos sentencias van en la misma transacción:

```sql
begin;
update public.profiles set is_demo = false
where id = (select id from auth.users where email = 'el-correo@example.com');
delete from auth.users where email = 'el-correo@example.com';
commit;
```

## Edge Functions

```bash
supabase functions deploy delete-account
supabase functions deploy ai-assist   # opcional, solo con IA activada
```

- `delete-account` necesita el secreto `SUPABASE_SERVICE_ROLE_KEY` (disponible por
  defecto en las funciones de Supabase). Borra el usuario de Auth y, en cascada,
  todos sus datos.
- `ai-assist` es el único punto de entrada de la IA (Oráculo). Valida la sesión,
  reserva la cuota de forma atómica (`ai_reserve`, solo `service_role`), llama a
  Gemini con una cadena de modelos de la capa gratuita y devuelve JSON validado.
  Aplica siempre las migraciones **antes** de desplegarla.
  Secretos: `GEMINI_API_KEY` (clave de Google AI Studio de un proyecto **sin
  facturación**), `GEMINI_MODELS` (identificadores separados por comas, por orden
  de preferencia) y `ALLOWED_ORIGIN` (obligatorio: sin él la función responde 500).
  La IA está apagada por defecto: un administrador pone `ai_config.enabled = true`
  y el cliente necesita `VITE_AI_ENABLED=true`. Los tests de su lógica están en
  `supabase/functions/_shared/*.test.ts` (`pnpm test:functions`).
- `ALLOWED_ORIGIN` restringe el CORS de las funciones a tu dominio (obligatorio para `ai-assist`).

## Configuración de Auth (panel de Supabase)

Estas opciones no se pueden fijar desde las migraciones:

- **Password min length**: 8 (igual que la validación del cliente).
- **Leaked password protection**: activada.
- **Secure password change**: activada (el cliente ya pide la contraseña actual).
- **Site URL / Redirect URLs**: incluye `https://tu-dominio/auth/callback` y
  `https://tu-dominio/reset-password`.

## Administración

El primer administrador se promociona desde el SQL Editor:

```sql
update public.profiles set is_admin = true where username = 'tu_usuario';
```
