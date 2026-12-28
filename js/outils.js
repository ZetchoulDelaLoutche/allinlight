// Les outils. Chacun part d'une fiche du catalogue et y ramène.
import * as S from './sync.js';
import * as C from './calculs.js';
import { e, nb, s, nomF, val, statut, fiche, estFavori, pont, dmx, dip, ICONES, LABS, coeur } from './commun.js';

const entete = (nom, texte) => `<p class="fil"><a href="#tools">Tools</a> / ${nom}</p><h1>${nom}</h1><p class="doux">${texte}</p>`;
const lien = f => `<a href="#fiche/${e(f.id)}">${e(nomF(f))}</a>`;

export const vTools = () => `<h1>Tools</h1><p class="doux">Chaque outil part d’un projecteur du catalogue. Tu peux aussi les ouvrir directement depuis une fiche.</p>
  <div class="grille portes">${LABS.map(([k, n, t]) => `<a class="carte" href="#${k}">${ICONES[k]}<h2>${n}</h2><span class="doux petit">${t}</span></a>`).join('')}</div>
  <h2 style="margin-top:32px">Prévus ensuite</h2><p class="doux">Import MVR et ColorLab (correspondance des filtres couleur avec les valeurs RGB d’un projecteur).</p>`;

// Emplacement d'un projecteur dans un outil : vide, ou rempli et remplaçable.
const place = (f, a, titre) => f ? `<div class="carte place"><div class="tete"><span class="marque">${e(f.marque)}</span>${coeur(f)}</div><h2><a href="#fiche/${e(f.id)}">${e(f.modele)}</a></h2><p class="petit doux">${e(f.type)} ${statut(f)}</p><button data-a="${a}">Changer</button></div>`
  : `<button class="place libre" data-a="${a}">${titre}</button>`;

// Le projecteur de départ d'un outil, sur une seule ligne.
const reference = (f, a) => `<section class="carte ref"><div><span class="marque">${e(f.marque)}</span> <h2><a href="#fiche/${e(f.id)}">${e(f.modele)}</a></h2><br><span class="petit doux">${val.lm(f)} · ${val.kg(f)} · ${val.w(f)} · ${val.zoom(f)}</span></div>${coeur(f)}<button data-a="${a}">Changer</button></section>`;

// ---------- CompareLab ----------
const LONGS = { 'P Max': 'Puissance maximale', 'Temp Couleur': 'Température de couleur' };
export function vCompare(a, b) {
  const A = fiche(a), B = fiche(b);
  // Une valeur n'est mise en avant que si « mieux » a un sens et que les deux sont connues.
  const L = [['Type', f => e(f.type)], ['P Max', val.w], ['Poids', val.kg, 'kg', -1], ['Zoom mini', f => f.zmin == null ? '?' : nb(f.zmin, 1) + '°', 'zmin', -1], ['Zoom maxi', f => f.zmax == null ? '?' : nb(f.zmax, 1) + '°', 'zmax', 1], ['Flux', val.lm, 'lm', 1],
    ['Flux par watt', f => f.lm && f.w ? nb(f.lm / f.w, 1) + ' lm/W' : '?'], ['Source', f => e(f.src || '?')], ['Temp Couleur', f => f.ct ? nb(f.ct) + ' K' : '?'], ['Indice IP', f => e(f.ip || '?')], ['Dimensions', f => e(f.dim || '?')], ['Modes DMX', val.modes]];
  const mieux = (k, sens, x, y) => k && x[k] != null && y[k] != null && sens * (x[k] - y[k]) > 0 ? ' class="mieux"' : '';
  return `${entete('CompareLab', 'Deux projecteurs côte à côte.')}<div class="places duel">${place(A, 'cmp-a', 'Choisir le premier projecteur')}${place(B, 'cmp-b', 'Choisir le second projecteur')}</div>
  ${A && B ? `<div class="actions"><button data-a="cmp-inverse">Inverser</button>${[[A, B], [B, A]].map(([f, autre], i) => `<a class="btn" href="#equalab/${e(f.id)}/${i + 1}/${e(autre.id)}" aria-label="Équivalents de ${e(f.modele)}">Équivalents</a>`).join('')}</div><div class="def"><table class="cmp"><thead><tr><th></th><th><span class="cache">${e(A.modele)}</span></th><th><span class="cache">${e(B.modele)}</span></th></tr></thead><tbody>${L.map(([t, v, k, o]) => `<tr><th scope="row"${LONGS[t] ? ` title="${LONGS[t]}"` : ''}>${t}</th><td${mieux(k, o, A, B)}>${v(A)}</td><td${mieux(k, o, B, A)}>${v(B)}</td></tr>`).join('')}</tbody></table></div>` : ''}`;
}

