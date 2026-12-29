# Diagnóstico de la web

Se revisa página a página. Aquí solo hay diagnóstico. Qué se ha aprobado y quién lo hace está en [`rediseno-landing.md`](rediseno-landing.md).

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

| N.º | Problema                                         | Dónde      | Gravedad |
| --- | ------------------------------------------------ | ---------- | -------- |
| 1   | El botón principal no lleva a crear una cuenta   | Ambos      | 4        |
| 2   | La portada no dice claramente qué es la app      | Ambos      | 3        |
| 3   | Hay promesas y ejemplos que la app no cumple     | Ambos      | 3        |
| 4   | Largo tramo sin botón para registrarse           | Más móvil  | 3        |
| 5   | No se resuelven las dudas previas al registro    | Ambos      | 3        |
| 6   | No hay información de privacidad                 | Ambos      | 3        |
| 7   | No se explica cómo se empieza                    | Ambos      | 2        |
| 8   | El tono habla más de fallar que de avanzar       | Ambos      | 2        |
| 9   | El botón está lejos del texto que lo justifica   | Escritorio | 2        |
| 10  | No se puede probar la app sin cuenta             | Ambos      | 2        |
| 11  | No hay forma de medir si la landing funciona     | Ambos      | 2        |
| 12  | Los nombres de los botones no dicen qué ocurrirá | Ambos      | 2        |
| 13  | El selector de idioma pesa mucho en la cabecera  | Móvil      | 1        |
| 14  | El nombre accesible del idioma no coincide       | Ambos      | 1        |
| 15  | Sin JavaScript la página queda en blanco         | Ambos      | 1        |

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

| La landing dice                                | La app hace                                                                                                                                    |
| ---------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| «Un feed de actos cumplidos» y «Vex completó…» | El Coven muestra textos que cada persona escribe; no se ha encontrado publicación automática                                                   |
| «Leer 12 libros», 7 de 12, calculado solo      | El objetivo cuenta rituales completados, no libros                                                                                             |
| «Nada de marcar casillas a mano»               | El objetivo se calcula solo, pero los rituales se marcan a mano                                                                                |
| Recompensas de +15 y +20                       | En las listas de la app solo aparecen 10, 25 o 50 (el triple en los semanales). Continuar la racha suma 10 más, algo que la landing no explica |
| Logro «Mes completo»                           | Se llama «Señor del mes»                                                                                                                       |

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

### Segunda ronda: mensaje, dudas, diseño y registro

Hecha el 29-12-2026 con cuatro guías especializadas. Los problemas nuevos siguen la numeración anterior. El registro se probó en la web publicada con las respuestas del servidor simuladas: no se creó ninguna cuenta.

| Análisis             | Guía                   | Nota | Qué la baja                                                          |
| -------------------- | ---------------------- | ---- | -------------------------------------------------------------------- |
| Mensaje              | `storybrand-messaging` | 2/10 | No nombra el problema de la persona, el resultado ni los pasos       |
| Dudas antes de crear | `cro-methodology`      | 1/10 | Sin investigación, dudas sin responder y un recorrido con obstáculos |
| Diseño visual        | `refactoring-ui`       | 9/10 | La mitad inferior no tiene prioridades claras                        |
| Paso al registro     | `ux-heuristics`        | 4/10 | El botón lleva a la pantalla equivocada y los errores orientan poco  |

Las notas salen de las listas de cada guía y dependen de mi criterio: sirven para comparar antes y después, no como medida exacta. La de dudas es baja en parte porque aún no hay datos.

**Conclusión:** el aspecto no es lo que falla. Fallan el mensaje y el camino al registro.

| N.º | Problema nuevo                                              | Gravedad |
| --- | ----------------------------------------------------------- | -------- |
| 16  | No se nombra el problema de la persona ni lo que conseguirá | 3        |
| 17  | El registro rechaza nombres normales sin avisar antes       | 3        |
| 18  | Los errores no señalan el campo                             | 2        |
| 19  | Tras crear la cuenta, el formulario sigue abierto           | 2        |
| 20  | No se avisa de que el nombre de usuario es público          | 2        |
| 21  | Los cinco bloques inferiores pesan casi lo mismo            | 2        |
| 22  | La captura parece utilizable y no lo es                     | 1        |

#### Mensaje

**16. No se nombra el problema de la persona ni lo que conseguirá (3).**

- **Qué pasa:** se habla de la app y de sus funciones. No aparece la situación de quien llega («empiezo con ganas y lo dejo») ni cómo mejora su día a día.
- **Por qué importa:** tu público busca motivación. Sin reconocerse en el texto, solo ve otra lista de funciones.
- **Cómo arreglarlo:** ordenar la página así. Es una propuesta de texto, no el definitivo:

