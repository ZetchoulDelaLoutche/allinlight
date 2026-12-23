import * as C from './calculs.js';
import * as S from './sync.js';

const $ = s => document.querySelector(s);
const e = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const nb = (v, d = 0) => v == null ? '?' : Number(v).toLocaleString('fr-FR', { maximumFractionDigits: d });
const lireNb = v => { const n = parseFloat(String(v).replace(/\s/g, '').replace(',', '.')); return Number.isFinite(n) && n >= 0 ? n : null; };
const uid = () => Math.random().toString(36).slice(2, 10);
const s = n => n > 1 ? 's' : '';
const slug = t => t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const chercher = (f, q) => { const t = slug(`${f.marque} ${f.modele} ${f.type}`), c = t.replace(/-/g, ''); return q.trim().split(/\s+/).map(slug).filter(Boolean).every(m => t.includes(m) || c.includes(m.replace(/-/g, ''))); };

const TYPES = ['Spot', 'Wash', 'Beam', 'Hybride', 'Découpe', 'PC / Fresnel', 'PAR', 'Barre / tube', 'Panneau', 'Strobe / blinder', 'Poursuite', 'Effet / déco', 'Machine à fumée', 'Autre'];
const VUES = { resume: 'Résumé', kit: 'Kit', levage: 'Poids', elec: 'Électricité', dmx: 'DMX', materiel: 'Matériel' };
// Un métier ne cache rien : il choisit l'ordre des onglets et le niveau d'explication.
const METIERS = {
  ld: ['Light designer', 'kit resume dmx levage elec materiel', 0],
  pupitre: ['Pupitreur', 'dmx kit elec levage materiel resume', 0],
  commercial: ['Commercial', 'resume kit materiel levage elec dmx', 1],
  logistique: ['Logisticien de parc', 'materiel kit resume levage elec dmx', 0],
  projet: ['Chargé de projet', 'resume levage elec materiel kit dmx', 0],
  tech: ['Technicien', 'kit elec dmx levage materiel resume', 1],
  chantier: ['Chef de chantier', 'levage elec materiel resume kit dmx', 0],
  curieux: ['Roadie ou curieux', 'resume kit levage elec dmx materiel', 1],
};
const AIDE = {
  resume: 'La fiche d’identité du show : ce qu’on emmène, ce que ça pèse et ce que ça consomme. Elle se copie dans un mail ou s’imprime.',
  kit: 'Une position, c’est un endroit où l’on accroche ou pose des projecteurs : pont de face, contre, sol… Ajoute les positions, puis les machines dans chacune.',
  levage: 'Le poids de chaque pont, avec ses crochets et sa structure. C’est la base de travail du rigger, qui calcule ensuite la charge de chaque point.',
  elec: 'Un circuit 16 A ne peut alimenter qu’un certain nombre de machines. L’appli les répartit, garde une marge, puis équilibre les trois phases de l’alimentation.',
  dmx: 'Le DMX pilote les machines par canaux. Un univers en contient 512, et chaque machine a une adresse de départ. L’appli les attribue sans couper une machine entre deux univers.',
  materiel: 'Tout ce qui doit sortir du dépôt, spare compris. Indique ton stock pour voir ce qu’il faut louer.',
};
const GLOSSAIRE = [
  ['Adresse DMX', 'Numéro du premier canal qu’écoute une machine, de 1 à 512.'], ['Beam', 'Projecteur au faisceau très serré, visible dans la fumée.'],
  ['Blinder', 'Projecteur tourné vers le public pour l’éblouir un instant.'], ['Candela (cd)', 'Intensité dans une direction. C’est la valeur qui permet de calculer un éclairement à distance.'],
  ['Contre', 'Lumière placée derrière l’artiste, qui le détache du fond.'], ['Cos φ', 'Rapport entre la puissance utile (W) et la puissance appelée (VA). Proche de 1 sur les machines récentes.'],
  ['Découpe', 'Projecteur dont on taille les bords avec des couteaux.'], ['Élingue de sécurité', 'Câble qui retient la machine si le crochet lâche. Obligatoire sur tout ce qui est accroché.'],
  ['Face', 'Lumière venant du côté public, qui éclaire les visages.'], ['Gobo', 'Disque percé ou gravé qui projette un motif.'], ['GDTF', 'Format ouvert décrivant une machine pour les consoles et les logiciels 3D.'],
  ['IP65', 'Protégé contre la poussière et les jets d’eau : utilisable sous la pluie. IP20 : intérieur seulement.'], ['Lumen (lm)', 'Quantité totale de lumière sortie de la machine.'], ['Lux (lx)', 'Lumière reçue par une surface : 1 lumen par m².'],
  ['Mode DMX', 'Nombre de canaux utilisés par la machine. Plus il y en a, plus le contrôle est fin.'], ['Patch', 'Liste qui associe chaque machine à son univers et à son adresse.'], ['Phase', 'Une des trois lignes d’une alimentation triphasée. On répartit la charge entre elles.'],
  ['Pont (truss)', 'Poutre en aluminium sur laquelle on accroche les machines.'], ['Spare', 'Machine de secours emportée en plus.'], ['Univers', 'Groupe de 512 canaux DMX.'], ['Wash', 'Projecteur à lumière large et douce, pour couvrir une zone.'],
];

let shows = S.lire('shows', []), stock = S.lire('stock', {}), prefs = S.lire('prefs', { metier: null, aide: null });
let filtre = { q: '', type: '', marque: '', v: false, n: 40 }, compare = [], outil = { d: 10, a: 20, cd: '', adr: 1, g: '' };
const metier = () => METIERS[prefs.metier] || METIERS.projet;
const aideOn = () => prefs.aide ?? !!metier()[2];
const show = id => shows.find(x => x.id === id);
const sauver = () => { if (!S.ecrire('shows', shows)) toast('Attention : ce navigateur n’enregistre pas tes shows.'); };
const nomF = f => f ? `${f.marque} ${f.modele}` : 'Fiche introuvable';
const statut = f => f.statut === 'verifie' ? '<span class="badge v">Vérifiée</span>' : '<span class="badge av">À vérifier</span>';
const aide = k => aideOn() ? `<div class="aide"><p>${AIDE[k]}</p></div>` : '';
const nouveauShow = (nom, positions = []) => ({ id: uid(), nom, lieu: '', date: '', positions, kgAccroche: 1, cos: 0.95, marge: 80, calibre: 16, univers: 1, universParPosition: false, spare: 0 });
const pos = (nom, lignes = [], kgPont = 0) => ({ id: uid(), nom, kgPont, lignes });