// ---------- EquaLab ----------
const NOMS = { lm: ['Flux', 'lm', 100], kg: ['Poids', 'kg', .5], w: ['Puissance', 'W', 10], zoom: ['Zoom', '°', .5] };
export const eq = { id: null, plages: {}, actifs: {}, type: true, fav: false, pour: null, n: 20, ouvert: matchMedia('(min-width:800px)').matches };
const arrondi = (v, pas) => Math.round(v / pas) * pas;
export function preparerEq(f) {
  if (eq.id === f.id) return;
  eq.id = f.id; eq.n = 20; eq.plages = {}; eq.actifs = {};
  for (const k of C.REGLAGES) { const p = k === 'zoom' ? C.plageZoom(f) : C.plage(f[k]); if (!p) continue; const [a, b] = p, pas = NOMS[k][2]; eq.plages[k] = [arrondi(a, pas), arrondi(b, pas)]; eq.actifs[k] = k !== 'w' && k !== 'kg' || f.lm == null; }
}
export function resultatsEq() {
  const f = fiche(eq.id), p = Object.fromEntries(C.REGLAGES.filter(k => eq.actifs[k]).map(k => [k, eq.plages[k]])), r = C.equivalents(f, eq.fav ? S.etat.fiches.filter(x => estFavori(x.id)) : S.etat.fiches, p, eq.type);
  if (!Object.keys(p).length) return '<p class="vide">Active au moins un critère.</p>';
  // 100 % est réservé à des valeurs identiques : on arrondit vers le bas.
  const pct = x => `<span class="pct">${Math.floor(x.score * 100 + 1e-9)} %${x.compares < x.sur ? `<small>sur ${x.compares} critère${s(x.compares)}</small>` : ''}</span>`;
  // Venu de CompareLab, on choisit un remplaçant : il prend la place du projecteur de départ, face au même autre projecteur.
  const action = x => !eq.pour ? `<a href="#comparelab/${e(f.id)}/${e(x.id)}">Comparer</a>` : x.id === eq.pour.autre.id ? '<span class="petit doux">Déjà comparé</span>' : `<a class="btn choisir" href="${lienDuel(x.id)}" aria-label="Choisir ${e(x.modele)}">Choisir</a>`;
  const rang = x => `<tr><td>${coeur(x.f)}</td><td>${pct(x)}</td><td><span class="marque">${e(x.f.marque)}</span><br><a href="#fiche/${e(x.f.id)}"><strong>${e(x.f.modele)}</strong></a>${x.f.statut === 'verifie' ? ' <span class="v" aria-label="Fiche vérifiée">✓</span>' : ''}</td><td class="num">${val.lm(x.f)}</td><td class="num p-kg">${val.kg(x.f)}</td><td class="num p-w">${val.w(x.f)}</td><td class="num c-zmin">${val.zoom(x.f)}</td><td>${action(x.f)}</td></tr>`;
  const table = l => `<div class="def"><table class="tab"><thead><tr><th><span class="cache">Favori</span></th><th><span class="cache">Correspondance</span>%</th><th>Projecteur</th><th class="num">Flux</th><th class="num p-kg">Poids</th><th class="num p-w">Puissance</th><th class="num c-zmin">Zoom</th><th></th></tr></thead><tbody>${l.map(rang).join('')}</tbody></table></div>`;
  return `<h2>${r.oui.length} équivalent${s(r.oui.length)}</h2>${r.oui.length ? table(r.oui.slice(0, eq.n)) : `<p class="doux">${eq.fav ? 'Aucun de tes favoris ne correspond. Élargis un curseur, ou décoche « Favoris ».' : 'Rien dans ces plages. Élargis un curseur, ou désactive un critère.'}</p>`}${r.oui.length > eq.n ? '<div class="barre"><button data-a="eq-plus">Afficher la suite</button></div>' : ''}
  ${r.incompletes.length ? `<details><summary>${r.incompletes.length} autre${s(r.incompletes.length)} possible${s(r.incompletes.length)}, fiche incomplète</summary><p class="petit doux">Il leur manque au moins un des critères actifs : impossible de trancher.</p>${table(r.incompletes.slice(0, 30))}</details>` : ''}`;
}
const lienDuel = id => '#comparelab/' + (eq.pour.cote === 1 ? [id, eq.pour.autre.id] : [eq.pour.autre.id, id]).map(encodeURIComponent).join('/');
export function vEqua(id, cote, idAutre) {
  const autre = fiche(idAutre); eq.pour = autre && (cote === '1' || cote === '2') ? { cote: +cote, autre } : null;
  const f = fiche(id); if (f) preparerEq(f);
  const max = k => Math.ceil(Math.max(...S.etat.fiches.map(x => x[k === 'zoom' ? 'zmax' : k] || 0)));
  const curseur = k => { const [n, , pas] = NOMS[k], p = eq.plages[k]; if (!p) return `<p class="petit doux">${n} : inconnu sur cette fiche.</p>`; const M = max(k); return `<fieldset class="critere"><legend class="case"><label class="case"><input type="checkbox" data-c="eq-actif" id="q-${k}" data-k="${k}" ${eq.actifs[k] ? 'checked' : ''}>${n}</label></legend><div class="double" id="d-${k}" style="${styleDouble(p, M)}"><input type="range" data-c="eq" data-k="${k}" data-b="0" min="0" max="${M}" step="${pas}" value="${p[0]}" aria-label="${n} minimum"><input type="range" data-c="eq" data-k="${k}" data-b="1" min="0" max="${M}" step="${pas}" value="${p[1]}" aria-label="${n} maximum"></div><div class="bornes">${saisies(k)}</div></fieldset>`; };
  if (!f) return `${entete('EquaLab', 'Par quoi remplacer un projecteur ?')}<div class="places">${place(f, 'eq-ref', 'Choisir le projecteur de référence')}</div>`;
  return `${entete('EquaLab', 'Par quoi remplacer ce projecteur ? 100 % : mêmes caractéristiques que la référence.')}
  ${eq.pour ? `<div class="carte remplace"><p>Choisis le projecteur qui remplacera <strong>${e(f.modele)}</strong> dans ta comparaison avec <strong>${e(autre.modele)}</strong>.</p><a class="btn" href="${lienDuel(f.id)}">Annuler</a></div>` : ''}
  ${reference(f, 'eq-ref')}
  <details class="carte reglage" id="eq-reglages" ${eq.ouvert ? 'open' : ''}><summary>Ajuster les paramètres</summary><div class="criteres">${C.REGLAGES.map(curseur).join('')}<div class="cases"><label class="case"><input type="checkbox" id="q-type" data-c="eq-type" ${eq.type ? 'checked' : ''}>Même type (${e(f.type)})</label><label class="case"><input type="checkbox" id="q-fav" data-c="eq-fav" ${eq.fav ? 'checked' : ''}>Favoris</label></div></div></details><div id="eq-r">${resultatsEq()}</div>`;
}
export const styleDouble = (p, M) => `--a:${p[0] / M};--b:${p[1] / M}`;
// Les deux bornes se lisent et se saisissent au même endroit.
const saisies = k => eq.plages[k].map((v, i) => `<label><input id="s-${k}-${i}" data-c="eq-val" data-k="${k}" data-b="${i}" inputmode="decimal" autocomplete="off" value="${nb(v, 1)}" aria-label="${NOMS[k][0]} ${i ? 'maximum' : 'minimum'}, valeur exacte">${NOMS[k][1]}</label>`).join('');

