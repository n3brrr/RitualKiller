# Auditoría unslop de RitualKiller

Fecha: 2026-12-07 · Rama: `dev` (`a0639ca`) · Solo auditoría: no se ha modificado código.

Metodología: skill `unslop` de Damir Sokolovsky ([@heydamir](https://x.com/heydamir)), CC BY 4.0.

## Estado tras la rama `feat/unslop`

La rama se fusionó en `dev` (PR #10) y el proyecto pasó después a Tailwind 4: las referencias a `tailwind.config.js` de este documento describen el punto de partida (el tema está ahora en `src/styles/main.css`).

Revisado el 2026-12-07 con tests y con capturas «después» en español e inglés a 1440×900 y 390×844, incluidos estados vacíos, error, modales, avisos y menú móvil. El resto del documento describe el punto de partida.

| ID             | Estado            | Nota                                                                                       |
| -------------- | ----------------- | ------------------------------------------------------------------------------------------ |
| A1-A16         | Resuelto          |                                                                                            |
| B1 Espaciado   | Resuelto          | Tarjeta, ancho y cabecera únicos; menú de 36 px con ratón y 44 en táctil                   |
| B2 Color       | Resuelto          | El Amuleto de sombra conserva el borde morado, sin resplandor ni degradado                 |
| B3 Iconos      | Resuelto          | Sin emojis; tamaños 16, 18 y 40                                                            |
| B4 Texto       | Resuelto          | Los textos de dos frases conservan sus puntos; «grimorio» sigue como vocabulario propio    |
| B5 Tipografía  | Resuelto          |                                                                                            |
| B6 Composición | Resuelto          |                                                                                            |
| B7 Componentes | Resuelto          | `AdminPage` mantiene su botón de acción local                                              |
| B8 Visuales    | Resuelto en parte | Imagen OG y hero con captura real; ilustrar los objetos del mercado queda fuera de alcance |
| B9 Movimiento  | Resuelto          | GSAP eliminado                                                                             |

Pendientes menores, ya presentes antes de la rama:

- Los dos desplegables de la biblioteca de rituales cortan su texto a 390 px.
- El gráfico «Por día de la semana» omite alguna etiqueta a 390 px.
- Sin rituales, la página Rituales muestra «0 pendientes · 0 completados».

---

## Cómo se ha revisado

- Lectura de las páginas, componentes de interfaz, diccionarios `es`/`en`, estilos, `index.html`, favicon e imagen OG.
- Capturas a 1440×900 y 390×844 de la landing, el login y 11 pantallas de `/app`, con un Supabase simulado en el navegador y datos inventados.
- Sin capturar: perfil público, restablecer contraseña, callback, modales, toasts, menú móvil, estados de error y vacíos. Se han revisado solo en código.
- No se ha revisado la versión en inglés en pantalla, solo su diccionario.

## Veredicto

**Slop ligero-medio. Conviene pulir, no rediseñar.**

La app ya tiene identidad propia: verde, calavera, Cinzel y un vocabulario coherente (altar, grimorio, coven, esencia). No hay texto con degradado, ni palabras de marketing vacías, ni fondos morados. Los problemas son tres:

1. **Fallos visibles** que pesan más que cualquier cuestión de estilo (sección A).
2. **Etiquetas en mayúsculas con tracking y pesos extra gruesos** en casi todas las pantallas.
3. **Un mismo patrón resuelto de varias formas**: tarjetas, cabeceras, anchos, iconos y avisos.

### Dirección propuesta

- **Producto:** registro diario de hábitos para quien quiere sostener rachas, con esencia, rangos y comunidad.
- **Carácter:** solemne, austero, constante.
- **Mundo:** el grimorio y el altar: tinta, cera, piedra y registro escrito.
- **Momentos:** el mapa de constancia del Altar y el rango con su progreso. El resto, en silencio.
- **Firma:** la marca de ritual cumplido (el círculo que se sella en verde), usada igual en todas partes.

Se conservan el verde `#22c55e`, la calavera y Cinzel (solo para títulos).

---

## A. Fallos detectados (arreglar primero)

| ID  | Gravedad | Hallazgo                                                                                                                                                                                                               | Dónde                                                                                          | Arreglo                                                                            |
| --- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| A1  | Alta     | El mapa de constancia no muestra las semanas recientes: arranca en `scrollLeft: 0`, con las más antiguas. Se ven 662 de 828 px en escritorio y 295 de 724 px en móvil, donde parece vacío aunque haya 90 días de datos | `src/components/Heatmap.tsx:71`                                                                | Desplazar al final al montar, o mostrar solo las semanas que caben                 |
| A2  | Alta     | Inter se carga en 300/400/600/800, pero la UI usa `font-bold` (700) y `font-medium` (500). El navegador pinta 700 como **800** (123 usos de `font-bold`) y 500 como 400. En la prueba se descargó `Inter 800`          | `src/index.tsx:11-14`                                                                          | Importar 400, 500 y 600; quitar 300 y 800; cambiar `font-bold` por `font-semibold` |
| A3  | Alta     | La imagen para compartir tiene el titular cortado: «La disciplina no se promet»                                                                                                                                        | `public/og.png`                                                                                | Regenerarla con el titular en dos líneas                                           |
| A4  | Media    | La calavera del logo no aparece en la barra lateral (mide 0 px de ancho)                                                                                                                                               | `AppLayout.tsx:216`                                                                            | Añadir `shrink-0` y revisar el ancho del nombre                                    |
| A5  | Media    | Las celdas del calendario miden 40×18 px: `aspect-square` no actúa sobre `td` y la barra de progreso tacha el número                                                                                                   | `RitualCalendar.tsx:134-155`                                                                   | Dar altura fija (36-40 px) y separar la barra del número                           |
| A6  | Media    | En el Altar, «Sacrificios pendientes» cae solo en una segunda fila y deja dos columnas vacías                                                                                                                          | `DashboardPage.tsx:149-225`                                                                    | Ponerlo como bloque principal, junto al calendario, y el mapa a todo el ancho      |
| A7  | Media    | La tarjeta «Esencia total» muestra el saldo gastable (640), no la esencia acumulada (1850)                                                                                                                             | `DashboardPage.tsx:119`, `es.ts` `dashboard.essence`                                           | Renombrar a «Esencia disponible»                                                   |
| A8  | Media    | Logros está escrito en español a fuego (no cambia en inglés), usa `h2` en vez de `h1` e ignora la clave `achievements.title`                                                                                           | `AchievementsPage.tsx:22-27`                                                                   | Pasar por `t()` y usar `h1`                                                        |
| A9  | Media    | «Elixir de disciplina» escrito a fuego en la landing                                                                                                                                                                   | `LandingPage.tsx:421`, `:448`                                                                  | `t('item.potion_discipline.name')`                                                 |
| A10 | Media    | Al copiar el enlace de una publicación el aviso dice «Enlace de perfil copiado»                                                                                                                                        | `es.ts` y `en.ts`, `social.copied`                                                             | «Enlace copiado»                                                                   |
| A11 | Baja     | «1 completados»: falta el plural                                                                                                                                                                                       | `es.ts` `habits.summary`                                                                       | Usar `tn()`                                                                        |
| A12 | Baja     | El ejemplo de la landing suma «+45 esencia hoy» con solo 25 completados (15 + 10)                                                                                                                                      | `LandingPage.tsx:93-95`, `landing.rituals.essenceToday`                                        | Poner +25                                                                          |
| A13 | Baja     | El gráfico por dificultad asigna colores por posición y omite las categorías a cero: si solo hay «Maestro», sale en verde                                                                                              | `AdvancedAnalytics.tsx:34`, `:252-256`; `utils/analytics.ts:84`                                | Asignar el color por dificultad                                                    |
| A14 | Baja     | La semana empieza en domingo en Analíticas y en lunes en el mapa y el calendario                                                                                                                                       | `AdvancedAnalytics.tsx:203` (`buildWeekdaySeries`)                                             | Empezar en lunes                                                                   |
| A15 | Baja     | Frases traducidas concatenadas, contra la norma de `CLAUDE.md`                                                                                                                                                         | `AdminPage.tsx:503-504`, `ShopPage.tsx:77`, `ProfilePage.tsx:137`, `AdvancedAnalytics.tsx:121` | Una clave con `{placeholders}`                                                     |
| A16 | Baja     | El título de `index.html` y OG no coincide con `landing.title`                                                                                                                                                         | `index.html:6`, `es.ts` `landing.title`                                                        | Unificar                                                                           |

---

## B. Señales de slop, por pasada

### B1. Espaciado y ritmo

- Tres estilos de tarjeta en una sola pantalla: `bg-zinc-900/40 border-zinc-800/50` (`DashboardPage.tsx:247`), `bg-zinc-950/50 border-zinc-900` (`:150`) y `bg-zinc-950 border-zinc-800` (`ProductivityMetrics.tsx:134`).
- El ancho de página cambia entre `max-w-2xl`, `3xl`, `4xl` y completo, así que el título salta de sitio al navegar.
- Las filas del menú miden 44 px en escritorio. Con la ventana a 900 px de alto, «Admin» queda cortado bajo el pie (587 de 622 px visibles). Usar 36 px en escritorio y 44 en táctil.
- El pie de la barra lateral (perfil, dos barras y cerrar sesión) ocupa unos 220 px y compite con la navegación.
- En móvil, tres o cuatro botones de 44 px estrangulan la tarjeta de ritual: el título se parte y las etiquetas se apilan (`RitualCard.tsx:85-133`). Mover editar, archivar y «ayer» a un menú.

### B2. Color

- Lavado radial verde detrás del hero (`LandingPage.tsx:164`).
- Sombra verde en los marcos de la landing (`LandingPage.tsx:34`).
- Degradado y resplandor morados del Amuleto de sombra (`ProfilePage.tsx:111`, `Avatar.tsx:29`). Es un cosmético comprado, así que puede quedarse como excepción; si se mantiene, sin resplandor.
- Acento por todas partes: botón, selección, cifras, rango, iconos de cabecera, avatar, frase del día, barras y puntos. Nada destaca.
- Cada tarjeta del mercado tiene borde de color por rareza y cada objeto un color de icono distinto: azul, morado, rojo y gris (`ShopPage.tsx:13-17`, `data/items.ts`). Rareza como texto, borde neutro.
- Tres etiquetas de dificultad en verde, amarillo y rojo, definidas dos veces con valores distintos (`RitualCard.tsx:17-21`, `RitualLibrary.tsx:38-42`).
- La racha es amarilla en unos sitios y naranja en otros (`RitualCard.tsx:56`, `DashboardPage.tsx:106`, `ProductivityMetrics.tsx:121`).
- El hover del botón principal es `emerald-400`, otro matiz distinto del acento (15 usos). Definir `accent-hover` en Tailwind.
- La barra de scroll se vuelve verde al pasar el ratón (`index.html:59-61`).
- Contraste insuficiente: blanco sobre `red-500` 3,76:1 (`ConfirmDialog.tsx:53`, `ReportDialog.tsx:73`, `SettingsPage.tsx:455`); notificaciones leídas con `opacity-60` 3,38:1 (`NotificationBell.tsx:113`) y `opacity-70` 4,23:1 (`NotificationsPage.tsx:88`); icono `ritual-blood` 2,47:1 (`DashboardPage.tsx:152`).

### B3. Iconos

- **Emojis como iconos de los 13 logros** (`data/achievements.ts:41-141`): 🔥 👑 💀 💎 ⚡ 🌟 📜 📚 🏆 📢 📱 ✨ 🎯. Es la señal más clara de toda la app. Sustituir por lucide con un solo trazo.
- `Zap` significa cuatro cosas: esencia, racha, completar y Analíticas (`AppLayout.tsx:91`, `:351`; `RitualCard.tsx:58`; `DashboardPage.tsx:214`). Dejar `Zap` para esencia, `Flame` para racha, `Check` para completar y un icono de gráfico para Analíticas.
- `Flame` marca también «Completados» (`ProductivityMetrics.tsx:114`).
- `Sparkles` en el encabezado «Pendientes» (`HabitsPage.tsx:423`): quitar.
- «Marcar como leída» usa una campana (`NotificationsPage.tsx:120`): usar un check.
- 13 tamaños distintos (de 10 a 40 px). Reducir a 16 y 18, más uno grande para estados vacíos.
- Solo Mercado, Inventario y Admin llevan icono en el título de página.
- Seis tarjetas de productividad con icono decorativo cada una (`ProductivityMetrics.tsx:68-123`).
- La calavera se repite unas 8 veces en la landing (una por marco de ejemplo). Dejar la del logo y la del cierre.

### B4. Texto

- Nombres que no coinciden entre menú y página: Rituales → «Grimorio», Coven → «The Coven» (en inglés dentro del español), Analíticas → «Analíticas avanzadas», Logros → «Sala de Trofeos». `dashboard.noRituals` manda a «el Grimorio», que no está en el menú.
- Frase motivacional del día, genérica y entre comillas sin autor (`DashboardPage.tsx:95-97`, `quote.0` a `quote.9`). Quitarla o cambiarla por un dato propio, como la fecha y lo que falta hoy.
- Subtítulos de relleno que repiten el título: `goals.subtitle`, `analytics.subtitle` («Profundiza en tus datos y optimiza tu rendimiento»), «Tus hazañas inmortales en el camino a la ascensión».
- Punto final en subtítulos, estados vacíos y titulares (`landing.*.title`, `*.subtitle`, `*.empty`).
- Titulares de la landing con la misma fórmula en dos tiempos: «Tres actos al día. Cero negociación.», «La esencia se gana. No se regala.», «Sin promesas. Solo el registro de tus actos.». Dejar uno o dos.
- «Comprar» pasa a «tienes», en minúscula y como botón (`ShopPage.tsx:179-180`, `shop.owned`).
- `notifications.read` («Leídas») es la etiqueta de un botón que marca todo como leído.
- Rarezas en minúscula en el diccionario, forzadas a mayúsculas por CSS.
- Cifras sin separador de millares («1850», «10000», «50000») junto a descripciones con él («1.000», «10.000»). Usar `toLocaleString(locale)`.
- «Eficiencia hoy», «Eficiencia semanal», «tasa de completitud»: jerga de panel que desentona con el tono ritual.
- «3 miembros mantienen su racha hoy» y el usuario «Vex» son datos de ejemplo presentados como actividad en la landing. Marcarlos como ejemplo.

### B5. Tipografía

- **Mayúsculas con tracking: 85 usos de `uppercase` en 24 ficheros.** Etiquetas de formulario, tarjetas, metadatos, fechas, navegación, botones, carga y calendario. Pasar a frase normal sin tracking.
- Tracking extremo: `tracking-[0.32em]`, `[0.3em]`, `[0.22em]`, `[0.18em]` (`LandingPage.tsx`, `Loading.tsx:19`).
- Pesos: `font-black` en el hero y el cierre, `font-bold` en 123 sitios (ver A2).
- Cinzel en botones, etiquetas, avatar, logo, cifras y texto de carga. Dejarla para títulos de página y del hero.
- Texto a 10-11 px en el mapa, menú, cabecera móvil y barra inferior.
- Cursiva en la frase del día (`DashboardPage.tsx:95`).
- Cifras en `font-mono` sin familia definida (cae en la del sistema) y sin `tabular-nums`; la racha del Altar usa Cinzel.

### B6. Composición

- **El Altar repite datos.** Progreso de hoy sale tres veces (barra lateral, barra propia y «Eficiencia hoy»); pendientes dos (tarjeta y lista); mejor racha dos (cabecera y productividad).
- Diez tarjetas de cifras en una pantalla (4 arriba y 6 abajo), todas con el mismo peso. La acción principal, completar rituales, queda por debajo del pliegue en móvil, tras mapa y calendario.
- Analíticas tiene una tarjeta «Rango: 7 días» que repite el botón seleccionado (`AdvancedAnalytics.tsx:143-150`).
- Landing: antetítulo «RitualKiller» bajo una cabecera que ya lo dice (`:195-200`), línea extra bajo el botón (`:219-224`), cinco secciones idénticas con antetítulo numerado alternando lados, y el titular del hero repetido entero al final.
- Landing: las maquetas dibujan botones («Comprar», «Usar») que no funcionan.

### B7. Detalles y componentes

- Botones de icono redondos en Rituales, Objetivos y Notificaciones; con esquinas de 8 px en Coven, Admin, Calendario y modales.
- Tarjetas con `rounded-xl` y `rounded-2xl` mezcladas sin criterio de tamaño.
- Radio anidado sin cuadrar: marco `rounded-2xl` con 16-20 px de relleno y elementos `rounded-xl` dentro.
- Cada ritual lleva hasta cuatro píldoras con borde (racha, dificultad, frecuencia, recompensa). Pasar frecuencia y recompensa a texto atenuado.
- Etiqueta «Admin» amarilla con fondo y borde junto al nombre (`AppLayout.tsx:262`).
- Ritual completado con triple señal: tachado, verde y opacidad, además del círculo relleno (`RitualCard.tsx:47`).
- El mismo botón principal está escrito a mano en más de diez ficheros, igual que inputs y avisos. Extraer `Button`, `Input` y `Alert` en `components/ui/`.
- Dos sistemas de aviso conviven: `useToast()` y banners locales en Mercado, Inventario, Coven y Ajustes.

### B8. Visuales

- La imagen OG usa un círculo verde decorativo de fondo, además del fallo A3.
- El hero enseña una maqueta correcta pero pequeña. Es el sitio para el único momento visual: la pantalla real del Altar, o una escena del mundo (altar, cera, piedra) con el texto sobre la zona vacía.
- Los objetos del mercado son iconos de línea de 40 px. Si se quiere un segundo momento, ilustrarlos como objetos reales.

### B9. Movimiento

- `transition-all duration-500` anima el ancho de la barra de progreso (`ProgressBar.tsx:32`). Usar `transform: scaleX` con `transition-transform`.
- La barra lateral arranca en 0 para forzar una animación al cargar (`AppLayout.tsx:122-133`, `:286`).
- La landing revela cada sección al hacer scroll con GSAP (`:137-147`), una dependencia solo para eso. Dejar la entrada del hero en CSS.
- Relleno deslizante en el botón principal de la landing (`:22-25`), distinto del resto de botones.
- Definidas y sin usar: `flicker`, `float`, `pulse-slow`, `fade-in-down`, `fade-in-up` (`tailwind.config.js:25-30`). Tampoco se usan `accentDim`, `bone`, `gray` ni las familias `ritual` y `body`.
- Curvas y duraciones sin unificar.

---

## Lo que está bien y no conviene tocar

- Áreas táctiles de 44 px, foco visible, `prefers-reduced-motion`, trampa de foco en modales.
- Alternativas para lector de pantalla en gráficos, calendario y mapa.
- Confirmación antes de comprar, usar, borrar y moderar.
- Estados vacíos con una acción clara en Rituales, Objetivos e Inventario.
- Login: corto y sobrio.
- Fondo neutro oscuro sin tintes.
- Sin emojis en los textos de interfaz (solo en los iconos de logros).
- Ninguna captura presentó desbordamiento horizontal de página ni errores de JavaScript.

## Orden recomendado

1. **Fallos:** A1 a A10.
2. **Tipografía:** quitar mayúsculas con tracking y corregir pesos. Es lo que más cambia el aspecto por menos esfuerzo.
3. **Componentes compartidos:** tarjeta, botón, cabecera de página y aviso. Cierra B1 y B7 de una vez.
4. **Iconos y color:** emojis de logros, significado de `Zap`/`Flame`, acento más escaso.
5. **Altar:** quitar datos repetidos y subir los pendientes.
6. **Texto:** unificar nombres y recortar relleno, en `es.ts` y `en.ts`.
7. **Landing y movimiento.**

Los pasos 1 a 4 no cambian la identidad. Los pasos 5 y 7 sí alteran la composición y conviene validarlos antes.
