// Point d'entrée : charge le programme, gère la navigation entre écrans.
//
// Adresses (après le #) :
//   #/jour/2027-01-12        → détail d'un jour (l'écran « Aujourd'hui »)
//   #/calendrier/2027-01     → calendrier du mois
//   #/routines, #/suivi, #/reglages → à venir

import { chargerProgramme, premierJour, dernierJour } from './programme.js';
import { demanderPersistance, stockageDisponible } from './store.js';
import { aujourdhuiISO } from './dates.js';
import { afficherJour } from './ecrans/aujourdhui.js';
import { afficherCalendrier } from './ecrans/calendrier.js';

const racine = document.getElementById('ecran');

function jourParDefaut() {
  const a = aujourdhuiISO();
  if (a < premierJour()) return premierJour();
  if (a > dernierJour()) return dernierJour();
  return a;
}

function bientot(nom) {
  racine.innerHTML = `
    <section class="carte vide">
      <h1>${nom}</h1>
      <p>Cet écran arrive dans la prochaine étape.</p>
    </section>`;
}

function router() {
  const [, ecran = 'jour', param] = location.hash.split('/');

  switch (ecran) {
    case 'calendrier':
      afficherCalendrier(racine, param);
      break;
    case 'routines':
      bientot('Routines');
      break;
    case 'suivi':
      bientot('Suivi');
      break;
    case 'reglages':
      bientot('Réglages');
      break;
    default: {
      const iso = param && /^\d{4}-\d{2}-\d{2}$/.test(param) ? param : jourParDefaut();
      afficherJour(racine, iso);
    }
  }

  document.querySelectorAll('.barre-nav a').forEach((a) => {
    a.classList.toggle('actif', a.dataset.onglet === (ecran || 'jour'));
  });
}

function afficherErreur(e) {
  racine.innerHTML = `
    <section class="carte vide">
      <h1>Oups</h1>
      <p>Le programme n'a pas pu être chargé. Vérifiez la connexion puis rechargez la page.</p>
      <p class="aide">${String(e.message || e)}</p>
    </section>`;
}

async function demarrer() {
  try {
    await chargerProgramme();
  } catch (e) {
    afficherErreur(e);
    return;
  }
  if (!stockageDisponible()) {
    document.getElementById('alerte-stockage').hidden = false;
  }
  demanderPersistance();
  window.addEventListener('hashchange', () => {
    router();
    window.scrollTo(0, 0);
  });
  router();
}

// Fonctionnement hors connexion (service worker).
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

demarrer();
