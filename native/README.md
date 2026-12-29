# Aplicaciones de Windows, Android e iOS

Las tres muestran el mismo HTML portátil en modo local. Funcionan sin red, guardan las cuentas en el dispositivo y no reciben el catálogo del servidor. Identificador común: `cl.blackcypher.app`.

Primero, en la raíz: `npm ci && npm run portable`. Después, en esta carpeta: `npm ci`.

| Sistema | Comando | Requisitos | Resultado |
|---|---|---|---|
| Windows | `npm run windows` | Node 24. Compila también desde Linux | `release/windows/`: `.exe` portátil y `.zip` |
| Android | `npm run android` | Java 21, Android SDK 36 y `ANDROID_HOME` | `android/app/build/outputs/apk/debug/app-debug.apk` |
| iOS | `npm run ios` y luego `npx cap open ios` | Mac con Xcode 26 y cuenta de desarrollador de Apple | Se firma y se archiva desde Xcode |

## Antes de distribuir

- El APK de esta carpeta usa la firma de depuración: sirve para probar, no para publicar. Para actualizar una instalación anterior se necesitan su mismo identificador y su clave original. Si no coinciden, Android la trata como otra aplicación o rechaza la actualización.
- El `.exe` no está firmado. Windows SmartScreen puede mostrar un aviso la primera vez.
- «Imprimir o guardar en PDF» usa `window.print()` en Windows. Android y iOS abren la impresión del sistema con un puente propio (`MainActivity.java` y `SceneDelegate.swift`, llamados desde `src/print.ts`). Los paquetes anteriores al hito 20 no lo traen: hay que compilarlos de nuevo.
- Las claves de firma quedan fuera del repositorio.

## Edición de prueba con un caso adentro

Mientras no haya servidor público, `node tests/recorrido.mjs` genera `test-results/Black-Cypher-app.html` si existe `release/expediente-01.json`. Se empaqueta así:

```sh
BC_HTML=../test-results/Black-Cypher-app.html npm run android
```

Sirve igual para `windows`. Guarda el avance en el equipo y no usa red. El paquete contiene las respuestas del caso: entrégalo solo a gente de confianza y no lo subas al repositorio.

## App Creador

Es el panel del dueño instalado aparte, con el caso adentro y los archivos guardados en ese equipo. Nunca se entrega a clientes. En Android:

```sh
BC_HTML=../test-results/Black-Cypher-creador.html npm run prepare:web && npx cap sync android
cd android && ./gradlew -Pcreador assembleDebug
```

En Windows usa `npx electron-builder --win portable` con `-c.appId=cl.blackcypher.creador -c.productName="BC Creador" -c.extraMetadata.name=bc-creador -c.extraMetadata.productName="BC Creador" "-c.win.artifactName=BC-Creador.exe"`. «Exportar completo» deja en Descargas un JSON con todos los archivos, listo para importarlo en el panel del servidor.

## Edición conectada

Con el servidor público en línea, compila las apps apuntando a él. Los precios, casos y promociones cambian desde el panel sin publicar otra versión.

```sh
BC_URL=https://app.blackcypher.cl npm run android
```

Sirve igual para `windows` e `ios`. Google bloquea su ingreso dentro de una app, por eso allí se oculta ese botón. Prueba el retorno de Webpay en un equipo real antes de distribuir.
