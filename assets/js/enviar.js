const CFG = { negocio: 'Impresiones Criszul', turnstile: '0x4AAAAAAFN7qJ9dj6ZUCcQd' }; // ← nombre del negocio · clave pública de Turnstile (opcional)
const MAX = 50 * 1048576, MAX_ARCH = 10, OK = /\.(pdf|jpe?g|png|webp|heic|heif|docx?|xlsx?|pptx?|txt)$/i, FOTO = /\.(jpe?g|png|webp|heic|heif)$/i, PDF = /\.pdf$/i, OFI = /\.(docx|xlsx|pptx)$/i, PDFJS = '/assets/js/pdfjs/'; // PDFJS: carpeta donde están pdf.mjs y pdf.worker.mjs
const val = s => $(s).value.trim(), msg = t => { $('#msg').textContent = t; };
let files = [], token = '', sesion = null, enviando = false;
document.title = 'Enviar archivos · ' + CFG.negocio; $('#neg').textContent = CFG.negocio;

if (CFG.turnstile) {
  const d = document.createElement('div'); d.className = 'cf-turnstile'; d.dataset.sitekey = CFG.turnstile; d.dataset.callback = 'tsOk'; $('#ts').append(d);
  d.dataset.appearance = 'interaction-only'; 
  window.tsOk = t => { token = t; }; window.tsCaduco = () => { token = ''; }; d.dataset.expiredCallback = 'tsCaduco';
  const s = document.createElement('script'); s.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js'; s.async = true; document.head.append(s);
}
const libre = () => [...Array(MAX_ARCH).keys()].find(i => !files.some(f => f.i === i));
const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;

// Botón Enviar: una capa de relleno que crece con el progreso total y una etiqueta encima
const go = $('#go'), rell = document.createElement('span'), lab = document.createElement('span');
rell.className = 'rell'; go.textContent = ''; go.append(rell, lab);
const etq = t => { lab.textContent = t; };
const rotulo = () => files.length ? 'Enviar ' + files.length + (files.length > 1 ? ' archivos' : ' archivo') : 'Enviar';
etq(rotulo());
function global() {
  const tot = files.reduce((s, f) => s + f.file.size, 0) || 1;
  const hecho = files.reduce((s, f) => s + f.file.size * (f.ok ? 1 : f.p || 0), 0);
  const p = Math.round(hecho / tot * 100);
  rell.style.width = p + '%';
  if (enviando) etq('Enviando… ' + p + '%');
}

// Resumen sobre la lista: «3 archivos · 3.8 MB» y «Quitar todos»
const res = document.createElement('div'), cnt = document.createElement('span'), todos = document.createElement('button');
res.className = 'resumen'; res.hidden = true; todos.type = 'button'; todos.textContent = 'Quitar todos';
res.append(cnt, todos); $('#ls').before(res);

// Nombre cortado por el medio: el final (últimos caracteres + extensión) siempre se ve
function partir(nombre) {
  const p = nombre.lastIndexOf('.'), base = p > 0 ? nombre.slice(0, p) : nombre, ex = p > 0 ? nombre.slice(p) : '';
  return base.length > 12 ? [base.slice(0, -6), base.slice(-6) + ex] : [base, ex];
}
// Miniaturas dibujadas en un <canvas> (no necesita permisos extra de imágenes). Se hacen de una en una para no saturar el celular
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
  c.width = c.height = 128; c.setAttribute('aria-hidden', 'true');
  if (arriba) { x.fillStyle = '#fff'; x.fillRect(0, 0, 128, 128); }
  x.drawImage(src, (src.width - s) / 2, arriba ? 0 : (src.height - s) / 2, s, s, 0, 0, 128, 128);
  e.textContent = ''; e.classList.add('foto'); e.append(c);
}
let cola = Promise.resolve();
const mini = (f, e) => { cola = cola.then(async () => {
  if (!files.includes(f)) return;
  try {
    const n = f.file.name; let src, arriba = true;
    if (FOTO.test(n)) { src = await createImageBitmap(f.file, { resizeWidth: 256, resizeQuality: 'medium' }); arriba = false; }
    else if (PDF.test(n)) src = await pdfMini(f.file);
    else if (OFI.test(n)) { const b = await zipMini(f.file); if (b) src = await createImageBitmap(b); }
    if (!src || !files.includes(f)) return;
    dibujar(e, src, arriba); if (src.close) src.close();
  } catch {} // sin vista previa posible: se queda el cuadro de color con la extensión
}); };

