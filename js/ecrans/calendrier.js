// Écran « Calendrier » : vue mois (du lundi au dimanche) ou vue semaine (une ligne par jour, avec les séances).
// Le choix Mois / Semaine est retenu dans les réglages.

import { jourDuProgramme, premierJour, dernierJour, vacances, couleurType, LIBELLES_TYPES, programme, titreJour, nomSeance, decouperSeance } from '../programme.js';
import { etatJournee } from '../bilan.js';
import { aujourdhuiISO, toISO, formatMois, lundiDe, ajouterJours, parseISO } from '../dates.js';
import { reglages, majReglages, suiviJour } from '../store.js';
import { dureeSeance } from '../duree.js';
import { esc, surGlisser } from '../ui.js';

const ENTETES = ['Lun', 'Mar', 'Mer', 'Jeu', 'Ven', 'Sam', 'Dim'];

// mois au format "AAAA-MM"
const cleMois = (iso) => iso.slice(0, 7);

export function moisParDefaut() {
  const a = aujourdhuiISO();
  if (a < premierJour()) return cleMois(premierJour());
  if (a > dernierJour()) return cleMois(dernierJour());
  return cleMois(a);
}

function decalerMois(cle, n) {
  const [a, m] = cle.split('-').map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return toISO(d).slice(0, 7);
}

// Bascule Mois / Semaine en haut de l'écran.
function bascule(vue, versMois, versSemaine) {
  return `
    <div class="segments bascule-vue" role="group" aria-label="Affichage">
      <button type="button" class="segment ${vue === 'mois' ? 'choisi' : ''}" data-vue="mois" data-cible="${versMois}" aria-pressed="${vue === 'mois'}">Mois</button>
      <button type="button" class="segment ${vue === 'semaine' ? 'choisi' : ''}" data-vue="semaine" data-cible="${versSemaine}" aria-pressed="${vue === 'semaine'}">Semaine</button>
    </div>`;
}

function brancherBascule(racine) {
  racine.querySelectorAll('[data-vue]').forEach((b) => {
    b.onclick = () => {
      majReglages((g) => { g.vueCalendrier = b.dataset.vue; });
      location.hash = b.dataset.cible;
    };
  });
}

// Lundi de la semaine à afficher par défaut (celle d'aujourd'hui, ou la plus proche dans le programme).
function semaineParDefaut(dansMois) {
  const a = aujourdhuiISO();
  if (dansMois && cleMois(a) !== dansMois) return lundiDe(`${dansMois}-01` < premierJour() ? premierJour() : `${dansMois}-01`);
  if (a < premierJour()) return lundiDe(premierJour());
  if (a > dernierJour()) return lundiDe(dernierJour());
  return lundiDe(a);
}

export function afficherCalendrier(conteneur, param, param2) {
  if (param === 'semaine') return afficherSemaine(conteneur, param2);
  if (!param && reglages().vueCalendrier === 'semaine') return afficherSemaine(conteneur);
  afficherMois(conteneur, param);
}

