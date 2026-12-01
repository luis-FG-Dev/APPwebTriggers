require('dotenv').config({ path: require('path').join(__dirname, '..', '.env') });

const mysql = require('mysql2/promise');

// Sin valores por defecto "inseguros": si falta algo, se avisa al arrancar.
const faltan = ['DB_HOST', 'DB_USER', 'DB_NAME'].filter(k => !process.env[k]);
if (faltan.length) {
    throw new Error(`Faltan variables en .env: ${faltan.join(', ')}`);
}

const pool = mysql.createPool({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT) || 3306,
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD ?? '',   // vacío es válido en local
    database: process.env.DB_NAME,
    dateStrings: true,
    waitForConnections: true,
    connectionLimit: 10,
    queueLimit: 0
});

// CURDATE() dentro de triggers y procedimientos debe ser el de Colombia
// (UTC-5 todo el año, sin horario de verano), no el del servidor MySQL.
pool.pool.on('connection', conn => conn.query("SET time_zone = '-05:00'"));

module.exports = pool;
