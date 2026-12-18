// Service worker : garde une copie de l'application sur le téléphone pour l'utiliser sans réseau.
// Stratégie : on répond tout de suite avec la copie enregistrée, puis on la met à jour
// en arrière-plan quand le réseau est là (la nouvelle version s'affiche au lancement suivant).
//
// Après avoir ajouté un fichier à l'application, ajoutez-le à la liste FICHIERS
// et augmentez le numéro de VERSION.

const VERSION = 'v10';
const CACHE = `prepa-tennis-${VERSION}`;
const FICHIERS = [
  './',
  'index.html',
  'css/style.css',
  'manifest.webmanifest',
  'data/programme-tennis-2027.json',
  'data/illustrations.json',
  'js/app.js',
  'js/bilan.js',
  'js/dates.js',
  'js/programme.js',
  'js/store.js',
  'js/ui.js',
  'js/ecrans/aujourdhui.js',
  'js/ecrans/calendrier.js',
  'js/ecrans/suivi.js',
  'js/ecrans/reglages.js',
  'js/ecrans/reperes.js',
  'js/ecrans/questionnaire.js',
  'js/generateur.js',
  'data/plan-sur-mesure.json',
  'js/illustrations.js',
  'js/duree.js',
  'icons/icone.svg',
  'icons/icone-180.png',
  'icons/icone-192.png',
  'icons/icone-512.png',
];

// Les images des exercices sont listées dans data/illustrations.json : on les garde aussi.
async function imagesDesExercices() {
  try {
    const rep = await fetch('data/illustrations.json');
    const d = await rep.json();
    return [...new Set(Object.values(d.catalogue).flatMap((i) => i.images))];
  } catch (e) {
    return [];
  }
}

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(FICHIERS);
    await cache.addAll(await imagesDesExercices());
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((cles) => Promise.all(cles.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(
    caches.open(CACHE).then(async (cache) => {
      const enCache = await cache.match(e.request, { ignoreSearch: true });
      const reseau = fetch(e.request)
        .then((rep) => {
          if (rep.ok) cache.put(e.request, rep.clone());
          return rep;
        })
        .catch(() => enCache);
      return enCache || reseau;
    }),
  );
});
