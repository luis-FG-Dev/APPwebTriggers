const db = require('../config/db');
exports.buscarPorCorreo = async (correo) => (await db.query('SELECT * FROM usuarios WHERE correo=?', [correo]))[0][0];
exports.crear = (nombre, correo, clave) =>
  db.query("INSERT INTO usuarios(nombre,correo,clave) VALUES (?,?,?)", [nombre, correo, clave]);
exports.listar = async () => (await db.query(
  `SELECT u.id,u.nombre,u.correo,u.rol,COUNT(a.id) AS actividades
   FROM usuarios u LEFT JOIN actividades a ON a.usuario_id=u.id GROUP BY u.id`))[0];
exports.eliminar = (id) => db.query("DELETE FROM usuarios WHERE id=? AND rol<>'admin'", [id]);