function toast(t) { const b = $('#toast'); b.textContent = t; b.classList.add('la'); clearTimeout(toast.t); toast.t = setTimeout(() => b.classList.remove('la'), 3200); }
function boite(html) { const d = $('#boite'); d.innerHTML = html; if (!d.open) d.showModal(); }
const fermer = () => $('#boite').open && $('#boite').close();
const aller = h => { location.hash === h ? dessiner() : location.hash = h; };

// ---------- Vues ----------
function vShows() {
  return `<div class="barre entre" style="margin-top:0"><h1>Shows</h1><button class="pri" data-a="nouveau-show">Nouveau show</button></div>
  ${prefs.metier ? '' : `<section class="carte"><h2>Tu es plutôt…</h2><p class="doux">L’appli met en avant ce qui te sert. Tout reste accessible, et tu peux changer dans Réglages.</p><div class="barre" style="margin-bottom:0">${Object.entries(METIERS).map(([k, m]) => `<button data-a="metier" data-k="${k}">${m[0]}</button>`).join('')}</div></section>`}
  ${shows.length ? `<div class="grille">${shows.map(x => { const l = C.levage(x, S.etat.index), w = C.electricite(x, S.etat.index); return `<a class="carte" href="#show/${e(x.id)}"><h2>${e(x.nom)}</h2><p class="doux petit">${e([x.lieu, dateFr(x.date)].filter(Boolean).join(', ') || 'Lieu et date à préciser')}</p><span class="petit">${l.machines} machine${s(l.machines)} · ${nb(l.total)} kg · ${nb(w.watts / 1000, 1)} kW</span></a>`; }).join('')}</div>`
    : `<div class="vide"><p>Aucun show pour l’instant. Un show regroupe ton matériel par position, et l’appli en déduit poids, circuits, patch et liste de sortie.</p><button data-a="exemple">Ouvrir un exemple</button></div>`}`;
}
const dateFr = d => /^\d{4}-\d\d-\d\d$/.test(d) ? new Date(d + 'T12:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';
const ch = (id, label, val, extra = 'inputmode="decimal"') => `<label>${label}<input id="${id}" data-c="show" data-k="${id}" value="${e(String(val).replace('.', ','))}" ${extra}></label>`;

function reserves(r, quoi) {
  const t = [];
  if (r.inconnues) t.push(`<strong>${r.inconnues} machine${s(r.inconnues)} sans ${quoi}</strong> : le total est incomplet.`);
  if (r.aVerifier) t.push(`${r.aVerifier} machine${s(r.aVerifier)} au ${quoi} non vérifié : contrôle la fiche avant de t’y fier.`);
  return t.length ? `<div class="alerte"><p>${t.join('<br>')}</p></div>` : '';
}

function vShow(x, vue) {
  const ix = S.etat.index, L = C.levage(x, ix), E = C.electricite(x, ix), D = C.patch(x, ix), ordre = metier()[1].split(' ');
  vue = VUES[vue] ? vue : ordre[0];
  const corps = {
    kit: () => `${x.positions.map(p => `<section class="carte"><div class="barre entre" style="margin:0 0 8px"><h2>${e(p.nom)}</h2><span><button class="nu" data-a="pos-nom" data-p="${p.id}">Renommer</button><button class="nu dang" data-a="pos-suppr" data-p="${p.id}">Supprimer</button></span></div>
      ${p.lignes.map((l, i) => { const f = ix.get(l.fid); return `<div class="ligne"><div><strong>${f ? `<a href="#fiche/${e(f.id)}">${e(nomF(f))}</a>` : `Fiche introuvable (${e(l.fid)})`}</strong><br><span class="petit doux">${f ? `${nb(f.kg, 1)} kg · ${nb(f.w)} W` : ''}</span></div>
        <select class="mode" id="m-${p.id}-${i}" data-c="mode" data-p="${p.id}" data-i="${i}" aria-label="Mode DMX"><option value="">${f?.modes.length ? 'Mode DMX à choisir' : 'Mode DMX inconnu'}</option>${(f?.modes || []).map(m => `<option ${m.nom === l.mode ? 'selected' : ''} value="${e(m.nom)}">${e(m.nom)} (${m.ch} ch)</option>`).join('')}</select>
        <div class="qte"><button data-a="q" data-p="${p.id}" data-i="${i}" data-d="-1" aria-label="Enlever une machine">−</button><input id="q-${p.id}-${i}" data-c="q" data-p="${p.id}" data-i="${i}" value="${l.q}" inputmode="numeric" aria-label="Quantité"><button data-a="q" data-p="${p.id}" data-i="${i}" data-d="1" aria-label="Ajouter une machine">+</button></div></div>`; }).join('')}
      <button data-a="ajout" data-p="${p.id}" style="margin-top:8px">Ajouter un projecteur</button></section>`).join('')}
      <button class="${x.positions.length ? '' : 'pri'}" data-a="pos-nouv">Ajouter une position</button>`,
    levage: () => `${reserves(L, 'poids')}<div class="champs">${ch('kgAccroche', 'Accroche par machine (kg)', x.kgAccroche)}</div>
      <div class="def"><table><tr><th>Position<th class="num">Pont (kg)<th class="num">Total</tr>${L.positions.map(r => `<tr><td>${e(r.p.nom)}<br><span class="petit doux">${r.machines} machine${s(r.machines)} : ${nb(r.kgMachines, 1)} kg<br>Accroche : ${nb(r.kgAccroche, 1)} kg</span><td class="num"><input id="kp-${r.p.id}" style="width:80px;text-align:right" data-c="kgPont" data-p="${r.p.id}" value="${r.kgPont}" inputmode="decimal" aria-label="Poids du pont ${e(r.p.nom)}"><td class="num"><strong>${r.inconnues ? '≥ ' : ''}${nb(r.total, 1)} kg</strong></tr>`).join('')}</table></div>
      <p class="doux petit" style="margin-top:14px">Accroche : crochets et élingues, 1 kg par défaut, à ajuster à ton matériel. Pont : structure, câbles et moteurs. Ce total ne remplace pas la note de charge ni la répartition par point, que le rigger valide.</p>`,
    elec: () => `${reserves(E, 'puissance')}<div class="champs">${ch('calibre', 'Calibre des circuits (A)', x.calibre)}${ch('marge', 'Charge maximale (%)', x.marge)}${ch('cos', 'Cos φ', x.cos)}</div>
      ${E.horsGabarit.length ? `<div class="alerte"><p>${E.horsGabarit.map(h => `<strong>${h.q} × ${e(nomF(h.f))}</strong> (${e(h.p.nom)}) : ${nb(h.a, 1)} A par machine, au-dessus de la limite réglée. Prévois une ligne dédiée ; elle n’est pas comptée dans les phases.`).join('<br>')}</p></div>` : ''}
      <h2>${E.circuits.length} circuit${s(E.circuits.length)} de ${nb(x.calibre)} A</h2><div class="phases">${E.phases.map((a, i) => `<div><b>L${i + 1}</b><span><i style="width:${E.phases.some(Boolean) ? a / Math.max(...E.phases) * 100 : 0}%"></i></span><span class="num">${nb(a, 1)} A</span></div>`).join('')}</div>
      <div class="def"><table><tr><th>N°<th>Position et machines<th>Phase<th class="num">Courant</tr>${E.circuits.map(c => `<tr><td>${c.n}<td>${e(c.p.nom)}<br><span class="petit doux">${[...c.contenu].map(([f, q]) => `${q} × ${e(nomF(f))}`).join(', ')}</span><td>L${c.phase}<td class="num">${nb(c.a, 1)} A</tr>`).join('')}</table></div>
      <p class="doux petit" style="margin-top:14px">Calcul sur la puissance maximale des fiches. L’appel de courant à l’allumage, les longueurs de câble et les protections restent à valider par la personne habilitée.</p>`,
    dmx: () => `${D.sansMode.length ? `<div class="alerte"><p><strong>${D.sansMode.reduce((a, m) => a + m.l.q, 0)} machine(s) sans mode DMX</strong>, donc absentes du patch : ${D.sansMode.map(m => `${m.l.q} × ${e(nomF(m.f))}`).join(', ')}. Choisis le mode dans Kit, ou ajoute-le à la fiche.</p></div>` : ''}
      <div class="champs">${ch('univers', 'Premier univers', x.univers, 'inputmode="numeric"')}</div><label class="case"><input type="checkbox" id="universParPosition" data-c="show-case" data-k="universParPosition" ${x.universParPosition ? 'checked' : ''}>Nouvel univers à chaque position</label>
      ${D.machines.length ? `<div class="barre"><button data-a="csv">Télécharger le patch (CSV)</button></div><div class="def"><table><tr><th>Position<th>Machine<th>Mode<th class="num">Adresse</tr>${D.machines.map(m => `<tr><td>${e(m.p.nom)} ${m.n}<td>${e(nomF(m.f))}<td>${e(m.mode.nom)} (${m.mode.ch})<td class="num"><strong>${m.univers}.${String(m.adresse).padStart(3, '0')}</strong></tr>`).join('')}</table></div>` : '<p class="vide">Le patch apparaîtra dès qu’une machine aura un mode DMX.</p>'}`,
    materiel: () => { const M = C.materiel(x, ix, stock); return `<div class="champs">${ch('spare', 'Spare (%)', x.spare)}</div><div class="def"><table><tr><th>Projecteur<th class="num">Show<th class="num">À sortir<th class="num">Mon stock<th class="num">À louer</tr>${M.map(m => `<tr><td>${e(nomF(m.f))}<td class="num">${m.q}<td class="num"><strong>${m.sortie}</strong><td class="num"><input id="st-${e(m.fid)}" style="width:70px;text-align:right" data-c="stock" data-f="${e(m.fid)}" value="${m.stock ?? ''}" inputmode="numeric" aria-label="Stock de ${e(nomF(m.f))}"><td class="num">${m.manque == null ? '?' : m.manque ? `<strong class="av">${m.manque}</strong>` : '0'}</tr>`).join('')}</table></div><p class="doux petit" style="margin-top:14px">Le stock reste sur cet appareil. Câbles, crochets et flight-cases ne sont pas encore calculés.</p>`; },
    resume: () => `<div class="barre" style="margin-top:0"><button class="pri" data-a="lien">Partager le show</button><button data-a="copier">Copier le résumé</button><button data-a="imprimer">Imprimer</button></div>${L.inconnues || L.aVerifier || E.inconnues ? `<div class="alerte"><p>Chiffres provisoires : ${L.inconnues} machine(s) sans poids, ${E.inconnues} sans puissance, ${L.aVerifier} à vérifier.</p></div>` : ''}<section class="carte"><pre id="texte">${e(resume(x, L, E, D))}</pre></section><div class="barre"><button data-a="show-modif">Nom, lieu et date</button><button data-a="show-copie">Dupliquer</button><button class="dang" data-a="show-suppr">Supprimer le show</button></div>`,
  };
  return `<h1>${e(x.nom)}</h1><p class="doux">${e([x.lieu, dateFr(x.date)].filter(Boolean).join(', '))}</p>
  <div class="chiffres"><div><strong>${L.machines}</strong><span>machines</span></div><div><strong>${L.inconnues ? '≥ ' : ''}${nb(L.total)}</strong><span>kg au total</span></div><div><strong>${E.inconnues ? '≥ ' : ''}${nb(E.watts / 1000, 1)}</strong><span>kW</span></div><div><strong>${D.sansMode.length ? '≥ ' : ''}${D.univers}</strong><span>univers DMX</span></div></div>
  <div class="onglets">${ordre.map(k => `<a href="#show/${e(x.id)}/${k}" class="${k === vue ? 'actif' : ''}">${VUES[k]}</a>`).join('')}</div>${aide(vue)}${corps[vue]()}`;
}

function resume(x, L, E, D) {
  return [x.nom, [x.lieu, dateFr(x.date)].filter(Boolean).join(', '), '',
    ...x.positions.flatMap(p => [p.nom, ...p.lignes.map(l => `  ${l.q} × ${nomF(S.etat.index.get(l.fid))}`), '']),
    `Machines : ${L.machines}`, `Poids total : ${L.inconnues ? 'au moins ' : ''}${nb(L.total)} kg, accroche comprise`,
    `Puissance : ${E.inconnues ? 'au moins ' : ''}${nb(E.watts / 1000, 1)} kW, soit ${E.circuits.length} circuit${s(E.circuits.length)} de ${nb(x.calibre)} A`,
    ...E.horsGabarit.map(h => `Ligne dédiée : ${h.q} × ${nomF(h.f)}`),
    `DMX : ${D.univers} univers${D.sansMode.length ? ' (modes à compléter)' : ''}`,
    ...(L.inconnues || L.aVerifier || E.inconnues ? ['', 'Chiffres provisoires : certaines fiches restent à vérifier.'] : [])].join('\n').replace(/\n{3,}/g, '\n\n');
}

function listeCat() {
  const r = S.etat.fiches.filter(f => (!filtre.type || f.type === filtre.type) && (!filtre.marque || f.marque === filtre.marque) && (!filtre.v || f.statut === 'verifie') && chercher(f, filtre.q));
  return `<p class="doux petit">${r.length} fiche${s(r.length)}</p><div class="grille">${r.slice(0, filtre.n).map(f => `<a class="carte" href="#fiche/${e(f.id)}"><div class="barre entre" style="margin:0"><span class="petit doux">${e(f.marque)}</span>${statut(f)}</div><h2>${e(f.modele)}</h2><span class="petit">${e(f.type)} · ${nb(f.kg, 1)} kg · ${nb(f.w)} W</span></a>`).join('')}</div>${r.length > filtre.n ? '<div class="barre"><button data-a="plus">Afficher la suite</button></div>' : ''}${r.length ? '' : '<p class="vide">Aucune fiche ne correspond. Ajoute-la avec « Nouvelle fiche ».</p>'}`;
}
function vCatalogue() {
  const mq = [...new Set(S.etat.fiches.map(f => f.marque))];
  const op = (l, v) => l.map(t => `<option ${t === v ? 'selected' : ''}>${e(t)}</option>`).join('');
  return `<div class="barre entre" style="margin-top:0"><h1>Catalogue</h1><button class="pri" data-a="fiche-nouv">Nouvelle fiche</button></div>
  <div class="champs"><label class="large">Rechercher<input id="fq" type="search" value="${e(filtre.q)}" placeholder="Marque ou modèle" autocomplete="off"></label><label>Type<select id="ft" data-c="filtre" data-k="type"><option value="">Tous</option>${op(TYPES.filter(t => S.etat.fiches.some(f => f.type === t)), filtre.type)}</select></label><label>Marque<select id="fm" data-c="filtre" data-k="marque"><option value="">Toutes</option>${op(mq, filtre.marque)}</select></label></div>
  <label class="case"><input type="checkbox" id="fv" data-c="filtre-v" ${filtre.v ? 'checked' : ''}>Fiches vérifiées seulement</label><div id="liste">${listeCat()}</div>`;
}
const LIGNES = [['Type', f => e(f.type)], ['Poids', f => nb(f.kg, 2) + ' kg'], ['Puissance maximale', f => nb(f.w) + ' W'], ['Zoom', f => f.zmin || f.zmax ? `${nb(f.zmin, 1)}° à ${nb(f.zmax, 1)}°` : '?'], ['Flux', f => nb(f.lm) + ' lm'], ['Indice IP', f => e(f.ip || '?')], ['Modes DMX', f => f.modes.map(m => `${e(m.nom)} : ${m.ch}`).join('<br>') || '?']];
const lienSur = u => /^https?:\/\//i.test(u) ? `<a href="${e(u)}" target="_blank" rel="noopener">Ouvrir la documentation</a>` : '';
function vFiche(f) {
  const eq = C.equivalents(f, S.etat.fiches);
  return `<p><a href="#catalogue">Catalogue</a></p><p class="doux" style="margin:0">${e(f.marque)}</p><h1>${e(f.modele)}</h1>${statut(f)}
  ${f.statut === 'verifie' ? '' : '<div class="alerte" style="margin-top:14px"><p>Valeurs reprises de l’ancienne version, sans source. Vérifie-les sur la documentation du constructeur, puis corrige la fiche.</p></div>'}
  <div class="barre"><button class="pri" data-a="fiche-modif" data-f="${e(f.id)}">Modifier</button><button data-a="vers-show" data-f="${e(f.id)}">Ajouter à un show</button><button data-a="comparer" data-f="${e(f.id)}">Comparer</button></div>
  <section class="carte"><table>${LIGNES.map(([k, v]) => `<tr><td class="doux">${k}<td>${v(f)}</tr>`).join('')}</table>${f.notes ? `<p style="margin-top:12px">${e(f.notes)}</p>` : ''}<p class="petit doux" style="margin:12px 0 0">${lienSur(f.lien)} ${f.maj ? 'Mise à jour le ' + dateFr(f.maj) : ''}</p></section>
  ${eq.length ? `<h2>Machines proches</h2><p class="doux petit">Même type, classées sur les caractéristiques connues des deux côtés.</p><div class="def"><table><tr><th>Projecteur<th class="num">Poids<th class="num">Puissance<th class="num">Critères</tr>${eq.map(x => `<tr><td><a href="#fiche/${e(x.f.id)}">${e(nomF(x.f))}</a> ${statut(x.f)}<td class="num">${nb(x.f.kg, 1)} kg<td class="num">${nb(x.f.w)} W<td class="num">${x.criteres} sur 5</tr>`).join('')}</table></div>` : ''}`;
}
function vCompare() {
  const [a, b] = compare.map(i => S.etat.index.get(i));
  if (!a || !b) return '<h1>Comparer</h1><p class="vide">Choisis deux fiches dans le catalogue.</p>';
  return `<h1>Comparer</h1><div class="def"><table><tr><th><th>${e(nomF(a))}<br>${statut(a)}<th>${e(nomF(b))}<br>${statut(b)}</tr>${LIGNES.map(([k, v]) => `<tr><td class="doux">${k}<td>${v(a)}<td>${v(b)}</tr>`).join('')}</table></div>`;
}

function vForm(f) {
  const n = (k, l, extra = 'inputmode="decimal"') => `<label>${l}<input id="e-${k}" value="${e(f[k])}" ${extra}></label>`;
  return `<h1>${f.id ? 'Modifier la fiche' : 'Nouvelle fiche'}</h1><p class="doux">Laisse vide ce que tu ne connais pas : l’appli le signalera au lieu d’inventer.</p>
  <form id="form" data-f="${e(f.id)}"><div class="champs"><label>Marque<input id="e-marque" list="mq" required value="${e(f.marque)}"></label><datalist id="mq">${[...new Set(S.etat.fiches.map(x => x.marque))].map(m => `<option value="${e(m)}">`).join('')}</datalist><label>Modèle<input id="e-modele" required value="${e(f.modele)}"></label>
  <label>Type<select id="e-type">${TYPES.map(t => `<option ${t === f.type ? 'selected' : ''}>${t}</option>`).join('')}</select></label>${n('kg', 'Poids (kg)')}${n('w', 'Puissance maximale (W)')}${n('zmin', 'Zoom mini (°)')}${n('zmax', 'Zoom maxi (°)')}${n('lm', 'Flux (lm)')}${n('ip', 'Indice IP', 'placeholder="IP20"')}
  <label class="large">Modes DMX, un par ligne : nom = nombre de canaux<textarea id="e-modes" rows="4" placeholder="Standard = 34&#10;Basic = 26">${e(f.modes.map(m => `${m.nom} = ${m.ch}`).join('\n'))}</textarea></label>${`<label class="large">Lien vers la documentation<input id="e-lien" type="url" value="${e(f.lien)}" placeholder="https://"></label>`}<label class="large">Notes<textarea id="e-notes" rows="2">${e(f.notes)}</textarea></label></div>
  <label class="case"><input type="checkbox" id="e-ok" ${f.statut === 'verifie' ? 'checked' : ''}>J’ai vérifié ces valeurs sur la documentation ou sur la machine</label><p id="e-err" class="erreur-txt" role="alert"></p>
  <div class="barre"><button class="pri">Enregistrer</button><a class="btn" href="${f.id ? '#fiche/' + e(f.id) : '#catalogue'}">Annuler</a>${f.id ? `<button type="button" class="dang" data-a="fiche-suppr" data-f="${e(f.id)}">Supprimer</button>` : ''}</div></form>`;
}

function vOutils() {
  const diam = C.diametre(outil.d, outil.a), cd = lireNb(outil.cd), t = C.dip(outil.adr);
  const o = (k, l, v) => `<label>${l}<input id="o-${k}" data-c="outil" data-k="${k}" value="${e(v)}" inputmode="decimal"></label>`;
  return `<h1>Outils</h1><section class="carte" style="margin-top:20px"><h2>Faisceau</h2><div class="champs">${o('d', 'Distance (m)', outil.d)}${o('a', 'Angle (°)', outil.a)}${o('cd', 'Intensité (cd), facultatif', outil.cd)}</div><p><strong>${nb(diam, 2)} m</strong> de diamètre${cd ? `, <strong>${nb(C.lux(cd, outil.d))} lux</strong> au centre` : ''}</p><p class="petit doux" style="margin:0">L’intensité au zoom choisi se lit dans le rapport photométrique du constructeur. Elle change avec le zoom, donc on ne la déduit pas des lumens.</p></section>
  <section class="carte"><h2>Dipswitch</h2><div class="champs">${o('adr', 'Adresse DMX (1 à 511)', outil.adr)}</div><div class="dip">${t.map((on, i) => `<button data-a="dip" data-i="${i}" class="${on ? 'on' : ''}" aria-pressed="${on}">${i + 1}<small>${2 ** i}</small></button>`).join('')}</div><p class="petit doux" style="margin:0">En bleu : sur ON. Le 10e interrupteur, quand il existe, sert souvent au mode : regarde la notice. Certaines machines décalent l’adresse de 1.</p></section>
  <section class="carte"><h2>Lexique</h2><dl>${GLOSSAIRE.map(([a, b]) => `<dt><strong>${a}</strong></dt><dd class="doux" style="margin:0 0 10px">${b}</dd>`).join('')}</dl></section>`;
}

function vReglages() {
  const d = S.depot(), n = S.nbAttente();
  return `<h1>Réglages</h1><section class="carte" style="margin-top:20px"><h2>Mon métier</h2><div class="champs"><label>L’appli met en avant<select id="r-metier" data-c="metier">${prefs.metier ? '' : '<option value="">À choisir</option>'}${Object.entries(METIERS).map(([k, m]) => `<option value="${k}" ${k === prefs.metier ? 'selected' : ''}>${m[0]}</option>`).join('')}</select></label></div><label class="case"><input type="checkbox" id="r-aide" data-c="aide" ${aideOn() ? 'checked' : ''}>Afficher les explications</label></section>
  <section class="carte"><h2>Catalogue partagé</h2><p class="doux">${S.cleConfiguree() ? `Relié à <strong>${e(d.owner)}/${e(d.repo)}</strong>. ${S.deverrouille() ? 'Modification déverrouillée.' : 'Modification verrouillée par ton mot de passe.'}` : d ? `Cet appareil lit le catalogue de <strong>${e(d.owner)}/${e(d.repo)}</strong>. Pour le modifier, relie-le à GitHub.` : 'Pas encore relié à GitHub : les modifications restent sur cet appareil.'}</p>
  ${n ? `<p class="av">${n} modification${s(n)} en attente d’envoi.</p>` : ''}${S.etat.erreur ? `<p class="erreur-txt">${e(S.etat.erreur)}</p>` : ''}
  <div class="barre" style="margin-bottom:0">${S.cleConfiguree() ? `${S.deverrouille() ? '<button data-a="verrou">Verrouiller</button>' : '<button class="pri" data-a="ouvrir">Déverrouiller</button>'}<button data-a="sync">Synchroniser</button><button class="dang" data-a="deconnecter">Oublier la clé</button>` : '<button class="pri" data-a="connecter">Relier cet appareil</button>'}</div></section>
  <section class="carte"><h2>Mes shows</h2><p class="doux">Les shows et le stock restent sur cet appareil. Pour passer un show sur le téléphone, ouvre son lien de partage. Pour tout déplacer, utilise la sauvegarde.</p><div class="barre" style="margin-bottom:0"><button data-a="export">Sauvegarder</button><label class="btn" style="color:var(--txt)">Restaurer<input type="file" id="r-imp" data-c="import" accept=".json" hidden></label></div></section>`;
}

// ---------- Affichage ----------
function dessiner() {
  const [v, a, b] = decodeURIComponent(location.hash.slice(1) || 'shows').split('/'), vue = $('#vue');
  if (v.startsWith('s=')) return recevoir(v.slice(2));
  const actif = document.activeElement?.id, f = S.etat.index.get(a);
  const rien = '<h1>Introuvable</h1><p class="vide">Cette page n’existe pas sur cet appareil.</p>';
  vue.innerHTML = v === 'show' ? (show(a) ? vShow(show(a), b) : rien) : v === 'catalogue' ? vCatalogue() : v === 'fiche' ? (f ? vFiche(f) : rien)
    : v === 'modif' ? (f ? vForm(f) : rien) : v === 'nouvelle' ? vForm({ id: '', marque: '', modele: a || '', type: 'Spot', modes: [] }) : v === 'comparer' ? vCompare() : v === 'outils' ? vOutils() : v === 'reglages' ? vReglages() : vShows();
  document.querySelectorAll('#nav a').forEach(l => l.classList.toggle('actif', l.hash === '#' + ({ show: 'shows', fiche: 'catalogue', modif: 'catalogue', nouvelle: 'catalogue', comparer: 'catalogue' }[v] || v)));
  if (actif) document.getElementById(actif)?.focus({ preventScroll: true });
  vue.querySelector('.onglets .actif')?.scrollIntoView({ block: 'nearest', inline: 'center' });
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
const enSaisie = () => /^#(modif|nouvelle)/.test(location.hash);
S.surChangement(() => { etatSync(); if (!enSaisie()) redessiner(); });

// ---------- Partage ----------
const enc = o => btoa(String.fromCharCode(...new TextEncoder().encode(JSON.stringify(o)))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const dec = t => JSON.parse(new TextDecoder().decode(Uint8Array.from(atob(t.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0))));
// Tout ce qui vient d'un lien ou d'un fichier est reconstruit champ par champ.
function propre(o) {
  const n = (v, d) => lireNb(v) ?? d, t = (v, m = 120) => String(v ?? '').slice(0, m);
  const x = nouveauShow(t(o.nom) || 'Show reçu', (Array.isArray(o.positions) ? o.positions : []).slice(0, 200).map(p => pos(t(p.nom), (Array.isArray(p.lignes) ? p.lignes : []).slice(0, 200).map(l => ({ fid: t(l.fid), q: Math.min(999, Math.round(n(l.q, 0))), mode: t(l.mode) })), n(p.kgPont, 0))));
  return Object.assign(x, { lieu: t(o.lieu), date: t(o.date, 10), kgAccroche: n(o.kgAccroche, 1), cos: borne('cos', o.cos) ?? .95, marge: borne('marge', o.marge) ?? 80, calibre: borne('calibre', o.calibre) ?? 16, univers: borne('univers', o.univers) ?? 1, universParPosition: !!o.universParPosition, spare: borne('spare', o.spare) ?? 0 });
}
const BORNES = { cos: [.3, 1], marge: [10, 100], calibre: [1, 400], univers: [1, 9999], spare: [0, 100], kgAccroche: [0, 100] };
function borne(k, v) { const n = lireNb(v), [a, b] = BORNES[k]; return n == null || n < a || n > b ? null : k === 'univers' ? Math.round(n) : n; }
function recevoir(t) {
  history.replaceState(null, '', location.pathname + location.search + '#shows');
  try { const x = propre(dec(t)); shows.unshift(x); sauver(); toast('Show reçu et ajouté'); aller('#show/' + x.id); } catch { dessiner(); toast('Ce lien de partage est incomplet ou abîmé.'); }
}
async function copier(t, ok) {
  try { await navigator.clipboard.writeText(t); toast(ok); } catch { boite(`<h2>À copier</h2><textarea rows="8" readonly style="margin:12px 0">${e(t)}</textarea><button data-a="fermer">Fermer</button>`); $('#boite textarea').select(); }
}
function telecharger(nom, t, type) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([t], { type })); a.download = nom; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); }

