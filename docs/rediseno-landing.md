# Fase de rediseño de la landing

Qué se ha analizado, qué hay que decidir y en qué orden se haría. Los problemas y sus números están en [`diagnostico-web.md`](diagnostico-web.md).

**Estado:** análisis terminado, a la espera de las decisiones del operador. El rediseño no está aprobado y no se ha tocado código.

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

Reúne las conclusiones de todos los análisis. Pendiente de aprobar.

1. **Portada:** lema, «Una app para crear hábitos», «Crear mi cuenta» y una línea con «Gratis. Funciona en el navegador».
2. **Tu primer acto:** un ritual de ejemplo que se marca y enciende el día de hoy.
3. **Cómo funciona:** tres pasos, empezando por un solo hábito.
4. **Si fallas un día:** completar lo de ayer y proteger la racha.
5. **El Altar:** captura real y recortada, con recompensas explicadas, y otro «Crear mi cuenta».
6. **Lo demás:** objetivos, Coven y logros en una lista breve.
7. **Preguntas frecuentes:** precio, privacidad, exportar datos, borrar la cuenta y quién está detrás.
8. **Cierre:** «Empieza con un solo hábito» y «Crear mi cuenta».

## 3. Decisiones del operador

- [ ] Protagonista de la portada. Recomendado: «Un año de actos», con los ajustes del punto 27, antes que una portada ilustrada.
- [ ] Mantener el lema. Recomendado: sí, con una explicación sencilla debajo.
- [ ] Permitir cambios en la pantalla de registro. Recomendado: sí. La idea inicial la dejaba fuera, pero ahí están los puntos 1, 17, 18, 19 y 20.
- [ ] Mostrar la cuenta de prueba (punto 10). Recomendado: esperar. El ejemplo interactivo ya deja probar la idea.
- [ ] Mostrar el nombre del autor y enlazar el código (punto 25).
- [ ] Elegir cómo medir visitas y registros (punto 11).
- [ ] Quién revisa la política de privacidad (punto 6).

## 4. Orden de trabajo propuesto

Cada bloque sería un PR hacia `dev`. El primero no depende del rediseño y puede hacerse antes.

1. **Camino al registro:** 1, 12, 17, 18, 19, 20 y 29.
2. **Textos veraces y claros:** 2, 3, 5, 7, 8, 16, 23, 24 y 25.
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
