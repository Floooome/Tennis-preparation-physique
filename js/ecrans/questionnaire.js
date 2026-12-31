// Écran « Questionnaire » : quelques questions pour créer un plan sur mesure.
// Affiché au premier lancement, puis depuis Réglages (« Refaire le questionnaire »).
// Les réponses (profil) et le plan fabriqué sont enregistrés dans les réglages.

import { joursDuCalendrier, utiliserPlan, appliquerRecalages, vacances } from '../programme.js';
import { reglages, majReglages, aDuSuivi } from '../store.js';
import { aujourdhuiISO, ajouterJours, formatLong, lundiDe, ecartJours } from '../dates.js';
import { contenuPlan, genererPlan, seancesMaximum, joursDisponibles } from '../generateur.js';
import { esc } from '../ui.js';

const JOURS = ['lundi', 'mardi', 'mercredi', 'jeudi', 'vendredi', 'samedi', 'dimanche'];
const MAX_ZONES = 4;
const ETAPES = ['Objectif et durée', 'Zones prioritaires', 'Disponibilités', 'Matériel', 'Récapitulatif'];

let etape = 0;
let r = null; // réponses en cours

function reponsesParDefaut() {
  const g = reglages();
  if (g.profil) {
    const p = { doubles: false, semaines: 12, ...g.profil, zones: [...g.profil.zones], tennis: [...g.profil.tennis] };
    delete p.libelle; // anciens profils : objectif avec une date précise
    return p;
  }
  return {
    objectif: 'competition',
    semaines: 12,
    zones: [],
    tennis: ['lundi'],
    seances: 4,
    doubles: false,
    duree: 45,
    materiel: 'halteres',
  };
}

export function afficherQuestionnaire(conteneur, depart) {
  if (depart === 'debut' || !r) {
    etape = 0;
    r = reponsesParDefaut();
  }
  const racine = document.createElement('div');
  conteneur.replaceChildren(racine);
  const q = contenuPlan().questions;
  const premierLancement = !reglages().choixPlan;

  const contenuEtape = [etapeObjectif, etapeZones, etapeDispos, etapeMateriel, etapeRecap][etape](q);
  racine.innerHTML = `
    <h1 class="titre-ecran">📝 Mon plan sur mesure</h1>
    <div class="progres-questions">${ETAPES.map((_, i) => `<i class="${i < etape ? 'fait' : i === etape ? 'actuel' : ''}"></i>`).join('')}</div>
    <p class="aide">Étape ${etape + 1} sur ${ETAPES.length} : ${ETAPES[etape]}</p>
    <section class="carte questionnaire">${contenuEtape}</section>
    <p class="message-questionnaire" aria-live="polite"></p>
    <div class="navigation-questions">
      ${etape > 0 ? '<button class="bouton secondaire" data-q="precedent">‹ Précédent</button>' : ''}
      ${etape < ETAPES.length - 1
        ? '<button class="bouton" data-q="suivant">Suivant ›</button>'
        : '<button class="bouton valider-plan" data-q="creer">✓ Créer mon plan</button>'}
    </div>
    ${premierLancement && etape === 0 ? `
      <p class="aide centre">Vous préférez suivre le programme prévu par le coach, sans questionnaire ?</p>
      <button class="bouton secondaire large" data-q="coach">Garder le programme du coach</button>` : ''}
    ${!premierLancement ? '<a class="lien centre bloc" href="#/reglages">Annuler</a>' : ''}
  `;
  brancher(conteneur, racine, q);
}

// ---------- Étapes ----------

// Premier jour du nouveau plan : aujourd'hui, ou demain si des cases sont déjà cochées aujourd'hui.
function debutPlan() {
  const a = aujourdhuiISO();
  return aDuSuivi(a) ? ajouterJours(a, 1) : a;
}
// Dernier jour : un dimanche, pour que les semaines du plan soient complètes (lundi → dimanche).
// La 1re semaine compte si elle a au moins 4 jours (début du lundi au jeudi), sinon elle s'ajoute.
function finPlan(debut, semaines) {
  const lundi = lundiDe(debut);
  const joursPremiereSemaine = 7 - ecartJours(lundi, debut);
  return ajouterJours(lundi, semaines * 7 - 1 + (joursPremiereSemaine < 4 ? 7 : 0));
}

function etapeObjectif(q) {
  const debut = debutPlan();
  return `
    <h2>Quel est votre objectif ?</h2>
    <div class="choix">
      ${q.objectifs.map((o) => `
        <label class="option ${r.objectif === o.id ? 'choisie' : ''}">
          <input type="radio" name="objectif" value="${o.id}" ${r.objectif === o.id ? 'checked' : ''}>
          <span>${esc(o.nom)}</span>
        </label>`).join('')}
    </div>
    <p class="etiquette">Durée du programme</p>
    <div class="segments plusieurs-lignes quatre">
      ${q.durees_programme.map((n) => `<button type="button" class="segment ${r.semaines === n ? 'choisi' : ''}" data-semaines="${n}">${n} sem.</button>`).join('')}
    </div>
    <p class="aide">Du ${esc(formatLong(debut))} au ${esc(formatLong(finPlan(debut, r.semaines)))}.
      ${['competition', 'tournoi'].includes(r.objectif) ? 'La dernière semaine est allégée (affûtage) pour arriver en forme.' : ''}</p>`;
}

