// ColorLab : d'un filtre couleur aux réglages d'un projecteur, et l'inverse.
import * as C from './calculs.js';
import { FILTRES, GAMMES } from './filtres.js';
import { e, nb, slug, fiche, boite, $ } from './commun.js';
import { entete, place, reference } from './outils.js';

export const coul = { sens: 'filtre', lumiere: 'halogene', fid: null, sys: null, niveaux: {}, q: '', gamme: '', teinte: '' };
const filtreId = id => FILTRES.find(f => f.id === id);
const LUMIERES = { halogene: 'Halogène', jour: 'Lumière du jour' };
const SYSTEMES = ['RGB', 'RGBW', 'RGBH', 'RGBA', 'RGBL', 'RGBWA', 'RGBAL', 'RGBAM', 'CMJ', 'GEL'];
const nomSysteme = k => k === 'CMJ' ? 'Trichromie CMJ' : k === 'GEL' ? 'Aucun, filtre à poser' : ['RGB', ...[...k.slice(3)].map(x => C.LEDS[x].nom.toLowerCase())].join(' + ');
const sources = f => coul.sys === 'CMJ' ? C.sourcesCmj(f?.ct || 6500) : C.sourcesLed(coul.sys);
const pastille = (hex, c = '') => `<span class="pastille ${c}" style="background:${hex}"></span>`;
const nomFiltre = x => `<span class="marque">${GAMMES[x.g]} ${e(x.num)}</span><br><strong>${e(x.nom)}</strong>`;
const pc = v => nb(v, v < 10 ? 1 : 0) + ' %';

// ---------- Choix du filtre ----------
const TEINTES = ['Rouge', 'Orange', 'Jaune', 'Vert', 'Cyan', 'Bleu', 'Violet', 'Rose', 'Pâle ou neutre'];
function teinte(x) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(x.hex.slice(i, i + 2), 16)), M = Math.max(r, g, b), d = M - Math.min(r, g, b);
  if (d < M * .16) return 'Pâle ou neutre';
  const h = (M === r ? (g - b) / d + 6 : M === g ? (b - r) / d + 2 : (r - g) / d + 4) * 60 % 360;
  return h < 12 || h >= 348 ? 'Rouge' : h < 42 ? 'Orange' : h < 68 ? 'Jaune' : h < 160 ? 'Vert' : h < 198 ? 'Cyan' : h < 250 ? 'Bleu' : h < 288 ? 'Violet' : 'Rose';
}
export function listeFiltres() {
  const m = coul.q.trim().split(/\s+/).map(slug).filter(Boolean);
  const r = FILTRES.filter(x => (coul.gamme === '' || x.g === +coul.gamme) && (!coul.teinte || teinte(x) === coul.teinte) && m.every(q => /^\d+$/.test(q) ? x.num.replace(/^0+/, '').startsWith(q.replace(/^0+/, '')) : slug(`${GAMMES[x.g]} ${x.num} ${x.nom}`).includes(q)));
  return `<p class="petit doux" role="status">${r.length} filtre${r.length > 1 ? 's' : ''}</p>${r.map(x => `<button data-a="coul-filtre" data-k="${x.id}">${pastille(x.hex)}<span>${nomFiltre(x)}</span><span class="petit doux">${pc(x[coul.lumiere].t)}</span></button>`).join('') || '<p class="vide">Aucun filtre ne correspond.</p>'}`;
}
export function choisirFiltre() {
  coul.q = '';
  const op = (l, v, tous) => `<option value="">${tous}</option>` + l.map(([k, n]) => `<option value="${k}" ${String(k) === v ? 'selected' : ''}>${n}</option>`).join('');
  boite(`<div class="barre entre haut"><h2>Choisir un filtre</h2><button class="nu" data-a="fermer">Fermer</button></div><input id="cf-q" data-c="cf" data-k="q" type="search" placeholder="Numéro ou nom, par exemple 201" aria-label="Rechercher un filtre" autocomplete="off">
  <div class="champs"><select data-c="cf" data-k="gamme" aria-label="Gamme">${op(GAMMES.map((n, i) => [i, n]), coul.gamme, 'Toutes les gammes')}</select><select data-c="cf" data-k="teinte" aria-label="Teinte">${op(TEINTES.map(t => [t, t]), coul.teinte, 'Toutes les teintes')}</select></div><div class="choix filtres-l" id="cf-l">${listeFiltres()}</div>`);
  $('#cf-q').focus();
}

