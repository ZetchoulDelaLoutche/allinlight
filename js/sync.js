// Catalogue partagé : lecture et écriture de data/catalogue.json dans le dépôt GitHub.
// Chaque modification passe par une file d'attente : rien n'est perdu hors ligne,
// et l'appli n'annonce « synchronisé » que lorsque GitHub a confirmé l'écriture.

const FICHIER = 'data/catalogue.json', P = 'al2.';
export const lire = (k, d) => { try { return JSON.parse(localStorage.getItem(P + k)) ?? d; } catch { return d; } };
export const ecrire = (k, v) => { try { localStorage.setItem(P + k, JSON.stringify(v)); return true; } catch { return false; } };

export const etat = { fiches: [], index: new Map(), message: '', erreur: '', enCours: false, maj: lire('maj', 0) };
let base = lire('catalogue', null), attente = lire('attente', []), jeton = null, prevenir = () => {};
try { jeton = sessionStorage.getItem(P + 'jeton'); } catch {}

export const surChangement = f => prevenir = f;
export const nbAttente = () => attente.length;
export const cleConfiguree = () => !!lire('cle', null);
export const deverrouille = () => !!jeton;

export function depot() {
  const m = location.hostname.match(/^(.+)\.github\.io$/i);
  const auto = m ? { owner: m[1], repo: location.pathname.split('/')[1] || location.hostname } : null;
  return lire('depot', null) || auto;
}

const appliquer = (fiches, ops) => {
  const m = new Map(fiches.map(f => [f.id, f]));
  for (const o of ops) o.fiche ? m.set(o.id, o.fiche) : m.delete(o.id);
  return [...m.values()].sort((a, b) => (a.marque + ' ' + a.modele).localeCompare(b.marque + ' ' + b.modele, 'fr', { numeric: true }));
};
function recalculer() {
  etat.fiches = appliquer(base || [], attente);
  etat.index = new Map(etat.fiches.map(f => [f.id, f]));
  prevenir();
}
function retenir(fiches) { base = fiches; etat.maj = Date.now(); ecrire('catalogue', base); ecrire('maj', etat.maj); }

const valider = o => { if (!o || !Array.isArray(o.fiches)) throw new Error('Le fichier catalogue est illisible.'); return o.fiches; };
const b64 = o => { const b = new TextEncoder().encode(o); let s = ''; for (let i = 0; i < b.length; i += 8192) s += String.fromCharCode(...b.subarray(i, i + 8192)); return btoa(s); };
const deb64 = s => new TextDecoder().decode(Uint8Array.from(atob(s.replace(/\s/g, '')), c => c.charCodeAt(0)));

async function api(methode, corps, cle = jeton, d = depot(), fichier = FICHIER) {
  const url = `https://api.github.com/repos/${encodeURIComponent(d.owner)}/${encodeURIComponent(d.repo)}/contents/${fichier}`;
  const headers = { Accept: 'application/vnd.github+json' };
  if (cle) headers.Authorization = 'Bearer ' + cle;
  const r = await fetch(url, { method: methode, headers, cache: 'no-store', body: corps && JSON.stringify(corps) });
  if (r.ok) return r.json();
  const e = new Error({
    401: 'GitHub refuse la clé : elle est fausse ou expirée. Reconnecte cet appareil dans Réglages.',
    403: 'GitHub refuse l’accès : droit « Contents : Read and write » manquant, ou trop de requêtes. Réessaie plus tard.',
    404: 'Dépôt ou catalogue introuvable : vérifie le nom du dépôt et les droits de la clé.',
  }[r.status] || `GitHub a répondu ${r.status}.`);
  e.status = r.status; throw e;
}

export async function demarrer() {
  // Sans dépôt GitHub (sur le Mac), le fichier du dossier fait foi à chaque ouverture.
  if (!base || !depot()) {
    const r = await fetch(FICHIER, { cache: 'no-cache' }).catch(() => ({ ok: false }));
    if (r.ok) retenir(valider(await r.json()));
    else if (!base) throw new Error('Catalogue introuvable (data/catalogue.json).');
  }
  recalculer();
  synchroniser();
}

// Envoie ce qui attend, sinon récupère la dernière version.
export async function synchroniser() {
  if (etat.enCours) return;
  if (!depot()) { recalculer(); return; }
  etat.enCours = true; etat.erreur = ''; prevenir();
  try {
    if (attente.length && jeton) await envoyer();
    else { const r = await api('GET'); retenir(valider(JSON.parse(deb64(r.content)))); }
  } catch (e) {
    etat.erreur = e.status ? e.message : 'Pas de connexion à GitHub. Tu peux continuer, l’envoi se fera plus tard.';
  }
  etat.enCours = false; recalculer();
  if (attente.length && jeton && !etat.erreur) return synchroniser(); // saisi pendant une lecture
}

