# Seguridad web explicada con este proyecto

Tres ideas: cómo sabe el servidor quién eres (sesión), cómo se evita que otra web actúe en tu nombre (CSRF) y cómo se decide qué filas puedes tocar (permisos por fila). El inventario completo de amenazas y defensas está en [`SECURITY.md`](SECURITY.md).

## 1. Sesiones

HTTP no recuerda nada entre peticiones: cada una tiene que demostrar quién la envía.

**Cómo funciona aquí**

1. `LoginPage` envía email y contraseña a Supabase Auth.
2. Supabase devuelve dos tokens:
   - **Access token:** un JWT, es decir, un texto firmado que dice «soy el usuario X» y caduca pronto (una hora por defecto). La firma impide cambiarlo, pero cualquiera que lo tenga puede leerlo y usarlo.
   - **Refresh token:** sirve para pedir otro access token cuando caduca.
3. La librería los guarda en `localStorage` (`persistSession: true` en `src/lib/supabase.ts`) y añade `Authorization: Bearer <token>` a cada petición.
4. Postgres lee el token y `auth.uid()` devuelve el id de esa persona.

**El riesgo:** cualquier JavaScript que se ejecute en la página puede leer `localStorage`. Si alguien consigue inyectar un script (XSS), se lleva la sesión.

**Qué lo frena**

- React escapa el texto: una publicación con `<script>` se ve como texto.
- La CSP (`script-src 'self'`) prohíbe scripts de fuera y en línea. `connect-src` impide enviar datos con `fetch` a otros servidores. No es una barrera total: `img-src` permite imágenes de cualquier web, por los avatares externos.
- Cambiar la contraseña pide la actual (`changePassword` en `src/services/authService.ts`): una sesión robada no basta para quedarse la cuenta desde la pantalla. Frente a llamadas directas a la API depende de _Secure password change_, que se activa en el panel de Supabase.

**La alternativa** es una cookie `HttpOnly`, que JavaScript no puede leer. Necesita un servidor propio que la ponga, y este proyecto no lo tiene. Además abre otro problema: el siguiente.

**Cerrar sesión** invalida el refresh token, pero un access token ya emitido vale hasta que caduca. Por eso dura poco.

## 2. CSRF

_Cross-Site Request Forgery_: otra web hace que **tu navegador** envíe una petición a un sitio donde tienes la sesión abierta.

**Ejemplo con cookies.** Tu banco te identifica con una cookie. Visitas `malo.com`, que contiene un formulario oculto hacia `banco.com/transferir`. El navegador añade la cookie del banco solo, y el banco cree que eres tú.

**Por qué aquí no funciona.** La sesión no viaja en una cookie, sino en la cabecera `Authorization`, que añade nuestro código. El navegador nunca la pone solo, y `malo.com` no puede leer el `localStorage` de otro dominio. La petición llegaría sin token, y sin token no hay permisos.

| Dónde se guarda la sesión | XSS puede robarla                        | CSRF es posible           |
| ------------------------- | ---------------------------------------- | ------------------------- |
| `localStorage` + cabecera | Sí                                       | No                        |
| Cookie `HttpOnly`         | No, aunque el script puede actuar por ti | Sí, si no se pone defensa |

Con cookies, las defensas son `SameSite=Lax` o `Strict`, un token anti-CSRF y comprobar la cabecera `Origin`.

**CORS no es la defensa contra CSRF.** CORS decide si otra web puede **leer** la respuesta. Un formulario simple se envía igualmente.

## 3. Permisos por fila (RLS)

La clave `anon` es pública: cualquiera puede llamar a la API sin pasar por la pantalla. Ocultar un botón no protege nada. Con _Row Level Security_, Postgres añade una condición a cada consulta:

```sql
create policy "rituals_update_own_or_admin" on public.rituals
  for update using (user_id = auth.uid() or public.is_admin())
  with check (user_id = auth.uid() or public.is_admin());
```

- **`using`** decide qué filas **existentes** puedes ver o tocar.
- **`with check`** decide cómo puede **quedar** la fila. Aquí impide coger un ritual tuyo y ponerlo a nombre de otra persona.

Si Bea pide los rituales de Ana, no recibe un error: recibe cero filas.

**RLS protege filas, no columnas.** Puedes editar tu perfil, pero no tu esencia ni `is_admin`, que están en la misma fila. De eso se encarga el trigger `protect_profile_fields`.

**A veces hace falta saltarse RLS.** `complete_ritual` escribe en `ritual_logs`, donde nadie puede escribir directamente. Es `SECURITY DEFINER`: se ejecuta con los permisos de su dueño. Por eso tiene que comprobar ella misma `auth.uid()`, fijar `search_path` y quitar el permiso a quien no deba llamarla.

**Fallos reales que hubo aquí** (`supabase/migrations/20261224000200_close_api_bypasses.sql`):

- El trigger protegía `is_admin` al actualizar. Pero se podía **borrar** el perfil y **volver a insertarlo** como administrador.
- `public_profiles` es una vista que se ejecuta con los permisos de su dueño: escribir a través de ella se saltaba RLS.

Los dos tienen un test en `supabase/tests/hardening.test.ts` que hace el ataque y comprueba que falla.

## Compruébalo tú

1. Abre la app con sesión, ve a DevTools → Application → Local Storage y copia el access token. Léelo en la consola con `JSON.parse(atob(token.split('.')[1]))`. ¿Cuándo caduca (`exp`)? No pegues un token real en webs ajenas.
2. En DevTools → Network, mira una petición a `/rest/v1/rituals`. ¿Qué cabecera te identifica? ¿Hay alguna cookie?
3. En `supabase/tests/security.test.ts`, busca un test con `t.as(bob, …)` sobre datos de Alice. Quita la condición de una política en una rama de prueba, ejecuta `pnpm test:db` y mira qué test falla.

**Para explicarlo sin mirar:**

- ¿Por qué cambiar `localStorage` por una cookie arregla un problema y abre otro?
- Si la clave `anon` es pública, ¿qué impide que lea tus datos?
- ¿Qué pasaría en `rituals` con `using` pero sin `with check`?

<details>
<summary>Respuestas</summary>

- La cookie `HttpOnly` no se puede leer con un script, pero el navegador la envía sola, y de eso vive CSRF.
- RLS: sin token, `auth.uid()` es nulo y ninguna fila cumple `user_id = auth.uid()`.
- En `update`, Postgres usa `using` también para la fila nueva cuando falta `with check`, así que esta política seguiría protegiendo. El peligro aparece cuando `using` es más amplio que lo que debe poder guardarse. Escribir los dos deja clara la intención.

</details>
