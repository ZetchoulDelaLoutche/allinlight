// Accueil, marques, listes, fiches et favoris : le cœur de l'appli.
import * as S from './sync.js';
import { e, nb, s, chercher, nomF, dateFr, TYPES, typesPresents, val, statut, ICONES, listeFavoris, coeur, estFavori, vignette } from './commun.js';
const vide = f => ['w', 'kg', 'zmin', 'zmax', 'lm'].every(k => f[k] == null);

const marques = () => [...new Set(S.etat.fiches.map(f => f.marque))];
const op = (l, v) => l.map(t => `<option ${t === v ? 'selected' : ''}>${e(t)}</option>`).join('');
const lienMarque = m => '#marque/' + encodeURIComponent(m);

export const carte = f => `<article class="carte proj"><div class="tete"><span class="marque">${e(f.marque)}</span>${coeur(f)}</div>${vignette(f)}
  <h3><a class="etire" href="#fiche/${e(f.id)}">${e(f.modele)}</a></h3><p class="petit doux">${e(f.type)}</p>
  <dl class="specs"><div><dt>Puissance</dt><dd>${val.w(f)}</dd></div><div><dt>Poids</dt><dd>${val.kg(f)}</dd></div><div><dt>Zoom</dt><dd>${val.zoom(f)}</dd></div><div><dt>Flux</dt><dd>${val.lm(f)}</dd></div></dl>
  <div class="pied">${statut(f)}<a class="dessus petit" href="#comparelab/${e(f.id)}">Comparer</a></div></article>`;

export function vAccueil() {
  const F = S.etat.fiches, fav = listeFavoris();
  return `<section class="hero"><h1>ALLIN <b>LIGHT</b></h1><p>Catalogue et outils techniques pour professionnels du spectacle.</p>
    <form class="recherche" data-ok="recherche"><input id="h-q" type="search" placeholder="Chercher un projecteur" aria-label="Chercher un projecteur" autocomplete="off"><button class="pri">Chercher</button></form>
    <p class="petit doux">${F.length} projecteurs, ${marques().length} marques, ${F.filter(f => f.statut === 'verifie').length} fiches vérifiées</p></section>
  <div class="colonne portes"><a class="carte" href="#catalogue">${ICONES.catalogue}<h2>Catalogue</h2><span class="doux petit">Tous les projecteurs, par marque ou en liste</span></a>
    <a class="carte" href="#favoris">${ICONES.coeur}<h2>Favoris</h2><span class="doux petit">${fav.length ? `${fav.length} projecteur${s(fav.length)} sous la main` : 'Tes projecteurs habituels, à un clic'}</span></a>
    <a class="carte" href="#tools">${ICONES.tools}<h2>Tools</h2><span class="doux petit">Comparer, remplacer, accrocher, patcher</span></a></div>`;
}

export function vMarques() {
  return `<div class="barre entre haut"><h1>Catalogue</h1><button data-a="fiche-nouv">Nouvelle fiche</button></div>
  <form class="recherche" data-ok="recherche"><input id="h-q" type="search" placeholder="Marque ou modèle" aria-label="Chercher un projecteur" autocomplete="off"><button class="pri">Chercher</button></form>
  <div class="barre"><a class="btn" href="#projecteurs">Voir tous les projecteurs</a></div>
  <div class="grille marques">${marques().map(m => `<a class="carte" href="${lienMarque(m)}"><h2 class="marque">${e(m)}</h2></a>`).join('')}</div>`;
}

