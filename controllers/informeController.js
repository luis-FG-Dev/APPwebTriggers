const PDF = require('pdfkit');
const Act = require('../models/actividadModel');
const { hoy, sumarDias, fechaValida } = require('../utils/fechas');

const ESTADOS = ['todos', 'pendiente', 'completada', 'cancelada'];
const dmy = f => f.split('-').reverse().join('/');

// Lee ?desde=&hasta=&estado= ; sin parámetros usa los últimos 30 días
function leerFiltros(q) {
  const def = { desde: sumarDias(hoy(), -29), hasta: hoy(), estado: 'todos' };
  const f = { desde: q.desde || def.desde, hasta: q.hasta || def.hasta, estado: ESTADOS.includes(q.estado) ? q.estado : 'todos' };
  if (!fechaValida(f.desde) || !fechaValida(f.hasta)) return { f: def, error: 'Las fechas no son válidas.' };
  if (f.desde > f.hasta) return { f, error: 'La fecha "desde" no puede ser posterior a "hasta".' };
  return { f, error: null };
}

// Pantalla con los filtros
exports.vista = (req, res) => {
  const { f, error } = leerFiltros(req.query);
  res.render('informe', { f, error, hoyISO: hoy() });
};

// Tasa de cumplimiento = completadas / (completadas + atrasadas). Lo programado a futuro no penaliza.
function resumir(filas) {
  const hoyISO = hoy();
  const r = { total: filas.length, completadas: 0, atrasadas: 0, programadas: 0, canceladas: 0, minutos: 0, porCat: {} };
  filas.forEach(a => {
    if (a.estado === 'completada') { r.completadas++; r.minutos += a.duracion_min; r.porCat[a.categoria] = (r.porCat[a.categoria] || 0) + a.duracion_min; }
    else if (a.estado === 'cancelada') r.canceladas++;
    else if (a.fecha < hoyISO) r.atrasadas++;
    else r.programadas++;
  });
  const exigibles = r.completadas + r.atrasadas;
  r.tasa = exigibles ? Math.round(r.completadas / exigibles * 100) : null;
  const top = Object.entries(r.porCat).sort((a, b) => b[1] - a[1])[0];
  r.topCat = top ? { nombre: top[0], min: top[1] } : null;
  return r;
}

