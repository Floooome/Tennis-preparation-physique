// Lecture du programme (data/programme-tennis-2027.json) et petites aides autour.
// Le contenu des séances n'est jamais réécrit ici : on le lit et on le découpe pour l'affichage.

let data = null;
const parDate = new Map();

export async function chargerProgramme() {
  const rep = await fetch('data/programme-tennis-2027.json');
  if (!rep.ok) throw new Error('Programme introuvable');
  data = await rep.json();
  parDate.clear();
  for (const j of data.jours) parDate.set(j.date, j);
  return data;
}

export const programme = () => data;
export const jourDuProgramme = (iso) => parDate.get(iso) || null;
export const premierJour = () => data.jours[0].date;
export const dernierJour = () => data.jours[data.jours.length - 1].date;

export function vacances(iso) {
  return (data.vacances_scolaires_zone_C || []).find((v) => iso >= v.debut && iso <= v.fin) || null;
}

export function estJourDeTest(iso) {
  return (data.dates_tests || []).includes(iso);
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
  if (/^tests\b/.test(t)) return 'tests';
  return null;
}

// Renvoie { nom, exercices:[{nom, series, reps}], progression, regles } pour une routine.
export function routine(cle, bloc) {
  if (cle === 'tests') {
    return {
      nom: 'Tests physiques',
      exercices: data.tests.map((t) => ({ nom: t.nom, reps: `${t.protocole} (${t.unite})` })),
      regles: ['Notez vos résultats : la saisie arrivera dans l\'écran « Suivi ».'],
    };
  }
  const r = data.routines[cle];
  if (!r) return null;
  const regles = r.regles || (r.regle ? [r.regle] : []);
  return {
    nom: r.nom,
    duree: r.duree_min,
    exercices: r.exercices || (r.etapes || []).map((e) => ({ nom: e })),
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

  const items = textes.map((t) => ({ texte: majuscule(t), routine: detecterRoutine(t), option: false }));
  for (const o of options) items.push({ texte: majuscule(o), routine: null, option: true });
  return { titre, items, modifs };
}
