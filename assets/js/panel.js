let datos = [], crudo = [], resp = [], rg = {}, g = {}, bus = '';
// El servidor manda todo junto: lo que envió el cliente (p/) y lo que respondiste (r/)
const aplicar = d => { crudo = d; datos = d.filter(x => x.k[0] === 'p'); resp = d.filter(x => x.k[0] === 'r'); };
async function api(m, body) {
  const r = await fetch('/api/admin', { method: m, headers: body ? { 'content-type': 'application/json' } : {}, body: body && JSON.stringify(body) });
  if (r.status === 401) throw Object.assign(new Error(await err(r, 'No autorizado')), { auth: true });
  if (!r.ok) throw new Error(await err(r, 'Error del servidor'));
  return r.json();
}
const bajar = k => { const a = document.createElement('a'); a.href = '/api/admin?d=' + encodeURIComponent(k); document.body.append(a); a.click(); a.remove(); };
const IC = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v11m0 0 4-4m-4 4-4-4M5 20h14"/></svg>';
const IC_UP = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 16V5m0 0-4 4m4-4 4 4M5 20h14"/></svg>';
const IC_DEL = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h16M10 11v6m4-6v6M6 7l1 12a1 1 0 0 0 1 1h8a1 1 0 0 0 1-1l1-12M9 7V4h6v3"/></svg>';
const IC_OK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 12.5l4.5 4.5L19 7.5"/></svg>';
const IC_BACK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M15 5l-7 7 7 7"/></svg>';
const desk = matchMedia('(min-width:860px)');   // computador: lista y detalle a la vez · celular: una pantalla a la vez
let sel = null, anim = false;
const hora = f => { const d = new Date(f); return new Date().toDateString() === d.toDateString() ? d.toLocaleTimeString('es-CO', { hour: 'numeric', minute: '2-digit' }) : d.toLocaleDateString('es-CO', { day: 'numeric', month: 'short' }); };
const completa = f => new Date(f).toLocaleString('es-CO', { dateStyle: 'long', timeStyle: 'short' });
const pl = (n, a, b) => n + ' ' + (n === 1 ? a : b);

// Miniaturas: se bajan de una en una (solo archivos de peso razonable) y se guardan para no repetirlas al repintar
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp' }, mc = new Map();
let cola = Promise.resolve();
const miniatura = (x, e) => {
  const n = x.m.n || '';
  if (!(FOTO.test(n) || PDF.test(n) || OFI.test(n)) || x.s > (FOTO.test(n) ? 25 : 30) * 1048576) return;
  cola = cola.then(async () => {
    try {
      if (!e.isConnected) return;
      const r = await fetch('/api/admin?d=' + encodeURIComponent(x.k)); if (!r.ok || !e.isConnected) return;
      let b = await r.blob(); const m = MIME[n.split('.').pop().toLowerCase()]; if (m) b = new Blob([b], { type: m });
      if (await miniDe(b, n, e, () => e.isConnected)) { const c = e.querySelector('canvas'); if (c) mc.set(x.k, c); }
    } catch {}
  });
};

