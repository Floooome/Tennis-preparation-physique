// Écran « Aujourd'hui » : séance(s) du jour, cases à cocher, routines, étirements, saisie rapide.

import {
  jourDuProgramme, premierJour, dernierJour, vacances, estJourDeTest,
  couleurType, LIBELLES_TYPES, decouperSeance, routine,
} from '../programme.js';
import { suiviJour, majJour, reglages, aDesDonnees } from '../store.js';
import { ajouterJours, aujourdhuiISO, formatLong, ecartJours } from '../dates.js';
import { alertes, blocAlertes } from '../bilan.js';
import { esc, suivreDepliables, surGlisser } from '../ui.js';
import { vignette } from '../illustrations.js';
import { dureeSeance } from '../duree.js';

const TYPES_AVEC_ECHAUFFEMENT = ['renfo', 'cardio'];

export function afficherJour(conteneur, iso) {
  // Zone neuve à chaque affichage : les écouteurs d'événements ne s'empilent pas.
  const racine = document.createElement('div');
  conteneur.replaceChildren(racine);
  const aujourdhui = aujourdhuiISO();
  const jour = jourDuProgramme(iso);
  const aller = (d) => { location.hash = `#/jour/${d}`; };

  if (!jour) {
    racine.innerHTML = `
      <section class="carte vide">
        <h1>${esc(formatLong(iso))}</h1>
        <p>Ce jour est en dehors du programme (du ${esc(formatLong(premierJour()))} au ${esc(formatLong(dernierJour()))}).</p>
        <button class="bouton" data-aller="${iso < premierJour() ? premierJour() : dernierJour()}">
          ${iso < premierJour() ? 'Voir le 1er jour' : 'Voir le dernier jour'}
        </button>
      </section>`;
    racine.querySelector('[data-aller]').onclick = (e) => aller(e.currentTarget.dataset.aller);
    return;
  }

  const suivi = suiviJour(iso);
  const precedent = iso > premierJour() ? ajouterJours(iso, -1) : null;
  const suivant = iso < dernierJour() ? ajouterJours(iso, 1) : null;
  const vac = vacances(iso);
  const couleur = couleurType(jour.type);
  const seances = jour.seances.map(decouperSeance);

  racine.innerHTML = `
    <header class="entete-jour" style="--c:${couleur}">
      <div class="nav-jour">
        <button class="fleche" data-aller="${precedent ?? ''}" ${precedent ? '' : 'disabled'} aria-label="Jour précédent">‹</button>
        <div class="date">
          ${iso === aujourdhui ? '<span class="pastille">Aujourd\'hui</span>' : ''}
          <h1>${esc(capitaliser(formatLong(iso)))}</h1>
        </div>
        <button class="fleche" data-aller="${suivant ?? ''}" ${suivant ? '' : 'disabled'} aria-label="Jour suivant">›</button>
      </div>
      <p class="bloc">Bloc ${jour.bloc} – ${esc(jour.bloc_nom)} · semaine ${jour.semaine_du_bloc}</p>
      <div class="badges">
        <span class="badge type" style="background:${couleur}">${esc(LIBELLES_TYPES[jour.type] || jour.type)}</span>
        ${jour.semaine_allegee ? '<span class="badge allegee">Semaine allégée</span>' : ''}
        ${vac ? `<span class="badge vacances">Vacances de ${esc(vac.nom)}</span>` : ''}
        ${estJourDeTest(iso) ? '<span class="badge test">Jour de tests</span>' : ''}
        ${jour.repete ? '<span class="badge repetee">Semaine répétée (recalage)</span>' : ''}
      </div>
      ${iso !== aujourdhui && jourDuProgramme(aujourdhui) ? '<button class="lien" data-aller="' + aujourdhui + '">↩ Revenir à aujourd\'hui</button>' : ''}
    </header>

    ${iso === aujourdhui ? blocAlertes(alertes(aujourdhui)) + rappelSauvegarde(aujourdhui) : ''}
    ${estJourDeTest(iso) ? '<p class="carte info">📏 Jour de tests : notez vos résultats dans l\'écran <a href="#/suivi">Suivi</a>.</p>' : ''}
    ${TYPES_AVEC_ECHAUFFEMENT.includes(jour.type) ? blocEchauffement(iso) : ''}

    ${seances.map((s, si) => carteSeance(iso, jour, s, si, suivi)).join('')}

    ${carteEtirements(iso, suivi)}
    ${carteSaisie(suivi)}
  `;

  suivreDepliables(racine);
  racine.querySelectorAll('[data-aller]').forEach((b) => {
    if (b.dataset.aller) b.onclick = () => aller(b.dataset.aller);
  });
  surGlisser(racine, () => suivant && aller(suivant), () => precedent && aller(precedent));
  brancherEvenements(conteneur, racine, iso, jour, seances);
}

