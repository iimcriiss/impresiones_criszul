// Transición entre páginas: una cortina horizontal con los colores del negocio (rojo y vino).
// Sale al tocar el botón de descargar / volver a enviar, y se abre en la página que llega.
(() => {
  const K = 'tr', ease = 'cubic-bezier(.77,0,.18,1)', T = 340, D = 90;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const capa = () => {
    const c = document.createElement('div'); c.className = 'tr'; c.setAttribute('aria-hidden', 'true');
    c.append(document.createElement('i'), document.createElement('i')); return c;   // [0] rojo (va delante) · [1] vino (lo sigue)
  };
  const anima = (el, de, a, delay) => el.animate([{ transform: 'translateX(' + de + ')' }, { transform: 'translateX(' + a + ')' }], { duration: T, delay, easing: ease, fill: 'both' });

  // Página que llega: ya viene cubierta y se destapa hacia el mismo lado
  let dir = ''; try { dir = sessionStorage.getItem(K) || ''; sessionStorage.removeItem(K); } catch (e) {}
  if (dir) {
    const c = capa(); document.documentElement.append(c);
    const fin = a => { c.remove(); };
    const abrir = () => {
      const a = dir === 'der' ? '-100%' : '100%';
      anima(c.children[1], '0%', a, 0); anima(c.children[0], '0%', a, D).onfinish = fin;
    };
    const lista = () => requestAnimationFrame(() => setTimeout(abrir, 60));
    document.readyState === 'loading' ? addEventListener('DOMContentLoaded', lista) : lista();
    setTimeout(fin, 3000);   // por si algo falla, la cortina nunca se queda puesta
  }

  // Página que sale: la cortina entra y luego se navega
  let yendo = false;
  document.addEventListener('click', e => {
    const a = e.target.closest && e.target.closest('a.descargar');
    if (!a || yendo || e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); yendo = true;
    const hacia = /recoger/.test(location.pathname) ? 'izq' : 'der';   // enviar → descargar: de derecha a izquierda; y de vuelta al revés
    const c = capa(); document.body.append(c);
    const de = hacia === 'der' ? '100%' : '-100%';
    anima(c.children[0], de, '0%', 0); const u = anima(c.children[1], de, '0%', D);
    const ir = () => { try { sessionStorage.setItem(K, hacia); } catch (er) {} location.href = a.href; };
    u.onfinish = ir; setTimeout(ir, T + D + 300);
  });
  addEventListener('pageshow', e => { if (e.persisted) { yendo = false; document.querySelectorAll('.tr').forEach(x => x.remove()); } });
})();
