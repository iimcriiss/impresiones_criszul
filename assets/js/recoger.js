// Miniatura del archivo: se baja una copia (solo si pesa lo razonable) y se dibuja en el cuadrito. De una en una; si falla, queda la extensión.
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' };
let cola = Promise.resolve();
const miniatura = (x, e) => {
  if (!(FOTO.test(x.n) || PDF.test(x.n) || OFI.test(x.n)) || x.s > (FOTO.test(x.n) ? 25 : 30) * 1048576) return;
  cola = cola.then(async () => {
    try {
      const r = await fetch('/api/recoger?d=' + encodeURIComponent(x.k)); if (!r.ok || !e.isConnected) return;
      let b = await r.blob(), m = MIME[x.n.split('.').pop().toLowerCase()]; if (m) b = new Blob([b], { type: m });
      await miniDe(b, x.n, e, () => e.isConnected);
    } catch {}
  });
};
const msg = (t, tipo) => { const m = $('#msg'); m.textContent = t; m.className = tipo || ''; };
// Número del pedido: solo cifras (acepta que escriban el #)
$('#c').oninput = e => { e.target.value = e.target.value.replace(/\D/g, '').slice(0, 4); };
$('#f').onsubmit = async e => {
  e.preventDefault(); msg(''); $('#res').hidden = true;
  const n = $('#c').value, nom = $('#nom').value.trim();
  if (n.length !== 4) return msg('El número del pedido tiene 4 cifras, por ejemplo 4821.');
  $('#go').disabled = true; $('#go').textContent = 'Buscando…';
  try {
    const r = await fetch('/api/recoger?n=' + n + '&nom=' + encodeURIComponent(nom));
    if (!r.ok) throw new Error(await err(r, 'No se pudo consultar. Inténtalo de nuevo.'));
    const d = await r.json();
    if (d.estado === 'no') { msg('No encontramos ningún pedido con ese número. Revísalo y, si pusiste nombre al enviar, escríbelo igual.'); return; }
    if (d.estado === 'proceso') { msg('✓ Ya recibimos tu pedido #' + n + ' y está en proceso. Cuando esté listo, vuelve a consultar aquí.', 'ok'); return; }
    const lista = d.archivos;
    const ul = $('#ls'); ul.innerHTML = '';
    lista.forEach((x, i) => {
      const li = document.createElement('li'), t = document.createElement('div'), n = document.createElement('span'), em = document.createElement('em'), a = document.createElement('a'), e2 = document.createElement('div');
      li.className = 'tile'; li.style.setProperty('animation-delay', i * 60 + 'ms'); t.className = 'tx'; n.className = 'nom'; n.textContent = x.n; em.textContent = fmt(x.s);
      e2.className = 'ext t-' + tipo(x.n); e2.textContent = ext(x.n); miniatura(x, e2); a.className = 'mini pri'; a.textContent = 'Descargar'; a.href = '/api/recoger?d=' + encodeURIComponent(x.k);
      t.append(n, em); li.append(e2, t, a); ul.append(li);
    });
    $('#res').hidden = false; $('#res').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (er) { msg(er.message); }
  finally { $('#go').disabled = false; $('#go').textContent = 'Buscar mis archivos'; }
};
