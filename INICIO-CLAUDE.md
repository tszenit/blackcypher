# Continuar en Claude Code

## Primera vez en Windows

1. Extrae el ZIP completo en una carpeta tuya. Entra en la carpeta **blackcypher** que contiene CLAUDE.md y package.json. Para la terminal, escribe `cmd` en la barra de direcciones del Explorador y pulsa Enter.
2. Instala [Git para Windows](https://git-scm.com/download/win), [Node.js 24](https://nodejs.org/en/download) con npm y [Claude Code](https://code.claude.com/docs/es/setup) si aún faltan. Usa el instalador oficial de Claude Code para tu sistema. Vuelve a abrir la terminal después de instalar herramientas.
3. Comprueba cada comando en esa carpeta.

```bat
git --version
node --version
npm --version
claude --version
claude
```

Al iniciar Claude Code por primera vez, completa la autenticación que te muestre. Revisa la carpeta antes de confiar en ella. No pegues claves, contraseñas ni el contenido de private/ en el chat. La aplicación Black Cypher funciona sin una clave de la API de Anthropic.

## Primer mensaje sugerido

> Continúa Black Cypher en español de Chile desde esta carpeta. Lee CLAUDE.md, README.md y los últimos hitos de PROGRESS.md. Antes de modificar funciones, verifica la instalación, ejecuta npm ci si faltan las dependencias y npm run verify. Si faltan herramientas, identifica cuáles. Arranca después la versión conectada con npm start, comprueba que responde en http://127.0.0.1:3180 y dime cómo probarla. Mantén el catálogo sin ejemplos. Deja que yo asigne mi cuenta de propietario. No publiques ni subas nada a GitHub. Antes de terminar resume las pruebas, los cambios y lo que falta.

En otra sesión puedes ejecutar `/verificar-black-cypher` desde Claude Code para repetir las comprobaciones. La receta se encuentra en .claude/commands/verificar-black-cypher.md. Si tu edición no muestra comandos de proyecto, usa el mensaje anterior.

## Probar sin el asistente

En una terminal normal dentro del proyecto ejecuta lo siguiente, una línea a la vez. Si falta Chromium, ejecuta `npx playwright install chromium` y repite la verificación. En Windows el proyecto también busca Chrome y Edge en sus ubicaciones habituales.

```bat
npm ci
npm run verify
npm start
```

Espera el mensaje de inicio y abre http://127.0.0.1:3180 en el navegador. Mantén la terminal abierta. Para detener el servidor usa Ctrl+C. Los puertos 39153 y 39154 son temporales para las pruebas. Usa **npm start** para trabajar con cuentas conectadas, amigos y publicación. El servidor sirve la última compilación, por lo que hay que reiniciarlo después de ejecutar npm run build.

## Propietario y datos

Regístrate y copia tu código en Mi Cuenta. En otra terminal de la misma carpeta ejecuta `npm run owner`, pega el código y comprueba el nombre y el correo antes de escribir CONFIRMAR. Recarga e inicia sesión otra vez. Si el servidor ya tiene propietario, usa la cuenta existente.

La copia se entrega limpia. Si trabajabas con Estudio en Windows y quieres conservar la base, detén los dos servidores antes de copiar nada. Respalda la carpeta private de Estudio. Puedes mantenerla en una ruta privada fuera del repositorio y establecer DATA_DIR en las dos terminales antes de iniciar el servidor o la consola de propietario. Ejemplo para el símbolo del sistema de Windows, adaptando la ruta a la ubicación de tu copia de trabajo.

```bat
set "DATA_DIR=C:\DatosBlackCypher\private"
```

Evita conectar dos servidores a la misma base o reemplazar una carpeta ya usada. Las cuentas locales del HTML y el progreso del navegador no se trasladan con la base. Para mover solo expedientes, usa Exportar e Importar JSON desde Administración. Los JSON contienen respuestas y deben conservarse en privado.

## Historial de Git opcional

El ZIP entrega la versión actual sin la carpeta .git. Se puede trabajar con esa copia sin usar GitHub. Si quieres mantener todos los commits, usa el archivo Black-Cypher-Historial.bundle **antes de empezar a editar**. Desde la carpeta donde descargaste el bundle, crea una carpeta nueva e inicia Claude allí.

```bat
git clone --origin archivo --branch work Black-Cypher-Historial.bundle blackcypher-con-historial
cd blackcypher-con-historial
git remote remove archivo
git log -1 --oneline
claude
```

Ambas opciones parten del mismo código. Elige una sola carpeta de trabajo. El bundle contiene metadatos de autor y versiones anteriores, incluidos los casos históricos ya retirados. Guárdalo en privado. No se configura ningún remoto de GitHub. Conserva las referencias visuales del ZIP si quieres consultarlas.

## Qué se queda fuera

La migración lleva el código y el contexto técnico. No transfiere sesiones de chat, permisos, habilidades globales de otras herramientas, cuentas de servicios, dominios, datos reales, certificados ni credenciales. Las pruebas usan la dependencia Playwright del propio proyecto. No hace falta un servidor MCP para ejecutarlas.

Para instalar una actualización sobre el APK publicado en pruebas se requiere la clave de firma original y un versionCode mayor que 2. La clave privada y su contraseña se guardan por separado en el entorno de compilación. Conserva ese entorno hasta tener un respaldo privado. No generes una firma distinta si necesitas conservar la instalación previa. Para Windows y Android revisa native/README.md. El despliegue en un servidor se explica en DESPLIEGUE.md.
