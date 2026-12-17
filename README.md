# Prépa physique tennis 2027

Petite application web (installable sur le téléphone, utilisable hors connexion) pour suivre le
programme de préparation physique du 17 décembre 2026 au 4 avril 2027.

## Organisation des fichiers

| Fichier | Rôle |
|---|---|
| `data/programme-tennis-2027.json` | **Le programme** (séances, routines, tests…). C'est le seul fichier à modifier pour changer le contenu. |
| `index.html` | La page de l'application |
| `css/style.css` | L'apparence |
| `js/app.js` | Démarrage et navigation entre les écrans |
| `js/programme.js` | Lecture du programme et découpage des séances en exercices |
| `js/store.js` | Enregistrement du suivi sur le téléphone |
| `js/bilan.js` | Calculs partagés (séance faite ou non…) |
| `js/graphique.js` | Les courbes (SVG, sans bibliothèque) |
| `js/ecrans/*.js` | Un fichier par écran : aujourdhui, calendrier, routines, suivi, reglages |
| `sw.js` | Fonctionnement hors connexion |
| `manifest.webmanifest`, `icons/` | Installation sur l'écran d'accueil |

## Où sont mes données ?

Le suivi (cases cochées, douleurs, fatigue, notes) est enregistré **dans le navigateur du téléphone**.
Il n'est envoyé nulle part. Dans « Réglages » : **Exporter mes données** télécharge un fichier JSON
(à garder dans votre Drive ou à vous envoyer par e-mail) ; **Importer une sauvegarde** le recharge,
par exemple sur un nouveau téléphone. Un rappel apparaît sur l'écran « Aujourd'hui » si le dernier
export date de plus de 7 jours.

⚠️ Sur iPhone, installez l'application sur l'écran d'accueil (voir plus bas) : Safari peut effacer
les données des sites ouverts seulement dans le navigateur s'ils ne sont pas utilisés pendant plusieurs jours.

## Changer la date du match

Dans « Réglages », saisissez la nouvelle date. L'application **propose** un recalage, sans rien
appliquer tant que vous n'avez pas répondu « Oui » :
- match plus tard : la dernière semaine terminée est répétée, puis la suite est décalée ;
- match plus tôt : les semaines qui suivent sont sautées.

Le décalage se fait par semaines entières (pour garder lundi tennis, mardi jambes…). Les jours passés et
la semaine en cours ne bougent jamais. « Annuler le dernier recalage » revient en arrière.

## Mettre en ligne avec Vercel (gratuit, le dépôt peut rester privé)

1. Allez sur https://vercel.com → **Sign Up** → **Continue with GitHub**.
2. **Add New…** → **Project**. Si le dépôt n'apparaît pas : **Adjust GitHub App Permissions** →
   autorisez Vercel à accéder à `Tennis-preparation-physique`.
3. Cliquez **Import** à côté du dépôt. Réglages :
   - *Framework Preset* : **Other** ;
   - *Build Command*, *Output Directory*, *Install Command* : laissez vides (il n'y a rien à construire).
4. **Deploy**. Après quelques secondes, Vercel affiche l'adresse du site
   (du type `https://tennis-preparation-physique.vercel.app`).

Chaque modification envoyée sur la branche **main** met le site à jour automatiquement.
Les autres branches obtiennent une adresse d'aperçu séparée (pratique pour tester avant de publier).

## Installer sur le téléphone

**iPhone (Safari obligatoire)** : ouvrez l'adresse → bouton **Partager** (carré avec une flèche) →
**Sur l'écran d'accueil** → **Ajouter**.

**Android (Chrome)** : ouvrez l'adresse → menu **⋮** → **Ajouter à l'écran d'accueil** (ou **Installer l'application**).

Ouvrez ensuite l'application une fois avec du réseau : elle est alors enregistrée et fonctionne sans connexion.
⚠️ Les données de l'application installée et celles du navigateur sont séparées sur iPhone : faites
vos saisies dans l'application installée (ou exportez / importez pour passer de l'un à l'autre).

## Tester sur un ordinateur

Il faut un petit serveur local (ouvrir `index.html` directement ne marche pas). Avec Python :

```bash
python3 -m http.server 8000
```

Puis ouvrir http://localhost:8000 dans le navigateur.

Pour voir l'application « comme si on était » un autre jour : http://localhost:8000/?aujourdhui=2027-02-09

## Après une modification

Si vous ajoutez un fichier, ajoutez-le aussi à la liste `FICHIERS` de `sw.js` et changez `VERSION`
(par exemple `v1` → `v2`) pour que les téléphones récupèrent la nouvelle version.
