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
| `js/ecrans/*.js` | Un fichier par écran |
| `sw.js` | Fonctionnement hors connexion |
| `manifest.webmanifest`, `icons/` | Installation sur l'écran d'accueil |

## Où sont mes données ?

Le suivi (cases cochées, douleurs, fatigue, notes) est enregistré **dans le navigateur du téléphone**.
Il n'est envoyé nulle part. L'écran « Réglages » permettra d'exporter / importer une sauvegarde.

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
