# Black Cypher 1.1 · Beta privada

## Para empezar en Windows

Descarga **Black-Cypher-Estudio-Windows.zip** y extrae todo el contenido en una carpeta privada. El kit incluye Node para Windows x64. No requiere GitHub ni instalación de dependencias.

1. Ejecuta **1-Abrir.cmd**. Mantén la consola abierta. Entra al sitio que se abre en tu navegador o visita [Black Cypher local](http://127.0.0.1:3180).
2. Crea tu cuenta aquí. Escribe un alias, un correo y una contraseña exclusiva de al menos 10 caracteres. En **Mi Cuenta** verás tu identificador. También puedes copiarlo desde **Amigos**.
3. Ejecuta **2-Administrador.cmd**. Pega el código que empieza por BC- y pulsa Enter. **Comprueba tu nombre y correo** antes de escribir CONFIRMAR. Cierra la consola si algo no coincide.
4. Actualiza el navegador e inicia sesión nuevamente. Después abre http://127.0.0.1:3180/panel. La app no muestra ningún acceso y, para otras cuentas, esa dirección no existe. Sólo hay una cuenta administradora por base. El registro inicial nunca otorga ese permiso.
5. Al terminar cierra la consola de la primera aplicación. Para continuar en otra ocasión abre **1-Abrir.cmd** en la misma carpeta. El servidor solo escucha en este equipo.

El directorio **private** contiene la base SQLite, credenciales derivadas y datos privados. Con el servidor detenido, guarda una copia íntegra cifrada en otra ubicación segura. No lo subas a GitHub ni compartas la carpeta del servidor. Cualquiera con control del sistema de archivos del servidor podría modificar los datos. Guarda tu clave en un gestor de contraseñas. La beta no incluye recuperación automática por correo.

## Tu primer expediente

El catálogo parte vacío. Verás «Próximamente» hasta que publiques.

1. En **Administración → Crear caso** elige un identificador estable de hasta 24 letras sin tilde, dígitos o guiones, con una letra o dígito al inicio. Elige Investigación, Desaparición, Robo o Cooperativo. La última opción habilita la libreta para dos amigos.
2. Redacta el informe y una pista que permita distinguir la declaración falsa. Usa una línea por sospechoso con la estructura `Nombre | Ocupación | Declaración`. Incluye al menos dos. Copia el nombre exacto de la persona responsable.
3. Escribe la palabra de acceso, el PIN de tres cifras, dos folios distintos de cuatro cifras y ambos desenlaces. El editor arma una base jugable con tres espacios, documentos, grabación sintética con transcripción, dos cámaras simuladas y escritorio. Estas categorías comparten el motor de investigación.
4. Guarda el borrador. Solo tú lo ves. Con **Exportar** puedes guardar una copia JSON privada. **Editar JSON** permite modificar esa base o personalizar el plano, los documentos, las salas, las pistas y los audios. **Importar JSON** admite archivos de hasta 40 MB si traen imágenes en `media` (el texto, hasta 3,9 MB), con identificador nuevo y valida el contenido al guardar. Consulta server/schema.mjs para los campos. Un audio propio puede usar tracks[].src con audio WAV, MPEG u OGG incrustado en una URL de datos base64.
   En un expediente continuo, abre **Audios, imágenes y videos** en la ficha del caso y sube cada archivo en su lugar (hasta 200 MB). La grabación que el jugador debe invertir se sube normal: la app la da vuelta sola. Una cámara acepta video o una imagen fija. **Exportar** guarda la historia, no estos archivos.
5. Pulsa **Publicar** y confirma. Quienes inicien sesión o usen **Catálogo → Actualizar** verán el expediente. El precio se define en **Administración → Precios**; 0 es gratis. Para corregirlo usa **Retirar publicación**, edita y publica de nuevo. Las sesiones que ya lo tenían abierto pueden conservar una copia hasta actualizar. Utiliza un ID nuevo si cambias una historia sustancialmente para separar las partidas.

Prueba primero la historia en el servidor local. Para trasladarla a un servidor público independiente, exporta el JSON e impórtalo allí con la cuenta administradora de ese servidor. El archivo incluye las respuestas.

## Cómo probar entre dos personas

- Abre la misma dirección en una ventana privada y registra otra cuenta. En **Amigos**, pega el código de la primera y envía la solicitud. En la primera cuenta abre Amigos, espera hasta diez segundos y acepta. El código de amistad no permite iniciar sesión. La otra persona ve tu alias y tu código.
- En ambas sesiones abre **Catálogo → Actualizar → Ver expediente → Entrar al Caso**. En un caso cooperativo, abre **Libreta compartida**, elige a la otra persona y comparte una pista. Cada pareja ve las últimas 60 entradas. La libreta consulta las pistas nuevas cada cinco segundos. Al eliminar la amistad se eliminan las notas compartidas de esa pareja.
- Para revisar una historia del editor básico, explora el plano, introduce la palabra de la Oficina en la búsqueda, escucha la grabación completa en reversa y utiliza el PIN de la transcripción en la Terminal. Contrasta el informe original con los testimonios antes de enviar el veredicto.
- Amigos, cuentas, casos y libreta compartida se guardan en el servidor. Las notas personales, avances, alertas y pausas del PIN permanecen en el navegador por cuenta y caso. Borrar el almacenamiento local elimina esa información. En los expedientes continuos el avance también se guarda en la cuenta y se recupera en otro equipo. El servidor valida el veredicto. Las pistas y el PIN del juego están en el cliente, de modo que no es un sistema competitivo resistente a trampas.

## Modalidades

| Versión | Alcance |
|---|---|
| Estudio en Windows | Servidor privado local, editor y juego compartido entre sesiones del equipo |
| Sitio conectado con HTTPS | Misma aplicación y catálogo para los dispositivos que acceden a ese servidor. Manifiesto web para instalarla desde navegadores compatibles |
| HTML, APK e instalador de Windows independientes | Modo local sin servidor. Registro, ingreso y amistad entre cuentas del mismo almacenamiento. Sin editor ni catálogo remoto |

Las cuentas independientes no se trasladan al servidor. Usa datos de prueba en modo local. Abre el HTML descargado en un navegador actualizado con almacenamiento permitido, preferentemente siempre desde la misma ruta. El registro local funciona con clic o Enter en vistas previas que ejecutan JavaScript. Si ves «Modo temporal», los datos locales se pierden al recargar. Abre el archivo descargado en Chrome o Edge para usar el almacenamiento del navegador. Un visor que bloquea los scripts no puede ejecutar la aplicación. Las cuentas manuales antiguas compatibles se migran si el navegador mantiene el almacenamiento. Se han retirado los casos de muestra, el acceso social ficticio, los canjes y los cobros simulados.

## Desarrollo desde el código

Usa Node 24 y npm. Para el servidor completo ejecuta en la raíz del proyecto lo siguiente.

```sh
npm ci
npm run portable
npm run bundle
npm start
```

Con el servidor abierto, usa otra consola en la misma carpeta y ejecuta `npm run owner` después de registrarte. La asignación revoca sesiones. Usa la dirección exacta http://127.0.0.1:3180. Para trabajar solo sobre la interfaz local sirve `npm run dev`. El servidor inyecta la configuración de red cuando sirve el índice. Alojando únicamente dist en un sitio estático no se habilitan las cuentas remotas.

```sh
npx tsc --noEmit
npm test
npm run test:portable
node tests/owner.mjs
```

Ejecuta `npm run verify` para compilar el HTML y el servidor y pasar las tres suites. Las pruebas usan Chromium a 390×844 y 1440×900 y dejan capturas en test-results/. Puedes instalar el navegador con `npx playwright install chromium`. Si falta, se busca una instalación local compatible, incluido Edge en Windows. CHROME_PATH permite indicar un ejecutable concreto. Los casos y cuentas de prueba se generan en bases temporales. Para empaquetar Estudio, después de generar el bundle ejecuta `bash scripts/studio.sh` con NODE_WIN_EXE y NODE_WIN_LICENSE apuntando al binario oficial x64 y la licencia completa de Node 24.24.0. El script verifica su SHA-256.

## Despliegue de la beta

Consulta [DESPLIEGUE.md](DESPLIEGUE.md). Para los instaladores locales consulta [native/README.md](native/README.md).
