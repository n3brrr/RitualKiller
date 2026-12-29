# Fase de rediseño de la landing

Qué se ha analizado, qué hay que decidir y en qué orden se haría. Los problemas y sus números están en [`diagnostico-web.md`](diagnostico-web.md).

**Estado:** análisis terminado. El 29-12-2026 el operador aprobó la dirección (sección 3). El camino al registro (bloque 1) está fusionado en `dev` y los textos (bloque 2) van en la rama `feat/landing-redesign`. El boceto (bloque 4) espera el visto bueno del operador.

## 1. Análisis

| Guía                       | Qué analiza                                   | Estado              |
| -------------------------- | --------------------------------------------- | ------------------- |
| `improve-website`          | Diagnóstico general                           | Hecho el 29-12-2026 |
| `storybrand-messaging`     | Mensaje                                       | Hecho el 29-12-2026 |
| `cro-methodology`          | Dudas antes de registrarse                    | Hecho el 29-12-2026 |
| `refactoring-ui`           | Jerarquía, espacios, contraste y botones      | Hecho el 29-12-2026 |
| `ux-heuristics`            | Paso de la landing al registro                | Hecho el 29-12-2026 |
| `obviously-awesome`        | En qué se diferencia de otras apps de hábitos | Hecho el 29-12-2026 |
| `made-to-stick`            | Si el lema y los titulares se recuerdan       | Hecho el 29-12-2026 |
| `influence-psychology`     | Señales de confianza sin inventar nada        | Hecho el 29-12-2026 |
| `web-typography`           | Tamaños, interlineado y legibilidad           | Hecho el 29-12-2026 |
| `top-design`               | Si hay un momento memorable                   | Hecho el 29-12-2026 |
| `microinteractions`        | Respuesta de botones y ejemplos al tocarlos   | Hecho el 29-12-2026 |
| `steve-jobs-design-review` | Crítica final, con el rediseño terminado      | Al final            |

## 2. Propuesta de página

Reúne las conclusiones de todos los análisis. La dirección está aprobada; el aspecto se aprueba con el boceto (bloque 4).

1. **Portada:** lema, «Una app para crear hábitos», «Crear mi cuenta» y una línea con «Gratis. Funciona en el navegador».
2. **Tu primer acto:** un ritual de ejemplo que se marca y enciende el día de hoy.
3. **Cómo funciona:** tres pasos, empezando por un solo hábito.
4. **Si fallas un día:** completar lo de ayer y proteger la racha.
5. **El Altar:** captura real y recortada, con recompensas explicadas, y otro «Crear mi cuenta».
6. **Lo demás:** objetivos, Coven y logros en una lista breve.
7. **Preguntas frecuentes:** precio, privacidad, exportar datos, borrar la cuenta y quién está detrás.
8. **Cierre:** «Empieza con un solo hábito» y «Crear mi cuenta».

## 3. Decisiones del operador

Aprobadas el 29-12-2026:

- [x] **Protagonista de la portada:** «Un año de actos», con los ajustes del punto 27.
- [x] **Lema:** se mantiene, con «Una app para crear hábitos» debajo.
- [x] **Pantalla de registro:** se puede cambiar.
- [x] **Autoría (punto 25):** aparecen el nombre del autor, el mismo que en [`LICENSE`](../LICENSE), y un enlace al código.

Sin decidir. Hay que preguntar antes de hacerlas:

- [ ] Mostrar la cuenta de prueba (punto 10). Recomendado: esperar. El ejemplo interactivo ya deja probar la idea.
- [ ] Elegir cómo medir visitas y registros (punto 11).
- [ ] Quién revisa la política de privacidad (punto 6).

## 4. Orden de trabajo

Cada bloque es un PR hacia `dev`. El primero no depende del rediseño y se hace aparte; los demás son del agente que retome esto.

1. **Camino al registro:** 1, 12, 17, 18, 19, 20 y 29. Rama `fix/signup-path`, [PR #48](https://github.com/n3brrr/RitualKiller/pull/48).
2. **Textos veraces y claros:** 2, 3, 5, 7, 8, 16, 23, 24 y 25. Falta decir que se puede borrar la cuenta: antes hay que comprobarlo en producción.
3. **Privacidad y medición:** 6 y 11, antes de atraer visitas.
4. **Boceto del rediseño,** en móvil y escritorio, para que lo apruebe el operador: 4, 9, 13, 21, 22, 26, 27 y 28.
5. **Rediseño aprobado,** en español e inglés.
6. **Remate:** 10, si se decide, 14 y 15.
7. **Crítica final** y prueba con cinco personas.

## 5. Cuándo está terminado

- El botón principal abre el registro, y al recargar se mantiene.
- Ninguna frase ni ejemplo promete algo que la app no hace.
- Cuatro de cinco personas explican que es una app de hábitos, y las cinco llegan al registro sin ayuda.
- Funciona en móvil y escritorio, en los dos idiomas, con teclado, contraste AA y la letra al 200 %.

## 6. Encargo para el agente que haga el rediseño

1. **Lee antes:** este documento, [`diagnostico-web.md`](diagnostico-web.md), [`DESIGN.md`](DESIGN.md) y [`PRODUCT.md`](PRODUCT.md).
2. **Comprueba que `fix/signup-path` está fusionado en `dev`.** Cambia los botones de la landing y sus textos, y los dos trabajos chocarían. No rehagas el bloque 1.
3. **Sigue los bloques 2 a 7.** El 3 espera a las decisiones pendientes de la sección 3; los demás no.
4. **Para en el bloque 4.** Enseña el boceto de la portada y de «Tu primer acto», en móvil (390 px) y escritorio, y espera el visto bueno antes de programar el resto.
5. **Trabaja en `feat/landing-redesign`,** desde `dev` actualizado. Si el PR pasa de unas 500 líneas, pártelo.

Límites:

- Solo la landing. Las demás páginas esperan a que el operador lo pida.
- Sin librerías de animación, brillos ni degradados. Movimiento en CSS, y quieto con `prefers-reduced-motion`.
- Sin testimonios ni cifras inventadas. Los datos de muestra dicen «Ejemplo».
- Los botones de registro dicen «Crear mi cuenta» y llevan al formulario de registro; «Entrar» es solo para quien ya tiene cuenta.
- El ejemplo interactivo no guarda nada, y lo dice.
- Textos en `es.ts` y `en.ts`. Borra las claves que dejen de usarse.
- Reparte `LandingPage.tsx` en secciones dentro de `src/features/auth/components/landing/`. Según `REVIEW.md`, todo `src/features/auth/` es de riesgo alto: necesita las dos revisiones de `senior-advisor`.
