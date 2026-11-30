const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const E = { estudio: '📚', trabajo: '💼', deporte: '🏃', hogar: '🏠', ocio: '🎮', otro: '✨' };
const t = $('#titulo'), d = $('#desc'), dur = $('#dur'), r = $('#rango'), f = $('#fecha'), v = $('#vista'), meta = +v.dataset.hoy;
const dia = (n) => { const x = new Date(); x.setDate(x.getDate() - n); return x.toLocaleDateString('en-CA'); };
function act() {
  const m = +dur.value || 0, c = $('input[name=categoria]:checked').value, hoy = f.value === dia(0), tot = meta + (hoy ? m : 0);
  r.value = Math.min(m, 240); $('#dtxt').textContent = m + ' min';
  $('#vp-tit').textContent = t.value || 'Tu actividad'; $('#vp-desc').textContent = d.value; $('#cont').textContent = d.value.length + '/255';
  $('#vp-ico').textContent = E[c]; $('#vp-cat').textContent = c; $('#vp-cat').dataset.c = c; v.dataset.c = c;
  $('#vp-barra').style.width = Math.min(tot / 1.2, 100) + '%';
  $('#vp-meta').textContent = hoy ? `Con esto llevas ${tot} de 120 min hoy${tot >= 120 ? ' 🎯' : ''}` : 'Esta actividad no cuenta para la meta de hoy';
  $$('.chip').forEach(l => l.classList.toggle('on', l.querySelector('input').checked));
  $$('[data-m]').forEach(b => b.classList.toggle('on', +b.dataset.m === m));
  $$('[data-d]').forEach(b => b.classList.toggle('on', dia(+b.dataset.d) === f.value));
}
document.addEventListener('input', (e) => { if (e.target === r) dur.value = r.value; act(); });
document.addEventListener('click', (e) => { const b = e.target.closest('[data-m],[data-d]'); if (!b) return;
  if (b.dataset.m) dur.value = b.dataset.m; if (b.dataset.d !== undefined) f.value = dia(+b.dataset.d); act(); });
$('#reg').onsubmit = () => $('#guardar').classList.add('cargando');
act();
