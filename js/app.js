// Navigation, actions et saisie. Une adresse = une page : #catalogue, #fiche/…, #comparelab/…
import * as S from './sync.js';
import * as K from './catalogue.js';
import * as O from './outils.js';
import * as L from './couleur.js';
import { adresseDepuisDip, dipDepuisAdresse } from './calculs.js';
import { $, e, nb, s, slug, lireNb, nomF, fiche, toast, boite, fermer, confirmer, choisirProjecteur, choixSaisi, choisi, basculerFavori, listeFavoris, pont, dmx, dip, sauverListes, ajouter, reduirePhoto } from './commun.js';

const aller = h => { location.hash === h ? dessiner() : location.hash = h; };
const route = () => location.hash.slice(1).split('/').map(x => { try { return decodeURIComponent(x); } catch { return x; } });

function vReglages() {
  const d = S.depot(), n = S.nbAttente();
  return `<h1>Réglages</h1><section class="carte" style="margin-top:20px"><h2>Catalogue partagé</h2><p class="doux">${S.cleConfiguree() ? `Relié à <strong>${e(d.owner)}/${e(d.repo)}</strong>. ${S.deverrouille() ? 'Modification déverrouillée.' : 'Modification verrouillée par ton mot de passe.'}` : d ? `Cet appareil lit le catalogue de <strong>${e(d.owner)}/${e(d.repo)}</strong>. Pour le modifier, relie-le à GitHub.` : 'Pas encore relié à GitHub : les modifications restent sur cet appareil.'}</p>
  ${n ? `<p class="av">${n} modification${s(n)} en attente d’envoi.</p>` : ''}${S.etat.erreur ? `<p class="erreur-txt">${e(S.etat.erreur)}</p>` : ''}
  <div class="barre fin">${S.cleConfiguree() ? `${S.deverrouille() ? '<button data-a="verrou">Verrouiller</button>' : '<button class="pri" data-a="ouvrir">Déverrouiller</button>'}<button data-a="sync">Synchroniser</button><button class="dang" data-a="deconnecter">Oublier la clé</button>` : '<button class="pri" data-a="connecter">Relier cet appareil</button>'}</div></section>
  <section class="carte"><h2>Sur cet appareil</h2><p class="doux" style="margin:0">Tes favoris et tes listes de projecteurs restent dans ce navigateur. Seules les fiches du catalogue sont partagées.</p></section>`;
}