// Cada archivo tiene su <li> propio que se crea una sola vez y se actualiza en sitio (sin parpadeo)
function crear(f) {
  const li = document.createElement('li'), e = document.createElement('div'), n = document.createElement('div'), n1 = document.createElement('span'), n2 = document.createElement('span'), em = document.createElement('em'), b = document.createElement('button'), br = document.createElement('div'), i = document.createElement('i');
  const [a, z] = partir(f.file.name);
  e.className = 'ext t-' + tipo(f.file.name); e.textContent = ext(f.file.name); if (FOTO.test(f.file.name) || PDF.test(f.file.name) || OFI.test(f.file.name)) mini(f, e);
  n.className = 'nom'; n.title = f.file.name; n1.className = 'n1'; n1.textContent = a; n2.className = 'n2'; n2.textContent = z; n.append(n1, n2);
  b.type = 'button'; b.textContent = '×'; b.setAttribute('aria-label', 'Quitar ' + f.file.name); b.onclick = () => quitar(f);
  br.className = 'barra'; br.hidden = true; br.append(i);
  li.append(e, n, em, b, br); f.el = { li, em, br, i };
  setTimeout(() => { f.vis = true; }, 450);
}
function pinta(f) {
  if (!f.el) crear(f);
  const { li, em, br, i } = f.el;
  li.className = 'arch' + (f.err ? ' err' : f.ok ? ' done' : '') + (enviando ? ' bloq' : '') + (f.vis ? ' ya' : '');
  em.textContent = f.st;
  br.hidden = f.p == null; if (f.p != null) i.style.width = Math.round(f.p * 100) + '%';
}
// La tarjeta se desliza hacia la derecha y la lista se cierra suavemente donde estaba
function sacar(f, retraso) {
  const li = f.el && f.el.li; if (!li) return;
  if (quieto) return li.remove();
  li.style.maxHeight = li.offsetHeight + 'px'; li.style.transitionDelay = retraso + 'ms';
  li.classList.add('sale'); void li.offsetHeight; li.style.maxHeight = '0px';
  setTimeout(() => li.remove(), 340 + retraso);
}
function quitar(f) { if (enviando || !files.includes(f)) return; files.splice(files.indexOf(f), 1); sacar(f, 0); render(); }
todos.onclick = () => { if (enviando) return; const l = files; files = []; l.forEach((f, k) => sacar(f, Math.min(k, 8) * 45)); render(); };
function render() {
  if (!enviando) { etq(rotulo()); go.classList.remove('llena'); rell.style.width = '0'; }
  const peso = files.reduce((s, f) => s + f.file.size, 0);
  res.hidden = !files.length; todos.hidden = files.length < 2 || enviando;
  cnt.textContent = files.length + (files.length > 1 ? ' archivos' : ' archivo') + ' · ' + fmt(peso);
  const ul = $('#ls');
  [...ul.children].forEach(li => { if (!li.classList.contains('sale') && !files.some(f => f.el && f.el.li === li)) li.remove(); });
  files.forEach(f => { pinta(f); if (f.el.li.parentNode !== ul) ul.append(f.el.li); });
}
const TIPOS = 'PDF, fotos (JPG, PNG, WEBP, HEIC), Word, Excel, PowerPoint o TXT';
// Aviso flotante bien visible con los archivos que no se pudieron agregar y por qué
let avisoT;
function rechazos(lista, tipo) {
  document.querySelectorAll('.aviso').forEach(e => e.remove()); clearTimeout(avisoT);
  if (!lista.length) return;
  const r = document.createElement('div'); r.className = 'aviso'; r.setAttribute('role', 'alert');
  const t = document.createElement('p'); t.className = 'rt'; t.textContent = lista.length > 1 ? 'No se pudieron agregar ' + lista.length + ' archivos' : 'No se pudo agregar este archivo';
  const ul = document.createElement('ul');
  lista.forEach(([n, m]) => { const li = document.createElement('li'), b = document.createElement('b'); b.textContent = n; li.append(b, ' · ' + m); ul.append(li); });
  const x = document.createElement('button'); x.type = 'button'; x.className = 'x'; x.textContent = '×'; x.setAttribute('aria-label', 'Cerrar aviso');
  const cerrar = () => { r.classList.add('out'); setTimeout(() => r.remove(), 300); };
  x.onclick = cerrar;
  r.append(t, ul, x);
  if (tipo) { const a = document.createElement('p'); a.className = 'ayu'; a.textContent = 'Sí puedes enviar: ' + TIPOS + '.'; r.append(a); }
  document.body.append(r); avisoT = setTimeout(cerrar, 8000);
  dz.classList.remove('mal'); void dz.offsetWidth; dz.classList.add('mal');
}
function add(arr) {
  msg(''); const no = []; let tipo = false;
  for (const f of arr) {
    if (!OK.test(f.name)) { no.push([f.name, 'ese tipo de archivo no se acepta']); tipo = true; continue; }
    if (!f.size) { no.push([f.name, 'el archivo está vacío']); continue; }
    if (f.size > MAX) { no.push([f.name, 'pesa más de 50 MB (' + fmt(f.size) + ')']); continue; }
    if (files.length >= MAX_ARCH) { no.push([f.name, 'ya llegaste al máximo de 10 archivos']); continue; }
    files.push({ file: f, st: fmt(f.size), i: libre() });
  }
  rechazos(no, tipo); render();
}
$('#file').onchange = e => { add([...e.target.files]); e.target.value = ''; };
const dz = $('#drop');
dz.ondragover = e => { e.preventDefault(); dz.classList.add('on'); };
dz.ondragleave = () => dz.classList.remove('on');
dz.ondrop = e => { e.preventDefault(); dz.classList.remove('on'); add([...e.dataTransfer.files]); };

