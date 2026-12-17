// Écran « Calendrier » : vue mois, du lundi au dimanche.

import { jourDuProgramme, premierJour, dernierJour, vacances, couleurType, LIBELLES_TYPES, programme, titreJour } from '../programme.js';
import { etatJournee } from '../bilan.js';
import { aujourdhuiISO, toISO, formatMois } from '../dates.js';
import { esc, surGlisser } from '../ui.js';

const ENTETES = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

// mois au format "AAAA-MM"
const cleMois = (iso) => iso.slice(0, 7);

export function moisParDefaut() {
  const a = aujourdhuiISO();
  if (a < premierJour()) return cleMois(premierJour());
  if (a > dernierJour()) return cleMois(dernierJour());
  return cleMois(a);
}

function decalerMois(cle, n) {
  const [a, m] = cle.split('-').map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return toISO(d).slice(0, 7);
}

export function afficherCalendrier(conteneur, mois) {
  const racine = document.createElement('div');
  conteneur.replaceChildren(racine);
  const premier = cleMois(premierJour());
  const dernier = cleMois(dernierJour());
  if (!mois || mois < premier || mois > dernier) mois = moisParDefaut();

  const [annee, m] = mois.split('-').map(Number);
  const aujourdhui = aujourdhuiISO();
  const nbJours = new Date(annee, m, 0).getDate();
  const decalage = (new Date(annee, m - 1, 1).getDay() + 6) % 7; // lundi = 0

  let cases = '';
  for (let i = 0; i < decalage; i++) cases += '<div class="case-cal vide"></div>';
  for (let j = 1; j <= nbJours; j++) {
    const iso = `${mois}-${String(j).padStart(2, '0')}`;
    const jour = jourDuProgramme(iso);
    const etat = etatJournee(iso);
    const classes = ['case-cal'];
    if (iso === aujourdhui) classes.push('aujourdhui');
    if (vacances(iso)) classes.push('vacances');
    if (!jour) classes.push('hors');
    if (etat === 'faite') classes.push('faite');
    const style = jour ? `style="--c:${couleurType(jour.type)}"` : '';
    cases += `
      <button class="${classes.join(' ')}" ${style} ${jour ? `data-date="${iso}"` : 'disabled'}
        aria-label="${esc(iso)}${jour ? ' : ' + esc(titreJour(jour)) : ''}${etat === 'faite' ? ', faite' : ''}">
        <span class="num">${j}</span>
        ${etat === 'faite' ? '<span class="coche" aria-hidden="true">✓</span>' : ''}
        ${etat === 'partielle' ? '<span class="coche partielle" aria-hidden="true">½</span>' : ''}
        ${jour ? `<span class="titre-cal">${esc(titreJour(jour))}</span>` : ''}
      </button>`;
  }

  const prec = mois > premier ? decalerMois(mois, -1) : null;
  const suiv = mois < dernier ? decalerMois(mois, 1) : null;
  const types = Object.keys(programme().couleurs);

  racine.innerHTML = `
    <header class="entete-cal">
      <button class="fleche" data-mois="${prec ?? ''}" ${prec ? '' : 'disabled'} aria-label="Mois précédent">‹</button>
      <h1>${esc(formatMois(annee, m - 1))}</h1>
      <button class="fleche" data-mois="${suiv ?? ''}" ${suiv ? '' : 'disabled'} aria-label="Mois suivant">›</button>
    </header>
    <div class="grille-cal">
      ${ENTETES.map((e) => `<div class="entete-col">${e}</div>`).join('')}
      ${cases}
    </div>
    <div class="legende">
      ${types.map((t) => `<span><i style="background:${couleurType(t)}"></i>${esc(LIBELLES_TYPES[t] || t)}</span>`).join('')}
      <span><i class="leg-vacances"></i>Vacances</span>
      <span><i class="leg-aujourdhui"></i>Aujourd'hui</span>
      <span>✓ Faite</span>
    </div>
  `;

  racine.querySelectorAll('[data-date]').forEach((b) => {
    b.onclick = () => { location.hash = `#/jour/${b.dataset.date}`; };
  });
  racine.querySelectorAll('[data-mois]').forEach((b) => {
    if (b.dataset.mois) b.onclick = () => { location.hash = `#/calendrier/${b.dataset.mois}`; };
  });
  surGlisser(racine,
    () => suiv && (location.hash = `#/calendrier/${suiv}`),
    () => prec && (location.hash = `#/calendrier/${prec}`));
}
