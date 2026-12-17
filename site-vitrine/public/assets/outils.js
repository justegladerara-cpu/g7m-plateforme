// Groupe 7M Services : simulateurs, configurateur de devis et comparateur. Tous les calculs se font dans le navigateur.
(() => {
  document.addEventListener('submit', (e) => { if (e.target.matches('form.sim-f')) e.preventDefault(); });
  // Compteur animé : passe de l'ancienne à la nouvelle valeur quand les deux sont des nombres (format français).
  const nb = (t) => { const m = String(t).match(/^(-?[\d\s\u202f\u00a0]+(?:,\d+)?)(.*)$/); if (!m) return null; const v = parseFloat(m[1].replace(/[\s\u202f\u00a0]/g, '').replace(',', '.')); return isNaN(v) ? null : { v, suf: m[2], dec: (m[1].split(',')[1] || '').length }; };
  function compter(el, ancien, nouveau) {
    const a = nb(ancien), z = nb(nouveau);
    if (reduit || !a || !z || a.suf !== z.suf || Math.abs(z.v - a.v) < 1e-9) { el.textContent = nouveau; return; }
    cancelAnimationFrame(el.g7mRaf); const t0 = performance.now(), D = 520;
    const pas = (t) => { const k = Math.min(1, (t - t0) / D), e = 1 - (1 - k) ** 3, v = a.v + (z.v - a.v) * e; el.textContent = k < 1 ? v.toLocaleString('fr-FR', { minimumFractionDigits: z.dec, maximumFractionDigits: z.dec }) + z.suf : nouveau; if (k < 1) el.g7mRaf = requestAnimationFrame(pas); };
    el.g7mRaf = requestAnimationFrame(pas);
  }
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const nf = new Intl.NumberFormat('fr-FR');
  const n = (v, d = 0) => nf.format(Math.round(v * 10 ** d) / 10 ** d);
  const fcfa = (v) => `${n(v)} FCFA`;
  const toast = (m, t) => (window.G7 && G7.toast ? G7.toast(m, t) : null);
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---------- Dates (UTC, pour éviter les décalages de fuseau) ----------
  const J = 864e5;
  const parse = (s) => { const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s || ''); return m ? Date.UTC(+m[1], m[2] - 1, +m[3]) : NaN; };
  const iso = (t) => new Date(t).toISOString().slice(0, 10);
  const dfr = (t) => new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const jour = (t) => new Date(t).getUTCDay(); // 0 dimanche
  const paques = (y) => { const a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4, f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30, i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), mo = Math.floor((h + l - 7 * m + 114) / 31), da = ((h + l - 7 * m + 114) % 31) + 1; return Date.UTC(y, mo - 1, da); };
  const feriesAnnee = (y) => { const p = paques(y); return [[Date.UTC(y, 0, 1), 'Jour de l\'an'], [p + J, 'Lundi de Pâques'], [Date.UTC(y, 4, 1), 'Fête du travail'], [p + 39 * J, 'Ascension'], [p + 50 * J, 'Lundi de Pentecôte'], [Date.UTC(y, 5, 10), 'Fête de la réconciliation'], [Date.UTC(y, 7, 15), 'Fête nationale'], [Date.UTC(y, 10, 1), 'Toussaint'], [Date.UTC(y, 10, 28), 'Proclamation de la République'], [Date.UTC(y, 11, 25), 'Noël']]; };
  const ouvre = (t, sem) => { const d = jour(t); return sem === 7 || (sem === 6 ? d !== 0 : d !== 0 && d !== 6); };
  const lundiProchain = () => { const t = new Date(); const u = Date.UTC(t.getFullYear(), t.getMonth(), t.getDate()); return u + (((8 - jour(u)) % 7) || 7) * J; };

  // ---------- Graphiques SVG légers (aucune bibliothèque) ----------
  const C = { navy: '#09335b', or: '#fe4f00', bleu: '#2f6fae', gris: '#c7d2df', vert: '#1f8a5b', ciel: '#7fb2e5' };
  const svg = (w, h, inner, label) => `<svg viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(label)}" preserveAspectRatio="xMidYMid meet">${inner}</svg>`;
  const anim = reduit ? '' : ' class="gr"';
  function barres(el, series, { titre = '', fmt = n } = {}) {
    const W = 520, H = 230, pad = 40, max = Math.max(1, ...series.map((s) => s.parts.reduce((a, p) => a + p.v, 0)));
    const bw = Math.min(110, (W - pad * 2) / series.length - 30);
    let x = pad + 20, g = '';
    series.forEach((s) => {
      let y = H - 40;
      s.parts.forEach((p) => { const h = (p.v / max) * (H - 80); y -= h; g += `<rect${anim} x="${x}" y="${y}" width="${bw}" height="${Math.max(0, h)}" rx="3" fill="${p.c}"><title>${esc(p.l)} : ${esc(fmt(p.v))}</title></rect>`; });
      const tot = s.parts.reduce((a, p) => a + p.v, 0);
      g += `<text x="${x + bw / 2}" y="${y - 8}" text-anchor="middle" class="t-v">${esc(fmt(tot))}</text><text x="${x + bw / 2}" y="${H - 18}" text-anchor="middle" class="t-l">${esc(s.l)}</text>`;
      x += bw + 60;
    });
    const leg = [...new Map(series.flatMap((s) => s.parts.map((p) => [p.l, p.c]))).entries()];
    el.innerHTML = (titre ? `<p class="ch-t">${esc(titre)}</p>` : '') + svg(W, H, `<line x1="${pad}" x2="${W - pad}" y1="${H - 40}" y2="${H - 40}" stroke="${C.gris}"/>${g}`, titre) + `<ul class="leg">${leg.map(([l, c]) => `<li><i><svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><rect width="10" height="10" rx="3" fill="${c}"/></svg></i>${esc(l)}</li>`).join('')}</ul>`;
  }
  function courbe(el, lignes, { titre = '', fmt = n, xl = (i) => i } = {}) {
    const W = 520, H = 220, pl = 12, pr = 12, pt = 16, pb = 34;
    const nb = Math.max(...lignes.map((l) => l.v.length)), max = Math.max(1, ...lignes.flatMap((l) => l.v));
    const X = (i) => pl + (nb <= 1 ? 0 : (i / (nb - 1)) * (W - pl - pr)), Y = (v) => pt + (1 - v / max) * (H - pt - pb);
    let g = [0.25, 0.5, 0.75, 1].map((k) => `<line x1="${pl}" x2="${W - pr}" y1="${Y(max * k)}" y2="${Y(max * k)}" stroke="#eef2f7"/>`).join('');
    lignes.forEach((l) => { g += `<polyline${anim} fill="none" stroke="${l.c}" stroke-width="3" stroke-linejoin="round" points="${l.v.map((v, i) => `${X(i)},${Y(v)}`).join(' ')}"/>`; const i = l.v.length - 1; g += `<circle cx="${X(i)}" cy="${Y(l.v[i])}" r="4" fill="${l.c}"><title>${esc(l.l)} : ${esc(fmt(l.v[i]))}</title></circle>`; });
    const pas = Math.max(1, Math.ceil(nb / 8));
    for (let i = 0; i < nb; i += pas) g += `<text x="${X(i)}" y="${H - 12}" text-anchor="middle" class="t-l">${esc(xl(i))}</text>`;
    el.innerHTML = (titre ? `<p class="ch-t">${esc(titre)}</p>` : '') + svg(W, H, g, titre) + `<ul class="leg">${lignes.map((l) => `<li><i><svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><rect width="10" height="10" rx="3" fill="${l.c}"/></svg></i>${esc(l.l)}</li>`).join('')}</ul>`;
  }
  function anneau(el, parts, { titre = '' } = {}) {
    const tot = parts.reduce((a, p) => a + p.v, 0) || 1, R = 70, r = 44, cx = 90, cy = 90;
    let a0 = -Math.PI / 2, g = '';
    const pal = [C.navy, C.or, C.bleu, C.vert, C.ciel, '#8a5cd1', '#d1a23a', '#5a6b7d'];
    parts.forEach((p, i) => {
      const a1 = a0 + (p.v / tot) * Math.PI * 2 - 1e-6, big = a1 - a0 > Math.PI ? 1 : 0;
      const P = (a, rr) => `${cx + rr * Math.cos(a)},${cy + rr * Math.sin(a)}`;
      g += `<path d="M${P(a0, R)} A${R},${R} 0 ${big} 1 ${P(a1, R)} L${P(a1, r)} A${r},${r} 0 ${big} 0 ${P(a0, r)}Z" fill="${pal[i % pal.length]}"><title>${esc(p.l)} : ${p.v}</title></path>`;
      a0 = a1;
    });
    g += `<text x="${cx}" y="${cy + 6}" text-anchor="middle" class="t-big">${n(tot)}</text>`;
    el.innerHTML = (titre ? `<p class="ch-t">${esc(titre)}</p>` : '') + `<div class="donut">${svg(180, 180, g, titre)}<ul class="leg col">${parts.map((p, i) => `<li><i><svg viewBox="0 0 10 10" width="10" height="10" aria-hidden="true"><rect width="10" height="10" rx="3" fill="${pal[i % pal.length]}"/></svg></i>${esc(p.l)} <b>${p.v}</b></li>`).join('')}</ul></div>`;
  }
  // Planning : une ligne par équipe, un rectangle par période travaillée.
  function gantt(el, rangees, nbJours, { titre = '', debut = null } = {}) {
    const W = 560, lh = 26, pl = 92, H = rangees.length * lh + 36, dx = (W - pl - 8) / nbJours;
    let g = '';
    rangees.forEach((r, i) => {
      const y = 8 + i * lh;
      g += `<text x="0" y="${y + 16}" class="t-l">${esc(r.l)}</text><rect x="${pl}" y="${y + 3}" width="${W - pl - 8}" height="${lh - 8}" rx="4" fill="#eef2f7"/>`;
      let s = -1;
      for (let d = 0; d <= nbJours; d++) {
        const on = d < nbJours && r.on(d);
        if (on && s < 0) s = d;
        if (!on && s >= 0) { g += `<rect${anim} x="${pl + s * dx}" y="${y + 3}" width="${Math.max(1, (d - s) * dx - 1)}" height="${lh - 8}" rx="4" fill="${r.c}"><title>${esc(r.l)} : jours ${s + 1} à ${d}</title></rect>`; s = -1; }
      }
    });
    const pas = nbJours > 120 ? 30 : 7;
    for (let d = 0; d < nbJours; d += pas) g += `<text x="${pl + d * dx}" y="${H - 6}" class="t-l">${debut ? new Date(debut + d * J).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', timeZone: 'UTC' }) : `S${d / 7 + 1}`}</text>`;
    el.innerHTML = (titre ? `<p class="ch-t">${esc(titre)}</p>` : '') + svg(W, H, g, titre);
  }

  // ---------- Grille tarifaire publiée (facultative) ----------
  let tarifs = null;
  const chargerTarifs = fetch('/api/tarifs').then((r) => r.json()).then((d) => { tarifs = d.publie ? d : null; }).catch(() => {});

  // ---------- Cadre commun des simulateurs ----------
  function simulateur(root, calcul) {
    const f = $('.sim-f', root), res = $('.res', root);
    const msg = $('#simulation-message'), outil = $('#simulation-outil');
    let modifie = false;
    if (msg) msg.addEventListener('input', () => { modifie = true; });
    if (outil) { outil.value = $('h1').textContent.trim(); outil.readOnly = true; }
    const val = (k) => { const el = f.elements[k]; if (!el) return ''; if (el instanceof RadioNodeList) return el.value; if (el.type === 'checkbox') return el.checked; return el.value; };
    let synth = [];
    const maj = () => {
      $$('input[type=range]', f).forEach((r) => { const o = $(`output[for="${r.id}"]`, f); if (o) o.textContent = `${n(+r.value)}${o.dataset.unit ? ' ' + o.dataset.unit : ''}`; r.style.setProperty('--p', `${((r.value - r.min) / (r.max - r.min)) * 100}%`); });
      const out = calcul(val, f, root) || {};
      for (const [k, v] of Object.entries(out.kpis || {})) { const b = $(`[data-k="${k}"]`, res); if (b && b.textContent !== String(v)) { compter(b, b.textContent, String(v)); if (!reduit) { b.classList.remove('pulse'); void b.offsetWidth; b.classList.add('pulse'); } } }
      synth = out.synth || [];
      $('.synth', res).innerHTML = synth.map(([k, v]) => `<li><span>${esc(k)}</span><b>${esc(v)}</b></li>`).join('');
      if (msg && !modifie) msg.value = [`${$('h1').textContent.trim()}`, ...synth.map(([k, v]) => `${k} : ${v}`)].join('\n');
    };
    f.addEventListener('input', maj); f.addEventListener('change', maj);
    root.addEventListener('click', async (e) => {
      const b = e.target.closest('[data-act]'); if (!b) return;
      if (b.dataset.act === 'copier') { try { await navigator.clipboard.writeText(synth.map(([k, v]) => `${k} : ${v}`).join('\n')); toast('Synthèse copiée', 'ok'); } catch { toast('Copie impossible sur cet appareil', 'err'); } }
      if (b.dataset.act === 'imprimer') print();
    });
    maj();
    return maj;
  }

  // ---------- A. Mise à disposition ----------
  const madRoot = $('[data-outil="mad"]');
  if (madRoot) {
    const f = $('.sim-f', madRoot);
    const d0 = lundiProchain(); f.elements.debut.value = iso(d0); f.elements.fin.value = iso(d0 + 27 * J);
    const maj = simulateur(madRoot, (v, f, root) => {
      const ef = +v('effectif'), h = +v('heures'), r = v('rythme'), deb = parse(v('debut')), fin = parse(v('fin'));
      const ok = deb && fin && fin >= deb, jours = ok ? Math.round((fin - deb) / J) + 1 : 0;
      const rot = r.includes('/') ? +r.split('/')[0] : 0;
      const sem = rot ? 7 : r === '7' ? 7 : +r;
      let siteJours = 0; for (let t = deb; ok && t <= fin; t += J) if (ouvre(t, sem)) siteJours++;
      const mobiliser = rot ? ef * 2 : r === '7' ? Math.ceil(ef * 7 / 6) : ef;
      const hj = ef * siteJours, heures = hj * h;
      if (ok) gantt($('[data-chart="planning"]', root), rot ? [{ l: 'Équipe A', c: C.navy, on: (d) => Math.floor(d / rot) % 2 === 0 }, { l: 'Équipe B', c: C.or, on: (d) => Math.floor(d / rot) % 2 === 1 }] : [{ l: `${ef} agent${ef > 1 ? 's' : ''}`, c: C.navy, on: (d) => ouvre(deb + d * J, sem) }], jours, { titre: 'Présence sur site', debut: deb });
      else $('[data-chart="planning"]', root).innerHTML = '<p class="muted">Choisissez une date de fin postérieure au début.</p>';
      const est = $('.estim', root), ligne = tarifs && tarifs.lignes.find((l) => l.metier.toLowerCase() === v('metier').toLowerCase());
      let estTxt = '';
      if (ligne && ok) { const total = ligne.tarif * (tarifs.unite === 'heure' ? heures : hj); estTxt = fcfa(total); est.innerHTML = `<b>Estimation indicative : ${fcfa(total)} HT</b><small>Selon la grille tarifaire en vigueur (${fcfa(ligne.tarif)} par ${tarifs.unite} et par agent). ${esc(tarifs.note || '')} Le montant définitif figure dans le devis.</small>`; est.hidden = false; }
      else est.hidden = true;
      return {
        kpis: { mobiliser: n(mobiliser), jours: n(jours), hj: n(hj), heures: n(heures) },
        synth: [['Métier', v('metier')], ['Agents sur site', `${ef}`], ['Agents à mobiliser', `${mobiliser}${rot ? ` (rotation ${r})` : ''}`], ['Période', ok ? `du ${dfr(deb)} au ${dfr(fin)} (${jours} jours)` : 'à préciser'], ['Type', v('type')], ['Environnement', v('env')], ['Rythme', $(`#o-rythme option[value="${r}"]`).textContent], ['Heures par jour', `${h} h`], ['Hommes-jours sur site', n(hj)], ['Heures travaillées', n(heures)], ...(estTxt ? [['Estimation indicative', estTxt + ' HT']] : []), ...(v('notes').trim() ? [['Précisions', v('notes').trim()]] : [])],
      };
    });
    chargerTarifs.then(maj);
  }

  // ---------- B. Planification des effectifs ----------
  const planRoot = $('[data-outil="plan"]');
  if (planRoot) simulateur(planRoot, (v, f, root) => {
    const postes = +v('postes'), couv = +v('couverture'), poste = +v('poste'), jours = +v('jours'), reg = v('regime'), jag = +v('jagent'), res = +v('reserve');
    const equipes = Math.ceil(couv / poste), rot = reg === 'hebdo' ? 0 : +reg;
    const facteur = rot ? 2 : jours / jag;
    const base = postes * equipes * facteur, total = Math.ceil(base * (1 + res / 100));
    $$('[name=jagent]', f).forEach((x) => { x.disabled = !!rot; }); f.querySelector('[name=jagent]').closest('fieldset').classList.toggle('off', !!rot);
    const hsem = rot ? poste * 7 : poste * Math.min(jag, jours);
    const rangees = [];
    const nomsEq = equipes === 1 ? [''] : equipes === 2 ? [' jour', ' nuit'] : Array.from({ length: equipes }, (_, i) => ` ${i + 1}`);
    if (rot) ['A', 'B'].forEach((g, k) => nomsEq.forEach((e, i) => rangees.push({ l: `Équipe ${g}${e}`, c: [C.navy, C.or, C.bleu][i % 3], on: (d) => Math.floor(d / rot) % 2 === k && (jours === 7 || d % 7 < jours) })));
    else nomsEq.forEach((e, i) => rangees.push({ l: `Poste${e}`, c: [C.navy, C.or, C.bleu][i % 3], on: (d) => d % 7 < jours }));
    gantt($('[data-chart="gantt"]', root), rangees, 56, { titre: 'Couverture sur 8 semaines' });
    $('.formule', root).textContent = `${postes} poste${postes > 1 ? 's' : ''} × ${equipes} équipe${equipes > 1 ? 's' : ''} par jour × ${rot ? `2 (rotation ${rot}/${rot})` : `${jours}/${jag} (jours couverts / jours travaillés par agent)`} = ${n(base, 2)} ; + ${res} % de réserve = ${n(base * (1 + res / 100), 2)}, arrondi à ${total}.`;
    return {
      kpis: { total: n(total), equipes: n(equipes), base: n(Math.ceil(base)), hsem: `${n(hsem)} h` },
      synth: [['Postes à tenir', `${postes}`], ['Couverture', `${couv} h par jour, ${jours} jours sur 7`], ['Durée d\'un poste', `${poste} h`], ['Régime', rot ? `rotation ${rot}/${rot}` : `semaine classique, ${jag} jours par agent`], ['Équipes par jour', `${equipes}`], ['Réserve', `${res} %`], ['Agents nécessaires', `${total}`]],
    };
  });

  // ---------- C. Coûts RH ----------
  const coutRoot = $('[data-outil="couts"]');
  if (coutRoot) simulateur(coutRoot, (v, f, root) => {
    const ef = +v('effectif'), mois = +v('mois'), brut = Math.max(0, +v('brut') || 0), auto = v('cnss') === 'auto';
    f.elements.taux.closest('.ctl').classList.toggle('off', auto); f.elements.taux.disabled = auto;
    const cotis = auto ? 0.08 * Math.min(brut, 1200000) + (0.1003 + 0.0225) * Math.min(brut, 600000) : brut * (+v('taux') || 0) / 100;
    const autres = brut * (+v('autres') || 0) / 100, gestion = +v('gestion') || 0, equip = +v('equip') || 0, abs = (+v('absent') || 0) / 100, recrut = +v('recrut') || 0;
    const mensuel = brut + cotis + autres + gestion + equip + (brut + cotis + autres) * abs;
    const interne = ef * (mensuel * mois + recrut);
    const tarif = +v('tarif') || 0, mad = tarif * ef * mois;
    barres($('[data-chart="barres"]', root), [
      { l: 'Interne', parts: [{ l: 'Salaires bruts', v: ef * brut * mois, c: C.navy }, { l: 'Charges et taxes', v: ef * (cotis + autres) * mois, c: C.bleu }, { l: 'Gestion, équipements, absences', v: ef * (gestion + equip + (brut + cotis + autres) * abs) * mois, c: C.ciel }, { l: 'Recrutement', v: ef * recrut, c: C.gris }] },
      ...(tarif ? [{ l: 'Mise à disposition', parts: [{ l: 'Facture mise à disposition', v: mad, c: C.or }] }] : []),
    ], { titre: `Coût total sur ${mois} mois`, fmt: fcfa });
    courbe($('[data-chart="courbe"]', root), [{ l: 'Interne', c: C.navy, v: Array.from({ length: mois + 1 }, (_, i) => i ? ef * (recrut + mensuel * i) : 0) }, ...(tarif ? [{ l: 'Mise à disposition', c: C.or, v: Array.from({ length: mois + 1 }, (_, i) => tarif * ef * i) }] : [])], { titre: 'Coûts cumulés', fmt: fcfa, xl: (i) => `M${i}` });
    const ecart = tarif ? interne - mad : 0;
    const ecTxt = !tarif ? 'Saisissez un tarif' : ecart === 0 ? 'Identiques' : `${fcfa(Math.abs(ecart))} ${ecart > 0 ? 'de moins en mise à disposition' : 'de moins en interne'}`;
    return {
      kpis: { interne: fcfa(interne), mad: tarif ? fcfa(mad) : '—', ecart: tarif ? fcfa(Math.abs(ecart)) : '—', parmois: fcfa(mensuel + recrut / mois) },
      synth: [['Agents', `${ef}`], ['Durée', `${mois} mois`], ['Salaire brut mensuel', fcfa(brut)], ['Cotisations patronales', `${fcfa(cotis)} par agent et par mois${auto ? ' (barème de référence)' : ''}`], ['Autres charges', fcfa(autres)], ['Coût interne par agent et par mois', fcfa(mensuel)], ['Coût total interne', fcfa(interne)], ['Coût total mise à disposition', tarif ? fcfa(mad) : 'tarif non saisi'], ['Écart', ecTxt]],
    };
  });

  // ---------- D. Besoins en personnel ----------
  const besRoot = $('[data-outil="besoins"]');
  if (besRoot) {
    const box = $('[data-lignes]', besRoot), tpl = $('#t-ligne');
    const ajouter = (m) => { const c = tpl.content.cloneNode(true); if (m) c.querySelector('select').value = m; box.appendChild(c); };
    ajouter('Électricien'); ajouter('Pipefitter');
    const maj = simulateur(besRoot, (v, f, root) => {
      const lignes = $$('.ligne', box).map((l) => ({ m: $('[name=l_metier]', l).value, nb: Math.max(1, +$('[name=l_nb]', l).value || 1), niv: $('[name=l_niv]', l).value }));
      const parM = {}; lignes.forEach((l) => { parM[l.m] = (parM[l.m] || 0) + l.nb; });
      const postes = lignes.reduce((a, l) => a + l.nb, 0), actuel = +v('actuel') || 0;
      anneau($('[data-chart="anneau"]', root), Object.entries(parM).map(([l, x]) => ({ l, v: x })), { titre: 'Répartition par métier' });
      return {
        kpis: { postes: n(postes), metiers: n(Object.keys(parM).length), renfort: actuel ? `${n((postes / actuel) * 100)} %` : '—' },
        synth: [['Secteur', v('secteur')], ['Effectif actuel', n(actuel)], ...lignes.map((l) => [`${l.m}`, `${l.nb} poste${l.nb > 1 ? 's' : ''}, niveau ${l.niv.toLowerCase()}`]), ['Total des postes', n(postes)], ['Durée', v('duree')], ['Lieu', `${v('lieu')}${v('site') ? ', ' + v('site') : ''}`], ['Démarrage', v('debut') ? dfr(parse(v('debut'))) : 'à préciser']],
      };
    });
    besRoot.addEventListener('click', (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.dataset.act === 'ajouter') { ajouter(); $$('.ligne', box).at(-1).querySelector('select').focus(); toast('Métier ajouté', 'ok'); }
      if (b.dataset.act === 'retirer') { if ($$('.ligne', box).length > 1) b.closest('.ligne').remove(); else toast('Gardez au moins un métier', 'info'); }
      if (b.dataset.d) { const i = $('input', b.parentElement); i.value = Math.max(1, Math.min(500, (+i.value || 1) + +b.dataset.d)); }
      maj();
    });
  }

  // ---------- E. Durée de mission ----------
  const durRoot = $('[data-outil="duree"]');
  if (durRoot) {
    const f = $('.sim-f', durRoot);
    const d0 = lundiProchain(); f.elements.debut.value = iso(d0); f.elements.fin.value = iso(Date.UTC(new Date(d0).getUTCFullYear(), new Date(d0).getUTCMonth() + 3, new Date(d0).getUTCDate()) - J);
    const maj = simulateur(durRoot, (v, f, root) => {
      const deb = parse(v('debut')), fin = parse(v('fin')), sem = +v('semaine'), rot = +v('rotation'), fer = v('feries');
      if (!(deb && fin && fin >= deb)) { $('[data-chart="mois"]', root).innerHTML = '<p class="muted">Choisissez une date de fin postérieure au début.</p>'; return { kpis: { cal: '—', ouvres: '—', semaines: '—', cycles: '—' }, synth: [] }; }
      const ans = []; for (let y = new Date(deb).getUTCFullYear(); y <= new Date(fin).getUTCFullYear(); y++) ans.push(...feriesAnnee(y));
      const fset = new Map(ans.map(([t, l]) => [t, l]));
      let cal = 0, ouv = 0; const parMois = new Map(), deduits = [];
      for (let t = deb; t <= fin; t += J) {
        cal++;
        const k = iso(t).slice(0, 7);
        if (!parMois.has(k)) parMois.set(k, 0);
        if (!ouvre(t, sem)) continue;
        if (fer && fset.has(t)) { deduits.push([t, fset.get(t)]); continue; }
        ouv++; parMois.set(k, parMois.get(k) + 1);
      }
      $('.feries', root).innerHTML = deduits.length ? deduits.map(([t, l]) => `<li>${esc(dfr(t))} : ${esc(l)}</li>`).join('') : '<li>Aucun jour férié sur un jour travaillé de la période.</li>';
      const mois = [...parMois.entries()];
      barres($('[data-chart="mois"]', root), mois.slice(0, 14).map(([k, x]) => ({ l: new Date(k + '-01T00:00:00Z').toLocaleDateString('fr-FR', { month: 'short', year: '2-digit', timeZone: 'UTC' }), parts: [{ l: 'Jours travaillés', v: x, c: C.navy }] })), { titre: mois.length > 14 ? 'Jours travaillés par mois (14 premiers mois)' : 'Jours travaillés par mois' });
      const cycles = rot ? cal / (rot * 2) : 0;
      return {
        kpis: { cal: n(cal), ouvres: n(ouv), semaines: n(cal / 7, 1), cycles: rot ? n(cycles, 1) : '—' },
        synth: [['Période', `du ${dfr(deb)} au ${dfr(fin)}`], ['Jours calendaires', n(cal)], ['Semaines', n(cal / 7, 1)], ['Jours travaillés', `${n(ouv)} (${sem === 5 ? 'lundi au vendredi' : sem === 6 ? 'lundi au samedi' : 'tous les jours'})`], ['Jours fériés déduits', fer ? n(deduits.length) : 'non'], ...(rot ? [['Cycles de rotation', `${n(cycles, 1)} cycles ${rot}/${rot}`]] : [])],
      };
    });
    durRoot.addEventListener('click', (e) => {
      const b = e.target.closest('.presets button'); if (!b) return;
      const deb = parse(f.elements.debut.value) || lundiProchain(); f.elements.debut.value = iso(deb);
      const d = new Date(deb);
      f.elements.fin.value = iso(b.dataset.j ? deb + (+b.dataset.j - 1) * J : Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + +b.dataset.m, d.getUTCDate()) - J);
      maj();
    });
  }

  // ---------- F. Maturité numérique ----------
  function radar(el, axes, { titre = '' } = {}) {
    const W = 340, cx = 170, cy = 160, R = 110, n2 = axes.length;
    const P = (i, r) => { const a = -Math.PI / 2 + (i / n2) * Math.PI * 2; return [cx + r * Math.cos(a), cy + r * Math.sin(a)]; };
    let g = [0.25, 0.5, 0.75, 1].map((k) => `<polygon points="${axes.map((_, i) => P(i, R * k).join(',')).join(' ')}" fill="none" stroke="#e3e9f1"/>`).join('');
    axes.forEach((a, i) => { const [x, y] = P(i, R); const [tx, ty] = P(i, R + 22); g += `<line x1="${cx}" y1="${cy}" x2="${x}" y2="${y}" stroke="#e3e9f1"/><text x="${tx}" y="${ty}" text-anchor="middle" class="t-l">${esc(a.c)}</text>`; });
    g += `<polygon${anim} points="${axes.map((a, i) => P(i, R * Math.max(0.04, a.v)).join(',')).join(' ')}" fill="rgba(254,79,0,.22)" stroke="${C.or}" stroke-width="2.5"/>`;
    axes.forEach((a, i) => { const [x, y] = P(i, R * Math.max(0.04, a.v)); g += `<circle cx="${x}" cy="${y}" r="4" fill="${C.or}"><title>${esc(a.l)} : ${Math.round(a.v * 100)} %</title></circle>`; });
    el.innerHTML = (titre ? `<p class="ch-t">${esc(titre)}</p>` : '') + svg(W, 330, g, titre);
  }
  const matRoot = $('[data-outil="maturite"]');
  if (matRoot) {
    const AX = [['gestion', 'Gestion', 'Outils de gestion', [['Solution de gestion intégrée (ERP)', '/services/erp-et-solutions-de-gestion/erp-solution-de-gestion-integree/']]], ['collab', 'Collab.', 'Messagerie et collaboration', [['Microsoft 365', '/services/microsoft-365/integration-microsoft-365/']]], ['donnees', 'Données', 'Données et pilotage', [['Business intelligence', '/services/cloud-et-donnees/business-intelligence-et-big-data/']]], ['securite', 'Sécurité', 'Cybersécurité', [['Audit de sécurité', '/services/cybersecurite/audit-de-securite-informatique/']]], ['infra', 'Infra.', 'Infrastructure', [['Systèmes et réseaux', '/services/systemes-et-reseaux/']]], ['web', 'Web', 'Présence en ligne', [['Création de sites', '/services/agence-web/creation-de-sites-internet/'], ['Réseaux sociaux', '/services/communication-digitale/gestion-des-reseaux-sociaux/']]], ['process', 'Process.', 'Processus', [['Transformation digitale', '/services/services-informatiques/conseil-en-transformation-digitale/']]], ['competences', 'Compét.', 'Compétences', [['Formation aux outils numériques', '/services/formation-professionnelle/formation-aux-outils-numeriques/']]]];
    simulateur(matRoot, (v, f, root) => {
      const axes = AX.map(([k, c, l, liens]) => ({ k, c, l, liens, v: (+v(k) || 0) / 3 }));
      const score = Math.round((axes.reduce((a, x) => a + x.v, 0) / axes.length) * 100);
      const niveau = score < 30 ? 'Débutant' : score < 55 ? 'En progression' : score < 80 ? 'Avancé' : 'Exemplaire';
      const tri = [...axes].sort((a, b) => a.v - b.v), faibles = tri.filter((a) => a.v < 0.67).slice(0, 3);
      radar($('[data-chart="radar"]', root), axes, { titre: 'Votre profil par axe' });
      $('.reco', root).innerHTML = faibles.length ? `<p class="ch-t">Priorités recommandées</p><ol>${faibles.map((a) => `<li><b>${esc(a.l)}</b> (${Math.round(a.v * 100)} %) : ${a.liens.map(([t, h]) => `<a href="${h}">${esc(t)}</a>`).join(', ')}</li>`).join('')}</ol>` : '<p class="ch-t">Votre organisation numérique est solide. Un audit peut confirmer les derniers points d\'amélioration.</p>';
      return { kpis: { score: `${score} %`, niveau, priorite: faibles[0] ? faibles[0].l : 'Aucun' }, synth: [['Score global', `${score} % (${niveau})`], ...axes.map((a) => [a.l, `${Math.round(a.v * 100)} %`]), ['Priorités', faibles.map((a) => a.l).join(', ') || 'aucune']] };
    });
  }

  // ---------- Configurateur de devis ----------
  const cfg = $('[data-cfg]');
  if (cfg) {
    const form = $('form', cfg), etapes = $$('.etape', cfg), pas = $$('.stepper li', cfg), prog = $('.prog', cfg);
    const prev = $('[data-nav="-1"]', cfg), next = $('[data-nav="1"]', cfg);
    let e = 0; const conf = {};
    const choisis = () => $$('[name=cfg_svc]:checked', form).filter((c) => c.closest('[data-svc]'));
    const pre = (new URLSearchParams(location.search).get('s') || '').split(',').filter(Boolean);
    pre.forEach((s) => { const c = $(`[data-slug="${CSS.escape(s)}"]`, form); if (c) c.checked = true; });
    const lire = () => $$('.cfg-conf', form).forEach((b) => { conf[b.dataset.slug] = { q: $('[data-q]', b).value, d: $('[data-d]', b).value, p: $('[data-p]', b).value }; });
    const rendreConf = () => {
      lire();
      $('[data-cfgconf]', form).innerHTML = choisis().map((c) => { const s = c.dataset.slug, v = conf[s] || {}; return `<div class="cfg-conf" data-slug="${esc(s)}"><h3>${esc(c.value)}</h3><div class="three"><div class="ctl"><label>Effectif ou quantité<input type="number" min="1" max="10000" data-q value="${esc(v.q || '')}" placeholder="Exemple : 4"></label></div><div class="ctl"><label>Durée<select data-d>${['', 'Ponctuel (moins d\'une semaine)', 'Quelques semaines', '1 à 3 mois', '3 à 12 mois', 'Plus d\'un an', 'À définir'].map((o) => `<option${o === v.d ? ' selected' : ''} value="${esc(o)}">${esc(o || 'Choisir…')}</option>`).join('')}</select></label></div><div class="ctl"><label>Précisions<input data-p maxlength="300" value="${esc(v.p || '')}" placeholder="Qualifications, références…"></label></div></div></div>`; }).join('');
    };
    const val = (n) => { const el = form.elements[n]; return el ? (el instanceof RadioNodeList ? el.value : el.value).trim() : ''; };
    const composer = () => {
      lire();
      const c = choisis();
      form.elements.service.value = c.map((x) => x.value).join(', ').slice(0, 3900);
      const lignes = c.map((x) => { const v = conf[x.dataset.slug] || {}; return `- ${x.value}${v.q ? ` : ${v.q}` : ''}${v.d ? `, ${v.d.toLowerCase()}` : ''}${v.p ? ` (${v.p})` : ''}`; });
      form.elements.message.value = ['Demande créée avec le configurateur de devis.', '', 'Prestations :', ...lignes, '', `Lieu : ${val('lieu')}${val('site') ? ', ' + val('site') : ''}`, `Démarrage souhaité : ${val('date_debut') || 'à préciser'}`, `Urgence : ${val('cfg_urg')}`, ...(val('cfg_notes') ? ['', `Contraintes : ${val('cfg_notes')}`] : [])].join('\n').slice(0, 3990);
      return lignes;
    };
    const verifierCoord = () => {
      let ok = true;
      $$('[data-e="3"] .f input:not([type=file])', form).forEach((i) => {
        const v = i.value.trim(); let t = '';
        if (i.required && !v) t = 'Ce champ est obligatoire.';
        else if (v && i.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) t = 'Adresse e-mail non valide.';
        else if (v && i.type === 'tel' && v.replace(/\D/g, '').length < 8) t = 'Numéro de téléphone incomplet.';
        i.closest('.f').classList.toggle('bad', !!t); $('.err', i.closest('.f')).textContent = t; if (t && ok) { i.focus(); ok = false; }
      });
      return ok;
    };
    const aller = (k) => {
      if (k > e) {
        if (e === 0 && !choisis().length) { $('[data-err="0"]', form).textContent = 'Sélectionnez au moins une prestation.'; toast('Sélectionnez au moins une prestation', 'err'); return; }
        if (e === 3 && !verifierCoord()) return;
      }
      $('[data-err="0"]', form).textContent = '';
      if (k === 1) rendreConf();
      if (k === 4) {
        const lignes = composer();
        $('[data-recap]', form).innerHTML = `<dl class="kv">${[['Prestations', lignes.map((l) => l.slice(2)).join('<br>'), 0], ['Lieu', esc(`${val('lieu')}${val('site') ? ', ' + val('site') : ''}`), 2], ['Démarrage', esc(val('date_debut') || 'à préciser'), 2], ['Urgence', esc(val('cfg_urg')), 2], ['Contraintes', esc(val('cfg_notes') || '—'), 2], ['Entreprise', esc(val('societe')), 3], ['Contact', esc(`${val('nom')}${val('fonction') ? ', ' + val('fonction') : ''}`), 3], ['Téléphone', esc(val('tel')), 3], ['E-mail', esc(val('email')), 3], ['Documents', esc([...form.elements.fichiers.files].map((x) => x.name).join(', ') || 'aucun'), 3]].map(([t, d, s]) => `<div><dt>${t}</dt><dd>${t === 'Prestations' ? lignes.map((l) => esc(l.slice(2))).join('<br>') : d}</dd><button type="button" class="lk" data-go="${s}">Modifier</button></div>`).join('')}</dl>`;
      }
      const sens = k > e ? 'av' : 'ar';
      const swap = () => { e = k; etapes.forEach((x, i) => { x.hidden = i !== e; x.classList.toggle(sens, i === e); }); pas.forEach((p, i) => { p.classList.toggle('done', i < e); if (i === e) p.setAttribute('aria-current', 'step'); else p.removeAttribute('aria-current'); }); prev.hidden = e === 0; next.hidden = e === 4; const pc = ((e + 1) / 5) * 100; $('i', prog).style.width = pc + '%'; prog.setAttribute('aria-valuenow', pc); };
      if (document.startViewTransition && !reduit) document.startViewTransition(swap); else swap();
      cfg.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'start' });
      const h = $('h2', etapes[k]); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    };
    prev.onclick = () => aller(e - 1); next.onclick = () => aller(e + 1);
    cfg.addEventListener('click', (ev) => { const g = ev.target.closest('[data-go]'); if (g) aller(+g.dataset.go); const s = ev.target.closest('.stepper li'); if (s && +s.dataset.i < e) aller(+s.dataset.i); });
    // Entrée ne doit pas envoyer avant le récapitulatif : écouteur en phase de capture, avant celui de l'envoi.
    cfg.addEventListener('submit', (ev) => { if (e < 4) { ev.preventDefault(); ev.stopImmediatePropagation(); aller(e + 1); } else composer(); }, true);
    form.addEventListener('input', () => { if (e >= 1) composer(); });
    $('[data-cfgq]', form).addEventListener('input', (ev) => {
      const q = ev.target.value.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
      $$('.cfg-c', form).forEach((c) => { c.hidden = q && !c.textContent.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().includes(q); });
      $$('.cfg-fam', form).forEach((fm) => { fm.hidden = !$$('.cfg-c', fm).some((c) => !c.hidden); });
    });
    form.addEventListener('change', (ev) => { if (ev.target.name === 'cfg_svc') { const k = choisis().length; next.innerHTML = `Continuer${k ? ` (${k})` : ''} <svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M5 12h14M13 6l6 6-6 6"/></svg>`; } });
  }

  // ---------- Comparateur ----------
  const cmp = $('[data-cmp]');
  if (cmp) {
    const sels = $$('[data-cmpsel]', cmp), out = $('[data-cmpt]', cmp), lien = $('[data-cmpcfg]', cmp);
    const pre = (new URLSearchParams(location.search).get('s') || '').split(',').filter(Boolean);
    sels.forEach((s, i) => { if (pre[i] && $(`option[value="${CSS.escape(pre[i])}"]`, s)) s.value = pre[i]; });
    const LIGNES = [['court', 'En bref'], ['inclus', 'Ce qui est inclus'], ['modalites', 'Modalités'], ['objectifs', 'Objectifs'], ['secteurs', 'Secteurs'], ['avantages', 'Avantages']];
    const rendre = () => {
      const ids = [...new Set(sels.map((s) => s.value).filter(Boolean))];
      const fiches = ids.map((id) => $(`template[data-fiche="${CSS.escape(id)}"]`, cmp)).filter(Boolean);
      history.replaceState(null, '', ids.length ? `?s=${ids.join(',')}` : location.pathname);
      lien.href = `/entreprises/configurateur/${ids.length ? `?s=${ids.join(',')}` : ''}`;
      if (fiches.length < 2) { out.innerHTML = '<p class="muted center">Sélectionnez au moins deux prestations pour afficher la comparaison.</p>'; return; }
      const part = (t, r) => { const x = t.content.querySelector(`[data-r="${r}"]`); return x ? x.outerHTML : ''; };
      out.innerHTML = `<div class="tbl-w" tabindex="0" role="region" aria-label="Tableau de comparaison"><table class="cmp-tab"><thead><tr><th scope="col"><span class="sr">Critère</span></th>${fiches.map((t) => `<th scope="col"><small>${esc(t.dataset.famille)}</small><a href="${esc(t.dataset.url)}">${esc(t.dataset.titre)}</a></th>`).join('')}</tr></thead><tbody>${LIGNES.map(([r, l]) => `<tr><th scope="row">${l}</th>${fiches.map((t) => `<td>${part(t, r)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
    };
    sels.forEach((s) => s.addEventListener('change', rendre));
    rendre();
  }
})();
