// Lecture du programme (data/programme-tennis-2027.json) et petites aides autour.
// Le contenu des séances n'est jamais réécrit ici : on le lit et on le découpe pour l'affichage.
// Si un plan sur mesure a été créé (questionnaire), ses jours remplacent ceux du programme du coach.

import { ajouterJours, ecartJours, parseISO } from './dates.js';

let data = null;
let coach = null; // jours et blocs d'origine du programme du coach
let recalages = []; // [{ pivot: "AAAA-MM-JJ", semaines: 2 }, ...] (voir Réglages)
let calendrier = []; // les jours du programme, placés sur le calendrier réel
const parDate = new Map();

export async function chargerProgramme() {
  const rep = await fetch('data/programme-tennis-2027.json');
  if (!rep.ok) throw new Error('Programme introuvable');
  data = await rep.json();
  coach = { jours: data.jours, blocs: data.blocs };
  construireCalendrier();
  return data;
}

// Plan actif : plan sur mesure ({ jours, blocs }) ou, si null, programme du coach.
export function utiliserPlan(plan) {
  data.jours = plan ? plan.jours : coach.jours;
  data.blocs = plan ? plan.blocs : coach.blocs;
  construireCalendrier();
}
export const programmeDuCoach = () => coach;

export const programme = () => data;
export const jourDuProgramme = (iso) => parDate.get(iso) || null;
export const joursDuCalendrier = () => calendrier;
export const premierJour = () => calendrier[0].date;
export const dernierJour = () => calendrier[calendrier.length - 1].date;
export const dateMatchInitiale = () => data.jours[data.jours.length - 1].date;
export const recalagesActifs = () => recalages;

// ---------- Recalage du programme ----------
//
// Un recalage { pivot, semaines } décale tout ce qui suit le lundi « pivot » :
//   semaines > 0 : la semaine juste avant le pivot est répétée « semaines » fois, puis la suite reprend ;
//   semaines < 0 : les semaines qui suivent le pivot sont sautées.
// On décale toujours par semaines entières pour garder la semaine type (lundi tennis, mardi jambes…).
// Les jours déjà passés (avant le pivot) ne bougent jamais.

export function appliquerRecalages(liste) {
  recalages = Array.isArray(liste) ? liste : [];
  if (data) construireCalendrier();
}

// Date du calendrier → date d'origine dans le JSON (et indique si c'est une semaine répétée).
function versDateProgramme(iso) {
  let d = iso;
  let repete = false;
  for (let i = recalages.length - 1; i >= 0; i--) {
    const { pivot, semaines: k } = recalages[i];
    if (d < pivot) continue;
    const ecart = ecartJours(pivot, d);
    if (k > 0 && ecart < 7 * k) {
      d = ajouterJours(pivot, -7 + (ecart % 7));
      repete = true;
    } else {
      d = ajouterJours(d, -7 * k);
    }
  }
  return { date: d, repete };
}

function construireCalendrier() {
  const origine = new Map(data.jours.map((j) => [j.date, j]));
  const finOrigine = dateMatchInitiale();
  const marge = recalages.reduce((s, r) => s + Math.abs(r.semaines), 0) * 7 + 7;
  const limite = ajouterJours(finOrigine, marge);
  parDate.clear();
  calendrier = [];
  for (let d = data.jours[0].date; d <= limite; d = ajouterJours(d, 1)) {
    const { date, repete } = versDateProgramme(d);
    const j = origine.get(date);
    if (!j) continue;
    const copie = { ...j, date: d, dateProgramme: date, repete };
    parDate.set(d, copie);
    calendrier.push(copie);
    if (date === finOrigine && !repete) break;
  }
}

// Propose un recalage pour une nouvelle date de match. Renvoie null si rien à faire,
// ou { semaines, pivot, nouveauMatch, impossible? } — rien n'est appliqué ici.
export function proposerRecalage(nouvelleDate, aujourdhui) {
  const actuel = dernierJour();
  const semaines = Math.round(ecartJours(actuel, nouvelleDate) / 7);
  if (semaines === 0) return null;
  // Pivot : le lundi qui suit aujourd'hui (la semaine en cours ne bouge pas).
  const depart = aujourdhui < premierJour() ? ajouterJours(premierJour(), -1) : aujourdhui;
  let pivot = ajouterJours(depart, 1);
  while (parseISO(pivot).getDay() !== 1) pivot = ajouterJours(pivot, 1);
  const nouveauMatch = ajouterJours(actuel, 7 * semaines);
  let impossible = null;
  if (pivot > actuel) impossible = 'Le programme est déjà dans sa dernière semaine.';
  else if (semaines < 0 && ajouterJours(pivot, -7 * semaines) > ajouterJours(actuel, -7)) {
    impossible = 'Il ne reste pas assez de semaines pour avancer le match autant.';
  }
  return { semaines, pivot, nouveauMatch, impossible };
}

export function vacances(iso) {
  return (data.vacances_scolaires_zone_C || []).find((v) => iso >= v.debut && iso <= v.fin) || null;
}

// Titre d'un jour sans la mention des tests (« Tests + Jambes… » → « Jambes… »).
export function titreJour(jour) {
  return jour.titre.replace(/^Tests \+ /, '');
}

// Nom d'une séance = nom du jour dans le calendrier.
// Deux séances le même jour : « Jambes + épaule arrière (allégé) » → « Jambes (allégé) », « Épaule arrière (allégé) ».
export function nomSeance(jour, si) {
  const titre = titreJour(jour);
  if (jour.seances.length === 1) return titre;
  const m = titre.match(/^(.*?)((?:\s*\([^)]*\))*)$/); // sépare « (allégé) » du reste
  const parties = m[1].split(' + ');
  if (parties.length !== jour.seances.length) return titre;
  const p = parties[si];
  return p.charAt(0).toUpperCase() + p.slice(1) + m[2];
}

