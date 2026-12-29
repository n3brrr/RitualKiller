# Diagnóstico de la web

Se revisa página a página. Aquí solo hay diagnóstico: ningún cambio de código está hecho ni aprobado.

| Página                 | Estado                                |
| ---------------------- | ------------------------------------- |
| Landing (`/`)          | Diagnosticada el 29-12-2026           |
| Resto de la aplicación | Pendiente, cuando lo pida el operador |

## Landing

**Objetivo:** que el visitante entienda el proyecto y después cree una cuenta.
**Público:** personas que quieren motivarse y empezar a usar la app.

### Conclusión

Faltan llamadas a la acción, pero no es el fallo principal. **El botón «Empezar el ritual» lleva a un formulario para entrar, titulado «Bienvenido de nuevo», no a crear una cuenta.** Añadir botones sin corregir eso enviaría a más gente a la pantalla equivocada.

Después van dos problemas: la portada no explica con palabras corrientes qué es la app, y algunas promesas no coinciden con lo que hace.

### Cómo se ha revisado

- Web publicada, `https://ritualkiller.vercel.app/`, en Chromium. Móvil emulado de 390 × 664 y 360 × 640; escritorio de 1440 × 900 y 1366 × 768.
- Se pulsó el botón principal y se miró la primera pantalla a la que lleva. No se creó ninguna cuenta.
- Las promesas se contrastaron con el código. La versión inglesa solo se miró por encima.
- **No hay datos de visitas, registros ni opiniones.** Lo observado es comprobable; su efecto en los registros es una estimación razonada.

Gravedad: 0 = no es un problema, 1 = cosmético, 2 = menor, 3 = importante, 4 = crítico para el objetivo.

### Resumen

| N.º | Problema                                          | Dónde      | Gravedad |
| --- | ------------------------------------------------- | ---------- | -------- |
| 1   | El botón principal no lleva a crear una cuenta    | Ambos      | 4        |
| 2   | La portada no dice claramente qué es la app       | Ambos      | 3        |
| 3   | Hay promesas y ejemplos que la app no cumple      | Ambos      | 3        |
| 4   | Largo tramo sin botón para registrarse            | Más móvil  | 3        |
| 5   | No se resuelven las dudas previas al registro     | Ambos      | 3        |
| 6   | No hay información de privacidad                  | Ambos      | 3        |
| 7   | No se explica cómo se empieza                     | Ambos      | 2        |
| 8   | El tono habla más de fallar que de avanzar        | Ambos      | 2        |
| 9   | El botón está lejos del texto que lo justifica    | Escritorio | 2        |
| 10  | No se puede probar la app sin cuenta              | Ambos      | 2        |
| 11  | No hay forma de medir si la landing funciona      | Ambos      | 2        |
| 12  | Los nombres de los botones no dicen qué ocurrirá  | Ambos      | 2        |
| 13  | El selector de idioma pesa mucho en la cabecera   | Móvil      | 1        |
| 14  | El nombre accesible del idioma no coincide        | Ambos      | 1        |
| 15  | Sin JavaScript la página queda en blanco          | Ambos      | 1        |

### Problemas

#### 1. El botón principal no lleva a crear una cuenta (4)

- **Qué pasa:** todos los enlaces de acción van a `/login`, que siempre se abre para entrar. Quien llega por primera vez lee «Bienvenido de nuevo» y debe encontrar «¿No tienes cuenta? Regístrate», en gris y debajo del botón «Entrar».
- **Por qué importa:** afecta a todo el que decide registrarse, justo en ese momento. Puede rellenar el formulario equivocado y recibir un error.
- **Cómo arreglarlo:** que los botones de registro abran directamente el formulario de crear cuenta, por ejemplo con `/login?modo=registro`. «Entrar» sigue llevando al acceso.

#### 2. La portada no dice claramente qué es la app (3)

- **Qué pasa:** el titular es un lema y el texto usa «altar», «rituales», «esencia» y «rango» antes de explicarlos. «Hábitos» aparece una sola vez en toda la página. La captura ayuda, pero también dice «Altar» y «Sacrificios pendientes».
- **Por qué importa:** entender el proyecto es tu primer objetivo, y aquí hay que deducirlo.
- **Cómo arreglarlo:** conservar el lema y explicar la app debajo. Propuesta: «RitualKiller es una app para crear hábitos. Marca cada día lo que has cumplido, mantén tu racha y gana recompensas dentro de la app». El vocabulario propio puede venir después, explicado.