function afficherMois(conteneur, mois) {
  const racine = document.createElement('div');
  conteneur.replaceChildren(racine);
  const premier = cleMois(premierJour());
  const dernier = cleMois(dernierJour());
  if (!mois || mois < premier || mois > dernier) mois = moisParDefaut();

  const [annee, m] = mois.split('-').map(Number);
  const aujourdhui = aujourdhuiISO();
  const nbJours = new Date(annee, m, 0).getDate();
  const decalage = (new Date(annee, m - 1, 1).getDay() + 6) % 7; // lundi = 0

  let cases = '';
  for (let i = 0; i < decalage; i++) cases += '<div class="case-cal vide"></div>';
  for (let j = 1; j <= nbJours; j++) {
    const iso = `${mois}-${String(j).padStart(2, '0')}`;
    const jour = jourDuProgramme(iso);
    const etat = etatJournee(iso);
    const classes = ['case-cal'];
    if (iso === aujourdhui) classes.push('aujourdhui');
    if (vacances(iso)) classes.push('vacances');
    if (!jour) classes.push('hors');
    if (etat === 'faite') classes.push('faite');
    const style = jour ? `style="--c:${couleurType(jour.type)}"` : '';
    cases += `
      <button class="${classes.join(' ')}" ${style} ${jour ? `data-date="${iso}"` : 'disabled'}
        aria-label="${esc(iso)}${jour ? ' : ' + esc(titreJour(jour)) : ''}${etat === 'faite' ? ', faite' : ''}">
        <span class="num">${j}</span>
        ${etat === 'faite' ? '<span class="coche" aria-hidden="true">✓</span>' : ''}
        ${etat === 'partielle' ? '<span class="coche partielle" aria-hidden="true">½</span>' : ''}
        ${jour ? `<span class="titre-cal">${esc(titreJour(jour))}</span>` : ''}
      </button>`;
  }

  const prec = mois > premier ? decalerMois(mois, -1) : null;
  const suiv = mois < dernier ? decalerMois(mois, 1) : null;
  const types = Object.keys(programme().couleurs);

  racine.innerHTML = `
    <header class="entete-cal">
      <button class="fleche" data-mois="${prec ?? ''}" ${prec ? '' : 'disabled'} aria-label="Mois précédent">‹</button>
      <h1>${esc(formatMois(annee, m - 1))}</h1>
      <button class="fleche" data-mois="${suiv ?? ''}" ${suiv ? '' : 'disabled'} aria-label="Mois suivant">›</button>
    </header>
    ${bascule('mois', `#/calendrier/${mois}`, `#/calendrier/semaine/${semaineParDefaut(mois)}`)}
    <div class="grille-cal">
      ${ENTETES.map((e) => `<div class="entete-col">${e}</div>`).join('')}
      ${cases}
    </div>
    <div class="legende">
      ${types.map((t) => `<span><i style="background:${couleurType(t)}"></i>${esc(LIBELLES_TYPES[t] || t)}</span>`).join('')}
      <span><i class="leg-vacances"></i>Vacances</span>
      <span><i class="leg-aujourdhui"></i>Aujourd'hui</span>
      <span>✓ Faite</span>
    </div>
  `;

  racine.querySelectorAll('[data-date]').forEach((b) => {
    b.onclick = () => { location.hash = `#/jour/${b.dataset.date}`; };
  });
  brancherBascule(racine);
  racine.querySelectorAll('[data-mois]').forEach((b) => {
    if (b.dataset.mois) b.onclick = () => { location.hash = `#/calendrier/${b.dataset.mois}`; };
  });
  surGlisser(racine,
    () => suiv && (location.hash = `#/calendrier/${suiv}`),
    () => prec && (location.hash = `#/calendrier/${prec}`));
}

// ---------- Vue semaine ----------

const fmtJour = new Intl.DateTimeFormat('fr-FR', { weekday: 'short', day: 'numeric' });
const fmtJourMois = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
const fmtJourMoisAn = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });

