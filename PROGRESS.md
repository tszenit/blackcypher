# Continuidad · Black Cypher

Cada marca implica build, tsc y prueba Chromium en móvil y escritorio. Retomar por la primera casilla pendiente. Consultar AGENTS.md y git log.

- [x] 1. Base, tema, logo SVG, splash 2,8 s con dibujo, pulso, scramble, láser y omisión, transición vertical, movimiento reducido, registro, acceso local y demos Apple y Google.
- [x] 2. Biblioteca, navegación compartida, tienda y detalles, switch con total animado, compra digital, despacho y Webpay simulado, comprobante, canje y activación con casillas animadas y bloqueo, inicio anticipado, respaldo A4, perfil completo y modo test.
- [x] 3. Motor por datos, apertura 2,4 s con sello, censura, láser y cascada, tablero, plano, notas, progreso, búsqueda, secretos, glitch, evidencias con zoom y citas, sospechosos.
- [x] 4. Laboratorio Web Audio, síntesis, archivo local, onda, velocidad, reversa, transcripción progresiva y pista.
- [x] 5. Terminal, cámaras con REC, pausa, zoom y rotación, PIN temporal, escritorio, veredicto doble y pruebas integradas.
- [x] 6. Revisión final de navegación, animaciones y compra digital. Empaquetado HTML con recursos incluidos y prueba de cuenta sin red.
- [x] 7. Android · APK local firmado, impresión y selección de audio.
- [x] 8. Windows · Instalador x64 por usuario con acceso directo y desinstalación.

## Versión 1.1

- [x] 9. Acceso portátil y conectado, servidor SQLite, contactos con consentimiento, catálogo sin ejemplos, permisos exclusivos, editor e importación, publicación y pruebas de integración.
- [x] 10. Distribución para pruebas y despliegue, revisión de paquetes, documentación y verificación final.

La versión 1.1 sustituye la tienda y ejemplos de 1.0 por un catálogo gratuito inicialmente vacío. Estudio y la edición HTTPS usan el servidor. El HTML y las dos ediciones nativas son locales. Se verificaron Chromium, la imagen Docker, la CLI de propietario, la firma del APK y el contenido del instalador Windows. Pendientes para el lanzamiento público en DESPLIEGUE.md. No se ha publicado en GitHub ni se han ejecutado los instaladores en equipos físicos.

- [x] 11. HTML portátil. Registro e ingreso locales por clic o Enter en visores sin envío de formularios, aviso de modo temporal, validación mientras se escribe y al cambiar contraseña. Se probó el archivo local con Electron y el visor restringido con Chromium. En esta revisión se actualizan el HTML y los fuentes. Los paquetes nativos y de servidor distribuidos anteriormente conservan la versión 1.1 original.

- [x] 12. Migración a Claude Code. Se agregaron CLAUDE.md, INICIO-CLAUDE.md, la receta /verificar-black-cypher y npm run verify. Se eliminaron las rutas de capturas exclusivas de Linux. Pasaron compilación, TypeScript, Chromium en ambos tamaños, HTML restringido y pruebas del propietario con Node 24 en Linux. Pendientes la verificación en Windows real y el ingreso a Claude Code en el equipo del dueño.

- [x] 13. Reconstrucción y aplicaciones nativas (25 de diciembre de 2026). Las fuentes llegaron incompletas. Se recuperaron del HTML 1.1 compilado src/ui, src/data/caseSchema.ts, los estilos y la imagen, y se reescribieron scripts/portable.mjs, los íconos, el manifiesto y las tres suites. Pasaron TypeScript, la compilación y las tres suites con Node 24 en 390×844 y 1440×900. native/ se rehízo con Electron para Windows y Capacitor para Android e iOS, y el encabezado respeta el notch. Se compilaron el ejecutable portátil de Windows sin firma y un APK con firma de depuración. La ventana de escritorio se probó con Electron en Linux, con registro y persistencia. Sin verificar en Windows real, en un teléfono Android ni en iOS, que requiere un Mac. No se recuperaron scripts/studio.sh ni la receta /verificar-black-cypher. No se subió nada a GitHub.

