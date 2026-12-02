const Act = require('../models/actividadModel');
const { hoy, sumarDias, sumarMinutos, fechaValida } = require('../utils/fechas');

const FRASES = ['Pequeños pasos, grandes cambios.','La constancia vence al talento.','Hoy es un buen día para avanzar.','Lo que se mide, mejora.','No tienes que ser perfecto, solo constante.','Un día a la vez.','Tu yo del futuro te lo agradecerá.','Empieza donde estás, usa lo que tienes.'];
const META_DIARIA = 120; // minutos
const COLORES = { estudio: '#6366f1', trabajo: '#0ea5e9', deporte: '#22c55e', hogar: '#f59e0b', ocio: '#ec4899', otro: '#94a3b8' };

const vacia = () => ({ titulo: '', descripcion: '', categoria: 'estudio', fecha: hoy(), hora_inicio: '', duracion_min: 30, estado: 'pendiente', prioridad: 'media' });

const HORA = /^([01]\d|2[0-3]):[0-5]\d$/;
// Opciones del selector "Repetir" del formulario
const REPETICIONES = { diaria: { n: 7, paso: 1 }, semanal: { n: 4, paso: 7 } };

// Racha: días seguidos con minutos COMPLETADOS (si hoy aún no hay, cuenta desde ayer)
const rachaDe = (por, hoyISO) => {
  let racha = 0;
  for (let i = por[hoyISO] ? 0 : 1; ; i++) {
    if (por[sumarDias(hoyISO, -i)]) racha++; else break;
  }
  return racha;
};

const quiereJson = req => req.xhr || (req.headers.accept || '').includes('application/json');

// Minutos COMPLETADOS hoy (lo planeado no cuenta para la meta)
const minHoy = async (uid) => (await Act.minutosPorDia(uid))[hoy()] || 0;

// Minutos completados en los últimos 7 días y variación vs los 7 anteriores
const resumenSemana = (por, hoyISO) => {
  const suma = (a, b) => { let t = 0; for (let i = a; i <= b; i++) t += por[sumarDias(hoyISO, -i)] || 0; return t; };
  const semana = suma(0, 6), anterior = suma(7, 13);
  return { semana, tendencia: anterior ? Math.round((semana - anterior) / anterior * 100) : null };
};

// Solo mostramos mensajes de nuestros triggers (SQLSTATE 45000); el resto es genérico
const mensajeError = (e) => {
  if (e.sqlState === '45000') return e.sqlMessage;
  console.error('Error al guardar actividad:', e);
  return 'Datos no válidos';
};

// ---------- Bandeja: agenda (pendiente) vs. historial (completado) ----------
exports.bandeja = async (req, res) => {
  const uid = req.session.usuario.id, hoyISO = hoy();
  const [pend, recientes, por, resumen, totalCompletadas] = await Promise.all([
    Act.pendientes(uid), Act.completadasRecientes(uid, 8), Act.minutosPorDia(uid),
    Act.resumen(uid), Act.totalCompletadas(uid)
  ]);

  // Mapa de 28 días y racha: SOLO con lo completado
  const mapa = [];
  for (let i = 27; i >= 0; i--) {
    const k = sumarDias(hoyISO, -i), m = por[k] || 0;
    mapa.push({ k, m, n: m === 0 ? 0 : m < 30 ? 1 : m < 60 ? 2 : m < 120 ? 3 : 4 });
  }
  const racha = rachaDe(por, hoyISO);

  const grupos = {
    atrasadas: pend.filter(a => a.fecha < hoyISO),
    hoy: pend.filter(a => a.fecha === hoyISO),
    proximas: pend.filter(a => a.fecha > hoyISO)
  };
  const minPendientesHoy = grupos.hoy.reduce((s, a) => s + a.duracion_min, 0);

  res.render('bandeja', {
    grupos, recientes, resumen, mapa, racha, totalCompletadas, minPendientesHoy, hoyISO,
    ...resumenSemana(por, hoyISO),
    hoy: por[hoyISO] || 0, meta: META_DIARIA,
    frase: FRASES[Math.floor(Date.now() / 864e5) % FRASES.length]
  });
};

// ---------- Completar con un clic ----------
exports.completar = async (req, res) => {
  const uid = req.session.usuario.id, id = Number(req.params.id), json = quiereJson(req);
  const fallo = (codigo, msg) => json
    ? res.status(codigo).json({ ok: false, error: msg })
    : res.redirect('/bandeja?ok=' + encodeURIComponent(msg));

  if (!Number.isInteger(id)) return fallo(400, 'Actividad no válida');

  const antes = new Set((await Act.logros(uid)).filter(l => l.fecha).map(l => l.id));
  if (!(await Act.completar(id, uid))) return fallo(404, 'La actividad no existe o ya estaba completada');

  // El trigger ya evaluó los logros; aquí solo vemos cuáles son nuevos
  const nuevos = (await Act.logros(uid)).filter(l => l.fecha && !antes.has(l.id));
  const por = await Act.minutosPorDia(uid), hoyISO = hoy();

  if (json) return res.json({
    ok: true, meta: META_DIARIA,
    minutosHoy: por[hoyISO] || 0,
    racha: rachaDe(por, hoyISO),
    ...resumenSemana(por, hoyISO),
    totalCompletadas: await Act.totalCompletadas(uid),
    logros: nuevos.map(l => ({ nombre: l.nombre, icono: l.icono }))
  });
  res.redirect('/bandeja?ok=' + encodeURIComponent(
    nuevos.length ? `🏆 ¡Logro desbloqueado: ${nuevos[0].nombre}!` : 'Actividad completada ✓'));
};

