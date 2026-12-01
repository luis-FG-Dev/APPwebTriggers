const db = require('../config/db');

const F = `id,titulo,descripcion,categoria,duracion_min,
  DATE_FORMAT(fecha,'%Y-%m-%d') AS fecha,
  TIME_FORMAT(hora_inicio,'%H:%i') AS hora_inicio,
  estado,prioridad`;

// '' o undefined -> NULL (los formularios envían '' en campos vacíos)
const val = v => (v === undefined || v === '' ? null : v);

exports.listar = async (uid) => (await db.query(`SELECT ${F} FROM actividades WHERE usuario_id=? ORDER BY fecha DESC,id DESC`, [uid]))[0];
exports.obtener = async (id, uid) => (await db.query(`SELECT ${F} FROM actividades WHERE id=? AND usuario_id=?`, [id, uid]))[0][0];

exports.crear = (uid, a) => db.query('CALL sp_registrar_actividad(?,?,?,?,?,?,?,?,?)',
  [uid, a.titulo, a.descripcion, a.categoria, a.fecha, val(a.hora_inicio), a.duracion_min, val(a.estado), val(a.prioridad)]);

// Los campos nuevos solo se tocan si el formulario los envía
exports.actualizar = (id, uid, a) => db.query(
  `UPDATE actividades SET titulo=?,descripcion=?,categoria=?,fecha=?,duracion_min=?,
     hora_inicio = CASE WHEN ? THEN ? ELSE hora_inicio END,
     estado      = COALESCE(?, estado),
     prioridad   = COALESCE(?, prioridad)
   WHERE id=? AND usuario_id=?`,
  [a.titulo, a.descripcion, a.categoria, a.fecha, a.duracion_min,
   a.hora_inicio !== undefined, val(a.hora_inicio), val(a.estado), val(a.prioridad), id, uid]);

exports.eliminar = (id, uid) => db.query('DELETE FROM actividades WHERE id=? AND usuario_id=?', [id, uid]);
exports.resumen = async (uid) => (await db.query('CALL sp_resumen_usuario(?)', [uid]))[0][0];
exports.todas = async () => (await db.query(
  `SELECT a.titulo,a.categoria,a.duracion_min,DATE_FORMAT(a.fecha,'%Y-%m-%d') AS fecha,u.nombre
   FROM actividades a JOIN usuarios u ON u.id=a.usuario_id ORDER BY a.fecha DESC LIMIT 100`))[0];
exports.historial = async () => (await db.query(
  `SELECT h.accion,h.titulo,h.fecha_cambio,u.nombre FROM historial h
   LEFT JOIN usuarios u ON u.id=h.usuario_id ORDER BY h.id DESC LIMIT 20`))[0];
exports.totales = async () => (await db.query('SELECT COUNT(*) AS actividades, COALESCE(SUM(duracion_min),0) AS minutos FROM actividades'))[0][0];
exports.logros = async (uid) => {
  await db.query('CALL sp_revisar_logros(?)', [uid]);
  return (await db.query("SELECT l.id,l.nombre,l.descripcion,l.icono,DATE_FORMAT(ul.fecha,'%Y-%m-%d') AS fecha FROM logros l LEFT JOIN usuario_logros ul ON ul.logro_id=l.id AND ul.usuario_id=? ORDER BY l.id", [uid]))[0];
};