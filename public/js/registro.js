// Formulario de actividad. Va dentro de una función para no chocar con las variables globales de vida.js ($)
(() => {
const $ = (s) => document.querySelector(s), $$ = (s) => [...document.querySelectorAll(s)];
const E = { estudio: '📚', trabajo: '💼', deporte: '🏃', hogar: '🏠', ocio: '🎮', otro: '✨' };
const t = $('#titulo'), d = $('#desc'), dur = $('#dur'), r = $('#rango'), f = $('#fecha'), v = $('#vista'), meta = +v.dataset.hoy;

// "Hoy" siempre en hora de Bogotá, aunque el navegador esté en otra zona
const hoyISO = new Date().toLocaleDateString('en-CA', { timeZone: 'America/Bogota' });
const dia = (n) => { const [y, m, dd] = hoyISO.split('-').map(Number); return new Date(Date.UTC(y, m - 1, dd - n)).toISOString().slice(0, 10); };
const estado = () => ($('input[name=estado]:checked') || {}).value;

function act() {
  const m = +dur.value || 0, c = $('input[name=categoria]:checked').value;
  const esHoy = f.value === dia(0), futuro = f.value > dia(0);
  const rep = $('#repetir') ? $('#repetir').value : '';

  // Futuras y recurrentes solo pueden estar pendientes
  const bloquea = futuro || !!rep;
  const compl = $('input[name=estado][value=completada]');
  if (compl) { compl.disabled = bloquea; if (bloquea && compl.checked) $('input[name=estado][value=pendiente]').checked = true; }
  if ($('#rep-nota')) $('#rep-nota').textContent = rep === 'diaria' ? 'Se crearán 7 actividades pendientes, una por día.'
    : rep === 'semanal' ? 'Se crearán 4 actividades pendientes, una por semana (mismo día).' : '';

  const hecha = estado() === 'completada', tot = meta + (hecha && esHoy ? m : 0);
  r.value = Math.min(m, 240); $('#dtxt').textContent = m + ' min';
  $('#vp-tit').textContent = t.value || 'Tu actividad'; $('#vp-desc').textContent = d.value; $('#cont').textContent = d.value.length + '/255';
  $('#vp-ico').textContent = E[c]; $('#vp-cat').textContent = c; $('#vp-cat').dataset.c = c; v.dataset.c = c;
  $('#vp-barra').style.width = Math.min(tot / 1.2, 100) + '%';
  $('#vp-meta').textContent = hecha
    ? (esHoy ? `Con esto llevas ${tot} de 120 min hoy${tot >= 120 ? ' 🎯' : ''}` : 'Completada: cuenta para tu racha ese día')
    : estado() === 'cancelada' ? 'Cancelada: no cuenta para tu meta'
    : `Pendiente: sumará a tu meta cuando la completes (hoy llevas ${meta} min)`;

  $$('.chip').forEach(l => l.classList.toggle('on', l.querySelector('input').checked));
  $$('[data-m]').forEach(b => b.classList.toggle('on', +b.dataset.m === m));
  $$('[data-d]').forEach(b => b.classList.toggle('on', dia(+b.dataset.d) === f.value));
}
document.addEventListener('input', (e) => { if (e.target === r) dur.value = r.value; act(); });
document.addEventListener('click', (e) => { const b = e.target.closest('[data-m],[data-d]'); if (!b) return;
  if (b.dataset.m) dur.value = b.dataset.m;
  if (b.dataset.d !== undefined) {
    f.value = dia(+b.dataset.d);
    // "Ayer" es un registro retroactivo: lo normal es que ya esté hecha
    if (+b.dataset.d > 0 && !$('input[name=estado][value=cancelada]:checked')) $('input[name=estado][value=completada]').checked = true;
  }
  act(); });
$('#reg').onsubmit = () => $('#guardar').classList.add('cargando');
act();
})();