- [x] 14. Tablets y recorrido. Diseño propio entre 700 y 1023 px y ajustes entre 1024 y 1240 px, iPad Pro vertical, zonas seguras laterales e inferior, objetivos táctiles de 44 px y campos de 16 px para evitar el zoom de iPadOS. En pantallas táctiles se ocultan los controles de ventana. Las suites suman 820×1180. Se revisaron además 600×960, 744×1133, 768×1024, 1024×768, 1180×820, 1280×800, 1024×1366 y 844×390 en Chromium, sin equipos físicos. `node tests/recorrido.mjs` genera un HTML de revisión con un expediente efímero y respuestas simuladas, fuera de la aplicación.

## Hito 15 · Tienda, legales y panel (26-12-2026)

- Registro con aceptación de Términos y Privacidad, novedades opcionales, ingreso con Google y recuperación de contraseña por correo.
- Cada caso define sus secciones, sus nombres y documentos propios. Terminal, audios, plano, PIN y código pasan a ser opcionales.
- Venta digital y de sobres físicos con Webpay Plus. Cada sobre recibe un código único de diez caracteres que abre el caso una vez.
- Panel con resumen, casos, precios, promociones con temporada y cupón, ventas y despachos, códigos, personas, correos y ajustes.
- Un caso gratuito publicado que pasa a pagado desde Precios sigue abierto para las cuentas existentes.
- Verificado con proveedores falsos locales: pagos aprobados, rechazados, anulados, alterados, repetidos y con corte; Google; correo; permisos; tres tamaños.
- Con el ambiente de integración real de Transbank se comprobó crear y consultar una transacción. Después respondió 403 desde la nube: falta abrir la página de pago y confirmar una compra con tarjeta de prueba desde otro equipo.
- Sin verificar: Google y Resend reales, un cobro real y los textos legales, que necesitan revisión de un abogado.
- Pendiente para tiendas de aplicaciones: servidor público, compras integradas de Apple para contenido digital, versión conectada de iOS y Android, y compilación en Mac.

## Hito 16 · Noir Corporativo y cambios en vivo (26-12-2026)

- Estética del showcase del dueño: Plus Jakarta Sans, borde cónico, partículas, cuenta regresiva real, sobres con lacre, selector de formato, inclinación 3D, sello y falla cromática. Se conservó el logo que coincide con el sobre físico.
- Siete temporadas. El panel elige una en Promociones y la app abierta la recibe en un minuto o al volver a primer plano, sin actualizar la app.
- /panel abre Administración para el propietario.
- native/ admite BC_URL para crear apps conectadas al servidor. Compilar con esa variable y probar pago e ingreso en teléfonos queda pendiente hasta tener el servidor público.
- node tests/recorrido.mjs genera también Black-Cypher-panel.html.

## Hito 17 · Una promoción a la vez y lenguaje cercano (26-12-2026)

- El catálogo sigue las capturas del dueño: etiquetas en cápsula, contador con separador, formato con precio «desde», nivel y duración opcionales por caso, y logo con centro carmesí.
- Solo rige una promoción general: la activa que termina antes (si empatan, la más nueva). Manda en precios, temporada y contador. Las demás quedan «EN ESPERA» en el panel y los cupones funcionan aparte. Al llegar a cero, la app pide la siguiente.
- Textos reescritos en lenguaje cotidiano, «¿Cómo se juega?», notas manuscritas con Caveat y sin controles de ventana simulados.
- Un caso ya disponible siempre se puede abrir desde el catálogo, también con el formato de sobre elegido.
- Verificado con las cuatro suites en tres tamaños. Sin probar en equipos físicos.

## Hito 18 · Panel fuera de la app del cliente (26-12-2026)

- Administración se compila aparte y el servidor la entrega en /panel solo a la sesión del propietario. Para el resto responde 404, igual que una ruta inexistente, incluidos sus archivos y sus acciones de la API.
- La app, el HTML portátil y las apps nativas no contienen el panel, enlaces ni menciones. El perfil ya no informa quién es propietario.
- El recorrido para clientes tampoco lo incluye. Black-Cypher-panel.html reúne ambas aplicaciones para la revisión del dueño.

