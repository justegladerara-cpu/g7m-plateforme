// Groupe 7M Services : couche « application » commune à toutes les pages.
// Notifications, recherche globale (Ctrl + K), assistant d'orientation, comparaison depuis le catalogue, application installable.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const icone = (d) => `<svg class="ic" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
  const I = {
    search: '<circle cx="11" cy="11" r="7"/><path d="M21 21l-4.3-4.3"/>', arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>', clock: '<circle cx="12" cy="12" r="10"/><path d="M12 6v6l4 2"/>',
    bot: '<rect x="3" y="8" width="18" height="12" rx="3"/><path d="M12 8V4M8 14h.01M16 14h.01M9 18h6"/>', close: '<path d="M6 6l12 12M18 6L6 18"/>', ok: '<path d="M20 6L9 17l-5-5"/>', info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4M12 8h.01"/>', err: '<circle cx="12" cy="12" r="10"/><path d="M15 9l-6 6M9 9l6 6"/>',
  };
  const lsGet = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } };
  const lsSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };

  // ---------- Notifications discrètes ----------
  const zone = document.createElement('div'); zone.className = 'toasts'; zone.setAttribute('role', 'status'); zone.setAttribute('aria-live', 'polite'); document.body.appendChild(zone);
  function toast(m, type = 'info') {
    const t = document.createElement('div'); t.className = `toast ${type}`; t.innerHTML = `${icone(I[type] || I.info)}<span>${esc(m)}</span>`;
    zone.appendChild(t); requestAnimationFrame(() => t.classList.add('on'));
    setTimeout(() => { t.classList.remove('on'); setTimeout(() => t.remove(), 300); }, 3200);
  }
  window.G7 = { toast };
  addEventListener('offline', () => toast('Vous êtes hors ligne. Les pages déjà consultées restent disponibles.', 'info'));
  addEventListener('online', () => toast('Connexion rétablie.', 'ok'));

  // ---------- Recherche globale (palette de commandes) ----------
  const tel = ($('a[href^="tel:"]') || {}).getAttribute?.('href') || '';
  const RACCOURCIS = [
    ['Demander un devis', '/entreprises/configurateur/', 'Configurateur guidé en 5 étapes'],
    ['Voir les offres d\'emploi', '/carrieres/offres/', 'Postes ouverts à Pointe-Noire'],
    ['Simulateurs', '/entreprises/simulateurs/', 'Personnel, rotations, coûts RH, durée'],
    ['Catalogue des prestations', '/services/', 'Toutes nos prestations'],
    ['Déposer mon CV', '/carrieres/deposer-cv/', 'Candidature en quelques minutes'],
    ['Nous contacter', '/contact/', 'Coordonnées et plan d\'accès'],
  ];
  let index = null;
  async function chargerIndex() {
    if (index) return index;
    try { const c = JSON.parse(sessionStorage.getItem('g7m_idx') || 'null'); if (c && Date.now() - c.t < 300000) return (index = c.items); } catch {}
    const d = await (await fetch('/api/recherche')).json();
    index = d.items.map((x) => ({ ...x, n: norm(`${x.t} ${x.d} ${x.k || ''} ${x.c}`), nt: norm(x.t) }));
    try { sessionStorage.setItem('g7m_idx', JSON.stringify({ t: Date.now(), items: index })); } catch {}
    return index;
  }
  function chercher(q) {
    const mots = norm(q).split(/[^a-z0-9]+/).filter((m) => m.length > 1);
    if (!mots.length) return [];
    return index.map((x) => {
      let s = 0;
      for (const m of mots) { if (x.nt.includes(m)) s += x.nt.split(/[^a-z0-9]+/).some((w) => w.startsWith(m)) ? 6 : 4; else if (x.n.includes(m)) s += 1; else return null; }
      return [s + (x.c === 'Prestations' ? 1 : 0), x];
    }).filter(Boolean).sort((a, b) => b[0] - a[0]).slice(0, 24).map(([, x]) => x);
  }
  const surligne = (t, q) => { let h = esc(t); norm(q).split(/[^a-z0-9]+/).filter((m) => m.length > 1).forEach((m) => { const i = norm(t).indexOf(m); if (i >= 0) h = esc(t.slice(0, i)) + '<mark>' + esc(t.slice(i, i + m.length)) + '</mark>' + esc(t.slice(i + m.length)); }); return h; };

  let dlg = null, sel = 0, items = [];
  function palette() {
    if (!dlg) {
      dlg = document.createElement('dialog'); dlg.className = 'pal';
      dlg.innerHTML = `<div class="pal-in"><div class="pal-q">${icone(I.search)}<input type="search" placeholder="Rechercher une prestation, une offre, une page…" aria-label="Rechercher dans le site" role="combobox" aria-expanded="true" aria-controls="pal-l" aria-autocomplete="list" autocomplete="off"><button type="button" class="pal-x" aria-label="Fermer">Échap</button></div><div class="pal-l" id="pal-l" role="listbox" aria-label="Résultats"></div><div class="pal-f"><span><kbd>↑</kbd><kbd>↓</kbd> naviguer</span><span><kbd>Entrée</kbd> ouvrir</span><span><kbd>Échap</kbd> fermer</span></div></div>`;
      document.body.appendChild(dlg);
      const inp = $('input', dlg);
      inp.addEventListener('input', () => { sel = 0; rendre(inp.value); });
      inp.addEventListener('keydown', (e) => {
        if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); sel = (sel + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % Math.max(1, items.length); maj(); }
        if (e.key === 'Enter' && items[sel]) { e.preventDefault(); ouvrir(items[sel]); }
      });
      $('.pal-x', dlg).onclick = () => dlg.close();
      dlg.addEventListener('click', (e) => { if (e.target === dlg) dlg.close(); const a = e.target.closest('[data-i]'); if (a) { e.preventDefault(); ouvrir(items[+a.dataset.i]); } });
      dlg.addEventListener('close', () => document.documentElement.classList.remove('modal-open'));
    }
    dlg.showModal(); document.documentElement.classList.add('modal-open');
    const inp = $('input', dlg); inp.value = ''; inp.focus(); sel = 0;
    rendre('');
    chargerIndex().then(() => rendre(inp.value)).catch(() => {});
  }
  function ouvrir(x) {
    const r = lsGet('g7m_recents', []).filter((y) => y.u !== x.u); r.unshift({ t: x.t, u: x.u, c: x.c }); lsSet('g7m_recents', r.slice(0, 6));
    location.href = x.u;
  }
  function rendre(q) {
    const l = $('.pal-l', dlg);
    if (!q.trim()) {
      const rec = lsGet('g7m_recents', []);
      items = [...rec.map((x) => ({ ...x, c: 'Récemment consultés' })), ...RACCOURCIS.map(([t, u, d]) => ({ t, u, d, c: 'Accès rapide' }))];
    } else items = index ? chercher(q) : [];
    if (q.trim() && !index) { l.innerHTML = '<div class="pal-sk"><i></i><i></i><i></i></div>'; return; }
    if (!items.length) { l.innerHTML = `<p class="pal-v">Aucun résultat pour « ${esc(q)} ». <a href="/contact/">Posez-nous la question</a>${tel ? ` ou <a href="${esc(tel)}">appelez-nous</a>` : ''}.</p>`; return; }
    let grp = '', h = '';
    items.forEach((x, i) => { if (x.c !== grp) { grp = x.c; h += `<p class="pal-g">${esc(grp)}</p>`; } h += `<a href="${esc(x.u)}" class="pal-r" role="option" id="pal-${i}" data-i="${i}">${icone(x.c === 'Récemment consultés' ? I.clock : I.arrow)}<span><b>${q ? surligne(x.t, q) : esc(x.t)}</b>${x.d ? `<small>${esc(x.d.length > 110 ? x.d.slice(0, 108) + '…' : x.d)}</small>` : ''}</span></a>`; });
    l.innerHTML = h; maj();
  }
  function maj() { $$('.pal-r', dlg).forEach((a, i) => a.setAttribute('aria-selected', i === sel)); const a = $(`#pal-${sel}`, dlg); if (a) { a.scrollIntoView({ block: 'nearest' }); $('input', dlg).setAttribute('aria-activedescendant', a.id); } }
  addEventListener('keydown', (e) => {
    const champ = /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement?.tagName) || document.activeElement?.isContentEditable;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); palette(); }
    else if (e.key === '/' && !champ && !(dlg && dlg.open)) { e.preventDefault(); palette(); }
  });
  $$('[data-palette]').forEach((b) => b.addEventListener('click', palette));
  if (/Mac|iPhone|iPad/.test(navigator.platform)) $$('.srch kbd').forEach((k) => { k.textContent = '⌘ K'; });

  // ---------- Assistant d'orientation ----------
  const ARBRE = {
    debut: { m: 'Bonjour. Je vous oriente vers la bonne page ou le bon formulaire. Que souhaitez-vous faire ?', c: [['Je suis une entreprise', 'ent'], ['Je cherche un emploi', 'emploi'], ['Préparer une demande de devis', '/entreprises/configurateur/'], ['Informations sur la société', 'info']] },
    ent: { m: 'Quel est votre besoin ?', c: [['Renforcer mes équipes', 'perso'], ['Travaux : tuyauterie, soudure, construction', '/services/travaux-et-maintenance/'], ['Gardiennage, matériel, véhicules, formation', '/services/services-aux-entreprises/'], ['Communication et site internet', '/services/communication-et-digital/'], ['Informatique, ERP, Microsoft 365', '/services/informatique-et-solutions-de-gestion/'], ['Comprendre comment nous travaillons', '/le-groupe/approche-operationnelle/']] },
    perso: { m: 'Pour du personnel, vous pouvez estimer votre besoin puis nous l\'envoyer, ou faire directement une demande.', c: [['Simuler ma mise à disposition', '/entreprises/simulateurs/mise-a-disposition/'], ['Calculer un effectif en rotation', '/entreprises/simulateurs/planification-des-effectifs/'], ['Demander du personnel', '/entreprises/mise-a-disposition/'], ['Découvrir la mise à disposition', '/services/mise-a-disposition-de-personnel/']] },
    emploi: { m: 'Voici comment nous rejoindre. Le recrutement est toujours gratuit pour les candidats.', c: [['Voir les offres d\'emploi', '/carrieres/offres/'], ['Déposer mon CV', '/carrieres/deposer-cv/'], ['Candidature spontanée', '/carrieres/candidature-spontanee/'], ['Comment se passe le recrutement ?', '/carrieres/processus-de-recrutement/'], ['Suivre ma candidature', '/carrieres/suivi/']] },
    info: { m: 'Que voulez-vous savoir ?', c: [['Présentation de la société', '/le-groupe/'], ['Adresse, téléphone et plan', '/contact/'], ['RCCM, NIU et conformité', '/le-groupe/qualite-securite-conformite/'], ['Nos références', '/le-groupe/references/'], ['Questions fréquentes', '/faq/']] },
  };
  let panneau = null, iaActive = null;
  function assistant() {
    if (!panneau) {
      panneau = document.createElement('dialog'); panneau.className = 'asst';
      panneau.innerHTML = `<div class="asst-h">${icone(I.bot)}<div><b>Assistant d'orientation</b><small>Vous guide vers la bonne page</small></div><button type="button" class="asst-x" aria-label="Fermer">${icone(I.close)}</button></div><div class="asst-b" aria-live="polite"></div><form class="asst-q"><label class="sr" for="asst-in">Votre question</label><input id="asst-in" maxlength="300" placeholder="Décrivez votre besoin…" autocomplete="off"><button class="btn b1 sm" aria-label="Envoyer">${icone(I.arrow)}</button></form>`;
      document.body.appendChild(panneau);
      $('.asst-x', panneau).onclick = () => panneau.close();
      panneau.addEventListener('click', (e) => { if (e.target === panneau) panneau.close(); const b = e.target.closest('[data-n]'); if (b) { bulle(b.textContent, 'moi'); etape(b.dataset.n); } });
      $('form', panneau).addEventListener('submit', async (e) => { e.preventDefault(); const i = $('input', panneau), q = i.value.trim(); if (!q) return; i.value = ''; bulle(q, 'moi'); await repondre(q); });
      etape('debut');
      fetch('/api/assistant').then((r) => r.json()).then((d) => { iaActive = !!d.actif; }).catch(() => { iaActive = false; });
    }
    panneau.showModal(); $('input', panneau).focus();
  }
  function bulle(h, qui = 'lui', brut = false) { const d = document.createElement('div'); d.className = `bl ${qui}`; d.innerHTML = brut ? h : esc(h); $('.asst-b', panneau).appendChild(d); d.scrollIntoView({ block: 'end', behavior: 'smooth' }); return d; }
  function etape(k) {
    const n = ARBRE[k]; if (!n) return;
    bulle(n.m);
    bulle(`<div class="ch">${n.c.map(([t, v]) => v.startsWith('/') ? `<a class="chip" href="${v}">${esc(t)}</a>` : `<button type="button" class="chip" data-n="${v}">${esc(t)}</button>`).join('')}${k !== 'debut' ? '<button type="button" class="chip ghost" data-n="debut">Recommencer</button>' : ''}</div>`, 'opts', true);
  }
  async function repondre(q) {
    const att = bulle('<span class="dots"><i></i><i></i><i></i></span>', 'lui', true);
    if (iaActive) {
      try {
        const r = await fetch('/api/assistant', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question: q }) });
        const d = await r.json();
        if (d.ok) { att.innerHTML = esc(d.reponse) + (d.sources?.length ? `<div class="ch">${d.sources.map((s) => `<a class="chip" href="${esc(s.u)}">${esc(s.t)}</a>`).join('')}</div>` : ''); return; }
      } catch {}
    }
    try {
      await chargerIndex();
      const r = chercher(q).slice(0, 4);
      att.innerHTML = r.length ? `Voici les pages du site qui correspondent à votre recherche :<div class="ch">${r.map((x) => `<a class="chip" href="${esc(x.u)}">${esc(x.t)}</a>`).join('')}</div>` : `Je n'ai pas trouvé de page correspondante. Notre équipe peut vous répondre directement.<div class="ch"><a class="chip" href="/contact/">Nous écrire</a>${tel ? `<a class="chip" href="${esc(tel)}">Appeler</a>` : ''}<a class="chip" href="/entreprises/rappel/">Être rappelé</a></div>`;
    } catch { att.textContent = 'Recherche momentanément indisponible. Vous pouvez nous joindre depuis la page Contact.'; }
  }
  if (!location.pathname.startsWith('/admin')) {
    const fab = document.createElement('button'); fab.type = 'button'; fab.className = 'fab'; fab.setAttribute('aria-label', 'Ouvrir l\'assistant d\'orientation'); fab.innerHTML = `${icone(I.bot)}<span>Besoin d'aide ?</span>`;
    fab.onclick = assistant; document.body.appendChild(fab);
  }

  // ---------- Catalogue : sélection pour le comparateur ----------
  if ($('#cq')) {
    let choix = (sessionStorage.getItem('g7m_cmp') || '').split(',').filter(Boolean);
    const barre = document.createElement('div'); barre.className = 'cmpbar'; barre.hidden = true; document.body.appendChild(barre);
    const majBarre = () => { sessionStorage.setItem('g7m_cmp', choix.join(',')); barre.hidden = !choix.length; barre.innerHTML = `<span>${choix.length} prestation${choix.length > 1 ? 's' : ''} sélectionnée${choix.length > 1 ? 's' : ''} (3 au plus)</span><button type="button" class="lk" data-vider>Vider</button><a class="btn b1 sm${choix.length < 2 ? ' dis' : ''}" href="/services/comparateur/?s=${choix.join(',')}" ${choix.length < 2 ? 'aria-disabled="true"' : ''}>Comparer</a>`; $$('.cmp-b').forEach((b) => { const on = choix.includes(b.dataset.s); b.setAttribute('aria-pressed', on); b.textContent = on ? '✓ Comparer' : '+ Comparer'; }); };
    $$('.sc[data-svc]').forEach((c) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'cmp-b'; b.dataset.s = c.dataset.svc; c.appendChild(b); });
    document.addEventListener('click', (e) => {
      const b = e.target.closest('.cmp-b');
      if (b) { e.preventDefault(); const s = b.dataset.s; if (choix.includes(s)) choix = choix.filter((x) => x !== s); else if (choix.length >= 3) { toast('Trois prestations au plus', 'info'); return; } else { choix.push(s); toast('Ajoutée au comparateur', 'ok'); } majBarre(); }
      if (e.target.closest('[data-vider]')) { choix = []; majBarre(); }
      const d = e.target.closest('.cmpbar .dis'); if (d) { e.preventDefault(); toast('Sélectionnez au moins deux prestations', 'info'); }
    });
    majBarre();
  }

  // ---------- Application installable (PWA) ----------
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }
  let invite = null;
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); invite = e; $$('[data-installer]').forEach((b) => { b.hidden = false; }); });
  $$('[data-installer]').forEach((b) => b.addEventListener('click', async () => { if (!invite) return; invite.prompt(); const r = await invite.userChoice; if (r.outcome === 'accepted') toast('Application installée', 'ok'); invite = null; b.hidden = true; }));
})();
