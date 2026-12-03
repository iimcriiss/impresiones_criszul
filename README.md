# Página para recibir archivos de impresión

Los clientes entran con el código del mostrador, suben archivos en `/` y reciben un número de pedido de 4 cifras (ej. `4821`). Tú los descargas en `/admin.html`, y puedes dejarles archivos que recogen en `/recoger.html` con ese número (y su nombre, si lo pusieron).

## Estructura
- `index.html`, `recoger.html`, `admin.html` — las 3 páginas
- `assets/css/estilos.css` — todos los estilos (fondo, colores, modo oscuro)
- `assets/js/` — `comun.js` (utilidades), `pre.js` (se carga en el `<head>`; evita que parpadee la pantalla del código), `gate.js` (pantalla del código de la tienda y escáner de QR), `mini.js` (miniaturas de archivos, compartido), `jsqr.js` (lector de QR para iPhone/Safari; se carga solo cuando hace falta), `trans.js` (transición entre `index` y `recoger`), `enviar.js`, `recoger.js`, `panel.js`, `ui.js`
- `assets/img/` — `fondo.jpg` (cámbiala por otra con el mismo nombre) e iconos
- `assets/fonts/` — Saeada (`.woff`), Inter y Bricolage (`.woff2`)
- `functions/_middleware.js` — cabeceras de seguridad para toda la API
- `functions/_lib/util.js` — código compartido (firmas, códigos, validación de archivos)
- `functions/api/` — `subir.js`, `recoger.js`, `admin.js`

## Cómo funciona la página de envío
- Si un archivo no se acepta (tipo no válido, vacío, muy pesado o ya hay 10), sale un aviso flotante arriba con el nombre y el motivo. Se cierra con la × o solo a los 8 segundos.
- Al subir, cada archivo muestra una barra verde que se va llenando; la lista no parpadea.
- El nombre es opcional. Al tocar **Enviar**, si la verificación «no soy un robot» aún no termina, espera hasta 12 s en vez de fallar.
- Al terminar aparece el número del pedido (el código largo ya no se muestra) y el botón **Subir más archivos**, que vuelve al formulario limpio (conserva el nombre). También está el acceso a **Descargar mis archivos**.
- El código de la tienda se recuerda 5 h 30 min en el navegador (`localStorage`, clave `acc`), así que al volver desde *Recoger* no aparece la pantalla de nuevo. El servidor sigue validando la cookie de 6 h; si ya no sirve, la pantalla vuelve a pedir el código.
- El panel (`admin.html`) tiene **lista de pedidos + detalle**: en computador se ven los dos a la vez; en celular se ve primero la lista y, al tocar un pedido, su detalle (con «← Pedidos» o el botón atrás para volver). El detalle muestra los archivos con su miniatura, el botón de descarga de cada uno, y abajo **Descargar todo**, **Subir respuesta** y borrar. Tiene buscador y se actualiza solo cada 60 s.

## Pantalla de entrada (código del mostrador)
- Título: «Escanea el código del mostrador». En **celular y tableta** se muestra el botón **Abrir cámara y escanear** (con el enlace «Prefiero escribir el código»); en **computador y portátil** sale directo el campo de 6 números (con el enlace «Tengo un QR para escanear»).
- El QR se lee dentro de la página: con el lector del navegador si existe (Chrome/Brave en Android) y, si no, con `assets/js/jsqr.js` (necesario en iPhone). Para esto `_headers` tiene `Permissions-Policy: camera=(self)`; con `camera=()` la cámara queda bloqueada.
- La verificación «no soy un robot» espera 12 s, se reinicia y espera otros 12 s. Si falla, avisa de apagar los escudos de Brave para la página.

