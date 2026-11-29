/* old-home-new.cn — Bewegung. Ohne dieses Skript ist alles sichtbar (siehe html.js im CSS). */
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];

  /* Kopfleiste: Hintergrund, sobald gescrollt */
  const top = document.querySelector('[data-top]');
  const solid = () => top && top.classList.toggle('is-solid', scrollY > 24);

  /* Einblenden beim Hereinscrollen */
  const io = 'IntersectionObserver' in window && !still
    ? new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } }), { rootMargin: '0px 0px -10% 0px' })
    : null;
  $$('.reveal, .statement, .bridge').forEach((el) => (io ? io.observe(el) : el.classList.add('in')));

  /* Szenen: Fortschritt 0…1 je Bereich, schaltet [data-at]-Elemente an und zeichnet Linien */
  const desktop = matchMedia('(min-width: 761px)');
  const routes = $$('.route').map((svg) => {
    const p = svg.querySelector('.drawn'), head = svg.querySelector('.head');
    const len = p.getTotalLength();
    p.style.strokeDasharray = `${len} ${len}`;
    // Drei Wege zwischen zwei Häfen (Luft, Zug, See) mit je einem Symbol
    const span = (el) => ({ from: Number(el.dataset.from), to: Number(el.dataset.to) });
    const ways = $$('.way', svg).map((el) => { const l = el.getTotalLength(); el.style.strokeDasharray = `${l} ${l}`; return { el, len: l, k: el.dataset.way, ...span(el) }; });
    const movers = $$('.mover', svg).map((el) => ({ el, way: ways.find((w) => w.k === el.dataset.way), ...span(el) }));
    return { svg, p, head, len, ways, movers };
  });
  $$('.map .link').forEach((l) => l.setAttribute('pathLength', '1'));

  const scopes = [
    ...$$('.stage'),
    ...$$('[data-scene]').filter((s) => !s.closest('.stage')),
  ];

  const progress = (el) => {
    const r = el.getBoundingClientRect(), vh = innerHeight;
    if (el.classList.contains('stage') && desktop.matches) return clamp((-r.top) / Math.max(1, r.height - vh) * 1.15);
    // Karte (Wunsch des Nutzers, 25.11.2026): die Linien gehen von Bremerhaven aus, also erst starten, wenn Bremerhaven
    // gut im Bild ist (bei 80 % der Bildhöhe), fertig, wenn es bei knapp 40 % steht. Vorher lag Bremerhaven beim Start
    // auf dem Desktop noch unterhalb des Bildschirms
    if (el.dataset.scene === 'network') {
      const hub = el.querySelector('.hub');
      if (hub) { const h = hub.getBoundingClientRect(); return clamp((vh * 0.8 - (h.top + h.height / 2)) / (vh * 0.42)); }
    }
    return clamp((vh * 0.82 - r.top) / Math.max(1, r.height * 0.9));
  };

  const paint = (el, p) => {
    $$('[data-at]', el).forEach((n) => n.classList.toggle('on', p >= Number(n.dataset.at) - 0.001));
    $$('.doc', el).forEach((d, i, all) => d.classList.toggle('on', p >= (i + 0.6) / all.length));
    routes.filter((r) => el.contains(r.svg)).forEach((r) => {
      r.p.style.strokeDashoffset = (r.len * (1 - p)).toFixed(1);
      if (r.head) { const pt = r.p.getPointAtLength(r.len * p); r.head.setAttribute('cx', pt.x.toFixed(1)); r.head.setAttribute('cy', pt.y.toFixed(1)); }
      const part = (n) => clamp((p - n.from) / Math.max(1e-6, n.to - n.from));
      r.ways.forEach((w) => { w.el.style.strokeDashoffset = (w.len * (1 - part(w))).toFixed(1); });
      if (still) return;
      let moving = false;
      r.movers.forEach((m) => {
        const k = part(m), at = (q) => (m.way ? m.way.el.getPointAtLength(m.way.len * q) : r.p.getPointAtLength(r.len * (m.from + (m.to - m.from) * q)));
        const pt = at(k);
        let rot = '';
        if (m.el.dataset.way === 'air') { const a = at(Math.max(0, k - 0.01)), b = at(Math.min(1, k + 0.01)); rot = ` rotate(${(Math.atan2(b.y - a.y, b.x - a.x) * 180 / Math.PI).toFixed(1)})`; }
        m.el.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})${rot}`);
        m.el.style.opacity = clamp(Math.min(k / 0.04, (1 - k) / 0.06)).toFixed(3);
        if (k > 0 && k < 1) moving = true;
      });
      if (r.head) r.head.style.opacity = moving ? 0 : 1;
    });
  };

  const frame = () => { solid(); if (!still) scopes.forEach((s) => paint(s, progress(s))); };
  if (still) scopes.forEach((s) => paint(s, 1));

  let wait = false;
  addEventListener('scroll', () => { if (!wait) { wait = true; requestAnimationFrame(() => { wait = false; frame(); }); } }, { passive: true });
  addEventListener('resize', frame, { passive: true });
  frame();

  /* Hintergrundraster, langsam mitlaufend */
  const cv = document.querySelector('canvas.grid');
  if (cv && cv.getContext && !still) {
    const g = cv.getContext('2d');
    let w = 0, h = 0; const dpr = Math.min(2, devicePixelRatio || 1);
    const size = () => { w = cv.width = innerWidth * dpr; h = cv.height = innerHeight * dpr; };
    size(); addEventListener('resize', size, { passive: true });
    const draw = (t) => {
      g.clearRect(0, 0, w, h);
      const s = 48 * dpr, o = (t / 95 + scrollY * dpr * 0.15) % s;
      g.strokeStyle = 'rgba(244,246,248,0.04)'; g.lineWidth = 1; g.beginPath();
      for (let x = -s + (t / 95) % s; x < w + s; x += s) { g.moveTo(x, 0); g.lineTo(x, h); }
      for (let y = -s + o; y < h + s; y += s) { g.moveTo(0, y); g.lineTo(w, y); }
      g.stroke();
      requestAnimationFrame(draw);
    };
    requestAnimationFrame(draw);
  }

  /* Formular */
  const form = document.querySelector('[data-form]');
  if (form) {
    const status = form.querySelector('.form__status'), btn = form.querySelector('button');
    form.addEventListener('input', (ev) => ev.target.removeAttribute('aria-invalid'));
    form.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      let ok = true;
      $$('[required]', form).forEach((f) => { const bad = f.type === 'checkbox' ? !f.checked : !f.value.trim() || (f.type === 'email' && !/^\S+@\S+\.\S+$/.test(f.value)); f.setAttribute('aria-invalid', bad); if (bad && ok) { f.focus(); ok = false; } });
      if (!ok) return;
      if (form._honey && form._honey.value) return;
      status.className = 'form__status'; status.textContent = form.dataset.sending; btn.disabled = true;
      try {
        const res = await fetch(form.dataset.endpoint, { method: 'POST', headers: { Accept: 'application/json', 'Content-Type': 'application/json' }, body: JSON.stringify(Object.fromEntries(new FormData(form))) });
        if (!res.ok) throw new Error(res.status);
        status.className = 'form__status ok'; status.textContent = form.dataset.success; form.reset();
      } catch {
        status.className = 'form__status err'; status.textContent = form.dataset.error; btn.disabled = false;
      }
    });
  }
})();