// Un seul état de filtre : il survit à un aller-retour dans une fiche.
export const filtre = { q: '', type: '', marques: [], v: false, fav: false, n: 60, vue: S.lire('vue', 'grille'), tri: '', sens: 1 };
const COLS = [['modele', 'Projecteur'], ['type', 'Type'], ['w', 'Puissance'], ['kg', 'Poids'], ['zmin', 'Zoom'], ['lm', 'Flux']];
function trier(l) {
  const k = filtre.tri; if (!k) return l;
  const c = f => k === 'modele' ? nomF(f) : f[k];
  return [...l].sort((a, b) => { const x = c(a), y = c(b); if (x == null || y == null) return (x == null) - (y == null); return filtre.sens * (typeof x === 'string' ? x.localeCompare(y, 'fr', { numeric: true }) : x - y); });
}
// Les mêmes fiches, en cartes ou en liste : le choix vaut pour le catalogue et pour les favoris.
const presenter = l => filtre.vue === 'grille' ? `<div class="grille">${l.map(carte).join('')}</div>`
    : `<div class="def"><table class="tab"><thead><tr><th><span class="cache">Favori</span></th>${COLS.map(([k, l], i) => `<th class="${i > 1 ? 'num' : ''} c-${k}" ${filtre.tri === k ? `aria-sort="${filtre.sens > 0 ? 'ascending' : 'descending'}"` : ''}><button class="tri" data-a="tri" data-k="${k}">${l}${filtre.tri === k ? (filtre.sens > 0 ? ' ▲' : ' ▼') : ''}</button></th>`).join('')}</tr></thead><tbody>${l.map(f => `<tr><td>${coeur(f)}</td><td><span class="marque">${e(f.marque)}</span><br><a href="#fiche/${e(f.id)}"><strong>${e(f.modele)}</strong></a>${f.statut === 'verifie' ? ' <span class="v" title="Fiche vérifiée" aria-label="Fiche vérifiée">✓</span>' : ''}</td><td class="c-type">${e(f.type)}</td><td class="num">${val.w(f)}</td><td class="num">${val.kg(f)}</td><td class="num c-zmin">${val.zoom(f)}</td><td class="num c-lm">${val.lm(f)}</td></tr>`).join('')}</tbody></table></div>`;
const bascule = () => `<div class="bascule" role="group" aria-label="Présentation"><button data-a="vue" data-k="grille" aria-pressed="${filtre.vue === 'grille'}" aria-label="Afficher en cartes" title="Afficher en cartes">${ICONES.catalogue}</button><button data-a="vue" data-k="liste" aria-pressed="${filtre.vue === 'liste'}" aria-label="Afficher en liste" title="Afficher en liste">${ICONES.liste}</button></div>`;
export function liste(marque) {
  const r = trier(S.etat.fiches.filter(f => (!filtre.type || f.type === filtre.type) && (marque ? f.marque === marque : !filtre.marques.length || filtre.marques.includes(f.marque)) && (!filtre.v || f.statut === 'verifie') && (!filtre.fav || estFavori(f.id)) && chercher(f, filtre.q)));
  const vus = r.slice(0, filtre.n);
  const choisies = marque ? [] : filtre.marques;
  return `${choisies.length ? `<div class="puces choisies">${choisies.map(m => `<button data-a="marque-sans" data-k="${e(m)}" aria-label="Retirer ${e(m)}">${e(m)}<span aria-hidden="true">×</span></button>`).join('')}${choisies.length > 1 ? '<button class="nu" data-a="marques-zero">Toutes les marques</button>' : ''}</div>` : ''}<p class="doux petit" role="status">${r.length} projecteur${s(r.length)}</p>${!r.length ? `<div class="vide"><p>${filtre.fav ? `Aucun de tes favoris ne correspond${marque ? ' dans cette marque' : ''}.` : 'Aucun projecteur ne correspond.'}</p><button data-a="filtre-zero">Effacer les filtres</button></div>`
    : presenter(vus)}
  ${r.length > filtre.n ? '<div class="barre"><button data-a="plus">Afficher la suite</button></div>' : ''}`;
}
// Plusieurs marques à la fois : un menu de cases à cocher, qui reste ouvert pendant le choix.
export const titreMarques = () => { const m = filtre.marques; return !m.length ? 'Toutes les marques' : m.length > 2 ? `${m.length} marques` : m.join(' + '); };
const choixMarques = () => `<details class="multi" id="fm"><summary><span id="fm-t">${e(titreMarques())}</span></summary><div class="menu" role="group" aria-label="Marques">${marques().map(m => `<label class="case"><input type="checkbox" data-c="filtre-m" value="${e(m)}" ${filtre.marques.includes(m) ? 'checked' : ''}>${e(m)}</label>`).join('')}</div></details>`;
export function vListe(marque) {
  return `<p class="fil"><a href="#catalogue">Catalogue</a> / ${marque ? e(marque) : 'Tous les projecteurs'}</p><h1>${marque ? e(marque) : 'Tous les projecteurs'}</h1>
  <div class="filtres"><input id="fq" type="search" value="${e(filtre.q)}" placeholder="Rechercher${marque ? ' dans cette marque' : ''}" aria-label="Rechercher" autocomplete="off">
  <select id="ft" data-c="filtre" data-k="type" aria-label="Type"><option value="">Tous les types</option>${op(typesPresents(), filtre.type)}</select>
  ${marque ? '' : choixMarques()}
  ${bascule()}</div>
  <div class="cases"><label class="case"><input type="checkbox" id="fv" data-c="filtre-v" ${filtre.v ? 'checked' : ''}>Fiches vérifiées seulement</label><label class="case"><input type="checkbox" id="ff" data-c="filtre-fav" ${filtre.fav ? 'checked' : ''}>Favoris</label></div><div id="liste" data-m="${e(marque || '')}">${liste(marque)}</div>`;
}

