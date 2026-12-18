// Plan sur mesure : à partir des réponses au questionnaire, fabrique les jours du plan
// au même format que le programme du coach (date, bloc, type, titre, seances: ["texte"…]).
// Le contenu (exercices, zones, mobilité GOWOD) est dans data/plan-sur-mesure.json.
//
// profil = {
//   objectif: "competition", libelle: "1re journée par équipes", date: "2027-04-04",
//   zones: ["epaule", "mollets"],          // dans l'ordre de priorité
//   tennis: ["lundi"], seances: 4, duree: 45, materiel: "halteres"
// }

import { ajouterJours, ecartJours, lundiDe, parseISO } from './dates.js';
import { decouperSeance } from './programme.js';
import { dureeMinutes } from './duree.js';

let contenu = null;
export async function chargerContenuPlan() {
  const rep = await fetch('data/plan-sur-mesure.json');
  if (rep.ok) contenu = await rep.json();
}
export const contenuPlan = () => contenu;

// Exercice de mobilité GOWOD reconnu dans un texte → { consigne, url }, sinon null.
export function mobiliteGowod(texte) {
  if (!contenu) return null;
  const t = String(texte).toLowerCase();
  for (const [id, m] of Object.entries(contenu.mobilite_gowod)) {
    if (id.startsWith('_')) continue;
    const nom = m.nom.replace(/\s+\d.*$/, '').toLowerCase(); // sans la dose « 2×10 »
    if (t.startsWith(nom)) return { consigne: m.consigne, url: `https://www.gowod.app/fr/mobility-exercises/${m.slug}` };
  }
  return null;
}

const JOURS = ['dimanche', 'lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi'];
const SEMAINE = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const NIVEAUX = ['aucun', 'elastiques', 'halteres', 'salle'];
// Séances de la semaine selon leur nombre (A jambes, B1/B2 haut du corps, C cardio, E cardio doux,
// M/M2 mobilité ciblée). Au-delà de 5 : cardio doux, 2e mobilité, 2e jambes, 2e haut du corps 1.
const ORDRE_SEANCES = ['A', 'B1', 'C', 'B2', 'M', 'E', 'M2', 'A', 'E', 'B1'];
const typesSemaine = (n) => (n === 4 ? ['A', 'B1', 'C', 'M'] : ORDRE_SEANCES.slice(0, Math.max(2, Math.min(10, n))));
const CARDIO = ['C', 'E'];
const RENFO = ['A', 'B1', 'B2'];
const MAX_EXERCICES = { 30: 4, 45: 6, 60: 7, 90: 9 };
const MAX_MOBILITE = { 30: 5, 45: 6, 60: 8, 90: 9 };

// Meilleure variante disponible avec le matériel choisi.
function variante(v, materiel) {
  const n = NIVEAUX.indexOf(materiel);
  for (let i = n; i >= 0; i--) if (v[NIVEAUX[i]]) return v[NIVEAUX[i]];
  return null;
}

// Semaine allégée : 3 ou 4 séries → 2 séries.
const alleger = (t) => t.replace(/^([3-9])×/, '2×');

// Répartit les semaines entre les blocs (chaque bloc a au moins une semaine).
function repartirBlocs(nbSemaines) {
  const blocs = contenu.blocs;
  if (nbSemaines <= 3) {
    const choix = [[4], [1, 4], [1, 2, 4]][Math.max(0, nbSemaines - 1)];
    return choix.map((num) => ({ ...blocs.find((b) => b.num === num), semaines: 1 }));
  }
  const parts = blocs.map((b) => Math.max(1, Math.round(b.part * nbSemaines)));
  let ecart = nbSemaines - parts.reduce((a, b) => a + b, 0);
  for (let i = 0; ecart !== 0; i = (i + 1) % parts.length) {
    if (ecart > 0) { parts[i]++; ecart--; } else if (parts[i] > 1) { parts[i]--; ecart++; }
  }
  return blocs.map((b, i) => ({ ...b, semaines: parts[i] }));
}

// Nombre de jours d'entraînement possibles : jours sans tennis, moins un jour de repos complet.
export const joursDisponibles = (tennis) => Math.max(1, 7 - tennis.length - 1);

