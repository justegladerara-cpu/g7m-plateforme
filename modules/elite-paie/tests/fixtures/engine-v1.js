/* Elite Paie — moteur de calcul de paie Congo-Brazzaville (barème ITS 2026, loi de finances n° 42-2025) */
(function (g) {
  const DEFAULT_RATES = {
    cnssSal: 0.04, cnssPension: 0.08, plafondPension: 1200000,
    pf: 0.1003, at: 0.0225, plafondPF: 600000,
    tus: 0.075, abattement: 0.20,
    camuSolidarite: 0.005, seuilCamu: 500000,
    camuCaisse: false, camuCaisseSal: 0.0227, camuCaissePat: 0.0455,
    tol: 1000,
    tranches: [[615000, 0], [1500000, 0.10], [3500000, 0.15], [5000000, 0.20], [Infinity, 0.30]],
    forfait: 1200,
  };

  function parts(marie, enfants) {
    enfants = Math.max(0, Math.floor(+enfants || 0));
    let p = marie ? 2 : 1;
    if (enfants > 0) p += marie ? 0.5 * enfants : 1 + 0.5 * (enfants - 1);
    return Math.min(6.5, p);
  }

  function impotParPart(q, R) {
    if (q <= 0) return 0;
    let tax = R.forfait, prev = R.tranches[0][0];
    for (let i = 1; i < R.tranches.length; i++) {
      const [lim, taux] = R.tranches[i];
      if (q > prev) tax += (Math.min(q, lim) - prev) * taux;
      prev = lim;
    }
    return tax;
  }

  /* e = { base, primes, anciennete (%), nonImposable, marie, enfants, partsForcees } */
  function calcul(e, rates) {
    const R = Object.assign({}, DEFAULT_RATES, rates || {});
    const base = +e.base || 0;
    const anc = Math.round(base * (+e.anciennete || 0) / 100);
    const primes = +e.primes || 0;
    const brut = base + anc + primes;
    const nonImp = +e.nonImposable || 0;
    const cnss = Math.round(Math.min(brut, R.plafondPension) * R.cnssSal);
    const nbParts = +e.partsForcees || parts(e.marie, e.enfants);
    const annuelNet = (brut - cnss) * 12;
    const imposable = Math.floor(annuelNet * (1 - R.abattement) / 1000) * 1000;
    const itsAnnuel = brut > 0 ? Math.round(impotParPart(imposable / nbParts, R) * nbParts) : 0;
    const its = Math.round(itsAnnuel / 12);
    const camu = Math.round(Math.max(0, brut - cnss - R.seuilCamu) * R.camuSolidarite);
    const camuC = R.camuCaisse ? Math.round(brut * R.camuCaisseSal) : 0;
    const tol = brut > 0 ? R.tol : 0;
    const retenues = cnss + its + camu + camuC + tol;
    const net = brut - retenues + nonImp;
    const pPension = Math.round(Math.min(brut, R.plafondPension) * R.cnssPension);
    const pPF = Math.round(Math.min(brut, R.plafondPF) * R.pf);
    const pAT = Math.round(Math.min(brut, R.plafondPF) * R.at);
    const pTUS = Math.round(brut * R.tus);
    const pCamu = R.camuCaisse ? Math.round(brut * R.camuCaissePat) : 0;
    const patronal = pPension + pPF + pAT + pTUS + pCamu;
    return {
      base, anc, primes, brut, nonImp, cnss, nbParts, imposable, itsAnnuel, its, camu, camuC, tol,
      retenues, net, pPension, pPF, pAT, pTUS, pCamu, patronal, cout: brut + nonImp + patronal,
      tauxPrelevement: brut ? retenues / brut : 0,
    };
  }

  /* Remonte du net souhaité au salaire de base (primes/indemnités fixées) */
  function inverse(netVoulu, e, rates) {
    let lo = 0, hi = Math.max(1, netVoulu) * 3 + 100000;
    for (let i = 0; i < 80; i++) {
      const mid = (lo + hi) / 2;
      const r = calcul(Object.assign({}, e, { base: mid }), rates);
      if (r.net < netVoulu) lo = mid; else hi = mid;
    }
    return Math.ceil(hi);
  }

  const fmt = (n) => Math.round(n).toLocaleString('fr-FR').replace(/ | /g, ' ');
  g.Paie = { calcul, inverse, parts, DEFAULT_RATES, fmt };
})(typeof window !== 'undefined' ? window : globalThis);

