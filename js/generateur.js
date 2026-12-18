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
const TYPES_PAR_NOMBRE = { 2: ['A', 'B1'], 3: ['A', 'B1', 'C'], 4: ['A', 'B1', 'C', 'M'], 5: ['A', 'B1', 'C', 'B2', 'M'] };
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

// Choisit les jours d'entraînement, bien répartis dans la semaine, hors tennis, avec au moins un jour de repos.
function joursDeSeance(profil) {
  const libres = SEMAINE.filter((j) => !profil.tennis.includes(j));
  const k = Math.max(1, Math.min(profil.seances, libres.length - 1));
  const choisis = [];
  for (let i = 0; i < k; i++) choisis.push(libres[Math.floor((i * libres.length) / k)]);
  const types = TYPES_PAR_NOMBRE[profil.seances] || TYPES_PAR_NOMBRE[3];
  const parJour = {};
  choisis.forEach((j, i) => { parJour[j] = [types[i]]; });
  // S'il y a plus de séances que de jours libres : on double les derniers jours.
  types.slice(k).forEach((t, i) => parJour[choisis[choisis.length - 1 - (i % k)]].push(t));
  return parJour;
}

// Exercices de mobilité (GOWOD) pour les zones prioritaires.
function exercicesMobilite(profil, max) {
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
  return liste;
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

function texteMobilite(profil, semaine) {
  const max = MAX_MOBILITE[profil.duree] || 6;
  let items = exercicesMobilite(profil, max);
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

const TITRES = { A: 'Jambes', B1: 'Haut du corps 1 (force)', B2: 'Haut du corps 2', C: 'Cardio', M: 'Mobilité ciblée' };
const TYPES_JOUR = { A: 'renfo', B1: 'renfo', B2: 'renfo', C: 'cardio', M: 'mob' };

// Fabrique le plan. historique = jours déjà passés à garder (avant la date de début).
export function genererPlan(profil, debut, vacances, historique = []) {
  const fin = profil.date;
  const lundi = lundiDe(debut);
  const nbSemaines = Math.max(1, Math.ceil((ecartJours(lundi, fin) + 1) / 7));
  const blocs = repartirBlocs(nbSemaines);
  const parJour = joursDeSeance(profil);
  const epaule = profil.zones.includes('epaule');
  const avecM = Object.values(parJour).some((t) => t.includes('M'));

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
      seances.push(t === 'M' ? texteMobilite(profil, s) : texteSeance(t, profil, s.num, s));
      titres.push(TITRES[t]);
    }
    // Épaule prioritaire : routine épaule arrière le jour des jambes et le jour de mobilité.
    if (epaule && (types.includes('A') || types.includes('M') || (!avecM && types.includes('B1')))) {
      seances.push(`routine épaule arrière 15 min${s.allegee || s.affutage ? ' (2 séries)' : ''}`);
      titres.push('épaule arrière');
    }
    // Pas de jour de mobilité : un petit bloc de mobilité ciblée le jour du haut du corps.
    if (!avecM && types.includes('B1')) {
      seances.push(texteMobilite({ ...profil, duree: 30, zones: profil.zones }, s).replace(' + protocole tibia', ''));
      titres.push('mobilité ciblée');
    }
    jours.push({ ...base, type: TYPES_JOUR[types[0]], titre: titres.join(' + ') + suffixe, seances });
  }

  return {
    cree: debut,
    blocs: blocs.map((b) => ({ num: b.num, nom: b.nom, semaines: b.semaines })),
    jours,
  };
}