| Bloque   | Texto propuesto                                                                                                                                                  |
| -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Portada  | «La disciplina no se promete. Se ritualiza.» + «Una app para crear hábitos: marca lo que cumples cada día, mantén tu racha y gana recompensas dentro de la app.» |
| Problema | «Empezar es fácil. Lo difícil es seguir cuando se pasan las ganas.»                                                                                              |
| Pasos    | «1. Crea tu cuenta. 2. Elige un hábito pequeño. 3. Márcalo hoy y vuelve mañana.»                                                                                 |
| Ayuda    | «¿Se te olvidó marcarlo? Puedes completar también lo de ayer.»                                                                                                   |
| Cierre   | «Empieza con un solo hábito» + «Crear mi cuenta»                                                                                                                 |

Frase para explicarla en voz alta: «RitualKiller es una app de hábitos para quien empieza con ganas y lo acaba dejando: marcas lo que cumples y ves crecer tu racha».

#### Dudas antes de crear la cuenta

Son hipótesis: nadie las ha confirmado con visitantes. Las respuestas sí corresponden a lo que hace hoy la app.

| Duda probable              | ¿La responde? | Respuesta posible                                                 | Dónde                |
| -------------------------- | ------------- | ----------------------------------------------------------------- | -------------------- |
| ¿Qué es?                   | A medias      | «Una app para crear hábitos»                                      | Portada              |
| ¿Cuesta dinero?            | No            | «Gratis. La esencia se gana con hábitos, no se compra»            | Junto al botón       |
| ¿Me va a costar empezar?   | No            | «Basta con un hábito»                                             | Pasos                |
| ¿Y si fallo un día?        | Solo amenaza  | Se puede completar lo de ayer; hay un objeto que protege la racha | Bloque de la racha   |
| ¿Tengo que instalar algo?  | No            | «Funciona en el navegador»                                        | Junto al botón       |
| ¿Quién ve lo que hago?     | No            | Explicar qué muestra el perfil público                            | Coven y registro     |
| ¿Quién está detrás?        | No            | Nació como Trabajo de Fin de Grado                                | Preguntas frecuentes |
| ¿Qué hacéis con mi correo? | No            | Falta la política de privacidad (punto 6)                         | Junto al registro    |

**Dónde se puede perder gente:** entender la portada → pulsar el botón → encontrar «Regístrate» → superar el nombre de usuario → confirmar el correo, si se exige. No sabemos cuánta se pierde en cada paso. El tercero es el más claro y el más barato de arreglar.

Sin datos de tráfico no tiene sentido una prueba A/B. Conviene corregir para todos, medir y preguntar a los primeros registrados: «¿Qué estuvo a punto de hacer que no te registraras?».

#### Diseño visual

**Lo que está bien, medido:** todos los textos comprobados superan el contraste exigido (el más bajo, 6,63:1; el mínimo es 4,5:1). Desenfocada y en gris, la portada sigue mostrando primero el titular y el botón. Los párrafos no son demasiado anchos y los espacios siguen una escala. El foco del teclado se ve.

**Matiz sobre los CTA:** el botón no falla por color ni tamaño, así que hacerlo más llamativo no resolvería nada. Fallan su lugar en escritorio (9), su repetición (4), su nombre (12) y su destino (1).

**21. Los cinco bloques inferiores pesan casi lo mismo (2).**

- **Qué pasa:** todos repiten título, párrafo y caja con «Ejemplo». Rituales y registro usan un título mayor, pero objetivos, Coven y mercado aún ocupan unos 890 px en móvil, más de una pantalla.
- **Por qué importa:** nada indica qué es esencial, y lo secundario retrasa el botón final.
- **Cómo arreglarlo:** dar protagonismo a rituales y racha, y reducir el resto a una lista breve sin cajas.

**22. La captura parece utilizable y no lo es (1).**

- **Qué pasa:** muestra menú, botones de completar y calendario a tamaño casi real. En móvil ocupa 537 px, el 81 % de la pantalla.
- **Por qué importa:** es fácil tocarla y que no pase nada.
- **Cómo arreglarlo:** recortarla a lo importante y añadir un pie como «Así se ve tu día», o cambiarla por un ejemplo que sí se pueda marcar.

#### Paso de la landing al registro

