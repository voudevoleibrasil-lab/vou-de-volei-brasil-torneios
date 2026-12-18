/*
 * Direitos: © Antero Consultoria e Registro de Marcas. Todos os direitos reservados.
 *
 * Guarda uma cópia dos arquivos do próprio app para abrir rápido e funcionar com internet fraca.
 * Os dados do servidor (Apps Script) nunca ficam aqui: vêm sempre da rede.
 */
const CACHE_NAME = 'vdvb-torneios-v27';
const FILES = ['./', 'index.html', 'manifest.webmanifest', 'css/app.css', 'js/config.js', 'js/contact.js', 'js/platform.js', 'js/tailwind.config.js', 'js/sports.js', 'js/engine.js', 'js/live.js', 'js/report.js', 'js/scout.js', 'js/certificate.js', 'js/flyer.js', 'js/vendor/jspdf.umd.min.js', 'js/vendor/jspdf.plugin.autotable.min.js', 'js/pricing.js', 'js/api.js', 'js/media.js', 'js/carousel.js', 'js/drawshow.js', 'js/store.js', 'js/app.js', 'js/ui/helpers.js', 'js/ui/views-site.js', 'js/ui/views-tournament.js', 'js/ui/views-live.js', 'js/ui/views-media.js', 'js/ui/views-registration.js', 'js/ui/views-certificates.js', 'assets/img/logo.jpg', 'assets/img/logo-square.jpg'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(FILES)).catch(() => {}));
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// Rede primeiro, sem usar o cache HTTP do navegador: uma atualização publicada aparece logo;
// a cópia só é usada sem internet.
self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(
    fetch(request, { cache: 'no-cache' }).then((response) => {
      if (response.ok) { const copy = response.clone(); caches.open(CACHE_NAME).then((c) => c.put(request, copy)); }
      return response;
    }).catch(() => caches.match(request, { ignoreSearch: true }).then((cached) => cached || caches.match('index.html')))
  );
});
