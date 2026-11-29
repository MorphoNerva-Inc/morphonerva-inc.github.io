// Theme management and mobile nav
(function() {
  const root = document.documentElement;
  const themeToggle = document.getElementById('theme-toggle');
  const themeIcon = document.getElementById('theme-icon');
  const themeText = document.getElementById('theme-text');
  const mobileToggle = document.getElementById('mobile-toggle');
  const mainNav = document.getElementById('main-nav');

  function getPreferredTheme() {
    const saved = localStorage.getItem('theme');
    if (saved) return saved;
    return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
  }

  function setTheme(theme) {
    root.setAttribute('data-theme', theme);
    localStorage.setItem('theme', theme);
    if (themeIcon && themeText) {
      if (theme === 'dark') {
        themeIcon.innerHTML = '&#9728;'; // Sun symbol
        themeText.textContent = 'Light';
      } else {
        themeIcon.innerHTML = '&#9790;'; // Moon symbol
        themeText.textContent = 'Dark';
      }
    }
  }

  // Initial theme setup
  const currentTheme = getPreferredTheme();
  setTheme(currentTheme);

  if (themeToggle) {
    themeToggle.addEventListener('click', () => {
      const active = root.getAttribute('data-theme') || (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
      setTheme(active === 'dark' ? 'light' : 'dark');
    });
  }

  // Mobile menu toggle
  if (mobileToggle && mainNav) {
    mobileToggle.addEventListener('click', () => {
      const isOpen = mainNav.classList.contains('open');
      if (isOpen) {
        mainNav.classList.remove('open');
        mobileToggle.setAttribute('aria-expanded', 'false');
      } else {
        mainNav.classList.add('open');
        mobileToggle.setAttribute('aria-expanded', 'true');
      }
    });
  }

  // Listen to system theme changes if user hasn't explicitly set preference
  window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', (e) => {
    if (!localStorage.getItem('theme')) {
      setTheme(e.matches ? 'dark' : 'light');
    }
  });
})();

// Scroll reveal and the event-driven explainer (v2.1). Both respect prefers-reduced-motion.
(function() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (!reduce && 'IntersectionObserver' in window) {
    document.documentElement.classList.add('js-reveal');
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    document.querySelectorAll('.reveal').forEach((el) => io.observe(el));
  }

  // Idealized model, no measured numbers: clock-driven work is constant;
  // event-driven work = fixed overhead + a share proportional to activity.
  const slider = document.getElementById('activity');
  if (slider) {
    const eventBar = document.getElementById('bar-event');
    const word = document.getElementById('activity-word');
    const OVERHEAD = 10;
    const update = () => {
      const a = Number(slider.value);
      eventBar.style.width = (OVERHEAD + (100 - OVERHEAD) * a / 100) + '%';
      word.textContent = a < 20 ? 'quiet' : a < 50 ? 'some motion' : a < 80 ? 'busy' : 'everything changing';
    };
    slider.addEventListener('input', update);
    update();
  }
})();

