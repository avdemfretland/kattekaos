/// <reference lib="webworker" />
// Service worker: lagrar heile spelet på eininga, så det verkar utan nett.
// Lista over filer og versjonen blir sette inn av vite.config.ts ved bygging.

declare const FILER: string[];
declare const VERSJON: string;

const sw = self as unknown as ServiceWorkerGlobalScope;
const LAGER = `skyvepuslespel-${VERSJON}`;

sw.addEventListener('install', (e) => {
  e.waitUntil(
    caches
      .open(LAGER)
      .then((c) => c.addAll(FILER))
      .then(() => sw.skipWaiting()),
  );
});

sw.addEventListener('activate', (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((namn) => Promise.all(namn.filter((n) => n.startsWith('skyvepuslespel-') && n !== LAGER).map((n) => caches.delete(n))))
      .then(() => sw.clients.claim()),
  );
});

sw.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== sw.location.origin) return;
  if (req.mode === 'navigate') {
    // Sida sjølv: prøv nettet først, så ein ny versjon kjem fram, men fall tilbake til lageret
    e.respondWith(
      fetch(req)
        .then((svar) => {
          const kopi = svar.clone();
          void caches.open(LAGER).then((c) => c.put('./', kopi));
          return svar;
        })
        .catch(async () => (await caches.match('./', { ignoreVary: true })) ?? (await caches.match('./index.html', { ignoreVary: true })) ?? Response.error()),
    );
    return;
  }
  // Filene har hash i namnet og endrar seg aldri: lageret først
  // (ignoreVary: modulskript blir henta med Origin-header, men lagra utan)
  e.respondWith(caches.match(req, { ignoreVary: true }).then((treff) => treff ?? fetch(req)));
});

export {};
