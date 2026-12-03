// Entrega al cliente lo que dejó el negocio. Lo busca con el número del pedido (#4821) y su nombre.
import { json, descarga, CODIGO, numPedido, mismoNombre } from '../_lib/util.js';

export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams, d = q.get('d');
  if (d) {
    if (!/^r\/[2-9A-HJ-NP-Z]{8}\/[^\/]+$/.test(d)) return json({ error: 'Archivo inválido' }, 400);
    const o = await env.FILES.get(d); if (!o) return json({ error: 'No existe' }, 404);
    return descarga(o, (o.customMetadata && o.customMetadata.n) || 'archivo');
  }
  const n = parseInt(q.get('n'), 10), nom = q.get('nom') || '';
  if (!(n >= 1000 && n <= 9999)) return json({ error: 'Escribe el número del pedido.' }, 400);
  // Pedidos con ese número; si el pedido tiene nombre, también debe coincidir (el código largo nunca sale del servidor)
  const codigos = new Set(); let cursor;
  do {
    const l = await env.FILES.list({ prefix: 'p/', cursor, limit: 1000, include: ['customMetadata'] });
    for (const x of l.objects) { const c = x.key.split('/')[1]; if (CODIGO.test(c) && numPedido(c) === n && (!((x.customMetadata && x.customMetadata.c) || '').trim() || mismoNombre(nom, x.customMetadata.c))) codigos.add(c); }
    cursor = l.truncated ? l.cursor : null;
  } while (cursor);
  if (!codigos.size) { await new Promise(ok => setTimeout(ok, 500)); return json({ estado: 'no' }); }
  const out = [];
  for (const c of codigos) {
    const l = await env.FILES.list({ prefix: 'r/' + c + '/', limit: 20, include: ['customMetadata'] });
    for (const x of l.objects) out.push({ k: x.key, n: (x.customMetadata && x.customMetadata.n) || 'archivo', s: x.size });
  }
  // Pedido encontrado: sin archivos todavía = "en proceso"; con archivos = listo para descargar
  return json(out.length ? { estado: 'listo', archivos: out } : { estado: 'proceso' });
}
