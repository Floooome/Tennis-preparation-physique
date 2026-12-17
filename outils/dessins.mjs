// Génère les dessins animés des exercices absents de la banque de photos.
// Lancement (depuis le dossier du projet) :  node outils/dessins.mjs
// Résultat : illustrations/dessins/*.svg

import fs from 'fs';
import { construireSVG, decor } from './moteur-dessins.mjs';

const SOL = 165;
const dessins = {};

// Debout de profil, tourné vers la droite
const debout = (x = 120, extra = {}) => ({
  hanche: [x, 86], tronc: 180,
  jambes: { P: { a: [0, 0], pied: 90 }, L: { a: [0, 0], pied: 90 } },
  bras: { P: { a: [8, 8] }, L: { a: [352, 352] } },
  ...extra,
});

// ---------- Y-T-W allongé sur le ventre (vu du dessus) ----------
{
  const base = (bP, bL, legende) => ({
    legende, vue: 'face', hanche: [158, 95], tronc: 270, epaules: 14, bassin: 8,
    jambes: { P: { a: [86, 90], pied: 90 }, L: { a: [94, 90], pied: 90 } },
    bras: { P: { a: bP }, L: { a: bL } },
  });
  dessins.ytw = {
    fond: [decor.boite(25, 55, 200, 82)],
    textes: [{ x: 120, y: 172, texte: 'Vu du dessus · pouces vers le plafond' }],
    poses: [
      base([240, 242], [300, 298], 'Y'),
      base([182, 182], [358, 358], 'T'),
      base([152, 222], [28, 318], 'W'),
    ],
  };
}

// ---------- Glissés au mur ----------
{
  const pose = (ua, fa) => ({
    vue: 'face', echelle: 0.88, hanche: [120, 96], tronc: 180, epaules: 14, bassin: 7,
    jambes: { P: { a: [4, 2], pied: 90, piedL: 0.6 }, L: { a: [356, 358], pied: 270, piedL: 0.6 } },
    bras: { P: { a: [ua, fa] }, L: { a: [360 - ua, 360 - fa] } },
  });
  dessins['glisses-mur'] = {
    fond: [decor.boite(40, 8, 160, 157), decor.sol(SOL)],
    textes: [{ x: 120, y: 177, texte: 'Dos, coudes et mains contre le mur' }],
    poses: [pose(100, 180), pose(148, 165)],
  };
}

// ---------- Relevés de pointe de pied, dos au mur ----------
{
  const pose = (pied) => ({
    hanche: [84, 88], tronc: 188,
    jambes: { P: { bout: [128, 161], plie: -1, pied }, L: { bout: [124, 161], plie: -1, pied } },
    bras: { P: { a: [8, 6] }, L: { a: [4, 2] } },
  });
  dessins['releves-pointe'] = {
    fond: [decor.mur(72), decor.sol(SOL)],
    textes: [{ x: 160, y: 60, texte: 'Talons au sol', taille: 11 }, { x: 160, y: 75, texte: 'pointes vers le haut', taille: 11 }],
    poses: [pose(90), pose(128)],
  };
}

// ---------- Marche sur les talons puis sur les pointes ----------
{
  dessins['talons-pointes'] = {
    fond: [decor.sol(SOL)],
    duree: 1.4,
    posLegende: { x: 182, y: 40, taille: 15 },
    poses: [
      {
        legende: 'Sur les talons', hanche: [120, 88], tronc: 182,
        jambes: { P: { bout: [140, 160], plie: -1, pied: 128 }, L: { bout: [102, 160], plie: -1, pied: 128 } },
        bras: { P: { a: [-20, -10] }, L: { a: [25, 40] } },
      },
      {
        legende: 'Sur les pointes', hanche: [120, 77], tronc: 178,
        jambes: { P: { bout: [104, 151], plie: -1, pied: 40 }, L: { bout: [136, 151], plie: -1, pied: 40 } },
        bras: { P: { a: [25, 40] }, L: { a: [-20, -10] } },
      },
    ],
  };
}

