# Producto

RitualKiller convierte los hábitos en rituales con racha, esencia y rango, para quien quiere ser constante y no lo consigue con una lista de tareas. Nació como Trabajo de Fin de Grado y se prepara para abrirse a usuarios reales; hoy es una demo pública y la IA solo se prueba en local.

## Qué hace

- **Altar:** muestra lo que falta hoy, el calendario y la constancia del último año.
- **Rituales:** se crean a mano, desde una biblioteca o con IA; son diarios o semanales. Completarlos da esencia y alarga la racha. Archivar conserva el historial.
- **Objetivos:** una meta de compleciones con fecha, ligada a rituales; el progreso se cuenta solo.
- **Mercado e inventario:** la esencia se gasta en ventajas y objetos permanentes.
- **Coven:** publicaciones, comentarios, seguidores, perfiles públicos y reportes.
- **Oráculo:** la IA propone rituales, planes y un informe semanal. Es opcional y pide permiso.
- **Analíticas, logros y datos:** gráficos, premios automáticos, y exportar o importar el historial.
- **Administración:** métricas, moderación, suspensiones, errores (con aviso en la campana cuando aparece uno nuevo) y límites de la IA.
- **Cuenta de prueba:** permite entrar sin registrarse. Es opcional, la comparten todos los visitantes y vuelve a unos datos de ejemplo.

## Reglas que siempre se cumplen

Las impone la base de datos (`supabase/migrations/`), no la pantalla. Cada archivo citado es donde se prueba.

- Solo se completa hoy o ayer, en la zona horaria de la persona, y nunca antes de que existiera el ritual (`supabase/tests/gameplay.test.ts`).
- Un ritual cuenta una vez por periodo: día, o semana de lunes a domingo (`supabase/tests/gameplay.test.ts`).
- No se deshace una compleción cuya esencia ya se gastó (`supabase/tests/gameplay.test.ts`).
- El rango usa la esencia acumulada: comprar no baja de rango (`src/utils/rank.ts`, `supabase/tests/progress.test.ts`).
- Crear un ritual de dificultad Maestro exige el Contrato vinculante (`supabase/tests/security.test.ts`).
- Importar una copia no da esencia, y repetirla no duplica nada (`supabase/tests/progress.test.ts`). Los rituales archivados de la copia vuelven como activos.
- Importar una copia conserva los logros que ya tiene la cuenta, pero el historial importado no cuenta para la racha ni da logros de racha (`supabase/tests/hardening.test.ts`).
- Borrar la cuenta elimina su perfil, rituales, historial, objetivos y publicaciones (`supabase/tests/migrations.test.ts`). Quedan, sin vincular a la cuenta, los errores registrados y las acciones de moderación, y su nombre en las notificaciones que ya recibieron otras personas.
- La cuenta de prueba no puede cambiar sus credenciales, borrarse, usar la IA ni interactuar con otras personas (`supabase/tests/demo.test.ts`).

## Qué no hace

- **No cobra dinero real:** la esencia solo se gana con rituales, nunca se compra.
- **La IA no actúa sola:** propone, y nada se guarda hasta que la persona confirma. La excepción es el informe semanal, que se guarda al pedirlo.
- **No comprueba los rituales:** confía en lo que cada persona marca; no pide pruebas ni usa sensores.

Los anuncios y la cesión de datos no están descartados para el futuro. Hoy no existe ninguno de los dos: añadirlos lo decide el operador.

Las ideas pendientes están en [`features.md`](../features.md).

## Palabras

- **Esencia disponible / acumulada:** la primera se gasta en el mercado; la segunda decide el rango y no baja al gastar, solo al deshacer una compleción.
- **Día protegido:** ayer, rellenado por la Poción del olvido. Mantiene la racha, pero no da esencia ni cuenta como compleción. Sí cuenta para el logro de la semana perfecta.
- **Racha:** periodos seguidos cumplidos. El periodo en curso no la rompe mientras siga abierto.
- **Archivar:** quitar un ritual de la lista sin borrar su historial. No es eliminar.
- **Altar, Coven, Mercado, Oráculo:** nombres de pantallas (`src/i18n/es.ts`, claves `nav.*`); no se traducen por «panel» o «comunidad».