## Descargar lo que dejas al cliente
- El cliente entra en `/recoger.html` con el **número del pedido** (4 cifras). Si el pedido tiene nombre, también debe escribirlo (basta con las primeras palabras, sin tildes ni mayúsculas).
- El código largo de 8 caracteres ya no lo ve ningún cliente: sigue existiendo por dentro y se usa en el panel (`admin.html`) para subir lo que le dejas a cada pedido.

## Aspecto (fondo y contraste)
- Al inicio de `assets/css/estilos.css`: `--difuminado` (0px nítido, 20px muy borroso) y `--velo` (más alto = fondo más liso).
- Las tres páginas tienen su propio ajuste al final del archivo (bloques `body[data-pag=...]`): ahí se cambian el velo, el borde y la sombra de las tarjetas, en modo claro y oscuro.
- Al terminar el envío (`terminar()` y `mostrar()` en `enviar.js`, estilos al final de `estilos.css`): las tarjetas de los archivos vuelan al ícono de subir, el botón Enviar se encoge a un círculo verde con check y chispas, y la pantalla de pedido recibido entra con los elementos escalonados y el número girando como un odómetro (unos 3 s en total). Con «reducir movimiento» se muestra directo, sin animación.
- Botones de descargar y de volver a enviar: estilo C1 (relleno rosado suave e ícono cuadrado).
- La transición entre `index` y `recoger` es una cortina doble (roja y vino, 340 ms por tramo); se apaga con «reducir movimiento» del sistema.
- Al cambiar un `.css` o `.js`, sube el número `?v=` en los `.html` para que los navegadores no usen la copia vieja. Versiones actuales: estilos 21, gate 16, enviar 17, recoger 15, panel 14, mini 2, trans 2.

## Puesta en marcha (Cloudflare)
1. **R2 → Create bucket**, por ejemplo `archivos-impresion`.
2. **Workers y Pages → Create → Pages**: sube/conecta esta carpeta.
3. **Settings → Bindings → R2 bucket**: variable `FILES`, bucket `archivos-impresion`.
4. **Settings → Variables and Secrets** (tipo *Secret*), dos claves **distintas y aleatorias**:
   - `ADMIN_KEY`: la clave de `/admin.html` (mínimo 16 caracteres).
   - `TICKET_SECRET`: firma los permisos de subida (30+ caracteres aleatorios). **Nueva: es obligatoria.**
   Para generarlas: `openssl rand -base64 32`
   - `CODIGO_TIENDA`: código numérico de 6 dígitos que se pide en la pantalla de entrada (solo quien esté en el local lo sabe; **solo dígitos**, la pantalla no deja escribir letras). Si tiene otro largo, cambia `LARGO` en `assets/js/gate.js`. Para cambiarlo: edita el secreto y vuelve a desplegar. QR del mostrador: `https://TU-PAGINA.pages.dev/?c=123456` (al abrirlo entra solo y borra el código de la dirección).
5. Vuelve a desplegar.
6. En `assets/js/enviar.js` pon el nombre del negocio en `CFG`.

> Al actualizar desde la versión anterior los códigos cambian (ahora son de 8 caracteres por dentro y de 4 cifras para el cliente): despliega cuando no haya pedidos pendientes.

## Muy recomendado
- **Borrado automático** (ya activo en este bucket): bucket → Settings → Object lifecycle rules → eliminar objetos a los 2 días.
- **Límite de peticiones** (Security → WAF → Rate limiting) para `/api/admin` (ej. 10 por minuto por IP) y `/api/recoger` (ej. 30 por minuto).
- **Turnstile**: widget gratis; clave pública en `CFG.turnstile` (enviar.js; ya puesta) y secreta como secreto `TURNSTILE_SECRET`. Evita que bots llenen el almacenamiento.
- Los archivos de clientes pueden traer macros: abre Word/Excel en *Vista protegida* y desconfía de lo que no esperabas.

## Límites
50 MB por archivo, 10 archivos por envío; PDF, imágenes, Word, Excel, PowerPoint y TXT. El contenido se verifica en el servidor (no solo la extensión).