// ---------- Boîtes ----------
const demander = (titre, champs, action, bouton = 'Valider') => { boite(`<form data-ok="${action}"><h2>${titre}</h2><div class="champs">${champs}</div><p class="erreur-txt" role="alert"></p><div class="barre" style="margin-bottom:0"><button class="pri">${bouton}</button><button type="button" data-a="fermer">Annuler</button></div></form>`); $('#boite input')?.focus(); };
const confirmer = (titre, texte, action) => new Promise(r => { boite(`<h2>${titre}</h2><p style="margin-top:10px">${texte}</p><div class="barre" style="margin-bottom:0"><button class="dang" id="oui">${action}</button><button data-a="fermer">Annuler</button></div>`); $('#oui').onclick = () => { fermer(); r(true); }; });
let suite = null, cible = null;
function pourModifier(fn) {
  if (S.deverrouille()) return fn();
  suite = fn;
  if (S.cleConfiguree()) return demanderMdp();
  boite(`<h2>Modifier le catalogue</h2><p style="margin-top:10px">Cet appareil n’est pas relié à GitHub. Tu peux préparer ta modification : elle restera ici, en attente, jusqu’à ce que tu le relies.</p><div class="barre" style="margin-bottom:0"><button class="pri" data-a="connecter">Relier à GitHub</button><button data-a="continuer">Continuer sur cet appareil</button></div>`);
}
const demanderMdp = () => demander('Déverrouiller la modification', '<label class="large">Mot de passe<input id="b-mdp" type="password" autocomplete="current-password" required></label>', 'mdp', 'Déverrouiller');
const demanderCle = () => { const d = S.depot() || {}; demander('Relier cet appareil à GitHub', `<label>Compte GitHub<input id="b-own" required autocapitalize="off" value="${e(d.owner)}"></label><label>Dépôt<input id="b-repo" required autocapitalize="off" value="${e(d.repo)}"></label><label class="large">Clé GitHub<input id="b-cle" type="password" autocomplete="off" required placeholder="github_pat_…"></label><label class="large">Mot de passe pour modifier, 8 caractères minimum<input id="b-mdp" type="password" autocomplete="new-password" minlength="8" required></label><p class="large petit doux" style="margin:0">La clé est chiffrée sur cet appareil par ton mot de passe. Elle n’est envoyée qu’à GitHub.</p>`, 'cle', 'Relier'); };
function listeAjout(q = '') {
  const r = S.etat.fiches.filter(f => chercher(f, q)).sort((a, b) => (b.statut === 'verifie') - (a.statut === 'verifie')).slice(0, 40);
  return r.map(f => `<button data-a="choisir" data-f="${e(f.id)}"><span>${e(nomF(f))}<br><span class="petit doux">${nb(f.kg, 1)} kg · ${nb(f.w)} W</span></span>${statut(f)}</button>`).join('') || `<p class="vide">Pas dans le catalogue.</p>`;
}

