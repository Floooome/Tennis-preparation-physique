// Écran « Suivi » : compteurs, courbes douleur/fatigue, alertes.

import { premierJour, dernierJour, couleurType } from '../programme.js';
import { compteurs, historique, alertes, blocAlertes } from '../bilan.js';
import { toutLeSuivi } from '../store.js';
import { aujourdhuiISO, ajouterJours, formatCourt } from '../dates.js';
import { courbeJours, activerGraphes } from '../graphique.js';
import { esc } from '../ui.js';

const INITIALES = { lundi: 'L', mardi: 'M', mercredi: 'M', jeudi: 'J', vendredi: 'V', samedi: 'S', dimanche: 'D' };

export function afficherSuivi(conteneur) {
  const racine = document.createElement('div');
  conteneur.replaceChildren(racine);
  const aujourdhui = aujourdhuiISO();
  const c = compteurs(aujourdhui);
  const pct = (a, b) => (b ? Math.round((a / b) * 100) : 0);

  racine.innerHTML = `
    <h1 class="titre-ecran">Suivi</h1>
    ${blocAlertes(alertes(aujourdhui))}

    <section class="tuiles">
      <div class="tuile">
        <p class="tuile-libelle">Séances faites</p>
        <p class="tuile-valeur">${c.aCeJour.faites} <span>/ ${c.aCeJour.prevues}</span></p>
        <p class="tuile-detail">prévues à ce jour (${pct(c.aCeJour.faites, c.aCeJour.prevues)} %) · ${c.total.prevues} au total</p>
      </div>
      <div class="tuile">
        <p class="tuile-libelle">Étirements du soir</p>
        <p class="tuile-valeur">${c.etirements.faits} <span>/ ${c.etirements.jours}</span></p>
        <p class="tuile-detail">jours depuis le début (${pct(c.etirements.faits, c.etirements.jours)} %)</p>
      </div>
    </section>

    <section class="carte">
      <h2>Cette semaine : ${c.semaine.faites} / ${c.semaine.prevues} séances</h2>
      <div class="semaine">
        ${c.semaine.jours.map((j) => `
          <a class="pastille-jour ${j.etat || 'repos'} ${j.futur ? 'futur' : ''} ${j.date === aujourdhui ? 'auj' : ''}"
             href="#/jour/${j.date}" style="--c:${couleurType(j.type)}"
             aria-label="${esc(j.jour)} ${esc(j.date)} : ${j.etat === 'faite' ? 'faite' : j.etat === 'partielle' ? 'commencée' : j.etat ? (j.futur ? 'à venir' : 'pas faite') : 'repos'}">
            <span class="ini">${INITIALES[j.jour] || ''}</span>
            <span class="marque">${j.etat === 'faite' ? '✓' : j.etat === 'partielle' ? '½' : j.etat ? '' : '–'}</span>
          </a>`).join('')}
      </div>
      <p class="aide">✓ faite · ½ commencée · – repos. Touchez un jour pour l'ouvrir.</p>
    </section>

    <section class="carte">
      <h2>Douleurs et fatigue</h2>
      ${courbes(aujourdhui)}
      ${tableauSaisies()}
    </section>
  `;

  activerGraphes(racine);
}

function courbes(aujourdhui) {
  const debut = premierJour();
  let fin = aujourdhui > dernierJour() ? dernierJour() : aujourdhui;
  if (fin < ajouterJours(debut, 14)) fin = ajouterJours(debut, 14);
  const commun = { debut, fin, yMax: 10 };
  return [
    courbeJours({ ...commun, titre: 'Douleur tibia (0–10)', points: historique('tibia'), yMin: 0, seuil: 2, auDela: true }),
    courbeJours({ ...commun, titre: 'Douleur épaule / coude (0–10)', points: historique('epaule'), yMin: 0, seuil: 2, auDela: true }),
    courbeJours({ ...commun, titre: 'Fatigue (1–10)', points: historique('fatigue'), yMin: 0, seuil: 7, auDela: false }),
  ].join('') + `<p class="aide"><span class="point-alerte"></span> point rouge = au-dessus du seuil de la règle (douleur &gt; 2, fatigue ≥ 7). Touchez une courbe pour lire les valeurs.</p>`;
}

function tableauSaisies() {
  const jours = toutLeSuivi().jours;
  const dates = Object.keys(jours)
    .filter((d) => ['tibia', 'epaule', 'fatigue'].some((k) => typeof jours[d][k] === 'number') || jours[d].note)
    .sort()
    .reverse();
  if (!dates.length) return '';
  const v = (x) => (typeof x === 'number' ? x : '');
  return `
    <details class="depliable" data-id="tableau-saisies">
      <summary>Voir toutes les saisies (${dates.length})</summary>
      <div class="tableau-defile">
        <table class="tableau">
          <thead><tr><th>Date</th><th>Tibia</th><th>Épaule</th><th>Fatigue</th><th>Note</th></tr></thead>
          <tbody>${dates.map((d) => `
            <tr><td><a href="#/jour/${d}">${esc(formatCourt(d))}</a></td><td>${v(jours[d].tibia)}</td><td>${v(jours[d].epaule)}</td><td>${v(jours[d].fatigue)}</td><td>${esc(jours[d].note || '')}</td></tr>`).join('')}
          </tbody>
        </table>
      </div>
    </details>`;
}