// ---------- Serviette ramassée avec les orteils ----------
{
  const pose = (orteils, serviette) => ({
    hanche: [92, 120], tronc: 178,
    jambes: {
      P: { a: [90, 2], pied: 90, orteils },
      L: { a: [86, 358], pied: 90, orteils: 90 },
    },
    bras: { P: { bout: [126, 118], plie: 1 }, L: { bout: [120, 120], plie: 1 } },
    objets: [{ t: 'ligne', pts: serviette, c: '#e06200', e: 5, avant: true }],
  });
  dessins.serviette = {
    fond: [decor.boite(58, 124, 46, 41), decor.sol(SOL)],
    textes: [{ x: 120, y: 18, texte: 'Les orteils attrapent la serviette', taille: 11 }],
    poses: [
      pose(90, [[140, 163], [170, 163], [195, 163], [222, 163]]),
      pose(35, [[140, 163], [152, 155], [164, 163], [196, 163]]),
    ],
  };
}

// ---------- Genou vers le mur, talon au sol ----------
{
  const pose = (hanche, tronc) => ({
    hanche, tronc,
    jambes: { P: { bout: [176, 161], plie: -1, pied: 90 }, L: { bout: [104, 161], plie: -1, pied: 90 } },
    bras: { P: { bout: [196, 60], plie: 1 }, L: { bout: [196, 70], plie: 1 } },
  });
  dessins['genou-mur'] = {
    fond: [decor.mur(208), decor.sol(SOL)],
    textes: [{ x: 70, y: 40, texte: 'Le genou touche le mur,', taille: 11 }, { x: 70, y: 55, texte: 'le talon reste au sol', taille: 11 }],
    poses: [pose([134, 86], 172), pose([150, 98], 166)],
  };
}

// ---------- 90/90 hanches au sol (vu de face) ----------
{
  const pose = (legende, gP, cP, gL, cL) => ({
    legende, vue: 'face', hanche: [120, 140], tronc: 180, epaules: 14, bassin: 10,
    jambes: { P: { milieu: gP, bout: cP, pied: 180, piedL: 0.01 }, L: { milieu: gL, bout: cL, pied: 180, piedL: 0.01 } },
    bras: { P: { bout: [160, 150], plie: -1 }, L: { bout: [80, 150], plie: 1 } },
  });
  dessins['90-90'] = {
    fond: [decor.sol(SOL)],
    textes: [{ x: 120, y: 177, texte: 'Les genoux basculent d\'un côté à l\'autre', taille: 11 }],
    duree: 1.1,
    poses: [
      pose('', [172, 158], [126, 162], [76, 152], [64, 140]),
      pose('', [150, 108], [164, 161], [90, 108], [76, 161]),
      pose('', [176, 140], [164, 152], [68, 158], [114, 162]),
      pose('', [150, 108], [164, 161], [90, 108], [76, 161]),
    ],
  };
}

// ---------- Fente avant avec rotation du buste ----------
{
  const pose = (dx) => ({
    hanche: [112, 112], tronc: 180,
    jambes: { P: { bout: [150, 161], plie: -1, pied: 90 }, L: { bout: [66, 158], plie: -1, pied: 50 } },
    bras: {
      P: { milieu: [112 + dx * 0.5, 64], bout: [112 + dx, 64] },
      L: { milieu: [126, 64], bout: [152, 64] },
    },
  });
  dessins['fente-rotation'] = {
    fond: [decor.sol(SOL)],
    textes: [{ x: 120, y: 18, texte: 'Le buste tourne vers la jambe avant', taille: 11 }],
    poses: [pose(52), pose(-50)],
  };
}