// ---------- BeamLab ----------
export const faisceau = { id: null, d: 10, a: 20, lm: null };
export function bornesZoom(f) { return f && (f.zmin != null || f.zmax != null) ? [f.zmin ?? f.zmax, f.zmax ?? f.zmin] : [1, 90]; }
const REPERES = [[1, 'Clair de lune'], [20, 'Ambiance tamisée'], [150, 'Scène de club, théâtre intimiste'], [500, 'Salle de spectacle, bureau bien éclairé'], [2000, 'Concert, captation vidéo'], [20000, 'Très fort : effet, plein jour couvert'], [Infinity, 'Plein soleil']];
export function resultatsBeam() {
  const { d, a, lm } = faisceau, D = C.diametre(d, a), lx = lm ? C.luxMoyen(lm, d, a) : null;
  const H = 170, x0 = 46, x1 = 520, ech = (x1 - x0) / Math.max(d, D * 2.4), xF = x0 + d * ech, r = D / 2 * ech, cy = H / 2;
  const rv = Math.min(r, cy - 14);
  return `<svg class="beam" viewBox="0 0 640 ${H}" role="img" aria-label="Faisceau de ${nb(D, 2)} mètres de diamètre à ${nb(d, 1)} mètres"><defs><linearGradient id="g"><stop offset="0" stop-color="#00e5ff" stop-opacity=".55"/><stop offset="1" stop-color="#00e5ff" stop-opacity=".08"/></linearGradient></defs><path d="M${x0} ${cy - 3}L${xF} ${cy - rv}V${cy + rv}L${x0} ${cy + 3}z" fill="url(#g)"/><rect x="${x0 - 26}" y="${cy - 11}" width="26" height="22" rx="4" fill="#2a2a3b" stroke="#a3a3b8"/><path d="M${xF} ${cy - rv}V${cy + rv}" stroke="#00e5ff" stroke-width="3"/><text x="${xF + 12}" y="${cy + 5}">Ø ${nb(D, D < 10 ? 2 : 1)} m</text><text x="${(x0 + xF) / 2}" y="${H - 6}" text-anchor="middle">${nb(d, 1)} m</text></svg>
  <div class="chiffres"><div><strong>${nb(D, 2)} m</strong><span>Diamètre</span></div><div><strong>${lx ? nb(lx) + ' lx' : '?'}</strong><span>Éclairement moyen</span></div><div><strong>${lx ? nb(C.candelaMoyen(lm, a) / 1000) + ' kcd' : '?'}</strong><span>Intensité moyenne</span></div><div><strong>${nb(Math.PI * D * D / 4, 1)} m²</strong><span>Surface éclairée</span></div></div>
  ${lx ? `<p>Repère : <strong>${REPERES.find(r => lx <= r[0])[1].toLowerCase()}</strong>.</p><table><tr><th>Distance</th><th class="num">Diamètre</th><th class="num">Éclairement</th></tr>${[5, 10, 15, 20].map(m => `<tr><td>${m} m</td><td class="num">${nb(C.diametre(m, a), 1)} m</td><td class="num">${nb(C.luxMoyen(lm, m, a))} lx</td></tr>`).join('')}</table>` : '<p class="doux">Le flux de ce projecteur est inconnu. Saisis-le pour estimer l’éclairement.</p>'}`;
}
export function vBeam(id) {
  const f = fiche(id), [m, M] = bornesZoom(f);
  if (faisceau.id !== (f?.id || '')) { faisceau.id = f?.id || ''; faisceau.lm = f?.lm ?? null; }
  faisceau.a = Math.min(M, Math.max(m, faisceau.a));
  const g = (k, l, a, b, u) => `<label><span>${l}</span><span class="regle"><input type="range" id="b-${k}" data-c="beam" data-k="${k}" min="${a}" max="${b}" step="0.5" value="${faisceau[k]}"><output id="bo-${k}">${nb(faisceau[k], 1)} ${u}</output></span></label>`;
  return `${entete('BeamLab', 'La taille et la force d’un faisceau à une distance donnée.')}<div class="banc"><div>${f ? reference(f, 'beam-ref') : place(f, 'beam-ref', 'Choisir un projecteur')}<section class="carte reglages">
  ${g('d', 'Distance', 1, 60, 'm')}${m === M ? `<p>Angle fixe : ${nb(m, 1)}°</p>` : g('a', f && f.zmin != null ? 'Zoom' : 'Angle', m, M, '°')}${f && f.zmin == null && f.zmax == null ? '<p class="petit doux">Zoom inconnu sur cette fiche : règle l’angle à la main.</p>' : ''}<label><span>Flux (lm)</span><input id="b-lm" data-c="beam" data-k="lm" inputmode="numeric" value="${e(faisceau.lm)}" placeholder="Inconnu"></label></section></div><section id="beam-r">${resultatsBeam()}</section></div><details class="petit doux"><summary>Comment lire ces valeurs</summary><p>Ordre de grandeur : le calcul étale tout le flux dans le disque. En vrai, le centre est plus fort et le flux baisse souvent aux zooms serrés. Pour un chiffre exact, prends le rapport photométrique du constructeur.</p></details>`;
}

