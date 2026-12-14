// Lecture d'un fichier Excel (.xlsx) ou CSV dans le navigateur, sans bibliothèque externe.
// Renvoie { entetes, lignes: [{ n, valeurs: { entête: valeur } }] } : n est le numéro de ligne dans le fichier.

// ---------- ZIP (format des fichiers .xlsx) ----------
async function lireZip(octets) {
  const v = new DataView(octets.buffer, octets.byteOffset, octets.byteLength);
  let fin = -1;
  for (let i = octets.length - 22; i >= Math.max(0, octets.length - 65558); i--) if (v.getUint32(i, true) === 0x06054b50) { fin = i; break; }
  if (fin < 0) throw new Error('Fichier Excel illisible (ce n’est pas un fichier .xlsx)');
  const nb = v.getUint16(fin + 10, true);
  let p = v.getUint32(fin + 16, true);
  const fichiers = {};
  const dec = new TextDecoder();
  for (let k = 0; k < nb; k++) {
    if (v.getUint32(p, true) !== 0x02014b50) break;
    const methode = v.getUint16(p + 10, true), taille = v.getUint32(p + 20, true);
    const ln = v.getUint16(p + 28, true), le = v.getUint16(p + 30, true), lc = v.getUint16(p + 32, true), local = v.getUint32(p + 42, true);
    const nom = dec.decode(octets.subarray(p + 46, p + 46 + ln));
    const debut = local + 30 + v.getUint16(local + 26, true) + v.getUint16(local + 28, true);
    fichiers[nom] = { methode, donnees: octets.subarray(debut, debut + taille) };
    p += 46 + ln + le + lc;
  }
  return async (nom) => {
    const f = fichiers[nom];
    if (!f) return null;
    if (f.methode === 0) return dec.decode(f.donnees);
    if (f.methode !== 8) throw new Error('Compression du fichier Excel non prise en charge');
    const flux = new Blob([f.donnees]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
    return new Response(flux).text();
  };
}

const xml = (t) => new DOMParser().parseFromString(t, 'application/xml');
const enfants = (n, nom) => [...n.getElementsByTagName('*')].filter((x) => x.localName === nom);
const colonne = (ref) => { let c = 0; for (const ch of ref.replace(/\d+$/, '')) c = c * 26 + (ch.charCodeAt(0) - 64); return c - 1; };

async function lireXlsx(octets) {
  const lire = await lireZip(octets);
  const partages = [];
  const ss = await lire('xl/sharedStrings.xml');
  if (ss) for (const si of enfants(xml(ss), 'si')) partages.push(enfants(si, 't').filter((t) => t.parentNode.localName !== 'rPh').map((t) => t.textContent).join(''));
  // Première feuille du classeur (ordre du classeur), via les relations.
  const wb = xml(await lire('xl/workbook.xml'));
  const premiere = enfants(wb, 'sheet')[0];
  let chemin = 'xl/worksheets/sheet1.xml';
  const rid = premiere && (premiere.getAttribute('r:id') || [...premiere.attributes].find((a) => a.localName === 'id')?.value);
  const rels = await lire('xl/_rels/workbook.xml.rels');
  if (rid && rels) {
    const rel = enfants(xml(rels), 'Relationship').find((r) => r.getAttribute('Id') === rid);
    if (rel) { const t = rel.getAttribute('Target'); chemin = t.startsWith('/') ? t.slice(1) : 'xl/' + t.replace(/^\.\//, ''); }
  }
  const feuille = await lire(chemin);
  if (!feuille) throw new Error('Feuille de données introuvable dans le fichier Excel');
  const lignes = [];
  for (const row of enfants(xml(feuille), 'row')) {
    const n = Number(row.getAttribute('r')) || lignes.length + 1;
    const cellules = [];
    for (const c of enfants(row, 'c')) {
      const t = c.getAttribute('t'); const vv = enfants(c, 'v')[0]?.textContent;
      let val = '';
      if (t === 's') val = partages[Number(vv)] ?? '';
      else if (t === 'inlineStr') val = enfants(c, 't').map((x) => x.textContent).join('');
      else if (t === 'str' || t === 'e') val = vv ?? '';
      else if (t === 'b') val = vv === '1' ? 'VRAI' : 'FAUX';
      else if (vv !== undefined && vv !== '') val = Number(vv);
      cellules[c.getAttribute('r') ? colonne(c.getAttribute('r')) : cellules.length] = val;
    }
    lignes.push({ n, cellules: Array.from(cellules, (x) => x ?? '') });
  }
  return lignes;
}

// ---------- CSV (séparateur ; , ou tabulation, guillemets) ----------
function lireCsv(texte) {
  texte = texte.replace(/^﻿/, '');
  const premiere = texte.split(/\r?\n/, 1)[0];
  const sep = [';', '\t', ','].map((s) => [s, premiere.split(s).length]).sort((x, y) => y[1] - x[1])[0][0];
  const lignes = []; let cell = '', row = [], guill = false, n = 1;
  for (let i = 0; i < texte.length; i++) {
    const ch = texte[i];
    if (guill) { if (ch === '"') { if (texte[i + 1] === '"') { cell += '"'; i++; } else guill = false; } else { if (ch === '\n') n++; cell += ch; } continue; }
    if (ch === '"') guill = true;
    else if (ch === sep) { row.push(cell); cell = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && texte[i + 1] === '\n') i++; row.push(cell); lignes.push({ n, cellules: row }); row = []; cell = ''; n++; }
    else cell += ch;
  }
  if (cell !== '' || row.length) { row.push(cell); lignes.push({ n, cellules: row }); }
  return lignes;
}

export async function lireTableur(fichier) {
  if (fichier.size > 8 * 1024 * 1024) throw new Error('Fichier trop lourd (8 Mo au maximum)');
  const octets = new Uint8Array(await fichier.arrayBuffer());
  let brutes;
  if (octets[0] === 0x50 && octets[1] === 0x4b) brutes = await lireXlsx(octets);
  else if (/\.xls$/i.test(fichier.name)) throw new Error('Ancien format Excel (.xls) : enregistrez le fichier au format .xlsx ou CSV, puis réessayez');
  else {
    let texte;
    try { texte = new TextDecoder('utf-8', { fatal: true }).decode(octets); } catch { texte = new TextDecoder('windows-1252').decode(octets); }
    brutes = lireCsv(texte);
  }
  const vide = (r) => r.cellules.every((x) => String(x ?? '').trim() === '');
  const i0 = brutes.findIndex((r) => !vide(r));
  if (i0 < 0) throw new Error('Le fichier est vide');
  const entetes = brutes[i0].cellules.map((x) => String(x ?? '').trim());
  const lignes = brutes.slice(i0 + 1).filter((r) => !vide(r)).map((r) => ({ n: r.n, valeurs: Object.fromEntries(entetes.map((e, i) => [e, r.cellules[i] ?? '']).filter(([e]) => e)) }));
  return { entetes, lignes };
}
