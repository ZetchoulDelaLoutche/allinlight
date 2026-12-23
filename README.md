# ALLIN LIGHT

Préparation lumière pour le spectacle : un show, son matériel par position, et ce qu'on en déduit (poids, circuits, patch DMX, liste de sortie). By TCHLDSGN.

## Mise en ligne (une seule fois)

### 1. Créer le dépôt
1. Sur github.com, bouton **+** en haut à droite, puis **New repository**.
2. Nom : `alllight`. Visibilité : **Public**. Puis **Create repository**.

Public veut dire que tout le monde peut lire le code et le catalogue. Personne d'autre que toi ne peut les modifier. Tes shows et ton stock n'y sont pas.

### 2. Envoyer les fichiers
1. Sur la page du dépôt, clique sur **uploading an existing file**.
2. Ouvre le dossier `alllight` du Mac, sélectionne **tout son contenu** (Cmd + A) et glisse-le dans la page. Il faut glisser le contenu, pas le dossier.
3. **Commit changes**.

### 3. Activer le site
1. **Settings**, puis **Pages** dans la colonne de gauche.
2. Source : **Deploy from a branch**. Branche : **main**, dossier **/(root)**, puis **Save**.
3. Après une ou deux minutes, le site est à l'adresse `https://TON-COMPTE.github.io/alllight/`

### 4. Créer la clé de modification
1. Ta photo de profil, **Settings**, tout en bas **Developer settings**, **Personal access tokens**, **Fine-grained tokens**, **Generate new token**.
2. Nom : `ALLIN LIGHT`. Expiration : un an, par exemple.
3. **Repository access** : **Only select repositories**, puis choisis `alllight`.
4. **Permissions** : ajoute **Contents** en **Read and write**. Rien d'autre.
5. **Generate token**, et copie la clé (`github_pat_…`). GitHub ne la montre qu'une fois.

### 5. Relier chaque appareil
1. Ouvre le site sur l'ordinateur, puis **Réglages**, **Relier cet appareil**.
2. Colle la clé et choisis ton mot de passe de modification.
3. Fais la même chose sur le téléphone. Sur iPhone : bouton Partager, **Sur l'écran d'accueil**.

N'envoie jamais la clé à quelqu'un et ne l'écris pas dans un fichier du projet. Appareil perdu : supprime la clé sur GitHub et crées-en une autre.

## Au quotidien
- **Ajouter ou corriger une fiche** : depuis l'appli. Sans réseau, elle attend et part dès que possible.
- **Annuler une erreur** : chaque modification est dans l'historique de `data/catalogue.json` sur GitHub.
- **Tester sur le Mac** : un double-clic sur `index.html` ne suffit pas. Dans le Terminal, depuis ce dossier : `python3 -m http.server 8080`, puis ouvre http://localhost:8080

## Fichiers
- `js/calculs.js` : tous les calculs
- `js/sync.js` : lecture et écriture sur GitHub
- `js/app.js` : les écrans
- `data/catalogue.json` : les fiches projecteurs
