// Écran « Routines » : fiches consultables et séance guidée avec minuteur.
//
//   #/routines                 → liste des fiches
//   #/routines/tibia           → fiche d'une routine
//   #/routines/tibia/guide     → séance guidée

import { programme, routine, jourDuProgramme, premierJour, dernierJour, decouperSeance } from '../programme.js';
import { majJour, reglages, majReglages } from '../store.js';
import { aujourdhuiISO } from '../dates.js';
import { esc } from '../ui.js';
import { vignette, illustrationGrande } from '../illustrations.js';

const ORDRE = ['epaule_arriere', 'tibia', 'epaule_coude', 'mobilite_vendredi', 'etirements_soir', 'echauffement'];
const ICONES = {
  epaule_arriere: '💪', tibia: '🦵', epaule_coude: '🎾', mobilite_vendredi: '🧘', etirements_soir: '🌙', echauffement: '🔥',
};

function jourCourant() {
  let a = aujourdhuiISO();
  if (a < premierJour()) a = premierJour();
  if (a > dernierJour()) a = dernierJour();
  return jourDuProgramme(a);
}

// Renvoie une fonction de nettoyage (minuteur, écran allumé) appelée quand on quitte l'écran.
export function afficherRoutines(conteneur, cle, mode) {
  const racine = document.createElement('div');
  conteneur.replaceChildren(racine);
  if (cle && programme().routines[cle]) {
    if (mode === 'guide') return seanceGuidee(racine, cle);
    ficheRoutine(racine, cle);
  } else {
    listeRoutines(racine);
  }
  return null;
}

function listeRoutines(racine) {
  const bloc = jourCourant().bloc;
  racine.innerHTML = `
    <h1 class="titre-ecran">Routines</h1>
    <div class="liste-routines">
      ${ORDRE.filter((c) => programme().routines[c]).map((c) => {
        const r = routine(c, bloc);
        return `
          <a class="carte routine-lien" href="#/routines/${c}">
            <span class="icone" aria-hidden="true">${ICONES[c] || '📋'}</span>
            <span><strong>${esc(r.nom)}</strong>
            <small>${r.exercices.length} exercices${r.duree ? ` · ${r.duree} min` : ''}</small></span>
            <span class="chevron" aria-hidden="true">›</span>
          </a>`;
      }).join('')}
    </div>`;
}

function ficheRoutine(racine, cle) {
  const bloc = jourCourant().bloc;
  const r = routine(cle, bloc);
  const brut = programme().routines[cle];
  const blocs = programme().blocs;
  racine.innerHTML = `
    <a class="lien retour" href="#/routines">‹ Toutes les routines</a>
    <section class="carte">
      <h1>${ICONES[cle] || ''} ${esc(r.nom)}</h1>
      ${r.duree ? `<p class="aide">Durée : ${r.duree} min${brut.jours ? ` · ${esc(brut.jours.join(', '))}` : ''}</p>` : ''}
      <a class="bouton large" href="#/routines/${cle}/guide">▶ Démarrer la séance guidée</a>
    </section>
    ${brut.progression ? `
      <section class="carte">
        <h2>Progression</h2>
        <ul class="progressions">
          ${Object.entries(brut.progression).map(([b, t]) => `
            <li class="${Number(b) === bloc ? 'en-cours' : ''}">
              <strong>Bloc ${esc(b)}${blocs[b - 1] ? ` – ${esc(blocs[b - 1].nom)}` : ''}${Number(b) === bloc ? ' (en cours)' : ''}</strong>
              <span>${esc(t)}</span>
            </li>`).join('')}
        </ul>
      </section>` : ''}
    <section class="carte">
      <h2>Exercices</h2>
      <ol class="fiche-exercices">
        ${r.exercices.map((e) => `
          <li><div class="ligne-exo"><span>${esc(e.nom)}${e.series || e.reps ? `<strong class="dose-fiche">${e.series ? `${e.series} × ` : ''}${esc(e.reps || '')}</strong>` : ''}</span>${vignette(e.nom)}</div></li>`).join('')}
      </ol>
    </section>
    ${r.regles.length ? `
      <section class="carte">
        <h2>Règles</h2>
        <ul class="regles">${r.regles.map((t) => `<li>${esc(t)}</li>`).join('')}</ul>
      </section>` : ''}`;
}

