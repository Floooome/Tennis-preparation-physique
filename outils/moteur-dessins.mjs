// Petit moteur de dessins animés : une silhouette en traits, définie par des « poses ».
// Chaque dessin = 1 pose (image fixe) ou plusieurs poses (animation en boucle).
// Le moteur calcule les images intermédiaires et écrit un fichier SVG animé (balises <animate>).
//
// Angles en degrés, direction absolue : 0 = vers le bas, 90 = vers la droite, 180 = vers le haut, 270 = vers la gauche.

export const L = { tronc: 50, cou: 15, tete: 10, bras: 27, avantBras: 25, cuisse: 40, jambe: 38, pied: 13 };

const COUL = { corps: '#0f2a4a', loin: '#7f95b4', objet: '#8b939e', elastique: '#e06200', sol: '#c4c9d1', texte: '#0f2a4a' };

const rad = (a) => (a * Math.PI) / 180;
const vers = ([x, y], a, l) => [x + Math.sin(rad(a)) * l, y + Math.cos(rad(a)) * l];
const lerp = (a, b, t) => a + (b - a) * t;

// Interpole deux poses (tous les nombres, récursivement). Les valeurs non numériques viennent de la 1re pose.
function melanger(a, b, t) {
  if (typeof a === 'number' && typeof b === 'number') return lerp(a, b, t);
  if (Array.isArray(a)) return a.map((v, i) => melanger(v, b?.[i], t));
  if (a && typeof a === 'object') {
    const r = {};
    for (const k of Object.keys(a)) r[k] = b && k in b ? melanger(a[k], b[k], t) : a[k];
    return r;
  }
  return a;
}

// Résolution d'un membre à 2 segments : par angles, par cible (cinématique inverse) ou par points.
function membre(racine, spec, l1, l2) {
  if (spec.a) {
    const j = vers(racine, spec.a[0], l1);
    return [j, vers(j, spec.a[1], l2)];
  }
  if (spec.milieu && spec.bout) return [spec.milieu, spec.bout];
  const cible = spec.bout;
  const dx = cible[0] - racine[0];
  const dy = cible[1] - racine[1];
  let d = Math.hypot(dx, dy);
  const max = l1 + l2 - 0.01;
  let bout = cible;
  if (d > max) {
    bout = [racine[0] + (dx / d) * max, racine[1] + (dy / d) * max];
    d = max;
  }
  const base = Math.atan2(dy, dx);
  const ang = Math.acos(Math.min(1, Math.max(-1, (l1 * l1 + d * d - l2 * l2) / (2 * l1 * d))));
  const s = spec.plie ?? 1;
  const j = [racine[0] + Math.cos(base + s * ang) * l1, racine[1] + Math.sin(base + s * ang) * l1];
  return [j, bout];
}