function etapeZones(q) {
  return `
    <h2>Quelles zones voulez-vous renforcer en priorité ?</h2>
    <p class="aide">Touchez-les dans l'ordre d'importance (${MAX_ZONES} au maximum). Touchez de nouveau pour retirer.</p>
    <div class="choix zones">
      ${q.zones.map((z) => {
        const rang = r.zones.indexOf(z.id);
        return `<button type="button" class="option ${rang >= 0 ? 'choisie' : ''}" data-zone="${z.id}">
          <span class="rang">${rang >= 0 ? rang + 1 : ''}</span><span>${esc(z.nom)}</span></button>`;
      }).join('')}
    </div>`;
}

function etapeDispos(q) {
  return `
    <h2>Vos disponibilités</h2>
    <p class="etiquette">Jours de tennis au club</p>
    <div class="jours-semaine">
      ${JOURS.map((j) => `<button type="button" class="jour-choix ${r.tennis.includes(j) ? 'choisi' : ''}" data-tennis="${j}" aria-pressed="${r.tennis.includes(j)}">${j.slice(0, 3)}</button>`).join('')}
    </div>
    <p class="etiquette">Séances de préparation physique par semaine (en plus du tennis)</p>
    <div class="segments plusieurs-lignes">
      ${q.seances_par_semaine.map((n) => `<button type="button" class="segment ${r.seances === n ? 'choisi' : ''}" data-seances="${n}">${n}</button>`).join('')}
    </div>
    <p class="etiquette">Journées doubles (cardio le matin, renforcement l'après-midi)</p>
    <div class="segments">
      <button type="button" class="segment ${r.doubles ? '' : 'choisi'}" data-doubles="non">Non</button>
      <button type="button" class="segment ${r.doubles ? 'choisi' : ''}" data-doubles="oui">Oui</button>
    </div>
    <p class="aide">${aideDispos()}</p>
    <p class="etiquette">Durée maximale d'une séance</p>
    <div class="segments">
      ${q.durees.map((n) => `<button type="button" class="segment ${r.duree === n ? 'choisi' : ''}" data-duree="${n}">${n} min</button>`).join('')}
    </div>
    <p class="aide">Il reste toujours au moins un jour de repos complet par semaine.</p>`;
}

// Explique combien de séances rentrent dans la semaine avec les jours de tennis choisis.
function aideDispos() {
  const jours = joursDisponibles(r.tennis);
  const max = seancesMaximum(r);
  const texte = r.doubles
    ? `Avec les journées doubles, chaque cardio est placé le matin d'un jour de renforcement : plus de jours de repos. Jusqu'à ${max} séances par semaine sur ${jours} jours.`
    : `${jours} jours libres pour la préparation physique : jusqu'à ${max} séances par semaine. Pour en faire plus, choisissez les journées doubles.`;
  return r.seances > max ? `⚠️ ${texte}` : texte;
}

function etapeMateriel(q) {
  return `
    <h2>Quel matériel avez-vous ?</h2>
    <div class="choix">
      ${q.materiel.map((m) => `
        <label class="option ${r.materiel === m.id ? 'choisie' : ''}">
          <input type="radio" name="materiel" value="${m.id}" ${r.materiel === m.id ? 'checked' : ''}>
          <span>${esc(m.nom)}</span>
        </label>`).join('')}
    </div>`;
}

function etapeRecap(q) {
  const nom = (liste, id) => liste.find((x) => x.id === id)?.nom || id;
  const debut = debutPlan();
  return `
    <h2>Votre plan</h2>
    <ul class="recap">
      <li><strong>Objectif :</strong> ${esc(nom(q.objectifs, r.objectif))}</li>
      <li><strong>Durée :</strong> ${r.semaines} semaines, du ${esc(formatLong(debut))} au ${esc(formatLong(finPlan(debut, r.semaines)))}</li>
      <li><strong>Zones prioritaires :</strong> ${r.zones.length ? r.zones.map((z, i) => `${i + 1}. ${esc(nom(q.zones, z))}`).join(', ') : 'aucune (plan équilibré)'}</li>
      <li><strong>Tennis :</strong> ${r.tennis.length ? esc(r.tennis.join(', ')) : 'aucun jour fixe'}</li>
      <li><strong>Préparation physique :</strong> ${r.seances} séances par semaine, ${r.duree} min maximum${r.doubles ? ', journées doubles (cardio le matin, renforcement l\'après-midi)' : ''}</li>
      <li><strong>Matériel :</strong> ${esc(nom(q.materiel, r.materiel))}</li>
    </ul>
    <p class="aide">Le plan suit 4 blocs (fondations, force, puissance, affûtage), avec une semaine allégée sur 4.
      Les exercices de mobilité viennent de la bibliothèque gratuite GOWOD.
      ${reglages().choixPlan ? 'Les jours déjà passés et ce que vous avez coché sont conservés.' : ''}</p>`;
}