// ---------- Résultats ----------
const proximite = d => d < .008 ? 'Très proche' : d < .02 ? 'Proche' : d < .045 ? 'Voisin' : 'Éloigné';
const voisins = (cible, sauf, n) => FILTRES.filter(x => x.id !== sauf).map(x => ({ x, d: C.ecartCouleur(cible, x[coul.lumiere]) })).sort((a, b) => a.d - b.d).slice(0, n);
const tableFiltres = l => `<table class="tab nuances"><thead><tr><th><span class="cache">Couleur</span></th><th>Filtre</th><th>Ressemblance</th><th class="num">Transmission</th></tr></thead><tbody>${l.map(({ x, d }) => `<tr><td>${pastille(x.hex)}</td><td><a href="${lienFiltre(x.id)}" data-a="coul-voir">${nomFiltre(x)}</a></td><td>${proximite(d)}</td><td class="num">${pc(x[coul.lumiere].t)}</td></tr>`).join('')}</tbody></table>`;
const lienFiltre = id => `#colorlab/${encodeURIComponent(coul.fid || '')}/${id}`;
const barres = (S, d) => `<div class="niveaux">${S.map((s, i) => { const v = s.retire ? 1 - d[i] : d[i]; return `<div><span>${s.nom}</span><span class="jauge" aria-hidden="true"><i class="k-${s.k}" style="width:${v * 100}%"></i></span><strong>${nb(v * 100)} %</strong><span class="dmx">${Math.round(v * 255)}</span></div>`; }).join('')}</div>`;

function versProjecteur(x, f) {
  const m = x[coul.lumiere], autres = `<h2>Filtres de couleur voisine</h2>${tableFiltres(voisins(m, x.id, 6))}`;
  if (coul.sys === 'GEL') return `<h2>Pose le filtre devant le projecteur</h2><p>${f && /halog/i.test(f.src) ? 'Sa lampe est halogène : la couleur sera celle du nuancier.' : 'Sur une source blanche, la couleur suit la température de couleur du projecteur.'}</p>
    <div class="chiffres deux"><div><strong>${pc(m.t)}</strong><span>Lumière qui traverse</span></div><div><strong>${f?.lm ? nb(f.lm * m.t / 100) + ' lm' : '?'}</strong><span>Flux avec le filtre, environ</span></div></div>${autres}`;
  const S = sources(f), r = C.reproduire(S, m), cmj = coul.sys === 'CMJ', loin = r.ecart > .008;
  return `<div class="entre barre haut"><h2>Réglages de départ</h2><span class="petit doux">% et valeur DMX</span></div>${barres(S, r.d)}
  ${loin ? `<div class="alerte"><p><strong>Couleur trop saturée pour ce mélange.</strong> Voici ce qui s’en approche le plus, ${r.ecart < .045 ? 'un peu plus pâle' : 'nettement plus pâle'}.</p></div>` : ''}
  <div class="chiffres deux"><div><strong>${pc(m.t)}</strong><span>Transmission du filtre</span></div><div><strong>≈ ${pc(r.part * 100)}</strong><span>${cmj ? 'Lumière restante du projecteur' : 'Du flux, tout allumé'}</span></div></div>${autres}`;
}
const actuels = S => S.map(s => { const v = (coul.niveaux[s.k] ?? (s.retire ? 0 : 255)) / 255; return s.retire ? 1 - v : v; });
export function resultatsCouleur() {
  const f = fiche(coul.fid);
  if (coul.sens === 'filtre') { const x = filtreId(coul.filtre); return x ? versProjecteur(x, f) : '<p class="vide">Choisis un filtre : ses réglages s’affichent ici.</p>'; }
  if (coul.sys === 'GEL') return '<p class="vide">Ce projecteur n’a pas de mélange de couleurs. Choisis un autre système de couleur pour partir de ses valeurs.</p>';
  const S = sources(f), c = C.melange(S, actuels(S));
  return c ? `<div class="bande" style="background:${C.apercu(c, C.BLANCS[coul.lumiere])}" role="img" aria-label="Aperçu de la couleur"></div><h2>Filtres les plus proches</h2>${tableFiltres(voisins(c, null, 12))}` : '<p class="vide">Tout est à zéro : monte au moins une couleur.</p>';
}

