// Tous les calculs d'ALLIN LIGHT. Aucune dépendance à l'écran : faciles à tester.
// Règle : une donnée inconnue n'est jamais comptée comme zéro en silence, elle est signalée.

export function lignes(show, index) {
  return show.positions.flatMap(p => p.lignes.map(l => ({ ...l, position: p, fiche: index.get(l.fid) || null })));
}

export function levage(show, index) {
  const positions = show.positions.map(p => {
    let machines = 0, kgMachines = 0, inconnues = 0, aVerifier = 0;
    for (const l of p.lignes) {
      const f = index.get(l.fid);
      machines += l.q;
      if (!f || f.kg == null) inconnues += l.q;
      else { kgMachines += f.kg * l.q; if (f.statut !== 'verifie') aVerifier += l.q; }
    }
    const kgAccroche = machines * show.kgAccroche;
    return { p, machines, kgMachines, kgAccroche, kgPont: p.kgPont, total: kgMachines + kgAccroche + p.kgPont, inconnues, aVerifier };
  });
  const somme = k => positions.reduce((a, x) => a + x[k], 0);
  return { positions, machines: somme('machines'), total: somme('total'), inconnues: somme('inconnues'), aVerifier: somme('aVerifier') };
}

// Répartit les machines une à une sur des circuits, position par position.
// Une machine n'est jamais coupée en deux : c'est ce que l'ancienne version ignorait.
export function electricite(show, index) {
  const capacite = show.calibre * 230 * show.marge / 100;
  const circuits = [], horsGabarit = [];
  let watts = 0, inconnues = 0, aVerifier = 0;
  for (const p of show.positions) {
    const unites = [], locaux = [];
    for (const l of p.lignes) {
      const f = index.get(l.fid);
      if (!f || f.w == null) { inconnues += l.q; continue; }
      if (f.statut !== 'verifie') aVerifier += l.q;
      watts += f.w * l.q;
      for (let i = 0; i < l.q; i++) unites.push({ f, va: f.w / show.cos });
    }
    unites.sort((a, b) => b.va - a.va);
    for (const u of unites) {
      if (u.va > capacite) {
        const h = horsGabarit.find(x => x.f === u.f && x.p === p);
        h ? h.q++ : horsGabarit.push({ p, f: u.f, q: 1, a: u.va / 230 });
        continue;
      }
      let c = locaux.find(x => x.va + u.va <= capacite + 1e-6);
      if (!c) { c = { p, va: 0, contenu: new Map() }; locaux.push(c); }
      c.va += u.va;
      c.contenu.set(u.f, (c.contenu.get(u.f) || 0) + 1);
    }
    circuits.push(...locaux);
  }
  const phases = [0, 0, 0];
  [...circuits].sort((a, b) => b.va - a.va).forEach(c => {
    const i = phases.indexOf(Math.min(...phases));
    c.phase = i + 1; c.a = c.va / 230; phases[i] += c.a;
  });
  circuits.forEach((c, i) => c.n = i + 1);
  return { circuits, phases, horsGabarit, watts, va: watts / show.cos, capacite, inconnues, aVerifier };
}

// Adresse chaque machine. Une machine ne chevauche jamais deux univers.
export function patch(show, index) {
  let univers = show.univers || 1, adresse = show.depart || 1, canaux = 0;
  const machines = [], sansMode = [];
  let premier = true;
  for (const p of show.positions) {
    if (show.universParPosition && !premier && adresse > 1) { univers++; adresse = 1; }
    let n = 0;
    for (const l of p.lignes) {
      const f = index.get(l.fid);
      const mode = f && f.modes.find(m => m.nom === l.mode);
      if (!mode) { if (l.q) sansMode.push({ p, f, l }); continue; }
      for (let i = 0; i < l.q; i++) {
        if (adresse + mode.ch - 1 > 512) { univers++; adresse = 1; }
        machines.push({ p, f, mode, n: ++n, univers, adresse, fin: adresse + mode.ch - 1 });
        adresse += mode.ch; canaux += mode.ch; premier = false;
      }
    }
  }
  return { machines, sansMode, canaux, univers: new Set(machines.map(m => m.univers)).size };
}

