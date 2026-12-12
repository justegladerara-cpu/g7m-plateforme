// Graphiques SVG sans bibliothèque externe : barres groupées, courbe, barres horizontales.
// Couleurs des séries validées pour le daltonisme : bleu G7M clair et orange G7M.
import { esc, nb, fcfa } from './ui.js';

export const C_ENTREES = '#3A6BC0';
export const C_SORTIES = '#F36B12';
const C_LIGNE = '#13305F';

function echelle(max) {
  if (max <= 0) return { max: 1, pas: [0] };
  const p = 10 ** Math.floor(Math.log10(max));
  const m = [1, 2, 2.5, 5, 10].map((k) => k * p).find((v) => v * 4 >= max) || p * 10;
  return { max: m * 4, pas: [0, m, 2 * m, 3 * m, 4 * m] };
}
const court = (v) => (Math.abs(v) >= 1e6 ? `${nb(v / 1e6 * 10) / 10} M` : Math.abs(v) >= 1e3 ? `${nb(v / 1e3)} k` : nb(v));

function infobulle(conteneur) {
  let t = conteneur.querySelector('.infobulle');
  if (!t) { t = document.createElement('div'); t.className = 'infobulle'; t.setAttribute('role', 'status'); conteneur.append(t); }
  return {
    montrer(x, y, titre, lignes) {
      t.replaceChildren();
      const h = document.createElement('div'); h.className = 'ib-titre'; h.textContent = titre; t.append(h);
      for (const [nom, val, coul] of lignes) {
        const r = document.createElement('div'); r.className = 'ib-ligne';
        const k = document.createElement('span'); k.className = 'ib-cle'; k.style.background = coul;
        const v = document.createElement('b'); v.textContent = val;
        const n = document.createElement('span'); n.textContent = nom;
        r.append(k, v, n); t.append(r);
      }
      t.classList.add('on');
      const w = conteneur.clientWidth;
      t.style.left = `${Math.min(Math.max(x - t.offsetWidth / 2, 0), w - t.offsetWidth)}px`;
      t.style.top = `${Math.max(y - t.offsetHeight - 10, 0)}px`;
    },
    cacher() { t.classList.remove('on'); },
  };
}

// Barres groupées entrées / sorties. points : [{ etiquette, e, s }]
export function barresGroupees(z, points, { titreBulle = (p) => p.etiquette } = {}) {
  const W = Math.max(z.clientWidth, 300), H = 240, g = 48, d = 8, h = 22, b = 26;
  const { max, pas } = echelle(Math.max(...points.flatMap((p) => [p.e, p.s]), 0));
  const lw = (W - g - d) / points.length;
  const bw = Math.max(2, Math.min(18, (lw - 6) / 2 - 1));
  const y = (v) => h + (H - h - b) * (1 - v / max);
  const chaque = Math.ceil(points.length / Math.floor((W - g) / 52));
  let s = `<svg viewBox="0 0 ${W} ${H}" class="graph" role="img" aria-label="Entrées et sorties de caisse">`;
  for (const v of pas) s += `<line x1="${g}" x2="${W - d}" y1="${y(v)}" y2="${y(v)}" class="grille"/><text x="${g - 6}" y="${y(v) + 4}" class="axe" text-anchor="end">${court(v)}</text>`;
  points.forEach((p, i) => {
    const cx = g + lw * i + lw / 2;
    for (const [k, coul, dx] of [['e', C_ENTREES, -bw - 1], ['s', C_SORTIES, 1]]) {
      const v = p[k];
      if (v > 0) {
        const yy = Math.min(y(v), H - b - 1), r = Math.min(4, bw / 2, H - b - yy), x0 = cx + dx;
        s += `<path class="barre anim" style="animation-delay:${i * 15}ms" fill="${coul}" d="M${x0},${H - b} V${yy + r} Q${x0},${yy} ${x0 + r},${yy} H${x0 + bw - r} Q${x0 + bw},${yy} ${x0 + bw},${yy + r} V${H - b} Z"/>`;
      }
    }
    if (i % chaque === 0) s += `<text x="${cx}" y="${H - 8}" class="axe" text-anchor="middle">${esc(p.etiquette)}</text>`;
    s += `<rect class="cible" x="${g + lw * i}" y="${h}" width="${lw}" height="${H - h - b}" data-i="${i}" tabindex="0"/>`;
  });
  s += `<line x1="${g}" x2="${W - d}" y1="${H - b}" y2="${H - b}" class="base"/></svg>`;
  z.innerHTML = `<div class="graph-zone">${s}</div>`;
  const ib = infobulle(z.firstChild);
  const montrer = (r) => {
    const p = points[+r.dataset.i];
    const bb = r.getBoundingClientRect(), zb = z.firstChild.getBoundingClientRect();
    z.querySelectorAll('.cible.on').forEach((x) => x.classList.remove('on'));
    r.classList.add('on');
    ib.montrer(bb.left - zb.left + bb.width / 2, bb.top - zb.top + 20, titreBulle(p), [['Entrées', fcfa(p.e), C_ENTREES], ['Sorties', fcfa(p.s), C_SORTIES]]);
  };
  z.querySelectorAll('.cible').forEach((r) => {
    r.addEventListener('pointerenter', () => montrer(r));
    r.addEventListener('focus', () => montrer(r));
    r.addEventListener('pointerleave', () => { r.classList.remove('on'); ib.cacher(); });
    r.addEventListener('blur', () => { r.classList.remove('on'); ib.cacher(); });
  });
}

