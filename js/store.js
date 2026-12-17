// Enregistrement du suivi sur le téléphone (localStorage).
// Tout est dans une seule entrée, facile à exporter / importer en JSON.
//
// Structure :
// {
//   version: 1,
//   jours: { "2026-12-17": { exos: { "s0i2": true, ... }, seances: { "0": true },
//                            etirements: true, tibia: 1, epaule: 0, fatigue: 5, note: "...",
//                            charges: { "rowing": 12, "squat": 40 } } },   // poids utilisés (kg)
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

// ---------- Tests physiques ----------
// tests = { "Sprint 10 m": { "0": 1.92, "1": 1.88 }, "Mollets sur une jambe": { "0": { g: 22, d: 25 } } }
// la clé "0".."4" est le numéro de la séance de tests (1re date, 2e date…).

export function resultatsTests() {
  return etat.tests;
}

export function majTest(nom, index, valeur) {
  etat.tests[nom] ||= {};
  if (valeur === null || valeur === undefined) delete etat.tests[nom][index];
  else etat.tests[nom][index] = valeur;
  sauver();
}

// ---------- Réglages ----------

export function reglages() {
  return etat.reglages;
}

export function majReglages(modifier) {
  modifier(etat.reglages);
  sauver();
}

// ---------- Sauvegarde ----------

export function exporterTexte() {
  return JSON.stringify({ application: 'prepa-tennis-2027', exporteLe: new Date().toISOString(), suivi: etat }, null, 1);
}

// Vérifie un fichier de sauvegarde. Renvoie { ok, suivi, message }.
export function lireSauvegarde(texte) {
  let obj;
  try {
    obj = JSON.parse(texte);
  } catch (e) {
    return { ok: false, message: 'Ce fichier n\'est pas un fichier JSON valide.' };
  }
  const s = obj && obj.suivi;
  if (!s || typeof s !== 'object' || typeof s.jours !== 'object' || s.jours === null) {
    return { ok: false, message: 'Ce fichier ne ressemble pas à une sauvegarde de cette application.' };
  }
  return { ok: true, suivi: { ...VIDE(), ...s }, exporteLe: obj.exporteLe };
}

export function remplacerTout(suivi) {
  etat = { ...VIDE(), ...suivi };
  sauver();
}

export function aDesDonnees() {
  return Object.keys(etat.jours).length > 0 || Object.keys(etat.tests).length > 0;
}
