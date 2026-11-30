const Act = require('../models/actividadModel');
const FRASES = ['Pequeños pasos, grandes cambios.','La constancia vence al talento.','Hoy es un buen día para avanzar.','Lo que se mide, mejora.','No tienes que ser perfecto, solo constante.','Un día a la vez.','Tu yo del futuro te lo agradecerá.','Empieza donde estás, usa lo que tienes.'];
const f = d => d.toLocaleDateString('en-CA');
const vacia = () => ({ titulo: '', descripcion: '', categoria: 'estudio', fecha: f(new Date()), duracion_min: 30 });
const minHoy = async (uid) => (await Act.listar(uid)).filter(x => x.fecha === f(new Date())).reduce((s, x) => s + x.duracion_min, 0);
exports.bandeja = async (req, res) => {
  const uid = req.session.usuario.id, actividades = await Act.listar(uid), resumen = await Act.resumen(uid);
  const por = {}; actividades.forEach(a => por[a.fecha] = (por[a.fecha] || 0) + a.duracion_min);
  const hoy = new Date(), mapa = [];
  for (let i = 27; i >= 0; i--) {
    const d = new Date(hoy); d.setDate(hoy.getDate() - i); const k = f(d), m = por[k] || 0;
    mapa.push({ k, m, n: m === 0 ? 0 : m < 30 ? 1 : m < 60 ? 2 : m < 120 ? 3 : 4 });
  }
  let racha = 0;
  for (let i = por[f(hoy)] ? 0 : 1; ; i++) {
    const d = new Date(hoy); d.setDate(hoy.getDate() - i);
    if (por[f(d)]) racha++; else break;
  }
  res.render('bandeja', { actividades, resumen, mapa, racha, hoy: por[f(hoy)] || 0, frase: FRASES[Math.floor(Date.now() / 864e5) % FRASES.length] });
};
exports.nuevo = async (req, res) => res.render('formulario', { a: vacia(), error: null, accion: '/actividades', hoyMin: await minHoy(req.session.usuario.id) });
exports.crear = async (req, res) => {
  try { const uid = req.session.usuario.id, n0 = (await Act.logros(uid)).filter(l => l.fecha).length; await Act.crear(uid, req.body); const n1 = (await Act.logros(uid)).filter(l => l.fecha).length; res.redirect('/bandeja?ok=' + encodeURIComponent(n1 > n0 ? '🏆 ¡Logro desbloqueado!' : 'Actividad guardada')); }
  catch (e) { res.render('formulario', { a: req.body, error: e.sqlMessage || 'Datos no válidos', accion: '/actividades' }); }
};
exports.editar = async (req, res) => {
  const a = await Act.obtener(req.params.id, req.session.usuario.id);
  a ? res.render('formulario', { a, error: null, accion: `/actividades/${a.id}/editar`, hoyMin: (await minHoy(req.session.usuario.id)) - (a.fecha === f(new Date()) ? a.duracion_min : 0) }) : res.redirect('/bandeja');
};
exports.actualizar = async (req, res) => {
  try { await Act.actualizar(req.params.id, req.session.usuario.id, req.body); res.redirect('/bandeja?ok=Cambios guardados'); }
  catch (e) { res.render('formulario', { a: req.body, error: e.sqlMessage || 'Datos no válidos', accion: `/actividades/${req.params.id}/editar` }); }
};
exports.eliminar = async (req, res) => { await Act.eliminar(req.params.id, req.session.usuario.id); res.redirect('/bandeja?ok=Actividad borrada'); };
exports.lista = async (req, res) => res.render('actividades', { actividades: await Act.listar(req.session.usuario.id), cats: ['estudio', 'trabajo', 'deporte', 'hogar', 'ocio', 'otro'] });
exports.logros = async (req, res) => res.render('logros', { logros: await Act.logros(req.session.usuario.id) });
