// Ce que toutes les pages partagent : mise en forme, icônes, favoris, listes des outils, choix d'un projecteur.
import * as S from './sync.js';

export const $ = s => document.querySelector(s);
export const e = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
export const nb = (v, d = 0) => v == null ? '?' : Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d });
export const lireNb = v => { const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null; };
export const s = n => n > 1 ? 's' : '';
export const slug = t => String(t ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
// Réduit la photo avant l'envoi. La redessiner efface aussi la position GPS et les autres informations du téléphone.
export async function reduirePhoto(fichier, max = 1000) {
  const url = URL.createObjectURL(fichier), i = new Image();
  try {
    i.src = url; await i.decode();
    const r = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(i.naturalWidth * r)); c.height = Math.max(1, Math.round(i.naturalHeight * r));
    const x = c.getContext('2d'); x.fillStyle = '#fff'; x.fillRect(0, 0, c.width, c.height); x.drawImage(i, 0, 0, c.width, c.height);
    return c.toDataURL('image/jpeg', .8).split(',')[1];
  } catch { throw new Error('Cette image est illisible. Essaie avec une photo JPEG ou PNG.'); } finally { URL.revokeObjectURL(url); }
}
export const chercher = (f, q) => { const t = slug(`${f.marque} ${f.modele} ${f.type}`), c = t.replace(/-/g, ''); return q.trim().split(/\s+/).map(slug).filter(Boolean).every(m => t.includes(m) || c.includes(m.replace(/-/g, ''))); };
export const nomF = f => f ? `${f.marque} ${f.modele}` : 'Fiche introuvable';
export const dateFr = d => /^\d{4}-\d\d-\d\d$/.test(d) ? new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
export const TYPES = ['Spot', 'Wash', 'Beam', 'Hybride', 'Découpe', 'PC / Fresnel', 'PAR', 'Barre / tube', 'Panneau', 'Strobe / blinder', 'Poursuite', 'Effet / déco', 'Machine à fumée', 'Autre'];
export const fiche = id => S.etat.index.get(id);

// Une valeur inconnue s'écrit « ? », jamais zéro.
export const val = {
  w: f => f.w == null ? '?' : f.w >= 1000 ? nb(f.w / 1000, 2) + ' kW' : nb(f.w) + ' W',
  kg: f => f.kg == null ? '?' : nb(f.kg, 2) + ' kg',
  zoom: f => f.zmin == null && f.zmax == null ? '?' : f.zmin === f.zmax ? nb(f.zmin, 1) + '°' : `${nb(f.zmin, 1)}° à ${nb(f.zmax, 1)}°`,
  lm: f => f.lm == null ? '?' : nb(f.lm) + ' lm',
  modes: f => f.modes.length ? f.modes.map(m => `${e(m.nom)} : ${m.ch} ${m.ch > 1 ? 'canaux' : 'canal'}`).join('<br>') : '?',
};
export const vignette = f => { const p = S.photo(f); return p ? `<div class="photo vignette"><img src="${e(p)}" alt="" loading="lazy"></div>` : ''; };
export const statut = f => f.statut === 'verifie' ? '<span class="badge v">Vérifiée</span>' : '<span class="badge av">À vérifier</span>';