const lienSur = (u, t) => /^https?:\/\//i.test(u || '') ? `<a href="${e(u)}" target="_blank" rel="noopener">${t}</a>` : '';
export function vFiche(f) {
  const proches = S.etat.fiches.filter(x => x.marque === f.marque && x.id !== f.id && x.type === f.type).slice(0, 6), id = e(f.id);
  const t = (titre, l) => `<section class="carte"><h2>${titre}</h2><table>${l.map(([k, v]) => `<tr><th scope="row">${k}</th><td>${v || '?'}</td></tr>`).join('')}</table></section>`;
  return `<p class="fil"><a href="#catalogue">Catalogue</a> / <a href="${lienMarque(f.marque)}">${e(f.marque)}</a> / ${e(f.modele)}</p>
  <div class="barre entre haut"><div><span class="marque">${e(f.marque)}</span><h1>${e(f.modele)}</h1><span class="doux">${e(f.type)}</span> ${statut(f)}</div><button class="grand-coeur" data-a="favori" data-f="${id}" aria-pressed="${estFavori(f.id)}">${ICONES.coeur}<span>${estFavori(f.id) ? 'Dans mes favoris' : 'Ajouter aux favoris'}</span></button></div>
  ${S.photo(f) ? `<figure class="photo"><img src="${e(S.photo(f))}" alt="${e(f.marque)} ${e(f.modele)}">${f.credit ? `<figcaption>Photo : ${e(f.credit)}</figcaption>` : ''}</figure>` : `<button class="photo-vide" data-a="photo" data-f="${id}">Ajouter une photo</button>`}
  <div class="chiffres"><div><strong>${val.w(f)}</strong><span>Puissance</span></div><div><strong>${val.kg(f)}</strong><span>Poids</span></div><div><strong>${val.zoom(f)}</strong><span>Zoom</span></div><div><strong>${val.lm(f)}</strong><span>Flux</span></div></div>
  <nav class="labs" aria-label="Utiliser ce projecteur"><a href="#comparelab/${id}">${ICONES.comparelab}Comparer<small>CompareLab</small></a><a href="#equalab/${id}">${ICONES.equalab}Équivalents<small>EquaLab</small></a><a href="#beamlab/${id}">${ICONES.beamlab}Faisceau<small>BeamLab</small></a><button data-a="accrocher" data-f="${id}" data-v="hanglab">${ICONES.hanglab}Accrocher<small>HangLab</small></button><button data-a="accrocher" data-f="${id}" data-v="dmxcount">${ICONES.dmxcount}Patcher<small>DMX Count</small></button><a href="#colorlab/${id}">${ICONES.colorlab}Couleurs<small>ColorLab</small></a></nav>
  ${f.statut === 'verifie' ? '' : `<div class="alerte"><p>${vide(f) ? 'Fiche sans données : aucune documentation trouvée pour ce modèle.' : `Fiche pas encore vérifiée : ${/open-fixture-library/.test(f.lien) ? 'ces valeurs viennent d’une base communautaire' : f.lien ? 'la documentation trouvée est incomplète, ou ne vient pas du constructeur' : 'ces valeurs ont été saisies sans source'}. Contrôle la documentation avant de t’y fier.`}</p></div>`}
  <div class="grille deux">${t('Caractéristiques', [['Puissance maximale', val.w(f)], ['Poids', val.kg(f)], ['Dimensions', e(f.dim)], ['Indice IP', e(f.ip)]])}
  ${t('Optique', [['Zoom', val.zoom(f)], ['Flux', val.lm(f)], ['Source', e(f.src)], ['Température de couleur', f.ct ? nb(f.ct) + ' K' : '']])}
  ${t('DMX', [['Modes', val.modes(f)]])}
  <section class="carte"><h2>Ressources et notes</h2><p>${lienSur(f.lien, 'Documentation') || 'Pas de documentation enregistrée.'}</p>${f.notes ? `<p>${e(f.notes)}</p>` : ''}<p class="petit doux">${f.maj ? 'Mise à jour le ' + dateFr(f.maj) : ''}</p></section></div>
  ${proches.length ? `<div class="barre entre"><h2>Chez ${e(f.marque)}, même type</h2><a href="${lienMarque(f.marque)}">Toute la marque</a></div><div class="puces">${proches.map(x => `<a class="btn" href="#fiche/${e(x.id)}">${e(x.modele)}</a>`).join('')}</div>` : ''}
  <div class="barre admin"><button class="nu" data-a="fiche-modif" data-f="${id}">Modifier la fiche</button>${S.photo(f) ? `<button class="nu" data-a="photo" data-f="${id}">Changer la photo</button><button class="nu" data-a="photo-suppr" data-f="${id}">Retirer la photo</button>` : ''}</div>`;
}