## Hito 19 · Diseño sin rasgos de plantilla (28-12-2026)

- Botón principal carmesí a negro con filo encendido, sin borde rosado, destello ni flecha. Es el único elemento con brillo.
- Barra inferior acoplada, con una línea en la sección abierta en lugar del recuadro que chocaba con la curva. Pestañas del caso con la misma señal.
- Se quitaron contornos dorados, borde giratorio, inclinación 3D, cuadrículas, cápsulas, rótulos y cajas anidadas. Los sobres ocupan el ancho de la ficha. El oro es plano.
- Las temporadas conservan título, colores y partículas. El aviso de la promoción aparece solo en Mis Casos.
- Verificado con las cuatro suites y capturas a 390 y 1280 px. Sin probar en equipos físicos.

## Hito 20 · Expediente continuo y archivos desde el panel (28-12-2026)

- Nuevo formato de caso según el HTML del dueño: obsidiana, plata y azul glacial, con títulos Playfair Display. Cómic de apertura con lluvia, mesa de tres columnas en computador, dos en tablet y barra inferior en teléfono. La tienda conserva Noir Corporativo.
- Antes de abrir el caso se ven los papeles del sobre. Se imprimen o guardan en PDF uno a uno o todos juntos, cada uno en su hoja. Android e iOS abren la impresión del sistema mediante un puente nativo.
- El informe final, las claves encadenadas, el PIN y el despacho se comprueban en el servidor. Las pistas de una etapa no viajan al teléfono hasta abrirla. «Reiniciar caso» borra lo abierto en el servidor y en el equipo.
- El panel tiene un lugar por cada audio, imagen y video. Avisa cuántos faltan y advierte antes de publicar con archivos pendientes o precio $0. El JSON importado puede traer imágenes.
- Los recorridos avisan que el visor no imprime y reproducen los audios recién subidos. Si release/expediente-01.json existe, tests/recorrido.mjs genera también Black-Cypher-caso.html, que abre directo en ese caso y es privado.
- La historia real no está en el repositorio porque es público. Se importa desde un archivo privado.
- Verificado con cinco suites, el caso real completo a 390, 820 y 1440 px, un PDF de nueve hojas y la compilación Java de Android. Sin probar en equipos físicos. El puente de iOS está escrito y falta compilarlo en un Mac.

## Hito 21 · Expediente según la segunda maqueta, guardado y aviso al salir (29-12-2026)

- El expediente continuo sigue la segunda maqueta del dueño: cómic en tarjeta, tres columnas (diligencias, mesa e implicados), libreta, traductor Morse, orientación en dos niveles, informe con tres factores y computador remoto a pantalla completa con cámaras, PIN y despacho. Superficies con degradados azul glacial y carmesí.
- El avance se guarda solo un segundo después de cada cambio, en el equipo y en la cuenta, y hay un botón Guardar con la hora del último guardado. Sin conexión queda en el equipo y se reintenta. Si jugaron dos equipos, los avances se unen.
- El botón Atrás (navegador, Android o la flecha del caso) cierra primero lo que esté abierto y después pregunta antes de cerrar el caso.
- Las pistas y las respuestas siguen en el servidor. La pista directa llega solo si el jugador la pide.
- Los términos subieron a la versión 2 porque la privacidad ahora declara que el avance se guarda en la cuenta.
- Mientras falten los archivos, audios y cámaras usan una señal y un dibujo provisorios.
- Verificado: TypeScript, las cinco suites, el caso completo en 390, 820 y 1440 px, impresión en PDF, el visor sin red ni almacenamiento y la compilación Java de Android. Sin probar en teléfonos reales ni iOS. Los instaladores anteriores no incluyen estos cambios.

## Hito 22 · Acceso al caso y cinemática animada (29-12-2026)

