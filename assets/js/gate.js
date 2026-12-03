// Pantalla de acceso: pide el código de la tienda antes de mostrar el formulario.
// Usa el mismo permiso (ticket) que el envío: el servidor es quien comprueba el código.
(() => {
  const g = $('#gate'); if (!g) return;
  const LARGO = 6;   // cuántos números tiene el código de la tienda (4 o 6); al completarlos entra solo
  const inp = $('#tienda'), btn = $('#gok'), main = document.querySelector('main');
  const aviso = t => { $('#gmsg').textContent = t; };
  const cam = $('#gcam'), camt = $('#gcamt'), vis = $('#gvis'), vid = $('#gvid'), ayuda = $('#gayuda');
  let flujo = null, activo = false;
  const rec = document.documentElement.classList.contains('acceso');   // acceso recordado: la pantalla ya está oculta desde el inicio
  const abrir = () => { cerrarCamara(); try { localStorage.setItem('acc', Date.now() + 5.5 * 3600 * 1000); } catch (e) {} g.classList.add('fuera'); main.inert = false; setTimeout(() => g.remove(), 400); };
  const volver = () => { try { localStorage.removeItem('acc'); } catch (e) {} document.documentElement.classList.remove('acceso'); main.inert = true; inp.focus(); };
  main.inert = !rec; inp.maxLength = LARGO; if (!rec) inp.focus();
  // Espera la verificación «no soy un robot» (hasta 12 s) y, si no llega, la reinicia y espera otros 12 s
  const esperar = async () => {
    for (let ronda = 0; ronda < 2 && CFG.turnstile && !token; ronda++) {
      if (ronda && window.turnstile) try { turnstile.reset(); } catch (e) {}
      for (let i = 0; i < 48 && !token; i++) await new Promise(r => setTimeout(r, 250));
    }
  };
  async function entrar() {
    aviso(''); if (!inp.value.trim()) return aviso('Escribe el código de la tienda.');
    btn.disabled = true; btn.textContent = 'Verificando…'; cam.disabled = true; camt.textContent = 'Verificando…';
    try {
      await esperar();
      if (CFG.turnstile && !token) throw new Error('No pudimos verificar. Recarga la página; si usas Brave, apaga los escudos para esta página.');
      const r = await fetch('/api/subir', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ token, codigo: inp.value.trim() }) });
      if (!r.ok) { if (window.turnstile) turnstile.reset(); token = ''; throw new Error(await err(r, 'No se pudo verificar el código.')); }
      sesion = await r.json();            // el formulario reutiliza este permiso
      abrir(); $('#n').focus();
    } catch (e) { aviso(e.message); inp.value = ''; inp.focus(); }
    finally { btn.disabled = false; btn.textContent = 'Entrar'; cam.disabled = false; camt.textContent = 'Abrir cámara y escanear'; }
  }
  // ---- Escáner de QR dentro de la página ----
  // Lee /?c=CODIGO (el QR del cartel) o solo los números. Usa el lector del navegador si existe (Chrome/Brave en Android)
  // y, si no, la librería opcional /assets/js/jsqr.js (hace falta para iPhone/Safari).
  const codigoDe = txt => {
    let c = '';
    try { c = new URL(txt).searchParams.get('c') || ''; } catch (e) {}
    if (!c && /^\s*\d+\s*$/.test(txt)) c = txt;
    c = c.replace(/\D/g, '');
    return c.length === LARGO ? c : '';
  };
  const cargarJsqr = () => window.jsQR ? Promise.resolve(true) : new Promise(ok => {
    const s = document.createElement('script'); s.src = '/assets/js/jsqr.js?v=1';
    s.onload = () => ok(!!window.jsQR); s.onerror = () => ok(false); document.head.append(s);
  });
  function cerrarCamara() {
    activo = false;
    if (flujo) { flujo.getTracks().forEach(t => t.stop()); flujo = null; }
    if (vid) vid.srcObject = null;
    if (vis) vis.hidden = true;
    if (cam) cam.hidden = false;
    if (ayuda) ayuda.hidden = false;
  }
  async function abrirCamara() {
    aviso('');
    const alt = 'Abre la cámara normal de tu celular y apúntala al código del cartel.';
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) return aviso('Este navegador no deja abrir la cámara aquí. ' + alt);
    let det = null;
    if ('BarcodeDetector' in window) {
      try { if ((await BarcodeDetector.getSupportedFormats()).includes('qr_code')) det = new BarcodeDetector({ formats: ['qr_code'] }); } catch (e) {}
    }
    if (!det && !(await cargarJsqr())) return aviso('Este navegador no puede leer el código desde aquí. ' + alt);
    try {
      flujo = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: 'environment' } }, audio: false });
    } catch (e) {
      return aviso(e && e.name === 'NotAllowedError'
        ? 'La cámara está bloqueada. Actívala con el candado junto a la dirección, o ' + alt.charAt(0).toLowerCase() + alt.slice(1)
        : 'No se pudo abrir la cámara. ' + alt);
    }
    vid.srcObject = flujo;
    try { await vid.play(); } catch (e) {}
    vis.hidden = false; cam.hidden = true; ayuda.hidden = true; activo = true;
    const cv = document.createElement('canvas'), cx = cv.getContext('2d', { willReadFrequently: true });
    let ult = 0, malo = '';
    const paso = async t => {
      if (!activo) return;
      if (t - ult > 180 && vid.videoWidth) {
        ult = t; let txt = '';
        try {
          if (det) { const r = await det.detect(vid); txt = r.length ? r[0].rawValue : ''; }
          else {
            const w = Math.min(vid.videoWidth, 640), h = Math.round(w * vid.videoHeight / vid.videoWidth);
            cv.width = w; cv.height = h; cx.drawImage(vid, 0, 0, w, h);
            const d = cx.getImageData(0, 0, w, h); const q = window.jsQR(d.data, w, h); txt = q ? q.data : '';
          }
        } catch (e) {}
        if (txt && activo) {
          const c = codigoDe(txt);
          if (c) { cerrarCamara(); inp.value = c; return entrar(); }
          if (txt !== malo) { malo = txt; aviso('Ese QR no es del mostrador.'); }
        }
      }
      requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
  }
  cam.onclick = abrirCamara; $('#gstop').onclick = cerrarCamara;
  addEventListener('pagehide', cerrarCamara);

  // Dos pantallas: QR (celular y tableta) o escribir el código (computador). Un enlace pequeño cambia entre las dos.
  const tit = $('#gt'), sub = g.querySelector('.sub'), alt = $('#galt');
  function modo(escribir) {
    cerrarCamara(); aviso('');
    tit.textContent = escribir ? 'Escribe tu código' : 'Escanea el código del mostrador';
    sub.textContent = escribir ? 'Son 6 números que te da el mostrador.' : 'Pídele a quien te atiende que te muestre el código para enviar tus archivos.';
    inp.hidden = btn.hidden = !escribir; cam.hidden = ayuda.hidden = escribir;
    alt.textContent = escribir ? 'Tengo un QR para escanear' : 'Prefiero escribir el código';
    if (escribir && !rec) inp.focus();
  }
  alt.onclick = () => modo(inp.hidden);
  modo(matchMedia('(hover: hover) and (pointer: fine)').matches);
  btn.onclick = entrar; inp.onkeydown = e => { if (e.key === 'Enter') entrar(); };
  inp.oninput = () => { inp.value = inp.value.replace(/\D/g, '').slice(0, LARGO); aviso(''); if (inp.value.length === LARGO) entrar(); };
  const c = new URLSearchParams(location.search).get('c'); if (c) history.replaceState(null, '', location.pathname);   // enlace/QR del local: /?c=CODIGO
  if (c) { inp.value = c.replace(/\D/g, '').slice(0, LARGO); entrar(); }
  else fetch('/api/subir').then(r => { if (r.ok) abrir(); else if (rec) volver(); }).catch(() => {});   // si ya entró hace poco, no se pide otra vez
})();
