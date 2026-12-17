// Écran « Suivi » : compteurs, courbes douleur/fatigue, tests physiques, alertes.

import { programme, premierJour, dernierJour, datesDesTests, couleurType } from '../programme.js';
import { compteurs, historique, alertes, blocAlertes } from '../bilan.js';
import { resultatsTests, majTest, toutLeSuivi } from '../store.js';
import { aujourdhuiISO, ajouterJours, formatCourt } from '../dates.js';
import { courbeJours, courbeTests, activerGraphes, SERIE_1, SERIE_2 } from '../graphique.js';
import { esc } from '../ui.js';

const INITIALES = { lundi: 'L', mardi: 'M', mercredi: 'M', jeudi: 'J', vendredi: 'V', samedi: 'S', dimanche: 'D' };

// Pour les tests chronométrés, un temps plus court est meilleur.
const plusBasEstMieux = (test) => /sprint|araignée/i.test(test.nom);
const parJambe = (test) => /par jambe/i.test(test.protocole);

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

    <h2 class="sous-titre">Tests physiques</h2>
    ${cartesTests(aujourdhui)}
  `;

  activerGraphes(racine);
  brancherTests(racine);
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

// ---------- Tests ----------

function lireNombre(texte) {
  const t = String(texte).trim().replace(',', '.');
  if (t === '') return null;
  const n = Number(t);
  return Number.isFinite(n) ? n : NaN;
}

function grapheTest(test, i, dates) {
  const res = resultatsTests()[test.nom] || {};
  const etiquettes = dates.map(formatCourt);
  const note = test.nom ? (plusBasEstMieux(test) ? '(plus bas = mieux)' : '(plus haut = mieux)') : '';
  let series;
  if (parJambe(test)) {
    series = [
      { nom: 'Gauche', couleur: SERIE_1, valeurs: dates.map((_, k) => res[k]?.g ?? null) },
      { nom: 'Droite', couleur: SERIE_2, valeurs: dates.map((_, k) => res[k]?.d ?? null) },
    ];
  } else {
    series = [{ nom: test.nom, couleur: SERIE_1, valeurs: dates.map((_, k) => (typeof res[k] === 'number' ? res[k] : null)) }];
  }
  let messages = '';
  if (parJambe(test)) {
    dates.forEach((d, k) => {
      const r = res[k];
      if (r && typeof r.g === 'number' && typeof r.d === 'number' && Math.max(r.g, r.d) > 0) {
        const ecart = Math.abs(r.g - r.d) / Math.max(r.g, r.d);
        if (ecart > 0.2) {
          const faible = r.g < r.d ? 'gauche' : 'droite';
          messages += `<p class="message-test">⚠️ ${esc(formatCourt(d))} : écart de ${Math.round(ecart * 100)} % → une série de plus sur la jambe ${faible}.</p>`;
        }
      }
    });
  }
  return messages + courbeTests({ etiquettes, series, unite: test.unite, titre: 'Évolution', note });
}

function cartesTests(aujourdhui) {
  const dates = datesDesTests();
  const prochaine = dates.findIndex((d) => d >= aujourdhui);
  return programme().tests.map((test, i) => {
    const res = resultatsTests()[test.nom] || {};
    const lignes = dates.map((d, k) => {
      const val = res[k];
      const champs = parJambe(test)
        ? `<input class="saisie-test" inputmode="decimal" data-test="${i}" data-k="${k}" data-cote="g" value="${val?.g ?? ''}" placeholder="G" aria-label="${esc(test.nom)} ${esc(d)} gauche">
           <input class="saisie-test" inputmode="decimal" data-test="${i}" data-k="${k}" data-cote="d" value="${val?.d ?? ''}" placeholder="D" aria-label="${esc(test.nom)} ${esc(d)} droite">`
        : `<input class="saisie-test" inputmode="decimal" data-test="${i}" data-k="${k}" value="${typeof val === 'number' ? val : ''}" placeholder="—" aria-label="${esc(test.nom)} ${esc(d)}">`;
      return `
        <div class="ligne-test ${k === prochaine ? 'prochaine' : ''}">
          <a href="#/jour/${d}" class="date-test">${esc(formatCourt(d))}${k === prochaine ? ' <small>prochain</small>' : ''}</a>
          <div class="champs">${champs}</div>
          <span class="unite">${esc(test.unite === 'répétitions' ? 'rép.' : test.unite)}</span>
        </div>`;
    }).join('');
    return `
      <section class="carte test">
        <h2>${esc(test.nom)}</h2>
        <p class="aide">${esc(test.protocole)}</p>
        <div class="lignes-test">${lignes}</div>
        <div class="resultat-test" data-graphe="${i}">${grapheTest(test, i, dates)}</div>
      </section>`;
  }).join('');
}

function brancherTests(racine) {
  const tests = programme().tests;
  const dates = datesDesTests();
  racine.querySelectorAll('.saisie-test').forEach((champ) => {
    champ.addEventListener('change', () => {
      const test = tests[Number(champ.dataset.test)];
      const k = champ.dataset.k;
      const n = lireNombre(champ.value);
      if (Number.isNaN(n)) {
        champ.classList.add('invalide');
        return;
      }
      champ.classList.remove('invalide');
      if (champ.dataset.cote) {
        const actuel = { ...(resultatsTests()[test.nom]?.[k] || {}) };
        if (n === null) delete actuel[champ.dataset.cote];
        else actuel[champ.dataset.cote] = n;
        majTest(test.nom, k, Object.keys(actuel).length ? actuel : null);
      } else {
        majTest(test.nom, k, n);
      }
      const zone = racine.querySelector(`[data-graphe="${champ.dataset.test}"]`);
      zone.innerHTML = grapheTest(test, Number(champ.dataset.test), dates);
      activerGraphes(zone);
    });
  });
}