function afficherSemaine(conteneur, lundi) {
  const racine = document.createElement('div');
  conteneur.replaceChildren(racine);
  const premier = lundiDe(premierJour());
  const dernier = lundiDe(dernierJour());
  if (!lundi || !/^\d{4}-\d{2}-\d{2}$/.test(lundi)) lundi = semaineParDefaut();
  lundi = lundiDe(lundi);
  if (lundi < premier) lundi = premier;
  if (lundi > dernier) lundi = dernier;

  const aujourdhui = aujourdhuiISO();
  const dimanche = ajouterJours(lundi, 6);
  const titre = cleMois(lundi) === cleMois(dimanche)
    ? `${parseISO(lundi).getDate()} – ${fmtJourMoisAn.format(parseISO(dimanche))}`
    : `${fmtJourMois.format(parseISO(lundi))} – ${fmtJourMoisAn.format(parseISO(dimanche))}`;

  // Bloc de la semaine (premier jour du programme trouvé dans la semaine)
  let infoBloc = '';
  for (let i = 0; i < 7; i++) {
    const j = jourDuProgramme(ajouterJours(lundi, i));
    if (j) {
      infoBloc = `${j.bloc_nom || `Bloc ${j.bloc}`}${j.semaine_du_bloc ? ` · semaine ${j.semaine_du_bloc}` : ''}${j.semaine_allegee ? ' · allégée' : ''}`;
      break;
    }
  }

  let lignes = '';
  for (let i = 0; i < 7; i++) {
    const iso = ajouterJours(lundi, i);
    const jour = jourDuProgramme(iso);
    const etat = etatJournee(iso);
    const vac = vacances(iso);
    const classes = ['jour-semaine', 'carte'];
    if (iso === aujourdhui) classes.push('aujourdhui');
    if (!jour) classes.push('hors');
    if (etat === 'faite') classes.push('faite');
    let detail = '<p class="aide">Hors programme</p>';
    if (jour) {
      const suivi = suiviJour(iso);
      // Une seule séance : juste sa durée. Plusieurs : la liste avec le nom et la durée de chacune.
      const seule = jour.seances.length === 1;
      const dureeSeule = seule && jour.type !== 'repos' ? dureeSeance(decouperSeance(jour.seances[0]), jour) : '';
      const seances = jour.type === 'repos' || seule ? '' : jour.seances.map((texte, si) => {
        const nom = jour.seances.length > 1 ? nomSeance(jour, si) : '';
        const duree = /\d\s*min\b/.test(nom) ? '' : dureeSeance(decouperSeance(texte), jour);
        const ok = suivi.seances?.[si] ? '<span class="seance-ok">✓</span> ' : '';
        return nom || duree ? `<li>${ok}${esc(nom || 'Séance')}${duree ? ` <span class="doux">⏱ ${esc(duree)}</span>` : ''}</li>` : '';
      }).join('');
      detail = `
        <p class="titre-semaine">${esc(titreJour(jour))}${dureeSeule ? ` <span class="doux">⏱ ${esc(dureeSeule)}</span>` : ''}</p>
        ${seances ? `<ul class="seances-semaine">${seances}</ul>` : ''}`;
    }
    lignes += `
      <button class="${classes.join(' ')}" ${jour ? `style="--c:${couleurType(jour.type)}" data-date="${iso}"` : 'disabled'}>
        <span class="date-semaine">
          <span class="nom-jour">${esc(fmtJour.format(parseISO(iso)))}</span>
          ${etat === 'faite' ? '<span class="coche">✓</span>' : etat === 'partielle' ? '<span class="coche partielle">½</span>' : ''}
        </span>
        <span class="contenu-semaine">
          <span class="badges-semaine">
            ${jour ? `<span class="badge type" style="background:${couleurType(jour.type)}">${esc(LIBELLES_TYPES[jour.type] || jour.type)}</span>` : ''}
            ${vac ? `<span class="badge vacances">Vacances de ${esc(vac.nom)}</span>` : ''}
          </span>
          ${detail}
        </span>
      </button>`;
  }

  const prec = lundi > premier ? ajouterJours(lundi, -7) : null;
  const suiv = lundi < dernier ? ajouterJours(lundi, 7) : null;
  const moisCible = cleMois(ajouterJours(lundi, 3));
  const aller = (l) => { location.hash = `#/calendrier/semaine/${l}`; };

  racine.innerHTML = `
    <header class="entete-cal">
      <button class="fleche" data-semaine="${prec ?? ''}" ${prec ? '' : 'disabled'} aria-label="Semaine précédente">‹</button>
      <h1>${esc(titre)}</h1>
      <button class="fleche" data-semaine="${suiv ?? ''}" ${suiv ? '' : 'disabled'} aria-label="Semaine suivante">›</button>
    </header>
    ${infoBloc ? `<p class="aide centre">${esc(infoBloc)}</p>` : ''}
    ${bascule('semaine', `#/calendrier/${moisCible}`, `#/calendrier/semaine/${lundi}`)}
    <div class="liste-semaine">${lignes}</div>
    ${lundi !== lundiDe(aujourdhui) && lundiDe(aujourdhui) >= premier && lundiDe(aujourdhui) <= dernier
      ? `<a class="lien centre bloc" href="#/calendrier/semaine/${lundiDe(aujourdhui)}">↩ Revenir à cette semaine</a>` : ''}
  `;

  racine.querySelectorAll('[data-date]').forEach((b) => {
    b.onclick = () => { location.hash = `#/jour/${b.dataset.date}`; };
  });
  racine.querySelectorAll('[data-semaine]').forEach((b) => {
    if (b.dataset.semaine) b.onclick = () => aller(b.dataset.semaine);
  });
  brancherBascule(racine);
  surGlisser(racine, () => suiv && aller(suiv), () => prec && aller(prec));
}
