# Seguridad

Lo peor que puede pasar: que alguien lea o cambie datos de otra persona, o que se convierta en administrador.

Para avisar de una vulnerabilidad, sigue [`SECURITY.md`](../SECURITY.md). Este documento explica qué se protege y cómo; [`guia-seguridad-web.md`](guia-seguridad-web.md) explica los conceptos con ejemplos.

## Qué protegemos

| Qué                            | Dónde vive                                                   | Si se filtra o se cambia                       |
| ------------------------------ | ------------------------------------------------------------ | ---------------------------------------------- |
| Cuentas y sesiones             | Supabase Auth; la sesión, en el navegador                    | Suplantación                                   |
| Hábitos, historial y objetivos | `rituals`, `ritual_logs`, `goals`                            | Se expone la rutina de una persona             |
| Esencia, inventario y logros   | `profiles`, `inventory`, `active_buffs`, `user_achievements` | El juego y los rangos dejan de valer           |
| Permiso de administrador       | `profiles.is_admin`                                          | Control de la moderación, los usuarios y la IA |
| Claves de servicio y de Gemini | Secretos de Supabase                                         | Acceso total a los datos, o cuota agotada      |

## Quién podría hacer daño

- **Usuario normal:** puede llamar a la API sin la pantalla, repetir peticiones, abrir dos pestañas y cambiar el reloj o la zona horaria. No puede saltarse RLS ni escribir en las tablas que solo escribe el servidor.
- **Usuario sin sesión:** tiene la clave `anon`, que es pública. No puede ejecutar funciones salvo concesión explícita.
- **Autor de contenido:** puede publicar textos hostiles, poner un avatar externo o intentar dar órdenes a la IA. No puede publicar como sistema.
- **Administrador:** además de moderar, RLS le deja leer los rituales, el historial, los objetivos y los perfiles de todos, y cambiar rituales, perfiles y publicaciones. Puede nombrar administradores y cambiar los límites de la IA. El panel no deja suspender a otro administrador, pero un `update` directo sí: una cuenta de administrador robada lo controla casi todo.

## Defensas

Las migraciones están en `supabase/migrations/` y los tests en `supabase/tests/`, salvo que se diga otra cosa.

| Amenaza                                         | Defensa                                                                                                                     | Test                                         |
| ----------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------- |
| Tabla nueva sin proteger                        | RLS en todas las tablas públicas                                                                                            | `migrations.test.ts`                         |
| Forjar inventario, ventajas, registros o logros | Solo escriben funciones `SECURITY DEFINER`                                                                                  | `security.test.ts`                           |
| Darse esencia o permisos de administrador       | Trigger `protect_profile_fields`; la API no puede crear ni borrar perfiles                                                  | `security.test.ts`, `hardening.test.ts`      |
| Leer datos privados de otros                    | RLS y la vista `public_profiles`, solo con columnas públicas                                                                | `security.test.ts`                           |
| Escribir en otra cuenta a través de una vista   | Las vistas son de solo lectura para la API                                                                                  | `hardening.test.ts`                          |
| Ejecutar funciones sin sesión                   | Sin permiso para `anon` por defecto; solo `is_admin` e `is_api_role`, que usa RLS                                           | `hardening.test.ts`                          |
| Completar fechas arbitrarias                    | `complete_ritual` calcula el día en el servidor                                                                             | `gameplay.test.ts`                           |
| Spam                                            | Límites por usuario que no se reinician al borrar (`rate_limit_events`), con la fecha del servidor, y reportes únicos       | `hardening.test.ts`, `security.test.ts`      |
| Publicar o editar estando suspendido            | Políticas con `is_suspended`                                                                                                | `moderation.test.ts`, `hardening.test.ts`    |
| Falsear rachas con una copia                    | El historial importado no cuenta (`compute_streak`)                                                                         | `hardening.test.ts`                          |
| Agotar la IA                                    | `ai_reserve`, solo para `service_role`, con topes fijos; el global cuenta todas las llamadas a Google, también las fallidas | `ai.test.ts`                                 |
| Órdenes ocultas en el texto para la IA          | Texto delimitado y salida validada (`supabase/functions/_shared/`)                                                          | `supabase/functions/_shared/aiGuard.test.ts` |
| Scripts o marcos ajenos                         | CSP en `vercel.json` y `docker/security-headers.conf`: se cambian los dos a la vez                                          | `src/test/securityHeaders.test.ts`           |
| Borrar la cuenta de otro                        | `delete-account` usa el usuario del token, no el cuerpo                                                                     | Ninguno                                      |

