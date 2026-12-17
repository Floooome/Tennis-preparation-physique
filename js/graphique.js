// Graphiques en SVG, sans bibliothèque.
// - courbeJours : une valeur par jour (douleur, fatigue) dans le temps
// Toucher (ou survoler) un graphique affiche la valeur la plus proche.

import { esc } from './ui.js';
import { ecartJours, formatCourt, parseISO } from './dates.js';

export const SERIE_1 = '#257de0';
export const SERIE_2 = '#f47230';
const ALERTE = '#c81e1e';

const W = 340;
const H = 170;
const M = { g: 30, d: 14, h: 14, b: 26 };
const largeur = W - M.g - M.d;
const hauteur = H - M.h - M.b;

const fmtMois = new Intl.DateTimeFormat('fr-FR', { month: 'short' });

function grilleY(yMin, yMax, ticks, yPx) {
  return ticks.map((t) => `
    <line class="grille" x1="${M.g}" x2="${W - M.d}" y1="${yPx(t)}" y2="${yPx(t)}"/>
    <text class="axe" x="${M.g - 6}" y="${yPx(t) + 4}" text-anchor="end">${t}</text>`).join('');
}

// points : [{ date, valeur }] ; seuil : valeur au-delà de laquelle un point est en alerte
export function courbeJours({ points, debut, fin, yMin, yMax, seuil, auDela, titre }) {
  const n = Math.max(1, ecartJours(debut, fin));
  const x = (d) => M.g + (ecartJours(debut, d) / n) * largeur;
  const y = (v) => M.h + (1 - (v - yMin) / (yMax - yMin)) * hauteur;
  const enAlerte = (v) => (auDela ? v > seuil : v >= seuil);

  // Mois en abscisse
  let mois = '';
  const d0 = parseISO(debut);
  for (let d = new Date(d0.getFullYear(), d0.getMonth() + 1, 1); d <= parseISO(fin); d.setMonth(d.getMonth() + 1)) {
    const iso = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-01`;
    mois += `<line class="repere" x1="${x(iso)}" x2="${x(iso)}" y1="${H - M.b}" y2="${H - M.b + 4}"/>
      <text class="axe" x="${x(iso)}" y="${H - 8}" text-anchor="middle">${esc(fmtMois.format(d))}</text>`;
  }

  // Ligne coupée quand plus de 7 jours séparent deux saisies
  let chemin = '';
  points.forEach((p, i) => {
    const coupe = i === 0 || ecartJours(points[i - 1].date, p.date) > 7;
    chemin += `${coupe ? 'M' : 'L'}${x(p.date).toFixed(1)},${y(p.valeur).toFixed(1)}`;
  });

  const marques = points.map((p) => `<circle class="point" cx="${x(p.date)}" cy="${y(p.valeur)}" r="4.5"
    fill="${enAlerte(p.valeur) ? ALERTE : SERIE_1}"/>`).join('');

  const donnees = points.map((p) => ({
    x: x(p.date),
    y: y(p.valeur),
    t: `${formatCourt(p.date)} : ${p.valeur}/10${enAlerte(p.valeur) ? ' ⚠️ au-dessus du seuil' : ''}`,
  }));

  return `
    <figure class="graphe" data-points='${esc(JSON.stringify(donnees))}'>
      <figcaption>${esc(titre)}</figcaption>
      ${points.length ? '' : '<p class="aide">Pas encore de saisie.</p>'}
      <svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${esc(titre)}">
        ${grilleY(yMin, yMax, [yMin, Math.round((yMin + yMax) / 2), yMax], y)}
        <line class="seuil" x1="${M.g}" x2="${W - M.d}" y1="${y(seuil)}" y2="${y(seuil)}"/>
        <text class="axe seuil-texte" x="${M.g + 4}" y="${y(seuil) - 4}" text-anchor="start">seuil ${seuil}</text>
        ${mois}
        <path class="ligne" d="${chemin}" stroke="${SERIE_1}"/>
        ${marques}
        <line class="viseur" y1="${M.h}" y2="${H - M.b}" visibility="hidden"/>
      </svg>
      <div class="infobulle" hidden></div>
    </figure>`;
}

// Infobulle : point le plus proche du doigt / de la souris.
export function activerGraphes(racine) {
  racine.querySelectorAll('figure.graphe').forEach((fig) => {
    const svg = fig.querySelector('svg');
    const bulle = fig.querySelector('.infobulle');
    const viseur = fig.querySelector('.viseur');
    if (!svg || !bulle) return;
    const points = JSON.parse(fig.dataset.points || '[]');
    if (!points.length) return;

    const montrer = (e) => {
      const r = svg.getBoundingClientRect();
      const echelle = r.width / W;
      const vx = (e.clientX - r.left) / echelle;
      let meilleur = points[0];
      for (const p of points) if (Math.abs(p.x - vx) < Math.abs(meilleur.x - vx)) meilleur = p;
      viseur.setAttribute('x1', meilleur.x);
      viseur.setAttribute('x2', meilleur.x);
      viseur.setAttribute('visibility', 'visible');
      bulle.textContent = meilleur.t;
      bulle.hidden = false;
      const gauche = Math.min(Math.max(meilleur.x * echelle, 70), r.width - 70);
      bulle.style.left = `${gauche + svg.offsetLeft}px`;
      bulle.style.top = `${meilleur.y * echelle + svg.offsetTop - 12}px`;
    };
    const cacher = () => {
      bulle.hidden = true;
      viseur.setAttribute('visibility', 'hidden');
    };
    svg.addEventListener('pointermove', montrer);
    svg.addEventListener('pointerdown', montrer);
    svg.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') cacher(); });
  });
}