**Más pruebas del punto 1:** si alguien nuevo rellena ese primer formulario, lee «Email o contraseña incorrectos», sin sugerencia de crear una cuenta. El registro tampoco tiene dirección propia: al recargar vuelve a «Bienvenido de nuevo», y la pestaña siempre dice «Entrar».

**17. El registro rechaza nombres normales sin avisar antes (3).**

- **Qué pasa:** «Rubén» y «Ana López» dan error, porque no se admiten tildes ni espacios. La regla solo aparece después de enviar.
- **Por qué importa:** en español son nombres muy habituales, y es el último paso antes de tener cuenta.
- **Cómo arreglarlo:** mostrar bajo el campo «De 2 a 30 letras sin tilde, números o guiones bajos. Ejemplo: ana_lopez».

**18. Los errores no señalan el campo (2).**

- **Qué pasa:** el aviso sale arriba y dice «Solo letras, números y guiones bajos», sin nombrar el usuario. El campo no se marca y el foco sigue en el botón.
- **Por qué importa:** obliga a adivinar qué corregir, sobre todo con lector de pantalla. Además, el mensaje es inexacto: «é» también es una letra.
- **Cómo arreglarlo:** poner el error junto al campo, marcarlo como inválido y llevar allí el foco.

**19. Tras crear la cuenta, el formulario sigue abierto (2).**

- **Qué pasa:** si hace falta confirmar el correo, sale el aviso, pero siguen los datos y el botón «Crear cuenta» activo.
- **Por qué importa:** no parece terminado e invita a enviarlo otra vez.
- **Cómo arreglarlo:** cambiar el formulario por «Revisa tu correo», con la dirección usada, un recordatorio de mirar el correo no deseado y la opción de reenviar.

**20. No se avisa de que el nombre de usuario es público (2).**

- **Qué pasa:** el nombre, la esencia, la mejor racha y el número de rituales forman parte del perfil que ven otras personas, pero el registro no lo dice.
- **Por qué importa:** alguien puede poner su nombre real sin saberlo.
- **Cómo arreglarlo:** añadir «Lo verán otras personas» bajo el campo.

### Tercera ronda: diferencia, recuerdo, confianza, letra y movimiento

Hecha el 29-12-2026 con las seis guías pendientes. La numeración continúa.

| Análisis       | Guía                   | Nota | Qué la baja                                                        |
| -------------- | ---------------------- | ---- | ------------------------------------------------------------------ |
| Diferencia     | `obviously-awesome`    | 2/10 | No dice frente a qué se compara ni por qué elegirla                |
| Recuerdo       | `made-to-stick`        | 4/10 | Frases con fuerza, pero abstractas y sin ninguna escena            |
| Confianza      | `influence-psychology` | 4/10 | Promesas inexactas y pruebas reales sin usar                       |
| Letra          | `web-typography`       | 6/10 | Texto secundario pequeño y cortes al ampliar la letra              |
| Momento propio | `top-design`           | 4/10 | Correcta y rápida, pero sin nada que se quede en la memoria        |
| Respuesta      | `microinteractions`    | 4/10 | El botón no responde al pulsarlo y los ejemplos no se pueden tocar |

Igual que antes, son notas a mi criterio. La guía de `top-design` premia efectos que este proyecto descarta (librerías de animación o de desplazamiento), así que su nota no debe perseguirse a cualquier precio.

| N.º | Problema nuevo                                              | Gravedad |
| --- | ----------------------------------------------------------- | -------- |
| 23  | No se dice por qué elegir esta app                          | 3        |
| 24  | El lema y los titulares no hacen imaginar un hábito         | 2        |
| 25  | Hay motivos reales para confiar y no se cuentan             | 2        |
| 26  | Con letra grande se cortan los títulos y se pierde «Entrar» | 2        |
| 27  | No hay un momento memorable                                 | 2        |
| 28  | Texto secundario pequeño y palabras sueltas                 | 1        |
| 29  | El botón no confirma la pulsación                           | 1        |

#### Diferencia frente a otras opciones

**23. No se dice por qué elegir esta app (3).**

- **Qué pasa:** rachas, puntos, recompensas y comunidad se presentan como si bastaran para distinguirla. No es así: Habitica ya combina tareas, juego y grupos, y Loop ofrece seguimiento gratuito y de código abierto en Android.
- **Por qué importa:** quien ya probó otra app no encuentra motivo para empezar de nuevo.
- **Cómo arreglarlo:** presentarla como «app de hábitos», que se entiende al instante, y explicar su diferencia con hechos.