- Un mismo criterio (`stage` en src/nav.ts) nombra el botón en toda la app: «Abrir caso» la primera vez, «Continuar caso» con avance y «Revisar caso» al resolverlo. Un caso reiniciado o con la cinemática sin terminar vuelve a decir «Abrir caso».
- Continuar abre el documento donde quedó la persona; en un caso con secciones, la última sección. La ficha indica cuántas piezas leyó. El avance viaja con el catálogo, así otro equipo también ofrece continuar. «Ver los papeles» es un botón aparte.
- «Abrir caso» lleva directo a la cinemática (src/Cinema.tsx): título, cámara que recorre cada viñeta, corte diagonal, capas con profundidad, lluvia, relámpago, balizas y relato palabra por palabra. Avanza sola y se puede pausar, retroceder u omitir. Con movimiento reducido queda quieta y avanza la persona.
- Cada viñeta acepta en el JSON `shot` (cámara), `layers` (capas PNG o WebP transparentes) y `mood` (clima). Sin ellos usa un acercamiento simple.
- La edición de prueba (test-results/Black-Cypher-app.html) lleva el caso adentro, funciona sin servidor, imprime y recuerda el avance. Se empaqueta con BC_HTML (native/README.md). Contiene las soluciones: solo para gente de confianza y nunca al repositorio.
- Verificado: TypeScript, las cinco suites, el caso completo en 390, 820 y 1440 px, el visor aislado, la firma y el contenido del APK 1.2.0 y el paquete de escritorio ejecutado en Linux con avance conservado tras cerrar. Sin probar en teléfonos, tablets ni Windows reales, y sin compilar iOS.

## Hito 23 · Cinemática narrada, comprobante de Webpay y servidor listo para publicar (29-12-2026)

- Cada viñeta acepta `voice`, un audio que se sube desde el panel. La viñeta dura lo que dura su voz, el texto aparece a su ritmo y luego pasa a la siguiente; al terminar la última se abre el expediente. Sin audio usa el tiempo de lectura. Un solo reloj maneja voz y corte: pausar, cambiar de aplicación o abrir el aviso de salida detiene ambos y retoma en el mismo segundo.
- Con movimiento reducido ahora también avanza sola, solo que sin animación. Se agregó lluvia de fondo generada en el equipo.
- Los audios parten con el clic de «Abrir caso», que es lo que exige iPhone.
- Comprobante con los datos que pide Transbank al volver del pago y en Mi Cuenta. El rechazo muestra el número de orden.
- Dockerfile compila desde las fuentes, `render.yaml` describe el servicio, `/salud` responde a la supervisión y el servidor acepta la dirección de Render mientras no haya dominio. La guía está en DESPLIEGUE.md.
- El caso real se reescribió fuera del repositorio: datos cruzados entre documentos, sin filas marcadas ni conclusiones escritas, y nombres, calles y patentes ficticios.
- Verificado: TypeScript, las cinco suites, el caso completo en 390, 820 y 1440 px, la cinemática con cuatro audios de duración distinta, la imagen de Docker con disco de otro dueño y la creación de una transacción en el ambiente de prueba real de Transbank.
- Sin verificar: el pago completo en la página de Transbank, porque su cortafuegos rechaza este entorno; el despliegue en Render; teléfonos y tablets reales, Windows real y compilación de iOS.
- Se retiró el traductor Morse de la libreta por pedido del dueño: quien juega reconoce el código y busca la tabla por su cuenta. La tabla sigue disponible para otros casos con el bloque `morse` o con `morse` en una cámara.

## Hito 24 · Cuentas únicas, códigos de 5 dígitos, portada y app Creador (29-12-2026)