// Séances maximum par semaine (2 par jour avec les journées doubles).
export const seancesMaximum = (profil) => joursDisponibles(profil.tennis) * (profil.doubles ? 2 : 1);

// Groupe les séances par jour. Journées doubles : cardio le matin + renforcement l'après-midi.
// Renvoie une liste de journées ([['C', 'A'], ['B1'], ...]) ou null si ça ne rentre pas.
export function grouperSeances(profil) {
  const types = typesSemaine(profil.seances);
  const dispo = joursDisponibles(profil.tennis);
  let journees = types.map((t) => [t]);
  if (profil.doubles) {
    // 1) chaque cardio est associé à une séance de renforcement (de préférence les jambes : jour « dur »)
    const libresRenfo = journees.filter((j) => RENFO.includes(j[0]));
    for (const j of journees.filter((x) => CARDIO.includes(x[0]))) {
      const r = libresRenfo.shift();
      if (!r) break;
      r.unshift(j[0]);
      j.length = 0;
    }
    journees = journees.filter((j) => j.length);
    // 2) encore trop de séances pour les jours libres : on double aussi les autres (mobilité le matin…)
    while (journees.length > dispo) {
      const seules = journees.filter((j) => j.length === 1);
      if (seules.length < 2) break;
      const matin = seules.find((j) => !RENFO.includes(j[0])) || seules[seules.length - 1];
      const apres = seules.find((j) => j !== matin && RENFO.includes(j[0])) || seules.find((j) => j !== matin);
      apres.unshift(matin[0]);
      matin.length = 0;
      journees = journees.filter((j) => j.length);
    }
  }
  return journees.length <= dispo ? journees : null;
}

// Choisit les jours d'entraînement, bien répartis dans la semaine, hors tennis, avec au moins un jour de repos.
function joursDeSeance(profil) {
  const libres = SEMAINE.filter((j) => !profil.tennis.includes(j));
  // Profil impossible (ancienne sauvegarde…) : on retombe sur ce qui rentre.
  const journees = grouperSeances(profil)
    || grouperSeances({ ...profil, doubles: true })
    || grouperSeances({ ...profil, doubles: true, seances: seancesMaximum({ ...profil, doubles: true }) });
  const k = journees.length;
  const parJour = {};
  journees.forEach((types, i) => { parJour[libres[Math.floor((i * libres.length) / k)]] = types; });
  return parJour;
}

// Exercices de mobilité (GOWOD) pour les zones prioritaires.
function exercicesMobilite(profil, max, decalage = 0) {
  const g = contenu.mobilite_gowod;
  const zones = profil.zones.length ? profil.zones : ['hanches', 'dos', 'mollets'];
  const liste = [];
  // On prend un exercice par zone, puis un deuxième, etc. (les zones prioritaires d'abord).
  for (let tour = 0; tour < 4 && liste.length < max; tour++) {
    for (const z of zones) {
      let id = contenu.zones[z]?.mobilite?.[tour];
      if (!id) continue;
      if (NIVEAUX.indexOf(g[id].materiel) > NIVEAUX.indexOf(profil.materiel) && g[id].repli) id = g[id].repli;
      const nom = g[id].nom;
      if (!liste.includes(nom)) liste.push(nom);
      if (liste.length >= max) break;
    }
  }
  if (!decalage) return liste;
  // 2e séance de mobilité de la semaine : on commence plus loin dans la liste pour varier.
  const tout = exercicesMobilite(profil, 99);
  const d = Math.floor(tout.length / 2);
  return [...tout.slice(d), ...tout.slice(0, d)].slice(0, max);
}