exports.descargar = async (req, res) => {
  const { f, error } = leerFiltros(req.query);
  if (error) return res.status(400).render('informe', { f, error, hoyISO: hoy() });

  const u = req.session.usuario, hoyISO = hoy();
  const todas = await Act.enRango(u.id, f.desde, f.hasta);
  const R = resumir(todas);
  const filas = f.estado === 'todos' ? todas : todas.filter(a => a.estado === f.estado);

  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `attachment; filename="informe-${f.desde}_${f.hasta}.pdf"`);

  // ---------- diseño ----------
  const L = 50, W = 495, PIE = 60;
  const C = { acento: '#5b3fd1', texto: '#241f3a', suave: '#6b6785', borde: '#c9c4e0', zebra: '#f4f2fb',
              ok: '#16a34a', mal: '#dc2626', aviso: '#d97706' };
  const doc = new PDF({ size: 'A4', margin: L, bufferPages: true, info: { Title: 'Informe de actividades', Author: u.nombre } });
  doc.pipe(res);

  // Encabezado
  doc.rect(0, 0, doc.page.width, 92).fill(C.acento);
  doc.fillColor('#fff').font('Helvetica-Bold').fontSize(22).text('Informe de actividades', L, 26, { lineBreak: false });
  doc.font('Helvetica').fontSize(10)
     .text(`${u.nombre}   |   Periodo: ${dmy(f.desde)} al ${dmy(f.hasta)}   |   Filtro: ${f.estado === 'todos' ? 'todos los estados' : f.estado + 's'}`, L, 60, { lineBreak: false });

  // Resumen ejecutivo
  let y = 116;
  doc.fillColor(C.texto).font('Helvetica-Bold').fontSize(14).text('Resumen ejecutivo', L, y, { lineBreak: false });
  y += 26;
  const kpis = [
    ['Cumplimiento', R.tasa === null ? 'N/A' : R.tasa + '%', R.tasa === null ? C.suave : R.tasa >= 70 ? C.ok : R.tasa >= 40 ? C.aviso : C.mal],
    ['Completadas', String(R.completadas), C.ok],
    ['Atrasadas', String(R.atrasadas), R.atrasadas ? C.mal : C.suave],
    ['Programadas', String(R.programadas), C.acento]
  ];
  const kw = (W - 30) / 4;
  kpis.forEach(([etq, val, col], i) => {
    const x = L + i * (kw + 10);
    doc.roundedRect(x, y, kw, 62, 8).lineWidth(1).stroke(C.borde);
    doc.fillColor(C.suave).font('Helvetica').fontSize(9).text(etq, x + 10, y + 10, { width: kw - 20, lineBreak: false });
    doc.fillColor(col).font('Helvetica-Bold').fontSize(24).text(val, x + 10, y + 26, { width: kw - 20, lineBreak: false });
  });
  y += 76;

  // Barra de cumplimiento
  doc.roundedRect(L, y, W, 10, 5).fill(C.zebra);
  if (R.tasa) doc.roundedRect(L, y, Math.max(10, W * R.tasa / 100), 10, 5).fill(C.acento);
  y += 22;
  doc.fillColor(C.texto).font('Helvetica').fontSize(10);
  const lineas = [
    `Total de actividades en el periodo: ${R.total}   |   Canceladas: ${R.canceladas}`,
    `Tiempo completado: ${R.minutos} min (${(R.minutos / 60).toFixed(1)} h)` + (R.topCat ? `   |   Categoría con más tiempo: ${R.topCat.nombre} (${R.topCat.min} min)` : ''),
    'Cumplimiento = completadas / (completadas + atrasadas). Lo programado a futuro no se penaliza.'
  ];
  lineas.forEach((t, i) => { doc.fillColor(i === 2 ? C.suave : C.texto).fontSize(i === 2 ? 8 : 10).text(t, L, y, { lineBreak: false }); y += i === 2 ? 14 : 16; });
  y += 14;

  // Tabla con bordes
  const cols = [
    { h: 'Fecha', w: 62 }, { h: 'Hora', w: 40 }, { h: 'Actividad', w: 165 }, { h: 'Categoría', w: 62 },
    { h: 'Min', w: 36 }, { h: 'Prioridad', w: 58 }, { h: 'Estado', w: 72 }
  ];
  const cabeceraTabla = () => {
    let x = L;
    cols.forEach(c => {
      doc.rect(x, y, c.w, 22).fillAndStroke(C.acento, C.acento);
      doc.fillColor('#fff').font('Helvetica-Bold').fontSize(9).text(c.h, x + 5, y + 7, { width: c.w - 10, lineBreak: false });
      x += c.w;
    });
    y += 22;
  };

  doc.fillColor(C.texto).font('Helvetica-Bold').fontSize(14).text('Detalle de actividades', L, y, { lineBreak: false });
  y += 24;
  if (!filas.length) {
    doc.fillColor(C.suave).font('Helvetica').fontSize(11).text('No hay actividades en este periodo con el filtro seleccionado.', L, y, { lineBreak: false });
  } else {
    cabeceraTabla();
    filas.forEach((a, idx) => {
      const atrasada = a.estado === 'pendiente' && a.fecha < hoyISO;
      const estadoTxt = atrasada ? 'Atrasada' : a.estado.charAt(0).toUpperCase() + a.estado.slice(1);
      const estadoCol = a.estado === 'completada' ? C.ok : atrasada ? C.mal : a.estado === 'cancelada' ? C.suave : C.aviso;
      const celdas = [dmy(a.fecha), a.hora_inicio || '-', a.titulo, a.categoria, String(a.duracion_min), a.prioridad, estadoTxt];

      doc.font('Helvetica').fontSize(9);
      const alto = Math.max(20, doc.heightOfString(a.titulo, { width: cols[2].w - 10 }) + 10);
      if (y + alto > doc.page.height - PIE) { doc.addPage(); y = L; cabeceraTabla(); }

      let x = L;
      celdas.forEach((t, i) => {
        doc.rect(x, y, cols[i].w, alto).fillAndStroke(idx % 2 ? C.zebra : '#ffffff', C.borde);
        doc.fillColor(i === 6 ? estadoCol : C.texto).font(i === 6 ? 'Helvetica-Bold' : 'Helvetica').fontSize(9)
           .text(t, x + 5, y + 5, { width: cols[i].w - 10, lineBreak: i === 2 });
        x += cols[i].w;
      });
      y += alto;
    });
  }

  // Pie de página en todas las hojas
  const generado = new Intl.DateTimeFormat('es-CO', { timeZone: 'America/Bogota', dateStyle: 'medium', timeStyle: 'short' }).format(new Date());
  const { start, count } = doc.bufferedPageRange();
  for (let i = start; i < start + count; i++) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0;            // evita que el pie provoque una página nueva
    doc.fillColor(C.suave).font('Helvetica').fontSize(8)
       .text(`Generado el ${generado}`, L, doc.page.height - 38, { width: W / 2, lineBreak: false })
       .text(`Página ${i + 1} de ${count}`, L + W / 2, doc.page.height - 38, { width: W / 2, align: 'right', lineBreak: false });
  }
  doc.end();
};