// ---------- Séance guidée ----------

// "30 s par jambe" → 30 ; "1 min par pied" → 60 ; "15 par bras" → null
export function dureeEnSecondes(texte) {
  if (!texte) return null;
  const min = String(texte).match(/(\d+)\s*min\b/);
  if (min) return Number(min[1]) * 60;
  const s = String(texte).match(/(\d+)\s*s\b/);
  return s ? Number(s[1]) : null;
}

const formatTemps = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;

let audio = null;
function bip() {
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    [0, 0.25, 0.5].forEach((t) => {
      const o = audio.createOscillator();
      const g = audio.createGain();
      o.frequency.value = 880;
      g.gain.setValueAtTime(0.3, audio.currentTime + t);
      g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + t + 0.18);
      o.connect(g).connect(audio.destination);
      o.start(audio.currentTime + t);
      o.stop(audio.currentTime + t + 0.2);
    });
  } catch (e) { /* pas de son, tant pis */ }
  if (navigator.vibrate) navigator.vibrate([200, 100, 200]);
}

function seanceGuidee(racine, cle) {
  const jour = jourCourant();
  const r = routine(cle, jour.bloc);
  const exos = r.exercices.map((e) => ({
    ...e,
    series: e.series || 1,
    duree: dureeEnSecondes(e.reps) ?? (e.reps ? null : dureeEnSecondes(e.nom)),
  }));
  const st = { i: 0, serie: 1, phase: 'effort', fin: null, timer: null };
  let verrou = null;

  // Garde l'écran allumé pendant la séance (si le téléphone le permet).
  if (navigator.wakeLock) navigator.wakeLock.request('screen').then((v) => { verrou = v; }).catch(() => {});

  const recup = () => reglages().recup || 45;

  const arreterMinuteur = () => {
    clearInterval(st.timer);
    st.timer = null;
    st.fin = null;
  };

  const lancerMinuteur = (secondes, quandFini) => {
    arreterMinuteur();
    st.fin = Date.now() + secondes * 1000;
    st.timer = setInterval(() => {
      const reste = Math.max(0, Math.ceil((st.fin - Date.now()) / 1000));
      const aff = racine.querySelector('.chrono');
      if (aff) aff.textContent = formatTemps(reste);
      if (reste <= 0) {
        arreterMinuteur();
        bip();
        quandFini();
      }
    }, 200);
  };

  const exerciceSuivant = () => {
    arreterMinuteur();
    if (st.i < exos.length - 1) {
      st.i += 1;
      st.serie = 1;
      st.phase = 'effort';
    } else {
      st.phase = 'fin';
    }
    afficher();
  };

  const serieFaite = () => {
    arreterMinuteur();
    const e = exos[st.i];
    if (st.serie < e.series) {
      st.phase = 'repos';
      afficher();
      lancerMinuteur(recup(), () => {
        st.serie += 1;
        st.phase = 'effort';
        afficher();
      });
    } else if (st.i < exos.length - 1) {
      st.phase = 'repos-exo';
      afficher();
      lancerMinuteur(recup(), exerciceSuivant);
    } else {
      st.phase = 'fin';
      afficher();
    }
  };

  // Cocher la routine dans la séance d'aujourd'hui, si elle y figure.
  const cocherAujourdhui = () => {
    const iso = aujourdhuiISO();
    const j = jourDuProgramme(iso);
    if (!j) return false;
    let trouve = false;
    majJour(iso, (suivi) => {
      j.seances.map(decouperSeance).forEach((s, si) => {
        s.items.forEach((item) => {
          if (item.routine !== cle) return;
          trouve = true;
          r.exercices.forEach((_, k) => { suivi.exos[`s${si}i${item.n}r${k}`] = true; });
        });
      });
    });
    return trouve;
  };

  function afficher() {
    if (st.phase === 'fin') {
      const j = jourDuProgramme(aujourdhuiISO());
      const presente = j && j.seances.map(decouperSeance).some((s) => s.items.some((it) => it.routine === cle));
      racine.innerHTML = `
        <section class="carte guide fin">
          <p class="grand-emoji" aria-hidden="true">🎉</p>
          <h1>Routine terminée !</h1>
          ${presente ? '<button class="bouton large" data-g="cocher">✓ Cocher dans la séance d\'aujourd\'hui</button>' : ''}
          <p class="message-cocher" aria-live="polite"></p>
          <a class="bouton secondaire large" href="#/routines/${cle}">Retour à la fiche</a>
        </section>`;
      const b = racine.querySelector('[data-g="cocher"]');
      if (b) b.onclick = () => {
        cocherAujourdhui();
        b.remove();
        racine.querySelector('.message-cocher').innerHTML = 'Exercices cochés ✓ <a href="#/jour">Voir la séance du jour</a>';
      };
      return;
    }

    const e = exos[st.i];
    const enRepos = st.phase === 'repos' || st.phase === 'repos-exo';
    const prochain = st.phase === 'repos-exo' ? exos[st.i + 1] : e;
    racine.innerHTML = `
      <div class="guide-haut">
        <a class="lien" href="#/routines/${cle}">✕ Quitter</a>
        <span>Exercice ${st.i + 1} / ${exos.length}</span>
      </div>
      <div class="progres" aria-hidden="true">${exos.map((_, k) => `<i class="${k < st.i ? 'fait' : k === st.i ? 'actuel' : ''}"></i>`).join('')}</div>
      ${enRepos ? `
        <section class="carte guide repos-guide">
          <p class="phase">Récupération</p>
          <p class="chrono">${formatTemps(recup())}</p>
          <div class="ajuste">
            <button class="bouton secondaire" data-g="moins">−15 s</button>
            <button class="bouton secondaire" data-g="plus">+15 s</button>
          </div>
          <p class="ensuite">Ensuite : <strong>${esc(prochain.nom)}</strong>${st.phase === 'repos' ? ` — série ${st.serie + 1} / ${e.series}` : ''}</p>
          <button class="bouton large" data-g="passer">Passer la récupération ›</button>
        </section>` : `
        <section class="carte guide">
          ${illustrationGrande(e.nom)}
          <h1>${esc(e.nom)}</h1>
          <p class="serie">Série ${st.serie} / ${e.series}</p>
          ${e.reps ? `<p class="reps">${esc(e.reps)}</p>` : ''}
          ${r.progression ? `<p class="progression">${esc(r.progression)}</p>` : ''}
          ${e.duree ? `
            <p class="chrono">${formatTemps(e.duree)}</p>
            <button class="bouton large" data-g="chrono">▶ Lancer ${formatTemps(e.duree)}</button>` : ''}
          <button class="bouton large valider" data-g="serie">✓ Série faite</button>
        </section>`}
      <div class="guide-nav">
        <button class="bouton secondaire" data-g="prec" ${st.i === 0 ? 'disabled' : ''}>‹ Précédent</button>
        <button class="bouton secondaire" data-g="suiv">${st.i === exos.length - 1 ? 'Terminer' : 'Suivant ›'}</button>
      </div>
      <p class="aide centre">Récupération entre les séries : ${recup()} s</p>`;

    const actions = {
      serie: serieFaite,
      chrono: (b) => {
        b.disabled = true;
        b.textContent = 'En cours…';
        lancerMinuteur(e.duree, serieFaite);
      },
      passer: () => {
        arreterMinuteur();
        if (st.phase === 'repos') {
          st.serie += 1;
          st.phase = 'effort';
          afficher();
        } else exerciceSuivant();
      },
      moins: () => ajusterRecup(-15),
      plus: () => ajusterRecup(15),
      prec: () => {
        arreterMinuteur();
        st.i = Math.max(0, st.i - 1);
        st.serie = 1;
        st.phase = 'effort';
        afficher();
      },
      suiv: exerciceSuivant,
    };
    racine.querySelectorAll('[data-g]').forEach((b) => {
      b.onclick = () => actions[b.dataset.g](b);
    });
  }

  function ajusterRecup(delta) {
    const nouvelle = Math.min(300, Math.max(15, recup() + delta));
    majReglages((g) => { g.recup = nouvelle; });
    if (st.fin) st.fin += delta * 1000;
    racine.querySelector('.centre').textContent = `Récupération entre les séries : ${nouvelle} s`;
  }

  afficher();

  return () => {
    arreterMinuteur();
    if (verrou) verrou.release().catch(() => {});
  };
}