// ---------- Balancers de jambe avant-arrière ----------
dessins.balancier = {
  fond: [decor.sol(SOL)],
  duree: 0.9,
  poses: [
    { ...debout(120), jambes: { P: { a: [110, 100], pied: 160 }, L: { a: [0, 0], pied: 90 } }, bras: { P: { a: [-35, -30] }, L: { a: [40, 50] } } },
    { ...debout(120), jambes: { P: { a: [-35, -25], pied: 40 }, L: { a: [0, 0], pied: 90 } }, bras: { P: { a: [40, 50] }, L: { a: [-35, -30] } } },
  ],
};

// ---------- Rotation thoracique à quatre pattes ----------
{
  const pose = (coude, main) => ({
    hanche: [78, 118], tronc: 100, teteA: 110,
    jambes: { P: { a: [0, 270], pied: 270, piedL: 0.7 }, L: { a: [4, 270], pied: 270, piedL: 0.7 } },
    bras: { P: { milieu: coude, bout: main }, L: { a: [2, 0] } },
  });
  dessins['rotation-4pattes'] = {
    fond: [decor.tapis(30, SOL - 2, 180), decor.sol(SOL)],
    textes: [{ x: 120, y: 18, texte: 'Main derrière la tête, le coude monte', taille: 11 }],
    poses: [pose([134, 136], [143, 112]), pose([124, 82], [141, 100])],
  };
}

// ---------- Passages d'épaules au bâton ----------
{
  const pose = (a, legende) => ({
    ...debout(120), legende, echelle: 0.88, hanche: [120, 96],
    bras: { P: { a: [a, a] }, L: { a: [a + 4, a + 4] } },
    objets: [{ t: 'rond', c: 'mainP', r: 6, couleur: '#e06200', avant: true }],
  });
  dessins['passages-epaules'] = {
    fond: [decor.sol(SOL)],
    textes: [{ x: 120, y: 177, texte: 'Bras tendus, bâton tenu large', taille: 11 }],
    duree: 1,
    posLegende: { x: 192, y: 40, taille: 15 },
    poses: [pose(40, 'Devant'), pose(180, ''), pose(318, 'Derrière'), pose(180, '')],
  };
}

// ---------- Pronation-supination avec un marteau ----------
{
  const pose = (bout, legende) => ({
    legende, vue: 'face', hanche: [120, 128], tronc: 180, epaules: 16, bassin: 9,
    bras: { P: { milieu: [140, 104], bout: [146, 100] }, L: { milieu: [98, 108], bout: [104, 112] } },
    objets: [
      { t: 'trait', de: 'mainP', a: bout, c: '#8b5a2b', e: 5, avant: true },
      { t: 'rond', c: bout, r: 7, couleur: '#5c636e', avant: true },
      { t: 'rond', c: 'mainP', r: 6, couleur: '#0f2a4a', avant: true },
    ],
  });
  dessins.pronation = {
    fond: [decor.boite(40, 112, 160, 10)],
    textes: [{ x: 120, y: 177, texte: 'Avant-bras posé, seul le poignet tourne', taille: 11 }],
    duree: 1,
    posLegende: { x: 120, y: 30, taille: 15 },
    poses: [pose([146, 62], ''), pose([180, 82], 'Paume vers le haut'), pose([146, 62], ''), pose([112, 82], 'Paume vers le bas')],
  };
}

// ---------- Rotation du haut du dos allongé sur le côté (vu du dessus) ----------
{
  const pose = (coude, main) => ({
    vue: 'face', hanche: [158, 92], tronc: 270, epaules: 0, bassin: 0,
    jambes: { P: { a: [358, 88], pied: 90 }, L: { a: [8, 92], pied: 90 } },
    bras: { P: { milieu: coude, bout: main }, L: { a: [0, 0] } },
  });
  dessins['rotation-cote'] = {
    fond: [decor.boite(30, 30, 190, 125)],
    textes: [{ x: 120, y: 172, texte: 'Vu du dessus · le bras s\'ouvre, le regard suit', taille: 11 }],
    poses: [pose([111, 119], [111, 144]), pose([108, 66], [108, 41])],
  };
}

