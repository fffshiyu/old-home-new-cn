/* Design „ds“ (festgeschrieben aus Variante v9). Läuft zusätzlich zu site.js, nur auf Seiten mit <body class="ds">.
   Rot = alt/problematisch, Grün = Lösung, Blau = Innovation. */
(() => {
  const still = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (x) => Math.max(0, Math.min(1, x));
  const desktop = matchMedia('(min-width: 761px)');
  const tasks = [];

  // Fortschritt der langen, angehefteten Bühne (gleiche Rechnung wie in site.js)
  const stageP = (el) => {
    const r = el.getBoundingClientRect(), vh = innerHeight;
    if (desktop.matches) return clamp((-r.top) / Math.max(1, r.height - vh) * 1.15);
    return clamp((vh * 0.82 - r.top) / Math.max(1, r.height * 0.9));
  };

  /* 1. Hintergrundfarbe folgt dem Abschnitt in der Bildschirmmitte, weich überblendet */
  const TONES = { red: [253, 83, 83], green: [49, 200, 75], blue: [32, 112, 196] };
  // Auf Dunkel die leuchtenden Logo-Töne, Blau heller — sonst versinkt es im Schwarz
  const TONES_DARK = { red: [253, 83, 83], green: [49, 218, 75], blue: [94, 162, 232] };
  const html = document.documentElement;
  // Farbe je Abschnitt (fehlt sie hier, gilt data-tone im HTML)
  const TONE = { steps: 'blue', fit: 'blue', faq: 'blue' };
  // Stärke je Abschnitt: kräftig an den wichtigen Stellen, dazwischen zarter.
  // Im Ablauf folgt sie dem Fortschritt der Route: zart am Werk, kräftig beim Kunden.
  const STRENGTH = { hero: 0.07, problem: 0.24, services: 0.12, difference: 0.32, benefits: 0.12, steps: 0.24, fit: 0.11, values: 0.24, faq: 0.09, contact: 0.28 };
  const strengthOf = (s) => (s.id === 'steps' ? 0.24 + 0.12 * stageP(s) : STRENGTH[s.id] ?? 0.15);
  const toneOf = (s) => TONE[s.id] || s.dataset.tone;
  const amb = document.querySelector('.amb');
  const secs = $$('main > section');
  const lastPain = $$('#problem .pain').pop();
  if (amb) tasks.push(() => {
    const vh = innerHeight, lo = vh * 0.25, hi = vh * 0.75, win = hi - lo;
    let r = 0, g = 0, bl = 0, a = 0, w = 0;
    const per = {};
    secs.forEach((s) => {
      const rc = s.getBoundingClientRect();
      const ov = Math.max(0, Math.min(hi, rc.bottom) - Math.max(lo, rc.top)) / win;
      const tone = toneOf(s);
      if (!ov || !tone) return;
      // Probleme: sobald die letzte Zeile gelöst wird, wechselt der Abschnitt nach Grün (gelöst = grün),
      // damit der Übergang zum nächsten Abschnitt nicht weiß wirkt
      let mix = [[tone, 1]];
      if (s.id === 'problem' && lastPain) {
        // erst ab „gelöst“ (Mitte), über eine lange Strecke und weich an- und auslaufend
        const f0 = clamp((vh * 0.5 - lastPain.getBoundingClientRect().top) / (vh * 1.0)), f = f0 * f0 * (3 - 2 * f0);
        mix = [[tone, 1 - f], ['green', f]];
      }
      // Ablauf: beginnt grün und wird mit der Route blau (China → Europa), am Ende ganz blau.
      // Grün + Blau ergibt Türkis, keinen trüben Mischton, daher hier ohne Zurücknehmen (perKey)
      let perKey = null;
      if (s.id === 'steps') {
        const f = stageP(s);
        mix = [['green', 1 - f], ['blue', f]];
        perKey = f < 0.5 ? 'green' : 'blue';
      }
      mix.forEach(([tn, k]) => {
        if (!k) return;
        const t = (html.classList.contains('dark') ? TONES_DARK : TONES)[tn], o = ov * k;
        r += t[0] * o; g += t[1] * o; bl += t[2] * o; a += strengthOf(s) * o; w += o;
        per[perKey || tn] = (per[perKey || tn] || 0) + o;
      });
    });
    // Farbe als drei einzelne Zahlen: in design.css registriert, damit sie weich überblenden (transition)
    if (w) { amb.style.setProperty('--amb-r', Math.round(r / w)); amb.style.setProperty('--amb-g', Math.round(g / w)); amb.style.setProperty('--amb-b', Math.round(bl / w)); }
    // Beim Wechsel zweier Farben kurz zurücknehmen, sonst entsteht ein Mischton (Rot + Grün = Oliv)
    if (w) a *= Math.pow(Math.max(...Object.values(per)) / w, 3);
    // Insgesamt zart: Spitzen über 0,10 halbiert, danach alles × 0,85 (stärkste Stelle ≈ 0,20)
    a = (a > 0.1 ? 0.1 + (a - 0.1) * 0.5 : a) * 0.85;
    // Auf Dunkel wirkt Farbe satter: dort zusätzlich × 0,8
    if (html.classList.contains('dark')) a *= 0.8;
    amb.style.setProperty('--amb-a', a.toFixed(3));
  });

  /* 2. Probleme werden gelöst, sobald sie die obere Bildschirmhälfte erreichen */
  const pains = $$('.pain');
  if (still) pains.forEach((p) => p.classList.add('solved'));
  else tasks.push(() => { const line = innerHeight * 0.5; pains.forEach((p) => p.classList.toggle('solved', p.getBoundingClientRect().top < line)); });

  /* 3. Route: zwischen zwei Stationen je eine rote Hürde, die beim Vorbeifahren abgehakt wird */
  const NS = 'http://www.w3.org/2000/svg';
  const hurdles = $$('.route').flatMap((svg) => {
    const path = svg.querySelector('.drawn'), len = path.getTotalLength();
    const at = $$('.node', svg).map((n) => Number(n.dataset.at));
    // keine Hürde auf der Strecke mit den drei Wegen (Luft, Zug, See): dort fahren die Symbole
    const skip = svg.dataset.skip === undefined ? -1 : Number(svg.dataset.skip);
    return at.slice(0, -1).flatMap((a, i) => (i === skip ? [] : [i])).map((i) => { const a = at[i];
      const p = (a + at[i + 1]) / 2, pt = path.getPointAtLength(len * p);
      const g = document.createElementNS(NS, 'g');
      g.setAttribute('class', 'hurdle');
      g.setAttribute('transform', `translate(${pt.x.toFixed(1)} ${pt.y.toFixed(1)})`);
      g.innerHTML = '<circle r="9"/><path class="x" d="M-3.4-3.4 3.4 3.4M3.4-3.4-3.4 3.4"/><path class="ok" d="M-4 .2-1.2 3 4.2-2.8"/>';
      path.parentNode.insertBefore(g, svg.querySelector('.head'));
      return { g, p };
    });
  });
  const stage = document.querySelector('.stage');
  if (stage) tasks.push(() => { const p = still ? 1 : stageP(stage); hurdles.forEach((h) => h.g.classList.toggle('cleared', p >= h.p)); });

  /* 4. Scroll-Effekte für Überschriften und Text */
  if (!still) {
    const zh = document.documentElement.lang.startsWith('zh');
    // Text in einzelne Wörter (Chinesisch: Zeichen) zerlegen, verschachtelte Spans (.hl) bleiben erhalten
    const split = (el, cls) => {
      const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT), nodes = [];
      while (walk.nextNode()) nodes.push(walk.currentNode);
      let i = 0;
      nodes.forEach((n) => {
        const parts = zh ? [...n.textContent] : n.textContent.split(/(\s+)/);
        const frag = document.createDocumentFragment();
        parts.forEach((p) => {
          if (!p) return;
          if (/^\s+$/.test(p)) { frag.append(p); return; }
          const s = document.createElement('span'); s.className = cls; s.style.setProperty('--wi', i++); s.textContent = p; frag.append(s);
        });
        n.replaceWith(frag);
      });
      return i;
    };

    // Überschriften: Wort für Wort aus der Unschärfe
    $$('.sec h2.reveal').forEach((h) => { split(h, 'w'); h.classList.add('words'); });

    // Einleitungstexte füllen sich beim Scrollen von blass zu dunkel
    const fills = $$('.sec .lead').map((el) => { const n = split(el, 'f'); el.classList.add('fill'); return { el, words: $$('.f', el), n }; });
    tasks.push(() => {
      const vh = innerHeight;
      fills.forEach(({ el, words, n }) => {
        const p = clamp((vh * 0.88 - el.getBoundingClientRect().top) / (vh * 0.45));
        const lit = Math.round(p * n);
        words.forEach((w, i) => w.classList.toggle('lit', i < lit));
      });
    });

    // Kernaussage wächst beim Heranscrollen
    const big = document.querySelector('.statement .big'), st = document.querySelector('.statement');
    if (big && st) tasks.push(() => {
      const p = clamp((innerHeight - st.getBoundingClientRect().top) / (innerHeight * 0.9));
      big.style.transform = `scale(${(0.9 + 0.1 * p).toFixed(4)})`;
      big.style.opacity = (0.35 + 0.65 * p).toFixed(3);
    });

    // Einstieg: Text gleitet langsamer weg und blendet aus, der Globus hat eigene Tiefe
    const hin = document.querySelector('.hero__in'), globe = document.querySelector('.hero__globe');
    const facts = document.querySelector('.hero .facts'), heroEl = document.querySelector('.hero');
    tasks.push(() => {
      const y = Math.min(scrollY, innerHeight * 1.2);
      if (hin) {
        // Parallaxe nur so weit, wie unter den Kennwerten Platz ist — sonst wird der Text am Rand
        // abgeschnitten oder schiebt sich in den nächsten Abschnitt (wie bei .de, Website2)
        const cur = parseFloat(hin.dataset.t || 0);
        const room = heroEl ? heroEl.getBoundingClientRect().bottom - ((facts || hin).getBoundingClientRect().bottom - cur) - 24 : 0;
        const t = Math.max(0, Math.min(y * 0.28, room));
        hin.dataset.t = t;
        hin.style.transform = `translateY(${t.toFixed(1)}px)`;
        // Ausblenden erst, wenn die Kennwerte gelesen sind: voll sichtbar, bis ihre Oberkante
        // die Bildschirmmitte erreicht, ganz weg bei 10 % von oben
        const ft = (facts || hin).getBoundingClientRect().top;
        hin.style.opacity = clamp((ft - innerHeight * 0.1) / (innerHeight * 0.4)).toFixed(3);
      }
      if (globe) globe.style.setProperty('--py', `${(y * 0.12).toFixed(1)}px`);
    });
  }

  /* 5. Fortschrittslinie unter der Kopfleiste (Logo-Farben) */
  const top = document.querySelector('[data-top]');
  if (top) tasks.push(() => { const max = document.documentElement.scrollHeight - innerHeight; top.style.setProperty('--sp', max > 0 ? Math.min(1, scrollY / max).toFixed(4) : 0); });

  const frame = () => tasks.forEach((t) => t());

  let wait = false;
  addEventListener('scroll', () => { if (!wait) { wait = true; requestAnimationFrame(() => { wait = false; frame(); }); } }, { passive: true });
  addEventListener('resize', frame, { passive: true });
  frame();
})();
