# Seguridad

Lo peor que puede pasar: que alguien lea o cambie datos de otra persona, o que se convierta en administrador.

Para avisar de una vulnerabilidad, sigue [`SECURITY.md`](../SECURITY.md). Este documento explica qué se protege y cómo.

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
- **Administrador:** puede leer reportes, borrar contenido y suspender. No puede suspender a otro administrador.

## Defensas

Las migraciones están en `supabase/migrations/` y los tests en `supabase/tests/`, salvo que se diga otra cosa.

| Amenaza                                         | Defensa                                                                            | Test                                         |
| ----------------------------------------------- | ---------------------------------------------------------------------------------- | -------------------------------------------- |
| Tabla nueva sin proteger                        | RLS en todas las tablas públicas                                                   | `migrations.test.ts`                         |
| Forjar inventario, ventajas, registros o logros | Solo escriben funciones `SECURITY DEFINER`                                         | `security.test.ts`                           |
| Darse esencia o permisos de administrador       | Trigger `protect_profile_fields`                                                   | `security.test.ts`                           |
| Leer datos privados de otros                    | Vista `public_profiles`                                                            | `security.test.ts`                           |
| Ejecutar funciones sin sesión                   | Sin permiso para `anon` por defecto                                                | `security.test.ts`                           |
| Completar fechas arbitrarias                    | `complete_ritual` calcula el día en el servidor                                    | `gameplay.test.ts`                           |
| Spam                                            | Límites por usuario y reportes únicos                                              | `security.test.ts`                           |
| Publicar estando suspendido                     | Políticas con `is_suspended`                                                       | `moderation.test.ts`                         |
| Agotar la IA                                    | `ai_reserve`, solo para `service_role`, con topes fijos                            | `ai.test.ts`                                 |
| Órdenes ocultas en el texto para la IA          | Texto delimitado y salida validada (`supabase/functions/_shared/`)                 | `supabase/functions/_shared/aiGuard.test.ts` |
| Scripts o marcos ajenos                         | CSP en `vercel.json` y `docker/security-headers.conf`: se cambian los dos a la vez | Ninguno                                      |
| Borrar la cuenta de otro                        | `delete-account` usa el usuario del token, no el cuerpo                            | Ninguno                                      |

## Riesgos aceptados

- **Marcar rituales sin cumplirlos:** la app confía en la persona. No añadas comprobaciones.
- **Avatares en servidores ajenos:** ese servidor ve la IP de quien carga la imagen. Solo se exige `https` y no se envía la página de origen.
- **IA en la capa gratuita de Google:** puede usar los textos para mejorar sus productos. Se avisa y se pide permiso. Solo vale para la demo local: antes de abrirla a usuarios hay que revisar la decisión D2 de [`plan-ia-gemini.md`](plan-ia-gemini.md).

## Decidido y sin construir

- **Segundo factor:** obligatorio para administradores y recomendado para todos los demás. Todavía no está hecho.

## Nunca

- Poner una clave privada en una variable `VITE_*`: acaba en el navegador.
- Llamar a un modelo de IA desde el navegador, ni guardar los textos enviados.
- Enviar a la IA el nombre, el correo o las publicaciones.
- Editar una migración ya aplicada: se crea otra, con su test.
- Decidir recompensas, fechas o permisos en el cliente.
- Registrar correos o datos personales en `error_logs` (`src/lib/observability.ts`).
