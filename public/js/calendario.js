document.addEventListener('DOMContentLoaded', () => {
  const pad = n => String(n).padStart(2, '0');
  const fechaLocal = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const horaLocal = d => `${pad(d.getHours())}:${pad(d.getMinutes())}`;
  const toast = msg => {
    const t = document.getElementById('toast'); if (!t) return;
    t.textContent = msg; t.classList.add('ver'); setTimeout(() => t.classList.remove('ver'), 3000);
  };

  const cal = new FullCalendar.Calendar(document.getElementById('calendario'), {
    locale: 'es', firstDay: 1,
    initialView: window.innerWidth < 700 ? 'listWeek' : 'dayGridMonth',
    headerToolbar: { left: 'prev,next today', center: 'title', right: 'dayGridMonth,timeGridWeek,timeGridDay,listWeek' },
    height: 'auto', nowIndicator: true, dayMaxEvents: 3,
    scrollTime: '07:00:00', slotMinTime: '05:00:00', slotMaxTime: '24:00:00',
    eventTimeFormat: { hour: '2-digit', minute: '2-digit', hour12: false },

    events: { url: '/api/actividades', failure: () => toast('No se pudieron cargar las actividades') },

    // Arrastrar y soltar: solo las pendientes (el API marca editable:false al resto)
    editable: true, eventDurationEditable: false,
    eventDrop: async (info) => {
      const ev = info.event;
      try {
        const r = await fetch(`/api/actividades/${ev.id}/mover`, {
          method: 'PATCH', credentials: 'same-origin',
          headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
          body: JSON.stringify({ fecha: fechaLocal(ev.start), hora_inicio: ev.allDay ? null : horaLocal(ev.start) })
        });
        if (r.status === 401) { location.href = '/login'; return; }
        const d = await r.json().catch(() => ({}));
        if (!r.ok || !d.ok) throw new Error(d.error || 'No se pudo reprogramar');
        toast('📅 Actividad reprogramada');
      } catch (e) { info.revert(); toast('⚠️ ' + e.message); }
    },

    eventClick: (info) => { info.jsEvent.preventDefault(); location.href = `/actividades/${info.event.id}/editar`; },
    dateClick: (info) => {
      const hora = info.dateStr.length > 10 ? '&hora=' + info.dateStr.slice(11, 16) : '';
      location.href = `/actividades/nueva?fecha=${info.dateStr.slice(0, 10)}${hora}`;
    },
    eventDidMount: (info) => {
      const p = info.event.extendedProps;
      info.el.title = `${info.event.title} · ${p.categoria} · ${p.duracion_min} min · prioridad ${p.prioridad} · ${p.estado}`;
    }
  });
  cal.render();
});