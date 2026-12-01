// La zona horaria debe fijarse ANTES de cargar cualquier otro módulo
process.env.TZ = 'America/Bogota';

require('dotenv').config({
    path: require('path').join(__dirname, '.env')
});

if (!process.env.SESSION_SECRET) {
    throw new Error('Falta SESSION_SECRET en el archivo .env');
}

const express = require('express');
const session = require('express-session');
const path = require('path');

const app = express();

app.set('view engine', 'ejs');
app.set('views', path.join(__dirname, 'views'));

app.use(express.urlencoded({ extended: false }));
app.use(express.json());

app.use(express.static(path.join(__dirname, 'public')));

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

// ¿La petición espera JSON? (fetch / API de calendario)
const esApi = req =>
    req.originalUrl.startsWith('/api/') ||
    req.xhr ||
    (req.headers.accept || '').includes('application/json');

// 404
app.use((req, res) => {
    if (esApi(req)) return res.status(404).json({ error: 'No encontrado' });
    res.status(404).render('error', {
        titulo: 'Página no encontrada',
        mensaje: 'La página que buscas no existe.',
        usuario: req.session.usuario || null
    });
});

// Middleware global de errores (siempre al final, con 4 parámetros)
app.use((err, req, res, next) => {
    console.error('Error de aplicación:', err);

    if (res.headersSent) return next(err);

    if (esApi(req)) {
        return res.status(500).json({ error: 'Ocurrió un problema inesperado' });
    }
    res.status(500).render('error', {
        titulo: 'Algo salió mal',
        mensaje: 'Ocurrió un problema inesperado. Intenta nuevamente en unos segundos.',
        usuario: req.session.usuario || null
    });
});

// Última red de seguridad: se registra el fallo en lugar de tumbar en silencio
process.on('unhandledRejection', err => console.error('Promesa sin capturar:', err));
process.on('uncaughtException', err => console.error('Excepción sin capturar:', err));

const PORT = process.env.PORT || 3000;

app.listen(PORT, () => {
    console.log(`Agenda lista en http://localhost:${PORT}`);
});