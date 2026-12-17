// Illustrations des exercices (data/illustrations.json).
// - 2 photos (départ / arrivée) affichées en alternance = animation d'environ 2,5 s
// - 1 photo ou 1 dessin fixe = position à tenir
// - 1 dessin .svg animé
// Une vignette s'affiche à côté de l'exercice ; la toucher ouvre l'illustration en grand.

import { esc } from './ui.js';

let donnees = { catalogue: {}, correspondances: [], credits: {} };

export async function chargerIllustrations() {
  try {
    const rep = await fetch('data/illustrations.json');
    if (rep.ok) donnees = await rep.json();
  } catch (e) {
    console.warn('Illustrations indisponibles', e);
  }
}

// Texte d'un exercice → liste d'illustrations (ex. « Extension triceps + curl » → 2 illustrations).
export function illustrationsPour(texte) {
  let t = String(texte || '').toLowerCase();
  const ids = [];
  for (const c of donnees.correspondances) {
    if (!t.includes(c.motif)) continue;
    for (const id of c.illustrations) if (!ids.includes(id) && donnees.catalogue[id]) ids.push(id);
    t = t.split(c.motif).join(' ');
  }
  return ids.map((id) => ({ id, ...donnees.catalogue[id] }));
}

function image(ill, classe) {
  if (ill.images.length >= 2) {
    return `<span class="illu ${classe} alterne">
      <img src="${esc(ill.images[0])}" alt="" loading="lazy" decoding="async">
      <img src="${esc(ill.images[1])}" alt="" loading="lazy" decoding="async">
    </span>`;
  }
  return `<span class="illu ${classe}"><img src="${esc(ill.images[0])}" alt="" loading="lazy" decoding="async"></span>`;
}

// Petite vignette à placer à droite d'un exercice (vide s'il n'y a pas d'illustration).
export function vignette(texte) {
  const liste = illustrationsPour(texte);
  if (!liste.length) return '';
  return `<button type="button" class="vignette" data-illu="${esc(texte)}" aria-label="Voir l'illustration : ${esc(texte)}">
    ${image(liste[0], 'petite')}
    ${liste.length > 1 ? `<span class="plus">+${liste.length - 1}</span>` : ''}
  </button>`;
}

// Grande illustration, directement dans la page (séance guidée).
export function illustrationGrande(texte) {
  const liste = illustrationsPour(texte);
  if (!liste.length) return '';
  return `<div class="illus-grandes">${liste.map((ill) => image(ill, 'grande')).join('')}</div>`;
}

function credits(liste) {
  const sources = [...new Set(liste.map((i) => i.source))];
  return sources.map((s) => donnees.credits?.[s]).filter(Boolean).join(' · ');
}

// Fenêtre plein écran avec l'illustration animée.
function ouvrir(texte) {
  const liste = illustrationsPour(texte);
  if (!liste.length) return;
  let fenetre = document.getElementById('visionneuse');
  if (!fenetre) {
    fenetre = document.createElement('dialog');
    fenetre.id = 'visionneuse';
    document.body.append(fenetre);
    fenetre.addEventListener('click', (e) => {
      if (e.target === fenetre || e.target.closest('[data-fermer]')) fenetre.close();
    });
  }
  const anime = liste.some((i) => i.anime);
  fenetre.innerHTML = `
    <div class="visionneuse-contenu">
      <p class="visionneuse-titre">${esc(texte)}</p>
      ${liste.map((ill) => image(ill, 'grande')).join('')}
      <p class="aide">${anime ? 'Mouvement en boucle' : 'Position à tenir'} · ${esc(credits(liste))}</p>
      <button type="button" class="bouton large" data-fermer>Fermer</button>
    </div>`;
  if (fenetre.showModal) fenetre.showModal();
  else fenetre.setAttribute('open', '');
}

// Un seul écouteur pour toute l'application.
export function activerVisionneuse() {
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-illu]');
    if (!b) return;
    e.preventDefault();
    ouvrir(b.dataset.illu);
  });
}

// Liste de toutes les images (pour le fonctionnement hors connexion).
export function toutesLesImages() {
  return Object.values(donnees.catalogue).flatMap((i) => i.images);
}
