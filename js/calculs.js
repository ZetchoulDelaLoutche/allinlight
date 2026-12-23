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
  let univers = show.univers || 1, adresse = 1, canaux = 0;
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

export function materiel(show, index, stock) {
  const tot = new Map();
  for (const p of show.positions) for (const l of p.lignes) tot.set(l.fid, (tot.get(l.fid) || 0) + l.q);
  return [...tot].filter(([, q]) => q > 0).map(([fid, q]) => {
    const sortie = q + Math.ceil(q * show.spare / 100);
    const s = stock[fid];
    return { fid, f: index.get(fid), q, sortie, stock: s, manque: s == null ? null : Math.max(0, sortie - s) };
  });
}

// Compare uniquement les critères connus des deux côtés, et dit combien il y en a.
export function equivalents(ref, fiches) {
  const cles = ['lm', 'kg', 'w', 'zmin', 'zmax'];
  return fiches.filter(f => f.id !== ref.id && f.type === ref.type).map(f => {
    const c = cles.filter(k => ref[k] && f[k]);
    const score = c.reduce((a, k) => a + 1 - Math.abs(f[k] - ref[k]) / Math.max(f[k], ref[k]), 0) / (c.length || 1);
    return { f, score, criteres: c.length };
  }).filter(x => x.criteres >= 2).sort((a, b) => b.criteres - a.criteres || b.score - a.score).slice(0, 8);
}

export const diametre = (distance, angle) => 2 * distance * Math.tan(angle * Math.PI / 360);
export const lux = (candela, distance) => candela / distance ** 2;
export const dip = a => Array.from({ length: 9 }, (_, i) => !!(a >> i & 1)); // interrupteurs 1 à 9
export const undip = t => t.reduce((a, on, i) => a + (on ? 2 ** i : 0), 0);