// Critères d'EquaLab : une machine passe si chaque critère actif tombe dans sa plage.
// Une donnée manquante n'est ni un oui ni un non : la machine est rangée à part.
// Le zoom est une plage : celle du projecteur doit tenir entre les deux curseurs. Élargir ajoute donc toujours des projecteurs.
export const CRITERES = ['lm', 'kg', 'w', 'zmin', 'zmax'];
export const REGLAGES = ['lm', 'kg', 'w', 'zoom'];
const connu = (f, k) => k === 'zoom' ? f.zmin != null && f.zmax != null : f[k] != null;
const dedans = (f, k, [a, b]) => k === 'zoom' ? f.zmin >= a - 1e-9 && f.zmax <= b + 1e-9 : f[k] >= a - 1e-9 && f[k] <= b + 1e-9;
export const plage = (v, tol = .35) => v == null ? null : [v * (1 - tol), v * (1 + tol)];
export const plageZoom = (f, tol = .35) => connu(f, 'zoom') ? [f.zmin * (1 - tol), f.zmax * (1 + tol)] : null;
export function equivalents(ref, fiches, plages, memeType = true) {
  const actifs = REGLAGES.filter(k => plages[k]), oui = [], incompletes = [];
  for (const f of fiches) {
    if (f.id === ref.id || (memeType && f.type !== ref.type)) continue;
    const connus = actifs.filter(k => connu(f, k));
    if (connus.some(k => !dedans(f, k, plages[k]))) continue;
    const compares = CRITERES.filter(k => f[k] != null && ref[k] != null);
    // Correspondance : moyenne des ressemblances sur ce que les deux fiches connaissent. Un type différent compte comme une ressemblance nulle.
    const autreType = f.type !== ref.type ? 1 : 0;
    const ecart = (autreType + compares.reduce((a, k) => a + Math.abs(f[k] - ref[k]) / Math.max(f[k], ref[k], 1e-9), 0)) / (compares.length + autreType || 1);
    const x = { f, score: compares.length ? 1 - ecart : 0, compares: compares.length, sur: CRITERES.filter(k => ref[k] != null).length, manque: actifs.length - connus.length };
    if (!x.manque) oui.push(x); else if (connus.length) incompletes.push(x);
  }
  const tri = (a, b) => a.manque - b.manque || b.score - a.score;
  return { oui: oui.sort(tri), incompletes: incompletes.sort(tri) };
}

export const diametre = (distance, angle) => 2 * distance * Math.tan(angle * Math.PI / 360);
// Éclairement moyen si tout le flux tombait uniformément dans le disque : un ordre de grandeur.
export const luxMoyen = (lm, distance, angle) => lm / (Math.PI * (diametre(distance, angle) / 2) ** 2);
export const candelaMoyen = (lm, angle) => lm / (2 * Math.PI * (1 - Math.cos(angle * Math.PI / 360)));

// Interrupteurs DIP : le n° 1 vaut 1, le n° 2 vaut 2, le n° 3 vaut 4… le n° 9 vaut 256. L'adresse est la somme de ceux sur ON.
// « decale » : certains appareils comptent à partir de zéro, l'adresse 1 s'y écrit tout à OFF.
export const DIP = [1, 2, 4, 8, 16, 32, 64, 128, 256];
export function dipDepuisAdresse(adresse, decale = false) {
  const v = adresse - (decale ? 1 : 0);
  return Number.isInteger(v) && v >= 0 && v <= 511 ? DIP.map(p => (v & p) > 0) : null;
}
export const adresseDepuisDip = (dip, decale = false) => dip.reduce((a, on, i) => a + (on ? DIP[i] : 0), decale ? 1 : 0);
// Adresses d'appareils identiques à la suite, dans un seul univers. « reste » : ceux qui n'y tiennent plus.
export function suiteAdresses(depart, nombre, canaux) {
  const tiennent = Math.max(0, Math.min(nombre, Math.floor((513 - depart) / canaux)));
  return { adresses: Array.from({ length: tiennent }, (_, i) => depart + i * canaux), reste: nombre - tiennent };
}

