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
- «Imprimir / Guardar PDF» usa `window.print()`, que no está disponible en la vista web de Android y necesita una integración nativa. No afecta al modo local, que no contiene expedientes.
- Las claves de firma quedan fuera del repositorio.

## Edición conectada

Con el servidor público en línea, compila las apps apuntando a él. Los precios, casos y promociones cambian desde el panel sin publicar otra versión.

```sh
BC_URL=https://app.blackcypher.cl npm run android
```

Sirve igual para `windows` e `ios`. Google bloquea su ingreso dentro de una app, por eso allí se oculta ese botón. Prueba el retorno de Webpay en un equipo real antes de distribuir.
