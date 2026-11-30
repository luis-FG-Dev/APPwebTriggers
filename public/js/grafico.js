const c = document.getElementById('grafico');
window.graf = () => {
  if (!c) return; if (window.ch) ch.destroy();
  const s = getComputedStyle(document.documentElement);
  Chart.defaults.color = s.getPropertyValue('--suave').trim();
  window.ch = new Chart(c, { type: 'bar', data: { labels: JSON.parse(c.dataset.etiquetas),
    datasets: [{ data: JSON.parse(c.dataset.valores), backgroundColor: s.getPropertyValue('--acento').trim(), borderRadius: 8 }] },
    options: { plugins: { legend: { display: false } }, animation: { duration: 1400 } } });
};
graf();
