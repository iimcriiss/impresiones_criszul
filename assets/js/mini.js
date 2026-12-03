// Miniaturas de archivos (compartido por enviar.js y recoger.js). Se dibujan en un <canvas>, sin pedir permisos extra.
const FOTO = /\.(jpe?g|png|webp|heic|heif)$/i, PDF = /\.pdf$/i, OFI = /\.(docx|xlsx|pptx)$/i, PDFJS = '/assets/js/pdfjs/'; // PDFJS: carpeta donde están pdf.mjs y pdf.worker.mjs
const tipo = n => PDF.test(n) ? 'pdf' : /\.docx?$/i.test(n) ? 'doc' : /\.xlsx?$/i.test(n) ? 'xls' : /\.pptx?$/i.test(n) ? 'ppt' : /\.txt$/i.test(n) ? 'txt' : 'img';
// Word, Excel y PowerPoint modernos son un .zip; si el programa guardó una vista previa (docProps/thumbnail) la sacamos de ahí
async function zipMini(file) {
  const fin = await file.slice(Math.max(0, file.size - 65557)).arrayBuffer(), v = new DataView(fin);
  let p = fin.byteLength - 22; while (p >= 0 && v.getUint32(p, true) !== 0x06054b50) p--;
  if (p < 0) return null;
  const n = v.getUint16(p + 10, true), tam = v.getUint32(p + 12, true), off = v.getUint32(p + 16, true);
  if (off === 0xffffffff) return null;
  const cd = new DataView(await file.slice(off, off + tam).arrayBuffer());
  let q = 0;
  for (let k = 0; k < n && q + 46 <= cd.byteLength; k++) {
    const met = cd.getUint16(q + 10, true), csz = cd.getUint32(q + 20, true), nl = cd.getUint16(q + 28, true), el = cd.getUint16(q + 30, true), cl = cd.getUint16(q + 32, true), lh = cd.getUint32(q + 42, true);
    if (/^docProps\/thumbnail\.(jpe?g|png)$/i.test(new TextDecoder().decode(new Uint8Array(cd.buffer, q + 46, nl)))) {
      const loc = new DataView(await file.slice(lh, lh + 30).arrayBuffer()), ini = lh + 30 + loc.getUint16(26, true) + loc.getUint16(28, true), datos = file.slice(ini, ini + csz);
      return met === 0 ? datos : await new Response(datos.stream().pipeThrough(new DecompressionStream('deflate-raw'))).blob();
    }
    q += 46 + nl + el + cl;
  }
  return null;
}
// Primera página del PDF con pdf.js (se carga solo cuando hace falta; si no está la carpeta o el PDF tiene clave, queda el cuadro rojo «PDF»)
async function pdfMini(file) {
  if (file.size > 30 * 1048576) return null;
  const lib = await import(PDFJS + 'pdf.mjs'); lib.GlobalWorkerOptions.workerSrc = PDFJS + 'pdf.worker.mjs';
  const doc = await lib.getDocument({ data: new Uint8Array(await file.arrayBuffer()) }).promise;
  try {
    const pag = await doc.getPage(1), v0 = pag.getViewport({ scale: 1 }), vp = pag.getViewport({ scale: 256 / v0.width });
    const c = document.createElement('canvas'), x = c.getContext('2d'); c.width = Math.round(vp.width); c.height = Math.round(vp.height);
    x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height);
    await pag.render({ canvasContext: x, viewport: vp }).promise; return c;
  } finally { doc.destroy(); }
}
function dibujar(e, src, arriba) {
  const c = document.createElement('canvas'), x = c.getContext('2d'), s = Math.min(src.width, src.height);
  c.width = c.height = 192; c.setAttribute('aria-hidden', 'true');
  if (arriba) { x.fillStyle = '#fff'; x.fillRect(0, 0, 192, 192); }
  x.drawImage(src, (src.width - s) / 2, arriba ? 0 : (src.height - s) / 2, s, s, 0, 0, 192, 192);
  e.textContent = ''; e.classList.add('foto'); e.append(c);
}
// Pone la miniatura de un File/Blob dentro de e (el cuadrito con la extensión). vale() es opcional: si devuelve false al terminar, no dibuja.
async function miniDe(file, nombre, e, vale) {
  let src, arriba = true;
  if (FOTO.test(nombre)) { src = await createImageBitmap(file, { resizeWidth: 256, resizeQuality: 'medium' }); arriba = false; }
  else if (PDF.test(nombre)) src = await pdfMini(file);
  else if (OFI.test(nombre)) { const b = await zipMini(file); if (b) src = await createImageBitmap(b); }
  if (!src) return false;
  if (vale && !vale()) { if (src.close) src.close(); return false; }
  dibujar(e, src, arriba); if (src.close) src.close(); return true;
}