// Pose → liste de segments / cercles / polylignes (identifiés, pour l'animation).
function dessinerPose(p) {
  const traits = [];
  const ronds = [];
  const lignes = [];
  const pts = {};
  const echelle = p.echelle ?? 1;
  const LL = Object.fromEntries(Object.entries(L).map(([k, v]) => [k, v * echelle]));

  if (p.hanche) {
    const h = p.hanche;
    const cou = vers(h, p.tronc ?? 180, LL.tronc);
    const tete = vers(cou, p.teteA ?? p.tronc ?? 180, LL.cou);
    const ep = p.epaules ?? 0;
    const ba = p.bassin ?? 0;
    const perp = (pt, a, w) => [pt[0] - Math.cos(rad(a)) * w, pt[1] + Math.sin(rad(a)) * w];
    const ta = p.tronc ?? 180;
    const epP = perp(cou, ta, ep);
    const epL = perp(cou, ta, -ep);
    const haP = perp(h, ta, ba);
    const haL = perp(h, ta, -ba);
    Object.assign(pts, { hanche: h, cou, tete, epauleP: epP, epauleL: epL, hancheP: haP, hancheL: haL });

    for (const c of ['L', 'P']) {
      const couleur = p.vue === 'face' ? COUL.corps : c === 'L' ? COUL.loin : COUL.corps;
      const jb = p.jambes?.[c];
      if (jb) {
        const [genou, cheville] = membre(c === 'P' ? haP : haL, jb, LL.cuisse, LL.jambe);
        const piedA = jb.pied ?? 90;
        const pied = vers(cheville, piedA, LL.pied * (jb.piedL ?? 1));
        Object.assign(pts, { [`genou${c}`]: genou, [`cheville${c}`]: cheville, [`pied${c}`]: pied });
        traits.push([`cuisse${c}`, c === 'P' ? haP : haL, genou, couleur, 8]);
        traits.push([`jambe${c}`, genou, cheville, couleur, 7]);
        traits.push([`pied${c}`, cheville, pied, couleur, 6]);
        if (jb.orteils !== undefined) {
          const o = vers(pied, jb.orteils, 5 * echelle);
          pts[`orteils${c}`] = o;
          traits.push([`orteils${c}`, pied, o, couleur, 5]);
        }
      }
      const br = p.bras?.[c];
      if (br) {
        const ep2 = c === 'P' ? epP : epL;
        const [coude, main] = membre(ep2, br, LL.bras, LL.avantBras);
        Object.assign(pts, { [`coude${c}`]: coude, [`main${c}`]: main });
        traits.push([`bras${c}`, ep2, coude, couleur, 7]);
        traits.push([`avantBras${c}`, coude, main, couleur, 6]);
      }
    }
    traits.push(['tronc', h, cou, COUL.corps, 10]);
    if (ep) traits.push(['epaules', epP, epL, COUL.corps, 8]);
    if (ba) traits.push(['bassin', haP, haL, COUL.corps, 8]);
    traits.push(['couTrait', cou, tete, COUL.corps, 6]);
    ronds.push(['tete', tete, LL.tete, COUL.corps]);
  }

  const point = (x) => (typeof x === 'string' ? pts[x] : x);
  (p.objets || []).forEach((o, i) => {
    const id = `o${i}`;
    if (o.t === 'trait') traits.push([id, point(o.de), point(o.a), o.c || COUL.objet, o.e || 5, o.avant]);
    else if (o.t === 'elastique') traits.push([id, point(o.de), point(o.a), COUL.elastique, 3, true]);
    else if (o.t === 'baton') {
      const a = point(o.de);
      const b = point(o.a);
      const n = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
      const ext = o.ext ?? 12;
      const ux = (b[0] - a[0]) / n;
      const uy = (b[1] - a[1]) / n;
      traits.push([id, [a[0] - ux * ext, a[1] - uy * ext], [b[0] + ux * ext, b[1] + uy * ext], o.c || COUL.elastique, o.e || 4, true]);
    } else if (o.t === 'haltere') {
      const m = point(o.ou);
      const a = o.angle ?? 0;
      const d1 = vers(m, a + 90, 7);
      const d2 = vers(m, a - 90, 7);
      traits.push([id, d1, d2, COUL.objet, 4, true]);
      ronds.push([`${id}a`, d1, 4.5, COUL.objet, true]);
      ronds.push([`${id}b`, d2, 4.5, COUL.objet, true]);
    } else if (o.t === 'rond') ronds.push([id, point(o.c), o.r, o.couleur || COUL.objet, o.avant]);
    else if (o.t === 'ligne') lignes.push([id, o.pts.map(point), o.c || COUL.objet, o.e || 4, o.avant, o.ferme]);
  });
  return { traits, ronds, lignes };
}