#### 3. Hay promesas y ejemplos que la app no cumple (3)

| La landing dice                                        | La app hace                                                                                           |
| ------------------------------------------------------ | ----------------------------------------------------------------------------------------------------- |
| «Un feed de actos cumplidos» y «Vex completó…»         | El Coven muestra textos que cada persona escribe; no se ha encontrado publicación automática          |
| «Leer 12 libros», 7 de 12, calculado solo              | El objetivo cuenta rituales completados, no libros                                                    |
| «Nada de marcar casillas a mano»                       | El objetivo se calcula solo, pero los rituales se marcan a mano                                       |
| Recompensas de +15 y +20                               | La base es 10, 25 o 50 (el triple en los semanales). La captura también muestra un +20                |
| Logro «Mes completo»                                   | Se llama «Señor del mes»                                                                              |

- **Por qué importa:** quien se registre por una de estas promesas no encontrará lo que esperaba. Marcar los datos como «Ejemplo» no corrige una función que no existe.
- **Cómo arreglarlo:** corregir los textos y los ejemplos, y rehacer las capturas con valores posibles. Para el Coven: «Comparte tus avances y sigue a otras personas».

#### 4. Largo tramo sin botón para registrarse (3)

- **Qué pasa:** hay dos botones verdes, uno arriba y otro al final. Entre ambos hay unos 2.960 px en móvil (4,5 pantallas) y 2.190 px en escritorio (2,4 pantallas). La cabecera fija solo ofrece «Entrar».
- **Por qué importa:** quien se convence a mitad de página no tiene el siguiente paso delante. Confirma tu impresión.
- **Cómo arreglarlo:** poner «Crear cuenta» en la cabecera fija, con «Entrar» como enlace secundario, y un botón tras la sección de rituales. No hace falta uno en cada bloque.

#### 5. No se resuelven las dudas previas al registro (3)

- **Qué pasa:** no se dice si cuesta dinero, qué datos se piden, si hay que instalar algo ni quién está detrás.
- **Por qué importa:** son dudas habituales antes de dar un correo. No sabemos cuáles pesan más en tu público.
- **Cómo arreglarlo:** una línea junto al botón: «Gratis. Solo necesitas un correo, un usuario y una contraseña». Hoy es cierto. Más abajo, contar que nació como Trabajo de Fin de Grado y tres o cuatro preguntas frecuentes. No inventar testimonios ni cifras.

#### 6. No hay información de privacidad (3)

- **Qué pasa:** ni la landing ni la pantalla de acceso enlazan una política de privacidad, y no se ha encontrado ninguna en el proyecto. El registro pide un correo.
- **Por qué importa:** resta confianza y, al recoger datos personales de usuarios reales, probablemente sea también una obligación legal. Debe confirmarlo alguien con conocimientos legales.
- **Cómo arreglarlo:** publicar una página de privacidad revisada y enlazarla en el pie y junto al registro. Conviene hacerlo antes de atraer visitas.

#### 7. No se explica cómo se empieza (2)

- **Qué pasa:** se enseñan cinco funciones, pero no los primeros pasos. «Tres actos al día» puede hacer creer que son obligatorios tres.
- **Por qué importa:** quien busca motivación necesita ver que empezar es fácil.
- **Cómo arreglarlo:** tres pasos: «Crea tu cuenta», «Elige un hábito pequeño», «Márcalo hoy y vuelve mañana». Aclarar que basta con un ritual.

#### 8. El tono habla más de fallar que de avanzar (2)

- **Qué pasa:** «Cero negociación», «Si fallas, el altar lo sabe», «El registro no miente». No se cuenta que se puede marcar lo de ayer ni que existe un objeto que protege la racha.
- **Por qué importa:** da personalidad, pero puede sonar a reproche a quien ya abandonó otras veces. Es una hipótesis: hay que preguntarlo.
- **Cómo arreglarlo:** mantener el estilo solemne y cambiar la amenaza por ayuda: «¿Se te olvidó marcarlo? Puedes completar también lo de ayer».

#### 9. El botón está lejos del texto que lo justifica (2, escritorio)

- **Qué pasa:** el texto queda a la izquierda y el botón en el extremo derecho, a unos 400 px. En móvil está justo debajo y funciona bien.
- **Por qué importa:** al terminar de leer, la vista no cae sobre la acción.
- **Cómo arreglarlo:** colocarlo bajo el texto, a la izquierda, con la línea del punto 5.

