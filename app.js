require('dotenv').config();

const express = require('express');
const session = require('express-session');
const path = require('path');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: false }));
app.use(express.json());

app.use(express.static(path.join(__dirname, 'public')));

// Zona horaria de la aplicación
process.env.TZ = 'America/Bogota';

// Sesiones
app.use(session({
    secret: process.env.SESSION_SECRET,
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true,
        secure: false, // true cuando se configure HTTPS
        sameSite: 'lax',
        maxAge: 1000 * 60 * 60 * 8 // 8 horas
    }
}));

app.use((req, res, next) => {
    res.locals.usuario = req.session.usuario || null;
    next();
});

// Rutas
app.use('/', require('./routes/index'));

// 404
app.use((req, res) => {
    res.status(404).render('error', {
        titulo: 'Página no encontrada',
        mensaje: 'La página que buscas no existe.'
    });
});

// Middleware global de errores
app.use((err, req, res, next) => {
    console.error('Error de aplicación:', err);

    if (res.headersSent) {
        return next(err);
    }

    res.status(500).render('error', {
        titulo: 'Error interno',
        mensaje: 'Ocurrió un problema inesperado. Intenta nuevamente.'
    });
});

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Agenda lista en http://localhost:${PORT}`);
});
