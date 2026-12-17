// Point d'entrée : charge le programme, gère la navigation entre écrans.
//
// Adresses (après le #) :
//   #/jour/2027-01-12        → détail d'un jour (l'écran « Aujourd'hui »)
//   #/calendrier/2027-01     → calendrier du mois
//   #/routines/tibia/guide   → fiches et séance guidée
//   #/suivi, #/reglages

import { chargerProgramme, premierJour, dernierJour, appliquerRecalages, jourDuProgramme } from './programme.js';
import { demanderPersistance, stockageDisponible, reglages } from './store.js';
import { aujourdhuiISO } from './dates.js';
import { afficherJour } from './ecrans/aujourdhui.js';
import { afficherCalendrier } from './ecrans/calendrier.js';
import { afficherRoutines } from './ecrans/routines.js';
import { afficherSuivi } from './ecrans/suivi.js';
import { afficherReglages } from './ecrans/reglages.js';
import { chargerIllustrations, activerVisionneuse } from './illustrations.js';
import { chargerCharges, activerAideCharges } from './charges.js';

const racine = document.getElementById('ecran');

function jourParDefaut() {
  const a = aujourdhuiISO();
  if (a < premierJour()) return premierJour();
  if (a > dernierJour()) return dernierJour();
  return a;
}

let nettoyer = null; // arrête un minuteur en cours quand on change d'écran

function router() {
  const [, ecran = 'jour', param, mode] = location.hash.split('/');
  if (nettoyer) nettoyer();
  nettoyer = null;

  switch (ecran) {
    case 'calendrier':
      afficherCalendrier(racine, param);
      break;
    case 'routines':
      nettoyer = afficherRoutines(racine, param, mode);
      break;
    case 'suivi':
      afficherSuivi(racine);
      break;
    case 'reglages':
      afficherReglages(racine);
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
    await Promise.all([chargerProgramme(), chargerIllustrations(), chargerCharges()]);
    appliquerRecalages(reglages().recalages);
  } catch (e) {
    afficherErreur(e);
    return;
  }
  if (!stockageDisponible()) {
    document.getElementById('alerte-stockage').hidden = false;
  }
  demanderPersistance();
  activerVisionneuse();
  activerAideCharges((iso) => Boolean(jourDuProgramme(iso)?.semaine_allegee));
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
