// Calculs partagés entre les écrans : séances faites, compteurs, alertes.

import { jourDuProgramme, joursDuCalendrier } from './programme.js';
import { suiviJour, toutLeSuivi } from './store.js';
import { ajouterJours, lundiDe, formatCourt } from './dates.js';

// Une journée compte si elle n'est pas un jour de repos.
export function journeeAvecSeance(jour) {
  return !!jour && jour.type !== 'repos';
}

// "faite" si toutes les séances du jour sont cochées « séance faite ».
// Renvoie null pour un jour de repos ou hors programme.
export function etatJournee(iso) {
  const jour = jourDuProgramme(iso);
  if (!journeeAvecSeance(jour)) return null;
  const s = suiviJour(iso).seances || {};
  const faites = jour.seances.filter((_, i) => s[i]).length;
  if (faites === jour.seances.length) return 'faite';
  if (faites > 0) return 'partielle';
  return 'a-faire';
}

// Compte les séances (un mercredi « cardio + haut du corps » = 2 séances).
function compterSeances(jours) {
  let prevues = 0;
  let faites = 0;
  for (const j of jours) {
    if (!journeeAvecSeance(j)) continue;
    const s = suiviJour(j.date).seances || {};
    prevues += j.seances.length;
    faites += j.seances.filter((_, i) => s[i]).length;
  }
  return { prevues, faites };
}

export function compteurs(aujourdhui) {
  const tous = joursDuCalendrier();
  const passes = tous.filter((j) => j.date <= aujourdhui);
  const lundi = lundiDe(aujourdhui);
  const dimanche = ajouterJours(lundi, 6);
  const semaine = tous.filter((j) => j.date >= lundi && j.date <= dimanche);
  return {
    aCeJour: compterSeances(passes),
    total: compterSeances(tous),
    etirements: {
      faits: passes.filter((j) => suiviJour(j.date).etirements).length,
      jours: passes.length,
    },
    semaine: {
      ...compterSeances(semaine),
      jours: semaine.map((j) => ({ date: j.date, jour: j.jour, type: j.type, etat: etatJournee(j.date), futur: j.date > aujourdhui })),
    },
  };
}

// Valeurs saisies (douleurs, fatigue) dans l'ordre des dates.
export function historique(champ) {
  const jours = toutLeSuivi().jours;
  return Object.keys(jours)
    .filter((d) => typeof jours[d][champ] === 'number')
    .sort()
    .map((d) => ({ date: d, valeur: jours[d][champ] }));
}

const valeur = (iso, champ) => {
  const v = suiviJour(iso)[champ];
  return typeof v === 'number' ? v : null;
};

// Alertes tirées des règles du programme, à partir des saisies récentes.
export function alertes(aujourdhui) {
  const liste = [];

  // Douleur : on regarde la saisie la plus récente des 3 derniers jours.
  const derniere = (champ) => {
    for (let i = 0; i < 3; i++) {
      const d = ajouterJours(aujourdhui, -i);
      const v = valeur(d, champ);
      if (v !== null) return { date: d, v };
    }
    return null;
  };

  const tibia = derniere('tibia');
  if (tibia && tibia.v > 2) {
    liste.push({
      niveau: 'haut',
      titre: `Douleur tibia ${tibia.v}/10 (${formatCourt(tibia.date)})`,
      texte: 'Remplace course et sauts par du vélo 3 à 5 jours. Si la douleur est sur un point précis de l\'os, au repos ou la nuit : arrêt et avis médical.',
    });
  }

  const epaule = derniere('epaule');
  if (epaule && epaule.v > 2) {
    liste.push({
      niveau: 'haut',
      titre: `Douleur épaule/coude ${epaule.v}/10 (${formatCourt(epaule.date)})`,
      texte: 'Baisse la charge de la routine épaule et parles-en au kiné.',
    });
  }

  // Fatigue ≥ 7 deux jours de suite (aujourd'hui + hier, ou hier + avant-hier).
  for (let i = 0; i < 2; i++) {
    const d = ajouterJours(aujourdhui, -i);
    const veille = ajouterJours(d, -1);
    if (valeur(d, 'fatigue') >= 7 && valeur(veille, 'fatigue') >= 7) {
      liste.push({
        niveau: 'moyen',
        titre: `Fatigue ≥ 7 deux jours de suite (${formatCourt(veille)} et ${formatCourt(d)})`,
        texte: 'La prochaine séance devient de la mobilité.',
      });
      break;
    }
  }

  return liste;
}

export function blocAlertes(liste) {
  if (!liste.length) return '';
  return liste.map((a) => `
    <section class="carte alerte-carte ${a.niveau}" role="alert">
      <h2>⚠️ ${a.titre}</h2>
      <p>${a.texte}</p>
    </section>`).join('');
}
