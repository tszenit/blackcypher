# Black Cypher 1.1 · Desplegar una beta privada

Puedes dejar blackcypher.cl para presentar el juego y enlazar descargas. Una opción para el juego compartido es app.blackcypher.cl. El subdominio, el alojamiento y el certificado se configuran fuera de este paquete. Nada se publica al descargarlo.

## Requisitos

Usa un servidor con Docker, almacenamiento persistente y un proxy HTTPS. El ZIP de despliegue ya trae el frontend y el servidor compilados. Si partes del código fuente, genera ambos con Node 24 antes de construir la imagen.

```sh
npm ci
npm run build
npm run bundle
```

## Instalación

1. Configura el DNS de tu subdominio. En estos ejemplos sustituye app.blackcypher.cl por el dominio que controles. Usa un origen HTTPS sin barra final.
2. Desde la raíz del paquete de despliegue o del proyecto compilado, ejecuta lo siguiente.

```sh
docker build -t black-cypher:1.1 .
docker volume create blackcypher-data
docker run -d --name blackcypher --restart unless-stopped \
  -p 127.0.0.1:3180:3180 \
  -v blackcypher-data:/data \
  -e APP_ORIGIN=https://app.blackcypher.cl \
  -e TRUST_PROXY=1 black-cypher:1.1
```

3. Configura el proxy HTTPS en la misma máquina. Ejemplo de bloque para Caddy con DNS listo y puertos 80 y 443 habilitados.

```caddyfile
app.blackcypher.cl {
  reverse_proxy 127.0.0.1:3180 {
    header_up X-Real-IP {remote_host}
  }
}
```

Conserva el encabezado Host original. Usa TRUST_PROXY=1 únicamente si el proxy sustituye X-Real-IP con la dirección real del visitante y el backend solo acepta tráfico del proxy. No expongas el puerto 3180 en internet. Usa una sola instancia con volumen persistente. Para una beta cerrada, restringe el acceso al sitio en tu proxy o plataforma a las personas invitadas. El registro propio admite cualquier correo válido y no verifica su titularidad.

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

Con Docker usa `--env-file` y un archivo con permisos restringidos. No uses integration en un servidor abierto al público: cualquiera podría comprar con tarjetas de prueba.

La tienda no vende hasta completar los datos legales en Administración → Ajustes. Las devoluciones se hacen en el portal de Transbank y después se registran en Ventas.

Los términos y la privacidad quedan en /terminos y /privacidad. Las tiendas de aplicaciones piden esas direcciones.