// Construit le SVG (fixe si une seule pose, sinon animé en boucle).
export function construireSVG(def) {
  const { poses, largeur = 240, hauteur = 180, duree = 1.25, fond = [], textes = [] } = def;
  const images = [];
  const legendes = [];
  if (poses.length === 1) {
    images.push(dessinerPose(poses[0]));
  } else {
    const M = 16; // images par transition
    const H = def.pause ?? 5; // images de pause sur chaque pose
    for (let i = 0; i < poses.length; i++) {
      const a = poses[i];
      const b = poses[(i + 1) % poses.length];
      for (let k = 0; k < H; k++) { images.push(dessinerPose(a)); legendes.push(i); }
      for (let k = 0; k < M; k++) {
        const t = (1 - Math.cos((Math.PI * k) / M)) / 2;
        images.push(dessinerPose(melanger(a, b, t)));
        legendes.push(t < 0.5 ? i : (i + 1) % poses.length);
      }
    }
    images.push(images[0]);
    legendes.push(0);
  }

  const total = duree * poses.length;
  const r1 = (v) => Math.round(v * 10) / 10;
  const anim = (attr, valeurs) => {
    const v = valeurs.map(r1);
    if (v.every((x) => x === v[0])) return { fixe: v[0] };
    return { anim: `<animate attributeName="${attr}" dur="${total}s" repeatCount="indefinite" values="${v.join(';')}"/>`, fixe: v[0] };
  };

  const premier = images[0];
  const elementsTrait = (avant) => premier.traits.filter((t) => !!t[5] === avant).map((t) => {
    const idx = premier.traits.indexOf(t);
    const at = {
      x1: anim('x1', images.map((im) => im.traits[idx][1][0])),
      y1: anim('y1', images.map((im) => im.traits[idx][1][1])),
      x2: anim('x2', images.map((im) => im.traits[idx][2][0])),
      y2: anim('y2', images.map((im) => im.traits[idx][2][1])),
    };
    return `<line x1="${at.x1.fixe}" y1="${at.y1.fixe}" x2="${at.x2.fixe}" y2="${at.y2.fixe}" stroke="${t[3]}" stroke-width="${t[4]}" stroke-linecap="round">${['x1', 'y1', 'x2', 'y2'].map((k) => at[k].anim || '').join('')}</line>`;
  }).join('');
  const elementsRond = (avant) => premier.ronds.filter((r) => !!r[4] === avant).map((r) => {
    const idx = premier.ronds.indexOf(r);
    const cx = anim('cx', images.map((im) => im.ronds[idx][1][0]));
    const cy = anim('cy', images.map((im) => im.ronds[idx][1][1]));
    return `<circle cx="${cx.fixe}" cy="${cy.fixe}" r="${r[2]}" fill="${r[3]}">${cx.anim || ''}${cy.anim || ''}</circle>`;
  }).join('');
  const elementsLigne = (avant) => premier.lignes.filter((l) => !!l[4] === avant).map((l) => {
    const idx = premier.lignes.indexOf(l);
    const vals = images.map((im) => im.lignes[idx][1].map((p) => `${r1(p[0])},${r1(p[1])}`).join(' '));
    const varie = vals.some((v) => v !== vals[0]);
    const balise = l[5] ? 'polygon' : 'polyline';
    const style = l[5] ? `fill="${l[2]}" stroke="none"` : `fill="none" stroke="${l[2]}" stroke-width="${l[3]}" stroke-linecap="round" stroke-linejoin="round"`;
    return `<${balise} points="${vals[0]}" ${style}>${varie ? `<animate attributeName="points" dur="${total}s" repeatCount="indefinite" values="${vals.join(';')}"/>` : ''}</${balise}>`;
  }).join('');

  // Légendes par pose (ex. « Y », « T », « W »)
  let txt = '';
  if (poses.some((p) => p.legende)) {
    poses.forEach((p, i) => {
      if (!p.legende) return;
      const valeurs = legendes.map((l) => (l === i ? 1 : 0));
      const pl = def.posLegende || { x: largeur / 2, y: 24 };
      txt += `<text x="${pl.x}" y="${pl.y}" text-anchor="middle" font-family="system-ui,sans-serif" font-size="${pl.taille || 18}" font-weight="800" fill="${COUL.texte}" opacity="${valeurs[0]}">${p.legende}<animate attributeName="opacity" dur="${total}s" repeatCount="indefinite" calcMode="discrete" values="${valeurs.join(';')}"/></text>`;
    });
  }
  for (const t of textes) {
    txt += `<text x="${t.x}" y="${t.y}" text-anchor="${t.ancre || 'middle'}" font-family="system-ui,sans-serif" font-size="${t.taille || 12}" font-weight="700" fill="${t.c || '#5a6372'}">${t.texte}</text>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${largeur} ${hauteur}" width="${largeur * 2}" height="${hauteur * 2}">`
    + `<rect width="${largeur}" height="${hauteur}" fill="#f4f6f9"/>`
    + fond.join('')
    + elementsLigne(false) + elementsRond(false) + elementsTrait(false)
    + elementsLigne(true) + elementsRond(true) + elementsTrait(true)
    + txt
    + '</svg>';
}

// Éléments de décor fixes
export const decor = {
  sol: (y = 165, x1 = 0, x2 = 240) => `<line x1="${x1}" y1="${y}" x2="${x2}" y2="${y}" stroke="${COUL.sol}" stroke-width="4"/>`,
  mur: (x, y1 = 10, y2 = 165) => `<rect x="${x - 8}" y="${y1}" width="8" height="${y2 - y1}" fill="#d5dae1"/>`,
  boite: (x, y, w, h) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="3" fill="#cfd5dd"/>`,
  tapis: (x, y, w) => `<rect x="${x}" y="${y}" width="${w}" height="5" rx="2" fill="#9cc3e6"/>`,
  porte: (x, y1 = 20, y2 = 165) => `<rect x="${x - 5}" y="${y1}" width="10" height="${y2 - y1}" fill="#b89b72"/>`,
  ancre: (x, y) => `<circle cx="${x}" cy="${y}" r="4" fill="${COUL.objet}"/>`,
  fleche: (x1, y1, x2, y2) => `<defs><marker id="pointe" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path d="M0,0 L10,5 L0,10 z" fill="#e06200"/></marker></defs><line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#e06200" stroke-width="2.5" stroke-dasharray="4 3" marker-end="url(#pointe)"/>`,
};