// ---------- HangLab et DMX Count : deux outils, deux listes ----------
const trouvees = l => l.lignes.filter(x => fiche(x.fid));
export function calculPont() {
  const lignes = trouvees(pont), index = new Map(lignes.map(l => [l.fid, fiche(l.fid)]));
  const show = { ...pont, positions: [{ id: 'pont', nom: 'Pont', kgPont: pont.kgPont, lignes }] };
  return { L: C.levage(show, index), E: C.electricite(show, index) };
}
export function calculDmx() {
  const index = new Map(trouvees(dmx).map(l => { const f = fiche(l.fid); return [l.fid, l.ch ? { ...f, modes: [...f.modes, { nom: 'Manuel', ch: l.ch }] } : f]; }));
  const lignes = trouvees(dmx).map(l => ({ ...l, mode: l.ch ? 'Manuel' : l.mode }));
  return C.patch({ ...dmx, positions: [{ id: 'dmx', lignes }], universParPosition: false }, index);
}
const qte = (l, i) => `<div class="qte"><button data-a="q" data-i="${i}" data-d="-1" aria-label="En enlever un"${l.q ? '' : ' disabled'}>−</button><input id="q-${i}" data-c="q" data-i="${i}" value="${l.q}" inputmode="numeric" aria-label="Quantité"><button data-a="q" data-i="${i}" data-d="1" aria-label="En ajouter un">+</button></div>`;
const champ = (o, k, l, mode = 'decimal') => `<label>${l}<input id="p-${k}" data-c="pont" data-k="${k}" inputmode="${mode}" value="${e(String(o[k]).replace('.', ','))}"></label>`;
const composition = (liste, titre, extra) => `<section class="carte"><h2>${titre}</h2>${liste.lignes.map((l, i) => { const f = fiche(l.fid); return f ? `<div class="ligne${l.q ? '' : ' zero'}"><div>${lien(f)}<br><span class="petit doux">${val.kg(f)} · ${val.w(f)}</span></div>${extra(f, l, i)}${qte(l, i)}<button class="suppr nu" data-a="ligne-suppr" data-i="${i}" title="Supprimer la ligne" aria-label="Supprimer la ligne : ${e(nomF(f))}">${ICONES.corbeille}</button></div>` : ''; }).join('') || '<p class="doux" style="margin-top:10px">Aucun projecteur pour l’instant.</p>'}<div class="barre fin"><button class="pri" data-a="ajout">Ajouter un projecteur</button>${liste.lignes.length ? '<button class="dang nu" data-a="vider">Vider la liste</button>' : ''}</div></section>`;
const reserve = (n, t) => n ? `<div class="alerte"><p><strong>${n} projecteur${s(n)} sans ${t}</strong> : le total est incomplet.</p></div>` : '';