// ---------- Pages ----------
const RIEN = '<h1>Introuvable</h1><div class="vide"><p>Cette page ou cette fiche n’existe pas, ou plus.</p><a class="btn" href="#catalogue">Ouvrir le catalogue</a></div>';
const PAGES = {
  '': K.vAccueil, accueil: K.vAccueil, catalogue: K.vMarques, projecteurs: () => K.vListe(), marque: m => S.etat.fiches.some(f => f.marque === m) ? K.vListe(m) : RIEN,
  fiche: id => fiche(id) ? K.vFiche(fiche(id)) : RIEN, favoris: K.vFavoris, modif: id => fiche(id) ? K.vForm(fiche(id)) : RIEN, nouvelle: () => K.vForm({ id: '', type: 'Spot', modes: [] }),
  tools: O.vTools, comparelab: O.vCompare, equalab: O.vEqua, beamlab: O.vBeam, hanglab: O.vHang, dmxcount: O.vDmx, dipswitch: O.vDip, colorlab: L.vCouleur, reglages: vReglages,
};
const RUBRIQUE = { '': 'accueil', projecteurs: 'catalogue', marque: 'catalogue', fiche: 'catalogue', modif: 'catalogue', nouvelle: 'catalogue', comparelab: 'tools', equalab: 'tools', beamlab: 'tools', hanglab: 'tools', dmxcount: 'tools', dipswitch: 'tools', colorlab: 'tools' };
function dessiner() {
  const [v, a, b, c] = route(), actif = document.activeElement?.id, vue = $('#vue');
  vue.innerHTML = Object.hasOwn(PAGES, v) ? PAGES[v](a, b, c) : RIEN;
  document.querySelectorAll('#nav a').forEach(l => l.hash === '#' + (RUBRIQUE[v] || v) ? l.setAttribute('aria-current', 'page') : l.removeAttribute('aria-current'));
  const t = vue.querySelector('h1')?.textContent.trim(); document.title = !v || v === 'accueil' || !t ? 'ALLIN LIGHT' : `${t} · ALLIN LIGHT`;
  $('#retour').hidden = !v || v === 'accueil';
  if (actif) document.getElementById(actif)?.focus({ preventScroll: true });
}
function etatSync() {
  const b = $('#sync'), n = S.nbAttente();
  b.className = S.etat.erreur ? 'erreur' : n ? 'attente' : '';
  b.textContent = S.etat.enCours ? 'Synchro…' : n ? `${n} en attente` : S.etat.erreur ? 'Hors synchro' : S.depot() ? 'Catalogue à jour' : 'Local';
  b.title = S.etat.erreur;
}
// Ne pas redessiner entre l'appui et le relâchement : le clic en cours serait perdu.
let appui = false, aFaire = false;
const redessiner = () => { if (appui) aFaire = true; else setTimeout(dessiner); };
addEventListener('pointerdown', () => appui = true, true);
for (const t of ['pointerup', 'pointercancel']) addEventListener(t, () => setTimeout(() => { appui = false; if (aFaire) { aFaire = false; dessiner(); } }, 30), true);
const enSaisie = () => /^#(modif|nouvelle)/.test(location.hash) || /^(range|search)$/.test(document.activeElement?.type);
S.surChangement(() => { etatSync(); if (!enSaisie()) redessiner(); });

// ---------- Boîtes ----------
const demander = (titre, champs, action, bouton = 'Valider') => { boite(`<form data-ok="${action}"><h2>${titre}</h2><div class="champs">${champs}</div><p class="erreur-txt" role="alert"></p><div class="barre" style="margin-bottom:0"><button class="pri">${bouton}</button><button type="button" data-a="fermer">Annuler</button></div></form>`); $('#boite input')?.focus(); };
let suite = null;
function pourModifier(fn) {
  if (S.deverrouille()) return fn();
  suite = fn;
  if (S.cleConfiguree()) return demanderMdp();
  boite(`<h2>Modifier le catalogue</h2><p style="margin-top:10px">Cet appareil n’est pas relié à GitHub. Tu peux préparer ta modification : elle restera ici, en attente, jusqu’à ce que tu le relies.</p><div class="barre" style="margin-bottom:0"><button class="pri" data-a="connecter">Relier à GitHub</button><button data-a="continuer">Continuer sur cet appareil</button></div>`);
}
const demanderMdp = () => demander('Déverrouiller la modification', '<label class="large">Mot de passe<input id="b-mdp" type="password" autocomplete="current-password" required></label>', 'mdp', 'Déverrouiller');
const demanderCle = () => { const d = S.depot() || {}; demander('Relier cet appareil à GitHub', `<label>Compte GitHub<input id="b-own" required autocapitalize="off" value="${e(d.owner)}"></label><label>Dépôt<input id="b-repo" required autocapitalize="off" value="${e(d.repo)}"></label><label class="large">Clé GitHub<input id="b-cle" type="password" autocomplete="off" required placeholder="github_pat_…"></label><label class="large">Mot de passe pour modifier, 8 caractères minimum<input id="b-mdp" type="password" autocomplete="new-password" minlength="8" required></label><p class="large petit doux" style="margin:0">La clé est chiffrée sur cet appareil par ton mot de passe. Elle n’est envoyée qu’à GitHub.</p>`, 'cle', 'Relier'); };
function telecharger(nom, t, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }


