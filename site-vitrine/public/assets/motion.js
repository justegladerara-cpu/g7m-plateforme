// Motion design natif Groupe 7M Services : aucune vidéo, aucune bibliothèque.
// Web Animations API, IntersectionObserver, transitions CSS et SVG. Uniquement transform, opacity et clip-path.
// Désactivé ou allégé si l'utilisateur réduit les animations, économise ses données ou utilise un appareil peu puissant.
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const root = document.documentElement;
  const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches || !!(navigator.connection && navigator.connection.saveData);
  const leger = (navigator.hardwareConcurrency || 4) <= 2 || (navigator.deviceMemory || 4) <= 2;
  const fin = matchMedia('(pointer: fine)').matches;
  if (!reduit) root.classList.add('mo-on');
  if (leger) root.classList.add('mo-leger');

  // Image de remplacement : si une photo ne se charge pas, le cadre garde un fond aux couleurs du groupe.
  document.addEventListener('error', (e) => { const im = e.target; if (im.tagName === 'IMG' && im.closest('.ph')) im.closest('.ph').classList.add('ph-ko'); }, true);
  $$('.ph img').forEach((im) => { if (im.complete && !im.naturalWidth) im.closest('.ph').classList.add('ph-ko'); });

  // Observateur unique : ajoute .in à l'entrée dans l'écran.
  // Les éléments masqués par clip-path sont observés via leur parent (un rectangle masqué ne « croise » jamais l'écran).
  const vus = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); (e.target.g7mVoir || []).forEach((x) => x.classList.add('in')); vus.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px', threshold: 0.05 });
  const voir = (el) => { const c = el.parentElement || el; (c.g7mVoir ||= []).push(el); vus.observe(c); };

  // 1. Titres révélés mot à mot.
  $$('[data-motion="split"]').forEach((h) => {
    if (reduit) return;
    let i = 0;
    const couper = (n) => {
      [...n.childNodes].forEach((c) => {
        if (c.nodeType === 3) {
          const frag = document.createDocumentFragment();
          c.textContent.split(/(\s+)/).forEach((m) => {
            if (!m) return;
            if (/^\s+$/.test(m)) { frag.append(m); return; }
            const s = document.createElement('span'); s.className = 'mw'; const t = document.createElement('span'); t.textContent = m; t.style.setProperty('--i', i++); s.append(t); frag.append(s);
          });
          c.replaceWith(frag);
        } else if (c.nodeType === 1) couper(c);
      });
    };
    couper(h); h.classList.add('mo-split');
    requestAnimationFrame(() => h.classList.add('in'));
  });

  // 2. Photos révélées (rideau) et éléments décoratifs SVG tracés.
  $$('[data-motion="reveal-img"], .hero-vis, .fam-ph, .ban-deco, .hv-shape').forEach(voir);

  // 3. Profondeur : les calques du visuel d'accueil suivent légèrement le pointeur et le défilement.
  const vis = $('.hero-vis');
  if (vis && !reduit && !leger) {
    const calques = $$('[data-depth]', vis);
    let px = 0, py = 0, sy = 0, raf = 0, actif = true;
    const peindre = () => { raf = 0; calques.forEach((c) => { const d = +c.dataset.depth; c.style.transform = `translate3d(${(px * d).toFixed(1)}px, ${(py * d - sy * d * 0.04).toFixed(1)}px, 0)`; }); };
    const demander = () => { if (!raf && actif) raf = requestAnimationFrame(peindre); };
    new IntersectionObserver(([e]) => { actif = e.isIntersecting; }).observe(vis);
    if (fin) vis.closest('.hero').addEventListener('pointermove', (e) => { const r = vis.getBoundingClientRect(); px = (e.clientX - r.left) / r.width - 0.5; py = (e.clientY - r.top) / r.height - 0.5; demander(); });
    addEventListener('scroll', () => { sy = Math.min(scrollY, 600) / 10; demander(); }, { passive: true });
  }

  // 4. Halo lumineux sous le pointeur sur les cartes (pointeur précis uniquement).
  if (fin && !reduit) {
    document.addEventListener('pointermove', (e) => {
      const c = e.target.closest && e.target.closest('.sc, .fam, .cd, .job, .met, .pa-p');
      if (!c) return;
      const r = c.getBoundingClientRect();
      c.style.setProperty('--mx', `${e.clientX - r.left}px`); c.style.setProperty('--my', `${e.clientY - r.top}px`);
    }, { passive: true });
  }

  // 5. Onglets (processus de la page d'accueil) : clavier, transition fluide.
  $$('[data-tabs]').forEach((t) => {
    const btns = $$('[role="tab"]', $('.ptabs-l', t));
    const choisir = (b, focus) => {
      const go = () => {
        btns.forEach((x) => { const on = x === b; x.setAttribute('aria-selected', on); x.tabIndex = on ? 0 : -1; $('#' + x.getAttribute('aria-controls')).hidden = !on; });
        const pa = $('[data-proc]', $('#' + b.getAttribute('aria-controls')));
        if (pa && pa.g7m) pa.g7m.relancer();
      };
      if (!reduit && document.startViewTransition) document.startViewTransition(go); else go();
      if (focus) b.focus();
    };
    btns.forEach((b, i) => {
      b.addEventListener('click', () => choisir(b));
      b.addEventListener('keydown', (e) => { const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (k) { e.preventDefault(); choisir(btns[(i + k + btns.length) % btns.length], true); } if (e.key === 'Home') choisir(btns[0], true); if (e.key === 'End') choisir(btns[btns.length - 1], true); });
    });
  });

  // 6. Processus animés : progression automatique une seule fois à l'entrée dans l'écran, puis navigation libre.
  $$('[data-proc]').forEach((pa) => {
    const btns = $$('.pa-b', pa), pans = $$('.pa-p', pa), n = btns.length, ctl = $('.pa-ctl', pa), play = $('.pa-play', pa);
    pa.classList.add('js');
    ctl.hidden = false;
    let cur = 0, timer = 0, lecture = false;
    const DUREE = 2600;
    const montrer = (i, focus) => {
      cur = (i + n) % n;
      btns.forEach((b, k) => { const on = k === cur; b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1; b.classList.toggle('fait', k < cur); });
      pans.forEach((p, k) => { p.hidden = k !== cur; });
      pa.style.setProperty('--p', n > 1 ? cur / (n - 1) : 1);
      const p = pans[cur];
      if (!reduit) p.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' });
      if (focus) btns[cur].focus();
    };
    const arreter = () => { clearTimeout(timer); lecture = false; play.setAttribute('aria-pressed', 'false'); play.textContent = 'Lecture'; pa.classList.remove('lit'); };
    const avancer = () => { if (cur >= n - 1) { arreter(); return; } montrer(cur + 1); timer = setTimeout(avancer, DUREE); };
    const lancer = () => { if (reduit) return; clearTimeout(timer); lecture = true; play.setAttribute('aria-pressed', 'true'); play.textContent = 'Pause'; pa.classList.add('lit'); if (cur >= n - 1) montrer(0); timer = setTimeout(avancer, DUREE); };
    pa.g7m = { relancer: () => { arreter(); montrer(0); if (pa.dataset.auto !== undefined && !reduit) lancer(); } };
    btns.forEach((b, i) => {
      b.addEventListener('click', () => { arreter(); montrer(i); });
      b.addEventListener('keydown', (e) => { const k = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (k) { e.preventDefault(); arreter(); montrer(cur + k, true); } if (e.key === 'Home') { arreter(); montrer(0, true); } if (e.key === 'End') { arreter(); montrer(n - 1, true); } });
    });
    $('.pa-prev', pa).addEventListener('click', () => { arreter(); montrer(cur - 1); });
    $('.pa-next', pa).addEventListener('click', () => { arreter(); montrer(cur + 1); });
    play.addEventListener('click', () => (lecture ? arreter() : lancer()));
    if (reduit) { play.hidden = true; }
    montrer(0);
    arreter();
    if (pa.dataset.auto !== undefined && !reduit) {
      const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !pa.closest('[hidden]')) { io.disconnect(); lancer(); } }, { threshold: 0.4 });
      io.observe(pa);
    }
    // Ne consomme rien hors écran.
    new IntersectionObserver(([e]) => { if (!e.isIntersecting && lecture) { clearTimeout(timer); } else if (e.isIntersecting && lecture) { clearTimeout(timer); timer = setTimeout(avancer, DUREE); } }).observe(pa);
  });

  // Carrousel : boutons précédent / suivant (défilement natif, clavier avec les flèches).
  $$('[data-car]').forEach((c) => {
    const h = c.previousElementSibling, pas = () => c.firstElementChild ? c.firstElementChild.getBoundingClientRect().width + 16 : 300;
    const p = h && $('.car-p', h), n = h && $('.car-s', h);
    const maj = () => { if (p) p.disabled = c.scrollLeft < 8; if (n) n.disabled = c.scrollLeft + c.clientWidth > c.scrollWidth - 8; };
    p && p.addEventListener('click', () => c.scrollBy({ left: -pas(), behavior: reduit ? 'auto' : 'smooth' }));
    n && n.addEventListener('click', () => c.scrollBy({ left: pas(), behavior: reduit ? 'auto' : 'smooth' }));
    c.addEventListener('keydown', (e) => { if (e.key === 'ArrowRight') { e.preventDefault(); c.scrollBy({ left: pas() }); } if (e.key === 'ArrowLeft') { e.preventDefault(); c.scrollBy({ left: -pas() }); } });
    c.addEventListener('scroll', maj, { passive: true }); maj();
  });

  // 7. Cartes et blocs : apparition en cascade par groupe.
  if (!reduit) {
    $$('.g3, .g2, .g4, .g5, .fams, .metiers, .jobs, .kpis').forEach((g) => { [...g.children].forEach((c, i) => c.style.setProperty('--d', `${Math.min(i, 8) * 70}ms`)); });
  }

  // 8. Validation des formulaires : petite secousse du champ en erreur, coche animée au succès.
  if (!reduit) {
    document.addEventListener('submit', () => setTimeout(() => $$('.f.bad').slice(0, 1).forEach((f) => f.animate([{ transform: 'translateX(0)' }, { transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'translateX(-3px)' }, { transform: 'none' }], { duration: 360 })), 30), true);
    new MutationObserver((ms) => ms.forEach((m) => { const b = m.target; if (m.attributeName === 'hidden' && b.classList && b.classList.contains('ok') && !b.hidden) b.classList.add('anim'); })).observe(document.body, { subtree: true, attributes: true, attributeFilter: ['hidden'] });
  }
})();
