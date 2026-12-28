# ALLIN LIGHT

Catalogue de projecteurs et outils techniques pour le spectacle. Le catalogue et ses fiches sont au centre ; chaque outil part d'une fiche et y ramène. By TCHLDSGN.

- **Catalogue** : par marque ou en liste, avec recherche, filtres et tri
- **Fiche projecteur** : caractéristiques, cœur pour les favoris, accès direct à chaque outil
- **Favoris** : tes projecteurs habituels, aussi proposés en premier dans les outils
- **Tools** : CompareLab, EquaLab, BeamLab, HangLab et DMX Count (chacun a sa propre liste de projecteurs), DipSwitch (interrupteurs DIP et adresse DMX), ColorLab (filtres couleur et réglages d’un projecteur)

Les favoris et les listes des outils restent dans le navigateur de chaque appareil. Seul le catalogue est partagé.

## Mettre le site à jour
1. Ouvre la page d'envoi du dépôt : https://github.com/ZetchoulDelaLoutche/allinlight/upload/main
2. Dans le Finder, entre dans le dossier `AllinLight`, sélectionne **tout son contenu** (Cmd + A) et glisse-le dans la page.
3. **Commit changes**. Le site se met à jour en une ou deux minutes.

Attention : cet envoi remplace aussi `data/catalogue.json`. Si des fiches ont été modifiées depuis l'appli, récupère d'abord la version en ligne de ce fichier.

## Modifier les fiches depuis l'appli
1. Sur GitHub : photo de profil, **Settings**, **Developer settings**, **Personal access tokens**, **Fine-grained tokens**, **Generate new token**.
2. **Only select repositories** : `allinlight`. **Permissions** : **Contents** en **Read and write**, rien d'autre.
3. Sur chaque appareil, ouvre le site, puis **Réglages** dans le menu, **Relier cet appareil** : colle la clé et choisis ton mot de passe.

Pour une photo : ouvre la fiche, **Ajouter une photo**. Le site est public : n'ajoute que tes propres photos, ou celles que la marque t'autorise à publier.

N'envoie jamais la clé à quelqu'un et ne l'écris pas dans un fichier du projet. Appareil perdu : supprime la clé sur GitHub et crées-en une autre.

## Travailler en local
Double-clique sur `AllinLight.html` : toute l'appli est dans ce seul fichier, sans connexion. Il est fabriqué à partir des autres fichiers du dossier, qui restent la référence.

## Fichiers
- `photos/` : une photo par projecteur, ajoutée depuis sa fiche
- `js/catalogue.js` : accueil, marques, listes, fiches, favoris
- `js/outils.js` : les outils
- `js/couleur.js` : ColorLab ; `js/filtres.js` : les filtres LEE et Rosco
- `js/calculs.js` : tous les calculs
- `js/commun.js` : favoris, listes des outils, choix d'un projecteur, icônes
- `js/sync.js` : lecture et écriture sur GitHub
- `js/app.js` : navigation et actions
- `data/catalogue.json` : les fiches projecteurs
