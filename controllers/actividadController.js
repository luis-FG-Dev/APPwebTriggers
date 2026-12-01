const Act = require('../models/actividadModel');
const { hoy, sumarDias } = require('../utils/fechas');

const FRASES = ['Pequeños pasos, grandes cambios.','La constancia vence al talento.','Hoy es un buen día para avanzar.','Lo que se mide, mejora.','No tienes que ser perfecto, solo constante.','Un día a la vez.','Tu yo del futuro te lo agradecerá.','Empieza donde estás, usa lo que tienes.'];

const vacia = () => ({ titulo: '', descripcion: '', categoria: 'estudio', fecha: hoy(), hora_inicio: '', duracion_min: 30, prioridad: 'media' });

// Minutos COMPLETADOS hoy (lo planeado no cuenta para la meta)
const minHoy = async (uid) => (await Act.listar(uid))
  .filter(x => x.fecha === hoy() && x.estado === 'completada')
  .reduce((s, x) => s + x.duracion_min, 0);

// Solo mostramos mensajes de nuestros triggers (SQLSTATE 45000); el resto es genérico
const mensajeError = (e) => {
  if (e.sqlState === '45000') return e.sqlMessage;
  console.error('Error al guardar actividad:', e);
  return 'Datos no válidos';
};

exports.bandeja = async (req, res) => {
  const uid = req.session.usuario.id, resumen = await Act.resumen(uid);
  // PUENTE (Fase 3 lo reemplaza por bandeja pendiente + historial):
  // mapa, racha y contadores usan solo lo completado
  const actividades = (await Act.listar(uid)).filter(a => a.estado === 'completada');
  const por = {}; actividades.forEach(a => por[a.fecha] = (por[a.fecha] || 0) + a.duracion_min);
  const hoyISO = hoy(), mapa = [];
  for (let i = 27; i >= 0; i--) {
    const k = sumarDias(hoyISO, -i), m = por[k] || 0;
    mapa.push({ k, m, n: m === 0 ? 0 : m < 30 ? 1 : m < 60 ? 2 : m < 120 ? 3 : 4 });
  }
  let racha = 0;
  for (let i = por[hoyISO] ? 0 : 1; ; i++) {
    if (por[sumarDias(hoyISO, -i)]) racha++; else break;
  }
  res.render('bandeja', { actividades, resumen, mapa, racha, hoy: por[hoyISO] || 0, frase: FRASES[Math.floor(Date.now() / 864e5) % FRASES.length] });
};

exports.nuevo = async (req, res) => res.render('formulario', { a: vacia(), error: null, accion: '/actividades', hoyMin: await minHoy(req.session.usuario.id) });

exports.crear = async (req, res) => {
  const uid = req.session.usuario.id;
  try {
    const n0 = (await Act.logros(uid)).filter(l => l.fecha).length;
    await Act.crear(uid, req.body);
    const n1 = (await Act.logros(uid)).filter(l => l.fecha).length;
    res.redirect('/bandeja?ok=' + encodeURIComponent(n1 > n0 ? '🏆 ¡Logro desbloqueado!' : 'Actividad guardada'));
  } catch (e) {
    // FIX: la vista formulario.ejs necesita hoyMin también al fallar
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
    // FIX: igual que en crear, se pasa hoyMin (sin contar esta actividad)
    const a = await Act.obtener(req.params.id, uid);
    const yaCuenta = a && a.fecha === hoy() && a.estado === 'completada' ? a.duracion_min : 0;
    res.render('formulario', { a: { ...req.body, id: req.params.id }, error: mensajeError(e), accion: `/actividades/${req.params.id}/editar`, hoyMin: (await minHoy(uid)) - yaCuenta });
  }
};

exports.eliminar = async (req, res) => { await Act.eliminar(req.params.id, req.session.usuario.id); res.redirect('/bandeja?ok=Actividad borrada'); };
exports.lista = async (req, res) => res.render('actividades', { actividades: await Act.listar(req.session.usuario.id), cats: ['estudio', 'trabajo', 'deporte', 'hogar', 'ocio', 'otro'] });
exports.logros = async (req, res) => res.render('logros', { logros: await Act.logros(req.session.usuario.id) });