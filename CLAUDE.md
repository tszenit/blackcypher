# Black Cypher · guía para Claude Code

Este repositorio contiene una aplicación en marcha. Continúa sobre el código existente. Habla con el dueño en español y escribe la interfaz en español natural de Chile. Lee README.md y los últimos hitos de PROGRESS.md. Revisa git status si hay repositorio y conserva los cambios del usuario. El ZIP funciona sin GitHub.

## Qué hay hoy

- Beta 1.1 con la corrección del registro del HTML incluida. El catálogo empieza vacío con «Próximamente». Solo el propietario crea, importa, publica o retira expedientes. Desde diciembre de 2026 el dueño pidió tienda: cada caso puede ser gratis, venderse como acceso digital o como sobre físico con código.
- La idea original combinaba sobres físicos, una tienda y pagos en CLP. Los primeros hitos, las referencias históricas y algunas reglas antiguas describen esa etapa. El dueño pidió retirar casos de ejemplo y accesos ficticios. No reactives códigos de prueba, compras simuladas ni historias de muestra en el catálogo. Usa casos efímeros en pruebas.
- Quiere una experiencia inmersiva y profesional. Conserva la estética Noir Corporativo (src/Hero.tsx y el final de styles/studio.css), la marca hexagonal, los tonos carbón, oro y carmesí, Plus Jakarta Sans y JetBrains Mono locales, paneles cálidos y movimiento reducido. El dueño pidió que no parezca hecha por IA: superficies separadas por tono y no por contornos, sin cajas dentro de cajas, sin etiquetas en cápsula ni rótulos sobre los títulos, sin brillos ni degradados decorativos. El único brillo es el del botón principal (.primary), carmesí que se apaga en negro. Mantén la navegación móvil y la barra lateral desde 1024 px. Las capturas generadas por las pruebas sirven para comparar.
- El destino propuesto es blackcypher.cl para descargas y app.blackcypher.cl para el juego. El dueño dejó la subida para después. Espera su autorización para publicar, enviar cambios a GitHub o tocar producción. No hay un servidor público configurado en esta entrega.

## Puesta en marcha

Trabaja en la carpeta que contiene este archivo y package.json. Usa Node.js 24 y npm. Instala con `npm ci` en una copia limpia. `npm run verify` compila el HTML y el servidor y ejecuta las cinco suites. Si falta Chromium usa `npx playwright install chromium`. También se admite CHROME_PATH. Los puertos de prueba van del 39153 al 39158. Las pruebas usan SQLite temporal y escriben capturas en test-results/.

- Para el producto completo ejecuta `npm run build` si falta dist y después `npm start`. Abre http://127.0.0.1:3180 exactamente. El servidor sirve dist e inyecta la marca de modo conectado. Vuelve a compilar y reinicia el servidor si modificas la aplicación.
- Para trabajar en la interfaz local usa `npm run dev`. El HTML autónomo se genera con `npm run portable` en dist/Black-Cypher.html. Los empaquetadores nativos locales leen ese archivo. Vite vacía dist al compilar. Guarda los entregables fuera antes de reconstruir.
- La cuenta conectada se registra desde la web. La asignación del único propietario es manual mediante `npm run owner` en otra terminal con la misma base. El dueño debe verificar su nombre y correo antes de confirmar. Se revocan sus sesiones y debe ingresar de nuevo. Nunca otorgues privilegios al primer registro ni confíes en datos del cliente para autorizarlos.
- El HTML, el APK y el instalador local de Windows mantienen cuentas separadas en cada almacenamiento. No reciben el catálogo remoto. Con BC_URL las apps nativas abren el servidor y reciben los cambios del panel sin actualizarse. La vista previa puede bloquear formularios o almacenamiento. Conserva el manejo del clic y Enter y el aviso de modo temporal.
- Los comandos para Docker y las compilaciones nativas están en DESPLIEGUE.md y native/README.md. Las rutas de Bash se pueden usar desde Linux o WSL con las herramientas correspondientes.

## Mapa técnico

