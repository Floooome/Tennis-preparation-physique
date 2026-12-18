// Point d'entrée : charge le programme, gère la navigation entre écrans.
//
// Adresses (après le #) :
//   #/jour/2027-01-12        → détail d'un jour (l'écran « Aujourd'hui »)
//   #/calendrier/2027-01     → calendrier du mois
//   #/calendrier/semaine/2026-12-21 → calendrier de la semaine (lundi)
//   #/suivi, #/reperes (repères du coach), #/reglages
//   #/questionnaire           → questions pour le plan sur mesure

import { chargerProgramme, premierJour, dernierJour, appliquerRecalages, utiliserPlan } from './programme.js';
import { demanderPersistance, stockageDisponible, reglages, majReglages, aDuSuivi } from './store.js';
import { aujourdhuiISO } from './dates.js';
import { afficherJour } from './ecrans/aujourdhui.js';
import { afficherCalendrier } from './ecrans/calendrier.js';
import { afficherSuivi } from './ecrans/suivi.js';
import { afficherReglages } from './ecrans/reglages.js';
import { afficherReperes } from './ecrans/reperes.js';
import { afficherQuestionnaire } from './ecrans/questionnaire.js';
import { chargerContenuPlan } from './generateur.js';
import { chargerIllustrations, activerVisionneuse } from './illustrations.js';

const racine = document.getElementById('ecran');

function jourParDefaut() {
  const a = aujourdhuiISO();
  if (a < premierJour()) return premierJour();
  if (a > dernierJour()) return dernierJour();
  return a;
}

function router() {
  const [, ecran = 'jour', param, param2] = location.hash.split('/');

  switch (ecran) {
    case 'calendrier':
      afficherCalendrier(racine, param, param2);
      break;
    case 'suivi':
      afficherSuivi(racine);
      break;
    case 'questionnaire':
      afficherQuestionnaire(racine, param);
      break;
    case 'reperes':
      afficherReperes(racine);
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
    await Promise.all([chargerProgramme(), chargerIllustrations(), chargerContenuPlan()]);
    if (reglages().choixPlan === 'sur-mesure' && reglages().plan) {
      // Anciens plans : on retire les jours d'avant la création qui n'ont jamais été cochés
      // (le plan commençait la veille avec un jour du programme du coach).
      const plan = reglages().plan;
      let i = 0;
      while (i < plan.jours.length && plan.jours[i].date < plan.cree && !aDuSuivi(plan.jours[i].date)) i++;
      if (i > 0) majReglages((g) => { g.plan.jours = g.plan.jours.slice(i); });
      utiliserPlan(reglages().plan);
    }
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
  window.addEventListener('hashchange', () => {
    router();
    window.scrollTo(0, 0);
  });
  // Premier lancement : on commence par le questionnaire.
  if (!reglages().choixPlan) history.replaceState(null, '', '#/questionnaire/debut');
  router();
}

// Fonctionnement hors connexion (service worker).
if ('serviceWorker' in navigator && location.protocol !== 'file:') {
  window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
}

demarrer();
