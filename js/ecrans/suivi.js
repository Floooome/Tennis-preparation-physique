// Écran « Suivi » : compteurs de séances et d'étirements, semaine en cours.

import { couleurType } from '../programme.js';
import { compteurs } from '../bilan.js';
import { aujourdhuiISO } from '../dates.js';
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
  `;

}
