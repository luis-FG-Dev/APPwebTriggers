exports.requiereLogin = (req, res, next) => req.session.usuario ? next() : res.redirect('/login');
exports.requiereAdmin = (req, res, next) =>
  req.session.usuario && req.session.usuario.rol === 'admin' ? next() : res.redirect('/login');

// Para /api/*: un fetch no debe recibir el HTML del login, sino un 401 en JSON
exports.requiereLoginApi = (req, res, next) =>
  req.session.usuario ? next() : res.status(401).json({ error: 'Sesión expirada. Inicia sesión de nuevo.' });