// ---------- Actions ----------
const ici = () => show(location.hash.split('/')[1]);
const maPos = b => ici().positions.find(p => p.id === b.dataset.p);
const fini = () => { sauver(); dessiner(); };
const ACTIONS = {
  fermer, sync: () => S.nbAttente() && !S.deverrouille() ? pourModifier(() => S.synchroniser()) : S.depot() ? S.synchroniser() : aller('#reglages'),
  metier: b => { prefs = { metier: b.dataset.k, aide: null }; S.ecrire('prefs', prefs); dessiner(); },
  'nouveau-show': () => demander('Nouveau show', '<label class="large">Nom<input id="b-nom" required></label><label>Lieu<input id="b-lieu"></label><label>Date<input id="b-date" type="date"></label>', 'show', 'Créer'),
  exemple: () => { const x = nouveauShow('Exemple : club 800 places', [pos('Pont de face', [{ fid: 'martin-mac-aura', q: 8, mode: '' }], 120), pos('Contre', [{ fid: 'robe-megapointe', q: 12, mode: '' }, { fid: 'glp-jdc1', q: 6, mode: 'SPix' }], 160)]); shows.unshift(x); sauver(); aller('#show/' + x.id); },
  'show-modif': () => { const x = ici(); demander('Nom, lieu et date', `<label class="large">Nom<input id="b-nom" required value="${e(x.nom)}"></label><label>Lieu<input id="b-lieu" value="${e(x.lieu)}"></label><label>Date<input id="b-date" type="date" value="${e(x.date)}"></label>`, 'show-modif'); },
  'show-copie': () => { const x = propre(ici()); x.nom += ' (copie)'; shows.unshift(x); sauver(); aller('#show/' + x.id); },
  'show-suppr': async () => { const x = ici(); if (await confirmer('Supprimer ce show ?', `« ${e(x.nom)} » sera effacé de cet appareil.`, 'Supprimer')) { shows = shows.filter(y => y !== x); sauver(); aller('#shows'); } },
  'pos-nouv': () => demander('Nouvelle position', '<label class="large">Nom<input id="b-nom" required placeholder="Pont de face, contre, sol…"></label>', 'pos', 'Ajouter'),
  'pos-nom': b => { cible = b.dataset.p; demander('Renommer la position', `<label class="large">Nom<input id="b-nom" required value="${e(maPos(b).nom)}"></label>`, 'pos-nom'); },
  'pos-suppr': async b => { const x = ici(), p = maPos(b); if (!p.lignes.length || await confirmer('Supprimer la position ?', `« ${e(p.nom)} » et ses machines seront retirées du show.`, 'Supprimer')) { x.positions = x.positions.filter(y => y !== p); fini(); } },
  ajout: b => { cible = b.dataset.p; boite(`<h2>Ajouter dans « ${e(maPos(b).nom)} »</h2><label style="margin-top:12px">Rechercher<input id="aq" type="search" autocomplete="off"></label><div class="choix" id="achoix">${listeAjout()}</div><div class="barre" style="margin-bottom:0"><button data-a="fermer">Terminé</button><button data-a="fiche-nouv">Créer une fiche</button></div>`); $('#aq').focus(); },
  choisir: b => { const p = ici().positions.find(y => y.id === cible), f = S.etat.index.get(b.dataset.f), l = p.lignes.find(y => y.fid === f.id); l ? l.q++ : p.lignes.push({ fid: f.id, q: 1, mode: f.modes.length === 1 ? f.modes[0].nom : '' }); fini(); toast(`${nomF(f)} : ${(l || p.lignes.at(-1)).q}`); },
  q: b => { const p = maPos(b), l = p.lignes[b.dataset.i]; l.q += +b.dataset.d; if (l.q < 1) p.lignes.splice(b.dataset.i, 1); fini(); },
  lien: () => copier(location.href.split('#')[0] + '#s=' + enc({ ...ici(), id: undefined }), 'Lien copié : envoie-le, le show s’ouvrira chez l’autre'),
  copier: () => copier($('#texte').textContent, 'Résumé copié'), imprimer: () => print(),
  csv: () => { const x = ici(), q = v => { v = String(v); if (/^[=+\-@]/.test(v)) v = "'" + v; return `"${v.replace(/"/g, '""')}"`; }; telecharger(`patch ${slug(x.nom) || 'show'}.csv`, '\ufeff' + [['Position', 'N°', 'Machine', 'Mode', 'Canaux', 'Univers', 'Adresse'], ...C.patch(x, S.etat.index).machines.map(m => [m.p.nom, m.n, nomF(m.f), m.mode.nom, m.mode.ch, m.univers, m.adresse])].map(r => r.map(q).join(';')).join('\r\n'), 'text/csv'); },
  plus: () => { filtre.n += 60; dessiner(); },
  'fiche-nouv': () => { fermer(); pourModifier(() => aller('#nouvelle')); },
  'fiche-modif': b => pourModifier(() => aller('#modif/' + b.dataset.f)),
  'fiche-suppr': async b => { const f = S.etat.index.get(b.dataset.f); if (await confirmer('Supprimer cette fiche ?', `${e(nomF(f))} disparaîtra du catalogue sur tous les appareils. Les shows qui l’utilisent la signaleront comme introuvable.`, 'Supprimer')) { history.replaceState(null, '', '#catalogue'); try { S.enregistrer(f.id, null); } catch (x) { toast(x.message); } dessiner(); } },
  comparer: b => { compare = compare.length === 1 && compare[0] !== b.dataset.f ? [compare[0], b.dataset.f] : [b.dataset.f]; compare.length === 2 ? aller('#comparer') : (toast('Choisis maintenant la seconde fiche'), aller('#catalogue')); },
  'vers-show': b => { boite(`<h2>Ajouter à…</h2><div class="choix">${shows.flatMap(x => x.positions.map(p => `<button data-a="vers" data-s="${e(x.id)}" data-p="${p.id}" data-f="${e(b.dataset.f)}"><span>${e(x.nom)}<br><span class="petit doux">${e(p.nom)}</span></span></button>`)).join('') || '<p class="vide">Crée d’abord un show avec une position.</p>'}</div><div class="barre" style="margin-bottom:0"><button data-a="fermer">Annuler</button></div>`); },
  vers: b => { const p = show(b.dataset.s).positions.find(y => y.id === b.dataset.p), l = p.lignes.find(y => y.fid === b.dataset.f); l ? l.q++ : p.lignes.push({ fid: b.dataset.f, q: 1, mode: '' }); sauver(); fermer(); toast('Ajouté à ' + p.nom); },
  dip: b => { const t = C.dip(outil.adr), i = +b.dataset.i; t[i] = !t[i]; outil.adr = C.undip(t) || 1; dessiner(); },
  connecter: demanderCle, ouvrir: demanderMdp, verrou: () => S.verrouiller(),
  continuer: () => { fermer(); const f = suite; suite = null; f?.(); },
  deconnecter: async () => { if (await confirmer('Oublier la clé ?', 'Cet appareil ne pourra plus modifier le catalogue tant que tu ne l’auras pas relié à nouveau.', 'Oublier')) { S.deconnecter(); dessiner(); } },
  export: () => telecharger('allin-light sauvegarde.json', JSON.stringify({ shows, stock }), 'application/json'),
};
const OK = {
  show: () => { const x = nouveauShow($('#b-nom').value.trim(), [pos('Pont de face')]); x.lieu = $('#b-lieu').value.trim(); x.date = $('#b-date').value; shows.unshift(x); sauver(); fermer(); aller(`#show/${x.id}/kit`); },
  'show-modif': () => { Object.assign(ici(), { nom: $('#b-nom').value.trim(), lieu: $('#b-lieu').value.trim(), date: $('#b-date').value }); fermer(); fini(); },
  pos: () => { ici().positions.push(pos($('#b-nom').value.trim())); fermer(); fini(); },
  'pos-nom': () => { ici().positions.find(p => p.id === cible).nom = $('#b-nom').value.trim(); fermer(); fini(); },
  mdp: async () => { await S.deverrouiller($('#b-mdp').value); ACTIONS.continuer(); },
  cle: async () => { await S.connecter({ owner: $('#b-own').value.trim(), repo: $('#b-repo').value.trim() }, $('#b-cle').value.trim(), $('#b-mdp').value); toast('Appareil relié'); ACTIONS.continuer(); dessiner(); },
};
const CHANGE = {
  show: t => { const v = borne(t.dataset.k, t.value); v == null ? toast('Valeur hors limites') : ici()[t.dataset.k] = v; sauver(); },
  'show-case': t => { ici()[t.dataset.k] = t.checked; sauver(); },
  mode: t => { maPos(t).lignes[t.dataset.i].mode = t.value; sauver(); },
  q: t => { const p = maPos(t), n = Math.min(999, Math.round(lireNb(t.value) ?? 1)); n < 1 ? p.lignes.splice(t.dataset.i, 1) : p.lignes[t.dataset.i].q = n; sauver(); },
  kgPont: t => { maPos(t).kgPont = lireNb(t.value) ?? 0; sauver(); },
  stock: t => { const n = lireNb(t.value); n == null ? delete stock[t.dataset.f] : stock[t.dataset.f] = Math.round(n); S.ecrire('stock', stock); },
  filtre: t => { filtre[t.dataset.k] = t.value; filtre.n = 40; }, 'filtre-v': t => { filtre.v = t.checked; filtre.n = 40; },
  outil: t => { const k = t.dataset.k, n = lireNb(t.value); if (k === 'cd') outil.cd = t.value; else if (n && !(k === 'a' && n >= 180)) outil[k] = k === 'adr' ? Math.min(511, Math.max(1, Math.round(n))) : n; },
  metier: t => { if (t.value) { prefs = { metier: t.value, aide: null }; S.ecrire('prefs', prefs); } },
  aide: t => { prefs.aide = t.checked; S.ecrire('prefs', prefs); },
  import: async t => { try { const o = JSON.parse(await t.files[0].text()), l = o.shows.map(propre); shows = l.concat(shows); for (const [k, v] of Object.entries(o.stock || {})) if (lireNb(v) != null) stock[k] = lireNb(v); sauver(); S.ecrire('stock', stock); toast(`${l.length} show${s(l.length)} ajouté${s(l.length)}`); } catch { toast('Ce fichier n’est pas une sauvegarde ALLIN LIGHT.'); } },
};

