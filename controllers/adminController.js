const Usuario = require('../models/usuarioModel'), Act = require('../models/actividadModel');
exports.panel = async (req, res) => res.render('admin', {
  usuarios: await Usuario.listar(), actividades: await Act.todas(), historial: await Act.historial(), totales: await Act.totales() });
exports.eliminarUsuario = async (req, res) => { await Usuario.eliminar(req.params.id); res.redirect('/admin'); };