// La date force les appareils à charger la nouvelle photo.
function enregistrerPhoto(id, image, credit) {
  const { photo, credit: ancien, ...f } = fiche(id);
  S.enregistrer(id, image ? { ...f, photo: `photos/${id}.jpg?v=${Date.now()}`, ...(credit && { credit }) } : f, image).then(() => toast(S.nbAttente() ? 'Enregistré ici, en attente d’envoi' : image ? 'Photo enregistrée et partagée' : 'Photo retirée'));
}
const demanderPhoto = f => demander(`Photo : ${e(nomF(f))}`, `<label class="large">Image<input id="b-photo" type="file" accept="image/*" required></label><label class="large">Crédit, facultatif<input id="b-credit" maxlength="80" placeholder="Nom de l’auteur ou de la marque"></label><p class="large petit doux" style="margin:0">Le site est public : choisis une photo que tu as prise, ou que tu as le droit de publier.</p><input type="hidden" id="b-fiche" value="${e(f.id)}">`, 'photo', 'Enregistrer');

// Une adresse venue d'un lien (DMX Count) laisse la place à celle qu'on règle ensuite à la main.
function reglerDip(a) {
  dip.adresse = a; sauverListes();
  if (route()[1]) { history.replaceState(null, '', '#dipswitch'); pile[pile.length - 1] = page = '#dipswitch'; }
}
// ---------- Actions ----------
const ici = () => route()[0] === 'dmxcount' ? dmx : pont; // la liste de l'outil ouvert
const cmp = (i, id) => { const p = route().slice(1); p[i] = id; aller('#comparelab/' + [p[0] || '', p[1] || ''].join('/').replace(/\/$/, '')); };
const allerCouleur = (f, x) => aller('#colorlab/' + [f, x].map(v => encodeURIComponent(v || '')).join('/').replace(/\/$/, ''));
const ACTIONS = {
  fermer,
  // Le retour rend sa place dans la page : il ne doit pas compter comme un clic vers une nouvelle page.
  retour: () => { places.set('clic', 0); if (pile.length > 1) history.back(); else aller(parent()); },
  favori: b => {
    const f = fiche(b.dataset.f), oui = basculerFavori(f.id);
    toast(oui ? `${f.modele} ajouté aux favoris` : `${f.modele} retiré des favoris`);
    if (route()[0] === 'favoris') return dessiner();
    if (K.filtre.fav && $('#liste')) return majListe();
    if (route()[0] === 'equalab' && O.eq.fav && $('#eq-r')) $('#eq-r').innerHTML = O.resultatsEq();
    document.querySelectorAll('[data-a=favori]').forEach(x => { if (x.dataset.f !== f.id) return; x.setAttribute('aria-pressed', oui); const t = x.querySelector('span'); if (t) t.textContent = oui ? 'Dans mes favoris' : 'Ajouter aux favoris'; else x.setAttribute('aria-label', `${oui ? 'Retirer des favoris' : 'Ajouter aux favoris'} : ${nomF(f)}`); });
  },
  'fav-pont': () => { const l = listeFavoris().filter(f => !pont.lignes.some(x => x.fid === f.id)); l.forEach(f => ajouter(pont, f.id)); toast(l.length ? `${l.length} projecteur${s(l.length)} ajouté${s(l.length)} au pont` : 'Tes favoris sont déjà sur le pont'); aller('#hanglab'); },
  accrocher: b => { const v = b.dataset.v, q = ajouter(v === 'dmxcount' ? dmx : pont, b.dataset.f); toast(`${v === 'dmxcount' ? 'Dans DMX Count' : 'Sur le pont'} : ${q} × ${fiche(b.dataset.f).modele}`); aller('#' + v); },
  choisir: b => choisi(b.dataset.f),
  'cmp-a': () => choisirProjecteur('Premier projecteur', id => { fermer(); cmp(0, id); }), 'cmp-b': () => choisirProjecteur('Second projecteur', id => { fermer(); cmp(1, id); }),
  'cmp-inverse': () => { const [, a, b] = route(); aller(`#comparelab/${b}/${a}`); },
  'eq-ref': () => choisirProjecteur('Projecteur de référence', id => { fermer(); aller('#equalab/' + [id, ...route().slice(2)].join('/')); }), 'eq-plus': () => { O.eq.n += 40; $('#eq-r').innerHTML = O.resultatsEq(); },
  'beam-ref': () => choisirProjecteur('Projecteur', id => { fermer(); aller('#beamlab/' + id); }),
  'coul-choix': () => L.choisirFiltre(),
  'coul-filtre': b => { fermer(); allerCouleur(L.coul.fid, b.dataset.k); },
  'coul-ref': () => choisirProjecteur('Projecteur', id => { fermer(); allerCouleur(id, L.coul.filtre); }),
  'coul-sens': b => { L.coul.sens = b.dataset.k; dessiner(); }, 'coul-voir': () => { L.coul.sens = 'filtre'; },
  ajout: () => choisirProjecteur('Ajouter un projecteur', id => { fermer(); const q = ajouter(ici(), id); dessiner(); $('[data-a=ajout]').focus({ preventScroll: true }); toast(`${q} × ${fiche(id).modele}`); }),
  vider: async () => { const l = ici(); if (await confirmer('Vider la liste ?', `Tous les projecteurs seront retirés de ${l === dmx ? 'DMX Count. HangLab' : 'HangLab. DMX Count'} n’est pas touché.`, 'Vider')) { l.lignes = []; sauverListes(); dessiner(); } },
  // À zéro, la ligne reste avec son mode : seule la corbeille la retire.
  q: b => { const l = ici().lignes[b.dataset.i]; l.q = Math.max(0, Math.min(999, l.q + +b.dataset.d)); sauverListes(); dessiner(); },
  'ligne-suppr': b => { const [l] = ici().lignes.splice(b.dataset.i, 1); sauverListes(); dessiner(); toast(`${fiche(l.fid).modele} retiré de la liste`); },
  'dip-b': b => { const d = dipDepuisAdresse(dip.adresse, dip.decale) || Array(9).fill(false); d[b.dataset.i] = !d[b.dataset.i]; reglerDip(adresseDepuisDip(d, dip.decale)); dessiner(); },
  'dip-pas': b => { reglerDip(Math.max(1, Math.min(512, dip.adresse + +b.dataset.d))); dessiner(); },
  'dip-fiche': () => choisirProjecteur('Canaux d’un projecteur', id => {
    const f = fiche(id); if (!f.modes.length) return toast('Modes DMX inconnus sur cette fiche : saisis le nombre de canaux.');
    fermer(); dip.fid = id; dip.ch = f.modes.length === 1 ? f.modes[0].ch : null; sauverListes(); dessiner();
  }),
  csv: () => { const q = v => { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; }; telecharger('patch.csv', '\ufeff' + [['N°', 'Projecteur', 'Mode', 'Canaux', 'Univers', 'Adresse'], ...O.calculDmx().machines.map(m => [m.n, nomF(m.f), m.mode.nom, m.mode.ch, m.univers, m.adresse])].map(r => r.map(q).join(';')).join('\r\n'), 'text/csv'); },
  vue: b => { K.filtre.vue = b.dataset.k; S.ecrire('vue', b.dataset.k); dessiner(); },
  tri: b => { const f = K.filtre, k = b.dataset.k; f.tri === k ? f.sens > 0 ? f.sens = -1 : (f.tri = '', f.sens = 1) : (f.tri = k, f.sens = 1); majListe(); },
  'marque-sans': b => choisirMarques(K.filtre.marques.filter(m => m !== b.dataset.k)), 'marques-zero': () => choisirMarques([]),
  plus: () => { K.filtre.n += 60; majListe(); },
  'filtre-zero': () => { Object.assign(K.filtre, { q: '', type: '', marques: [], v: false, fav: false, n: 60 }); dessiner(); },
  'fiche-nouv': () => pourModifier(() => aller('#nouvelle')),
  'fiche-modif': b => pourModifier(() => aller('#modif/' + b.dataset.f)),
  photo: b => pourModifier(() => demanderPhoto(fiche(b.dataset.f))),
  'photo-suppr': b => pourModifier(async () => { const f = fiche(b.dataset.f); if (await confirmer('Retirer la photo ?', `La fiche ${e(nomF(f))} n’aura plus de photo, sur tous les appareils.`, 'Retirer')) try { enregistrerPhoto(f.id, null); } catch (x) { toast(x.message); } }),
  'fiche-suppr': async b => { const f = fiche(b.dataset.f); if (await confirmer('Supprimer cette fiche ?', `${e(nomF(f))} disparaîtra du catalogue sur tous les appareils.`, 'Supprimer')) { history.replaceState(null, '', '#catalogue'); pile[pile.length - 1] = page = '#catalogue'; try { S.enregistrer(f.id, null, S.photo(f) ? null : undefined); } catch (x) { toast(x.message); } dessiner(); } },
  sync: () => S.nbAttente() && !S.deverrouille() ? pourModifier(() => S.synchroniser()) : S.depot() ? S.synchroniser() : aller('#reglages'),
  connecter: demanderCle, ouvrir: demanderMdp, verrou: () => S.verrouiller(),
  continuer: () => { fermer(); const f = suite; suite = null; f?.(); },
  deconnecter: async () => { if (await confirmer('Oublier la clé ?', 'Cet appareil ne pourra plus modifier le catalogue tant que tu ne l’auras pas relié à nouveau.', 'Oublier')) { S.deconnecter(); dessiner(); } },
};
const majListe = () => { const l = $('#liste'); if (!l) return dessiner(); l.innerHTML = K.liste(l.dataset.m); };
const OK = {
  recherche: () => { Object.assign(K.filtre, { q: $('#h-q').value, type: '', marques: [], v: false, fav: false, n: 60 }); aller('#projecteurs'); },
  photo: async () => {
    const id = $('#b-fiche').value, credit = $('#b-credit').value.trim();
    try { enregistrerPhoto(id, await reduirePhoto($('#b-photo').files[0]), credit); } catch (x) { throw Object.assign(x, { status: 1 }); }
    fermer(); dessiner();
  },
  mdp: async () => { await S.deverrouiller($('#b-mdp').value); ACTIONS.continuer(); },
  cle: async () => { await S.connecter({ owner: $('#b-own').value.trim(), repo: $('#b-repo').value.trim() }, $('#b-cle').value.trim(), $('#b-mdp').value); toast('Appareil relié'); ACTIONS.continuer(); dessiner(); },
};
const adresseSaisie = t => /^\s*\d+\s*$/.test(t.value) && +t.value >= 1 && +t.value <= 512 ? +t.value : null;
const BORNES = { cos: [.3, 1], marge: [10, 100], calibre: [1, 400], univers: [1, 9999], depart: [1, 512], kgAccroche: [0, 100], kgPont: [0, 20000] };
const CHANGE = {
  coul: t => { L.coul[t.dataset.k] = t.value; },
  pont: t => { const k = t.dataset.k, n = lireNb(t.value), [a, b] = BORNES[k]; if (n == null || n < a || n > b) toast(`Entre ${nb(a, 1)} et ${nb(b)}`); else ici()[k] = k === 'univers' || k === 'depart' ? Math.round(n) : n; },
  q: t => { const n = lireNb(t.value); if (n != null) ici().lignes[t.dataset.i].q = Math.min(999, Math.round(n)); },
  dip: t => { if (!adresseSaisie(t)) toast('Entre une adresse de 1 à 512'); },
  'dip-option': t => { dip[t.dataset.k] = t.checked; },
  'dip-nombre': t => { const k = t.dataset.k, n = lireNb(t.value); if (n >= 1 && n <= 512) dip[k] = Math.round(n); else toast('Entre un nombre de 1 à 512'); },
  'dip-mode': t => { dip.ch = +t.value || null; },
  mode: t => { Object.assign(dmx.lignes[t.dataset.i], { mode: t.value, ch: null }); },
  ch: t => { const n = lireNb(t.value); if (n > 512) return toast('512 canaux au maximum'); dmx.lignes[t.dataset.i].ch = n ? Math.round(n) : null; },
};
// Garde l'ordre du catalogue, met à jour le menu sans le refermer.
function choisirMarques(l) {
  K.filtre.marques = l.sort((a, b) => a.localeCompare(b, 'fr')); K.filtre.n = 60; if (!$('#fm')) return dessiner();
  $('#fm-t').textContent = K.titreMarques(); for (const c of $('#fm').querySelectorAll('input')) c.checked = l.includes(c.value); majListe();
}
const FILTRE = { filtre: t => K.filtre[t.dataset.k] = t.value, 'filtre-v': t => K.filtre.v = t.checked, 'filtre-fav': t => K.filtre.fav = t.checked };
// Régler un critère l'active : sinon le geste n'aurait aucun effet visible.
function majCurseur(k) {
  const p = O.eq.plages[k], c = $('#d-' + k), [a, b] = c.children;
  a.value = p[0]; b.value = p[1]; c.style.cssText = O.styleDouble(p, +a.max);
  p.forEach((v, i) => { $(`#s-${k}-${i}`).value = nb(v, 1); });
  O.eq.actifs[k] = $('#q-' + k).checked = true; $('#eq-r').innerHTML = O.resultatsEq();
}
// Valeur tapée à la main : gardée telle quelle, et l'autre borne suit si on la dépasse.
function saisirBorne(t) {
  const k = t.dataset.k, p = O.eq.plages[k], i = +t.dataset.b, M = +$('#d-' + k).children[0].max, n = lireNb(t.value);
  if (n == null) { t.value = nb(p[i], 1); return toast('Écris un nombre, par exemple 12,5'); }
  if (n > M) toast(`Maximum du catalogue : ${nb(M)}`);
  p[i] = Math.min(n, M); if (p[0] > p[1]) p[1 - i] = p[i];
  majCurseur(k);
}
const DIRECT = {
  dip: t => { const a = adresseSaisie(t); if (!a) return; reglerDip(a); $('#dip-r').innerHTML = O.resultatDip(); $('#dip-s').innerHTML = O.suiteDip(); },
  cf: t => { L.coul[t.dataset.k] = t.value; $('#cf-l').innerHTML = L.listeFiltres(); },
  niveau: t => { L.coul.niveaux[t.dataset.k] = +t.value; $('#clo-' + t.dataset.k).textContent = t.value; $('#coul-r').innerHTML = L.resultatsCouleur(); },
  eq: t => { const k = t.dataset.k, p = O.eq.plages[k], i = +t.dataset.b, v = +t.value; p[i] = i ? Math.max(v, p[0]) : Math.min(v, p[1]); majCurseur(k); },
  'eq-actif': t => { O.eq.actifs[t.dataset.k] = t.checked; $('#eq-r').innerHTML = O.resultatsEq(); },
  'eq-fav': t => { O.eq.fav = t.checked; $('#eq-r').innerHTML = O.resultatsEq(); },
  'eq-type': t => { O.eq.type = t.checked; $('#eq-r').innerHTML = O.resultatsEq(); },
  beam: t => { const k = t.dataset.k; O.faisceau[k] = k === 'lm' ? lireNb(t.value) || null : +t.value; if (k !== 'lm') $('#bo-' + k).textContent = `${nb(+t.value, 1)} ${k === 'd' ? 'm' : '°'}`; $('#beam-r').innerHTML = O.resultatsBeam(); },
};

