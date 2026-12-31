# Black Cypher · Publicar el servidor

El servidor guarda cuentas, casos, compras y archivos. Sin él no hay ventas ni cambios desde el panel. Hay dos caminos: Render, que lo hace casi todo, o una máquina propia con Docker.

## Con Render (recomendado)

`render.yaml` ya describe el servicio: imagen, disco de 5 GB, revisión de salud y variables. El plan más chico con disco es Starter. Revisa el precio vigente en https://render.com/pricing antes de aceptar.

1. Abre [Crear el servidor en Render](https://render.com/deploy?repo=https://github.com/tszenit/blackcypher). Entra con tu GitHub, autoriza el repositorio y agrega una tarjeta.
2. En `FREE_EMAILS` escribe tu propio correo si quieres jugar todo sin pagar. Las claves de pagos, Google y correo se agregan después, en Environment. Pulsa Deploy Blueprint. Tarda unos minutos.
3. Cuando diga Live, abre la dirección `https://….onrender.com`, crea tu cuenta con ese mismo correo y copia tu código de investigador.
4. En la pestaña Shell del servicio ejecuta `node server.mjs owner`, pega el código, revisa tu nombre y correo y escribe CONFIRMAR. Vuelve a entrar y abre `/panel`.
5. En Casos pulsa Importar JSON, elige el archivo privado del caso y pulsa Guardar borrador. Sube los audios y videos, y completa los datos legales en Ajustes. El caso se ve en la app solo cuando pulsas Publicar y Confirmar.
6. Dominio: en Settings, Custom Domains agrega `app.blackcypher.cl`, copia el registro que indique en donde compraste el dominio y, cuando esté verificado, define `APP_ORIGIN=https://app.blackcypher.cl`. Desde ese momento solo responde esa dirección.

Un cambio en GitHub no se publica solo: se pulsa Manual Deploy. El disco conserva los datos entre versiones. Comprueba en la cuenta que las copias diarias del disco estén activas y prueba una restauración.

Tras el primer despliegue confirma dos cosas que no se pudieron probar antes: que los intentos fallidos de ingreso de una persona no bloqueen a otra (depende del encabezado `cf-connecting-ip` que pone Render) y que se pueda subir un video de más de 100 MB.

## Con Docker en una máquina propia

La imagen se compila desde las fuentes. Usa almacenamiento persistente y un proxy HTTPS.

1. Configura el DNS de tu subdominio. En estos ejemplos sustituye app.blackcypher.cl por el dominio que controles. Usa un origen HTTPS sin barra final.
2. Desde la raíz del proyecto, ejecuta lo siguiente.

```sh
docker build -t black-cypher .
docker volume create blackcypher-data
docker run -d --name blackcypher --restart unless-stopped \
  -p 127.0.0.1:3180:3180 \
  -v blackcypher-data:/data \
  -e APP_ORIGIN=https://app.blackcypher.cl \
  -e TRUST_PROXY=1 black-cypher
```

3. Configura el proxy HTTPS en la misma máquina. Ejemplo de bloque para Caddy con DNS listo y puertos 80 y 443 habilitados.

```caddyfile
app.blackcypher.cl {
  reverse_proxy 127.0.0.1:3180 {
    header_up X-Real-IP {remote_host}
  }
}
```

Conserva el encabezado Host original. El servidor responde `/salud` para la supervisión. Si tu proxy informa la dirección en otro encabezado, escribe su nombre en TRUST_PROXY. Usa TRUST_PROXY=1 únicamente si el proxy sustituye X-Real-IP con la dirección real del visitante y el backend solo acepta tráfico del proxy. No expongas el puerto 3180 en internet. Usa una sola instancia con volumen persistente. Para una beta cerrada, restringe el acceso al sitio en tu proxy o plataforma a las personas invitadas. El registro propio admite cualquier correo válido y no verifica su titularidad.

4. Crea tu cuenta en el sitio HTTPS, copia tu código de investigador y ejecuta en el servidor lo siguiente.

```sh
docker exec -it blackcypher node server.mjs owner
```

5. Verifica el nombre y el correo antes de escribir CONFIRMAR. Vuelve a entrar en la web. El panel se asigna una vez a un único usuario de la base. No hay un acceso administrativo público por correo, una cuenta predefinida ni una clave maestra. Las cuentas del kit privado no se copian al publicar. Puedes exportar e importar historias en JSON.
6. Desde otro navegador, prueba que una cuenta normal solo ve los casos publicados. En Android y escritorio puedes usar el menú de instalación de un navegador compatible. Esta edición conectada necesita red. La APK y el instalador independientes de la versión local no reciben actualizaciones del catálogo.

## Operación y límites

- Los audios, imágenes y videos de los casos se guardan en `DATA_DIR/media`, junto a la base. Necesitan espacio en el volumen y deben ir en las mismas copias. Si usas un proxy, permite cuerpos de hasta 200 MB en `/medios/`.
- Haz copias cifradas del volumen completo con la aplicación detenida o usa la función de copias consistentes de SQLite. Prueba una restauración antes de actualizar. Conserva el volumen entre versiones y protege las copias y los JSON de autor.
- Las sesiones duran siete días. El servidor usa scrypt, cookies HttpOnly y Secure en HTTPS, verificación del origen, límites de solicitudes y control de acceso en cada operación administrativa. Limita también el acceso en el proxy. No registres contraseñas ni cookies.
- Los avisos explícitos de contraseña incorrecta o correo repetido permiten inferir si una dirección está registrada. Antes de una apertura pública revisa ese riesgo, incorpora verificación y recuperación de correo, segundo factor administrativo, privacidad y condiciones de uso, monitorización y pruebas de restauración.
- Los avances de los casos con secciones se guardan por dispositivo; los de los expedientes continuos, además, en la cuenta. Las cuentas, las amistades, los casos y la libreta compartida residen en el servidor. Para un catálogo amplio, separa los audios pesados en almacenamiento de medios y pagina el catálogo antes de crecer.

## Pagos, Google y correo

Cada función aparece al definir sus variables en el servidor. No las guardes en el repositorio, en el panel ni en un chat.

| Función | Variables | De dónde salen |
|---|---|---|
| Webpay de prueba | WEBPAY_ENV=integration | Nada. Usa las credenciales públicas de Transbank y no cobra. En local viene activo |
| Webpay real | WEBPAY_ENV=production, WEBPAY_CODE, WEBPAY_KEY | Código de comercio y llave que entrega Transbank tras validar la integración |
| Google | GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET | Google Cloud, cliente OAuth web con retorno https://TU-DOMINIO/google/retorno |
| Correo | MAIL_KEY, MAIL_FROM | Resend, con tu dominio verificado. Ejemplo: Black Cypher <casos@blackcypher.cl> |

| Cuentas que juegan gratis | FREE_EMAILS | Correos separados por coma. Ven y abren todos los casos, también los borradores. Crea esas cuentas antes de abrir el sitio al público: el correo no se verifica al registrarse |

Con Docker usa `--env-file` y un archivo con permisos restringidos. No uses integration en un servidor abierto al público: cualquiera podría comprar con tarjetas de prueba.

La tienda no vende hasta completar los datos legales en Administración → Ajustes. Las devoluciones se hacen en el portal de Transbank y después se registran en Ventas.

### Webpay paso a paso

1. Contrata Webpay Plus en https://www.transbank.cl. Entregan un código de comercio de 12 dígitos.
2. Con el servidor en línea y sin casos reales a la venta, define `WEBPAY_ENV=integration` y haz dos compras con las tarjetas de prueba de Transbank: una aprobada (VISA 4051 8856 0044 6623, CVV 123, cualquier fecha futura) y una rechazada (Mastercard 5186 0595 5959 0568, CVV 123). El banco de prueba usa RUT 11.111.111-1 y clave 123. Guarda capturas del comprobante y del rechazo, con su número de orden.
3. Envía el formulario de validación de Transbank con esas capturas y el logo de 130×59 px: https://form.typeform.com/to/ibXdg6Av
4. Transbank manda la llave secreta por correo. Escríbela solo en Render: `WEBPAY_ENV=production`, `WEBPAY_CODE` y `WEBPAY_KEY`.
5. Haz una compra real de $50, revisa el comprobante y devuélvela en el portal de Transbank.

El comprobante muestra comercio, orden, producto, monto, fecha, autorización, tipo de pago, cuotas y los últimos cuatro dígitos. Queda también en Mi Cuenta.

### Google paso a paso

1. En https://console.cloud.google.com crea un proyecto y completa la pantalla de consentimiento como «Externa», con el nombre Black Cypher, tu correo y los enlaces a /privacidad y /terminos.
2. En Credenciales crea un «ID de cliente de OAuth» de tipo «Aplicación web» con el retorno `https://TU-DOMINIO/google/retorno`. Si cambias de dominio, agrega el nuevo.
3. Copia el ID y el secreto solo en Render: `GOOGLE_CLIENT_ID` y `GOOGLE_CLIENT_SECRET`. Publica la pantalla de consentimiento para que entre cualquiera.

El mismo cliente sirve para la web, Android y Windows: la app abre el navegador y vuelve sola. En iPhone el botón no aparece, porque Apple exige ofrecer también «Iniciar sesión con Apple».

Dentro de las apps de iPhone y Android, Apple y Google exigen su propio sistema de pago para vender contenido digital. Webpay sirve para la web y para los sobres físicos.

Los términos y la privacidad quedan en /terminos y /privacidad. Las tiendas de aplicaciones piden esas direcciones.