// XMLHttpRequest solo para poder mostrar la barra de progreso
const subir = f => new Promise((ok, ko) => {
  const x = new XMLHttpRequest(); x.open('PUT', '/api/subir');
  const h = { 'content-type': 'application/octet-stream', 'x-ticket': sesion.ticket, 'x-indice': f.i, 'x-nombre': encodeURIComponent(f.file.name), 'x-cliente': encodeURIComponent(val('#n')) };
  for (const k in h) x.setRequestHeader(k, h[k]);
  x.upload.onprogress = e => { if (e.lengthComputable) { f.p = e.loaded / e.total; f.st = Math.round(f.p * 100) + '%'; pinta(f); global(); } };
  x.onload = () => x.status < 300 ? ok() : ko(new Error((() => { try { return JSON.parse(x.responseText).error; } catch {} })() || 'No se pudo subir.'));
  x.onerror = () => ko(new Error('Sin conexión. Inténtalo de nuevo.'));
  x.send(f.file);
});

// ---- Animación al terminar el envío: los archivos vuelan al ícono, el botón se vuelve un check con chispas,
// y el pedido aparece con entrada escalonada y el número girando como un odómetro. Con «reducir movimiento» se salta todo.
const esp = ms => new Promise(r => setTimeout(r, ms));
function chispas(el) {
  const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, cols = ['#ff7286', '#d6283d', '#4cc38a', '#ffd1d8'];
  for (let i = 0; i < 14; i++) {
    const e = document.createElement('div'), a = i / 14 * Math.PI * 2 + Math.random() * .4, d = 55 + Math.random() * 40;
    e.setAttribute('aria-hidden', 'true');
    Object.assign(e.style, { position: 'fixed', left: cx - 3 + 'px', top: cy - 3 + 'px', width: '7px', height: '7px', borderRadius: '50%', background: cols[i % 4], pointerEvents: 'none', zIndex: 60 });
    document.body.append(e);
    e.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: 'translate(' + Math.cos(a) * d + 'px,' + Math.sin(a) * d + 'px) scale(.2)', opacity: 0 }], { duration: 650 + Math.random() * 250, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => e.remove();
  }
}
async function volar() {
  const ic = $('#drop .ic'), lis = [...$('#ls').children].filter(li => li.classList.contains('arch'));
  // la página no se mueve (el botón que se vuelve check debe seguir a la vista); si el ícono quedó fuera de pantalla, los archivos vuelan hacia el borde de arriba
  const q = ic.getBoundingClientRect(), cx = Math.min(Math.max(q.left + q.width / 2, 20), innerWidth - 20), cy = Math.max(q.top + q.height / 2, 20), ls = $('#ls').getBoundingClientRect();
  const vis = lis.filter(li => { const r = li.getBoundingClientRect(); return r.bottom > ls.top && r.top < ls.bottom; }).slice(0, 6);
  // copias fijas de las tarjetas (así no las recorta la lista con scroll) que viajan al ícono
  vis.forEach((li, i) => {
    const r = li.getBoundingClientRect(), c = li.cloneNode(true), a = li.querySelectorAll('canvas'), b = c.querySelectorAll('canvas');
    a.forEach((x, k) => b[k].getContext('2d').drawImage(x, 0, 0));
    c.classList.add('ya'); c.setAttribute('aria-hidden', 'true');
    Object.assign(c.style, { position: 'fixed', left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', margin: '0', zIndex: 50, pointerEvents: 'none', animation: 'none', transition: 'none' });
    document.body.append(c);
    c.animate([{ transform: 'none', opacity: 1 }, { transform: 'translate(' + (cx - (r.left + r.width / 2)) + 'px,' + (cy - (r.top + r.height / 2)) + 'px) scale(.08)', opacity: 0 }], { duration: 550, delay: i * 90, easing: 'cubic-bezier(.6,0,.8,.4)', fill: 'forwards' }).onfinish = () => c.remove();
  });
  lis.forEach(li => { li.style.visibility = 'hidden'; });
  await esp(550 + Math.max(vis.length - 1, 0) * 90 - 120);
  ic.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.3)' }, { transform: 'scale(1)' }], { duration: 380, easing: 'ease-out' });
  await esp(380);
}
async function convertir() {
  if (!go.querySelector('.ck')) go.insertAdjacentHTML('beforeend', '<svg class="ck" viewBox="0 0 26 26" aria-hidden="true"><path d="M6 13.5l5 5 9-10"/></svg>');
  go.classList.add('fin'); await esp(750);
  chispas(go); await esp(250);
}
const terminar = () => quieto ? Promise.resolve() : Promise.all([volar(), esp(350).then(convertir)]);
function mostrar(n, nom, anim) {
  const ex = $('#exito'), cod = $('#cod');
  cod.dataset.n = '#' + n; $('#quien').textContent = nom ? 'A nombre de ' + nom : '';
  cod.textContent = ''; cod.classList.toggle('rod', anim);
  if (anim) {
    cod.setAttribute('role', 'img'); cod.setAttribute('aria-label', '#' + n);
    ['#', ...String(n)].forEach(ch => {
      const w = document.createElement('span'); w.className = 'od'; w.setAttribute('aria-hidden', 'true');
      if (ch === '#') w.textContent = '#';
      else { const col = document.createElement('b'); for (let k = 0; k < 20; k++) { const d = document.createElement('span'); d.textContent = k % 10; col.append(d); } col.dataset.y = -((10 + +ch) / 20 * 100); w.append(col); }
      cod.append(w);
    });
  } else { cod.removeAttribute('role'); cod.removeAttribute('aria-label'); cod.textContent = '#' + n; }
  ex.classList.toggle('stag', anim); $('#f').hidden = true; ex.hidden = false;
  if (!anim) return;
  void ex.offsetWidth; ex.classList.add('on');
  setTimeout(() => cod.querySelectorAll('b').forEach((c, i) => { c.style.transition = 'transform ' + (.7 + i * .18) + 's cubic-bezier(.2,.8,.2,1)'; c.style.transform = 'translateY(' + c.dataset.y + '%)'; }), 300);
  setTimeout(() => ex.classList.remove('stag', 'on'), 2300);
}

$('#f').onsubmit = async e => {
  e.preventDefault(); if (enviando) return; msg('');
  if (!files.length) return msg('Elige al menos un archivo.');
  if (CFG.turnstile && !token && !sesion) {   // la verificación aún no termina: espera hasta 12 s en vez de fallar
    enviando = true; go.disabled = true; msg('Verificando…', true);
    for (let i = 0; i < 48 && !token; i++) await new Promise(r => setTimeout(r, 250));
    enviando = false; go.disabled = false; msg('');
    if (!token) return msg('No pudimos verificar. Revisa tu conexión (si usas Brave, apaga los escudos) e inténtalo otra vez.');
  }
  enviando = true; go.disabled = true; go.classList.add('llena'); render(); global();
  try {
    if (!sesion) {
      const r = await fetch('/api/subir', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token }) });
      if (!r.ok) { if (window.turnstile) turnstile.reset(); token = ''; throw new Error(await err(r, 'No se pudo iniciar el envío.')); }
      sesion = await r.json();
    }
    let fallos = 0;
    for (const f of files) {
      if (f.ok) continue; f.err = false; f.p = 0; f.st = '0%'; pinta(f);
      try { await subir(f); f.ok = true; f.p = 1; f.st = 'Listo'; } catch (er) { fallos++; f.err = true; f.p = null; f.st = er.message; }
      pinta(f); global();
    }
    if (fallos) throw new Error('No se enviaron ' + fallos + ' archivo(s). Toca Enviar para reintentar.');
    const nom = val('#n'), n = num(sesion.pedido); sesion = null;
    try { await terminar(); } catch {}   // la animación nunca debe impedir mostrar el pedido
    mostrar(n, nom, !quieto);
  } catch (er) { msg(er.message); }
  finally { enviando = false; go.disabled = false; render(); }
};
$('#mas').onclick = () => {
  files = []; sesion = null; token = ''; if (window.turnstile) try { turnstile.reset(); } catch {}
  msg(''); $('#copiar').textContent = 'Copiar número';
  $('#exito').hidden = true; $('#exito').classList.remove('stag', 'on'); go.classList.remove('fin'); $('#f').hidden = false; render(); window.scrollTo({ top: 0, behavior: 'smooth' });
};
$('#copiar').onclick = async () => { try { await navigator.clipboard.writeText($('#cod').dataset.n || $('#cod').textContent); $('#copiar').textContent = '¡Copiado!'; } catch {} };