export function vHang() {
  const { L, E } = calculPont(), p = L.positions[0];
  return `${entete('HangLab', 'Compose un pont : poids, puissance et circuits se calculent tout seuls.')}${composition(pont, 'Projecteurs du pont', () => '')}
  ${pont.lignes.length ? `<div class="chiffres"><div><strong>${L.machines}</strong><span>Projecteurs</span></div><div><strong>${L.inconnues ? '≥ ' : ''}${nb(L.total, 1)} kg</strong><span>Poids total</span></div><div><strong>${E.inconnues ? '≥ ' : ''}${nb(E.watts / 1000, 2)} kW</strong><span>Puissance</span></div><div><strong>${E.inconnues ? '≥ ' : ''}${E.circuits.length}</strong><span>Circuits de ${nb(pont.calibre)} A</span></div></div>
  ${reserve(L.inconnues, 'poids')}${reserve(E.inconnues, 'puissance')}${L.aVerifier ? `<div class="alerte"><p>${L.aVerifier} projecteur${s(L.aVerifier)} dont la fiche n’est pas vérifiée : contrôle avant de t’y fier.</p></div>` : ''}
  ${E.horsGabarit.length ? `<div class="alerte"><p>${E.horsGabarit.map(h => `<strong>${h.q} × ${e(nomF(h.f))}</strong> : ${nb(h.a, 1)} A chacun, au-dessus de la limite réglée. Prévois une ligne dédiée.`).join('<br>')}</p></div>` : ''}
  <div class="grille deux"><section class="carte"><h2>Poids</h2><table><tr><th scope="row">Projecteurs</th><td class="num">${nb(p.kgMachines, 1)} kg</td></tr><tr><th scope="row">Accroches</th><td class="num">${nb(p.kgAccroche, 1)} kg</td></tr><tr><th scope="row">Pont et câbles</th><td class="num">${nb(p.kgPont, 1)} kg</td></tr></table><div class="champs">${champ(pont, 'kgAccroche', 'Accroche par machine (kg)')}${champ(pont, 'kgPont', 'Pont et câbles (kg)')}</div></section>
  <section class="carte"><h2>Électricité</h2><table>${E.phases.map((a, i) => `<tr><th scope="row">Phase ${i + 1}</th><td class="num">${nb(a, 1)} A</td></tr>`).join('')}</table><div class="champs">${champ(pont, 'calibre', 'Circuit (A)')}${champ(pont, 'marge', 'Charge max. (%)')}${champ(pont, 'cos', 'Cos φ')}</div></section></div>
  ${E.circuits.length ? `<details><summary>Répartition par circuit</summary><table><tr><th>N°</th><th>Machines</th><th>Phase</th><th class="num">Courant</th></tr>${E.circuits.map(c => `<tr><td>${c.n}</td><td>${[...c.contenu].map(([f, q]) => `${q} × ${e(nomF(f))}`).join(', ')}</td><td>${c.phase}</td><td class="num">${nb(c.a, 1)} A</td></tr>`).join('')}</table></details>` : ''}
  <p class="petit doux">Une aide à la préparation : la charge par point et la distribution électrique restent à valider par le rigger et l’électricien.</p>` : ''}`;
}
export function vDmx() {
  const D = calculDmx();
  const mode = (f, l, i) => `<div class="mode">${f.modes.length ? `<select id="m-${i}" data-c="mode" data-i="${i}" aria-label="Mode DMX"><option value="">Mode à choisir</option>${f.modes.map(m => `<option value="${e(m.nom)}" ${m.nom === l.mode ? 'selected' : ''}>${e(m.nom)} (${m.ch})</option>`).join('')}</select>` : `<input id="c-${i}" data-c="ch" data-i="${i}" inputmode="numeric" value="${e(l.ch)}" placeholder="Nombre de canaux" aria-label="Nombre de canaux, mode inconnu">`}</div>`;
  return `${entete('DMX Count', 'Compte les canaux d’une liste de projecteurs et propose leurs adresses.')}${composition(dmx, 'Projecteurs à patcher', mode)}
  ${dmx.lignes.length ? `${D.sansMode.length ? `<div class="alerte"><p>Sans mode, donc non comptés : ${D.sansMode.map(m => `${m.l.q} × ${e(nomF(m.f))}`).join(', ')}.</p></div>` : ''}<div class="champs">${champ(dmx, 'univers', 'Premier univers', 'numeric')}${champ(dmx, 'depart', 'Première adresse', 'numeric')}</div>
  <div class="chiffres trois"><div><strong>${nb(D.canaux)}</strong><span>Canaux</span></div><div><strong>${D.univers}</strong><span>Univers</span></div><div><strong>${D.machines.length}</strong><span>Projecteurs patchés</span></div></div>
  ${D.machines.length ? `<div class="barre"><button data-a="csv">Télécharger le patch (CSV)</button></div><div class="def"><table><tr><th>N°</th><th>Projecteur</th><th>Mode</th><th class="num">Univers.Adresse</th></tr>${D.machines.map(m => `<tr><td>${m.n}</td><td>${e(nomF(m.f))}</td><td>${e(m.mode.nom)} (${m.mode.ch})</td><td class="num"><a href="#dipswitch/${m.adresse}" title="Voir les interrupteurs DIP"><strong>${m.univers}.${String(m.adresse).padStart(3, '0')}</strong></a></td></tr>`).join('')}</table></div>` : ''}` : ''}`;
}

