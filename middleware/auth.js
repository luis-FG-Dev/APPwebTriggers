exports.requiereLogin = (req, res, next) => req.session.usuario ? next() : res.redirect('/login');
exports.requiereAdmin = (req, res, next) =>
  req.session.usuario && req.session.usuario.rol === 'admin' ? next() : res.redirect('/login');