// Texte d'une séance de renforcement ou de cardio (« Séance A – squat 3×12, … + protocole tibia »).
function texteSeance(type, profil, bloc, semaine) {
  const modele = contenu.seances[type];
  const zone = [];
  const routines = [];
  for (const z of profil.zones) {
    for (const v of contenu.zones[z]?.[type] || []) {
      if (v.bloc_min && (bloc < v.bloc_min || bloc > v.bloc_max)) continue;
      const t = variante(v, profil.materiel);
      if (!t) continue;
      if (v.routine) { if (!routines.includes(t)) routines.push(t); } else if (!zone.includes(t)) zone.push(t);
    }
  }
  const zonesGardees = zone.slice(0, 3);
  const max = MAX_EXERCICES[profil.duree] || 5;
  const base = (modele.par_bloc[bloc] || [])
    .map((v) => variante(v, profil.materiel))
    .filter((t) => t && !zonesGardees.includes(t));
  const place = type === 'C' ? base.length : Math.max(3, max - zonesGardees.length);
  let garder = Math.min(place, base.length);
  const ecrire = () => {
    let items = [...base.slice(0, garder), ...(type === 'C' ? [] : zonesGardees)];
    if (semaine.allegee || semaine.affutage) items = items.map(alleger);
    let texte = `${modele.nom_seance} – ${items.join(', ')}`;
    if (type !== 'C') texte += routines.map((r) => ` + ${r}`).join('');
    if (semaine.affutage) texte += ' – volume divisé par 2';
    else if (semaine.allegee) texte += ' – volume réduit (2 séries)';
    return texte;
  };
  // Respecter la durée maximale : on retire les derniers exercices de base (on en garde au moins 2).
  let texte = ecrire();
  while (type !== 'C' && garder > 2 && dureeMinutes(decouperSeance(texte), { bloc }) > profil.duree) {
    garder--;
    texte = ecrire();
  }
  return texte;
}

// Cardio doux : une séance entière (« Cardio doux 30–40 min (vélo…) »).
function texteCardioDoux(profil, bloc, semaine) {
  const e = contenu.seances.E;
  if (semaine.allegee || semaine.affutage) return e.texte_allege;
  return profil.duree <= 30 ? e.texte_court : e.par_bloc[bloc];
}

function texteMobilite(profil, semaine, decalage = 0) {
  const max = MAX_MOBILITE[profil.duree] || 6;
  let items = exercicesMobilite(profil, max, decalage);
  if (semaine.allegee || semaine.affutage) items = items.slice(0, Math.max(3, items.length - 2));
  let texte = `Mobilité ciblée – ${items.join(', ')}`;
  if (profil.zones.includes('mollets')) texte += ' + protocole tibia';
  return texte;
}

// « Noël » → « de Noël », « Hiver » → « d'hiver »
function nomVacances(nom) {
  const n = nom === 'Noël' ? nom : nom.toLowerCase();
  return /^[aeiouhéè]/i.test(n) ? `d'${n}` : `de ${n}`;
}

const TITRES = { A: 'Jambes', B1: 'Haut du corps 1 (force)', B2: 'Haut du corps 2', C: 'Cardio', E: 'Cardio doux', M: 'Mobilité ciblée', M2: 'Mobilité ciblée' };
const TYPES_JOUR = { A: 'renfo', B1: 'renfo', B2: 'renfo', C: 'cardio', E: 'cardio', M: 'mob', M2: 'mob' };

