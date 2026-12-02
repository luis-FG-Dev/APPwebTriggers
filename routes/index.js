const r = require('express').Router();

const { requiereLogin, requiereAdmin, requiereLoginApi } = require('../middleware/auth');
const asyncHandler = require('../middleware/asyncHandler');

const auth = require('../controllers/authController');
const act = require('../controllers/actividadController');
const adm = require('../controllers/adminController');
const inf = require('../controllers/informeController');

// ==================================================
// RUTAS PÚBLICAS
// ==================================================

r.get('/', (req, res) => {
    res.redirect(req.session.usuario ? '/bandeja' : '/login');
});

// Autenticación
r.get('/login', auth.verLogin);
r.post('/login', asyncHandler(auth.login));

r.get('/registro', auth.verRegistro);
r.post('/registro', asyncHandler(auth.registro));

r.get('/salir', auth.logout);

// ==================================================
// RUTAS DE USUARIO
// ==================================================

// Bandeja principal
r.get(
    '/bandeja',
    requiereLogin,
    (req, res, next) => {
        if (req.session.usuario.rol === 'admin') {
            return res.redirect('/admin');
        }
        next();
    },
    asyncHandler(act.bandeja)
);

// Crear actividades
r.get('/actividades/nueva', requiereLogin, asyncHandler(act.nuevo));
r.post('/actividades', requiereLogin, asyncHandler(act.crear));

// Editar actividades
r.get('/actividades/:id/editar', requiereLogin, asyncHandler(act.editar));
r.post('/actividades/:id/editar', requiereLogin, asyncHandler(act.actualizar));

// Completar con un clic (acepta formulario normal o fetch con Accept: application/json)
r.post('/actividades/:id/completar', requiereLogin, asyncHandler(act.completar));

// Eliminar actividades
r.post('/actividades/:id/eliminar', requiereLogin, asyncHandler(act.eliminar));

// Listado general
r.get('/actividades', requiereLogin, asyncHandler(act.lista));

// Logros
r.get('/logros', requiereLogin, asyncHandler(act.logros));

// ==================================================
// CALENDARIO + API JSON
// ==================================================

r.get('/calendario', requiereLogin, asyncHandler(act.calendario));
r.get('/api/actividades', requiereLoginApi, asyncHandler(act.apiActividades));
r.patch('/api/actividades/:id/mover', requiereLoginApi, asyncHandler(act.moverActividad));

// ==================================================
// INFORMES
// ==================================================

r.get('/informe', requiereLogin, inf.vista);
r.get('/informe/pdf', requiereLogin, asyncHandler(inf.descargar));

// ==================================================
// ADMINISTRACIÓN
// ==================================================

r.get('/admin', requiereAdmin, asyncHandler(adm.panel));
r.post('/admin/usuarios/:id/eliminar', requiereAdmin, asyncHandler(adm.eliminarUsuario));

module.exports = r;