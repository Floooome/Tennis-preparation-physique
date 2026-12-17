// Calculs partagés entre les écrans : séances faites, compteurs.

import { jourDuProgramme, joursDuCalendrier } from './programme.js';
import { suiviJour } from './store.js';
import { ajouterJours, lundiDe } from './dates.js';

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
