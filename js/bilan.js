// Calculs partagés entre les écrans : une séance / une journée est-elle faite ?

import { jourDuProgramme } from './programme.js';
import { suiviJour } from './store.js';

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