const item = p => '<button type="button" class="it' + (p.id === sel ? ' on' : '') + '" data-p="' + esc(p.id) + '"><span class="chip">#' + num(p.id) + '</span><span class="in"><b>' + (esc(p.m.c) || 'Sin nombre') + '</b><small>' + pl(p.a.length, 'archivo', 'archivos') + ' · ' + fmt(p.s) + (rg[p.id] ? ' · <span class="rsp">✓ Respondido</span>' : '') + '</small></span><time>' + hora(p.f) + '</time></button>';
function detalle(p) {
  return '<article class="card det' + (anim ? ' nueva' : '') + '"><button type="button" class="atras" data-x="1">' + IC_BACK + 'Pedidos</button>'
    + '<header><span class="chip">#' + num(p.id) + '</span><div><h2>' + (esc(p.m.c) || 'Sin nombre') + '</h2><time>' + completa(p.f) + ' · ' + fmt(p.s) + '</time></div></header>'
    + (p.m.o ? '<p class="etq">Lo que pide el cliente</p><p class="nota">' + esc(p.m.o) + '</p>' : '')
    + '<p class="etq">Archivos que envió (' + p.a.length + ')</p><ul class="fg">' + p.a.map(x => { const n = x.m.n || x.k;
      return '<li class="fc"><div class="ext t-' + tipo(n) + '" data-k="' + esc(x.k) + '">' + esc(ext(n)) + '</div><div class="fi"><div class="tx"><span class="nom">' + esc(n) + '</span><em>' + fmt(x.s) + '</em></div><button type="button" class="dl" data-d="' + esc(x.k) + '" aria-label="Descargar ' + esc(n) + '">' + IC + '</button></div></li>'; }).join('') + '</ul>'
    + (rg[p.id] ? '<div class="resp"><p class="rt">' + IC_OK + 'Respuesta enviada (' + rg[p.id].length + ')</p><time>' + completa(Math.max(...rg[p.id].map(x => +new Date(x.f)))) + ' · el cliente ya puede descargarla con su número</time><ul>' + rg[p.id].map(x => '<li>' + esc(x.m.n || x.k) + ' <em>' + fmt(x.s) + '</em></li>').join('') + '</ul></div>' : '')
    + '<div class="acc2"><button type="button" class="mini pri" data-t="' + esc(p.id) + '">Descargar todo</button><button type="button" class="mini" data-r="' + esc(p.id) + '">' + IC_UP + 'Subir respuesta</button><button type="button" class="mini del" data-b="' + esc(p.id) + '" aria-label="Borrar pedido" title="Borrar pedido">' + IC_DEL + '</button></div></article>';
}
function pintar() {
  rg = {}; for (const x of resp.sort((p, q) => p.k.localeCompare(q.k))) (rg[x.k.split('/')[1]] = rg[x.k.split('/')[1]] || []).push(x);
  g = {}; for (const x of datos) (g[x.k.split('/')[1]] = g[x.k.split('/')[1]] || []).push(x);
  const ped = Object.keys(g).map(id => ({ id, a: g[id].sort((p, q) => p.k.localeCompare(q.k)), f: Math.max(...g[id].map(x => +new Date(x.f))), m: g[id][0].m, s: g[id].reduce((t, x) => t + x.s, 0) })).sort((p, q) => q.f - p.f);
  const peso = datos.reduce((s, x) => s + x.s, 0);
  $('#stats').innerHTML = '<span><b>' + ped.length + '</b>pedidos</span><span><b>' + datos.length + '</b>archivos</span><span><b>' + fmt(peso) + '</b>en total</span>';
  if (!ped.some(p => p.id === sel)) sel = null;
  if (desk.matches && !sel && ped.length) sel = ped[0].id;   // en computador siempre hay uno abierto
  $('#panel').classList.toggle('ver-det', !!sel && !desk.matches);
  const t = bus.toLowerCase(), vis = t ? ped.filter(p => ('#' + num(p.id) + ' ' + cod(p.id) + ' ' + (p.m.c || '') + ' ' + (p.m.o || '') + ' ' + p.a.map(x => x.m.n || '').join(' ')).toLowerCase().includes(t)) : ped;
  $('#lista').innerHTML = vis.length ? vis.map(item).join('') : '<p class="vacio">' + (ped.length ? 'Nada coincide con tu búsqueda.' : 'Aún no hay archivos. Cuando alguien envíe, aparecerán aquí.') + '</p>';
  [...$('#lista').children].forEach((c, i) => c.style.setProperty('--d', Math.min(i, 8)));
  const p = ped.find(x => x.id === sel), det = $('#det');
  det.innerHTML = p ? detalle(p) : '<div class="card det vac">Elige un pedido de la lista.</div>'; anim = false;
  if (p) p.a.forEach(x => { const e = det.querySelector('.ext[data-k="' + x.k + '"]'); if (!e) return; if (mc.has(x.k)) { e.textContent = ''; e.classList.add('foto'); e.append(mc.get(x.k)); } else miniatura(x, e); });
}
function abrir(id) { sel = id; anim = true; if (!desk.matches && !(history.state && history.state.d)) history.pushState({ d: 1 }, ''); pintar(); window.scrollTo({ top: 0 }); }
function cerrar() { if (history.state && history.state.d) history.back(); else { sel = null; pintar(); } }
addEventListener('popstate', () => { if (!desk.matches) { sel = null; pintar(); } });
desk.onchange = () => { if (!$('#panel').hidden) pintar(); };
async function cargar() { aplicar(await api('GET')); pintar(); $('#loginbox').hidden = true; $('#panel').hidden = false; }
function subirRespuesta(id) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.multiple = true;
  inp.onchange = async () => {
    try {
      for (const f of inp.files) {
        const r = await fetch('/api/admin', { method: 'PUT', body: f, headers: { 'content-type': 'application/octet-stream', 'x-codigo': id, 'x-nombre': encodeURIComponent(f.name) } });
        if (!r.ok) throw new Error(await err(r, 'No se pudo subir ' + f.name));
      }
      await cargar(); toast('Respuesta enviada.');
    } catch (er) { toast(er.message, 1); }
  };
  inp.click();
}
$('#split').onclick = async e => {
  const it = e.target.closest('.it'); if (it) return abrir(it.dataset.p);
  const b = e.target.closest('button'); if (!b) return;
  try {
    if (b.dataset.x) return cerrar();
    if (b.dataset.d) return bajar(b.dataset.d);
    if (b.dataset.t) { for (const x of g[b.dataset.t]) { bajar(x.k); await new Promise(r => setTimeout(r, 700)); } return; }
    if (b.dataset.r) return subirRespuesta(b.dataset.r);
    if (b.dataset.b && confirm('¿Borrar este pedido y sus archivos? No se puede deshacer.')) { await api('POST', { accion: 'borrar', pedido: b.dataset.b }); sel = null; await cargar(); if (history.state && history.state.d) history.back(); toast('Pedido borrado.'); }
  } catch (er) { toast(er.message, 1); }
};
$('#buscar').oninput = e => { bus = e.target.value.trim(); pintar(); };
$('#login').onsubmit = async e => {
  e.preventDefault(); $('#err').textContent = '';
  try { await api('POST', { accion: 'entrar', clave: $('#clave').value }); $('#clave').value = ''; await cargar(); } catch (er) { $('#err').textContent = er.message; }
};
$('#act').onclick = () => cargar().then(() => toast('Actualizado.')).catch(er => toast(er.message, 1));
$('#sal').onclick = async () => { await api('POST', { accion: 'salir' }).catch(() => {}); location.reload(); };
cargar().catch(() => {}); // si ya hay sesión abierta, entra directo
// Actualización automática cada 30 s (solo si la pestaña está a la vista y el panel abierto)
const firmaDatos = d => d.map(x => x.k + ':' + x.s).join('|');
setInterval(async () => {
  if (document.hidden || $('#panel').hidden) return;
  try {
    const d = await api('GET');
    if (firmaDatos(d) === firmaDatos(crudo)) return;
    const antes = new Set(datos.map(x => x.k.split('/')[1]));
    aplicar(d); pintar();
    if (datos.some(x => !antes.has(x.k.split('/')[1]))) toast('Llegó un pedido nuevo 🍓');
  } catch (er) { if (er.auth) location.reload(); }
}, 60000);