- El código del sobre pasa de diez letras a cinco dígitos. Se limita a 6 intentos fallidos cada 15 minutos por cuenta y 30 al día por conexión. Son solo 100.000 combinaciones: antes de vender miles de sobres hay que alargarlo.
- Nombre de usuario único: no distingue mayúsculas, tildes, espacios ni signos. Una cuenta tiene un correo y un nombre. Quien entra con Google recibe un nombre libre y lo confirma antes de entrar. Las bases anteriores se actualizan solas y, si había nombres repetidos, la segunda cuenta recibe un número.
- La edición de prueba ya no trae una cuenta de visita: pide crear una o iniciar sesión, y cada cuenta guarda su propio avance en el equipo.
- Todo caso tiene una foto de catálogo que se sube desde el panel (lugar reservado `portada`). La ve cualquier cuenta con el caso en su catálogo. Sin foto se mantiene el sobre dibujado.
- «Exportar completo» entrega el caso con sus audios, imágenes y videos, y el mismo archivo se importa en otro servidor.
- App Creador para el dueño: el panel instalado aparte (`cl.blackcypher.creador`), con los archivos guardados en IndexedDB. No reemplaza al servidor: prepara el caso y lo exporta. Comandos en native/README.md.
- Una compra que Webpay no alcanza a iniciar queda como fallida y no pendiente.
- Verificado: las cinco suites, tsc, el recorrido del caso real, y la app de prueba y la Creador en 390, 820 y 1440 px. El puente de Android que guarda en Descargas solo está compilado: falta probarlo en un equipo.
- Pendiente: el ingreso con Google dentro de la app instalada necesita servidor público, claves de Google y volver desde el navegador. En la web ya funciona contra el proveedor falso.

## Hito 25 · Códigos por cuenta, jugar sin esperar y Google en la app (29-12-2026)

- Nadie recibe un caso por tener cuenta. Es gratis solo si se publica sin precio digital ni de sobre, y al ponerle precio lo conserva únicamente quien lo compró. Un caso que se vende solo en sobre ya no queda abierto.
- FREE_EMAILS, en el servidor, nombra las cuentas que juegan todo sin pagar, incluidos los borradores. Los correos no van en el repositorio.
- Cada cuenta tiene desde que se crea un código por cada caso, también los futuros. El panel los muestra en Personas y no funcionan hasta que se paga el sobre. Si otra persona ya ocupó ese número, el pedido recibe uno nuevo; el válido es siempre el de Ventas.
- Quien compró el sobre puede tocar «Jugar ahora» sin esperar el despacho. Eso gasta el código, para que un sobre no abra dos cuentas. La compra digital se juega de inmediato.
- Ventas imprime la tarjeta con el código y las instrucciones, y avisa si ya se usó.
- Google en la app instalada: Android y Windows abren el navegador y vuelven con un pase de un solo uso atado a la app que lo pidió. iPhone no lo ofrece por la regla de Apple.
- Verificado: TypeScript, las cinco suites, las pantallas nuevas en 390 y 1440 px, la tarjeta en PDF y la compilación de Android 1.5.0. Sin verificar: Google con claves reales, la vuelta desde el navegador en un teléfono o Windows real, y el despliegue.

## Hito 26 · Códigos de diez caracteres, expediente después de comprar y hojas con membrete (29-12-2026)

- El código vuelve a tener diez caracteres, en dos grupos de cinco separados por un guion. Mezcla mayúsculas y números y deja fuera 0, O, 1, I y L porque se confunden en papel. Al escribirlo, el guion y las mayúsculas se ponen solos.
- Se crea y se guarda uno por cuenta y por caso al registrarse o al agregar un caso. Es la clave de la tabla, así que la base no admite dos iguales. Un segundo sobre de la misma cuenta trae otro código y una devolución lo reemplaza.
- «Ver expediente» aparece solo cuando el caso es de la persona, junto a «Abrir caso» o «Continuar caso». Después de comprar se sugiere imprimir antes de empezar, y «Jugar ahora» deja elegir en vez de entrar directo.
- Las hojas llevan encabezado entre líneas, recuadro del caso, tablas con cuadrícula y líneas para notas que llenan lo que sobra de la hoja. Un documento suelto (bloque `verse`) no lleva nada de eso.
- El folleto con el código se imprime desde Ventas, negro y dorado, y se dobla por la mitad.
- La foto de la portada, el sobre dibujado de cada caso y la tarjeta siguen las fotos del dueño del 29-12-2026.
- `node scripts/empaque.mjs` genera en release/ los artes de imprenta de caja, sobre, sello y tarjeta en medida real.
- El recorrido público entrega la compra sin cobrar para mostrar el antes y el después.
- La portada subida en la app Creador o en la vista previa del panel queda en ese equipo: sin servidor no puede llegar a otra app. Con servidor llega sola (tests/expediente.mjs). Mientras tanto se usa «Exportar completo».
- Pendiente: confirmar con la imprenta las medidas y el sangrado del empaque.

