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