#### 10. No se puede probar la app sin cuenta (2)

- **Qué pasa:** el proyecto ya tiene una cuenta de prueba opcional, pero no aparece en la web publicada y la landing no la menciona.
- **Por qué importa:** quien duda solo puede registrarse o irse.
- **Cómo arreglarlo:** decidir si se activa y, en ese caso, ofrecer «Probar sin cuenta» como opción secundaria. Riesgo: puede restar registros, así que conviene medirlo.

#### 11. No hay forma de medir si la landing funciona (2)

- **Qué pasa:** no se ha encontrado analítica de visitas en el código.
- **Por qué importa:** no podrás saber si un cambio mejora los registros.
- **Cómo arreglarlo:** medir visitas, pulsaciones del botón y cuentas creadas con una herramienta respetuosa con la privacidad. Elegirla es decisión del operador.

#### 12. Los nombres de los botones no dicen qué ocurrirá (2)

- **Qué pasa:** «Empezar el ritual», «Entrar» y «Entrar al altar» llevan al mismo sitio.
- **Por qué importa:** parecen tres acciones distintas y ninguna menciona la cuenta.
- **Cómo arreglarlo:** «Crear mi cuenta» para registrarse y «Entrar» para quien ya la tiene, siempre igual.

#### 13. El selector de idioma pesa mucho en la cabecera (1, móvil)

- **Qué pasa:** ocupa más ancho que «Entrar», y sus botones miden 36 px cuando la norma del proyecto es 44 px.
- **Por qué importa:** ocupa el sitio que necesita «Crear cuenta».
- **Cómo arreglarlo:** en móvil, llevarlo al pie o reducirlo a un solo botón de 44 px.

#### 14. El nombre accesible del idioma no coincide (1)

- **Qué pasa:** se ve «ES», pero el nombre accesible es «Español»; igual con «EN» e «English». Es el único aviso de la revisión automática con axe, hecha en móvil.
- **Por qué importa:** quien maneja la web con la voz puede decir lo que ve y que no funcione.
- **Cómo arreglarlo:** incluir el texto visible en el nombre, por ejemplo «ES, Español».

#### 15. Sin JavaScript la página queda en blanco (1)

- **Qué pasa:** el HTML inicial no lleva contenido visible. El título, la descripción y la imagen para compartir sí están.
- **Por qué importa:** si falla la carga del código no se ve nada, y algunos buscadores pueden leer peor la página.
- **Cómo arreglarlo:** generar la landing como HTML al construir la web. No es urgente.

### Lo que funciona y conviene conservar

- El primer botón se ve sin desplazarse en los cuatro tamaños probados, y destaca.
- La captura enseña el producto real y tiene versión propia para móvil.
- Los datos inventados de los bloques llevan la etiqueta «Ejemplo».
- La identidad es reconocible y coherente.
- No hay desplazamiento horizontal ni saltos al cargar (CLS 0).
- La velocidad no es prioritaria: el elemento principal aparece en 1,3 s sin limitar la conexión y en 2,2-2,4 s en tres pruebas simulando un móvil lento. El límite recomendado es 2,5 s. Son pruebas de laboratorio, no datos de usuarios.

### Orden recomendado

1. **Corregir lo que falla:** puntos 1, 3 y 12.
2. **Aclarar y dar confianza:** puntos 2, 5, 6 y 9.
3. **Guiar hasta el registro:** puntos 4, 7 y 8.
4. **Medir y decidir:** el 11, a ser posible antes de publicar los cambios, y después el 10.
5. **Detalles:** puntos 13, 14 y 15.

### Comprobación barata sin datos

Enseñar la landing en el móvil a cinco personas que quieran crear un hábito y no conozcan el proyecto. Preguntar sin dar pistas:

1. ¿Qué es esto?
2. ¿Para quién crees que es?
3. ¿Qué harías ahora?
4. Crea una cuenta. (Observar sin ayudar.)

Listón propuesto: cuatro de cinco explican que es una app de hábitos, y las cinco llegan al formulario de registro sin ayuda. Si no se alcanza, corregir y repetir con otras cinco. Cinco personas descubren problemas; no permiten calcular porcentajes.

### Sin comprobar

- Móviles reales, Safari y Firefox.
- El registro completo y si producción exige confirmar el correo.
- Lector de pantalla y navegación completa con teclado.