// Le JSON donne des noms de couleur ("bleu"...) ; on les traduit en couleurs lisibles au soleil.
const TEINTES = {
  bleu: '#1d5fd1',
  orange: '#e06200',
  vert: '#18913a',
  turquoise: '#08939c',
  gris: '#6b7079',
  rouge: '#d21f2c',
};

export function couleurType(type) {
  const nom = data.couleurs?.[type];
  return TEINTES[nom] || '#555';
}

export const LIBELLES_TYPES = {
  tennis: 'Tennis',
  renfo: 'Renforcement',
  cardio: 'Cardio',
  mob: 'Mobilité',
  repos: 'Repos',
  match: 'Match',
};

// ---------- Routines ----------

// Reconnaît une routine citée dans un exercice ("routine épaule arrière", "protocole tibia"...).
export function detecterRoutine(texte) {
  const t = texte.toLowerCase().trim();
  if (t.includes('routine épaule arrière')) return 'epaule_arriere';
  if (t.includes('épaule/coude')) return 'epaule_coude';
  if (/^(protocole )?tibia\b/.test(t)) return 'tibia';
  if (t.startsWith('mobilité')) return 'mobilite_vendredi';
  if (t.startsWith('ischios excentriques')) return 'ischios_excentriques';
  if (t.includes('bûcheron')) return 'rotation_tronc';
  if (/^tests\b/.test(t)) return 'tests'; // repéré pour être retiré des séances
  return null;
}

// Renvoie { nom, exercices:[{nom, series, reps}], progression, regles } pour une routine.
export function routine(cle, bloc) {
  const r = data.routines[cle];
  if (!r) return null;
  const regles = r.regles || (r.regle ? [r.regle] : []);
  return {
    nom: r.nom,
    duree: r.duree_min,
    // exercices_par_bloc : l'exercice change selon le bloc (ex. ischios excentriques)
    exercices: r.exercices || r.exercices_par_bloc?.[String(bloc)] || (r.etapes || []).map((e) => ({ nom: e })),
    progression: r.progression ? r.progression[String(bloc)] : null,
    regles,
  };
}

// ---------- Découpage d'une séance en exercices ----------

// Coupe un texte sur un séparateur, sauf à l'intérieur de parenthèses.
function couper(texte, sep) {
  const res = [];
  let prof = 0;
  let cur = '';
  for (let i = 0; i < texte.length; i++) {
    const c = texte[i];
    if (c === '(') prof++;
    else if (c === ')') prof--;
    if (prof === 0 && texte.startsWith(sep, i)) {
      res.push(cur);
      cur = '';
      i += sep.length - 1;
      continue;
    }
    cur += c;
  }
  res.push(cur);
  return res.map((x) => x.trim()).filter(Boolean);
}

const majuscule = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const RE_MODIF = /^(volume réduit|volume divisé|semaine allégée|\d+ séries)/i;

function couperCorps(corps, avecVirgules) {
  let parts = avecVirgules ? couper(corps, ', ') : [corps];
  // "…, ou vélo" et "…, sinon 30 min de vélo" restent avec l'élément précédent
  const fusion = [];
  for (const p of parts) {
    if (fusion.length && /^(ou|sinon)\b/i.test(p)) fusion[fusion.length - 1] += ', ' + p;
    else fusion.push(p);
  }
  const items = [];
  for (const p of fusion) {
    const sous = couper(p, ' + ');
    let cur = sous[0];
    for (const suivant of sous.slice(1)) {
      // "extension triceps + curl 3×12" reste un seul exercice ;
      // "mollets + protocole tibia" ou "Mobilité 20 min + …" sont séparés.
      if (!/\d/.test(cur) && !detecterRoutine(cur) && !detecterRoutine(suivant)) cur += ' + ' + suivant;
      else {
        items.push(cur);
        cur = suivant;
      }
    }
    items.push(cur);
  }
  return items;
}

// "Séance A – squat, fente + protocole tibia – volume réduit (2 séries)"
//   → { titre: "Séance A", modifs: ["volume réduit (2 séries)"], items: [...] }
export function decouperSeance(texte) {
  const [principal, ...options] = couper(texte, ' ; ');
  const segs = couper(principal, ' – ');
  const modifs = [];
  while (segs.length > 1 && RE_MODIF.test(segs[segs.length - 1])) modifs.unshift(segs.pop());

  let titre = null;
  let avant = [];
  let textes;
  if (segs.length > 1) {
    const t = couper(segs[0], ' + ');
    titre = t.pop();
    avant = t; // ex. "Tests de départ" placé avant "Séance B2"
    textes = [...avant, ...couperCorps(segs.slice(1).join(' – '), true)];
  } else if (segs[0].includes(' : ')) {
    const i = segs[0].indexOf(' : ');
    titre = segs[0].slice(0, i);
    textes = couperCorps(segs[0].slice(i + 3), true);
  } else {
    textes = couperCorps(segs[0], false);
  }

  const tous = textes.map((t) => ({ texte: majuscule(t), routine: detecterRoutine(t), option: false }));
  for (const o of options) tous.push({ texte: majuscule(o), routine: null, option: true });
  // n = position d'origine : sert de clé pour les cases cochées (« s0i2 »), même si un élément est retiré.
  // Les tests physiques ne sont pas affichés (choix de l'utilisateur).
  const items = tous.map((it, n) => ({ ...it, n })).filter((it) => it.routine !== 'tests');
  return { titre, items, modifs };
}
