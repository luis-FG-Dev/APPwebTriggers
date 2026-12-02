// Completar actividades con un clic (sin recargar). Funciona en la bandeja y en "Mis actividades".
(() => {
  const $ = (s) => document.querySelector(s);
  const nivel = m => m === 0 ? 0 : m < 30 ? 1 : m < 60 ? 2 : m < 120 ? 3 : 4;
  const toast = (msg) => {
    const t = $('#toast'); if (!t) return;
    t.textContent = msg; t.classList.add('ver'); setTimeout(() => t.classList.remove('ver'), 3200);
  };

  function actualizarPanel(d, filaCompletada) {
    const aro = $('#aro'); if (!aro) return;                       // solo existe en la bandeja
    const p = Math.min(d.minutosHoy / d.meta, 1);
    aro.dataset.hoy = d.minutosHoy; aro.style.strokeDashoffset = 327 * (1 - p);
    // data-n también: vida.js anima los contadores desde data-n
    [['#aro-num', d.minutosHoy], ['#kpi-racha', d.racha], ['#kpi-total', d.totalCompletadas]]
      .forEach(([sel, val]) => { const el = $(sel); el.dataset.n = val; el.textContent = val; });

    $('#enf-txt').textContent = `Meta diaria: ${d.meta} min — Llevas ${d.minutosHoy} min completados`;
    $('#enf-barra').style.width = Math.round(p * 100) + '%';

    const porHacer = [...document.querySelectorAll('tr[data-hoy="1"]')]
      .filter(r => r !== filaCompletada).reduce((s, r) => s + (+r.dataset.min || 0), 0);
    $('#enf-sub').firstChild.textContent = d.minutosHoy >= d.meta ? '¡Meta cumplida! 🎉' : `Te faltan ${d.meta - d.minutosHoy} min para la meta`;
    $('#por-hacer').textContent = porHacer ? ` · ${porHacer} min por hacer hoy` : '';

    // Últimos 7 días y resumen del día
    $('#kpi-semana').textContent = d.semana;
    $('#kpi-tend').textContent = d.tendencia === null ? 'Sin semana previa para comparar'
      : (d.tendencia >= 0 ? '▲ ' : '▼ ') + Math.abs(d.tendencia) + '% vs semana anterior';
    const filas = [...document.querySelectorAll('tr[data-g]')].filter(r => r !== filaCompletada);
    const n = g => filas.filter(r => r.dataset.g === g).length;
    const plural = (k, uno, varios) => `${k} ${k === 1 ? uno : varios}`;
    $('#resumen-dia').textContent = `${plural(n('hoy'), 'pendiente', 'pendientes')} hoy`
      + (n('atrasadas') ? ` · ${plural(n('atrasadas'), 'atrasada', 'atrasadas')}` : '');

    const celdas = document.querySelectorAll('.mapa i');             // la última es hoy
    const hoy = celdas[celdas.length - 1];
    if (hoy) { hoy.dataset.n = nivel(d.minutosHoy); hoy.title = hoy.title.split(':')[0] + `: ${d.minutosHoy} min`; }
  }

  function retirarFila(fila, f) {
    const enBandeja = !!$('#aro');
    if (enBandeja) {
      fila.classList.add('sale');
      setTimeout(() => {
        const bloque = fila.closest('.bloque'); fila.remove();
        if (bloque && !bloque.querySelector('tr')) bloque.remove();
        if (!document.querySelector('.bloque')) $('#sin-pendientes').hidden = false;
      }, 400);
    } else {                                                          // listado general
      fila.dataset.e = 'completada';
      const celda = fila.querySelector('.estado-celda');
      if (celda) celda.innerHTML = '<span class="estado completada">completada</span>';
      f.remove();
    }
  }

  document.addEventListener('submit', async (e) => {
    const f = e.target.closest('form[data-completar]'); if (!f) return;
    e.preventDefault();
    const btn = f.querySelector('button'); btn.disabled = true;
    const fila = f.closest('tr');
    try {
      const r = await fetch(f.action, { method: 'POST', credentials: 'same-origin', headers: { Accept: 'application/json' } });
      if (r.status === 401) { location.href = '/login'; return; }
      const d = await r.json().catch(() => ({}));
      if (!r.ok || !d.ok) { toast('⚠️ ' + (d.error || 'No se pudo completar')); btn.disabled = false; return; }

      actualizarPanel(d, fila);
      retirarFila(fila, f);
      toast(d.logros.length
        ? `🏆 ¡Logro desbloqueado: ${d.logros.map(l => l.icono + ' ' + l.nombre).join(', ')}!`
        : '✓ Actividad completada');
    } catch (err) {
      toast('⚠️ Sin conexión con el servidor'); btn.disabled = false;
    }
  });
})();