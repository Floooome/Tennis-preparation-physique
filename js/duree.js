// Durée d'une séance, affichée dans l'en-tête de la carte (« ≈ 45 min »).
// Le programme ne donne pas toujours la durée : quand elle n'est pas écrite (« 30 min »),
// on l'estime à partir des séries (« 3×12 ») avec les repères ci-dessous.

import { routine } from './programme.js';

const MIN_PAR_SERIE = 1.5;        // une série + la récupération
const MIN_PAR_SERIE_LOURDE = 2.5; // 8 répétitions ou moins : plus de récupération
const SERIES_PAR_DEFAUT = 3;      // exercice sans nombre de séries (ex. « Squat gobelet »)
const MIN_PAR_REPETITION_COURSE = 0.75; // « Navettes ×6 », « 6 accélérations »

const nombre = (t) => Number(String(t).replace(',', '.'));

// Durée d'un exercice en minutes : [min, max], ou null si on ne sait pas (ex. tennis au club).
function dureeExercice(texte, bloc, series) {
  const t = texte.toLowerCase();

  // « 6 × 3 min soutenu / 1 min 30 lent », « 10 × 15 s vite / 15 s lent »
  const fr = t.match(/(\d+)\s*×\s*(\d+)\s*(min|s)\b[^/]*\/\s*(\d+)\s*(min|s)?(?:\s*(\d+))?/);
  if (fr) {
    const enMin = (v, u) => (u === 's' ? v / 60 : v);
    const effort = enMin(nombre(fr[2]), fr[3]);
    let recup = enMin(nombre(fr[4]), fr[5] || fr[3]);
    if (fr[5] === 'min' && fr[6]) recup += nombre(fr[6]) / 60; // « 1 min 30 »
    const total = nombre(fr[1]) * (effort + recup);
    return [total, total];
  }

  // « 30 min », « 30–40 min » (mais pas un rythme « 2 min / 1 min »)
  if (!/\d+\s*min\s*\/\s*\d+\s*min/.test(t)) {
    const m = t.match(/(\d+)(?:\s*[–-]\s*(\d+))?\s*min\b/);
    if (m) return [nombre(m[1]), nombre(m[2] || m[1])];
  }

  // « 3×12 », « 4×6–8 », « 3×30 s », « 4×max », « 4×6/côté »
  const s = t.match(/(\d+)\s*×\s*(\d+|max)(?:\s*[–-]\s*(\d+))?\s*(s\b)?(\/côté)?/);
  if (s) {
    const n = series || nombre(s[1]);
    const reps = s[2] === 'max' ? 10 : nombre(s[3] || s[2]);
    let parSerie = s[4] ? 1 : reps <= 8 ? MIN_PAR_SERIE_LOURDE : MIN_PAR_SERIE;
    if (s[5]) parSerie *= 1.5;
    return [n * parSerie, n * parSerie];
  }

  // « Navettes ×6 », « Sprints 5 et 10 m ×8 », « 6 accélérations »
  const r = t.match(/×\s*(\d+)\s*$/) || t.match(/^(\d+)\s+accélérations/);
  if (r) {
    const total = nombre(r[1]) * MIN_PAR_REPETITION_COURSE;
    return [total, total];
  }

  if (/tennis|repos|championnat/.test(t)) return null;

  // exercice de renforcement sans nombre de séries : « 3 séries » écrit, ou 3 par défaut
  // « Force d'entretien (squat, soulevé jambes tendues 3 séries) » = 2 exercices
  const ns = t.match(/(\d+)\s*séries/);
  const parenthese = t.match(/\(([^)]*)\)/);
  const nbExos = parenthese ? parenthese[1].split(',').length : 1;
  const total = nbExos * (series || (ns ? nombre(ns[1]) : SERIES_PAR_DEFAUT)) * MIN_PAR_SERIE;
  return [total, total];
}

function dureeRoutine(cle, bloc, series) {
  const r = routine(cle, bloc);
  if (!r) return null;
  if (r.duree) return [r.duree, r.duree];
  let a = 0;
  for (const e of r.exercices) {
    const d = dureeExercice(`${e.series || SERIES_PAR_DEFAUT}×${e.reps || 10}`, bloc, series);
    a += d ? d[0] : 0;
  }
  return [a, a];
}

const arrondir = (m) => Math.max(5, Math.round(m / 5) * 5);

// Durée estimée en minutes (la valeur haute), ou null si inconnue. Sert aussi au plan sur mesure.
export function dureeMinutes(seance, jour) {
  const d = calculer(seance, jour);
  return d ? d.max : null;
}

// seance = résultat de decouperSeance ; renvoie un texte (« ≈ 45 min ») ou '' si inconnue.
export function dureeSeance(seance, jour) {
  if (jour.type === 'match') return '';
  const d = calculer(seance, jour);
  return d ? formater(d.min, d.max, d.exact) : '';
}

function calculer(seance, jour) {
  const modifs = seance.modifs.join(' ').toLowerCase();
  const ms = modifs.match(/(\d+)\s*séries/);
  const series = ms ? nombre(ms[1]) : null;
  const divise = /divisé par 2/.test(modifs) ? 2 : 1;

  // durée écrite dans le titre (« Cardio doux 30–40 min ») : elle prime
  const dt = seance.titre && seance.titre.match(/(\d+)(?:\s*[–-]\s*(\d+))?\s*min\b/);
  if (dt) return { min: nombre(dt[1]), max: nombre(dt[2] || dt[1]), exact: true };

  let a = 0;
  let b = 0;
  let connu = false;
  for (const item of seance.items) {
    if (item.option) continue;
    const d = item.routine ? dureeRoutine(item.routine, jour.bloc, series) : dureeExercice(item.texte, jour.bloc, series);
    if (!d) continue;
    connu = true;
    a += d[0] / divise;
    b += d[1] / divise;
  }
  if (!connu) return null;
  // durée recopiée telle quelle quand elle est écrite (« sinon 30 min de vélo »)
  const utiles = seance.items.filter((i) => !i.option);
  const exact = utiles.length === 1 && !utiles[0].routine && !/×/.test(utiles[0].texte) && /\d+\s*min/.test(utiles[0].texte);
  return { min: a, max: b, exact };
}

function formater(a, b, exact) {
  const x = exact ? a : arrondir(a);
  const y = exact ? b : arrondir(b);
  return `${exact ? '' : '≈ '}${x === y ? x : `${x}–${y}`} min`;
}