// v2.3 (MORP-55): hero canvas and explainer stream. Illustrations of public concepts only:
// made-up events and a textbook integrate-and-fire rule, not a model of MorphoNerva hardware.
(function() {
  const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function fitCanvas(c) {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const r = c.getBoundingClientRect();
    c.width = Math.max(1, Math.round(r.width * dpr));
    c.height = Math.max(1, Math.round(r.height * dpr));
    const ctx = c.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { ctx, w: r.width, h: r.height };
  }

  // Runs step(dt) + draw() on animation frames while the canvas is on screen and the tab is visible.
  function animate(canvas, step, draw) {
    let visible = true, last = 0, raf = 0;
    const loop = (t) => {
      const dt = last ? Math.min((t - last) / 1000, 0.05) : 0.016;
      last = t; step(dt); draw(); raf = requestAnimationFrame(loop);
    };
    const start = () => { if (!raf && visible && !document.hidden) { last = 0; raf = requestAnimationFrame(loop); } };
    const stop = () => { cancelAnimationFrame(raf); raf = 0; };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver((es) => { visible = es[0].isIntersecting; visible ? start() : stop(); }).observe(canvas);
    }
    document.addEventListener('visibilitychange', () => (document.hidden ? stop() : start()));
    start();
  }

  // ---------------------------------------------------------------- hero: events -> spiking core
  const hero = document.getElementById('hero-canvas');
  if (hero) {
    let S = fitCanvas(hero);
    const COLS = 7, ROWS = 5;
    let nodes = [], lanes = [], packets = [], t = 0;
    const AMBER = '242,154,56', CYAN = '79,199,204';

    function layout() {
      const x0 = S.w * (S.w < 700 ? 0.18 : 0.50), x1 = S.w * 0.86, y0 = S.h * 0.18, y1 = S.h * 0.82;
      nodes = [];
      for (let r = 0; r < ROWS; r++) for (let c = 0; c < COLS; c++) {
        nodes.push({ x: x0 + (x1 - x0) * c / (COLS - 1), y: y0 + (y1 - y0) * r / (ROWS - 1), v: 0, flash: 0, r, c });
      }
      lanes = []; for (let r = 0; r < ROWS; r++) lanes.push(y0 + (y1 - y0) * r / (ROWS - 1));
    }
    layout();
    const node = (r, c) => nodes[r * COLS + c];

    // Bursty input: mostly quiet, with occasional bursts on a few lanes (the world changing).
    function rate(time) {
      const burst = Math.max(0, Math.sin(time * 0.55)) ** 6 + Math.max(0, Math.sin(time * 0.31 + 2)) ** 8;
      return 0.6 + 26 * burst;
    }
    function step(dt) {
      t += dt;
      const n = rate(t) * dt;
      for (let k = 0; k < n || Math.random() < n - k; k++) {
        const r = Math.floor(Math.random() * ROWS);
        packets.push({ x: S.w + 6, y: lanes[r] + (Math.random() - 0.5) * 6, r, target: COLS - 1, kind: 'in', sp: 260 + Math.random() * 120 });
        if (k > 40) break;
      }
      for (const p of packets) {
        p.x -= p.sp * dt;
        const tgt = p.kind === 'in' ? node(p.r, p.target) : p.to;
        if (p.kind === 'in' && p.x <= tgt.x) { tgt.v += 0.34; p.dead = true; }
        if (p.kind === 'syn') {
          p.u += dt * 2.6; p.x = p.from.x + (p.to.x - p.from.x) * p.u; p.y = p.from.y + (p.to.y - p.from.y) * p.u;
          if (p.u >= 1) { p.to.v += 0.3; p.dead = true; }
        }
      }
      packets = packets.filter((p) => !p.dead);
      for (const nd of nodes) {
        nd.v *= Math.exp(-dt * 1.1);            // leak
        nd.flash = Math.max(0, nd.flash - dt * 1.8);
        if (nd.v >= 1) {                         // fire, reset, pass a spike inward
          nd.v = 0; nd.flash = 1;
          const nc = nd.c - 1;
          if (nc >= 0) for (const dr of [-1, 0, 1]) {
            const rr = nd.r + dr;
            if (rr >= 0 && rr < ROWS && Math.random() < 0.7) packets.push({ kind: 'syn', from: nd, to: node(rr, nc), u: 0, x: nd.x, y: nd.y });
          }
        }
      }
    }
    function draw() {
      const c = S.ctx;
      c.clearRect(0, 0, S.w, S.h);
      // faint synapse mesh
      c.lineWidth = 1;
      for (const nd of nodes) if (nd.c > 0) for (const dr of [-1, 0, 1]) {
        const rr = nd.r + dr; if (rr < 0 || rr >= ROWS) continue;
        const o = node(rr, nd.c - 1);
        c.strokeStyle = `rgba(138,164,214,${0.07 + 0.25 * nd.flash})`;
        c.beginPath(); c.moveTo(nd.x, nd.y); c.lineTo(o.x, o.y); c.stroke();
      }
      // input lanes from the sensor edge
      for (const y of lanes) {
        c.strokeStyle = 'rgba(138,164,214,0.10)';
        c.beginPath(); c.moveTo(node(0, COLS - 1).x, y); c.lineTo(S.w, y); c.stroke();
      }
      // packets
      for (const p of packets) {
        const col = p.kind === 'in' ? CYAN : AMBER;
        c.fillStyle = `rgba(${col},0.95)`; c.beginPath(); c.arc(p.x, p.y, p.kind === 'in' ? 2.6 : 2.2, 0, Math.PI * 2); c.fill();
        if (p.kind === 'in') { c.strokeStyle = `rgba(${col},0.35)`; c.beginPath(); c.moveTo(p.x, p.y); c.lineTo(p.x + 16, p.y); c.stroke(); }
      }
      // neurons: ring shows membrane potential, flash on spike
      for (const nd of nodes) {
        const glow = nd.flash;
        if (glow > 0) {
          const g = c.createRadialGradient(nd.x, nd.y, 0, nd.x, nd.y, 26);
          g.addColorStop(0, `rgba(${AMBER},${0.55 * glow})`); g.addColorStop(1, `rgba(${AMBER},0)`);
          c.fillStyle = g; c.beginPath(); c.arc(nd.x, nd.y, 26, 0, Math.PI * 2); c.fill();
        }
        c.fillStyle = glow > 0.05 ? `rgba(${AMBER},${0.5 + 0.5 * glow})` : 'rgba(30,42,70,1)';
        c.beginPath(); c.arc(nd.x, nd.y, 6, 0, Math.PI * 2); c.fill();
        c.strokeStyle = 'rgba(138,164,214,0.35)'; c.lineWidth = 1.2;
        c.beginPath(); c.arc(nd.x, nd.y, 10, 0, Math.PI * 2); c.stroke();
        if (nd.v > 0.02) {
          c.strokeStyle = `rgba(${CYAN},0.9)`; c.lineWidth = 2.2;
          c.beginPath(); c.arc(nd.x, nd.y, 10, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(nd.v, 1)); c.stroke();
        }
      }
      c.fillStyle = 'rgba(159,178,217,0.55)'; c.font = '11px ui-monospace, Consolas, monospace'; c.textAlign = 'right';
      c.fillText('ILLUSTRATION: EVENTS IN, SPIKES OUT', S.w - 16, S.h - 14);
    }
    window.addEventListener('resize', () => { S = fitCanvas(hero); layout(); packets = []; if (reduce) { warm(); draw(); } });
    function warm() { for (let i = 0; i < 260; i++) step(1 / 60); t = 3.0; for (let i = 0; i < 40; i++) step(1 / 60); }
    if (reduce) { warm(); draw(); } else { animate(hero, step, draw); }
  }

  // ---------------------------------------------------------------- explainer: presets, stream, tips
  const slider = document.getElementById('activity');
  const stream = document.getElementById('stream');
  if (slider) {
    const presets = document.querySelectorAll('.preset');
    const ratio = document.getElementById('ratio-value');
    const tipE = document.getElementById('tip-event');
    const OVERHEAD = 10;
    const sync = () => {
      const a = Number(slider.value);
      const work = OVERHEAD + (100 - OVERHEAD) * a / 100;
      if (ratio) ratio.textContent = Math.round(work) + '%';
      if (tipE) tipE.textContent = 'toy model: ' + Math.round(work) + '% of the fixed-rate work';
      presets.forEach((b) => b.setAttribute('aria-pressed', String(Math.abs(Number(b.dataset.value) - a) < 3)));
    };
    presets.forEach((b) => b.addEventListener('click', () => {
      slider.value = b.dataset.value; slider.dispatchEvent(new Event('input'));
    }));
    slider.addEventListener('input', sync); sync();

    if (stream) {
      let S = fitCanvas(stream);
      const CH = 12, STEP_PX = 14;
      let cols = [], acc = 0;
      const newCol = () => {
        const a = Number(slider.value) / 100;
        // a "scene" where change is clustered: a moving blob of active channels
        const centre = (Date.now() / 900) % CH;
        const ev = [];
        for (let i = 0; i < CH; i++) {
          const near = Math.exp(-((i - centre) ** 2) / 6);
          if (Math.random() < a * (0.35 + 0.65 * near)) ev.push(i);
        }
        return ev;
      };
      const fill = () => { cols = []; for (let x = 0; x < S.w / STEP_PX + 2; x++) cols.push(newCol()); };
      fill();
      const stepS = (dt) => { acc += dt * 60; while (acc >= STEP_PX) { acc -= STEP_PX; cols.shift(); cols.push(newCol()); } };
      const drawS = () => {
        const c = S.ctx, h = S.h, half = h / 2, pad = 10, dy = (half - 2 * pad) / (CH - 1);
        c.clearRect(0, 0, S.w, h);
        c.strokeStyle = 'rgba(138,164,214,0.25)'; c.beginPath(); c.moveTo(0, half); c.lineTo(S.w, half); c.stroke();
        c.font = '10px ui-monospace, Consolas, monospace'; c.fillStyle = 'rgba(201,214,242,0.8)'; c.textAlign = 'left';
        c.fillText('FIXED-RATE: EVERY CHANNEL, EVERY STEP', 8, 12);
        c.fillText('EVENT-DRIVEN: ONLY CHANGES', 8, half + 12);
        cols.forEach((ev, k) => {
          const x = k * STEP_PX - acc + 4;   // oldest column on the left; the stream scrolls left
          if (x < 0 || x > S.w) return;
          for (let i = 0; i < CH; i++) { c.fillStyle = 'rgba(91,120,184,0.75)'; c.fillRect(x, pad + 8 + i * dy * 0.86, 3, 3); }
          for (const i of ev) { c.fillStyle = 'rgba(242,154,56,0.95)'; c.beginPath(); c.arc(x + 1.5, half + pad + 8 + i * dy * 0.86, 2.4, 0, Math.PI * 2); c.fill(); }
        });
      };
      slider.addEventListener('input', () => { if (reduce) { fill(); drawS(); } });
      window.addEventListener('resize', () => { S = fitCanvas(stream); fill(); drawS(); });
      if (reduce) { drawS(); } else { animate(stream, stepS, drawS); }
    }
  }
})();