function enregistrerFiche(form) {
  const v = k => $('#e-' + k).value.trim(), err = t => { $('#e-err').textContent = t; }, id0 = form.dataset.f, o = {};
  for (const k of ['kg', 'w', 'zmin', 'zmax', 'lm', 'ct']) { o[k] = v(k) ? lireNb(v(k)) : null; if (v(k) && !o[k]) return err('Un nombre est mal écrit, ou égal à zéro. Laisse vide si tu ne connais pas la valeur.'); }
  if (o.zmin && o.zmax && o.zmin > o.zmax) return err('Le zoom mini est plus grand que le zoom maxi.');
  const modes = [];
  for (const l of v('modes').split('\n').filter(x => x.trim())) { const m = l.match(/^(.+?)\s*[=:]\s*(\d+)\s*(?:ch|canaux)?\s*$/i); if (!m || +m[2] < 1 || +m[2] > 512) return err(`Mode DMX illisible : « ${l.trim()} ». Écris par exemple : Standard = 34`); if (modes.some(x => x.nom === m[1])) return err(`Le mode « ${m[1]} » est en double.`); modes.push({ nom: m[1], ch: +m[2] }); }
  const ok = $('#e-ok').checked, id = id0 || slug(v('marque') + ' ' + v('modele'));
  if (!id) return err('Indique la marque et le modèle.');
  if (!id0 && S.etat.index.has(id)) return err('Cette fiche existe déjà. Ouvre-la depuis le catalogue pour la modifier.');
  if (ok && (o.kg == null || o.w == null)) return err('Une fiche vérifiée doit avoir au moins le poids et la puissance.');
  if (v('lien') && !/^https?:\/\//i.test(v('lien'))) return err('Le lien doit commencer par https://');
  const j = new Date(), maj = `${j.getFullYear()}-${String(j.getMonth() + 1).padStart(2, '0')}-${String(j.getDate()).padStart(2, '0')}`;
  try { S.enregistrer(id, { ...(fiche(id)?.photo && { photo: fiche(id).photo, credit: fiche(id).credit }), id, marque: v('marque'), modele: v('modele'), type: v('type'), ...o, ip: v('ip') || null, src: v('src'), dim: v('dim'), modes, notes: v('notes'), lien: v('lien'), statut: ok ? 'verifie' : 'a_verifier', maj }).then(() => toast(S.nbAttente() ? 'Enregistré ici, en attente d’envoi' : S.depot() ? 'Enregistré et synchronisé' : 'Enregistré')); } catch (x) { return err(x.message); }
  // Le formulaire quitte l'historique : « Retour » ne doit pas y ramener.
  if (id0 && pile.at(-2) === '#fiche/' + id) return history.back();
  pile.pop(); location.replace('#fiche/' + id);
}

// Photo introuvable sur le site : on essaie le dépôt une fois, puis on retire l'emplacement plutôt que d'afficher une image cassée.
document.addEventListener('error', ev => { const i = ev.target; if (i.tagName !== 'IMG' || !i.closest('.photo')) return; const p = i.getAttribute('src'), r = /^photos\//.test(p) && S.photoSecours(p); if (r) i.src = r; else i.closest('.photo').hidden = true; }, true);
document.addEventListener('click', ev => { const b = ev.target.closest('[data-a]'); if (b) ACTIONS[b.dataset.a]?.(b); });
const menu = o => { $('#nav').hidden = !o; $('#menu').setAttribute('aria-expanded', o); };
document.addEventListener('click', ev => menu(!!ev.target.closest('#menu') && $('#nav').hidden));
// Un clic ailleurs ou Échap ferme le choix des marques.
document.addEventListener('click', ev => { if ($('#fm')?.open && !ev.target.closest('#fm')) $('#fm').open = false; });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && $('#fm')?.open) { $('#fm').open = false; $('#fm summary').focus(); } });
document.addEventListener('keydown', ev => { if (ev.key === 'Escape' && !$('#nav').hidden) { menu(false); $('#menu').focus(); } });
$('header').addEventListener('focusout', ev => { if (ev.relatedTarget && !ev.relatedTarget.closest('#nav,#menu')) menu(false); });
// L'événement « toggle » ne remonte pas : on l'écoute à la descente.
document.addEventListener('toggle', ev => { if (ev.target.id === 'eq-reglages') O.eq.ouvert = ev.target.open; }, true);
document.addEventListener('change', ev => {
  const t = ev.target, c = t.dataset.c;
  if (t.id === 'cx-q') return; // déjà traité à la frappe : redessiner ici ferait perdre le clic en cours
  if (choixSaisi(t)) return;
  if (c === 'eq-val') return saisirBorne(t);
  if (c === 'filtre-m') return choisirMarques(t.checked ? [...K.filtre.marques, t.value] : K.filtre.marques.filter(m => m !== t.value));
  if (FILTRE[c]) { FILTRE[c](t); K.filtre.n = 60; majListe(); } else if (CHANGE[c]) { CHANGE[c](t); sauverListes(); redessiner(); }
});
document.addEventListener('input', ev => {
  const t = ev.target;
  if (t.id === 'fq') { K.filtre.q = t.value; K.filtre.n = 60; majListe(); } else if (t.id === 'cx-q') choixSaisi(t); else DIRECT[t.dataset.c]?.(t);
});
document.addEventListener('keydown', ev => { if (ev.key === 'Enter' && ev.target.dataset.c === 'eq-val') ev.target.blur(); });
document.addEventListener('focusin', ev => { if (ev.target.dataset.c === 'eq-val') ev.target.select(); });
document.addEventListener('submit', async ev => {
  ev.preventDefault(); const f = ev.target;
  if (f.id === 'form') return enregistrerFiche(f);
  if (f.dataset.ok === 'recherche') return OK.recherche();
  const b = f.querySelector('.pri'), err = f.querySelector('.erreur-txt'); b.disabled = true; err.textContent = '';
  try { await OK[f.dataset.ok](); } catch (x) { err.textContent = x.status || x.message === 'Mot de passe incorrect.' ? x.message : 'Connexion à GitHub impossible. Vérifie le réseau et réessaie.'; }
  b.disabled = false;
});
$('#boite').addEventListener('close', () => { if (!$('#boite').open) $('#boite').innerHTML = ''; }); // ne garde ni clé ni mot de passe dans la page
$('#boite').addEventListener('click', ev => { if (ev.target.id === 'boite') fermer(); });