// Courbe du solde, avec ligne de plafond facultative. points : [{ etiquette, v }]
export function courbe(z, points, { plafond = null, titreBulle = (p) => p.etiquette, nom = 'Solde' } = {}) {
  const W = Math.max(z.clientWidth, 300), H = 220, g = 48, d = 12, h = 22, b = 26;
  const vals = points.map((p) => p.v);
  const { max, pas } = echelle(Math.max(...vals, plafond || 0, 0));
  const min = Math.min(0, ...vals);
  const y = (v) => h + (H - h - b) * (1 - (v - min) / (max - min || 1));
  const x = (i) => g + (points.length > 1 ? (W - g - d) * (i / (points.length - 1)) : (W - g - d) / 2);
  const chaque = Math.ceil(points.length / Math.floor((W - g) / 52));
  let s = `<svg viewBox="0 0 ${W} ${H}" class="graph" role="img" aria-label="${esc(nom)}">`;
  for (const v of pas) s += `<line x1="${g}" x2="${W - d}" y1="${y(v)}" y2="${y(v)}" class="grille"/><text x="${g - 6}" y="${y(v) + 4}" class="axe" text-anchor="end">${court(v)}</text>`;
  if (plafond) s += `<line x1="${g}" x2="${W - d}" y1="${y(plafond)}" y2="${y(plafond)}" class="plafond"/><text x="${W - d}" y="${y(plafond) - 5}" class="axe" text-anchor="end">Plafond ${court(plafond)}</text>`;
  const chemin = points.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.v).toFixed(1)}`).join(' ');
  s += `<path d="${chemin} L${x(points.length - 1)},${H - b} L${x(0)},${H - b} Z" class="aire"/><path d="${chemin}" class="ligne anim-ligne" stroke="${C_LIGNE}"/>`;
  points.forEach((p, i) => { if (i % chaque === 0) s += `<text x="${x(i)}" y="${H - 8}" class="axe" text-anchor="middle">${esc(p.etiquette)}</text>`; });
  s += `<line class="viseur" y1="${h}" y2="${H - b}" x1="0" x2="0"/><circle class="point" r="4.5" cx="0" cy="0"/>`;
  s += `<rect class="survol" x="${g}" y="${h}" width="${W - g - d}" height="${H - h - b}" tabindex="0" aria-label="Survoler pour lire les valeurs"/></svg>`;
  z.innerHTML = `<div class="graph-zone">${s}</div>`;
  const svg = z.querySelector('svg'), ib = infobulle(z.firstChild);
  const vis = svg.querySelector('.viseur'), pt = svg.querySelector('.point');
  const montrer = (i) => {
    const p = points[i];
    vis.setAttribute('x1', x(i)); vis.setAttribute('x2', x(i)); pt.setAttribute('cx', x(i)); pt.setAttribute('cy', y(p.v));
    svg.classList.add('actif');
    const k = svg.getBoundingClientRect().width / W;
    ib.montrer(x(i) * k, y(p.v) * k, titreBulle(p), [[nom, fcfa(p.v), C_LIGNE]]);
  };
  let courant = points.length - 1;
  const zone = svg.querySelector('.survol');
  zone.addEventListener('pointermove', (e) => {
    const r = svg.getBoundingClientRect();
    const px = (e.clientX - r.left) * (W / r.width);
    courant = Math.max(0, Math.min(points.length - 1, Math.round(((px - g) / (W - g - d)) * (points.length - 1))));
    montrer(courant);
  });
  zone.addEventListener('focus', () => montrer(courant));
  zone.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowLeft') montrer((courant = Math.max(0, courant - 1)));
    if (e.key === 'ArrowRight') montrer((courant = Math.min(points.length - 1, courant + 1)));
  });
  const fin = () => { svg.classList.remove('actif'); ib.cacher(); };
  zone.addEventListener('pointerleave', fin); zone.addEventListener('blur', fin);
}

// Barres horizontales (une seule série), étiquettes directes. lignes : [{ etiquette, v, lien }]
export function barresH(z, lignes, { couleur = C_SORTIES, clic } = {}) {
  const max = Math.max(...lignes.map((l) => l.v), 1);
  const total = lignes.reduce((s, l) => s + l.v, 0) || 1;
  z.innerHTML = `<ul class="bh">${lignes.map((l, i) => `<li ${clic ? `class="cliquable" tabindex="0" data-i="${i}"` : ''}>
    <div class="bh-tete"><span class="bh-nom"></span><b>${fcfa(l.v)}</b><small>${Math.round((l.v / total) * 100)} %</small></div>
    <div class="bh-piste"><div class="bh-barre anim-h" style="width:${Math.max(1, (l.v / max) * 100)}%;background:${couleur};animation-delay:${i * 40}ms"></div></div></li>`).join('')}</ul>`;
  z.querySelectorAll('.bh-nom').forEach((el, i) => { el.textContent = lignes[i].etiquette; });
  if (clic) z.querySelectorAll('li[data-i]').forEach((li) => {
    li.onclick = () => clic(lignes[+li.dataset.i]);
    li.onkeydown = (e) => { if (e.key === 'Enter') clic(lignes[+li.dataset.i]); };
  });
}
