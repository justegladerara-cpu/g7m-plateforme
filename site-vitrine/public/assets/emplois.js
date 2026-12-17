// Offres d'emploi : filtres instantanés, tri, vues, favoris (stockés sur l'appareil, sans donnée personnelle),
// offres similaires et candidature en étapes. Sans JavaScript, le formulaire de filtre et le formulaire de candidature restent utilisables.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const RECENT_J = 14;
  const estRecente = (d) => d && (Date.now() - new Date(d + 'T12:00:00Z').getTime()) / 864e5 <= RECENT_J;

  // Favoris : uniquement les identifiants publics des offres.
  const CLE = 'g7m_favoris';
  const favs = () => { try { return new Set(JSON.parse(localStorage.getItem(CLE) || '[]')); } catch { return new Set(); } };
  const basculer = (slug) => { const f = favs(); f.has(slug) ? f.delete(slug) : f.add(slug); try { localStorage.setItem(CLE, JSON.stringify([...f].slice(-50))); } catch {} return f.has(slug); };
  const coeur = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path d="M12 20.5s-7.5-4.4-9.3-9.1C1.5 8 3.6 4.5 7.1 4.5c2 0 3.6 1.1 4.9 2.8 1.3-1.7 2.9-2.8 4.9-2.8 3.5 0 5.6 3.5 4.4 6.9-1.8 4.7-9.3 9.1-9.3 9.1z" fill="currentColor"/></svg>';
  const boutonFav = (slug, titre) => { const on = favs().has(slug); return `<button type="button" class="fav${on ? ' on' : ''}" data-fav="${esc(slug)}" aria-pressed="${on}" aria-label="${on ? 'Retirer des favoris' : 'Ajouter aux favoris'} : ${esc(titre)}">${coeur}</button>`; };
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-fav]'); if (!b) return;
    const on = basculer(b.dataset.fav);
    $$(`[data-fav="${CSS.escape(b.dataset.fav)}"]`).forEach((x) => { x.classList.toggle('on', on); x.setAttribute('aria-pressed', on); x.setAttribute('aria-label', x.getAttribute('aria-label').replace(/^(Ajouter aux|Retirer des) favoris/, on ? 'Retirer des favoris' : 'Ajouter aux favoris')); });
    if (!reduit) b.animate([{ transform: 'scale(1)' }, { transform: 'scale(1.35)' }, { transform: 'scale(1)' }], { duration: 320, easing: 'ease-out' });
    if (window.G7) G7.toast(on ? 'Offre ajoutée à vos favoris' : 'Offre retirée de vos favoris');
    document.dispatchEvent(new CustomEvent('g7m:favoris'));
  });

  // ---------- Liste des offres ----------
  const form = $('form.jf'), box = $('[data-offres]');
  if (form && box) {
    const cartes = $$('.job', box), vide = $('.empty', box), compteur = $('.cat-n');
    const champs = $$('select', form), q = $('#of-q', form);
    const LIB = { metier: 'Métier', secteur: 'Secteur', lieu: 'Lieu', contrat: 'Contrat', experience: 'Expérience', etudes: 'Études', env: 'Environnement' };
    cartes.forEach((c) => {
      const t = $('h3 a', c);
      c.insertAdjacentHTML('afterbegin', boutonFav(c.dataset.slug, t.textContent));
      if (estRecente(c.dataset.pub)) $('h3', c).insertAdjacentHTML('beforeend', ' <span class="nouv">Nouvelle</span>');
      c.dataset.txt = norm(c.textContent);
    });
    // Barre d'outils : puces, tri, vue, favoris, réinitialisation.
    form.querySelector('button[type=submit]').hidden = true;
    form.insertAdjacentHTML('beforeend', '<button type="button" class="btn b2d jf-tog" aria-expanded="false">Plus de filtres</button>');
    const tog = $('.jf-tog', form);
    tog.addEventListener('click', () => { const o = form.classList.toggle('ouvert'); tog.setAttribute('aria-expanded', o); tog.textContent = o ? 'Moins de filtres' : 'Plus de filtres'; });
    if (champs.some((s) => s.value)) tog.click();
    const vue0 = localStorage.getItem('g7m_vue_offres') || 'liste';
    form.insertAdjacentHTML('afterend', `<div class="jtools"><div class="chips" aria-label="Filtres actifs"></div><div class="jt-r">
<label class="jt-s">Trier <select id="of-tri"><option value="recent">Plus récentes</option><option value="limite">Date limite proche</option><option value="az">Titre de A à Z</option></select></label>
<button type="button" class="btn sm b2d" id="of-fav" aria-pressed="false">${coeur} Mes favoris</button>
<div class="seg vue" role="group" aria-label="Affichage"><button type="button" data-vue="liste" aria-pressed="${vue0 === 'liste'}">Liste</button><button type="button" data-vue="grille" aria-pressed="${vue0 === 'grille'}">Grille</button></div>
<button type="button" class="btn sm" id="of-raz" hidden>Réinitialiser</button></div></div>`);
    const chips = $('.jtools .chips'), tri = $('#of-tri'), bFav = $('#of-fav'), raz = $('#of-raz');
    const p0 = new URLSearchParams(location.search);
    if (['recent', 'limite', 'az'].includes(p0.get('tri'))) tri.value = p0.get('tri');
    let seulsFav = p0.get('favoris') === '1';
    box.classList.toggle('grille', vue0 === 'grille');

    const maj = (anime = true) => {
      const v = Object.fromEntries(champs.map((s) => [s.name, s.value])), mot = norm(q.value.trim()), fv = favs();
      let n = 0;
      const ok = cartes.filter((c) => {
        const r = (!mot || c.dataset.txt.includes(mot)) && Object.entries(v).every(([k, x]) => !x || c.dataset[k] === x) && (!seulsFav || fv.has(c.dataset.slug));
        c.hidden = !r; if (r) n++; return r;
      });
      const cle = { recent: (c) => c.dataset.pub ? -new Date(c.dataset.pub).getTime() : 0, limite: (c) => c.dataset.dl ? new Date(c.dataset.dl).getTime() : Infinity, az: (c) => norm($('h3 a', c).textContent) };
      const k = cle[tri.value];
      const tries = [...cartes].sort((a, b) => { const x = k(a), y = k(b); return x < y ? -1 : x > y ? 1 : 0; });
      const go = () => { tries.forEach((c) => box.insertBefore(c, vide)); };
      if (anime && !reduit && document.startViewTransition && tries.length < 60) { cartes.forEach((c, i) => c.style.viewTransitionName = 'job-' + i); document.startViewTransition(go).finished.finally(() => cartes.forEach((c) => c.style.viewTransitionName = '')); } else go();
      compteur.textContent = `${n} offre${n > 1 ? 's' : ''}${n !== cartes.length ? ` sur ${cartes.length}` : ''}`;
      if (vide) { vide.hidden = n > 0; const h = $('h3', vide); if (h && cartes.length) h.textContent = seulsFav && !fv.size ? 'Vous n\'avez encore aucune offre en favori' : 'Aucune offre ne correspond à ces critères'; }
      // Puces retirables
      const actifs = Object.entries(v).filter(([, x]) => x);
      chips.innerHTML = [...(q.value.trim() ? [['q', `« ${q.value.trim()} »`]] : []), ...actifs.map(([kk, x]) => [kk, `${LIB[kk] || kk} : ${x}`]), ...(seulsFav ? [['favoris', 'Mes favoris']] : [])]
        .map(([kk, t]) => `<button type="button" class="chip on" data-x="${kk}">${esc(t)} <span aria-hidden="true">×</span><span class="sr">Retirer ce filtre</span></button>`).join('');
      raz.hidden = !chips.children.length;
      bFav.setAttribute('aria-pressed', seulsFav); bFav.classList.toggle('on', seulsFav);
      // Désactive les options sans résultat pour éviter les impasses.
      champs.forEach((s) => $$('option', s).forEach((o) => { if (!o.value) return; const autres = { ...v, [s.name]: o.value }; o.disabled = !cartes.some((c) => Object.entries(autres).every(([kk, x]) => !x || c.dataset[kk] === x)); }));
      // Adresse partageable
      const u = new URLSearchParams(); if (q.value.trim()) u.set('q', q.value.trim()); actifs.forEach(([kk, x]) => u.set(kk, x)); if (tri.value !== 'recent') u.set('tri', tri.value); if (seulsFav) u.set('favoris', '1');
      history.replaceState(null, '', location.pathname + (u.toString() ? '?' + u : ''));
      return ok;
    };
    let t; q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(maj, 120); });
    form.addEventListener('submit', (e) => { e.preventDefault(); maj(); });
    champs.forEach((s) => s.addEventListener('change', () => maj()));
    tri.addEventListener('change', () => maj());
    bFav.addEventListener('click', () => { seulsFav = !seulsFav; maj(); });
    document.addEventListener('g7m:favoris', () => { if (seulsFav) maj(false); });
    chips.addEventListener('click', (e) => { const b = e.target.closest('[data-x]'); if (!b) return; const x = b.dataset.x; if (x === 'q') q.value = ''; else if (x === 'favoris') seulsFav = false; else form.elements[x].value = ''; maj(); (chips.querySelector('button') || q).focus(); });
    raz.addEventListener('click', () => { q.value = ''; champs.forEach((s) => s.value = ''); seulsFav = false; tri.value = 'recent'; maj(); q.focus(); });
    $$('.vue button').forEach((b) => b.addEventListener('click', () => { const g = b.dataset.vue === 'grille'; box.classList.toggle('grille', g); $$('.vue button').forEach((x) => x.setAttribute('aria-pressed', x === b)); try { localStorage.setItem('g7m_vue_offres', b.dataset.vue); } catch {} }));
    maj(false);
  }

  // ---------- Page d'une offre : favori et offres similaires ----------
  const po = $('[data-offre-page]');
  if (po) {
    const h1 = $('h1');
    if (h1) h1.insertAdjacentHTML('beforeend', ' ' + boutonFav(po.dataset.offrePage, h1.textContent.trim()));
    const sim = $('[data-similaires]', po);
    if (sim) fetch('/api/offres').then((r) => r.json()).then((d) => {
      const autres = (d.offres || []).filter((o) => o.slug !== po.dataset.offrePage);
      const score = (o) => (o.metier && o.metier === po.dataset.metier ? 2 : 0) + (o.secteur && o.secteur === po.dataset.secteur ? 1 : 0);
      let l = autres.filter((o) => score(o) > 0).sort((a, b) => score(b) - score(a)).slice(0, 3), titre = 'Offres similaires';
      if (!l.length) { l = autres.slice(0, 3); titre = 'Offres récentes'; }
      if (!l.length) return;
      $('h2', sim).textContent = titre;
      $('.jobs', sim).innerHTML = l.map((o) => `<article class="job"><div><h3><a href="/carrieres/offres/${esc(o.slug)}/">${esc(o.titre)}</a>${estRecente((o.publiee_le || '').slice(0, 10)) ? ' <span class="nouv">Nouvelle</span>' : ''}</h3><p class="job-m">${[o.metier, o.lieu, o.contrat].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('')}</p></div><div class="job-r"><a class="btn b2d sm" href="/carrieres/offres/${esc(o.slug)}/">Voir l'offre</a></div></article>`).join('');
      sim.hidden = false;
    }).catch(() => {});
  }

  // ---------- Candidature en étapes ----------
  $$('form.form[data-form="candidature"]').forEach((f) => {
    const rangs = $$(':scope > .fr', f);
    if (rangs.length < 8) return;
    const ETAPES = [
      { t: 'Identité', r: [0, 1, 2] }, { t: 'Parcours', r: [3, 4] }, { t: 'CV', r: [5] },
      { t: 'Documents', r: [6, 7] }, { t: 'Vérification', r: [] }, { t: 'Envoi', r: [] },
    ];
    const consent = $('.consent', f), submit = $('button[type=submit]', f), fnote = $('.fnote', f), ferr = $('.ferr', f);
    const head = document.createElement('div');
    head.className = 'cstp';
    head.innerHTML = `<div class="cstp-p" role="progressbar" aria-label="Progression de la candidature" aria-valuemin="1" aria-valuemax="${ETAPES.length}"><i></i></div><ol>${ETAPES.map((e, i) => `<li><button type="button" data-go="${i}" disabled><b>${i + 1}</b><span>${e.t}</span></button></li>`).join('')}</ol><p class="cstp-t" aria-live="polite"></p>`;
    f.insertBefore(head, rangs[0]);
    const panneaux = ETAPES.map((e, i) => { const p = document.createElement('div'); p.className = 'cstp-pan'; p.dataset.i = i; p.setAttribute('role', 'group'); p.setAttribute('aria-label', `Étape ${i + 1} : ${e.t}`); e.r.forEach((k) => p.append(rangs[k])); return p; });
    panneaux[4].innerHTML = '<h3>Vérifiez vos informations</h3><dl class="recap"></dl><p class="muted">Pour corriger une information, utilisez le bouton « Modifier » ou revenez à l\'étape concernée.</p>';
    panneaux[5].append(consent, ferr, submit, fnote);
    panneaux.forEach((p) => f.insertBefore(p, null));
    const nav = document.createElement('div'); nav.className = 'cstp-nav';
    nav.innerHTML = '<button type="button" class="btn b2d" data-prec>Précédent</button><button type="button" class="btn b1" data-suiv>Continuer</button>';
    f.append(nav);
    let cur = 0, max = 0;
    const lib = (el) => { const l = el.closest('fieldset')?.querySelector('legend') || f.querySelector(`label[for="${el.id}"]`); return l ? l.textContent.replace('*', '').trim() : el.name; };
    const recap = () => {
      const lignes = [];
      ETAPES.slice(0, 4).forEach((e, i) => panneaux[i].querySelectorAll('input,select,textarea').forEach((el) => {
        if (el.type === 'radio' && !el.checked) return;
        let v = el.type === 'file' ? [...el.files].map((x) => x.name).join(', ') : el.value.trim();
        if (el.type === 'radio') { const fs = el.closest('fieldset'); if (lignes.some((l) => l.fs === fs)) return; }
        lignes.push({ k: lib(el), v, i, fs: el.closest('fieldset') });
      }));
      $('.recap', panneaux[4]).innerHTML = lignes.map((l) => `<div><dt>${esc(l.k)}</dt><dd>${l.v ? esc(l.v) : '<span class="muted">Non renseigné</span>'}</dd><button type="button" class="lnk-b" data-go="${l.i}">Modifier</button></div>`).join('');
    };
    const valideEtape = (i) => {
      let ok = true;
      panneaux[i].querySelectorAll('.f input,.f select,.f textarea').forEach((el) => { el.dispatchEvent(new Event('blur')); if (el.closest('.f.bad')) ok = false; });
      if (!ok) { const b = panneaux[i].querySelector('.bad input,.bad select,.bad textarea'); b && b.focus(); }
      return ok;
    };
    const aller = (i, focus = true) => {
      const change = () => {
        cur = i; max = Math.max(max, i);
        panneaux.forEach((p, k) => { p.hidden = k !== i; });
        $$('[data-go]', head).forEach((b, k) => { b.disabled = k > max; b.parentElement.classList.toggle('on', k === i); b.parentElement.classList.toggle('done', k < i); b.setAttribute('aria-current', k === i ? 'step' : 'false'); });
        $('.cstp-p i', head).style.width = ((i + 1) / ETAPES.length * 100) + '%';
        $('.cstp-p', head).setAttribute('aria-valuenow', i + 1);
        $('.cstp-t', head).textContent = `Étape ${i + 1} sur ${ETAPES.length} : ${ETAPES[i].t}`;
        $('[data-prec]', nav).hidden = i === 0;
        $('[data-suiv]', nav).hidden = i === ETAPES.length - 1;
        $('[data-suiv]', nav).textContent = i === 3 ? 'Vérifier ma candidature' : 'Continuer';
        if (i === 4) recap();
      };
      if (!reduit && document.startViewTransition && i !== cur) document.startViewTransition(change); else change();
      if (focus) { head.scrollIntoView({ behavior: reduit ? 'auto' : 'smooth', block: 'start' }); setTimeout(() => (panneaux[i].querySelector('input:not([type=hidden]),select,textarea,button') || panneaux[i]).focus({ preventScroll: true }), 60); }
    };
    nav.addEventListener('click', (e) => {
      if (e.target.closest('[data-prec]')) aller(cur - 1);
      if (e.target.closest('[data-suiv]') && (cur > 3 || valideEtape(cur))) aller(cur + 1);
    });
    f.addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (!b || b.disabled) return; const i = +b.dataset.go; if (i <= max || i < cur) aller(i); });
    // Entrée dans un champ : passe à l'étape suivante au lieu d'envoyer.
    f.addEventListener('keydown', (e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'checkbox' && cur < ETAPES.length - 1) { e.preventDefault(); $('[data-suiv]', nav).click(); } });
    // Si l'envoi signale une erreur dans une étape masquée, on y retourne.
    f.addEventListener('submit', () => setTimeout(() => { const b = f.querySelector('.f.bad'); if (b) { const p = b.closest('.cstp-pan'); if (p && p.hidden) aller(+p.dataset.i); } }, 0));
    aller(0, false);
  });
})();
