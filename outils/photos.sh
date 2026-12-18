#!/usr/bin/env bash
# Télécharge et réduit les photos d'exercices depuis la banque libre de droits
# « free-exercise-db » (domaine public, licence Unlicense) :
#   https://github.com/yuhonas/free-exercise-db
#
# Lancement depuis le dossier du projet :  bash outils/photos.sh
# Résultat : illustrations/photos/<nom>-0.jpg et <nom>-1.jpg (position de départ / d'arrivée).
# Nécessite curl et ImageMagick (commande « convert »).

set -euo pipefail
cd "$(dirname "$0")/.."
mkdir -p illustrations/photos
SOURCE="https://raw.githubusercontent.com/yuhonas/free-exercise-db/main/exercises"

# nom-local  dossier-dans-la-banque
while read -r nom dossier; do
  [ -z "$nom" ] && continue
  for i in 0 1; do
    dest="illustrations/photos/${nom}-${i}.jpg"
    [ -f "$dest" ] && continue
    tmp="$(mktemp)"
    curl -sSfL -o "$tmp" "${SOURCE}/${dossier}/${i}.jpg"
    convert "$tmp" -resize 480x320 -strip -interlace Plane -quality 72 "$dest"
    rm -f "$tmp"
  done
done <<'LISTE'
pompes-inclinees Incline_Push-Up
rowing-un-bras One-Arm_Dumbbell_Row
elevations-laterales Side_Lateral_Raise
curl-marteau Hammer_Curls
gainage-lateral Side_Bridge
pompes Pushups
rowing-assis Seated_Cable_Rows
face-pull Face_Pull
planche Plank
squat-gobelet Goblet_Squat
fente-arriere Dumbbell_Rear_Lunge
pont-fessier Butt_Lift_Bridge
mollets Standing_Calf_Raises
squat Barbell_Squat
souleve-jambes-tendues Stiff-Legged_Dumbbell_Deadlift
fente-bulgare One_Leg_Barbell_Squat
developpe-incline Incline_Dumbbell_Press
extension-triceps Dumbbell_One-Arm_Triceps_Extension
curl Dumbbell_Bicep_Curl
extension-poignet Palms-Down_Dumbbell_Wrist_Curl_Over_A_Bench
tractions Pullups
pallof Pallof_Press
squat-saute Freehand_Jump_Squat
saut-sans-elan Standing_Long_Jump
medecine-ball Medicine_Ball_Full_Twist
pompes-explosives Plyo_Push-up
rotation-externe-elastique External_Rotation_with_Band
rotation-externe-couche External_Rotation
oiseau Seated_Bent-Over_Rear_Delt_Raise
rouleau-mollets Calves-SMR
etirement-mollets Calf_Stretch_Hands_Against_Wall
flechisseurs-hanche Kneeling_Hip_Flexor
fessiers Ankle_On_The_Knee
corde-a-sauter Rope_Jumping
cercles-hanches Standing_Hip_Circles
pont-une-jambe Single_Leg_Glute_Bridge
nordic Natural_Glute_Ham_Raise
bucheron Standing_Cable_Wood_Chop
rowing-inverse Inverted_Row
marche-laterale Monster_Walk
abduction Side_Leg_Raises
LISTE

echo "Photos prêtes dans illustrations/photos/"
