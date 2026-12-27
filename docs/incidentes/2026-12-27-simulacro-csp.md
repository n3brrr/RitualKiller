# Simulacro: nadie puede entrar tras un despliegue

**Fecha:** 2026-12-27. **Tipo:** fallo provocado, en local. **Usuarios afectados:** ninguno.

Se usó la imagen Docker de producción en un puerto local, con un Supabase simulado. La web pública no se tocó.

## Resumen

Se desplegó una versión con una CSP demasiado estricta. La portada cargaba y las comprobaciones de salud decían que todo iba bien, pero el navegador bloqueaba el inicio de sesión. Se detectó entrando en la app como una persona y se resolvió volviendo a la versión anterior.

## Qué se cambió

En `docker/security-headers.conf`, un «endurecimiento» que parece razonable:

```diff
-connect-src 'self' https://*.supabase.co wss://*.supabase.co;
+connect-src 'self';
```

## Cronología

| Hora     | Qué pasó                                                                                                   |
| -------- | ---------------------------------------------------------------------------------------------------------- |
| 14:44:57 | Versión 1 en marcha. La prueba de entrada pasa.                                                            |
| 14:44:58 | Se despliega la versión 2, con el fallo.                                                                   |
| 14:44:59 | `/healthz` responde `ok` y la portada da 200.                                                              |
| 14:45:31 | Docker marca el contenedor como `healthy`.                                                                 |
| 14:45:32 | **Detectado:** la prueba de entrada falla. El navegador dice que `connect-src 'self'` bloquea la petición. |
| 14:45:32 | **Causa confirmada** en la cabecera, con `curl -I`.                                                        |
| 14:45:33 | **Vuelta atrás** a la versión 1.                                                                           |
| 14:45:34 | **Resuelto:** la prueba de entrada vuelve a pasar.                                                         |

El fallo duró 35 segundos, y 32 fueron la espera a propósito para ver el estado de Docker. En un caso real nadie estaría mirando: el tiempo lo decide lo que se tarde en detectar.

## Por qué no se vio antes

- **`/healthz` solo dice que nginx responde.** No sabe si la app sirve para algo.
- **Los tests e2e no usan nginx.** Van contra `vite preview`, que no envía la CSP.
- **`error_logs` no lo recogió.** Solo guarda errores de personas con sesión, y aquí nadie podía entrar. Aunque la tuvieran, la misma CSP bloquearía el envío.
- **La persona solo veía «Algo salió mal».** No daba ninguna pista.

## Qué fue bien

- La versión anterior seguía disponible, así que volver costó un segundo.
- Primero se volvió atrás y después se arregló. No se intentó corregir en caliente.

## Acciones

- [x] Test que falla si la CSP deja fuera a Supabase o si `vercel.json` y Docker no dicen lo mismo: `src/test/securityHeaders.test.ts`.
- [ ] Probar la entrada contra la imagen Docker en el CI, no solo `/healthz`. Toca `.github/workflows/`, que es riesgo alto: va en su propio PR.
- [ ] Vigilar la web desde fuera, porque un fallo así no puede avisar por sí mismo. Elegir el servicio lo decide el operador.

## Si pasa de verdad

1. **Confirma** el fallo entrando en la web como una persona y mira la consola del navegador.
2. **Vuelve atrás antes de investigar.**
   - Vercel: _Deployments_ → el último que funcionaba → _Instant Rollback_. Después, los despliegues nuevos no pasan solos a producción hasta que se deshace el rollback.
   - Docker: arranca la imagen anterior. Exige etiquetar cada versión; con solo `latest` no hay a qué volver.
3. **Comprueba** que se puede entrar otra vez.
4. **La base de datos no vuelve atrás con la web.** Si el despliegue traía una migración, la versión anterior tiene que funcionar con el esquema nuevo; si no, se corrige con otra migración.
5. **Arregla** en una rama, con un test que falle sin el arreglo.
6. **Escribe** qué pasó, sin buscar culpables: qué falló, por qué no se vio y qué cambia.

## Cómo repetirlo

```bash
docker build --build-arg VITE_SUPABASE_URL=https://drill.supabase.co --build-arg VITE_SUPABASE_ANON_KEY=x -t rk-drill:v1 .
# cambia connect-src en docker/security-headers.conf y construye la segunda
docker build --build-arg VITE_SUPABASE_URL=https://drill.supabase.co --build-arg VITE_SUPABASE_ANON_KEY=x -t rk-drill:v2 .
docker run -d --name rk-drill --read-only --tmpfs /tmp -p 18080:8080 rk-drill:v2   # falla al entrar
docker rm -f rk-drill
docker run -d --name rk-drill --read-only --tmpfs /tmp -p 18080:8080 rk-drill:v1   # vuelta atrás
```

Abre `http://localhost:18080/login`, intenta entrar y mira la consola. Al terminar, borra el contenedor y las dos imágenes, y restaura el archivo.
