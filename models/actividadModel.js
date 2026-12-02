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

// Actividades recurrentes: todas las repeticiones en una transacción (o se crean todas o ninguna)
exports.crearSerie = async (uid, a, fechas) => {
  const conn = await db.getConnection();
  try {
    await conn.beginTransaction();
    for (const f of fechas) {
      await conn.query('CALL sp_registrar_actividad(?,?,?,?,?,?,?,?,?)',
        [uid, a.titulo, a.descripcion, a.categoria, f, val(a.hora_inicio), a.duracion_min, 'pendiente', val(a.prioridad)]);
    }
    await conn.commit();
  } catch (e) { await conn.rollback(); throw e; } finally { conn.release(); }
};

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

// ---------- FASE 3: agenda ----------

// Pendientes (incluye atrasadas): fecha ASC, hora ASC (sin hora al final del día), prioridad DESC
exports.pendientes = async (uid) => (await db.query(
  `SELECT ${F} FROM actividades WHERE usuario_id=? AND estado='pendiente'
   ORDER BY fecha ASC, hora_inicio IS NULL, hora_inicio ASC, prioridad DESC, id ASC`, [uid]))[0];

// Historial: lo realmente hecho
exports.completadasRecientes = async (uid, limite = 10) => (await db.query(
  `SELECT ${F} FROM actividades WHERE usuario_id=? AND estado='completada'
   ORDER BY fecha DESC, hora_inicio DESC, id DESC LIMIT ?`, [uid, limite]))[0];

// { 'YYYY-MM-DD': minutos } solo con lo completado (mapa de calor, racha, meta del día)
exports.minutosPorDia = async (uid) => {
  const [filas] = await db.query(
    `SELECT DATE_FORMAT(fecha,'%Y-%m-%d') AS fecha, SUM(duracion_min) AS minutos
     FROM actividades WHERE usuario_id=? AND estado='completada' GROUP BY fecha`, [uid]);
  return Object.fromEntries(filas.map(f => [f.fecha, Number(f.minutos)]));
};

exports.totalCompletadas = async (uid) => (await db.query(
  "SELECT COUNT(*) AS n FROM actividades WHERE usuario_id=? AND estado='completada'", [uid]))[0][0].n;

// Devuelve las filas afectadas (0 = no existe, no es tuya o ya estaba completada).
// El trigger registra el historial y otorga logros.
exports.completar = async (id, uid) => (await db.query(
  "UPDATE actividades SET estado='completada' WHERE id=? AND usuario_id=? AND estado='pendiente'",
  [id, uid]))[0].affectedRows;

// Reprogramar (drag & drop del calendario): solo actividades pendientes
exports.mover = async (id, uid, fecha, hora) => (await db.query(
  "UPDATE actividades SET fecha=?, hora_inicio=? WHERE id=? AND usuario_id=? AND estado='pendiente'",
  [fecha, hora, id, uid]))[0].affectedRows;

// Calendario: [desde, hasta) sin canceladas
exports.rango = async (uid, desde, hasta) => (await db.query(
  `SELECT ${F} FROM actividades WHERE usuario_id=? AND estado<>'cancelada'
   AND fecha >= ? AND fecha < ? ORDER BY fecha, hora_inicio`, [uid, desde, hasta]))[0];

// Informe PDF: todas las actividades del periodo (el controlador filtra por estado para la tabla)
exports.enRango = async (uid, desde, hasta) => (await db.query(
  `SELECT ${F} FROM actividades WHERE usuario_id=? AND fecha BETWEEN ? AND ?
   ORDER BY fecha, hora_inicio IS NULL, hora_inicio, id LIMIT 5000`, [uid, desde, hasta]))[0];

// ---------- resumen / admin / logros ----------
exports.resumen = async (uid) => (await db.query('CALL sp_resumen_usuario(?)', [uid]))[0][0];
exports.todas = async () => (await db.query(
  `SELECT a.titulo,a.categoria,a.duracion_min,DATE_FORMAT(a.fecha,'%Y-%m-%d') AS fecha,u.nombre
   FROM actividades a JOIN usuarios u ON u.id=a.usuario_id ORDER BY a.fecha DESC LIMIT 100`))[0];
exports.historial = async () => (await db.query(
  `SELECT h.accion,h.titulo,h.fecha_cambio,u.nombre FROM historial h
   LEFT JOIN usuarios u ON u.id=h.usuario_id ORDER BY h.id DESC LIMIT 20`))[0];
exports.totales = async () => (await db.query(
  "SELECT COUNT(*) AS actividades, COALESCE(SUM(duracion_min),0) AS minutos FROM actividades WHERE estado='completada'"))[0][0];
exports.logros = async (uid) => {
  await db.query('CALL sp_revisar_logros(?)', [uid]);
  return (await db.query("SELECT l.id,l.nombre,l.descripcion,l.icono,DATE_FORMAT(ul.fecha,'%Y-%m-%d') AS fecha FROM logros l LEFT JOIN usuario_logros ul ON ul.logro_id=l.id AND ul.usuario_id=? ORDER BY l.id", [uid]))[0];
};