// Avisos del navegador: 10 minutos antes de la hora de inicio de una actividad PENDIENTE de hoy.
// Requiere la pestaña abierta (no usa notificaciones push del servidor).
(() => {
  const MARGEN = 10;                       // minutos de anticipación
  const fmt = new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Bogota', year: 'numeric', month: '2-digit',
    day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

  // Fecha y minuto del día actuales en Bogotá (independiente de la zona del navegador)
  const ahoraBogota = (d = new Date()) => {
    const p = Object.fromEntries(fmt.formatToParts(d).map(x => [x.type, x.value]));
    return { fecha: `${p.year}-${p.month}-${p.day}`, min: +p.hour * 60 + +p.minute };
  };
  const clave = e => `${e.id}@${e.start}`;   // si se reprograma, vuelve a avisar

  // Función pura (se prueba en Node): qué actividades hay que avisar ahora
  const proximas = (eventos, ahora, avisados, margen = MARGEN) => eventos
    .filter(e => !e.allDay && e.extendedProps && e.extendedProps.estado === 'pendiente' && e.start.slice(0, 10) === ahora.fecha)
    .map(e => ({ e, falta: +e.start.slice(11, 13) * 60 + +e.start.slice(14, 16) - ahora.min }))
    .filter(x => x.falta >= 0 && x.falta <= margen && !avisados.has(clave(x.e)));

  if (typeof module !== 'undefined' && module.exports) { module.exports = { proximas, ahoraBogota }; return; }

  // ---------- navegador ----------
  const toast = msg => { const t = document.getElementById('toast'); if (!t) return; t.textContent = msg; t.classList.add('ver'); setTimeout(() => t.classList.remove('ver'), 6000); };
  const leer = () => { try { return JSON.parse(localStorage.getItem('avisados') || '{}'); } catch { return {}; } };
  const guardar = (o) => { try { localStorage.setItem('avisados', JSON.stringify(o)); } catch {} };

  const btn = document.getElementById('avisos');
  if (btn && 'Notification' in window && Notification.permission === 'default') {
    btn.hidden = false;
    btn.onclick = async () => {
      const p = await Notification.requestPermission();
      if (p === 'granted') { btn.hidden = true; toast('🔔 Avisos activados'); }
    };
  }

  function avisar({ e, falta }) {
    const hora = e.start.slice(11, 16);
    const cuerpo = `Empieza ${falta === 0 ? 'ahora' : 'en ' + falta + ' min'} (${hora}) · ${e.extendedProps.duracion_min} min`;
    if ('Notification' in window && Notification.permission === 'granted') {
      const n = new Notification('⏰ ' + e.title, { body: cuerpo, tag: 'actividad-' + e.id });
      n.onclick = () => { window.focus(); location.href = '/bandeja'; n.close(); };
    } else {
      toast(`⏰ ${e.title}: ${cuerpo}`);       // sin permiso: aviso dentro de la página
    }
  }

  async function revisar() {
    try {
      const ahora = ahoraBogota();
      const [y, m, d] = ahora.fecha.split('-').map(Number);
      const manana = new Date(Date.UTC(y, m - 1, d + 1)).toISOString().slice(0, 10);
      const r = await fetch(`/api/actividades?start=${ahora.fecha}&end=${manana}`, { credentials: 'same-origin', headers: { Accept: 'application/json' } });
      if (!r.ok) return;
      const avisados = leer();
      Object.keys(avisados).forEach(k => { if (avisados[k] !== ahora.fecha) delete avisados[k]; });   // limpia días anteriores
      proximas(await r.json(), ahora, new Set(Object.keys(avisados))).forEach(x => { avisar(x); avisados[clave(x.e)] = ahora.fecha; });
      guardar(avisados);
    } catch { /* sin red: se reintenta en el siguiente minuto */ }
  }
  revisar();
  setInterval(revisar, 60000);
})();