// Rappel d'export si la dernière sauvegarde date de plus de 7 jours.
function rappelSauvegarde(aujourdhui) {
  if (!aDesDonnees()) return '';
  const d = reglages().derniereSauvegarde;
  if (d && ecartJours(d.slice(0, 10), aujourdhui) < 7) return '';
  return `<p class="carte info">💾 Pensez à sauvegarder votre suivi (dernier export : ${d ? formatLong(d.slice(0, 10)) : 'jamais'}).
    <a href="#/reglages">Exporter</a></p>`;
}

function capitaliser(t) {
  return t.charAt(0).toUpperCase() + t.slice(1);
}

// ---------- Morceaux d'affichage ----------

function blocEchauffement(iso) {
  const r = routine('echauffement');
  return `
    <details class="carte depliable echauffement" data-id="${iso}-echauffement">
      <summary>🔥 ${esc(r.nom)}</summary>
      <ol>${r.exercices.map((e) => `<li><div class="ligne-exo"><span>${esc(e.nom)}</span>${vignette(e.nom)}</div></li>`).join('')}</ol>
    </details>`;
}

function carteSeance(iso, jour, seance, si, suivi) {
  const couleur = couleurType(jour.type);
  const faite = !!suivi.seances?.[si];
  let titre = seance.titre;
  if (!titre) titre = jour.seances.length === 1 ? jour.titre : seance.items[0].texte;

  if (jour.type === 'repos') {
    return `
      <section class="carte seance repos" style="--c:${couleur}">
        <h2>😴 ${esc(titre)}</h2>
        <p>${esc(seance.items.map((i) => i.texte).join(' · '))}</p>
      </section>`;
  }

  const items = seance.items.map((item, ii) => ligneExercice(iso, jour, item, `s${si}i${ii}`, suivi)).join('');
  const duree = /\d\s*min\b/.test(titre) ? '' : dureeSeance(seance, jour); // déjà dans le nom
  const { faits, total } = avancement(jour, seance, si, suivi);
  const etat = faite ? '<span class="seance-ok">✓ Faite</span>' : total > 1 ? `${faits}/${total} exercices` : '';
  return `
    <section class="carte seance ${faite ? 'est-faite' : ''}" style="--c:${couleur}">
      <details class="depliable seance-depliable" data-id="${iso}-seance-${si}">
        <summary>
          <span class="seance-entete">
            <span class="seance-nom">${esc(titre)}</span>
            <span class="seance-infos">${duree ? `⏱ ${esc(duree)}` : ''}${duree && etat ? ' · ' : ''}${etat}</span>
          </span>
        </summary>
        ${seance.modifs.length ? `<p class="modif">⚠️ ${esc(seance.modifs.join(' · '))}</p>` : ''}
        <ul class="exercices">${items}</ul>
        <label class="case grande faite">
          <input type="checkbox" data-act="seance" data-si="${si}" ${faite ? 'checked' : ''}>
          <span>Séance faite</span>
        </label>
      </details>
    </section>`;
}

// Nombre d'exercices cochés (les exercices d'une routine comptent un par un).
function avancement(jour, seance, si, suivi) {
  const exos = suivi.exos || {};
  let faits = 0;
  let total = 0;
  seance.items.forEach((item, ii) => {
    if (item.option) return;
    const cle = `s${si}i${ii}`;
    const r = item.routine ? routine(item.routine, jour.bloc) : null;
    if (r && r.exercices.length) {
      total += r.exercices.length;
      faits += r.exercices.filter((_, k) => exos[`${cle}r${k}`]).length;
    } else {
      total++;
      if (exos[cle]) faits++;
    }
  });
  return { faits, total };
}

