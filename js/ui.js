// Petites aides d'affichage.

// Protège le texte avant de l'insérer dans le HTML.
export function esc(t) {
  return String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// Mémorise les blocs dépliés (<details>) pour qu'ils restent ouverts après une mise à jour.
const ouverts = new Set();
export function suivreDepliables(racine) {
  racine.querySelectorAll('details[data-id]').forEach((d) => {
    if (ouverts.has(d.dataset.id)) d.open = true;
    d.addEventListener('toggle', () => {
      if (d.open) ouverts.add(d.dataset.id);
      else ouverts.delete(d.dataset.id);
    });
  });
}

// Glisser vers la gauche / la droite (navigation entre jours ou mois).
export function surGlisser(el, aGauche, aDroite) {
  let x0 = null;
  let y0 = null;
  el.addEventListener('touchstart', (e) => {
    x0 = e.touches[0].clientX;
    y0 = e.touches[0].clientY;
  }, { passive: true });
  el.addEventListener('touchend', (e) => {
    if (x0 === null) return;
    const dx = e.changedTouches[0].clientX - x0;
    const dy = e.changedTouches[0].clientY - y0;
    x0 = null;
    if (Math.abs(dx) > 70 && Math.abs(dy) < 50) (dx < 0 ? aGauche : aDroite)();
  }, { passive: true });
}