// ---------- API para el calendario ----------
// GET /api/actividades?start=YYYY-MM-DD&end=YYYY-MM-DD  (FullCalendar envía ISO con hora: se toma la fecha)
exports.apiActividades = async (req, res) => {
  const start = String(req.query.start || '').slice(0, 10), end = String(req.query.end || '').slice(0, 10);
  if (!fechaValida(start) || !fechaValida(end))
    return res.status(400).json({ error: 'Parámetros start y end obligatorios (YYYY-MM-DD)' });

  const filas = await Act.rango(req.session.usuario.id, start, end);
  res.json(filas.map(a => {
    const conHora = !!a.hora_inicio, color = COLORES[a.categoria] || COLORES.otro;
    return {
      id: String(a.id),
      title: a.titulo,
      start: conHora ? `${a.fecha}T${a.hora_inicio}:00` : a.fecha,
      end: conHora ? sumarMinutos(a.fecha, a.hora_inicio, a.duracion_min) : undefined,
      allDay: !conHora,
      editable: a.estado === 'pendiente',   // solo lo pendiente se puede arrastrar
      backgroundColor: color, borderColor: color,
      classNames: [`estado-${a.estado}`, `prioridad-${a.prioridad}`],
      extendedProps: {
        estado: a.estado, prioridad: a.prioridad, categoria: a.categoria,
        duracion_min: a.duracion_min, descripcion: a.descripcion || ''
      }
    };
  }));
};

// PATCH /api/actividades/:id/mover  { fecha:'YYYY-MM-DD', hora_inicio:'HH:MM' | null }
exports.moverActividad = async (req, res) => {
  const id = Number(req.params.id), { fecha, hora_inicio } = req.body || {};
  const hora = hora_inicio === undefined || hora_inicio === '' ? null : hora_inicio;
  if (!Number.isInteger(id) || !fechaValida(fecha) || (hora !== null && !HORA.test(hora)))
    return res.status(400).json({ ok: false, error: 'Fecha u hora no válidas' });

  if (!(await Act.mover(id, req.session.usuario.id, fecha, hora)))
    return res.status(404).json({ ok: false, error: 'Solo se pueden reprogramar actividades pendientes' });
  res.json({ ok: true });
};

exports.calendario = (req, res) => res.render('calendario', { colores: COLORES });

// ---------- CRUD existente ----------
// Calendario -> /actividades/nueva?fecha=YYYY-MM-DD&hora=HH:MM
exports.nuevo = async (req, res) => {
  const a = vacia();
  if (fechaValida(req.query.fecha)) a.fecha = req.query.fecha;
  if (HORA.test(req.query.hora || '')) a.hora_inicio = req.query.hora;
  res.render('formulario', { a, error: null, accion: '/actividades', hoyMin: await minHoy(req.session.usuario.id) });
};

exports.crear = async (req, res) => {
  const uid = req.session.usuario.id;
  try {
    const n0 = (await Act.logros(uid)).filter(l => l.fecha).length;
    const rep = REPETICIONES[req.body.repetir];
    if (rep) {
      // Serie: siempre pendientes (lo programado no cuenta hasta completarse)
      if (!fechaValida(req.body.fecha)) throw new Error('Fecha no válida');
      await Act.crearSerie(uid, req.body, Array.from({ length: rep.n }, (_, i) => sumarDias(req.body.fecha, i * rep.paso)));
    } else {
      await Act.crear(uid, req.body);
    }
    const n1 = (await Act.logros(uid)).filter(l => l.fecha).length;
    res.redirect('/bandeja?ok=' + encodeURIComponent(n1 > n0 ? '🏆 ¡Logro desbloqueado!'
      : rep ? `Se crearon ${rep.n} actividades pendientes` : 'Actividad guardada'));
  } catch (e) {
    res.render('formulario', { a: req.body, error: mensajeError(e), accion: '/actividades', hoyMin: await minHoy(uid) });
  }
};

exports.editar = async (req, res) => {
  const uid = req.session.usuario.id, a = await Act.obtener(req.params.id, uid);
  if (!a) return res.redirect('/bandeja');
  const yaCuenta = a.fecha === hoy() && a.estado === 'completada' ? a.duracion_min : 0;
  res.render('formulario', { a, error: null, accion: `/actividades/${a.id}/editar`, hoyMin: (await minHoy(uid)) - yaCuenta });
};

exports.actualizar = async (req, res) => {
  const uid = req.session.usuario.id;
  try {
    await Act.actualizar(req.params.id, uid, req.body);
    res.redirect('/bandeja?ok=Cambios guardados');
  } catch (e) {
    const a = await Act.obtener(req.params.id, uid);
    const yaCuenta = a && a.fecha === hoy() && a.estado === 'completada' ? a.duracion_min : 0;
    res.render('formulario', { a: { ...req.body, id: req.params.id }, error: mensajeError(e), accion: `/actividades/${req.params.id}/editar`, hoyMin: (await minHoy(uid)) - yaCuenta });
  }
};

exports.eliminar = async (req, res) => { await Act.eliminar(req.params.id, req.session.usuario.id); res.redirect('/bandeja?ok=Actividad borrada'); };
exports.lista = async (req, res) => res.render('actividades', { actividades: await Act.listar(req.session.usuario.id), cats: ['estudio', 'trabajo', 'deporte', 'hogar', 'ocio', 'otro'] });
exports.logros = async (req, res) => res.render('logros', { logros: await Act.logros(req.session.usuario.id) });