# Fase de rediseño de la landing

Qué falta analizar, qué hay que decidir y en qué orden se haría. Los problemas y sus números están en [`diagnostico-web.md`](diagnostico-web.md).

**Estado:** en análisis. El rediseño no está aprobado y no se ha tocado código.

## 1. Análisis

| Guía                       | Qué analiza                                   | Estado              |
| -------------------------- | --------------------------------------------- | ------------------- |
| `improve-website`          | Diagnóstico general                           | Hecho el 29-12-2026 |
| `storybrand-messaging`     | Mensaje                                       | Hecho el 29-12-2026 |
| `cro-methodology`          | Dudas antes de registrarse                    | Hecho el 29-12-2026 |
| `refactoring-ui`           | Jerarquía, espacios, contraste y botones      | Hecho el 29-12-2026 |
| `ux-heuristics`            | Paso de la landing al registro                | Hecho el 29-12-2026 |
| `obviously-awesome`        | En qué se diferencia de otras apps de hábitos | Pendiente           |
| `made-to-stick`            | Si el lema y los titulares se recuerdan       | Pendiente           |
| `influence-psychology`     | Señales de confianza sin inventar nada        | Pendiente           |
| `web-typography`           | Tamaños, interlineado y legibilidad           | Pendiente           |
| `top-design`               | Si hay un momento memorable                   | Pendiente           |
| `microinteractions`        | Respuesta de botones y ejemplos al tocarlos   | Pendiente           |
| `steve-jobs-design-review` | Crítica final, con el rediseño terminado      | Al final            |

Las seis pendientes se harán en ese orden: primero qué decir y después cómo mostrarlo.

## 2. Decisiones del operador

- [ ] Protagonista de la portada: cuadrícula de 365 días («Un año de actos») o portada ilustrada. Conviene esperar a `top-design`.
- [ ] Mantener el lema. Recomendado: sí, con una explicación sencilla debajo.
- [ ] Permitir cambios en la pantalla de registro. Recomendado: sí. La idea inicial la dejaba fuera, pero ahí están los puntos 1, 17, 18, 19 y 20.
- [ ] Mostrar la cuenta de prueba (punto 10).
- [ ] Elegir cómo medir visitas y registros (punto 11).
- [ ] Quién revisa la política de privacidad (punto 6).

## 3. Orden de trabajo propuesto

Cada bloque sería un PR hacia `dev`. El primero no depende del rediseño y puede hacerse antes.

1. **Camino al registro:** 1, 12, 17, 18, 19 y 20.
2. **Textos veraces y claros:** 2, 3, 5, 7, 8 y 16.
3. **Privacidad y medición:** 6 y 11, antes de atraer visitas.
4. **Boceto del rediseño,** en móvil y escritorio, para que lo apruebe el operador: 4, 9, 13, 21 y 22.
5. **Rediseño aprobado,** en español e inglés.
6. **Remate:** 10, si se decide, 14 y 15.
7. **Crítica final** y prueba con cinco personas.

## 4. Cuándo está terminado

- El botón principal abre el registro, y al recargar se mantiene.
- Ninguna frase ni ejemplo promete algo que la app no hace.
- Cuatro de cinco personas explican que es una app de hábitos, y las cinco llegan al registro sin ayuda.
- Funciona en móvil y escritorio, en los dos idiomas, con teclado y contraste AA.