function enregistrerFiche(form) {
  const v = k => $('#e-' + k).value.trim(), err = t => { $('#e-err').textContent = t; }, id0 = form.dataset.f, o = {};
  for (const k of ['kg', 'w', 'zmin', 'zmax', 'lm']) { o[k] = v(k) ? lireNb(v(k)) : null; if (v(k) && !o[k]) return err('Un nombre est mal écrit, ou égal à zéro. Laisse vide si tu ne connais pas la valeur.'); }
  if (o.zmin && o.zmax && o.zmin > o.zmax) return err('Le zoom mini est plus grand que le zoom maxi.');
  const modes = [];
  for (const l of v('modes').split('\n').filter(x => x.trim())) { const m = l.match(/^(.+?)\s*[=:]\s*(\d+)\s*(?:ch|canaux)?\s*$/i); if (!m || +m[2] < 1 || +m[2] > 512) return err(`Mode DMX illisible : « ${l.trim()} ». Écris par exemple : Standard = 34`); if (modes.some(x => x.nom === m[1])) return err(`Le mode « ${m[1]} » est en double.`); modes.push({ nom: m[1], ch: +m[2] }); }
  const ok = $('#e-ok').checked, id = id0 || slug(v('marque') + ' ' + v('modele'));
  if (!id) return err('Indique la marque et le modèle.');
  if (!id0 && S.etat.index.has(id)) return err('Cette fiche existe déjà. Ouvre-la depuis le catalogue pour la modifier.');
  if (ok && (o.kg == null || o.w == null)) return err('Une fiche vérifiée doit avoir au moins le poids et la puissance.');
  if (v('lien') && !/^https?:\/\//i.test(v('lien'))) return err('Le lien doit commencer par https://');
  const j = new Date(), maj = `${j.getFullYear()}-${String(j.getMonth() + 1).padStart(2, '0')}-${String(j.getDate()).padStart(2, '0')}`;
  try { S.enregistrer(id, { id, marque: v('marque'), modele: v('modele'), type: v('type'), ...o, ip: v('ip') || null, modes, notes: v('notes'), lien: v('lien'), statut: ok ? 'verifie' : 'a_verifier', maj }).then(() => toast(S.nbAttente() ? 'Enregistré ici, en attente d’envoi' : S.depot() ? 'Enregistré et synchronisé' : 'Enregistré')); } catch (x) { return err(x.message); }
  aller('#fiche/' + id);
}

document.addEventListener('click', ev => { const b = ev.target.closest('[data-a]'); if (b) ACTIONS[b.dataset.a]?.(b); });
document.addEventListener('change', ev => { const t = ev.target, f = CHANGE[t.dataset.c]; if (f) Promise.resolve(f(t)).then(redessiner); });
document.addEventListener('input', ev => { if (ev.target.id === 'fq') { filtre.q = ev.target.value; filtre.n = 40; $('#liste').innerHTML = listeCat(); } if (ev.target.id === 'aq') $('#achoix').innerHTML = listeAjout(ev.target.value); });
document.addEventListener('submit', async ev => {
  ev.preventDefault(); const f = ev.target;
  if (f.id === 'form') return enregistrerFiche(f);
  const b = f.querySelector('.pri'), err = f.querySelector('.erreur-txt'); b.disabled = true; err.textContent = '';
  try { await OK[f.dataset.ok](); } catch (x) { err.textContent = x.status || x.message === 'Mot de passe incorrect.' ? x.message : 'Connexion à GitHub impossible. Vérifie le réseau et réessaie.'; }
  b.disabled = false;
});
$('#boite').addEventListener('close', () => $('#boite').innerHTML = ''); // ne garde ni clé ni mot de passe dans la page
addEventListener('hashchange', () => { fermer(); dessiner(); scrollTo(0, 0); });

S.demarrer().catch(x => { $('#vue').innerHTML = `<h1>Catalogue indisponible</h1><p class="vide">${e(x.message)}</p>`; });
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js').catch(() => {});