function ligneExercice(iso, jour, item, cle, suivi) {
  const exos = suivi.exos || {};
  const r = item.routine ? routine(item.routine, jour.bloc) : null;

  if (!r || !r.exercices.length) {
    return `
      <li class="${item.option ? 'option' : ''}">
        <div class="ligne-exo">
          <label class="case">
            <input type="checkbox" data-act="exo" data-cle="${cle}" ${exos[cle] ? 'checked' : ''}>
            <span>${item.option ? '<em>En option :</em> ' : ''}${esc(item.texte)}</span>
          </label>
          ${vignette(item.texte)}
        </div>
      </li>`;
  }

  const n = r.exercices.length;
  const faits = r.exercices.filter((_, k) => exos[`${cle}r${k}`]).length;
  const tout = faits === n;
  return `
    <li class="avec-routine">
      <label class="case">
        <input type="checkbox" data-act="routine" data-cle="${cle}" data-n="${n}" ${tout ? 'checked' : ''}>
        <span>${esc(item.texte)} <small class="compteur">${faits}/${n}</small></span>
      </label>
      <details class="depliable routine" data-id="${iso}-${cle}">
        <summary>Voir le détail : ${esc(r.nom)}</summary>
        ${r.progression ? `<p class="progression"><strong>Bloc ${jour.bloc} :</strong> ${esc(r.progression)}</p>` : ''}
        <ul class="sous-exercices">
          ${r.exercices.map((e, k) => `
            <li>
              <div class="ligne-exo">
                <label class="case">
                  <input type="checkbox" data-act="sous" data-cle="${cle}r${k}" ${exos[`${cle}r${k}`] ? 'checked' : ''}>
                  <span>${esc(e.nom)}${e.series || e.reps ? `<small class="dose">${e.series ? `${e.series} × ` : ''}${esc(e.reps || '')}</small>` : ''}</span>
                </label>
                ${vignette(e.nom)}
              </div>
            </li>`).join('')}
        </ul>
        ${r.regles.length ? `<ul class="regles">${r.regles.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>` : ''}
      </details>
    </li>`;
}

function carteEtirements(iso, suivi) {
  const r = routine('etirements_soir');
  return `
    <section class="carte etirements">
      <label class="case grande">
        <input type="checkbox" data-act="etirements" ${suivi.etirements ? 'checked' : ''}>
        <span>🌙 Étirements du soir (10 min)</span>
      </label>
      <details class="depliable" data-id="${iso}-etirements">
        <summary>Voir les étirements</summary>
        <p class="aide">${esc(r.nom)}</p>
        <ul class="liste-simple">
          ${r.exercices.map((e) => `<li><div class="ligne-exo"><span>${esc(e.nom)} <small class="dose">${e.series} × ${esc(e.reps)}</small></span>${vignette(e.nom)}</div></li>`).join('')}
        </ul>
      </details>
    </section>`;
}

function echelle(champ, min, max, valeur, seuil) {
  let html = '';
  for (let v = min; v <= max; v++) {
    const niveau = v <= seuil ? 'ok' : v <= seuil + 3 ? 'moyen' : 'haut';
    html += `<button type="button" class="note ${valeur === v ? 'choisie ' + niveau : ''}" data-act="note" data-champ="${champ}" data-val="${v}">${v}</button>`;
  }
  return `<div class="echelle" role="group">${html}</div>`;
}

function carteSaisie(suivi) {
  return `
    <section class="carte saisie">
      <h2>Comment ça va ?</h2>
      <p class="etiquette">Douleur tibia <small>(0 = aucune)</small></p>
      ${echelle('tibia', 0, 10, suivi.tibia, 2)}
      <p class="etiquette">Douleur épaule / coude</p>
      ${echelle('epaule', 0, 10, suivi.epaule, 2)}
      <p class="etiquette">Fatigue <small>(1 = en forme, 10 = épuisé)</small></p>
      ${echelle('fatigue', 1, 10, suivi.fatigue, 4)}
      <label class="etiquette" for="note-libre">Note</label>
      <textarea id="note-libre" data-act="texte" rows="3" placeholder="Sensations, charges utilisées, sommeil…">${esc(suivi.note || '')}</textarea>
      <p class="enregistre" aria-live="polite"></p>
    </section>`;
}

// ---------- Réactions aux actions ----------

function brancherEvenements(conteneur, racine, iso, jour, seances) {
  const reafficher = () => {
    const y = window.scrollY;
    afficherJour(conteneur, iso);
    window.scrollTo(0, y);
  };

  // Coche automatiquement « séance faite » quand tous les exercices (hors option) sont cochés.
  const verifierSeance = (j, si) => {
    const s = seances[si];
    const tout = s.items.every((item, ii) => {
      if (item.option) return true;
      const cle = `s${si}i${ii}`;
      const r = item.routine ? routine(item.routine, jour.bloc) : null;
      if (r && r.exercices.length) return r.exercices.every((_, k) => j.exos[`${cle}r${k}`]);
      return j.exos[cle];
    });
    if (tout) j.seances[si] = true;
  };
  const siDe = (cle) => Number(cle.match(/^s(\d+)/)[1]);

  racine.addEventListener('change', (e) => {
    const el = e.target;
    const act = el.dataset.act;
    if (!act || act === 'texte') return;
    majJour(iso, (j) => {
      if (act === 'exo' || act === 'sous') {
        j.exos[el.dataset.cle] = el.checked;
        verifierSeance(j, siDe(el.dataset.cle));
      } else if (act === 'routine') {
        for (let k = 0; k < Number(el.dataset.n); k++) j.exos[`${el.dataset.cle}r${k}`] = el.checked;
        verifierSeance(j, siDe(el.dataset.cle));
      } else if (act === 'seance') {
        j.seances[el.dataset.si] = el.checked;
      } else if (act === 'etirements') {
        j.etirements = el.checked;
      }
    });
    reafficher();
  });

  racine.querySelectorAll('[data-act="note"]').forEach((b) => {
    b.onclick = () => {
      const champ = b.dataset.champ;
      const v = Number(b.dataset.val);
      majJour(iso, (j) => { j[champ] = j[champ] === v ? null : v; }); // retoucher = effacer
      reafficher();
    };
  });

  const zone = racine.querySelector('[data-act="texte"]');
  const info = racine.querySelector('.enregistre');
  let minuteur;
  zone.addEventListener('input', () => {
    clearTimeout(minuteur);
    minuteur = setTimeout(() => {
      majJour(iso, (j) => { j.note = zone.value; });
      info.textContent = 'Note enregistrée ✓';
    }, 400);
  });
}
