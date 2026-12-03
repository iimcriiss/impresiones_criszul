const msg = (t, info) => { const m = $('#msg'); m.textContent = t; m.className = info ? 'info' : ''; };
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
    const lista = await r.json();
    if (!lista.length) { msg('No encontramos nada listo con ese número. Revisa el número y, si pusiste nombre al enviar, escríbelo igual.', true); return; }
    const ul = $('#ls'); ul.innerHTML = '';
    lista.forEach((x, i) => {
      const li = document.createElement('li'), t = document.createElement('div'), n = document.createElement('span'), em = document.createElement('em'), a = document.createElement('a'), e2 = document.createElement('div');
      li.className = 'tile'; li.style.setProperty('animation-delay', i * 60 + 'ms'); t.className = 'tx'; n.className = 'nom'; n.textContent = x.n; em.textContent = fmt(x.s);
      e2.className = 'ext'; e2.textContent = ext(x.n); a.className = 'mini pri'; a.textContent = 'Descargar'; a.href = '/api/recoger?d=' + encodeURIComponent(x.k);
      t.append(n, em); li.append(e2, t, a); ul.append(li);
    });
    $('#res').hidden = false; $('#res').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch (er) { msg(er.message); }
  finally { $('#go').disabled = false; $('#go').textContent = 'Buscar mis archivos'; }
};