// Au retour en arrière, on retrouve sa place dans la liste ; ailleurs, on repart du haut.
const places = new Map(); let page = location.hash;
// Pages vues dans l'appli, pour savoir si « Retour » a où revenir. Gardées si on recharge la page.
let pile = [page]; try { const p = JSON.parse(sessionStorage.getItem('al2.pile')); if (p?.at(-1) === page) pile = p; } catch { /* stockage refusé */ }
function empiler(h) { if (pile.at(-2) === h) pile.pop(); else if (pile.at(-1) !== h) pile.push(h); pile = pile.slice(-50); try { sessionStorage.setItem('al2.pile', JSON.stringify(pile)); } catch { /* idem */ } }
const parent = () => { const [v, id] = route(), r = RUBRIQUE[v]; return v === 'fiche' && fiche(id) ? '#marque/' + encodeURIComponent(fiche(id).marque) : r && r !== v ? '#' + r : '#accueil'; };
history.scrollRestoration = 'manual';
addEventListener('scroll', () => places.set(page, scrollY), { passive: true });
document.addEventListener('click', ev => { if (ev.target.closest('a,button')) places.set('clic', Date.now()); }, true);
addEventListener('hashchange', () => { const direct = Date.now() - (places.get('clic') || 0) < 400, y = direct ? 0 : places.get(location.hash) || 0; page = location.hash; empiler(page); if (/^#(marque|projecteurs)/.test(page) && direct) K.filtre.n = 60; fermer(); dessiner(); scrollTo(0, y); });

S.demarrer().catch(x => { $('#vue').innerHTML = `<h1>Catalogue indisponible</h1><p class="vide">${e(x.message)}</p>`; });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