// ---------- Photos : un fichier par projecteur, photos/<fiche>.jpg ----------
const cheminPhoto = id => `photos/${id}.jpg`;
const imageEnAttente = id => attente.find(o => o.id === id)?.image;
// Une photo pas encore envoyée s'affiche depuis cet appareil.
export function photo(f) { const i = imageEnAttente(f.id); return i ? 'data:image/jpeg;base64,' + i : /^photos\/[a-z0-9-]+\.jpg(\?v=\d+)?$/.test(f.photo || '') ? f.photo : ''; }
// Juste après l'envoi, le site n'a pas encore la photo : on la lit dans le dépôt.
export function photoSecours(chemin) { const d = depot(); return d ? `https://raw.githubusercontent.com/${encodeURIComponent(d.owner)}/${encodeURIComponent(d.repo)}/HEAD/${chemin}` : ''; }
// image : texte base64 pour ajouter ou remplacer, null pour retirer.
async function envoyerImage({ id, image }) {
  const appel = (m, corps) => api(m, corps, jeton, depot(), cheminPhoto(id));
  const sha = await appel('GET').then(r => r.sha, e => { if (e.status === 404) return undefined; throw e; });
  if (image) await appel('PUT', { message: `Photo : ${id}`, content: image, sha });
  else if (sha) await appel('DELETE', { message: `Photo retirée : ${id}`, sha });
}

async function envoyer() {
  for (let essai = 0; ; essai++) {
    const lot = [...attente];
    const r = await api('GET'); // toujours repartir de la version en ligne : on n'écrase pas l'autre appareil
    const fiches = appliquer(valider(JSON.parse(deb64(r.content))), lot);
    const nom = o => o.fiche ? `${o.fiche.marque} ${o.fiche.modele}` : `suppression ${o.id}`;
    try {
      for (const o of lot) if (o.image !== undefined) await envoyerImage(o);
      await api('PUT', { message: 'Catalogue : ' + lot.map(nom).join(', ').slice(0, 180), content: b64(JSON.stringify({ version: 2, fiches }, null, 0).replace(/\},\{"id"/g, '},\n{"id"')), sha: r.sha });
    } catch (e) {
      if ((e.status === 409 || e.status === 422) && essai < 4) { await new Promise(t => setTimeout(t, 400 * (essai + 1))); continue; }
      throw e;
    }
    attente = attente.filter(o => !lot.includes(o)); ecrire('attente', attente);
    retenir(fiches);
    if (!attente.length) return;
  }
}

export function enregistrer(id, fiche, image = imageEnAttente(id)) {
  const avant = attente;
  attente = attente.filter(o => o.id !== id).concat({ id, fiche, image });
  if (!ecrire('attente', attente) && (attente = avant)) throw new Error('Le navigateur refuse d’enregistrer (stockage plein ou navigation privée).');
  recalculer();
  return synchroniser();
}

// --- Clé GitHub, chiffrée sur l'appareil par le mot de passe choisi ---
async function derive(mdp, sel) {
  const k = await crypto.subtle.importKey('raw', new TextEncoder().encode(mdp), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', salt: sel, iterations: 310000, hash: 'SHA-256' }, k, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}
const txt = u => btoa(String.fromCharCode(...u)), bin = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
const ouvrir = t => { jeton = t; try { sessionStorage.setItem(P + 'jeton', t); } catch {} };

export async function connecter(d, cle, mdp) {
  await api('GET', null, cle, d); // vérifie dépôt et clé avant de retenir quoi que ce soit
  const sel = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, await derive(mdp, sel), new TextEncoder().encode(cle)));
  ecrire('depot', d); ecrire('cle', { sel: txt(sel), iv: txt(iv), ct: txt(ct) }); ouvrir(cle);
  return synchroniser();
}
export async function deverrouiller(mdp) {
  const c = lire('cle');
  try {
    ouvrir(new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv: bin(c.iv) }, await derive(mdp, bin(c.sel)), bin(c.ct))));
  } catch { throw new Error('Mot de passe incorrect.'); }
  return synchroniser();
}
export function verrouiller() { jeton = null; try { sessionStorage.removeItem(P + 'jeton'); } catch {} prevenir(); }
export function deconnecter() { verrouiller(); localStorage.removeItem(P + 'cle'); prevenir(); }

addEventListener('online', synchroniser);
document.addEventListener('visibilitychange', () => { if (!document.hidden && Date.now() - etat.maj > 30000) synchroniser(); });