| Alternativa                          | Qué le falta a tu público                   | Qué puede ofrecer RitualKiller                        |
| ------------------------------------ | ------------------------------------------- | ----------------------------------------------------- |
| No usar nada, papel o notas          | Ver el avance y tener un motivo para volver | Racha, mapa del año y recompensas                     |
| Seguimiento sencillo (Loop, Streaks) | Más motivación que marcar una casilla       | Esencia, rangos, objetos y logros                     |
| Juego de rol (Habitica)              | Algo más sobrio, sin personaje que cuidar   | Tono solemne y pantallas centradas en lo que toca hoy |

La columna central es una hipótesis: hay que preguntar a personas reales qué usaban antes. **No conviene decir «la única»:** también existen apps de hábitos con fantasía oscura, como Pixel Fantasy.

- **Para quién encaja mejor (hipótesis):** quien ya abandonó una lista o una app, le atrae la estética oscura y prefiere algo sobrio a un juego completo.
- **Para quién no:** quien busque una app de tienda para el móvil o un juego de rol con combates.
- **Frase propuesta:** «Más motivación que una lista. Menos distracciones que un juego».

Fuentes, consultadas en resultados de búsqueda y no probando las apps: [Habitica en Wikipedia](https://www.wikipedia.org/wiki/Habitica), [comparativa de Zapier](https://zapier.com/blog/best-habit-tracker-app/), [comparativa de Toggl](https://toggl.com/blog/best-habit-tracker-apps) y [Pixel Fantasy en App Store](https://apps.apple.com/us/app/id6759739198).

#### Lema y titulares

**24. El lema y los titulares no hacen imaginar un hábito (2).**

- **Qué pasa:** el lema sorprende y suena propio, pero podría ser de un gimnasio o un libro. Los titulares repiten la sentencia solemne y ninguno muestra una situación concreta.
- **Por qué importa:** se puede recordar la frase y olvidar para qué sirve la app.
- **Cómo arreglarlo:** mantener el lema, siempre junto a la explicación, y hacer concretos los demás.

| Titular actual                               | Valoración                      | Propuesta                                      |
| -------------------------------------------- | ------------------------------- | ---------------------------------------------- |
| «La disciplina no se promete. Se ritualiza.» | Conservar                       | Igual, con «Una app para crear hábitos» debajo |
| «Tres actos al día. Cero negociación»        | Parece obligar a tres           | «Empieza con un solo ritual»                   |
| «El registro no miente»                      | Suena a vigilancia              | «Tu año, día a día»                            |
| «Una meta sin barra es un deseo»             | No se entiende sin ver la barra | «Mira cuánto te falta para tu meta»            |
| «Tu constancia también se ve fuera»          | Ambiguo y toca la privacidad    | «Comparte tus avances, si quieres»             |
| «La esencia solo se gana cumpliendo»         | Usa «esencia» sin explicarla    | «Cumplir tiene recompensa»                     |

Lo único que debería recordar cualquiera: **«es una app donde marcas tus hábitos y ves crecer tu racha»**.

#### Señales de confianza sin inventar nada

**25. Hay motivos reales para confiar y no se cuentan (2).**

- **Qué pasa:** el proyecto tiene pruebas comprobables que la landing omite.
- **Por qué importa:** sin usuarios ni opiniones que enseñar, son lo mejor que hay.
- **Cómo arreglarlo:** poner cada una donde surge la duda, sin crear una sección de insignias.

| Hecho comprobable                           | Dónde                           |
| ------------------------------------------- | ------------------------------- |
| La esencia no se compra con dinero          | Junto al botón y en recompensas |
| Puedes exportar tu historial                | Preguntas frecuentes            |
| Puedes borrar tu cuenta desde la aplicación | Junto al registro               |
| Nació como Trabajo de Fin de Grado          | Pie o «Quién está detrás»       |
| El código es público                        | Pie, con enlace                 |

Antes de publicar «puedes borrar tu cuenta», hay que comprobarlo en producción. Y si se añade el nombre del autor, lo decide el autor.

**Qué no usar:** testimonios o cifras inventadas, «únete a miles», cuentas atrás ni plazas limitadas. Tampoco presentar una comunidad activa si aún no lo es.

#### Tipografía

**Lo que está bien:** Cinzel para títulos e Inter para leer se distinguen con claridad. Las líneas tienen entre 35 y 65 caracteres casi siempre, el interlineado va de 1,43 a 1,63 y las cuatro fuentes suman unos 86 KB. El texto se ve aunque la fuente tarde.

**26. Con letra grande se cortan los títulos y se pierde «Entrar» (2).**

- **Qué pasa:** con la letra del navegador al doble y 390 px, «Entrar» queda fuera de la pantalla y el titular se corta. Como la página bloquea el desplazamiento lateral, no hay forma de llegar. A 320 px, sin ampliar, «Entrar» ya se corta 19 px.
- **Por qué importa:** deja sin acceso a quien necesita letra grande y se aparta del objetivo WCAG AA del proyecto.
- **Cómo arreglarlo:** simplificar la cabecera (punto 13), limitar el tamaño del titular según el ancho y comprobarlo con la letra al 200 %.

**28. Texto secundario pequeño y palabras sueltas (1).**

- **Qué pasa:** los tres bloques finales usan 14 px y los ejemplos 12 px. Quedan solas en su línea «mano.», «hiciste.» y «ritual».
- **Por qué importa:** cuesta más leerlo en el móvil y parece menos cuidado.
- **Cómo arreglarlo:** subir los párrafos a 16 px y equilibrar las líneas de los títulos con `text-wrap: balance`, y de los párrafos con `pretty`.

#### Momento memorable: «Un año de actos»

**27. No hay un momento memorable (2).**

- **Qué pasa:** la página enseña maquetas, pero no deja sentir la app. Nada se puede tocar salvo los enlaces.
- **Por qué importa:** marcar algo y verlo encenderse explica el producto mejor que cinco párrafos.
- **Cómo arreglarlo:** seguir con «Un año de actos» antes que con la portada ilustrada, porque muestra lo que hace la app. Con cuatro ajustes:

1. **El protagonista es marcar, no la cuadrícula.** Un mapa de cuadros verdes por sí solo recuerda al de GitHub.
2. **Explicación y «Crear mi cuenta» visibles desde el principio,** sin tener que jugar antes.
3. **En móvil no cabe el año legible.** Las 53 semanas en 350 px dejan unos 6 px por día. Mejor enseñar las últimas semanas, o destacar mucho el día de hoy.
4. **Funciona sin animación,** con teclado y con lector de pantalla.

#### Respuesta al tocar

**29. El botón no confirma la pulsación (1).**

- **Qué pasa:** cambia al pasar el ratón, pero no al pulsar. Con una conexión lenta simulada, la pantalla siguió igual hasta que apareció el formulario, a los 0,75 s.
- **Por qué importa:** en el móvil no existe el paso del ratón, así que no se sabe si ha funcionado.
- **Cómo arreglarlo:** añadir un estado pulsado inmediato y cargar por adelantado la pantalla de registro.

Propuesta para el ejemplo interactivo:

| Momento        | Qué se ve                                                                            |
| -------------- | ------------------------------------------------------------------------------------ |
| Antes          | «Prueba: marca tu primer ritual» y «Meditar 10 minutos»                              |
| Al marcar      | La casilla se rellena al instante, el día de hoy se enciende y aparece «+10 esencia» |
| Después        | «Así empieza una racha. Esto es un ejemplo y no se guarda.» + «Crear mi cuenta»      |
| Si se desmarca | Todo vuelve a su sitio, sin aviso                                                    |
| Sin movimiento | Los mismos cambios, sin transición                                                   |

### Lo que funciona y conviene conservar

- El primer botón se ve sin desplazarse en los cuatro tamaños probados, y destaca.
- La captura enseña el producto real y tiene versión propia para móvil.
- Los datos inventados de los bloques llevan la etiqueta «Ejemplo».
- La identidad es reconocible y coherente.
- No hay desplazamiento horizontal ni saltos al cargar (CLS 0).
- La velocidad no es prioritaria: el elemento principal aparece en 1,3 s sin limitar la conexión y en 2,2-2,4 s en tres pruebas simulando un móvil lento. El límite recomendado es 2,5 s. Son pruebas de laboratorio, no datos de usuarios.

### Orden recomendado

El orden de trabajo y los análisis pendientes están en [`rediseno-landing.md`](rediseno-landing.md).

### Comprobación barata sin datos

Enseñar la landing en el móvil a cinco personas que quieran crear un hábito y no conozcan el proyecto. Preguntar sin dar pistas:

1. ¿Qué es esto?
2. ¿Para quién crees que es?
3. ¿Qué harías ahora?
4. Crea una cuenta. (Observar sin ayudar.)

Listón propuesto: cuatro de cinco explican que es una app de hábitos, y las cinco llegan al formulario de registro sin ayuda. Si no se alcanza, corregir y repetir con otras cinco. Cinco personas descubren problemas; no permiten calcular porcentajes.

### Sin comprobar

- Móviles reales, Safari y Firefox.
- El registro con una cuenta real y si producción exige confirmar el correo.
- Lector de pantalla.
