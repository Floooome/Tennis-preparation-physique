// Aide au choix des charges (data/charges.json) et mémoire des poids utilisés.
// - chargesPour(texte) : exercices « avec poids » trouvés dans le texte d'un exercice
// - champsCharges(...)  : petits champs « kg » + bouton « Quel poids ? » sous l'exercice
// - les poids sont enregistrés dans le suivi du jour : jours[date].charges = { rowing: 12, ... }

import { esc } from './ui.js';
import { toutLeSuivi } from './store.js';
import { formatCourt } from './dates.js';

let donnees = { correspondances: [], blocs: {} };

export async function chargerCharges() {
  try {
    const rep = await fetch('data/charges.json');
    if (rep.ok) donnees = await rep.json();
  } catch (e) {
    console.warn('Aide aux charges indisponible', e);
  }
}

// Texte d'un exercice → liste d'exercices avec poids (souvent 0 ou 1, parfois 2).
export function chargesPour(texte) {
  let t = String(texte || '').toLowerCase();
  const liste = [];
  for (const c of donnees.correspondances) {
    if (!t.includes(c.motif)) continue;
    if (c.id && !liste.some((x) => x.id === c.id)) liste.push(c);
    t = t.split(c.motif).join(' ');
  }
  return liste;
}

// Poids notés avant cette date pour un exercice, du plus récent au plus ancien.
export function historique(id, avant) {
  const jours = toutLeSuivi().jours || {};
  return Object.keys(jours)
    .filter((iso) => iso < avant && jours[iso].charges && jours[iso].charges[id] != null)
    .sort()
    .reverse()
    .map((iso) => ({ iso, kg: jours[iso].charges[id] }));
}

const nombre = (kg) => String(kg).replace('.', ',');

// Lit un poids saisi (« 12,5 » ou « 12.5 ») ; null si vide, NaN si invalide.
export function lirePoids(texte) {
  const t = String(texte || '').trim().replace(',', '.');
  if (!t) return null;
  const n = Number(t);
  return Number.isFinite(n) && n >= 0 && n <= 500 ? n : NaN;
}

// Champs sous un exercice : « Poids : [  ] kg · Quel poids ? » + rappel de la dernière fois.
export function champsCharges(texte, iso, bloc, suivi) {
  const liste = chargesPour(texte);
  if (!liste.length) return '';
  const notes = suivi.charges || {};
  return liste.map((c) => {
    const passe = historique(c.id, iso)[0];
    const valeur = notes[c.id] != null ? nombre(notes[c.id]) : '';
    return `
      <div class="charge">
        ${liste.length > 1 ? `<span class="charge-nom">${esc(c.nom)}</span>` : ''}
        <label>
          <span class="charge-titre">Poids</span>
          <input type="text" inputmode="decimal" autocomplete="off" data-act="charge" data-id="${esc(c.id)}"
                 value="${esc(valeur)}" placeholder="${passe ? esc(nombre(passe.kg)) : '–'}" aria-label="Poids utilisé, ${esc(c.nom)}">
          <span class="charge-unite">${esc(c.unite.replace(' par ', '/'))}</span>
        </label>
        <button type="button" class="lien charge-aide" data-charge="${esc(c.id)}" data-bloc="${bloc}" data-iso="${iso}">Quel poids ?</button>
        ${passe ? `<small class="charge-passe">Dernière fois : ${esc(nombre(passe.kg))} ${esc(c.unite)} (${esc(formatCourt(passe.iso))})</small>` : ''}
      </div>`;
  }).join('');
}

function fiche(id) {
  return donnees.correspondances.find((c) => c.id === id);
}

function ouvrir(id, bloc, iso, allegee) {
  const c = fiche(id);
  if (!c) return;
  const b = donnees.blocs[bloc] || {};
  const passes = historique(id, iso).slice(0, 5);
  let fenetre = document.getElementById('aide-charge');
  if (!fenetre) {
    fenetre = document.createElement('dialog');
    fenetre.id = 'aide-charge';
    fenetre.className = 'fenetre';
    document.body.append(fenetre);
    fenetre.addEventListener('click', (e) => {
      if (e.target === fenetre || e.target.closest('[data-fermer]')) fenetre.close();
    });
  }
  fenetre.innerHTML = `
    <div class="fenetre-contenu" tabindex="-1" autofocus>
      <p class="fenetre-titre">⚖️ Quel poids pour : ${esc(c.nom)} ?</p>
      <p>${esc(donnees.regle || '')}</p>
      ${b.texte ? `<p class="encart"><strong>Bloc ${esc(bloc)} · ${esc(b.reserve)}</strong><br>${esc(b.texte)}</p>` : ''}
      ${allegee ? `<p class="encart">${esc(donnees.semaine_allegee || '')}</p>` : ''}
      ${c.materiel ? `<p><strong>Matériel :</strong> ${esc(c.materiel)}</p>` : ''}
      ${c.conseil ? `<p>${esc(c.conseil)}</p>` : ''}
      ${passes.length
        ? `<p><strong>Tes derniers poids :</strong> ${passes.map((p) => `${esc(nombre(p.kg))} ${esc(c.unite)} le ${esc(formatCourt(p.iso))}`).join(' · ')}</p>`
        : `<p><strong>La première fois :</strong></p><ol>${(donnees.premiere_fois || []).map((t) => `<li>${esc(t)}</li>`).join('')}</ol>`}
      <p><strong>Pour progresser :</strong> ${esc(donnees.progression || '')}</p>
      <p class="attention">⚠️ ${esc(donnees.douleur || '')}</p>
      <p class="aide">Conseils généraux ajoutés à l'application (le programme ne donne pas de poids).</p>
      <button type="button" class="bouton large" data-fermer>Fermer</button>
    </div>`;
  if (fenetre.showModal) fenetre.showModal();
  else fenetre.setAttribute('open', '');
  fenetre.scrollTop = 0; // commencer en haut du texte
}

// Un seul écouteur pour toute l'application.
export function activerAideCharges(estAllegee) {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-charge]');
    if (!b) return;
    e.preventDefault();
    ouvrir(b.dataset.charge, b.dataset.bloc, b.dataset.iso, estAllegee(b.dataset.iso));
  });
}
