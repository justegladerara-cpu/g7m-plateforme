// Groupe 7M Services : interactions du site (menus, catalogue, formulaires, suivi, flux d'offres et d'actualités).
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const dateFr = (d) => d ? new Date(d.length === 10 ? d + 'T12:00:00Z' : d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '';

  // En-tête
  const hd = $('#hd');
  const onScroll = () => hd && hd.classList.toggle('s', scrollY > 8);
  addEventListener('scroll', onScroll, { passive: true }); onScroll();

  // Menu mobile
  const dr = $('#drawer'), bg = $('#burger');
  const ouvrir = (o) => { if (!dr) return; dr.hidden = !o; bg.setAttribute('aria-expanded', o); document.body.style.overflow = o ? 'hidden' : ''; if (o) $('#drclose').focus(); else bg.focus(); };
  bg && bg.addEventListener('click', () => ouvrir(true));
  $('#drclose') && $('#drclose').addEventListener('click', () => ouvrir(false));
  addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (dr && !dr.hidden) ouvrir(false); $$('.ni.open').forEach((n) => n.classList.remove('open')); } });

  // Méga-menus : ouverture au clic sur écran tactile, fermeture au clic extérieur.
  $$('.ni.has > .nl').forEach((a) => a.addEventListener('click', (e) => {
    if (matchMedia('(hover: hover)').matches) return;
    const li = a.parentElement;
    if (!li.classList.contains('open')) { e.preventDefault(); $$('.ni.open').forEach((n) => n.classList.remove('open')); li.classList.add('open'); a.setAttribute('aria-expanded', 'true'); }
  }));
  document.addEventListener('click', (e) => { if (!e.target.closest('.ni')) $$('.ni.open').forEach((n) => { n.classList.remove('open'); $('.nl', n).setAttribute('aria-expanded', 'false'); }); });

  // Catalogue : recherche et filtre par famille
  const cq = $('#cq');
  if (cq) {
    const norm = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
    let fam = '';
    const maj = () => {
      const q = norm(cq.value.trim());
      let n = 0;
      $$('.cat-f').forEach((sec) => {
        let k = 0;
        $$('.sc', sec).forEach((c) => { const ok = (!fam || sec.dataset.fam === fam) && (!q || norm(c.textContent + ' ' + sec.querySelector('h2').textContent).includes(q)); c.hidden = !ok; if (ok) k++; });
        sec.hidden = k === 0; n += k;
      });
      $$('.cat-p').forEach((p) => { p.hidden = !$$('.cat-f', p).some((x) => !x.hidden); });
      $('.cat-n').textContent = `${n} prestation${n > 1 ? 's' : ''}`;
      $('.cat-empty').hidden = n > 0;
    };
    const q0 = new URLSearchParams(location.search).get('q'); if (q0) cq.value = q0;
    cq.addEventListener('input', maj);
    $$('.cat-filt .chip').forEach((b) => b.addEventListener('click', () => { fam = b.dataset.f; $$('.cat-filt .chip').forEach((x) => x.classList.toggle('on', x === b)); maj(); }));
    maj();
  }

  // Sommaire de fiche : section en cours
  const toc = $$('.toc nav a');
  if (toc.length && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) toc.forEach((a) => a.classList.toggle('on', a.getAttribute('href') === '#' + e.target.id)); }), { rootMargin: '-30% 0px -60% 0px' });
    toc.forEach((a) => { const s = $(a.getAttribute('href')); s && io.observe(s); });
  }

  // Formulaires
  const msg = (f, t) => { const e = $('.err', f.closest('.f')); if (e) e.textContent = t || ''; f.closest('.f').classList.toggle('bad', !!t); };
  const valide = (el) => {
    if (el.type === 'checkbox' || el.type === 'radio' || el.type === 'hidden' || el.name === 'site_web') return true;
    const v = el.type === 'file' ? el.files.length : el.value.trim();
    let t = '';
    if (el.required && !v) t = 'Ce champ est obligatoire.';
    else if (v && el.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(el.value.trim())) t = 'Adresse e-mail non valide.';
    else if (v && el.type === 'tel' && el.value.replace(/\D/g, '').length < 8) t = 'Numéro de téléphone incomplet.';
    else if (v && el.minLength > 0 && el.value.trim().length < el.minLength) t = `${el.minLength} caractères au minimum.`;
    else if (el.type === 'file') {
      if (el.files.length > (el.multiple ? 3 : 1)) t = '3 fichiers au plus.';
      for (const f of el.files) { if (f.size > 5 * 1024 * 1024) t = `« ${f.name} » dépasse 5 Mo.`; if (!/\.(pdf|docx?|xlsx?|jpe?g|png)$/i.test(f.name)) t = `« ${f.name} » : format non accepté.`; }
    }
    msg(el, t); return !t;
  };
  // Envoi avec barre de progression quand des fichiers sont joints.
  function envoyer(form) {
    return new Promise((ok, ko) => {
      const fd = new FormData(form);
      const avecFichiers = [...form.querySelectorAll('input[type=file]')].some((i) => i.files.length);
      let barre = null;
      if (avecFichiers) { barre = document.createElement('div'); barre.className = 'up'; barre.innerHTML = '<span>Envoi des documents…</span><div class="prog" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="0"><i></i></div>'; $('button[type=submit]', form).before(barre); }
      const x = new XMLHttpRequest();
      x.open('POST', form.getAttribute('action'));
      x.responseType = 'json';
      if (barre) x.upload.onprogress = (e) => { if (!e.lengthComputable) return; const p = Math.round((e.loaded / e.total) * 100); $('i', barre).style.width = p + '%'; $('.prog', barre).setAttribute('aria-valuenow', p); $('span', barre).textContent = p < 100 ? `Envoi des documents : ${p} %` : 'Vérification des documents…'; };
      x.onload = () => { barre && barre.remove(); ok({ ok: x.status >= 200 && x.status < 300, d: x.response || {} }); };
      x.onerror = () => { barre && barre.remove(); ko(new Error('réseau')); };
      x.send(fd);
    });
  }
  $$('form.form[data-form]').forEach((form) => {
    const t0 = $('[name=t0]', form); if (t0) t0.value = Date.now();
    $$('input,select,textarea', form).forEach((el) => {
      el.addEventListener('blur', () => { if (el.closest('.f')) valide(el); });
      el.addEventListener('input', () => { if (el.closest('.f.bad')) valide(el); });
    });
    $$('input[type=file]', form).forEach((inp) => {
      const ul = $(`.fl[data-for="${inp.id}"]`, form), drop = inp.closest('.drop');
      inp.addEventListener('change', () => { ul.innerHTML = [...inp.files].map((f) => `<li><span>${esc(f.name)}</span><span>${(f.size / 1048576).toFixed(1)} Mo</span></li>`).join(''); valide(inp); });
      ['dragenter', 'dragover'].forEach((ev) => drop.addEventListener(ev, () => drop.classList.add('over')));
      ['dragleave', 'drop'].forEach((ev) => drop.addEventListener(ev, () => drop.classList.remove('over')));
    });
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const err = $('.ferr', form); err.textContent = '';
      let ok = true;
      $$('.f input,.f select,.f textarea', form).forEach((el) => { if (!valide(el)) ok = false; });
      $$('fieldset[data-req]', form).forEach((fs) => { const c = $$('input:checked', fs).length > 0; $('.err', fs).textContent = c ? '' : 'Choisissez au moins une option.'; fs.classList.toggle('bad', !c); if (!c) ok = false; });
      if (!$('[name=consentement]', form).checked) { err.textContent = 'Merci d\'accepter le traitement de vos informations.'; ok = false; }
      if (!ok) { if (!err.textContent) err.textContent = 'Merci de corriger les champs signalés.'; const b = $('.bad input,.bad select,.bad textarea', form); b && b.focus(); return; }
      const btn = $('button[type=submit]', form), lib = btn.innerHTML;
      btn.disabled = true; btn.textContent = 'Envoi en cours…';
      try {
        const r = await envoyer(form);
        const d = r.d;
        if (!r.ok || !d.ok) {
          if (window.G7) G7.toast(d.message || 'L\'envoi a échoué.', 'err');
          err.textContent = d.message || 'L\'envoi a échoué. Merci de réessayer.';
          if (d.erreurs) for (const [n, t] of Object.entries(d.erreurs)) { const el = $(`[name="${n}"]`, form); if (el && el.closest('.f')) msg(el, t); }
          return;
        }
        if (window.G7) G7.toast(`Envoyé : référence ${d.ref}`, 'ok');
        const box = form.nextElementSibling;
        $('.ok-ref', box).textContent = d.ref;
        form.hidden = true; box.hidden = false; box.focus();
        box.scrollIntoView({ behavior: 'smooth', block: 'center' });
        $('.ok-copy', box).onclick = async () => { try { await navigator.clipboard.writeText(d.ref); $('.ok-copy', box).textContent = 'Référence copiée'; } catch { $('.ok-copy', box).textContent = d.ref; } };
      } catch { err.textContent = 'Connexion impossible. Vérifiez votre réseau et réessayez.'; }
      finally { btn.disabled = false; btn.innerHTML = lib; }
    });
  });

  // Suivi d'une demande ou d'une candidature
  $$('form.suivi').forEach((form) => form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const err = $('.ferr', form), out = form.parentElement.querySelector('.suivi-r');
    err.textContent = ''; out.hidden = true;
    const ref = $('[name=ref]', form).value.trim(), id = $('[name=id]', form).value.trim();
    if (!ref || !id) { err.textContent = 'Indiquez la référence et votre e-mail ou téléphone.'; return; }
    try {
      const r = await fetch('/api/suivi', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ ref, id }) });
      const d = await r.json();
      if (!d.ok) { err.textContent = d.message; return; }
      out.innerHTML = `<h3>${esc(d.objet)}</h3><p class="muted">Référence ${esc(d.ref)} · envoyée le ${esc(dateFr(d.envoye))}</p><span class="st">${esc(d.statut)}</span><ol>${d.historique.slice().reverse().map((h) => `<li><b>${esc(h.statut)}</b><time>${esc(dateFr(h.date))}</time></li>`).join('')}</ol>`;
      out.hidden = false;
    } catch { err.textContent = 'Connexion impossible. Réessayez.'; }
  }));

  // Flux : dernières offres et publications
  $$('[data-feed]').forEach(async (box) => {
    const n = box.dataset.n || 3;
    try {
      if (box.dataset.feed === 'offres') {
        const d = await (await fetch(`/api/offres?n=${n}`)).json();
        box.innerHTML = d.offres.length ? d.offres.map((o) => `<article class="job"><div><h3><a href="/carrieres/offres/${esc(o.slug)}/">${esc(o.titre)}</a></h3><p class="job-m">${[o.metier, o.lieu, o.environnement, o.contrat].filter(Boolean).map((x) => `<span>${esc(x)}</span>`).join('')}</p></div></article>`).join('') + '<a class="lk" href="/carrieres/offres/">Toutes les offres →</a>'
          : '<div class="empty"><p>Aucune offre ouverte en ce moment. Déposez votre CV : nous vous contacterons dès qu\'une mission correspond à votre profil.</p><a class="btn b1" href="/carrieres/deposer-cv/">Déposer mon CV</a></div>';
      } else {
        const d = await (await fetch(`/api/articles?n=${n}${box.dataset.cat ? '&cat=' + box.dataset.cat : ''}`)).json();
        box.innerHTML = d.articles.map((a) => `<article class="art"><span class="pill">${esc(a.categorie)}</span><h3><a href="/actualites/${esc(a.slug)}/">${esc(a.titre)}</a></h3><p>${esc(a.resume)}</p><time datetime="${esc(a.date)}">${esc(dateFr(a.date))}</time></article>`).join('');
      }
    } catch { box.innerHTML = ''; }
  });

  // Compteurs
  $$('[data-c]').forEach((el) => { const to = +el.dataset.c, from = to > 1000 ? to - 10 : 0, t0 = performance.now(); if (matchMedia('(prefers-reduced-motion: reduce)').matches) return; const f = (n) => { const k = Math.min(1, (n - t0) / 1200); el.textContent = Math.round(from + (to - from) * (1 - (1 - k) ** 3)); if (k < 1) requestAnimationFrame(f); }; requestAnimationFrame(f); });

  // Apparition discrète au défilement
  if ('IntersectionObserver' in window && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
    const io = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { threshold: 0 });
    const els = $$('.s .cd, .s .sc, .fam, .steps li, .sect, .met, .ref').filter((el) => el.getBoundingClientRect().top > innerHeight);
    els.forEach((el) => { el.classList.add('rv'); io.observe(el); });
    setTimeout(() => els.forEach((el) => el.classList.add('in')), 4000);
  }
})();