export function vCouleur(id, filtre) {
  const f = fiche(id), auto = f && C.systemeCouleur(f);
  if (coul.fid !== (f?.id || null) || !coul.sys) { coul.fid = f?.id || null; coul.sys = auto || 'RGB'; }
  coul.filtre = filtreId(filtre)?.id || null;
  const x = filtreId(coul.filtre), versFiltre = coul.sens === 'niveaux', S = coul.sys === 'GEL' ? [] : sources(f);
  const onglet = (k, t) => `<button data-a="coul-sens" data-k="${k}" aria-pressed="${coul.sens === k}">${t}</button>`;
  const choixF = x ? `<section class="carte ref">${pastille(x.hex, 'grande')}<div>${nomFiltre(x)}</div><button data-a="coul-choix">Changer</button></section>` : '<button class="place libre" data-a="coul-choix">Choisir un filtre</button>';
  const liste = [...new Set([...(auto ? [auto] : []), ...SYSTEMES])];
  const note = !f ? 'Sans projecteur, le calcul prend une LED RGB courante.' : !auto ? 'La fiche ne détaille pas les couleurs de ce projecteur : choisis son système.' : auto === 'CMJ' ? 'La fiche ne dit pas si ce projecteur a une trichromie. Vérifie avant de t’y fier.' : '';
  return `${entete('ColorLab', 'Retrouver un filtre couleur avec un projecteur, ou le filtre qui ressemble à un réglage.')}
  <div class="bascule sens-coul" role="group" aria-label="Sens">${onglet('filtre', 'Filtre → projecteur')}${onglet('niveaux', 'Projecteur → filtre')}</div>
  <div class="banc couleur"><div>${versFiltre ? '' : choixF}${f ? reference(f, 'coul-ref') : place(f, 'coul-ref', 'Choisir un projecteur (facultatif)')}
  <section class="carte reglages"><label><span>Couleurs</span><select id="cl-sys" data-c="coul" data-k="sys">${liste.map(k => `<option value="${k}" ${k === coul.sys ? 'selected' : ''}>${nomSysteme(k)}</option>`).join('')}</select></label>
  <label><span>Filtre sur</span><select id="cl-lum" data-c="coul" data-k="lumiere">${Object.entries(LUMIERES).map(([k, n]) => `<option value="${k}" ${k === coul.lumiere ? 'selected' : ''}>${n}</option>`).join('')}</select></label>
  ${versFiltre ? S.map(s => { const v = coul.niveaux[s.k] ?? (s.retire ? 0 : 255); return `<label><span>${s.nom}</span><span class="regle"><input type="range" id="cl-${s.k}" data-c="niveau" data-k="${s.k}" min="0" max="255" value="${v}"><output id="clo-${s.k}">${v}</output></span></label>`; }).join('') : ''}
  ${note ? `<p class="petit doux">${note}</p>` : ''}</section></div><section id="coul-r">${resultatsCouleur()}</section></div>
  <details class="petit doux"><summary>D’où viennent ces valeurs</summary><p>Les filtres : mesures publiées par LEE et Rosco, sous halogène (3 200 K chez LEE, 2 856 K chez Rosco) et en lumière du jour (environ 6 500 K). Chez LEE, neuf valeurs qui contredisaient le spectre du filtre ont été recalculées à partir de ce spectre.</p><p>Le projecteur : un calcul avec des LED courantes ou une trichromie idéale, pas une mesure de cette machine. C’est un point de départ, à finir à l’œil. Les couleurs à l’écran sont indicatives.</p></details>`;
}