// ---------- DipSwitch ----------
const allumes = d => d.flatMap((on, i) => on ? i + 1 : []);
const miniDip = d => `<span class="mini-dip${dip.bas ? ' bas' : ''}" aria-hidden="true">${d.map(on => `<i${on ? ' class="on"' : ''}></i>`).join('')}</span>`;
export function resultatDip() {
  const d = C.dipDepuisAdresse(dip.adresse, dip.decale), on = d && allumes(d);
  const sens = ['ON', 'OFF'], [haut, bas] = dip.bas ? sens.reverse() : sens;
  return `<div class="dip${dip.bas ? ' bas' : ''}" role="group" aria-label="Interrupteurs DIP"><div class="sens" aria-hidden="true"><span>${haut}</span><span>${bas}</span></div>
  ${C.DIP.map((p, i) => `<button id="dip-${i}" data-a="dip-b" data-i="${i}" role="switch" aria-checked="${!!d?.[i]}" aria-label="Interrupteur ${i + 1}, valeur ${p}"><b>${i + 1}</b><i></i><small>${p}</small></button>`).join('')}<div class="dix"><b>10</b><i></i><small>–</small></div></div>
  <p class="dip-texte" role="status">${!d ? 'L’adresse 512 ne peut pas s’écrire avec 9 interrupteurs : le maximum est 511.' : !dip.adresse ? 'Tout est à OFF : ce n’est pas une adresse DMX. La première est 1.' : on.length ? `Sur ON : <strong>${on.join(', ')}</strong>${on.length < 9 ? '. Les autres sur OFF.' : '.'}` : 'Tous les interrupteurs sur <strong>OFF</strong>.'}</p>`;
}
export function suiteDip() {
  if (dip.n < 2) return '';
  if (!dip.ch) return '<p class="doux">Indique le nombre de canaux par appareil.</p>';
  if (!dip.adresse) return '<p class="doux">Choisis d’abord l’adresse du premier appareil.</p>';
  const { adresses, reste } = C.suiteAdresses(dip.adresse, dip.n, dip.ch);
  return `${reste ? `<div class="alerte"><p><strong>${reste} appareil${s(reste)}</strong> ne tien${reste > 1 ? 'nent' : 't'} plus dans cet univers : continue sur le suivant, à partir de l’adresse 1.</p></div>` : ''}${adresses.length ? `<div class="def"><table><thead><tr><th>N°</th><th>Adresse</th><th>DIP 1 à 9</th><th>Sur ON</th></tr></thead><tbody>${adresses.map((a, i) => { const d = C.dipDepuisAdresse(a, dip.decale); return `<tr><td>${i + 1}</td><td><strong>${a}</strong></td><td>${d ? miniDip(d) : '–'}</td><td>${d ? allumes(d).join(', ') || 'aucun' : 'impossible'}</td></tr>`; }).join('')}</tbody></table></div>` : ''}`;
}
export function vDip(adresse) {
  if (/^\d+$/.test(adresse) && +adresse >= 1 && +adresse <= 512) dip.adresse = +adresse;
  const f = fiche(dip.fid), coche = (k, t) => `<label class="case"><input type="checkbox" id="dip-${k}" data-c="dip-option" data-k="${k}" ${dip[k] ? 'checked' : ''}>${t}</label>`;
  const nombre = (k, l) => `<label>${l}<input id="dip-${k}" data-c="dip-nombre" data-k="${k}" inputmode="numeric" autocomplete="off" value="${e(dip[k])}"></label>`;
  return `${entete('DipSwitch', 'Tape l’adresse pour voir les interrupteurs, ou touche les interrupteurs pour lire l’adresse.')}
  <section class="carte dip-carte"><div class="dip-adresse"><label for="dip-a">Adresse DMX</label><div class="qte"><button data-a="dip-pas" data-d="-1" id="dip-moins" aria-label="Adresse précédente">−</button><input id="dip-a" data-c="dip" inputmode="numeric" autocomplete="off" value="${dip.adresse}"><button data-a="dip-pas" data-d="1" id="dip-plus" aria-label="Adresse suivante">+</button></div></div>
  <div id="dip-r">${resultatDip()}</div>
  <div class="cases">${coche('bas', 'ON est en bas sur mon appareil')}${coche('decale', 'Adresse 1 = tout à OFF')}</div></section>
  <section class="carte"><h2>Plusieurs appareils à la suite</h2><div class="champs">${nombre('n', 'Nombre d’appareils')}${nombre('ch', 'Canaux par appareil')}${f ? `<label>Mode DMX : ${e(nomF(f))}<select id="dip-mode" data-c="dip-mode"><option value="">Mode à choisir</option>${f.modes.map(m => `<option value="${m.ch}" ${m.ch === dip.ch ? 'selected' : ''}>${e(m.nom)} (${m.ch})</option>`).join('')}</select></label>` : ''}</div>
  <div class="barre"><button data-a="dip-fiche">${f ? 'Changer de projecteur' : 'Prendre les canaux d’un projecteur'}</button></div><div id="dip-s">${suiteDip()}</div></section>
  <details class="petit doux"><summary>À vérifier sur l’appareil</summary><p>Chaque interrupteur sur ON ajoute sa valeur : 1, 2, 4, 8, 16, 32, 64, 128, 256. Le 10 ne compte pas dans l’adresse. Selon l’appareil, il choisit le mode DMX ou une autre fonction : regarde sa notice.</p><p>Quelques appareils comptent à partir de zéro. Si le tien répond avec un canal de décalage, coche « Adresse 1 = tout à OFF ».</p></details>`;
}
