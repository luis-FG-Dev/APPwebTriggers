const $ = (s) => [...document.querySelectorAll(s)];
$('#tema').forEach(b => b.onclick = () => {
  const t = document.documentElement.dataset.tema === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.tema = t; localStorage.setItem('tema', t); if (window.graf) graf();
});
$('aside nav a').forEach(a => a.pathname === location.pathname && a.classList.add('on'));
$('.cuenta').forEach(e => { const n = +e.dataset.n, t0 = performance.now();
  (function f(t) { const p = Math.min((t - t0) / 1200, 1); e.textContent = Math.round(n * (1 - Math.pow(1 - p, 3))); p < 1 && requestAnimationFrame(f); })(t0); });
const aro = $('#aro')[0];
if (aro) { const p = Math.min(aro.dataset.hoy / aro.dataset.meta, 1);
  setTimeout(() => aro.style.strokeDashoffset = 327 * (1 - p), 200);
  if (p >= 1 && !sessionStorage.confeti) { sessionStorage.confeti = 1;
    for (let i = 0; i < 40; i++) { const c = document.createElement('b'); c.className = 'conf';
      c.style.cssText = `left:${Math.random() * 100}vw;background:hsl(${Math.random() * 60 + 250},80%,65%);animation-delay:${Math.random()}s`;
      document.body.append(c); setTimeout(() => c.remove(), 3500); } } }
document.addEventListener('click', e => { const b = e.target.closest('button,.btn'); if (!b) return;
  const r = b.getBoundingClientRect(), s = document.createElement('span'); s.className = 'onda';
  s.style.left = e.clientX - r.left + 'px'; s.style.top = e.clientY - r.top + 'px'; b.append(s); setTimeout(() => s.remove(), 600); });
$('form[data-borrar]').forEach(f => f.onsubmit = e => { e.preventDefault(); if (!confirm('¿Seguro que quieres borrar?')) return;
  f.closest('tr').classList.add('sale'); setTimeout(() => f.submit(), 400); });
const ok = new URLSearchParams(location.search).get('ok');
if (ok) { const t = $('#toast')[0]; t.textContent = '✓ ' + ok; t.classList.add('ver');
  setTimeout(() => t.classList.remove('ver'), 2800); history.replaceState(null, '', location.pathname); }
if ($('#filtros')[0]) { const q = $('#q')[0], c = $('#cat')[0], es = $('#es')[0], pr = $('#pri')[0], d1 = $('#desde')[0], d2 = $('#hasta')[0], filas = $('tr[data-t]');
  $('#filtros')[0].oninput = () => { let v = 0; filas.forEach(r => {
    const ok = r.dataset.t.includes(q.value.toLowerCase()) && (!c.value || r.dataset.c === c.value) && (!es.value || r.dataset.e === es.value) && (!pr.value || r.dataset.p === pr.value) && (!d1.value || r.dataset.f >= d1.value) && (!d2.value || r.dataset.f <= d2.value);
    r.style.display = ok ? '' : 'none'; v += ok ? 1 : 0; });
    $('#cuantas')[0].textContent = v + ' actividades'; }; }
document.addEventListener('mousemove', e => { const t = e.target.closest('.tarjeta'); if (!t) return; const r = t.getBoundingClientRect();
  t.style.setProperty('--mx', e.clientX - r.left + 'px'); t.style.setProperty('--my', e.clientY - r.top + 'px'); });