// ---------- Étirements fixes ----------
dessins['avant-bras'] = {
  fond: [decor.sol(SOL)],
  textes: [{ x: 120, y: 177, texte: 'Bras tendu, paume vers le sol, tirer les doigts', taille: 11 }],
  poses: [{
    ...debout(100),
    bras: { P: { a: [90, 90] }, L: { bout: [158, 50], plie: 1 } },
    objets: [{ t: 'trait', de: 'mainP', a: [156, 50], c: '#0f2a4a', e: 5, avant: true }],
  }],
};

dessins['pectoraux-porte'] = {
  fond: [decor.porte(121), decor.sol(SOL)],
  textes: [{ x: 60, y: 110, texte: 'Avant-bras', taille: 11 }, { x: 60, y: 124, texte: 'sur le cadre', taille: 11 }, { x: 60, y: 138, texte: 'de porte', taille: 11 }],
  poses: [{
    hanche: [142, 88], tronc: 170,
    jambes: { P: { bout: [172, 161], plie: -1, pied: 90 }, L: { bout: [124, 161], plie: -1, pied: 90 } },
    bras: { P: { a: [270, 180] }, L: { a: [10, 20] } },
  }],
};

dessins['ischios-marche'] = {
  fond: [decor.boite(158, 137, 52, 28), decor.sol(SOL)],
  textes: [{ x: 120, y: 177, texte: 'Jambe tendue sur la marche, dos droit', taille: 11 }],
  poses: [{
    hanche: [117, 88], tronc: 148,
    jambes: { P: { bout: [180, 132], plie: -1, pied: 150 }, L: { a: [0, 0], pied: 90 } },
    bras: { P: { bout: [142, 104], plie: 1 }, L: { bout: [136, 106], plie: 1 } },
  }],
};

dessins['quadriceps-debout'] = {
  fond: [decor.sol(SOL)],
  textes: [{ x: 60, y: 60, texte: 'Talon vers', taille: 11 }, { x: 60, y: 74, texte: 'la fesse', taille: 11 }],
  poses: [{
    hanche: [130, 86], tronc: 182,
    jambes: { P: { a: [342, 206], pied: 250 }, L: { a: [0, 0], pied: 90 } },
    bras: { P: { bout: [112, 90], plie: -1 }, L: { a: [120, 110] } },
  }],
};

// ---------- Montées sur pointes genou fléchi (soléaire) ----------
{
  const pose = (h, ch, pied) => ({
    hanche: h, tronc: 172,
    jambes: { P: { bout: ch, plie: -1, pied }, L: { bout: [ch[0] - 4, ch[1]], plie: -1, pied } },
    bras: { P: { bout: [186, 66], plie: 1 }, L: { bout: [186, 74], plie: 1 } },
  });
  dessins['mollets-genou-flechi'] = {
    fond: [decor.mur(198), decor.sol(SOL)],
    textes: [{ x: 60, y: 30, texte: 'Genoux fléchis,', taille: 11 }, { x: 60, y: 44, texte: 'monter sur les pointes', taille: 11 }],
    poses: [pose([112, 98], [128, 161], 90), pose([112, 88], [128, 151], 36)],
  };
}

// ---------- Rotation externe bras à 90° (position de service) ----------
{
  const pose = (main) => ({
    vue: 'face', hanche: [110, 88], tronc: 180, epaules: 15, bassin: 8,
    jambes: { P: { a: [4, 2], pied: 90, piedL: 0.6 }, L: { a: [356, 358], pied: 270, piedL: 0.6 } },
    bras: { P: { milieu: [152, 38], bout: main }, L: { a: [356, 358] } },
    objets: [{ t: 'haltere', ou: 'mainP', angle: 90 }],
  });
  dessins['rotation-90'] = {
    fond: [decor.sol(SOL)],
    textes: [{ x: 190, y: 120, texte: 'Coude à hauteur', taille: 11 }, { x: 190, y: 134, texte: 'd\'épaule', taille: 11 }],
    poses: [pose([156, 58]), pose([152, 12])],
  };
}