// ---------- Actions ----------

function brancher(conteneur, racine, q) {
  const reafficher = () => afficherQuestionnaire(conteneur);
  const message = (t) => { racine.querySelector('.message-questionnaire').textContent = t; };

  racine.querySelectorAll('input[name="objectif"]').forEach((el) => {
    el.onchange = () => { r.objectif = el.value; reafficher(); };
  });
  racine.querySelectorAll('[data-semaines]').forEach((b) => { b.onclick = () => { r.semaines = Number(b.dataset.semaines); reafficher(); }; });
  racine.querySelectorAll('input[name="materiel"]').forEach((el) => {
    el.onchange = () => { r.materiel = el.value; reafficher(); };
  });
  racine.querySelectorAll('[data-zone]').forEach((b) => {
    b.onclick = () => {
      const z = b.dataset.zone;
      if (r.zones.includes(z)) r.zones = r.zones.filter((x) => x !== z);
      else if (r.zones.length < MAX_ZONES) r.zones.push(z);
      else { message(`${MAX_ZONES} zones au maximum : retirez-en une d'abord.`); return; }
      reafficher();
    };
  });
  racine.querySelectorAll('[data-tennis]').forEach((b) => {
    b.onclick = () => {
      const j = b.dataset.tennis;
      r.tennis = r.tennis.includes(j) ? r.tennis.filter((x) => x !== j) : [...r.tennis, j];
      if (7 - r.tennis.length < 2) {
        r.tennis = r.tennis.filter((x) => x !== j);
        message('Il faut garder au moins 2 jours sans tennis.');
        return;
      }
      reafficher();
    };
  });
  racine.querySelectorAll('[data-seances]').forEach((b) => { b.onclick = () => { r.seances = Number(b.dataset.seances); reafficher(); }; });
  racine.querySelectorAll('[data-doubles]').forEach((b) => { b.onclick = () => { r.doubles = b.dataset.doubles === 'oui'; reafficher(); }; });
  racine.querySelectorAll('[data-duree]').forEach((b) => { b.onclick = () => { r.duree = Number(b.dataset.duree); reafficher(); }; });

  const bouton = (nom, fn) => { const b = racine.querySelector(`[data-q="${nom}"]`); if (b) b.onclick = fn; };
  bouton('precedent', () => { etape--; reafficher(); });
  bouton('suivant', () => {
    if (etape === 2 && r.seances > seancesMaximum(r)) {
      message(r.doubles
        ? `Trop de séances pour vos jours libres : ${seancesMaximum(r)} au maximum, ou retirez un jour de tennis.`
        : `${seancesMaximum(r)} séances au maximum sans journées doubles. Choisissez « Journées doubles : Oui » ou moins de séances.`);
      return;
    }
    etape++;
    reafficher();
  });
  bouton('coach', () => {
    majReglages((g) => { g.choixPlan = 'coach'; });
    r = null;
    location.hash = '#/jour';
  });
  bouton('creer', () => {
    creerPlan(r);
    r = null;
    location.hash = '#/jour';
  });
}

// Fabrique et enregistre le plan. Les jours déjà passés du plan actuel sont gardés tels quels.
export function creerPlan(profil) {
  // Si des cases sont déjà cochées aujourd'hui, le nouveau plan commence demain (pour ne rien décaler).
  const debut = debutPlan();
  profil = { ...profil, date: finPlan(debut, profil.semaines) };
  // Jours passés gardés : seulement à partir du premier jour où quelque chose a été coché
  // (sinon le plan commencerait avant aujourd'hui avec des jours jamais faits).
  const passes = joursDuCalendrier().filter((j) => j.date < debut);
  const premier = passes.findIndex((j) => aDuSuivi(j.date));
  const historique = (premier < 0 ? [] : passes.slice(premier)).map(({ dateProgramme, repete, ...j }) => j);
  const plan = genererPlan(profil, debut, vacances, historique);
  majReglages((g) => {
    g.profil = profil;
    g.plan = plan;
    g.choixPlan = 'sur-mesure';
    g.recalages = [];
    g.dateMatch = null;
    g.recalageRefuse = null;
  });
  appliquerRecalages([]);
  utiliserPlan(plan);
}

// Revenir au programme du coach (le plan sur mesure est oublié, le suivi coché est gardé).
export function revenirAuCoach() {
  majReglages((g) => {
    g.choixPlan = 'coach';
    g.plan = null;
    g.recalages = [];
    g.dateMatch = null;
    g.recalageRefuse = null;
  });
  appliquerRecalages([]);
  utiliserPlan(null);
}