## Hito 27 · El caso a la vista y la app probada en equipos reales (30-12-2026)

- La app de prueba escondía el caso a toda cuenta distinta de la autorizada y decía que faltaba terminarlo. Ahora todas lo ven a la venta y, si no lo pueden abrir, un aviso dice con qué correo se entró. En el servidor siempre fue así.
- Las tildes de la historia podían salir rotas en los archivos empaquetados: la codificación se declaraba después de los primeros 1024 bytes. Ahora va al inicio.
- En Android, el segundo Atrás seguido dentro de un caso no hacía nada. Lo encontró la prueba en el equipo real.
- La foto del caso se ve entera, sea vertical u horizontal. tests/portada.mjs comprueba que, al cambiarla en el panel, la app abierta de un cliente la muestra sola.
- Android puede cerrar la app si Google Play Services se reinicia: la vista web del sistema le consulta fuentes y no se puede evitar. En Android 15 suelta ese enganche a los pocos segundos de abrir; en Android 14 con Chrome 113 lo mantuvo más de 30 segundos. Se quitó el enganche propio (EmojiCompat). La prueba comprueba que ya abierta resiste y que un cierre brusco no pierde el avance.
- Cerrar sesión tumbaba el teléfono virtual con Android 14 y gráficos SwiftShader. Lo causaba el velo degradado `.sky:before` sobre el fondo del ingreso; en Android 15 o con otro modo gráfico la app sin cambios no falla, así que es un defecto del simulador. En celular el fondo va sin velo.
- Las cuatro fotos de fondo venían en un PNG de 2,4 MB; ahora cada una es un WebP propio y la app pesa casi 3 MB menos.
- En un Android 14 virtual recién encendido la app abrió a veces con altura cero. No se repitió en unas 220 aperturas seguidas (Android 13, 14 y 15); la prueba espera a que el teléfono termine de encender. En esas aperturas hubo 4 cortes sueltos sin causa registrada.
- En Windows, imprimir arma un PDF y lo abre en el visor del equipo: tiene vista previa y sirve sin impresora.
- .github/workflows/apps.yml instala el .exe en Windows y el .apk en Android, crea cuentas, abre el caso, lo cierra, lo retoma e imprime. Además levanta el servidor como en Render y comprueba que los datos sobreviven a un reinicio.
- Pendiente del dueño: contratar el servidor. Sin él, una foto cambiada en el Creador solo llega a la app armándola de nuevo.

## Hito 28 · Servidor listo para crear (31-12-2026)

- El dueño aprobó crear el servidor en Render y confirmó los precios. Render pide un solo dato, `FREE_EMAILS`; las claves de pagos, Google y correo se agregan después.
- Con los pagos sin activar, la ventana de compra lo dice de entrada y no deja pagar. Antes el error salía después de llenar la dirección. Lo cubre tests/portada.mjs.
- La pestaña activa del panel ya no pierde contraste al pasar el puntero.
- Ensayo con el caso real en un servidor vacío: registro, propietario, importación, publicación, cambio de foto y reinicio, sin errores.
- El dueño creó el servicio. Desde afuera responde, exige el origen y oculta el panel a quien no es dueño.
- La versión 1.6.0 es la primera conectada (BC_URL). No trae el caso ni el panel adentro. La de escritorio abrió el servidor real en Linux; falta abrir la de Android y la de Windows en un equipo.
- En Android 14 virtual, Atrás no respondía a veces: la pantalla de inicio del emulador se colgaba y su aviso recibía el toque. En los otros tres equipos no se perdió ninguno de 39. La prueba oculta ahora esos avisos.
- Pendiente del dueño: importar y publicar el caso en el panel.
- La foto de una cámara aparecía detrás del escritorio de todos los expedientes desde la 1.5.4: su estilo `.room` coincidía con el del escritorio. Ahora esas fotos exigen `.photo` y tests/expediente.mjs lo comprueba. En el servidor real se corrige con Manual Deploy, sin reinstalar las apps.