// Fabrique le plan. historique = jours déjà passés à garder (avant la date de début).
export function genererPlan(profil, debut, vacances, historique = []) {
  const fin = profil.date;
  const lundi = lundiDe(debut);
  const nbSemaines = Math.max(1, Math.ceil((ecartJours(lundi, fin) + 1) / 7));
  const blocs = repartirBlocs(nbSemaines);
  const parJour = joursDeSeance(profil);
  const epaule = profil.zones.includes('epaule');
  const avecM = Object.values(parJour).some((t) => t.includes('M'));
  // Jour du haut du corps qui reçoit la routine épaule / la petite mobilité (une seule fois par semaine)
  const jourB1 = Object.keys(parJour).find((j) => parJour[j].includes('B1'));
  // Routine épaule arrière (zone épaule) : 3 fois par semaine au plus : jour des jambes, jour de mobilité,
  // jour du haut du corps (sinon les autres jours d'entraînement).
  const premier = (t) => SEMAINE.find((j) => parJour[j]?.includes(t));
  const candidats = [premier('A'), premier('M'), jourB1, premier('B2'), premier('M2'), ...SEMAINE.filter((j) => parJour[j])];
  const joursEpaule = new Set([...new Set(candidats.filter(Boolean))].slice(0, 3));

  // Semaine n° w → bloc, semaine dans le bloc, allégée ?
  // (une semaine sur 4 est allégée dans chaque bloc, comme dans le programme du coach)
  const infosSemaine = [];
  for (const b of blocs) {
    for (let s = 0; s < b.semaines; s++) {
      infosSemaine.push({ num: b.num, nom: b.nom, semaine: s + 1, allegee: (s + 1) % 4 === 0 });
    }
  }
  const derniere = infosSemaine.length - 1;
  infosSemaine[derniere].affutage = nbSemaines >= 3;

  const jours = [...historique];
  for (let d = debut; d <= fin; d = ajouterJours(d, 1)) {
    const w = Math.min(derniere, Math.floor(ecartJours(lundi, d) / 7));
    const s = infosSemaine[w];
    const nomJour = JOURS[parseISO(d).getDay()];
    const base = {
      date: d, jour: nomJour, bloc: s.num, bloc_nom: s.nom, semaine_du_bloc: s.semaine,
      semaine_allegee: !!(s.allegee || s.affutage),
    };
    const suffixe = s.affutage ? ' (affûtage)' : s.allegee ? ' (allégé)' : '';

    if (d === fin) {
      jours.push({ ...base, type: 'match', titre: profil.libelle, seances: [profil.libelle] });
      continue;
    }
    if (d === ajouterJours(fin, -1) && profil.objectif !== 'forme') {
      jours.push({ ...base, type: 'tennis', titre: 'Veille de l\'objectif', seances: ['Tennis léger 45 min + mobilité (rien de dur la veille)'] });
      continue;
    }
    if (profil.tennis.includes(nomJour)) {
      const vac = vacances(d);
      jours.push(vac
        ? { ...base, type: 'tennis', titre: 'Tennis libre ou vélo (vacances)', seances: [`Pas d'entraînement (vacances ${nomVacances(vac.nom)}) – tennis libre si partenaire, sinon 30 min de vélo tranquille`] }
        : { ...base, type: 'tennis', titre: 'Tennis au club', seances: ['Entraînement tennis au club'] });
      continue;
    }
    const types = parJour[nomJour];
    if (!types) {
      jours.push({ ...base, type: 'repos', titre: 'Repos', seances: ['Repos complet'] });
      continue;
    }
    const seances = [];
    const titres = [];
    for (const t of types) {
      if (t === 'M' || t === 'M2') seances.push(texteMobilite(profil, s, t === 'M2' ? 1 : 0));
      else if (t === 'E') seances.push(texteCardioDoux(profil, s.num, s));
      else seances.push(texteSeance(t, profil, s.num, s));
      titres.push(TITRES[t]);
    }
    // Journée double : « Cardio le matin + Jambes l'après-midi »
    if (types.length === 2) {
      titres[0] += ' le matin';
      titres[1] += ' l\'après-midi';
    }
    // Épaule prioritaire : routine épaule arrière le jour des jambes et le jour de mobilité.
    if (epaule && joursEpaule.has(nomJour)) {
      seances.push(`routine épaule arrière 15 min${s.allegee || s.affutage ? ' (2 séries)' : ''}`);
      titres.push('épaule arrière');
    }
    // Pas de jour de mobilité : un petit bloc de mobilité ciblée le jour du haut du corps.
    if (!avecM && nomJour === jourB1) {
      seances.push(texteMobilite({ ...profil, duree: 30, zones: profil.zones }, s).replace(' + protocole tibia', ''));
      titres.push('mobilité ciblée');
    }
    const typeJour = types.some((t) => RENFO.includes(t)) ? 'renfo' : TYPES_JOUR[types[0]];
    jours.push({ ...base, type: typeJour, titre: titres.join(' + ') + suffixe, seances });
  }

  return {
    cree: debut,
    blocs: blocs.map((b) => ({ num: b.num, nom: b.nom, semaines: b.semaines })),
    jours,
  };
}
