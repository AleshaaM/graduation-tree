(() => {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const svg = $('tree'), hint = $('hint'), again = $('again');
  const NS = 'http://www.w3.org/2000/svg';

  // seeded randomness keeps the tree's composition the same every time
  let seed = 27;
  const rnd = (a = 0, b = 1) => { seed = (seed * 16807) % 2147483647; return a + (seed / 2147483647) * (b - a); };
  const rand = (a, b) => a + Math.random() * (b - a);
  const pick = (l) => l[Math.floor(Math.random() * l.length)];
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const ease = (t) => t * t * (3 - 2 * t);

  function make(tag, attrs = {}, parent) {
    const el = document.createElementNS(NS, tag);
    for (const k in attrs) el.setAttribute(k, attrs[k]);
    if (parent) parent.appendChild(el);
    return el;
  }

  /* ---------- timers that can be cancelled when the story restarts ---------- */
  let run = 0;
  const wait = (ms) => { const mine = run; return new Promise((ok) => setTimeout(() => mine === run && ok(), ms)); };
  function tween(ms, step) {
    const mine = run, start = performance.now();
    return new Promise((ok) => {
      (function tick(now) {
        if (mine !== run) return;
        const t = clamp((now - start) / ms);
        step(t);
        if (t < 1) requestAnimationFrame(tick); else ok();
      })(start);
    });
  }

  /* ---------- handwriting (fine pen alphabet, baseline y = 0) ---------- */
  const bowl = 'C5 -28 16 -40 25 -40 C31 -40 33 -35 32 -30 C30 -39 12 -36 10 -18 C8 -2 14 1 18 0';
  const loop = 'C14 -30 32 -65 28 -82 C25 -93 17 -82 13 -55 L5 0';
  // [width, joined stroke or capital stroke, ...extra strokes]
  const PEN = {
    a: [46, bowl + 'C25 -1 30 -20 33 -39 C30 -22 25 0 34 0 C39 0 43 -6 46 -12'],
    d: [46, bowl + 'C28 -3 38 -46 46 -86 C38 -52 23 0 34 0 C39 0 43 -6 46 -12'],
    e: [37, 'C10 -14 28 -23 27 -33 C26 -44 12 -40 9 -24 C6 -8 12 0 20 0 C27 0 33 -6 37 -12'],
    f: [36, 'C6 -20 13 -29 18 -42 C22 -63 28 -86 39 -83 C28 -84 22 -63 18 -41 C15 -20 12 2 5 25 C7 3 17 -8 36 -12', 'M5 -40 C13 -43 22 -40 32 -43'],
    b: [43, 'C14 -30 32 -65 28 -82 C25 -93 17 -82 13 -55 C10 -36 6 -15 8 -4 C12 -22 22 -40 31 -38 C41 -35 34 -2 19 -1 C13 -1 9 -3 8 -8 C19 2 33 -5 43 -12'],
    g: [46, bowl + 'C25 -1 30 -20 33 -39 C29 -19 24 15 14 28 C6 39 -3 31 5 21 C14 11 32 5 46 -12'],
    m: [63, 'C6 -22 12 -36 15 -39 C16 -32 10 -14 7 0 C13 -22 22 -40 29 -39 C37 -38 26 -14 25 0 C31 -22 40 -40 47 -39 C56 -38 44 -13 47 -4 C50 4 58 -3 63 -12'],
    w: [53, 'C6 -22 11 -32 14 -40 C12 -26 4 -2 13 -1 C21 0 28 -22 31 -37 C28 -22 22 -1 31 -1 C40 -1 47 -22 43 -39 C42 -29 45 -20 53 -24'],
    y: [46, 'C5 -22 11 -33 15 -40 C12 -25 6 -5 13 -1 C20 2 29 -20 34 -40 C29 -18 21 8 15 27 C11 38 3 35 5 25 C8 33 16 32 20 23 C24 13 29 -5 46 -12'],
    '.': [14, 'M4 -2 C4 -4 7 -5 7 -3'],
    h: [43, loop + 'C9 -19 19 -39 28 -39 C37 -39 24 -13 27 -4 C30 4 38 -3 43 -12'],
    i: [28, 'C6 -21 11 -30 15 -40 C12 -27 6 -6 12 -1 C17 3 23 -5 28 -12', 'M19 -55 L20.5 -57'],
    l: [32, loop.replace('L5 0', 'C10 -34 6 -9 12 -2') + 'C18 4 26 -4 32 -12'],
    n: [46, 'C6 -22 12 -36 15 -39 C16 -32 10 -14 7 0 C13 -22 23 -40 31 -39 C40 -38 27 -13 30 -4 C33 4 41 -3 46 -12'],
    o: [42, 'C5 -28 15 -40 24 -40 C13 -40 7 -24 9 -12 C11 3 27 1 31 -15 C34 -29 31 -40 24 -40 C19 -38 22 -27 30 -26 C36 -25 36 -17 42 -12'],
    r: [38, 'C6 -22 11 -32 14 -44 C14 -36 22 -39 29 -38 C28 -28 21 -9 24 -3 C27 3 33 -4 38 -12'],
    s: [36, 'C7 -22 13 -31 17 -42 C18 -31 31 -24 28 -11 C25 2 11 2 5 -5 C14 3 28 -1 36 -12'],
    t: [32, 'C9 -27 18 -50 24 -72 C18 -49 9 -13 14 -3 C19 4 27 -5 32 -12', 'M7 -48 C17 -51 24 -48 35 -53'],
    u: [46, 'C6 -22 11 -32 15 -40 C12 -25 5 -4 14 -1 C22 1 30 -20 36 -40 C32 -24 25 -3 33 -1 C38 1 43 -6 46 -12'],
    A: [60, 'M1 0 C17 -21 35 -62 49 -86 C45 -60 40 -22 44 -7 C47 3 55 -2 60 -12', 'M14 -30 C24 -34 37 -34 50 -31'],
    H: [62, 'M8 -68 C8 -87 32 -93 31 -77 C30 -57 19 -20 6 0', 'M68 -88 C57 -68 43 -23 46 -7 C48 4 57 -1 62 -12', 'M0 -31 C17 -49 41 -43 72 -52'],
    O: [66, 'M40 -84 C18 -82 2 -50 6 -25 C10 4 36 5 49 -20 C65 -50 62 -84 40 -84 C25 -83 24 -62 39 -58 C48 -56 57 -60 64 -66'],
    D: [70, 'M31 -80 C28 -55 20 -22 10 -1', 'M8 -64 C14 -89 66 -94 64 -58 C62 -24 36 3 5 -2'],
    E: [58, 'M52 -75 C46 -90 16 -85 18 -65 C19 -52 31 -48 43 -51 C22 -50 3 -35 6 -17 C10 4 37 4 52 -15'],
    I: [50, 'M12 -73 C20 -87 34 -76 48 -83', 'M33 -80 C29 -54 21 -22 13 -3', 'M2 -2 C11 -8 22 2 34 -3'],
    '!': [20, 'M14 -81 C12 -62 9 -42 7 -23', 'M4 -3 C4 -5 7 -6 7 -4'],
    G: [66, 'M20 -50 C38 -52 60 -76 51 -84 C40 -94 8 -60 6 -30 C4 -2 22 6 34 -4 C44 -13 50 -28 54 -42 C48 -16 40 22 22 31 C8 37 2 24 15 15 C28 6 50 4 66 -12'],
    T: [50, 'M40 -78 C34 -52 24 -16 13 -3 C8 3 2 0 2 -6', 'M6 -66 C6 -84 24 -86 36 -80 C48 -74 60 -76 67 -86'],
    W: [82, 'M2 -70 C6 -86 21 -86 20 -70 C19 -48 8 -14 14 -3 C23 8 40 -30 47 -62 C44 -40 36 -8 44 -2 C55 8 78 -45 76 -84'],
    ' ': [26]
  };

  // returns the list of pen strokes for a word or phrase, plus its width
  function strokes(text) {
    const out = [], dots = [];
    let x = 0, joined = '';
    const flush = () => { if (joined) out.push(joined); joined = ''; };
    const move = (d, dx) => { let n = 0; return d.replace(/[MCL]|-?[\d.]+/g, (t) => /[MCL]/.test(t) ? t : String(n++ % 2 ? +t : +t + dx)); };
    for (const ch of text) {
      const [w, first, ...rest] = PEN[ch];
      if (ch === ' ') { flush(); out.push(...dots.splice(0)); }
      else if (first[0] === 'M') {
        flush();
        out.push(...[first, ...rest].map((d) => move(d, x)));
        if (/[HAG]/.test(ch)) joined = `M${x + w} -12`;
      } else {
        joined = (joined || `M${x} -12`) + ' ' + move(first, x);
        dots.push(...rest.map((d) => move(d, x)));
      }
      x += w;
    }
    flush();
    out.push(...dots);
    return { list: out.filter((d) => /[CL]/.test(d)), width: x };
  }

  function writeTitle(el) {
    const { list, width } = strokes(el.dataset.write);
    let delay = 0.3;
    el.innerHTML = `<svg viewBox="-8 -96 ${width + 18} 136" aria-hidden="true">` + list.map((d) => {
      const time = Math.max(0.12, d.length / 420);
      const p = `<path pathLength="1" d="${d}" style="--time:${time.toFixed(2)}s;--delay:${delay.toFixed(2)}s"/>`;
      delay += time * 0.7;
      return p;
    }).join('') + '</svg>';
  }

  const sine = (t) => .5 - .5 * Math.cos(Math.PI * clamp(t));

  // draws strokes into an SVG group and returns a function that writes them as one flowing motion
  function pen(group, list) {
    const lines = list.map((d) => make('path', { d }, group));
    let sizes;
    const measure = () => {
      sizes = lines.map((l) => Math.max(10, l.getTotalLength()));
      lines.forEach((l, i) => { l.style.strokeDasharray = `${sizes[i]} ${sizes[i] + 20}`; l.style.strokeDashoffset = sizes[i]; l.style.opacity = 0; });
    };
    measure();
    return (ms) => {
      const total = sizes.reduce((a, b) => a + b, 0);
      return tween(ms, (t) => {
        // mostly even pen speed, easing in and out at the ends
        let ink = (t * .65 + sine(t) * .35) * total;
        lines.forEach((l, i) => {
          const part = clamp(ink / sizes[i]);
          l.style.opacity = part > 0 ? Math.min(1, part * 12) : 0;
          l.style.strokeDashoffset = sizes[i] * (1 - part);
          ink -= sizes[i];
        });
      });
    };
  }

  let quote = [];
  function buildQuote() {
    const box = document.querySelector('.poem');
    box.textContent = '';
    quote = ['Together we learned.', 'Together we grew.', 'Together we bloom.'].map((text) => {
      const { list, width } = strokes(text);
      const line = make('svg', { viewBox: `-14 -94 ${width + 28} 132`, 'aria-hidden': 'true' }, box);
      return pen(make('g', {}, line), list);
    });
  }

  /* ---------- tree geometry ---------- */
  const bez = (p, t) => {
    const u = 1 - t, k = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return [0, 1].map((i) => k.reduce((s, v, j) => s + v * p[j][i], 0));
  };
  const ENDS = [
    [[298, 358], [291, 262], [162, 296], [104, 192]],
    [[303, 358], [336, 268], [266, 202], [300, 128]],
    [[308, 358], [310, 262], [440, 296], [496, 192]]
  ];
  const PATH_TINT = ['#ffd3e2', '#e2d4ff', '#ffe0cc'];

  let limbs, leaves, flowers, blooms;

  // a tapered limb made of short round strokes, so it can lengthen organically
  function limb(parent, curve, w0, w1, from, to, color) {
    const segs = [];
    const N = 34;
    for (let i = 0; i < N; i++) {
      const a = bez(curve, i / N), b = bez(curve, (i + 1) / N);
      const width = w0 + (w1 - w0) * (i / N);
      const line = make('line', { x1: a[0], y1: a[1], x2: a[0], y2: a[1], stroke: color, 'stroke-width': width, 'stroke-linecap': 'round', opacity: 0 }, parent);
      segs.push({ line, a, b });
    }
    limbs.push({ segs, from, to });
  }

  function grow(time) {
    for (const l of limbs) {
      const n = sine((time - l.from) / (l.to - l.from)) * l.segs.length;
      l.segs.forEach((s, i) => {
        const k = clamp(n - i);
        s.line.setAttribute('opacity', k > 0 ? 1 : 0);
        s.line.setAttribute('x2', s.a[0] + (s.b[0] - s.a[0]) * k);
        s.line.setAttribute('y2', s.a[1] + (s.b[1] - s.a[1]) * k);
      });
    }
  }

  // wrapper keeps position; inner group handles the unfurling transition
  function sprite(parent, x, y, rot) {
    const outer = make('g', { transform: `translate(${x} ${y}) rotate(${rot})` }, parent);
    return make('g', { class: 'pop' }, outer);
  }

  function leaf(parent, x, y, rot, s) {
    const g = sprite(parent, x, y, rot);
    make('path', { d: `M0 0 C${s * .3} ${-s * .6} ${s} ${-s * .55} ${s * 1.35} 0 C${s} ${s * .5} ${s * .3} ${s * .55} 0 0Z`, fill: pick(['#cbdac4', '#d9e4d0', '#bccfbb']) }, g);
    make('path', { d: `M1 0 Q${s * .65} ${-s * .08} ${s * 1.15} 0`, fill: 'none', stroke: '#f4f7ee', 'stroke-width': .7 }, g);
    return g;
  }

  const PETAL = 'M0 0 C-3 -1 -8 -6 -6 -10 C-4 -14 4 -14 6 -10 C8 -6 3 -1 0 0Z';
  function floret(parent, x, y, size) {
    const g = sprite(parent, x, y, rnd(0, 90));
    const fill = ['url(#fPink)', 'url(#fLav)', 'url(#fPearl)', 'url(#bPeach)'][Math.floor(rnd(0, 4))];
    for (let i = 0; i < 5; i++) make('path', { d: PETAL, fill, transform: `rotate(${i * 72}) scale(${size})` }, g);
    make('circle', { r: 2.1 * size, fill: '#fbe6bc' }, g);
    return g;
  }

  const gradient = (defs, id, a, b, radial) => {
    const g = make(radial ? 'radialGradient' : 'linearGradient', radial ? { id } : { id, x1: 0, y1: 1, x2: 0, y2: 0 }, defs);
    make('stop', { offset: 0, 'stop-color': a, ...(radial ? { 'stop-opacity': .95 } : {}) }, g);
    make('stop', { offset: 1, 'stop-color': b, ...(radial ? { 'stop-opacity': 0 } : {}) }, g);
  };

  // remembers when, in seconds of growth, a leaf or flower should unfurl
  const timed = (el, at) => { el.dataset.at = at; return el; };

  function build() {
    seed = 27;
    limbs = []; leaves = []; flowers = []; blooms = [];
    svg.textContent = '';
    const defs = make('defs', {}, svg);
    gradient(defs, 'fPink', '#fff4f7', '#f4b9ce');
    gradient(defs, 'fLav', '#faf6ff', '#c7b0ec');
    gradient(defs, 'fPearl', '#fff0e2', '#fffdff');
    gradient(defs, 'bPeach', '#ffd4bd', '#fff6ef');
    gradient(defs, 'glow', '#fff6ee', '#f8c8d8', true);
    gradient(defs, 'veil', '#8d6a9f', '#a784ad', true);

    // soft mound with fallen petals and leaves
    const ground = make('g', { class: 'ground' }, svg);
    make('ellipse', { cx: 300, cy: 442, rx: 220, ry: 42, fill: 'url(#glow)', opacity: .8 }, ground);
    make('path', { d: 'M165 446 C200 420 400 420 435 446 C390 459 210 459 165 446Z', fill: '#e9d6de', opacity: .75 }, ground);

    const roots = make('g', { opacity: .9 }, svg);
    [[-105, 462], [-62, 478], [-20, 484], [34, 480], [74, 470], [112, 456]].forEach(([dx, y], i) => {
      limb(roots, [[300, 433], [300 + dx * .15, 456], [300 + dx * .6, 442], [300 + dx, y]], 7, 1, i * .09, 1.5 + i * .09, '#c6a6b4');
    });

    make('ellipse', { cx: 300, cy: 262, rx: 270, ry: 225, fill: 'url(#glow)', class: 'treeglow' }, svg);
    const canopy = make('g', { class: 'canopy' }, svg);
    const wood = make('g', {}, canopy), foliage = make('g', {}, canopy);

    // trunk: two intertwined shades give it a hand-shaped look
    const trunk = [[300, 436], [282, 400], [318, 360], [300, 316]];
    limb(wood, trunk, 31, 18, .8, 2.4, '#b08c9b');
    // soft root flare and flowing grain carry the trunk into its three branches
    limb(wood, [[300, 414], [298, 428], [290, 436], [276, 440]], 14, 3, .55, 1.5, '#b08c9b');
    limb(wood, [[300, 414], [302, 429], [312, 436], [327, 439]], 14, 3, .55, 1.5, '#b08c9b');
    limb(wood, [[295, 434], [277, 398], [313, 359], [297, 316]], 8, 5, .95, 2.5, '#dcc0c2');
    limb(wood, [[310, 434], [294, 398], [322, 362], [305, 320]], 3, 2, 1.05, 2.6, '#a8869b');

    const spine = ENDS.flatMap((c) => Array.from({ length: 41 }, (_, i) => bez(c, i / 40)));
    const clearOfPaths = (x, y) => spine.every(([sx, sy]) => Math.hypot(sx - x, sy - y) > 17);
    const threads = make('g', { class: 'threads' }, canopy);

    ENDS.forEach((main, b) => {
      const from = 1.85 + b * .15, to = 3.9 + b * .15;
      limb(wood, main, 15.5, 5.4, from, to, '#a67f91');
      limb(wood, main.map(([x, y]) => [x - 2.2, y - 1]), 4, 1.3, from + .15, to + .1, '#dcc0c2');
      // a fine thread of each friend's colour leads the eye to her flower
      limb(threads, main, 3.1, 2.2, from + .5, to + .5, PATH_TINT[b]);
      // a small curling tendril near the tip of each branch
      [.55, .83].forEach((t, i) => {
        const p0 = bez(main, t), p1 = bez(main, t + .02);
        const heading = Math.atan2(p1[1] - p0[1], p1[0] - p0[0]) + (i ? 1 : -1) * (b === 2 ? -1 : 1) * 1.05;
        const at = (d, turn) => [p0[0] + Math.cos(heading + turn) * d, p0[1] + Math.sin(heading + turn) * d];
        const curl = [p0, at(15, -.1), at(30, .05), at(29, .55)];
        const start = 3.5 + b * .15 + i * .3;
        limb(wood, curl, 2.3, .7, start, start + 1.2, '#c3a5b0');
        [.62, .98].forEach((u) => {
          const [fx, fy] = bez(curl, u);
          flowers.push(timed(floret(foliage, fx + rnd(-4, 4), fy + rnd(-4, 4), rnd(.42, .68)), start + rnd(1.4, 3)));
        });
        const [lx, ly] = bez(curl, .45);
        leaves.push(timed(leaf(foliage, lx, ly, rnd(-180, 180), rnd(6, 9)), start + 1));
      });
      // short, fine side twigs that stay clear of the other two paths
      [.42, .67].forEach((t, i) => {
        const [x, y] = bez(main, t);
        const side = i % 2 ? 1 : -1;
        const dx = b === 1 ? side * rnd(34, 54) : (b ? 1 : -1) * (side > 0 ? rnd(30, 48) : rnd(-6, 8));
        const dy = b === 1 ? -rnd(16, 32) : (side > 0 ? rnd(2, 24) : -rnd(38, 54));
        const twig = [[x, y], [x + dx * .25, y + dy * .6], [x + dx * .7, y + dy * .7], [x + dx, y + dy]];
        const start = 3 + b * .15 + i * .25;
        limb(wood, twig, 2.9 - i * .4, .9, start, start + 1.1, '#c3a5b0');
        for (let k = 0; k < 6; k++) {
          const [lx, ly] = bez(twig, rnd(.45, 1));
          if (clearOfPaths(lx, ly)) leaves.push(timed(leaf(foliage, lx, ly, rnd(-180, 180), rnd(7, 12)), start + rnd(.7, 1.5)));
        }
        for (let k = 0; k < 8; k++) {
          const [fx, fy] = bez(twig, rnd(.65, 1));
          const px = fx + rnd(-17, 17), py = fy + rnd(-15, 15);
          if (clearOfPaths(px, py)) flowers.push(timed(floret(foliage, px, py, rnd(.5, .95)), start + rnd(1.6, 3.4)));
        }
      });
    });

    // scattered petals and leaves resting below
    for (let i = 0; i < 34; i++) {
      const x = 300 + rnd(-165, 165), y = 446 + rnd(-8, 9);
      if (i % 3) {
        const g = sprite(ground, x, y, rnd(-180, 180));
        make('path', { d: PETAL, fill: ['#f6c3d5', '#d3c0f1', '#fdf8ff'][i % 3], transform: 'scale(.85 .65)' }, g);
        flowers.push(g);
      } else leaves.push(leaf(ground, x, y, rnd(-35, 35), rnd(7, 10)));
    }

    // the three great blossoms, one for each friend
    const crown = make('g', {}, canopy);
    ['Aleshaa', 'Huda', 'Wafaa'].forEach((name, i) => blooms.push(blossom(crown, ENDS[i][3], name, i)));

    buildTriumph();

    const s = make('g', { class: 'seed' }, svg);
    make('circle', { class: 'aura', cx: 300, cy: 428, r: 42, fill: 'url(#glow)' }, s);
    make('path', { d: 'M300 413 C312 421 314 440 300 443 C286 440 288 421 300 413Z', fill: '#ffe8d4', stroke: '#fffaf2', 'stroke-width': 1.5 }, s);
    make('path', { d: 'M295 429 Q296 421 300 418', fill: 'none', stroke: '#fff', 'stroke-width': 2, 'stroke-linecap': 'round' }, s);
    make('circle', { cx: 300, cy: 428, r: 62, fill: 'transparent' }, s);
  }

  function drawCap(cap, board, band) {
    make('path', { d: 'M-17 0 L-17 13 C-9 21 9 21 17 13 L17 0Z', fill: band }, cap);
    make('path', { d: 'M-17 10 C-9 18 9 18 17 10', fill: 'none', stroke: '#fdfaff', 'stroke-width': 2, 'stroke-dasharray': '.1 4', 'stroke-linecap': 'round' }, cap);
    make('path', { d: 'M0 -17 L34 -3 L0 11 L-34 -3Z', fill: board, stroke: '#fffafd', 'stroke-width': 1.8, 'stroke-linejoin': 'round' }, cap);
    make('path', { d: 'M-27 -3 L0 -14 L27 -3', fill: 'none', stroke: '#fff', 'stroke-width': .9, 'stroke-dasharray': '3 2.5' }, cap);
    make('path', { d: 'M0 -3 Q20 -3 24 3 L25 18', fill: 'none', stroke: '#fff0d6', 'stroke-width': 1.8 }, cap);
    [-4, -2, 0, 2, 4].forEach((d) => make('path', { d: `M25 18 L${25 + d} 31`, stroke: '#ffe6cc', 'stroke-width': 1.5, 'stroke-linecap': 'round' }, cap));
    make('circle', { cy: -3, r: 3.2, fill: '#fffdff' }, cap);
    make('circle', { cx: 25, cy: 19, r: 2.8, fill: '#f6c8d6' }, cap);
  }

  /* ---------- the "WE DID IT!" moment, written in the same hand as the title ---------- */
  let triumph;
  function buildTriumph() {
    const place = make('g', { transform: 'translate(300 356)' }, svg);
    const group = make('g', { class: 'triumph' }, place);
    make('ellipse', { rx: 215, ry: 70, fill: 'url(#veil)' }, group);
    const word = strokes('WE DID IT!'), scale = .6;
    const at = { transform: `translate(${-word.width * scale / 2} 20) scale(${scale})` };
    const halo = pen(make('g', { ...at, class: 'ink soft' }, group), word.list);
    const ink = pen(make('g', { ...at, class: 'ink' }, group), word.list);
    make('text', { y: 52, 'text-anchor': 'middle', 'font-size': 21 }, group).textContent = '';
    triumph = { group, write: (ms) => Promise.all([halo(ms), ink(ms)]) };
  }

  /* ---------- a layered blossom holding a tiny handcrafted cap ---------- */
  function blossom(parent, [x, y], name, index) {
    const root = make('g', { transform: `translate(${x} ${y})` }, parent);
    const halo = make('circle', { r: 108, fill: 'url(#glow)', class: 'halo' }, root);
    const flower = make('g', { opacity: 0 }, root);
    const tint = [['url(#fPink)', 'url(#bPeach)', 'url(#fPearl)'], ['url(#fLav)', 'url(#fPink)', 'url(#fPearl)'], ['url(#bPeach)', 'url(#fLav)', 'url(#fPearl)']][index];
    [-1, 0, 1].forEach((k) => make('path', { d: 'M0 4 C-13 10 -15 28 0 40 C15 28 13 10 0 4Z', fill: '#c5d6c0', transform: `rotate(${k * 52})` }, flower));
    const petals = [];
    [[11, 70, 24, 0], [9, 58, 23, 17], [8, 45, 20, 3], [7, 31, 15, 26]].forEach(([n, len, wide, offset], layer) => {
      for (let i = 0; i < n; i++) {
        let angle = offset + i * 360 / n;
        if (angle > 180) angle -= 360;
        const g = make('g', {}, flower);
        make('path', { d: `M0 0 C${-wide * .5} ${-len * .12} ${-wide} ${-len * .7} ${-wide * .5} ${-len * .93} C${-wide * .22} ${-len * 1.07} ${wide * .22} ${-len * 1.07} ${wide * .5} ${-len * .93} C${wide} ${-len * .7} ${wide * .5} ${-len * .12} 0 0Z`, fill: tint[[0, 1, 0, 2][layer]], stroke: layer % 2 ? '#fffafd' : '#e7b9d3', 'stroke-width': 1 }, g);
        make('path', { d: `M0 -5 Q2 ${-len * .45} 0 ${-len * .76}`, fill: 'none', stroke: '#fff', 'stroke-width': .8, opacity: .8 }, g);
        [-1, 1].forEach((k) => make('path', { d: `M${k * 1.5} -7 Q${k * wide * .34} ${-len * .45} ${k * wide * .3} ${-len * .75}`, fill: 'none', stroke: '#fff', 'stroke-width': .6, opacity: .65 }, g));
        make('circle', { cy: -len * .86, r: 1.1, fill: '#fff', opacity: .85 }, g);
        petals.push({ g, angle, layer, delay: layer * .14 + (i % 4) * .03 });
      }
    });
    const heartGlow = make('circle', { r: 31, fill: 'url(#glow)', class: 'halo' }, flower);

    // a ring of pearl-tipped stamens around the heart
    for (let i = 0; i < 14; i++) {
      const a = i / 14 * Math.PI * 2, r = i % 2 ? 22 : 26;
      make('circle', { cx: Math.cos(a) * r, cy: Math.sin(a) * r, r: 1.7, fill: '#ffe9bd', stroke: '#fffdf8', 'stroke-width': .6 }, flower);
    }

    // cap: pastel board, band, pearl button and silky tassel
    const holder = make('g', { transform: 'translate(0 -2) scale(1.1)' }, root);
    const cap = make('g', { class: 'cap' }, holder);
    drawCap(cap, ['#c9b2ec', '#f2b6cc', '#d3bef0'][index], ['#a98fd0', '#d890ae', '#b29bd8'][index]);

    // name ribbon below the blossom, written stroke by stroke
    const place = make('g', { transform: 'translate(0 90)' }, root);
    const label = make('g', { class: 'label' }, place);
    const word = strokes(name), scale = .34, w = word.width * scale;
    make('rect', { x: -w / 2 - 14, y: -22, width: w + 28, height: 45, rx: 22.5, fill: '#fff8f4', opacity: .95, stroke: '#f3cbd9' }, label);
    const ink = make('g', { transform: `translate(${-w / 2} 9) scale(${scale})` }, label);
    const write = pen(ink, word.list);

    // g: the bud appearing and growing, o: the petals unfolding
    function pose(g, o) {
      flower.setAttribute('opacity', sine(g * 2.6));
      flower.setAttribute('transform', `scale(${.12 + .32 * g + .56 * sine(o)})`);
      for (const p of petals) {
        const k = sine((o - p.delay) / .5);
        const closed = p.angle * .1;
        p.g.setAttribute('transform', `rotate(${closed + (p.angle - closed) * k}) scale(${.46 + .54 * k} ${.8 + .2 * k})`);
      }
    }
    pose(0, 0);
    return { x, y, pose, write, halo, heartGlow, cap, label };
  }

  /* ---------- particles: sparkles behind, petals in front ---------- */
  const sky = $('sky'), magic = $('magic'), sctx = sky.getContext('2d'), mctx = magic.getContext('2d');
  let W, H, motes = [], petals = [];

  function resize() {
    const dpr = Math.min(devicePixelRatio || 1, 2);
    W = innerWidth; H = innerHeight;
    [[sky, sctx], [magic, mctx]].forEach(([c, x]) => { c.width = W * dpr; c.height = H * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); });
    motes = Array.from({ length: Math.min(120, Math.round(W * H / 11000)) }, () => ({ x: rand(0, W), y: rand(0, H), r: rand(.6, 2.1), v: rand(3, 11), p: rand(0, 7), glint: Math.random() < .12 }));
  }

  const sprites = {};
  function sprite2d(color) {
    if (sprites[color]) return sprites[color];
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const x = c.getContext('2d');
    x.translate(32, 32); x.scale(2.6, 2.6);
    const g = x.createLinearGradient(0, 8, 0, -8);
    g.addColorStop(0, '#fffafd'); g.addColorStop(.65, color);
    x.fillStyle = g; x.shadowColor = '#fff0f8'; x.shadowBlur = 8;
    x.beginPath();
    x.moveTo(0, 8);
    x.bezierCurveTo(-3, 7.5, -8, 2, -8, -2);
    x.bezierCurveTo(-8, -10, 8, -10, 8, -2);
    x.bezierCurveTo(8, 2, 3, 7.5, 0, 8);
    x.fill();
    return (sprites[color] = c);
  }
  const PASTEL = ['#f4bdd1', '#cdb8f0', '#fdf8ff', '#ffd2bd'];

  // petals and dust drawn in from all around, circling the heart of the tree
  function gather(cx, cy, reach) {
    for (let i = 0; i < 150; i++) {
      const dust = i % 5 < 2;
      petals.push({ orbit: true, dust, cx, cy, R: rand(.45, 1.15) * reach, th: rand(0, 6.283), turn: rand(2.6, 4.2), inner: rand(8, 55),
        x: cx, y: cy, age: -rand(0, 1.1), life: 4.6 - rand(0, .2), s: dust ? rand(.9, 2.1) : rand(4.5, 8.5), a: rand(0, 7), spin: rand(-.9, .9), p: rand(0, 7), c: pick(PASTEL) });
    }
  }

  function burst(cx, cy) {
    for (let i = 0; i < 120; i++) {
      const th = rand(0, 6.283), v = rand(60, 300), blossom = i % 9 === 0;
      petals.push({ x: cx, y: cy, vx: Math.cos(th) * v, vy: Math.sin(th) * v * .75 - 70, age: -rand(0, .35), life: rand(7, 12),
        s: blossom ? rand(4.5, 6.5) : rand(4.5, 9), blossom, a: rand(0, 7), spin: rand(-.55, .55), p: rand(0, 7), fall: rand(18, 34), c: pick(PASTEL), quick: true });
    }
    sprinkle(cx, cy, 70);
  }

  function release(x, y, n, burst = 1) {
    for (let i = 0; i < n; i++) petals.push({
      x: x + rand(-28, 28), y: y + rand(-22, 22), vx: rand(-85, 85) * burst, vy: -rand(45, 150) * burst,
      age: -rand(0, 1.4), life: rand(10, 14), s: rand(5, 9.5), a: rand(0, 7), spin: rand(-.5, .5), p: rand(0, 7), fall: rand(17, 34),
      c: pick(['#f4bdd1', '#cdb8f0', '#fdf8ff', '#ffd2bd'])
    });
  }

  function sprinkle(x, y, n) {
    for (let i = 0; i < n; i++) petals.push({
      dust: true, x: x + rand(-45, 45), y: y + rand(-40, 40), vx: rand(-45, 45), vy: -rand(8, 60),
      age: -rand(0, 1.2), life: rand(3.5, 6), s: rand(.8, 2.2), p: rand(0, 7), fall: -6, a: 0, spin: 0,
      c: pick(['#ffd6e5', '#e3d5ff', '#fffaff', '#ffdfca'])
    });
  }

  function toScreen(x, y) {
    const p = new DOMPoint(x, y).matrixTransform(svg.getScreenCTM());
    return [p.x, p.y];
  }

  function dot(p, a) {
    mctx.fillStyle = p.c;
    mctx.globalAlpha = a * .22;
    mctx.beginPath(); mctx.arc(p.x, p.y, p.s * 3.2, 0, 7); mctx.fill();
    mctx.globalAlpha = a;
    mctx.beginPath(); mctx.arc(p.x, p.y, p.s, 0, 7); mctx.fill();
  }

  function petalShape(p, alpha) {
    const size = p.s * 3.08;
    mctx.save();
    mctx.translate(p.x, p.y);
    mctx.rotate(p.a);
    mctx.globalAlpha = alpha;
    if (p.blossom) {
      for (let i = 0; i < 4; i++) { mctx.rotate(Math.PI / 2); mctx.drawImage(sprite2d(p.c), -size / 2, -size * .84, size, size); }
      mctx.fillStyle = '#ffe9bd';
      mctx.beginPath(); mctx.arc(0, 0, p.s * .24, 0, 7); mctx.fill();
    } else {
      mctx.scale(.65 + .35 * Math.abs(Math.cos(p.age * .8 + p.p)), 1);
      mctx.drawImage(sprite2d(p.c), -size / 2, -size / 2, size, size);
    }
    mctx.restore();
  }

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000), t = now / 1000;
    last = now;
    sctx.clearRect(0, 0, W, H);
    for (const m of motes) {
      m.y -= m.v * dt;
      m.x += Math.sin(t * .3 + m.p) * 4 * dt;
      if (m.y < -10) m.y = H + 10;
      const a = .15 + .75 * (.5 + .5 * Math.sin(t * .9 + m.p * 3)) ** 2;
      sctx.fillStyle = '#fff6f0';
      sctx.globalAlpha = a * .18;
      sctx.beginPath(); sctx.arc(m.x, m.y, m.r * 3.4, 0, 7); sctx.fill();
      sctx.globalAlpha = a;
      sctx.beginPath(); sctx.arc(m.x, m.y, m.r, 0, 7); sctx.fill();
    }
    mctx.clearRect(0, 0, W, H);
    petals = petals.filter((p) => {
      p.age += dt;
      if (p.age < 0) return true;
      if (p.age > p.life || p.y > H + 20) return false;
      if (p.orbit) {
        const k = sine(p.age / p.life), r = p.R + (p.inner - p.R) * k, th = p.th + p.turn * k * k + p.age * .25;
        p.x = p.cx + Math.cos(th) * r;
        p.y = p.cy + Math.sin(th) * r * .68;
        p.a += p.spin * dt;
        const a = sine(Math.min(p.age / 1.3, (p.life - p.age) / .7)) * .92;
        if (p.dust) dot(p, a); else petalShape(p, a);
      } else {
        const drag = Math.exp(-(p.dust ? .85 : p.quick ? 1.05 : .85) * dt);
        p.vx *= drag;
        p.vy = p.vy * drag + p.fall * (1 - drag);
        const start = p.quick ? sine(.25 + p.age / .9) : sine(p.age / 1.1), sway = sine(p.age / 2.6);
        p.x += (p.vx * start + Math.sin(p.age * .95 + p.p) * 27 * sway) * dt;
        p.y += (p.vy * start + Math.cos(p.age * 1.9 + p.p) * 6 * sway) * dt;
        if (p.dust) dot(p, sine(Math.min(p.age, (p.life - p.age) / 2)) * (.65 + .35 * Math.sin(p.age * 5 + p.p)));
        else {
          p.a += p.spin * start * dt;
          petalShape(p, sine(Math.min(p.age / (p.quick ? .5 : 1.2), (p.life - p.age) / 3.5)) * .92);
        }
      }
      mctx.globalAlpha = 1;
      return true;
    });
    requestAnimationFrame(frame);
  }

  /* ---------- exactly three caps carry the three dreams upward ---------- */
  const flight = $('flight');
  function flyCaps(cx, cy) {
    const reach = Math.min(W * .34, 330), unit = Math.max(.7, Math.min(1.15, W / 900, H / 700));
    [
      { board: '#c9b2ec', band: '#a98fd0', path: [[cx, cy], [cx - reach * .35, cy - H * .2], [cx - reach * 1.2, cy - H * .25], [cx - reach, H * .09]], lean: -17 },
      { board: '#f2b6cc', band: '#d890ae', path: [[cx, cy], [cx + 55, cy - H * .22], [cx - 55, cy - H * .38], [cx + 8, H * .055]], lean: 8 },
      { board: '#e6dbfa', band: '#d9a9c4', path: [[cx, cy], [cx + reach * .45, cy - H * .12], [cx + reach * 1.25, cy - H * .3], [cx + reach * .92, H * .12]], lean: 19 }
    ].forEach((c, i) => {
      const g = make('g', { opacity: 0 }, flight);
      drawCap(g, c.board, c.band);
      wait(i * 220).then(() => {
        let spark = 0;
        tween(9500, (t) => {
          const k = .55 * sine(t) + .45 * (1 - (1 - t) ** 2);
          const [x, y] = bez(c.path, k);
          const turn = c.lean * sine(t * 1.6) + Math.sin(t * 9 + i * 2) * 9;
          const size = unit * (.25 + 1.05 * sine(t / .3) - .45 * sine((t - .65) / .35));
          g.setAttribute('transform', `translate(${x} ${y}) rotate(${turn}) scale(${size})`);
          g.setAttribute('opacity', sine(t / .08) * (1 - sine((t - .68) / .32)));
          if (t < .9 && performance.now() - spark > 70) {
            spark = performance.now();
            petals.push({ dust: true, x: x + rand(-9, 9), y: y + rand(2, 16), vx: rand(-9, 9), vy: rand(2, 20), age: 0, life: rand(1.4, 2.6), s: rand(.7, 1.9), p: rand(0, 7), fall: 12, a: 0, spin: 0, c: pick(['#fff3dc', '#ffd6e5', '#e3d5ff', '#fffaff']) });
          }
        }).then(() => g.remove());
      });
    });
  }

  async function celebrate() {
    await wait(1400);
    svg.classList.add('radiant');
    await wait(1200);
    const [cx, cy] = toScreen(300, 300);
    gather(cx, cy, Math.min(Math.max(W, H) * .36, 430));
    await wait(4500);
    const [x, y] = toScreen(300, 342);
    burst(x, y);
    triumph.group.classList.add('on');
    flyCaps(x, y);
    $('announce').textContent = 'We did it!';
    await wait(500);
    await triumph.write(3400);
    await wait(2600);
  }

  /* ---------- the story ---------- */
  let state;
  function say(text) {
    hint.classList.add('fade');
    if (text) wait(900).then(() => { hint.textContent = text; hint.classList.remove('fade'); });
  }

  function unfurl(items) {
    items.forEach((el) => wait(el.dataset.at ? el.dataset.at * 1050 : 2600 + Math.random() * 3600).then(() => el.classList.add('on')));
  }

  async function sprout() {
    state = 'growing';
    svg.classList.add('sprout', 'busy');
    say('');
    unfurl(leaves);
    unfurl(flowers);
    await tween(5800, (t) => grow(t * 5.6));
    await wait(3200);
    state = 'grown';
    svg.classList.remove('busy');
    svg.setAttribute('aria-label', 'Tap the tree to bloom');
  }

  // one blossom: bud appears, grows, unfolds, glows, reveals its cap, then its name is written
  async function openBlossom(b, delay) {
    await wait(delay);
    b.halo.classList.add('on');
    // bud appears, grows, and unfolds into a full flower in a single overlapping motion
    await tween(9200, (t) => b.pose(sine(t / .46), clamp((t - .28) / .72)));
    b.heartGlow.classList.add('on');
    sprinkle(...toScreen(b.x, b.y), 26);
    await wait(900);
    b.cap.classList.add('on');
    release(...toScreen(b.x, b.y), 28);
    await wait(2300);
    b.label.classList.add('on');
    await wait(900);
    await b.write(3200);
  }

  async function bloom() {
    state = 'blooming';
    svg.classList.add('busy');
    say('');
    // the three open one after another, overlapping softly
    await Promise.all(blooms.map((b, i) => openBlossom(b, i * 2900)));
    await celebrate();
    $('final').classList.add('lit');
    await wait(600);
    for (const write of quote) { await write(2600); await wait(250); }
    document.querySelector('.friends').classList.add('on');
    blooms.forEach((b) => sprinkle(...toScreen(b.x, b.y), 14));
    await wait(1700);
    document.querySelector('.class').classList.add('on');
    state = 'done';
    await wait(1800);
    again.hidden = false;
    // the afterglow: petals keep drifting and dust keeps shimmering
    for (let i = 0; ; i++) {
      await wait(650);
      if (document.hidden) continue;
      if (i % 3) release(rand(0, W), -10, 1, .15);
      else release(...toScreen(rand(120, 480), rand(300, 420)), 1, .6);
      if (i % 2 === 0) sprinkle(...toScreen(rand(90, 510), rand(110, 390)), 3);
    }
  }

  function reset() {
    run++;
    state = 'seed';
    petals = [];
    flight.textContent = '';
    $('announce').textContent = '';
    svg.classList.remove('sprout', 'busy', 'radiant');
    svg.setAttribute('aria-label', 'Plant the seed');
    build();
    buildQuote();
    $('final').classList.remove('lit');
    document.querySelectorAll('.final .on').forEach((e) => e.classList.remove('on'));
    again.hidden = true;
    hint.textContent = 'Tap the little seed to begin our story';
    hint.classList.remove('fade');
  }

  function tap() {
    if (state === 'seed') sprout();
    else if (state === 'grown') bloom();
  }
  svg.addEventListener('click', tap);
  svg.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); tap(); } });
  again.addEventListener('click', reset);
  addEventListener('resize', resize);

  /* ---------- memories from the years of study, kept to the edges ----------
     [text, left %, top %, size px, tilt, left % on phones, top % on phones] (no phone position = hidden there) */
  const WORDS = [
    ['HTML', 6, 7, 34, -12, 2, 1], ['Python', 21, 15, 24, 8], ['CSS', 17, 31, 28, 10, 1, 27],
    ['JavaScript', 3, 45, 27, -7, 1, 41], ['SQL', 24, 53, 21, 12], ['Git', 11, 65, 36, 9, 3, 55],
    ['Data Structure', 18, 79, 19, -8, 2, 69], ['Information Technology', 2, 94, 18, 4, 2, 97],
    ['Java', 86, 6, 32, 11, 84, 1], ['GitHub', 71, 16, 23, -9], ['API', 76, 32, 30, -11, 87, 27],
    ['Database', 86, 45, 25, 8, 76, 41], ['JSON', 71, 54, 21, -13], ['OOP', 85, 65, 35, -8, 84, 55],
    ['Algorithm', 70, 79, 23, 9, 74, 69], ['SVU', 92, 80, 30, -6], ['Class of 2027', 74, 91, 21, -5]
  ];
  const SNIPPETS = [
    ['const friends = [\n  "Aleshaa",\n  "Huda",\n  "Wafaa"\n];', 3, 18, -4, 1, 16],
    ['function growTogether() {\n   return graduation;\n}', 79, 22, 4, 62, 22],
    ['if(friendship){\n   dreamsBloom();\n}', 3, 75, 3, 1, 61],
    ['class Graduate2027 {}', 81, 72, -4, 66, 63]
  ];
  const tints = ['#fff4e6', '#ffd9e7', '#e8ddff', '#ffe3d3'];

  function memories() {
    const layer = $('tech'), phone = innerWidth < 700 || innerWidth < innerHeight;
    layer.textContent = '';
    const place = (cls, text, x, y, tilt, i) => {
      const el = document.createElement('span');
      el.className = cls;
      el.textContent = text;
      el.style.cssText = `left:${x}%;top:${y}%;--tilt:${tilt}deg;--c:${tints[i % 4]};--t:${17 + (i * 7) % 13}s;--d:-${(i * 5) % 17}s`;
      layer.appendChild(el);
      return el;
    };
    WORDS.forEach(([t, x, y, size, tilt, px, py], i) => {
      if (phone && px === undefined) return;
      const el = place('word', t, phone ? px : x, phone ? py : y, tilt, i);
      el.style.fontSize = phone ? `${Math.max(10, size * .46)}px` : `clamp(11px, ${size / 13}vw, ${size}px)`;
      el.style.opacity = phone ? .12 : (.09 + (i % 4) * .011).toFixed(3);
      el.style.filter = `blur(${size > 28 ? 1.8 : 1}px)`;
    });
    SNIPPETS.forEach(([t, x, y, tilt, px, py], i) => place('code', t, phone ? px : x, phone ? py : y, tilt, i + 1));
  }

  addEventListener('resize', memories);
  memories();
  document.querySelectorAll('[data-write]').forEach(writeTitle);
  resize();
  reset();
  requestAnimationFrame(frame);
})();