// ---------- Couleur (ColorLab) ----------
// Une couleur de lumière = un point x, y (CIE 1931). Mélanger des sources revient à additionner leurs composantes XYZ.
const xyz = ({ x, y }, Y) => [x / y * Y, Y, (1 - x - y) / y * Y];
const enXy = ([X, Y, Z]) => ({ x: X / (X + Y + Z), y: Y / (X + Y + Z) });
// LED types des projecteurs de spectacle : couleur et force relative, d'après des fiches de composants (Osram Ostar Stage, Lumileds). Pas une mesure du projecteur.
export const LEDS = {
  R: { nom: 'Rouge', x: .7, y: .299, f: 78 }, G: { nom: 'Vert', x: .17, y: .71, f: 135 }, B: { nom: 'Bleu', x: .152, y: .028, f: 21 },
  W: { nom: 'Blanc', x: .31, y: .32, f: 182 }, H: { nom: 'Blanc chaud', x: .44, y: .403, f: 170 }, A: { nom: 'Ambre', x: .57, y: .42, f: 101 },
  L: { nom: 'Citron', x: .41, y: .55, f: 159 }, M: { nom: 'Menthe', x: .37, y: .46, f: 152 }, C: { nom: 'Cyan', x: .08, y: .5, f: 95 },
};
export const sourcesLed = systeme => [...systeme].map(k => ({ k, nom: LEDS[k].nom, v: xyz(LEDS[k], LEDS[k].f) }));
// Trichromie CMJ : le blanc de la source est découpé en trois bandes, chaque drapeau en retire une.
const cloche = (l, m, a, b) => Math.exp(-.5 * ((l - m) * (l < m ? a : b)) ** 2);
const oeil = l => [1.056 * cloche(l, 599.8, .0264, .0323) + .362 * cloche(l, 442, .0624, .0374) - .065 * cloche(l, 501.1, .049, .0382), .821 * cloche(l, 568.8, .0213, .0247) + .286 * cloche(l, 530.9, .0613, .0322), 1.217 * cloche(l, 437, .0845, .0278) + .681 * cloche(l, 459, .0385, .0725)];
export function sourcesCmj(kelvins = 6500) {
  const bande = (a, b) => { const s = [0, 0, 0]; for (let l = a; l < b; l += 5) { const p = (l / 560) ** -5 / (Math.exp(1.4388e7 / (l * kelvins)) - 1); oeil(l).forEach((c, i) => s[i] += c * p); } return s; };
  return [['C', 'Cyan', 590, 705], ['M', 'Magenta', 490, 590], ['J', 'Jaune', 400, 490]].map(([k, nom, a, b]) => ({ k, nom, v: bande(a, b), retire: true }));
}
const somme = (S, d) => S.reduce((t, s, i) => t.map((v, j) => v + s.v[j] * d[i]), [0, 0, 0]);
export const melange = (sources, d) => { const t = somme(sources, d); return t[1] > 1e-9 ? { ...enXy(t), Y: t[1] } : null; };
// Le mélange le plus lumineux qui donne exactement la couleur voulue, ou null s'il n'existe pas.
// À l'optimum, deux sources au plus sont entre 0 et 100 % : on essaie toutes les combinaisons.
function exact(S, { x, y }) {
  const A = S.map(s => [s.v[0] - x / y * s.v[1], s.v[2] - (1 - x - y) / y * s.v[1]]), n = S.length; let mieux = null;
  for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) {
    const D = A[i][0] * A[j][1] - A[j][0] * A[i][1]; if (Math.abs(D) < 1e-12) continue;
    for (let m = 1; m < 1 << n; m++) {
      if (m >> i & 1 || m >> j & 1) continue;
      let p = 0, q = 0, Y = 0; for (let k = 0; k < n; k++) if (m >> k & 1) { p += A[k][0]; q += A[k][1]; Y += S[k].v[1]; }
      const a = (-p * A[j][1] + q * A[j][0]) / D, b = (-q * A[i][0] + p * A[i][1]) / D;
      if (a < -1e-9 || b < -1e-9 || a > 1 + 1e-9 || b > 1 + 1e-9) continue;
      Y += a * S[i].v[1] + b * S[j].v[1];
      if (!mieux || Y > mieux.Y) mieux = { Y, d: S.map((_, k) => k === i ? Math.max(0, Math.min(1, a)) : k === j ? Math.max(0, Math.min(1, b)) : m >> k & 1) };
    }
  }
  return mieux;
}
// Hors de portée : on s'approche du blanc du projecteur, à teinte égale, jusqu'à la première couleur possible.
export function reproduire(sources, cible) {
  const plein = melange(sources, sources.map(() => 1)), vers = t => ({ x: cible.x + (plein.x - cible.x) * t, y: cible.y + (plein.y - cible.y) * t });
  let r = exact(sources, cible), t = 0;
  if (!r) { let a = 0, b = 1; for (let i = 0; i < 16; i++) { const m = (a + b) / 2; exact(sources, vers(m)) ? b = m : a = m; } t = b; r = exact(sources, vers(t)) || { d: sources.map(() => 1), Y: plein.Y }; }
  const obtenu = melange(sources, r.d);
  return { d: r.d, part: r.Y / plein.Y, ecart: ecartCouleur(cible, obtenu), obtenu };
}
// Distance entre deux couleurs dans le plan u'v', plus proche de l'œil que x, y.
const uv = ({ x, y }) => { const k = -2 * x + 12 * y + 3; return [4 * x / k, 9 * y / k]; };
export const ecartCouleur = (a, b) => { const [u, v] = uv(a), [w, z] = uv(b); return Math.hypot(u - w, v - z); };
export const BLANCS = { halogene: { x: .4234, y: .399 }, jour: { x: .3127, y: .329 } };
// Aperçu à l'écran, une fois l'œil habitué au blanc de la lumière choisie. Un écran ne montre pas les couleurs les plus saturées.
export function apercu(c, blanc) {
  const a = xyz(c, 1), b = xyz(blanc, 1), d = xyz(BLANCS.jour, 1), [X, Y, Z] = a.map((v, i) => v / b[i] * d[i]);
  const l = [3.2406 * X - 1.5372 * Y - .4986 * Z, -.9689 * X + 1.8758 * Y + .0415 * Z, .0557 * X - .204 * Y + 1.057 * Z].map(v => Math.max(0, v)), m = Math.max(...l, 1e-9);
  return '#' + l.map(v => Math.round(255 * (v / m) ** (1 / 2.2)).toString(16).padStart(2, '0')).join('');
}
// Ce que la fiche dit des couleurs du projecteur. Rien de clair : null, l'utilisateur choisit.
export function systemeCouleur(f) {
  const t = (f.src || '').toLowerCase(); if (!t || /^laser rgb/.test(t)) return null;
  if (/halog|e27/.test(t)) return 'GEL';
  const tete = t.split(/\d|, et | et (?:aura|anneau|panneau|led)/)[0], m = tete.match(/\brgb([wal]*)/);
  if (m) { const l = m[1].toUpperCase(), a = { W: /blanc(?! chaud)/, H: /blanc chaud/, A: /ambre/, L: /citron/, M: /menthe/, C: /cyan/ }; return 'RGB' + Object.keys(a).filter(k => l.includes(k) || a[k].test(tete)).join(''); }
  if (/blanc|décharge|phosphore/.test(tete) || /^\d* ?lampes?/.test(t)) return /^(Spot|Wash|Beam|Hybride)$/.test(f.type) ? 'CMJ' : 'GEL';
  return null;
}
