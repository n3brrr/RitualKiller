# Diseño

Solemne, austero y constante: el mundo del altar y el grimorio, para alguien que entra unos segundos al día a marcar lo cumplido.

## Dónde viven los estilos

- Colores, tipografías y animaciones: `src/styles/main.css` (`@theme`). Usa esos nombres, no valores sueltos.
- Componentes compartidos: `src/components/ui/`. Mira ahí antes de crear uno; para enlaces con aspecto de botón, `buttonClass.ts`.
- Colores de dificultad: `src/data/difficulty.ts`. Iconos de objetos: `src/data/items.ts`.
- Cinzel (`font-display`) solo para la marca, los títulos de página y de la portada, y el nombre del perfil. El resto, Inter.
- El verde marca la acción principal, lo activo y lo cumplido. Si todo es verde, nada destaca.

## Cómo se comportan las pantallas

- **Cargando:** `Loading` (`src/components/animations/Loading.tsx`).
- **Vacío:** una frase y, si la hay, la acción siguiente («Crea tu primer ritual»).
- **Error al cargar:** `ErrorState`, con el motivo y «Reintentar». El texto sale de `errorMessage(error, t)`, nunca del error en crudo.
- **Resultado de una acción rápida:** `useToast()`. Si el mensaje debe quedarse junto a su causa, `Alert`.
- **Acciones que gastan o no se deshacen** (comprar, usar, borrar, moderar): `ConfirmDialog`. Con `destructive`, el foco empieza en «Cancelar».

## Texto

- Español e inglés, siempre con `t()` o `tn()`; las reglas están en `CLAUDE.md`.
- Tuteo, frases cortas y tono sobrio. El vocabulario propio está en [`PRODUCT.md`](PRODUCT.md).
- El menú y el título de la página usan el mismo nombre. Excepción: «Admin» abre «Panel de administración».
- Mayúscula solo al empezar. Números con separador de millares según el idioma.

## Móvil y accesibilidad

- Primero móvil. Se comprueba a 390 px y en escritorio, sin desplazamiento horizontal. Por debajo de 390 px no se diseña nada específico.
- Zonas táctiles de 44 px, foco visible y todo usable con teclado. Los modales atrapan el foco (`src/hooks/useFocusTrap.ts`).
- Objetivo: contraste WCAG 2.1 AA. `e2e/accessibility.spec.ts` pasa axe en Oráculo, Ajustes y Admin; el resto se mira a mano.
- Cada gráfico tiene su alternativa en texto.
- Se respeta `prefers-reduced-motion`.

## No hacer

- Emojis como iconos: usa `lucide-react`, con un significado por icono (`Zap` esencia, `Flame` racha, `Check` completar).
- Etiquetas en mayúsculas con espaciado, degradados, resplandores ni sombras de color.
- Otra tarjeta, cabecera o botón hechos a mano: `Card`, `PageHeader`, `Button`.
- Repetir el mismo dato dos veces en una pantalla.
- Librerías de animación: GSAP se retiró; basta con CSS.
- Presentar datos inventados como actividad real en la portada.

El porqué de cada regla está en [`auditoria-unslop.md`](auditoria-unslop.md), que es histórico: no lo edites.
