const PDF = require('pdfkit'), Act = require('../models/actividadModel');
exports.descargar = async (req, res) => {
  const u = req.session.usuario, filas = await Act.listar(u.id), resumen = await Act.resumen(u.id);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', 'attachment; filename=informe.pdf');
  const doc = new PDF({ margin: 50 }); doc.pipe(res);
  doc.fontSize(20).text('Informe de actividades'); doc.fontSize(12).text(u.nombre).moveDown();
  doc.fontSize(14).text('Resumen por categoría');
  resumen.forEach(r => doc.fontSize(11).text(`${r.categoria}: ${r.total} actividades, ${r.minutos} min`));
  doc.moveDown().fontSize(14).text('Detalle');
  filas.forEach(a => doc.fontSize(11).text(`${a.fecha} | ${a.titulo} | ${a.categoria} | ${a.duracion_min} min`));
  doc.end();
};
