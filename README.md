# Prépa physique tennis 2027

Petite application web (installable sur le téléphone, utilisable hors connexion) pour suivre le
programme de préparation physique du 17 décembre 2026 au 4 avril 2027.

## Organisation des fichiers

| Fichier | Rôle |
|---|---|
| `data/programme-tennis-2027.json` | **Le programme** (séances, routines… ; les tests physiques qu'il contient ne sont pas affichés). C'est le seul fichier à modifier pour changer le contenu. |
| `index.html` | La page de l'application |
| `css/style.css` | L'apparence |
| `js/app.js` | Démarrage et navigation entre les écrans |
| `js/programme.js` | Lecture du programme et découpage des séances en exercices |
| `js/store.js` | Enregistrement du suivi sur le téléphone |
| `js/bilan.js` | Calculs partagés (séance faite ou non, compteurs) |
| `js/ecrans/*.js` | Un fichier par écran : aujourdhui, calendrier (vue mois ou semaine, choix retenu), suivi, reperes (repères du coach, lus dans la clé `reperes_coach` du programme), questionnaire (plan sur mesure), reglages |
| `js/generateur.js`, `data/plan-sur-mesure.json` | Plan sur mesure : le code qui assemble les séances, et le contenu (exercices par bloc et par matériel, zones, mobilité GOWOD) |
| `js/duree.js` | Durée affichée sous le nom de chaque séance (estimée quand le programme ne l'écrit pas) |
| `js/illustrations.js` | Vignettes d'exercices et grande image au toucher |
| `data/illustrations.json` | Quel texte d'exercice → quelle image (liste « correspondances », dans l'ordre) |
| `illustrations/photos/`, `illustrations/dessins/` | Les images (photos et dessins animés SVG) |
| `outils/` | Scripts pour refaire les images (pas utilisés par l'application) |
| `sw.js` | Fonctionnement hors connexion |
| `manifest.webmanifest`, `icons/` | Installation sur l'écran d'accueil |

## Où sont mes données ?

Le suivi (cases cochées) est enregistré **dans le navigateur du téléphone**.
Il n'est envoyé nulle part. Dans « Réglages » : **Exporter mes données** télécharge un fichier JSON
(à garder dans votre Drive ou à vous envoyer par e-mail) ; **Importer une sauvegarde** le recharge,
par exemple sur un nouveau téléphone. Un rappel apparaît sur l'écran « Aujourd'hui » si le dernier
export date de plus de 7 jours.

⚠️ Sur iPhone, installez l'application sur l'écran d'accueil (voir plus bas) : Safari peut effacer
les données des sites ouverts seulement dans le navigateur s'ils ne sont pas utilisés pendant plusieurs jours.

## Plan sur mesure (questionnaire)

Au premier lancement, l'application pose quelques questions : objectif et durée du programme (4 à 24 semaines), zones à renforcer en priorité
(dans l'ordre), jours de tennis, nombre de séances et durée maximale, matériel. Elle fabrique alors un plan
complet pour la durée choisie : 4 blocs (fondations, force, puissance, affûtage), une semaine allégée
sur 4 (dernière semaine en affûtage pour la compétition et les tournois), des exercices ajoutés pour chaque zone prioritaire et une séance de mobilité ciblée.
On peut aussi choisir « Garder le programme du coach ».

- Le plan commence aujourd'hui (ou demain si des cases sont déjà cochées aujourd'hui).
- De 2 à 10 séances par semaine. Sans journées doubles : une séance par jour libre (jours sans tennis, moins
  un jour de repos complet). Avec « Journées doubles » : le cardio passe le matin d'un jour de renforcement
  (« Cardio le matin + Jambes l'après-midi »), jusqu'à 2 séances par jour. Au-delà de 5 séances :
  cardio doux, 2e séance de mobilité, 2e séance jambes, 2e séance haut du corps.
- Zone épaule : routine épaule arrière 3 fois par semaine (jour des jambes, jour de mobilité, jour du haut du corps).
- Le plan est enregistré sur le téléphone (avec le suivi, donc aussi dans l'export JSON).
- Réglages → « Refaire le questionnaire » : les jours déjà passés et les cases cochées sont gardés.
- Réglages → « Revenir au programme du coach » : le fichier du coach reprend la main.
- Pour changer les exercices proposés : `data/plan-sur-mesure.json` (une variante par matériel).
- Mobilité : exercices choisis dans la bibliothèque gratuite [GOWOD](https://www.gowod.app/fr/mobility-exercises) ;
  les consignes courtes sont rédigées ici, la vidéo s'ouvre sur le site GOWOD (lien « ▶ Vidéo GOWOD »).

## Les illustrations d'exercices

À côté de chaque exercice, une vignette montre le mouvement ; un toucher l'agrandit.
- **Photos** : deux positions (départ / arrivée) qui alternent toutes les 1,2 s.
  Source : [free-exercise-db](https://github.com/yuhonas/free-exercise-db), domaine public.
- **Dessins** : petits bonshommes animés (SVG, boucle de 2–3 s) pour les exercices de mobilité,
  le protocole tibia, les étirements et les déplacements sur le court ; image fixe quand il n'y a
  rien à bouger (posture tenue).

Pour changer l'image d'un exercice : dans `data/illustrations.json`, ajoutez ou modifiez une ligne de
`correspondances` (un morceau du texte de l'exercice → un identifiant du `catalogue`). La première
correspondance trouvée l'emporte, donc les plus précises sont en haut.
Refaire les images : `node outils/dessins.mjs` (dessins) et `bash outils/photos.sh` (photos, demande ImageMagick).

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
