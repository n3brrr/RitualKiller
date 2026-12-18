# Plan de acción unslop

> **Estado (2026-12-18): ejecutado.** La rama `feat/unslop` se fusionó en `dev` (PR #10). Los checkboxes de abajo se conservan como estaban al planificar; el estado real de cada hallazgo está en la tabla de [`auditoria-unslop.md`](auditoria-unslop.md). Después se migró a Tailwind 4: ya no existe `tailwind.config.js` y el tema vive en `src/styles/main.css`.

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** corregir los fallos y las señales de slop de la auditoría sin cambiar la identidad de la app.

**Architecture:** ocho fases en la rama de trabajo. Primero los fallos, después tipografía y componentes compartidos, y al final las dos fases que cambian la composición (Altar y landing). Cada tarea termina en un commit verificable.

**Tech Stack:** React 19, TypeScript, Vite, Tailwind 3, Vitest + Testing Library, lucide-react.

**Spec:** [`docs/auditoria-unslop.md`](auditoria-unslop.md). Los códigos A1-A16 y B1-B9 son los de ese documento. Los números de línea son los de `a0639ca` y se desplazan a medida que se avanza.

## Global Constraints

- Se conservan el verde `#22c55e`, la calavera y Cinzel (Cinzel solo para títulos).
- No se rompe: áreas táctiles de 44 px en táctil, foco visible, `prefers-reduced-motion`, trampa de foco en modales, alternativas de lector de pantalla y confirmaciones antes de comprar, usar, borrar y moderar.
- Todo texto visible pasa por `t()` / `tn()`, existe en `es.ts` y `en.ts`, y no se concatenan fragmentos traducidos.
- No hay cambios en base de datos ni en Edge Functions.
- Solo pnpm. Commits convencionales con ámbito. Fin de línea LF.
- Antes de cada commit: `pnpm format && pnpm typecheck && pnpm lint && pnpm test`. Al cerrar cada fase: `pnpm verify`.
- Añadir los ficheros al commit por nombre (`.claude/` y `supabase/.temp/` están sin seguimiento y no deben entrar).

## Review Focus

- El mapa recibe los registros después de montarse: debe seguir quedando en las semanas recientes (tarea 1.1).
- En español, `toLocaleString` no separa millares en cifras de cuatro dígitos: «1850» debe verse «1.850» (tarea 6.2).
- Un usuario sin rituales o con todo completado: el Altar no debe mostrar bloques vacíos ni «0 de 0» (tarea 5.1).
- La interfaz en inglés no se llegó a ver en la auditoría: textos más largos no deben romper menú, botones ni tarjetas a 390 px (cierre).
- Nombres de ritual o de usuario muy largos a 390 px: no deben empujar los botones fuera de la tarjeta (tarea 3.3).

## Decisiones tomadas en este plan

La auditoría dejaba varias opciones abiertas. Se ha elegido esto; cámbialo antes de ejecutar si no te convence.

| Tema                         | Decisión                                                              | Tarea |
| ---------------------------- | --------------------------------------------------------------------- | ----- |
| A6 (rejilla del Altar)       | Se resuelve junto al rediseño del Altar, para no maquetarlo dos veces | 5.1   |
| Amuleto de sombra            | Se mantiene el color morado, sin resplandor                           | 4.2   |
| Frase del día                | Se sustituye por la fecha y lo que falta hoy                          | 5.1   |
| Visual del hero              | Captura real del Altar con datos de ejemplo, sin imagen generada      | 7.1   |
| GSAP                         | Se elimina la dependencia                                             | 7.2   |
| Ilustrar objetos del mercado | Fuera de alcance                                                      | —     |

## Resumen por fases

| Fase | Contenido               | Hallazgos         | Esfuerzo | ¿Validar antes? |
| ---- | ----------------------- | ----------------- | -------- | --------------- |
| 0    | Preparación             | —                 | Bajo     | No              |
| 1    | Fallos visibles         | A1, A3-A5, A7-A16 | Medio    | No              |
| 2    | Tipografía              | A2, B5            | Medio    | No              |
| 3    | Componentes compartidos | B1, B7            | Alto     | No              |
| 4    | Iconos y color          | B2, B3            | Medio    | No              |
| 5    | Altar                   | A6, B6            | Medio    | **Sí**          |
| 6    | Texto                   | B4                | Medio    | No              |
| 7    | Landing y movimiento    | B6, B8, B9        | Medio    | **Sí**          |

---

## Fase 0 · Preparación

### Tarea 0.1: Rama y línea base

- [ ] Crear `feat/unslop` desde `dev`.
- [ ] Ejecutar `pnpm verify`. Esperado: todo en verde; si algo falla ya, anotarlo antes de seguir.
- [ ] Guardar capturas «antes» a 1440×900 y 390×844 de landing, login y las pantallas de `/app`, para comparar al final.

---

## Fase 1 · Fallos visibles

### Tarea 1.1: El mapa de constancia abre en las semanas recientes (A1)

**Files:** Modify `src/components/Heatmap.tsx` · Create `src/components/test/Heatmap.test.tsx`

- [ ] Escribir el test `scrolls to the most recent weeks`: simular `scrollWidth = 828` en `HTMLElement.prototype`, renderizar `<Heatmap logs={[]} />` dentro de `I18nProvider`, y volver a renderizar con un registro. Esperar `scrollLeft === 828` en el contenedor con `overflow-x-auto` en ambos casos.
- [ ] Ejecutar `pnpm vitest run src/components/test/Heatmap.test.tsx`. Esperado: FAIL.
- [ ] Añadir un `ref` al contenedor y un `useLayoutEffect` dependiente de `cells` que asigne `scrollLeft = scrollWidth`.
- [ ] Repetir el test (PASS) y comprobar a 390 px que se ve la semana actual.
- [ ] Commit `fix(ui): show recent weeks in the heatmap`.

### Tarea 1.2: Logo y calendario (A4, A5)

**Files:** Modify `src/components/layout/AppLayout.tsx`, `src/components/calendar/RitualCalendar.tsx`

- [ ] Logo: `shrink-0` en `Skull`; `min-w-0` en el nombre y bajarlo a `text-lg` si no cabe junto a la campana.
- [ ] Calendario: cambiar `aspect-square` por `h-10` en las celdas; número arriba y barra pegada abajo (`bottom-1`) sin solaparse.
- [ ] Verificar en el navegador: calavera de 32 px visible; celdas de 40 px de alto con el número sin tachar.
- [ ] Commit `fix(ui): restore sidebar logo and calendar cell height`.

### Tarea 1.3: Textos erróneos (A7-A12, A16)

**Files:** Modify `src/i18n/es.ts`, `src/i18n/en.ts`, `src/features/gamification/pages/AchievementsPage.tsx`, `src/features/auth/pages/LandingPage.tsx`, `src/features/rituals/pages/HabitsPage.tsx`, `index.html`

| ID  | Cambio                                                                                                                                                              |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| A7  | `dashboard.essence`: «Esencia disponible» / «Available essence»                                                                                                     |
| A8  | `AchievementsPage`: `<h1>` con `t('achievements.title')`; subtítulo borrado (es relleno, B4)                                                                        |
| A9  | `LandingPage.tsx:421` y `:448`: `t('item.potion_discipline.name')`                                                                                                  |
| A10 | `social.copied`: «Enlace copiado» / «Link copied»                                                                                                                   |
| A11 | Claves plurales `habits.pendingCount.{one,other}` y `habits.completedCount.{one,other}`; `habits.summary` queda `'{pending} · {completed}'` y recibe los dos `tn()` |
| A12 | `landing.rituals.essenceToday`: +25                                                                                                                                 |
| A16 | `landing.title` usa el titular de `index.html` («RitualKiller — La disciplina no se promete. Se ritualiza.») y su equivalente del hero en inglés                    |

- [ ] Aplicar los cambios de la tabla.
- [ ] `pnpm test` (incluye `dictionaries.test.ts`) y `pnpm typecheck`. Esperado: PASS.
- [ ] Commit `fix(i18n): correct wrong and hardcoded copy`.

### Tarea 1.4: Gráficos de analíticas (A13, A14)

**Files:** Modify `src/utils/analytics.ts`, `src/components/analytics/AdvancedAnalytics.tsx`, `src/utils/test/analytics.test.ts` · Create `src/data/difficulty.ts`

**Interfaces:**

- Produces: `DifficultyPoint { difficulty: Difficulty; name: string; Completions: number }`
- Produces: `DIFFICULTY_COLORS: Record<Difficulty, string>` en `src/data/difficulty.ts` (`novice #22c55e`, `adept #eab308`, `master #ef4444`)

- [ ] Test: con registros solo de un ritual `master`, `buildDifficultySeries` devuelve un único punto con `difficulty: 'master'`.
- [ ] Test: `buildWeekdaySeries([log({ date: '2026-11-15' })], 'es')` (domingo) deja `Completions: 1` en el índice 6, y el índice 0 es lunes.
- [ ] `pnpm vitest run src/utils/test/analytics.test.ts`. Esperado: FAIL.
- [ ] Implementar: añadir `difficulty` al punto, colorear cada porción con `DIFFICULTY_COLORS[point.difficulty]` y ordenar la semana desde el lunes (`(getDay() + 6) % 7`).
- [ ] Repetir el test (PASS). Commit `fix(analytics): color by difficulty and start weeks on monday`.

### Tarea 1.5: Frases concatenadas (A15)

**Files:** Modify `AdminPage.tsx:503-504`, `ShopPage.tsx:77`, `ProfilePage.tsx:137`, `AdvancedAnalytics.tsx:121`, `es.ts`, `en.ts`

- [ ] Admin: cada clave `dialog.prompt` pasa a incluir `{name}` y el signo de interrogación; se quita el `<strong>`.
- [ ] Mercado: `shop.acquired` → `'Adquirido: {name}'`. Perfil: `profile.since` lleva `{date}`. Exportar: clave nueva `analytics.exportCsv`. Conservar la redacción actual de cada idioma.
- [ ] `pnpm test && pnpm typecheck`. Commit `fix(i18n): use placeholders instead of concatenation`.

### Tarea 1.6: Imagen para compartir (A3, B8)

**Files:** Create `docs/assets/og.svg` · Modify `public/og.png`

- [ ] Crear el origen en SVG con las mismas dimensiones que el PNG actual: fondo neutro, calavera y titular en dos líneas, sin círculo decorativo.
- [ ] Exportar a `public/og.png` y abrirlo: titular completo, con margen a ambos lados.
- [ ] Commit `fix(seo): regenerate the social share image`.

---

## Fase 2 · Tipografía

### Tarea 2.1: Pesos y fuentes (A2)

**Files:** Modify `src/index.tsx` y los ficheros con `font-bold` / `font-black`

- [ ] Imports: Inter 400, 500 y 600; Cinzel 600. Quitar Inter 300/800 y Cinzel 400/700/900.
- [ ] Sustituir `font-bold` y `font-black` por `font-semibold` en `src/`.
- [ ] Verificar: `rg "font-(bold|black|light|extrabold)" src` no devuelve nada, y en la pestaña de red no se descarga Inter 800.
- [ ] Commit `fix(ui): load the font weights the interface uses`.

### Tarea 2.2: Mayúsculas, tracking y familias (B5)

**Files:** los 24 ficheros con `uppercase`, incluidos `Loading.tsx`, `LandingPage.tsx`, `AppLayout.tsx`, `Heatmap.tsx`, `RitualCalendar.tsx`

- [ ] Quitar `uppercase` y todo `tracking-*` de etiquetas, metadatos, fechas, navegación, botones, carga y calendario. Las rarezas pasan a escribirse con mayúscula inicial en los diccionarios.
- [ ] `font-display` solo en títulos de página y del hero. Fuera de botones, etiquetas, avatar, cifras, racha y texto de carga. El nombre del logo la conserva como marca.
- [ ] Texto mínimo de 12 px (`text-xs`): eliminar `text-[10px]` y `text-[11px]`.
- [ ] Cifras: quitar `font-mono` y usar `tabular-nums`.
- [ ] Quitar la cursiva de la frase del día.
- [ ] Verificar: `rg "uppercase|tracking-|text-\[1[01]px\]|font-mono" src` sin resultados, salvo excepciones justificadas en el commit. Revisar a 390 px que nada se desborde.
- [ ] Commit `style(ui): sentence case labels and a single type scale`.

---

## Fase 3 · Componentes compartidos

### Tarea 3.1: Primitivas (B7)

**Files:** Create `src/components/ui/{Button,IconButton,Input,Alert,Card,PageHeader}.tsx` y `src/components/ui/test/primitives.test.tsx`

**Interfaces (Produces):**

- `Button`: atributos de `<button>` + `variant?: 'primary' | 'secondary' | 'danger' | 'ghost'` (por defecto `primary`), `type="button"` por defecto, `min-h-11`, `rounded-lg`.
- `IconButton`: atributos de `<button>` + `label: string` (obligatorio, va a `aria-label`), 44×44, `rounded-lg`.
- `Input`: atributos de `<input>`, compatible con `FormField`.
- `Alert`: `{ tone: 'success' | 'error' | 'info'; children }`; `role="alert"` si `error`, `role="status"` en el resto.
- `Card`: atributos de `<div>`; `rounded-xl border border-zinc-800 bg-zinc-950 p-4`.
- `PageHeader`: `{ title: string; subtitle?: string; actions?: ReactNode }` con un `<h1>`, sin icono.

- [ ] Tests: `Button` renderiza `type="button"`; `IconButton` es localizable por su nombre accesible; `Alert` usa el `role` según el tono; `PageHeader` expone un encabezado de nivel 1.
- [ ] Implementar y pasar los tests.
- [ ] Commit `feat(ui): add shared button, input, alert, card and header`.

### Tarea 3.2: Adopción en las pantallas (B1, B7)

**Files:** páginas de `src/features/**`, componentes de `src/components/**`, `AppLayout.tsx`

- [ ] Sustituir botones, inputs, tarjetas y cabeceras escritos a mano. Un commit por pantalla o grupo (`refactor(ui): ...`).
- [ ] Un único ancho: `max-w-5xl` en el contenedor de `AppLayout`; quitar los `max-w-2xl/3xl/4xl` de página.
- [ ] Radios: `rounded-xl` en tarjetas y `rounded-lg` dentro de ellas.
- [ ] Un solo sistema de aviso: resultados de acciones con `useToast()` en Mercado, Inventario, Coven y Ajustes; `Alert` solo para errores que deben permanecer junto a un formulario.
- [ ] Verificar: al navegar, el título no cambia de sitio; las confirmaciones siguen apareciendo.

### Tarea 3.3: Densidad en menú y tarjeta de ritual (B1, B7)

**Files:** `AppLayout.tsx`, `src/components/rituals/RitualCard.tsx`; Create `src/components/rituals/test/RitualCard.test.tsx`

- [ ] Filas de menú: 36 px desde `md`, 44 px en táctil.
- [ ] Compactar el pie de la barra lateral: quitar la barra de progreso de hoy (queda en el Altar) y reducir márgenes.
- [ ] Etiqueta «Admin»: texto atenuado, sin fondo ni borde.
- [ ] Tarjeta de ritual: dejar visible solo completar y un botón «más» con editar, archivar y marcar ayer (cierra con Escape y devuelve el foco).
- [ ] Frecuencia y recompensa como texto atenuado, no píldoras. Completado: círculo sellado en verde y tachado, sin opacidad ni título en verde.
- [ ] Tests: las tres acciones secundarias son accesibles tras abrir el menú y llaman a su callback; con un título de 80 caracteres el botón de completar sigue presente.
- [ ] Verificar: a 900 px de alto se ve «Admin» entero; a 390 px el título no queda estrangulado.
- [ ] Commit `feat(ui): calmer ritual card and denser sidebar`.

---

## Fase 4 · Iconos y color

### Tarea 4.1: Iconos (B3)

**Files:** `src/data/achievements.ts` y su test, `src/types/index.ts`, `AchievementsList.tsx`, `AppLayout.tsx`, `RitualCard.tsx`, `DashboardPage.tsx`, `ProductivityMetrics.tsx`, `HabitsPage.tsx`, `NotificationsPage.tsx`

- [ ] `AchievementDefinition.icon` pasa de `string` a `LucideIcon`:

| Logro           | Icono        | Logro              | Icono            |
| --------------- | ------------ | ------------------ | ---------------- |
| `streak-7`      | `Flame`      | `rituals-50`       | `Library`        |
| `streak-30`     | `Crown`      | `complete-100`     | `Trophy`         |
| `streak-100`    | `Skull`      | `social-first`     | `Megaphone`      |
| `essence-1000`  | `Gem`        | `social-10`        | `MessagesSquare` |
| `essence-10000` | `Zap`        | `perfect-week`     | `CalendarCheck`  |
| `essence-50000` | `Star`       | `all-difficulties` | `Target`         |
| `rituals-10`    | `ScrollText` |                    |                  |

- [ ] Un significado por icono: `Zap` esencia, `Flame` racha, `Check` completar, `ChartColumn` Analíticas y «Completados» sin `Flame`.
- [ ] Quitar `Sparkles` de «Pendientes»; «Marcar como leída» usa `Check`.
- [ ] Tamaños: solo 16, 18 y 40 (estados vacíos).
- [ ] Quitar los iconos decorativos de las tarjetas de productividad y de los títulos de Mercado, Inventario y Admin.
- [ ] `pnpm test && pnpm typecheck`. Commit `feat(ui): replace emoji and unify icon meaning`.

### Tarea 4.2: Color y contraste (B2)

**Files:** `tailwind.config.js`, `src/data/difficulty.ts`, `src/data/items.ts`, `ShopPage.tsx`, `AchievementsList.tsx`, `RitualCard.tsx`, `RitualLibrary.tsx`, `Avatar.tsx`, `ProfilePage.tsx`, `index.html`, `ConfirmDialog.tsx`, `ReportDialog.tsx`, `SettingsPage.tsx`, `NotificationBell.tsx`, `NotificationsPage.tsx`, `DashboardPage.tsx`

- [ ] Nuevo color `ritual.accentHover: '#4ade80'`; sustituir los 15 `emerald-400`.
- [ ] `DIFFICULTY_STYLES` único en `src/data/difficulty.ts`, usado por tarjeta y biblioteca.
- [ ] Racha siempre en `orange-400`.
- [ ] Mercado y logros: borde neutro, rareza como texto, iconos de objetos en un solo color.
- [ ] Acento reservado a acción principal, selección, progreso y marca de ritual cumplido. Quitarlo de cifras, iconos de cabecera y puntos decorativos.
- [ ] Amuleto de sombra sin resplandor. Barra de scroll neutra también al pasar el ratón.
- [ ] Contraste (mínimo 4,5:1 en texto, 3:1 en iconos): botones destructivos en `bg-red-600`; notificaciones leídas sin `opacity-*`, con `text-zinc-400`; icono `ritual-blood` en `text-red-400`.
- [ ] Commit `style(ui): scarcer accent and accessible contrast`.

---

## Fase 5 · Altar

**Antes de empezar:** presentar un boceto de la nueva composición y esperar el visto bueno.

### Tarea 5.1: Composición (A6, B6)

**Files:** `DashboardPage.tsx`, `ProductivityMetrics.tsx`, `AdvancedAnalytics.tsx`, `src/data/quotes.ts` (borrar), `es.ts`, `en.ts` · Create `src/features/dashboard/pages/test/DashboardPage.test.tsx`

Orden propuesto: cabecera (fecha y «faltan N rituales hoy») → pendientes junto al calendario → mapa a todo el ancho → resumen.

- [ ] Tests (con los hooks simulados): sin rituales muestra un único estado vacío con acción; con todo completado muestra el mensaje de día cumplido; con pendientes, la lista aparece antes que el mapa en el DOM.
- [ ] Cada dato una sola vez: progreso de hoy, pendientes y mejor racha.
- [ ] De diez tarjetas de cifras a cuatro como máximo; el resto vive en Analíticas.
- [ ] Sustituir la frase del día por fecha y pendientes (clave plural `dashboard.remaining`); borrar `quote.0`-`quote.9`.
- [ ] Analíticas: quitar la tarjeta «Rango».
- [ ] Verificar a 390×844: se puede completar un ritual sin hacer scroll.
- [ ] Commit `feat(dashboard): lead with pending rituals`.

---

## Fase 6 · Texto

### Tarea 6.1: Nombres y relleno (B4)

**Files:** `es.ts`, `en.ts`, `ShopPage.tsx`

- [ ] El título de cada página coincide con su entrada de menú (Rituales, Coven, Analíticas, Logros). `dashboard.noRituals` apunta a «Rituales».
- [ ] Borrar `goals.subtitle` y `analytics.subtitle`, junto a su uso.
- [ ] Sin punto final en subtítulos, estados vacíos ni titulares.
- [ ] `shop.owned`: «En tu inventario», como estado y no como botón. `notifications.read`: «Marcar todo como leído».
- [ ] Cambiar «Eficiencia» y «tasa de completitud» por «Cumplido hoy», «Cumplido esta semana» y «Cumplimiento».
- [ ] Commit `copy(i18n): consistent names and less filler`.

### Tarea 6.2: Cifras (B4)

**Files:** Create `src/utils/format.ts`, `src/utils/test/format.test.ts` · Modify las pantallas que muestran esencia y progreso

**Interfaces:** `formatNumber(value: number, locale: string): string`

- [ ] Test: `formatNumber(1850, 'es') === '1.850'`, `formatNumber(1850, 'en') === '1,850'`, `formatNumber(0, 'es') === '0'`.
- [ ] Implementar con `new Intl.NumberFormat(locale, { useGrouping: 'always' })`. Si `typecheck` rechaza el valor, añadir `"ES2023.Intl"` a `lib` en `tsconfig.json`.
- [ ] Usarlo en barra lateral, Altar, Mercado, Logros y perfil. Pasar el test.
- [ ] Commit `fix(i18n): group thousands consistently`.

---

## Fase 7 · Landing y movimiento

**Antes de empezar:** validar la nueva composición de la landing.

### Tarea 7.1: Landing (B2, B3, B4, B6, B8)

**Files:** `LandingPage.tsx`, `es.ts`, `en.ts`

- [ ] Quitar el lavado radial, las sombras verdes, el antetítulo «RitualKiller», la línea bajo el botón y los antetítulos numerados.
- [ ] Hero: captura real del Altar (fase 5 terminada) con texto alternativo.
- [ ] Menos de cinco bloques idénticos: agrupar las secciones secundarias.
- [ ] Mantener como máximo dos titulares en dos tiempos; el cierre no repite el del hero.
- [ ] Maquetas sin botones falsos, marcadas como «Ejemplo». Calavera solo en logo y cierre.
- [ ] Commit `feat(landing): one visual moment and less repetition`.

### Tarea 7.2: Movimiento y restos (B9)

**Files:** `ProgressBar.tsx`, `AppLayout.tsx`, `LandingPage.tsx`, `tailwind.config.js`, `package.json` · Create `src/components/ui/test/ProgressBar.test.tsx`

- [ ] Test: con `value={1} max={4}`, el relleno tiene `transform: scaleX(0.25)`.
- [ ] `ProgressBar`: `origin-left transition-transform duration-300` en lugar de animar el ancho.
- [ ] Quitar `progressMounted` en `AppLayout`.
- [ ] Quitar el revelado por scroll y el relleno deslizante; entrada del hero con `animate-fade-in`. `pnpm remove gsap`.
- [ ] Borrar de Tailwind las animaciones `flicker`, `float`, `pulse-slow`, `fade-in-down`, `fade-in-up`, los colores `accentDim`, `bone`, `gray` y las familias `ritual` y `body`, comprobando antes con `rg` que no se usan.
- [ ] Una sola duración de transición (200 ms; 300 ms en barras) y la curva por defecto.
- [ ] `pnpm verify`. Commit `refactor(ui): trim motion and drop gsap`.

---

## Cierre

- [ ] `pnpm verify` en verde.
- [ ] Capturas «después» en las mismas resoluciones, en español **y en inglés**.
- [ ] Revisar lo que la auditoría no capturó: perfil público, restablecer contraseña, callback, modales, toasts, menú móvil, errores y estados vacíos.
- [ ] Marcar en `docs/auditoria-unslop.md` el estado de cada hallazgo.
- [ ] Pull request de `feat/unslop` a `dev`.
