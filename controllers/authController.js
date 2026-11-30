const bcrypt = require('bcrypt'), Usuario = require('../models/usuarioModel');
exports.verLogin = (req, res) => res.render('login', { error: null });
exports.verRegistro = (req, res) => res.render('registro', { error: null });
exports.login = async (req, res) => {
  const u = await Usuario.buscarPorCorreo(req.body.correo);
  if (!u || !(await bcrypt.compare(req.body.clave, u.clave)))
    return res.render('login', { error: 'Correo o clave incorrectos' });
  req.session.usuario = { id: u.id, nombre: u.nombre, rol: u.rol };
  res.redirect(u.rol === 'admin' ? '/admin' : '/bandeja');
};
exports.registro = async (req, res) => {
  const { nombre, correo, clave } = req.body;
  try {
    await Usuario.crear(nombre, correo, await bcrypt.hash(clave, 10));
    res.redirect('/login');
  } catch (e) {
    res.render('registro', { error: e.code === 'ER_DUP_ENTRY' ? 'Ese correo ya está registrado' : 'No se pudo registrar' });
  }
};
exports.logout = (req, res) => req.session.destroy(() => res.redirect('/login'));
