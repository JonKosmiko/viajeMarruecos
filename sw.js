const CACHE_NAME = 'albania-v5.1'; // Incrementado
const ASSETS = [
  './',
  './index.html',
  './css/estilos.css',
  './js/main.js',
  './fuentes/SpecialElite-Regular.ttf',
  "./fuentes/Konstruktor.otf",
  'https://cdn.jsdelivr.net/npm/sortablejs@1.15.0/Sortable.min.js'
];

// Instalación
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      // Usamos un loop o intentamos cachear uno a uno para que si falta 
      // un archivo (ej. una fuente), no falle el cacheo de todo lo demás.
      return cache.addAll(ASSETS).catch(err => console.warn("Fallo al cachear algunos archivos", err));
    })
  );
  self.skipWaiting();
});

// Activación
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

// Estrategia: Network First (Red primero, si falla, Caché)
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Ignorar Firebase y Chrome Extensions
  if (
    url.hostname.includes('firestore.googleapis.com') || 
    url.hostname.includes('firebaseio.com') ||
    url.protocol === 'chrome-extension:'
  ) {
    return; 
  }

  event.respondWith(
    fetch(event.request)
      .then((response) => {
        // Si la respuesta es válida, la devolvemos
        if (response && response.status === 200) {
          return response;
        }
        return response;
      })
      .catch(async () => {
        // Si estamos offline o la red falla
        const cachedResponse = await caches.match(event.request);
        if (cachedResponse) return cachedResponse;

        // Si es una navegación (página principal) y no hay caché, devolvemos el index
        if (event.request.mode === 'navigate') {
          return caches.match('./index.html');
        }
      })
  );
});