// ---------- Schémas sur le court (vus du dessus) ----------
const terrain = [
  '<rect x="20" y="12" width="200" height="156" fill="#3f8f5a"/>',
  '<g stroke="#ffffff" stroke-width="2" fill="none"><rect x="30" y="20" width="180" height="140"/><line x1="30" y1="70" x2="210" y2="70"/><line x1="120" y1="70" x2="120" y2="160"/><line x1="30" y1="20" x2="210" y2="20" stroke-width="4"/></g>',
];
const plot = (x, y) => `<polygon points="${x},${y - 7} ${x - 6},${y + 5} ${x + 6},${y + 5}" fill="#ff9f1c" stroke="#ffffff" stroke-width="1.5"/>`;
const joueur = (c, legende) => ({ legende, objets: [{ t: 'rond', c, r: 8, couleur: '#ffffff' }, { t: 'rond', c, r: 5, couleur: '#0f2a4a' }] });

{
  const centre = [120, 120];
  const plots = [[40, 120], [50, 40], [120, 30], [190, 40], [200, 120]];
  const poses = [];
  for (const p of plots) poses.push(joueur(centre), joueur(p));
  dessins.etoile = {
    fond: [...terrain, ...plots.map((p) => `<line x1="120" y1="120" x2="${p[0]}" y2="${p[1]}" stroke="#ffffff" stroke-width="1.5" stroke-dasharray="4 4"/>`), ...plots.map((p) => plot(...p))],
    duree: 0.45, pause: 2, largeur: 240, hauteur: 180,
    poses,
  };
}
{
  const centre = [120, 100];
  const coins = [[60, 50], [180, 50], [180, 150], [60, 150]];
  const poses = [];
  for (const p of coins) poses.push(joueur(centre), joueur(p));
  dessins['4-coins'] = {
    fond: [...terrain, ...coins.map((p) => plot(...p)), plot(120, 100)],
    duree: 0.45, pause: 2,
    poses,
  };
}
{
  const fond = [
    '<rect x="0" y="0" width="240" height="180" fill="#e9eef3"/>',
    '<line x1="40" y1="40" x2="40" y2="150" stroke="#0f2a4a" stroke-width="3"/>',
    '<line x1="200" y1="40" x2="200" y2="150" stroke="#0f2a4a" stroke-width="3"/>',
    plot(40, 95), plot(200, 95),
  ];
  dessins.navettes = {
    fond,
    textes: [{ x: 120, y: 30, texte: 'Aller-retour, toucher la ligne', taille: 12 }],
    duree: 1, pause: 3,
    poses: [joueur([46, 95]), joueur([194, 95])],
  };
  dessins.sprints = {
    fond: [
      '<rect x="0" y="0" width="240" height="180" fill="#e9eef3"/>',
      '<line x1="30" y1="60" x2="30" y2="130" stroke="#0f2a4a" stroke-width="3"/>',
      plot(115, 95), plot(200, 95),
      '<line x1="115" y1="110" x2="115" y2="120" stroke="#5a6372" stroke-width="2"/>',
    ],
    textes: [{ x: 30, y: 150, texte: 'Départ', taille: 12 }, { x: 115, y: 150, texte: '5 m', taille: 12 }, { x: 200, y: 150, texte: '10 m', taille: 12 }],
    duree: 0.9, pause: 6,
    poses: [joueur([36, 95]), joueur([200, 95])],
  };
}

// ---------- Écriture des fichiers ----------
const dossier = new URL('../illustrations/dessins/', import.meta.url);
fs.mkdirSync(dossier, { recursive: true });
for (const [id, def] of Object.entries(dessins)) {
  fs.writeFileSync(new URL(`${id}.svg`, dossier), construireSVG(def));
}
console.log(`${Object.keys(dessins).length} dessins écrits dans illustrations/dessins/`);
