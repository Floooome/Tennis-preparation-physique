// Écran « Repères du coach » : lecture seule.
// Le contenu vient du programme (clé "reperes_coach" de data/programme-tennis-2027.json).

import { programme } from '../programme.js';
import { esc } from '../ui.js';

export function afficherReperes(conteneur) {
  const racine = document.createElement('div');
  conteneur.replaceChildren(racine);
  const r = programme().reperes_coach;
  if (!r) {
    racine.innerHTML = '<h1 class="titre-ecran">Repères du coach</h1><p class="carte">Aucun repère dans le programme.</p>';
    return;
  }

  racine.innerHTML = `
    <h1 class="titre-ecran">Repères du coach</h1>

    <section class="carte">
      <h2>🎯 Objectifs, dans l'ordre</h2>
      <ol class="liste-reperes">${r.objectifs.map((o) => `<li>${esc(o)}</li>`).join('')}</ol>
    </section>

    <section class="carte">
      <h2>💪 Muscles prioritaires</h2>
      <ol class="liste-reperes">
        ${r.muscles_prioritaires.map((m) => `
          <li>
            <strong>${esc(m.muscles)}</strong>${m.detail ? ` <span class="doux">(${esc(m.detail)})</span>` : ''}
            <span class="role">${esc(m.role)}</span>
          </li>`).join('')}
      </ol>
    </section>

    <section class="carte">
      <h2>📊 Volume par semaine <small>(séries difficiles)</small></h2>
      <div class="tableau-defile">
        <table class="tableau-reperes">
          <thead><tr>${r.volume_par_semaine.colonnes.map((c) => `<th>${esc(c)}</th>`).join('')}</tr></thead>
          <tbody>${r.volume_par_semaine.lignes.map((l) => `<tr>${l.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</tbody>
        </table>
      </div>
      <p class="encart"><strong>Règle :</strong> ${esc(r.volume_par_semaine.regle)}</p>
    </section>

    <section class="carte">
      <h2>📈 Intensité par bloc</h2>
      <ul class="blocs-reperes">
        ${r.intensite_par_bloc.map((b) => `
          <li>
            <strong>${esc(b.bloc)}</strong>
            <span>${esc(b.intensite)} · ${esc(b.repetitions)}</span>
            <span class="doux">${esc(b.but)}</span>
          </li>`).join('')}
      </ul>
    </section>

    <section class="carte">
      <h2>🏃 Cardio</h2>
      <p>${esc(r.cardio)}</p>
      <h2>⏱ Charge totale</h2>
      <p>${esc(r.charge_totale)}</p>
    </section>

    <section class="carte">
      <h2>😴 Récupération</h2>
      <ul class="liste-reperes puces">${r.recuperation.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>
    </section>
  `;
}
