// Crea el administrador: node seed.js
const bcrypt = require('bcrypt'), db = require('./config/db');
(async () => {
  const clave = await bcrypt.hash('admin123', 10);
  await db.query("INSERT IGNORE INTO usuarios(nombre,correo,clave,rol) VALUES ('Administrador','admin@agenda.com',?,'admin')", [clave]);
  console.log('Admin listo -> admin@agenda.com / admin123');
  process.exit();
})();