export function vFavoris() {
  const l = listeFavoris();
  if (!l.length) return `<h1>Favoris</h1><div class="vide"><p>Aucun favori pour l’instant. Touche le cœur d’un projecteur, dans le catalogue ou sur sa fiche, pour le retrouver ici et en tête de tous les outils.</p><a class="btn pri" href="#catalogue">Ouvrir le catalogue</a></div>`;
  return `<div class="barre entre haut"><h1>Favoris</h1><span class="doux">${l.length} projecteur${s(l.length)}</span></div>
  <div class="barre">${bascule()}<a class="btn" href="#comparelab/${l.slice(0, 2).map(f => e(f.id)).join('/')}">Comparer</a><button data-a="fav-pont">Tout accrocher dans HangLab</button></div>
  ${presenter(filtre.vue === 'liste' ? trier(l) : l)}<p class="petit doux" style="margin-top:20px">Tes favoris restent sur cet appareil. Ils te suivront d’un appareil à l’autre quand les comptes utilisateur existeront.</p>`;
}

export function vForm(f) {
  const n = (k, l, extra = 'inputmode="decimal"') => `<label>${l}<input id="e-${k}" value="${e(f[k])}" ${extra}></label>`;
  return `<p class="fil"><a href="${f.id ? '#fiche/' + e(f.id) : '#catalogue'}">Retour</a></p><h1>${f.id ? 'Modifier la fiche' : 'Nouvelle fiche'}</h1><p class="doux">Laisse vide ce que tu ne connais pas : l’appli le signalera au lieu d’inventer.</p>
  <form id="form" data-f="${e(f.id)}"><div class="champs"><label>Marque<input id="e-marque" list="mq" required value="${e(f.marque)}"></label><datalist id="mq">${marques().map(m => `<option value="${e(m)}">`).join('')}</datalist><label>Modèle<input id="e-modele" required value="${e(f.modele)}"></label>
  <label>Type<select id="e-type">${op(TYPES, f.type)}</select></label>${n('kg', 'Poids (kg)')}${n('w', 'Puissance maximale (W)')}${n('zmin', 'Zoom mini (°)')}${n('zmax', 'Zoom maxi (°)')}${n('lm', 'Flux (lm)')}${n('ct', 'Température de couleur (K)')}${n('src', 'Source', 'placeholder="LED 650 W"')}${n('dim', 'Dimensions L × H × P (mm)', 'placeholder="400 × 700 × 270"')}${n('ip', 'Indice IP', 'placeholder="IP20"')}
  <label class="large">Modes DMX, un par ligne : nom = nombre de canaux<textarea id="e-modes" rows="4" placeholder="Standard = 34&#10;Basic = 26">${e(f.modes.map(m => `${m.nom} = ${m.ch}`).join('\n'))}</textarea></label><label class="large">Lien vers la documentation<input id="e-lien" type="url" value="${e(f.lien)}" placeholder="https://"></label><label class="large">Notes<textarea id="e-notes" rows="2">${e(f.notes)}</textarea></label></div>
  <label class="case"><input type="checkbox" id="e-ok" ${f.statut === 'verifie' ? 'checked' : ''}>J’ai vérifié ces valeurs sur la documentation ou sur la machine</label><p id="e-err" class="erreur-txt" role="alert"></p>
  <div class="barre"><button class="pri">Enregistrer</button><a class="btn" href="${f.id ? '#fiche/' + e(f.id) : '#catalogue'}">Annuler</a>${f.id ? `<button type="button" class="dang" data-a="fiche-suppr" data-f="${e(f.id)}">Supprimer</button>` : ''}</div></form>`;
}
