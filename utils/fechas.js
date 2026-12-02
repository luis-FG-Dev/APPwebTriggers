// Fechas siempre en America/Bogota, sin depender de la zona del servidor.
const TZ = 'America/Bogota';

const fmt = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ, year: 'numeric', month: '2-digit', day: '2-digit'
});

// Date -> 'YYYY-MM-DD' (día de Bogotá)
const fechaISO = (d = new Date()) => fmt.format(d);

const hoy = () => fechaISO();

// Suma días a un 'YYYY-MM-DD' sin pasar por zonas horarias (usa UTC puro)
const sumarDias = (iso, n) => {
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(Date.UTC(y, m - 1, d + n)).toISOString().slice(0, 10);
};

// 'YYYY-MM-DD' + 'HH:MM' + minutos -> 'YYYY-MM-DDTHH:MM:SS' (para el fin de un evento)
const sumarMinutos = (fecha, hora, min) => {
    const [y, m, d] = fecha.split('-').map(Number);
    const [h, mi] = hora.split(':').map(Number);
    return new Date(Date.UTC(y, m - 1, d, h, mi + min)).toISOString().slice(0, 19);
};

// 'YYYY-MM-DD' real (rechaza 2026-02-31)
const fechaValida = (f) => {
    if (!/^\d{4}-\d{2}-\d{2}$/.test(f || '')) return false;
    const d = new Date(f + 'T00:00:00Z');
    return !isNaN(d) && d.toISOString().slice(0, 10) === f;
};

module.exports = { TZ, fechaISO, hoy, sumarDias, sumarMinutos, fechaValida };