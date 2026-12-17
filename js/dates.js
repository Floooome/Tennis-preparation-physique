// Petites fonctions pour manipuler les dates au format "AAAA-MM-JJ".
// On travaille toujours en heure locale (pas d'UTC) pour éviter les décalages d'un jour.

export function parseISO(iso) {
  const [a, m, j] = iso.split('-').map(Number);
  return new Date(a, m - 1, j);
}

export function toISO(d) {
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`;
}

export function ajouterJours(iso, n) {
  const d = parseISO(iso);
  d.setDate(d.getDate() + n);
  return toISO(d);
}

export function aujourdhuiISO() {
  // Pour tester un autre jour : ajouter ?aujourdhui=2027-01-12 à l'adresse.
  const force = new URLSearchParams(location.search).get('aujourdhui');
  if (force && /^\d{4}-\d{2}-\d{2}$/.test(force)) return force;
  return toISO(new Date());
}

const fmtLong = new Intl.DateTimeFormat('fr-FR', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
const fmtMois = new Intl.DateTimeFormat('fr-FR', { month: 'long', year: 'numeric' });

export function formatLong(iso) {
  return fmtLong.format(parseISO(iso));
}

export function formatMois(annee, mois) {
  const t = fmtMois.format(new Date(annee, mois, 1));
  return t.charAt(0).toUpperCase() + t.slice(1);
}

export function entre(iso, debut, fin) {
  return iso >= debut && iso <= fin; // comparaison de textes AAAA-MM-JJ : fonctionne
}

// Nombre de jours de a à b (positif si b est après a).
export function ecartJours(a, b) {
  return Math.round((parseISO(b) - parseISO(a)) / 86400000);
}

// Lundi de la semaine contenant iso.
export function lundiDe(iso) {
  const d = parseISO(iso);
  return ajouterJours(iso, -((d.getDay() + 6) % 7));
}

const fmtCourt = new Intl.DateTimeFormat('fr-FR', { day: 'numeric', month: 'short' });
export function formatCourt(iso) {
  return fmtCourt.format(parseISO(iso));
}
