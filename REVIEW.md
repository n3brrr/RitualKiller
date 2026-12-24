# Revisión

El contexto general está en `CLAUDE.md`; las amenazas, en `docs/SECURITY.md`.

## Siempre de riesgo alto

Cualquier cambio aquí es de riesgo alto, por pequeño que sea:

- `supabase/migrations/`: permisos, economía y datos de todos. Se aplican una vez y no se editan.
- `supabase/functions/`: usan la clave de servicio, borran cuentas y llaman a la IA.
- `src/features/auth/`, `src/components/auth/` y `src/services/authService.ts`: sesión y acceso.
- `src/utils/exportImport.ts`: entrada de datos ajenos.
- `vercel.json` y `docker/`: cabeceras de seguridad.
- `.github/workflows/`: decide qué se comprueba.
- `.claude/settings.json`: qué puede leer y hacer Claude sin preguntar.

El resto: **medio** si cambia una pantalla o lo que hace la app; **bajo** si solo son textos, estilos o documentos.

## Comprobar siempre

- Una tabla nueva tiene RLS y un test con el usuario equivocado.
- Una **columna** nueva en una tabla que el usuario puede escribir: ¿puede falsearla por la API? Si la calcula el servidor, su trigger la protege y hay un test.
- Una función nueva retira el permiso a `public`, `anon` y `authenticated`, lo concede solo a quien la usa, comprueba `auth.uid()` y fija `search_path`. Supabase se lo da a `authenticated` por defecto.
- Una vista nueva es de solo lectura para la API: Supabase concede todos los permisos por defecto.
- Una regla sobre `update` también se cumple borrando y volviendo a insertar.
- Un trigger que usa `is_api_role()` es `SECURITY INVOKER`.
- La migración sirve con datos que ya existen, no solo con la base vacía.
- Solo `src/services/`, la autenticación y `src/lib/observability.ts` hablan con `supabase`.
- Una mutación invalida las consultas que cambia.
- Todo texto visible está en `es.ts` y `en.ts`, sin frases concatenadas.
- «Hoy» sale del servidor (`user_today`), no del reloj del dispositivo.
- Si cambia la CSP, cambia en `vercel.json` y en `docker/security-headers.conf`.
- Ningún test se ha borrado, saltado o aflojado sin explicarlo en el PR.

## Cómo informar

- Todos los hallazgos reales, con archivo y línea, ordenados por impacto.
- Di si lo causa este cambio o ya estaba.
- Si es grave, cómo reproducirlo. Un agujero abierto se avisa en privado, no en el PR: el repositorio es público.

## No informar

- Estilo y formato: los llevan Prettier y ESLint.
- `pnpm-lock.yaml` y las skills de terceros en `.claude/skills/`.
- Los riesgos aceptados de `docs/SECURITY.md`.
