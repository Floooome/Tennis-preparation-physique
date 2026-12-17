// Enregistrement du suivi sur le téléphone (localStorage).
// Tout est dans une seule entrée, facile à exporter / importer en JSON.
//
// Structure :
// {
//   version: 1,
//   jours: { "2026-12-17": { exos: { "s0i2": true, ... }, seances: { "0": true },
//                            etirements: true, tibia: 1, epaule: 0, fatigue: 5, note: "..." } },
//   tests: {},      // résultats des tests physiques (écran Suivi, à venir)
//   reglages: {}    // date du match, etc. (écran Réglages, à venir)
// }

const CLE = 'tennis2027.suivi';
const VIDE = () => ({ version: 1, jours: {}, tests: {}, reglages: {} });

let etat = VIDE();
let stockageOK = true;

try {
  const brut = localStorage.getItem(CLE);
  if (brut) etat = { ...VIDE(), ...JSON.parse(brut) };
} catch (e) {
  stockageOK = false;
  console.error('Lecture du suivi impossible', e);
}

function sauver() {
  try {
    localStorage.setItem(CLE, JSON.stringify(etat));
    stockageOK = true;
  } catch (e) {
    stockageOK = false;
    console.error('Enregistrement impossible', e);
  }
}

export function stockageDisponible() {
  return stockageOK;
}

export function suiviJour(iso) {
  return etat.jours[iso] || {};
}

// Modifie le suivi d'un jour puis enregistre immédiatement.
export function majJour(iso, modifier) {
  const j = etat.jours[iso] || (etat.jours[iso] = {});
  j.exos ||= {};
  j.seances ||= {};
  modifier(j);
  sauver();
}

export function toutLeSuivi() {
  return etat;
}

// Demande au navigateur de ne pas effacer nos données quand l'espace manque.
export async function demanderPersistance() {
  try {
    if (navigator.storage && navigator.storage.persist) {
      return await navigator.storage.persist();
    }
  } catch (e) { /* sans importance */ }
  return false;
}