const trait = d => `<svg viewBox="0 0 24 24" width="22" height="22" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
export const ICONES = {
  accueil: trait('<path d="M4 11l8-7 8 7v9h-5v-6H9v6H4z"/>'),
  catalogue: trait('<rect x="4" y="4" width="7" height="7" rx="1.5"/><rect x="13" y="4" width="7" height="7" rx="1.5"/><rect x="4" y="13" width="7" height="7" rx="1.5"/><rect x="13" y="13" width="7" height="7" rx="1.5"/>'),
  liste: trait('<path d="M9 6h11M9 12h11M9 18h11M4.5 6h.01M4.5 12h.01M4.5 18h.01"/>'),
  coeur: trait('<path class="coeur" d="M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z"/>'),
  tools: trait('<path d="M5 7h9M18 7h1M5 17h1M10 17h9"/><circle cx="16" cy="7" r="2"/><circle cx="8" cy="17" r="2"/>'),
  comparelab: trait('<path d="M12 4v16M8 20h8M5 7h14M5 7l-2.5 6h5zM19 7l-2.5 6h5z"/>'),
  equalab: trait('<path d="M5 9h14M5 15h14"/><circle cx="9" cy="9" r="2.2"/><circle cx="15" cy="15" r="2.2"/>'),
  beamlab: trait('<path d="M3 10h4v4H3zM7 11l13-6M7 13l13 6"/><ellipse cx="20" cy="12" rx="1.5" ry="7"/>'),
  corbeille: trait('<path d="M4.5 7h15M9.5 7V4.5h5V7M6.5 7l.8 12.5h9.4L17.5 7M10 11v5M14 11v5"/>'),
  hanglab: trait('<path d="M3 5h18M3 9h18M3 9l4-4 4 4 4-4 4 4M8 9v4M16 9v4"/><path d="M5.5 18a2.5 2.5 0 0 1 5 0zM13.500 18a2.5 2.5 0 0 1 5 0z"/>'),
  dipswitch: trait('<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M7.5 9v6M12 9v6M16.5 9v6"/><path d="M7.5 9v1.5M12 13.5V15M16.5 9v1.5" stroke-width="4"/>'),
  colorlab: trait('<circle cx="12" cy="8.5" r="4.8"/><circle cx="8.3" cy="15" r="4.8"/><circle cx="15.7" cy="15" r="4.8"/>'),
  dmxcount: trait('<circle cx="12" cy="12" r="8"/><path d="M8.5 13h.01M10 9.5h.01M14 9.5h.01M15.5 13h.01M12 15.5h.01" stroke-width="2.6"/>'),
};
export const LABS = [
  ['comparelab', 'CompareLab', 'Deux projecteurs côte à côte : flux, poids, zoom, puissance et modes DMX.'],
  ['equalab', 'EquaLab', 'Trouver un équivalent quand le projecteur demandé n’est pas disponible.'],
  ['beamlab', 'BeamLab', 'Diamètre du faisceau et éclairement selon la distance et le zoom.'],
  ['hanglab', 'HangLab', 'Poids, puissance, courant et circuits d’un pont complet.'],
  ['dmxcount', 'DMX Count', 'Canaux, univers et adresses d’une liste de projecteurs.'],
  ['dipswitch', 'DipSwitch', 'Position des interrupteurs DIP pour une adresse DMX, et l’inverse.'],
  ['colorlab', 'ColorLab', 'Retrouver un filtre LEE ou Rosco avec un projecteur, et l’inverse.'],
];

// ---------- Favoris (sur cet appareil) ----------
let favoris = S.lire('favoris', []);
export const listeFavoris = () => favoris.map(fiche).filter(Boolean);
export const estFavori = id => favoris.includes(id);
export function basculerFavori(id) {
  favoris = estFavori(id) ? favoris.filter(x => x !== id) : [id, ...favoris];
  if (!S.ecrire('favoris', favoris)) toast('Ce navigateur refuse d’enregistrer tes favoris.');
  return estFavori(id);
}
export const coeur = f => `<button class="btn-coeur" data-a="favori" data-f="${e(f.id)}" aria-pressed="${estFavori(f.id)}" aria-label="${estFavori(f.id) ? 'Retirer des favoris' : 'Ajouter aux favoris'} : ${e(nomF(f))}">${ICONES.coeur}</button>`;

// ---------- Deux listes indépendantes : le pont de HangLab et le patch de DMX Count ----------
export const pont = Object.assign({ lignes: [], kgAccroche: 1, kgPont: 0, cos: .95, marge: 80, calibre: 16 }, S.lire('pont', {}));
// Première ouverture depuis la séparation : DMX Count repart de l'ancien pont commun, pour ne rien perdre.
export const dmx = Object.assign({ lignes: structuredClone(pont.lignes), univers: pont.univers || 1, depart: pont.depart || 1 }, S.lire('dmx', {}));
// DipSwitch : la dernière adresse et les habitudes de l'appareil (sens du ON, adresse décalée).
export const dip = Object.assign({ adresse: 1, bas: false, decale: false, n: 1, ch: null, fid: null }, S.lire('dip', {}));
export const sauverListes = () => S.ecrire('pont', pont) && S.ecrire('dmx', dmx) && S.ecrire('dip', dip) || toast('Ce navigateur refuse d’enregistrer tes listes.');
export function ajouter(liste, id, q = 1) {
  const f = fiche(id), l = liste.lignes.find(x => x.fid === id);
  if (l) l.q = Math.min(999, l.q + q); else liste.lignes.push({ fid: id, q, mode: f.modes.length === 1 ? f.modes[0].nom : '', ch: null });
  sauverListes();
  return liste.lignes.find(x => x.fid === id).q;
}

// ---------- Messages et boîtes ----------
export function toast(t) { const b = $('#toast'); b.textContent = t; b.classList.add('la'); clearTimeout(toast.t); toast.t = setTimeout(() => b.classList.remove('la'), 3200); }
export function boite(html) { const d = $('#boite'); d.innerHTML = html; if (!d.open) d.showModal(); }
export const fermer = () => $('#boite').open && $('#boite').close();
export const confirmer = (titre, texte, action) => new Promise(r => { boite(`<h2>${titre}</h2><p style="margin-top:10px">${texte}</p><div class="barre fin"><button class="dang" id="oui">${action}</button><button data-a="fermer">Annuler</button></div>`); $('#oui').onclick = () => { fermer(); r(true); }; });

// Le même sélecteur sert à tous les outils : recherche, type, et les favoris en premier.
let choix = { q: '', type: '', fav: false, suite: null };
const resultats = () => {
  const r = S.etat.fiches.filter(f => chercher(f, choix.q) && (!choix.type || f.type === choix.type) && (!choix.fav || estFavori(f.id)));
  return r.sort((a, b) => estFavori(b.id) - estFavori(a.id)).slice(0, 60).map(f => `<button data-a="choisir" data-f="${e(f.id)}"><span>${estFavori(f.id) ? '<span class="rose" aria-label="Favori">♥</span> ' : ''}${e(nomF(f))}<br><span class="petit doux">${e(f.type)} · ${val.kg(f)} · ${val.w(f)}</span></span>${statut(f)}</button>`).join('') || `<p class="vide">${choix.fav ? 'Aucun favori ne correspond.' : 'Pas dans le catalogue.'}</p>`;
};
export function choisirProjecteur(titre, suite) {
  choix = { ...choix, q: '', suite };
  boite(`<div class="barre entre haut"><h2>${titre}</h2><button class="nu" data-a="fermer">Fermer</button></div><input id="cx-q" type="search" placeholder="Marque ou modèle" aria-label="Rechercher un projecteur" autocomplete="off">
  <div class="barre"><select id="cx-t" aria-label="Type" style="flex:1"><option value="">Tous les types</option>${typesPresents().map(t => `<option ${t === choix.type ? 'selected' : ''}>${t}</option>`).join('')}</select><label class="case"><input type="checkbox" id="cx-f" ${choix.fav ? 'checked' : ''}>Favoris seulement</label></div><div class="choix" id="cx-l">${resultats()}</div>`);
  $('#cx-q').focus();
}
export const typesPresents = () => TYPES.filter(t => S.etat.fiches.some(f => f.type === t));
export function choixSaisi(t) {
  if (t.id === 'cx-q') choix.q = t.value; else if (t.id === 'cx-t') choix.type = t.value; else if (t.id === 'cx-f') choix.fav = t.checked; else return false;
  $('#cx-l').innerHTML = resultats(); return true;
}
export const choisi = id => choix.suite?.(id);
