---
name: verify
description: Arranca RitualKiller y lo usa como una persona real para comprobar que un cambio funciona. Úsala después de cambiar una pantalla, una ruta o una regla que el usuario pueda notar, antes de abrir el PR.
---

# Verificar RitualKiller

Que pasen los tests no basta: usa la app.

## Arrancar

No hace falta backend. La primera vez instala el navegador con `pnpm exec playwright install chromium`. Playwright compila la app, la sirve en `http://localhost:4173` y la conecta a un Supabase falso (`e2e/fixtures/mockSupabase.ts`), con datos inventados y la sesión ya iniciada como `ana`.

1. Crea `e2e/tmp-verify.spec.ts` con el recorrido:

   ```ts
   import { expect, test } from '@playwright/test'
   import { installMockSupabase, newState } from './fixtures/mockSupabase'

   test('verify', async ({ page }, info) => {
     const state = newState() // newState({ isAdmin: true }) para /app/admin
     await page.emulateMedia({ reducedMotion: 'reduce' })
     await installMockSupabase(page, state)
     await page.goto('/app/habits')
     await page.getByRole('button', { name: /nuevo ritual/i }).first().click()
     await page.getByLabel('Título').fill('Leer')
     await page.getByRole('button', { name: 'Crear ritual' }).click()
     // Espera al guardado: navegar antes lo cortaría.
     await expect(page.getByText('Leer', { exact: true }).first()).toBeVisible()
     expect(state.rituals).toHaveLength(1)
     await page.goto('/app/dashboard')
     await expect(page.getByText('Leer', { exact: true }).first()).toBeVisible()
     await page.screenshot({
       path: `${process.env.SHOTS_DIR}/${info.project.name}-verify.png`,
       fullPage: true,
     })
     expect(state.unhandled).toEqual([])
   })
   ```

2. Ejecútalo en escritorio y móvil, con las capturas fuera del repo:
   `SHOTS_DIR=<carpeta temporal> pnpm test:e2e e2e/tmp-verify.spec.ts`
3. Abre las capturas y míralas.

Nunca uses `.env` ni el proyecto real de Supabase para esto.

## Recorridos

Los que toque el cambio, y siempre el primero.

1. **Crear un ritual:** el de arriba. Esperado: aparece en Rituales y en el Altar como pendiente.
2. **Sin sesión:** abre `/app/habits` sin `installMockSupabase`. Esperado: acaba en `/login`.
3. **Usuario que no es administrador:** abre `/app/admin`. Esperado: acaba en `/app/dashboard`.
4. **Oráculo:** `pnpm test:e2e e2e/oracle.spec.ts e2e/ai-features.spec.ts`. Esperado: nada se crea hasta confirmar.
5. **Vistazo general:** `SHOTS_DIR=<carpeta temporal> pnpm test:e2e e2e/screenshots.spec.ts`. Captura Oráculo, Ajustes, Rituales, Objetivos y Admin.

Una regla de la base de datos (completar, comprar, rachas, permisos) no se comprueba aquí, porque el backend es falso: usa `pnpm test:db`.

## Casos raros

Prueba al menos uno: repetido, vacío (guardar sin título no debe crear nada), cancelado a medias, cambio de día o de zona horaria, usuario equivocado.

## Pruebas para el PR

Capturas de escritorio y móvil si cambia una pantalla; si no, el comando y su salida. Di qué probaste, qué falló y qué no pudiste probar.

## Parar

Playwright cierra el servidor al terminar. Borra `e2e/tmp-verify.spec.ts` y comprueba con `git status --short` que no queda nada tuyo.

## Trampas

- Si ya hay algo en el puerto 4173, Playwright lo reutiliza y pruebas una compilación vieja.
- El Supabase falso dice siempre que hoy es 2026-12-18, aunque el navegador use la fecha real.
- Las funciones que el falso no conoce devuelven `null`: completar un ritual o comprar no se comporta como el real. Añade el caso a `mockSupabase.ts` si lo necesitas.
- Sin `reducedMotion`, la captura puede salir oscura, a mitad de la animación de entrada.