Además:

- **Cuenta:** contraseña de 8 caracteres como mínimo, y hay que repetirla para cambiarla.
- **IA:** el permiso se puede retirar siempre, y al hacerlo se borran los informes semanales. No se guarda el texto enviado ni las respuestas, salvo ese informe. Un administrador puede apagarla para todos (`ai_config.enabled`); `VITE_AI_ENABLED` solo oculta la interfaz.
- **Moderación:** borrar contenido, suspender y cambiar la IA desde el panel queda en `moderation_actions`.
- **Errores:** `error_logs` tiene límites de tamaño y de 60 por persona y hora. Un error nuevo avisa a los administradores en la campana (`error_alerts`). Nadie puede silenciar un aviso del servidor escribiendo antes el mismo texto, y cada persona puede provocar dos avisos por hora como mucho, con un tope común de diez para los errores del navegador (`supabase/tests/error-alerts.test.ts`). No se registran los errores sin sesión iniciada.

## Cuenta de prueba

Su contraseña es pública (`VITE_DEMO_*` y `/login`), así que cualquiera puede llamar a la API como ella. Los límites están en `20261227000200_demo_account.sql` y se comprueban en `supabase/tests/demo.test.ts`.

- **No puede** cambiar su contraseña, correo, nombre ni foto, vincular otra cuenta, añadir un segundo factor ni borrarse.
- **No llega a otras personas:** no publica, comenta, da me gusta, sigue ni reporta. Tampoco usa la IA ni escribe en `error_logs`.
- **Se reinicia** al entrar desde el botón, como mucho cada 30 minutos (`reset_demo_account`), y tiene un tope de filas.
- Solo se activa por SQL (`profiles.is_demo`) y no puede ser administradora.

## Riesgos aceptados

- **Cuenta de prueba compartida:** hasta el siguiente reinicio, una persona puede leer o borrar lo que escribió otra. También puede cerrar la sesión de todas con una llamada directa a la API.
- **Lectura del Coven con la cuenta de prueba:** cualquiera lee las publicaciones y los perfiles públicos sin registrarse.
- **Correo de la cuenta de prueba a la vista:** cualquiera puede pedir recuperaciones de contraseña para él y gastar el cupo de envíos.
- **Marcar rituales sin cumplirlos:** la app confía en la persona. No añadas comprobaciones.
- **Avatares en servidores ajenos:** ese servidor ve la IP de quien carga la imagen. Solo se exige `https` y no se envía la página de origen.
- **IA en la capa gratuita de Google:** puede usar los textos para mejorar sus productos. Se avisa y se pide permiso. Solo vale para la demo local: antes de abrirla a usuarios hay que revisar la decisión D2 de [`plan-ia-gemini.md`](plan-ia-gemini.md).
- **Avisos de errores del navegador:** varias cuentas a la vez pueden gastar el tope común y retrasar los avisos reales. Los del servidor no dependen de ese tope.

## Decidido y sin construir

- **Segundo factor:** obligatorio para administradores y recomendado para todos los demás. Todavía no está hecho.

## Nunca

- Poner una clave privada en una variable `VITE_*`: acaba en el navegador.
- Llamar a un modelo de IA desde el navegador, ni guardar los textos enviados.
- Enviar a la IA el nombre, el correo o las publicaciones.
- Editar una migración ya aplicada: se crea otra, con su test.
- Decidir recompensas, fechas o permisos en el cliente.
- Registrar correos o datos personales en `error_logs` (`src/lib/observability.ts`). El código solo oculta los correos del contexto: el mensaje y la traza del error van tal cual, así que no pongas datos personales en un `Error`.
