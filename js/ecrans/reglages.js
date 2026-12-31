// Écran « Réglages » : mon plan (questionnaire), date du match (recalage du programme du coach), sauvegarde.

import {
  dernierJour, dateMatchInitiale, proposerRecalage, appliquerRecalages, recalagesActifs, jourDuProgramme,
} from '../programme.js';
import {
  reglages, majReglages, exporterTexte, lireSauvegarde, remplacerTout, toutLeSuivi,
} from '../store.js';
import { aujourdhuiISO, formatLong, ajouterJours, ecartJours } from '../dates.js';
import { esc } from '../ui.js';
import { contenuPlan } from '../generateur.js';
import { revenirAuCoach } from './questionnaire.js';

export function afficherReglages(conteneur) {
  const racine = document.createElement('div');
  conteneur.replaceChildren(racine);
  const g = reglages();
  const matchProgramme = dernierJour();
  const dateMatch = g.dateMatch || matchProgramme;
  const proposition = dateMatch !== matchProgramme ? proposerRecalage(dateMatch, aujourdhuiISO()) : null;
  const derniere = g.derniereSauvegarde;
  const nbJours = Object.keys(toutLeSuivi().jours).length;

  racine.innerHTML = `
    <h1 class="titre-ecran">Réglages</h1>

    ${cartePlan(g)}

    ${g.choixPlan === 'sur-mesure' ? '' : `<section class="carte">
      <h2>🏆 1re journée des championnats</h2>
      <p>Date retenue : <strong>${esc(formatLong(dateMatch))}</strong>${dateMatch === dateMatchInitiale() ? ' <small>(provisoire)</small>' : ''}</p>
      <p class="aide">Le programme se termine actuellement le ${esc(formatLong(matchProgramme))}.</p>
      <label class="etiquette" for="date-match">Nouvelle date</label>
      <div class="ligne-champ">
        <input type="date" id="date-match" value="${dateMatch}" min="${aujourdhuiISO()}">
        <button class="bouton" data-r="date">Enregistrer</button>
      </div>
      ${g.recalageRefuse === dateMatch && dateMatch !== matchProgramme ? `
        <div class="proposition">
          <p>Le match est le ${esc(formatLong(dateMatch))}, mais le programme reste calé sur le ${esc(formatLong(matchProgramme))} (vous avez choisi de ne pas recaler).</p>
          <button class="bouton secondaire" data-r="revoir">Revoir la proposition de recalage</button>
        </div>` : blocProposition(dateMatch, matchProgramme, proposition)}
      ${blocRecalages()}
    </section>`}

    <section class="carte">
      <h2>💾 Sauvegarde de mes données</h2>
      <p>Votre suivi est enregistré <strong>uniquement sur cet appareil</strong>. Exportez-le régulièrement
        (par exemple dans votre Drive ou par e-mail) : c'est votre seule copie de secours.</p>
      <p class="aide">${nbJours} jour(s) renseigné(s). Dernier export : ${derniere ? esc(formatLong(derniere.slice(0, 10))) : 'jamais'}.</p>
      <button class="bouton large" data-r="exporter">⬇ Exporter mes données (JSON)</button>
      <label class="bouton secondaire large fichier">
        ⬆ Importer une sauvegarde
        <input type="file" accept="application/json,.json" data-r="importer" hidden>
      </label>
      <p class="message-import" aria-live="polite"></p>
    </section>

    <p class="aide centre">Programme : data/programme-tennis-2027.json</p>
  `;

  const recharger = () => afficherReglages(conteneur);

  const coach = racine.querySelector('[data-r="coach"]');
  if (coach) {
    coach.onclick = () => {
      if (!confirm('Revenir au programme du coach ? Le plan sur mesure sera oublié (vos cases cochées sont gardées).')) return;
      revenirAuCoach();
      recharger();
    };
  }

  const boutonDate = racine.querySelector('[data-r="date"]'); // absent avec un plan sur mesure
  if (boutonDate) {
    boutonDate.onclick = () => {
      const v = racine.querySelector('#date-match').value;
      if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return;
      majReglages((x) => { x.dateMatch = v; });
      recharger();
    };
  }

  const ok = racine.querySelector('[data-r="recaler"]');
  if (ok) ok.onclick = () => {
    majReglages((x) => {
      x.recalages = [...(x.recalages || []), { pivot: proposition.pivot, semaines: proposition.semaines, le: aujourdhuiISO() }];
    });
    appliquerRecalages(reglages().recalages);
    recharger();
  };

  const non = racine.querySelector('[data-r="garder"]');
  if (non) non.onclick = () => {
    majReglages((x) => { x.recalageRefuse = dateMatch; }); // la date est gardée, le programme ne bouge pas
    recharger();
  };

  const revoir = racine.querySelector('[data-r="revoir"]');
  if (revoir) revoir.onclick = () => {
    majReglages((x) => { delete x.recalageRefuse; });
    recharger();
  };

  const retour = racine.querySelector('[data-r="retour"]');
  if (retour) retour.onclick = () => {
    majReglages((x) => { x.dateMatch = matchProgramme; });
    recharger();
  };

  const annuler = racine.querySelector('[data-r="annuler"]');
  if (annuler) annuler.onclick = () => {
    if (!confirm('Annuler le dernier recalage du programme ?')) return;
    majReglages((x) => {
      x.recalages = (x.recalages || []).slice(0, -1);
    });
    appliquerRecalages(reglages().recalages);
    recharger();
  };

  racine.querySelector('[data-r="exporter"]').onclick = () => {
    majReglages((x) => { x.derniereSauvegarde = new Date().toISOString(); });
    const blob = new Blob([exporterTexte()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `prepa-tennis-sauvegarde-${aujourdhuiISO()}.json`;
    document.body.append(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
    recharger();
  };

  racine.querySelector('[data-r="importer"]').onchange = async (e) => {
    const fichier = e.target.files[0];
    const msg = racine.querySelector('.message-import');
    if (!fichier) return;
    const res = lireSauvegarde(await fichier.text());
    if (!res.ok) {
      msg.textContent = `❌ ${res.message}`;
      return;
    }
    const n = Object.keys(res.suivi.jours).length;
    const date = res.exporteLe ? formatLong(res.exporteLe.slice(0, 10)) : 'date inconnue';
    if (!confirm(`Remplacer toutes les données de cet appareil par cette sauvegarde (${n} jour(s) renseigné(s), exportée le ${date}) ?`)) {
      e.target.value = '';
      return;
    }
    remplacerTout(res.suivi);
    appliquerRecalages(reglages().recalages);
    msg.textContent = '✓ Sauvegarde importée.';
    setTimeout(recharger, 800);
  };

}

function blocProposition(dateMatch, matchProgramme, p) {
  if (dateMatch === matchProgramme) return '';
  const ecart = ecartJours(matchProgramme, dateMatch);
  if (!p) {
    return `
      <div class="proposition">
        <p>La nouvelle date est à ${Math.abs(ecart)} jour(s) de la fin du programme : pas besoin de recaler.
          Adaptez simplement les derniers jours (rien de dur la veille du match).</p>
      </div>`;
  }
  if (p.impossible) {
    return `<div class="proposition"><p>⚠️ Recalage impossible : ${esc(p.impossible)}</p>
      <button class="bouton secondaire" data-r="retour">Revenir à la date du programme</button></div>`;
  }
  const n = Math.abs(p.semaines);
  const s = n > 1 ? 's' : '';
  const fin = ajouterJours(p.pivot, 7 * n - 1);
  const explication = p.semaines > 0
    ? `La semaine du ${esc(formatLong(ajouterJours(p.pivot, -7)))} serait <strong>répétée ${n} fois</strong>
       à partir du ${esc(formatLong(p.pivot))}, puis la suite du programme reprendrait, décalée de ${n} semaine${s}.`
    : `Les ${n} semaine${s} du ${esc(formatLong(p.pivot))} au ${esc(formatLong(fin))} seraient <strong>sautées</strong>,
       et la suite du programme avancée de ${n} semaine${s}.`;
  const nonDimanche = jourDuProgramme(matchProgramme) && p.nouveauMatch !== dateMatch
    ? `<p class="aide">Le programme se décale par semaines entières pour garder la semaine type : le jour « match » tomberait le ${esc(formatLong(p.nouveauMatch))}.</p>` : '';
  return `
    <div class="proposition">
      <h3>Recaler le programme ?</h3>
      <p>${explication}</p>
      <p>Les jours déjà passés et la semaine en cours ne bougent pas.</p>
      ${nonDimanche}
      <button class="bouton large" data-r="recaler">Oui, recaler le programme</button>
      <button class="bouton secondaire large" data-r="garder">Non, garder le programme tel quel</button>
    </div>`;
}

function blocRecalages() {
  const liste = recalagesActifs();
  if (!liste.length) return '';
  return `
    <div class="recalages">
      <p><strong>Recalage(s) appliqué(s) :</strong></p>
      <ul>${liste.map((r) => `<li>${r.semaines > 0 ? '+' : ''}${r.semaines} semaine(s) à partir du ${esc(formatLong(r.pivot))}</li>`).join('')}</ul>
      <button class="bouton secondaire" data-r="annuler">Annuler le dernier recalage</button>
    </div>`;
}

// Carte « Mon plan » : plan sur mesure (réponses au questionnaire) ou programme du coach.
function cartePlan(g) {
  if (g.choixPlan !== 'sur-mesure' || !g.profil) {
    return `
      <section class="carte">
        <h2>📝 Mon plan</h2>
        <p>Vous suivez le <strong>programme du coach</strong>.</p>
        <a class="bouton large" href="#/questionnaire/debut">Créer un plan sur mesure (questionnaire)</a>
      </section>`;
  }
  const q = contenuPlan().questions;
  const p = g.profil;
  const nom = (liste, id) => liste.find((x) => x.id === id)?.nom || id;
  return `
    <section class="carte">
      <h2>📝 Mon plan sur mesure</h2>
      <ul class="recap">
        <li><strong>Objectif :</strong> ${esc(p.semaines ? nom(q.objectifs, p.objectif) : p.libelle || nom(q.objectifs, p.objectif))}</li>
        <li><strong>Durée :</strong> ${p.semaines ? `${p.semaines} semaines, ` : ''}jusqu'au ${esc(formatLong(p.date))}</li>
        <li><strong>Zones prioritaires :</strong> ${p.zones.length ? p.zones.map((z, i) => `${i + 1}. ${esc(nom(q.zones, z))}`).join(', ') : 'aucune'}</li>
        <li><strong>Tennis :</strong> ${p.tennis.length ? esc(p.tennis.join(', ')) : 'aucun jour fixe'} · ${p.seances} séances de prépa par semaine, ${p.duree} min max${p.doubles ? ', journées doubles' : ''}</li>
        <li><strong>Matériel :</strong> ${esc(nom(q.materiel, p.materiel))}</li>
      </ul>
      <p class="aide">Pour changer la durée ou les priorités, refaites le questionnaire : les jours passés sont gardés.</p>
      <a class="bouton large" href="#/questionnaire/debut">Refaire le questionnaire</a>
      <button class="bouton secondaire large" data-r="coach">Revenir au programme du coach</button>
    </section>`;
}