| Área | Archivos y decisiones |
|---|---|
| Interfaz | React 18, TypeScript estricto, Vite, Tailwind, Lucide, Framer Motion. src/main.tsx, Shell.tsx, nav.ts y styles/ |
| Acceso | src/Auth.tsx, Account.tsx, ui/AccountForm.tsx, ui/base.tsx. Nombre de usuario único (`alias` en server/schema.mjs). Correos normalizados y confirmación de contraseña en vivo, mínimo de 10 caracteres en altas y cambios |
| Persistencia | src/store.ts usa Zustand y almacenamiento local. src/service.ts llama al servidor por el mismo origen. Las partidas y notas personales son locales por cuenta y caso. Las de un expediente continuo se guardan además en la cuenta (acción `save`), con unión si jugaron dos equipos |
| Servidor | server/index.mjs y server/schema.mjs. Node 24, SQLite, Zod, scrypt y cookies HttpOnly. El servidor conserva cuentas, sesiones, amistades, libreta compartida y catálogo |
| Tienda | server/commerce.mjs (precios, Webpay Plus, Google, correo), src/Checkout.tsx, Panel.tsx y Legal.tsx. El servidor calcula el total y entrega; el contenido pagado no sale del servidor sin acceso. Las claves van solo en variables de entorno (DESPLIEGUE.md). Prueba con proveedores falsos en tests/tienda.mjs |
| Autoría | src/Admin.tsx, data/caseSchema.ts y Shop.tsx. ID estable, borrador, validación, revisión, publicación y retirada. `sections` define las secciones de cada caso; sin ella se usan las cinco clásicas. Actualiza tipos, esquema y editor juntos |
| Expediente continuo | Un caso con `dossier` no usa secciones: src/Dossier.tsx muestra los papeles del sobre, la mesa de trabajo, la orientación y los finales; Cinema.tsx anima el cómic de apertura (`shot`, `layers`, `mood` y `voice` por viñeta; la viñeta dura lo que dura su audio), Pieces.tsx dibuja cada bloque y Station.tsx los sistemas y el computador remoto. Tema propio con degradados (styles/dossier.css, obsidiana y azul glacial, solo dentro de `.expediente`). El botón Abrir, Continuar o Revisar caso sale siempre de `stage` en src/nav.ts. Volver atrás nunca saca del caso sin preguntar (`useBack`; en Android, MainActivity). server/dossier.mjs decide qué ve cada jugador: respuestas, pistas, sistemas y finales salen del servidor recién cuando se abren. Muestra en tests/muestra.mjs, prueba en tests/expediente.mjs |
| Archivos de los casos | Todo objeto `{slot, kind, label}` es un lugar para subir audio, imagen o video desde el panel. `/medios/<caso>/<lugar>` los guarda en DATA_DIR/media y los entrega solo a quien ya puede verlos. Mientras falten, la app dice «Pronto subiremos…». Todo caso tiene además el lugar `portada` (`places` en server/dossier.mjs), que es la foto del catálogo. src/print.ts pide la impresión al sistema en Android e iOS |
| Investigación | src/Investigation.tsx, AudioLab.tsx, Terminal.tsx, Launch.tsx y Social.tsx. La red de amigos usa códigos y aceptación. La libreta por pareja requiere amistad y caso Cooperativo |
| Distribución | scripts/portable.mjs, native/ (Electron para Windows, Capacitor para Android e iOS) y Dockerfile con render.yaml (DESPLIEGUE.md). scripts/studio.sh no se recuperó |

## Verificación y próximos pasos

1. El panel es una página aparte (panel.html, src/private.tsx) que el servidor entrega solo al propietario en /panel. El dueño pidió que sea secreto: la app del cliente no debe contener su código, enlaces ni menciones; tests/portable.mjs y tests/owner.mjs lo comprueban. Comprueba registro duplicado, claves distintas, credenciales incorrectas, persistencia, revocación y perfil.
2. Prueba borrador privado, publicación, consentimiento de amistad, libreta, reproducción inversa, PIN, desenlaces y retirada. El PIN es una mecánica de juego. El servidor comprueba el veredicto.
3. Ejecuta `npm run verify` y `npx tsc --noEmit` antes de marcar un hito terminado. Revisa 390×844 y 1440×900. Documenta lo verificado y cualquier limitación en PROGRESS.md. Mantén los commits acotados, sin incluir credenciales, datos privados ni compilaciones.
4. Queda pendiente reproducir en Windows real el informe de que el instalador no abre y validar los instaladores en hardware. Los paquetes anteriores son previos al último arreglo del HTML. Reconstrúyelos desde las fuentes cuando el dueño lo solicite.
5. Antes de un lanzamiento amplio hay que decidir la verificación de correo, segundo factor del propietario, copias de seguridad, privacidad, alojamiento y firma de las aplicaciones. Los textos de src/Legal.tsx son un borrador que debe revisar un abogado. Si cambian de fondo, sube TERMS en server/commerce.mjs.

Evita leer o compartir datos de private/, claves de firma, cookies, variables privadas o exportaciones reales de autor. Prueba con identidades y bases temporales. Las exportaciones JSON contienen las soluciones. El repositorio es público: la historia, las claves y las imágenes de un caso real nunca se suben; viven en release/ (ignorada por Git) y en la base del servidor.
