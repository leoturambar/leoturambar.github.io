/* ==========================================================================
   Leonardo Maver · cells.js
   Fig. 0 on the homepage: a stylised calcium-imaging field.

   A culture of spindle-shaped stem cells sits on a light-sensitive polymer.
   Where the light passes, cells fire calcium transients (a fast rise, a slow
   exponential decay, a refractory period) and occasionally recruit their
   neighbours, so waves travel across the dish. The small trace reports the
   field-average signal as ΔF/F₀, the way a real recording would.

   It is a cartoon of the experiment behind J. Mater. Chem. C (2022), not a
   simulation of it: the time constants are chosen to look right, not fitted.

   Performance notes: cells are pre-rendered into sprites, the resting
   culture is cached in an offscreen layer, and the loop sleeps whenever the
   hero is off-screen or the tab is hidden. Respects prefers-reduced-motion.
   ========================================================================== */
(function () {
  'use strict';

  var canvas = document.querySelector('[data-cells]');
  if (!canvas || !canvas.getContext) return;

  var ctx = canvas.getContext('2d');
  var hero = canvas.parentElement;
  var traceCanvas = document.querySelector('[data-trace]');
  var tctx = traceCanvas ? traceCanvas.getContext('2d') : null;
  var readout = document.querySelector('[data-readout]');
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  var INK = '#0b0a09';
  var GOLD = '201, 169, 106';
  var SIGNAL = '155, 231, 180';
  var BONE = '237, 230, 217';

  var S = 128;               // sprite size in px
  var R = S * 0.27;          // nominal cell radius inside the sprite
  var VARIANTS = 8;
  var fills = [], edges = [];

  var W = 0, H = 0, DPR = 1;
  var cells = [], events = [];
  var restLayer = null;
  var meanBase = 0.05;
  var light = { x: 0, y: 0, tx: 0, ty: 0, r: 170, pointer: false, lastMove: -1e9 };
  var clock = 0, last = 0, raf = 0;
  var onScreen = true;
  var trace = new Float32Array(160), traceHead = 0, traceAcc = 0, traceMax = 1.2;
  var readoutAcc = 1;

  /* Deterministic RNG: the same culture greets every visitor. */
  var seed = 1;
  function rand() {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  }

  /* ------------------------------------------------------------------------
     Sprites: eight irregular cell bodies with tapered ends and a nucleus.
     ------------------------------------------------------------------------ */
  function cellPath(c, p) {
    c.beginPath();
    for (var i = 0; i <= 72; i++) {
      var t = (i / 72) * Math.PI * 2;
      var tip = Math.pow(Math.abs(Math.cos(t)), 9) * 0.38;
      var r = R * (1 + tip
        + 0.09 * Math.sin(2 * t + p[0])
        + 0.06 * Math.sin(3 * t + p[1])
        + 0.035 * Math.sin(5 * t + p[2]));
      var x = S / 2 + Math.cos(t) * r;
      var y = S / 2 + Math.sin(t) * r;
      if (i === 0) c.moveTo(x, y); else c.lineTo(x, y);
    }
    c.closePath();
  }

  function makeSprites() {
    seed = 7;
    fills = []; edges = [];
    for (var v = 0; v < VARIANTS; v++) {
      var p = [rand() * 6.28, rand() * 6.28, rand() * 6.28];
      var nx = (rand() - 0.5) * R * 0.5;
      var ny = (rand() - 0.5) * R * 0.3;

      var f = document.createElement('canvas');
      f.width = f.height = S;
      var fc = f.getContext('2d');
      var g = fc.createRadialGradient(S / 2 + nx, S / 2 + ny, 0, S / 2, S / 2, R * 1.35);
      g.addColorStop(0, 'rgba(' + SIGNAL + ', 1)');
      g.addColorStop(0.55, 'rgba(' + SIGNAL + ', 0.62)');
      g.addColorStop(1, 'rgba(' + SIGNAL + ', 0.28)');
      fc.shadowColor = 'rgba(' + SIGNAL + ', 0.9)';
      fc.shadowBlur = S * 0.11;
      fc.fillStyle = g;
      cellPath(fc, p);
      fc.fill();
      fc.shadowBlur = 0;
      fc.fillStyle = 'rgba(230, 255, 238, 0.55)';
      fc.beginPath();
      fc.ellipse(S / 2 + nx, S / 2 + ny, R * 0.34, R * 0.26, 0, 0, Math.PI * 2);
      fc.fill();
      fills.push(f);

      var e = document.createElement('canvas');
      e.width = e.height = S;
      var ec = e.getContext('2d');
      ec.strokeStyle = 'rgba(' + BONE + ', 1)';
      ec.lineWidth = 2.4;
      cellPath(ec, p);
      ec.stroke();
      ec.lineWidth = 1.6;
      ec.beginPath();
      ec.ellipse(S / 2 + nx, S / 2 + ny, R * 0.34, R * 0.26, 0, 0, Math.PI * 2);
      ec.stroke();
      edges.push(e);
    }
  }

  /* ------------------------------------------------------------------------
     The culture: a jittered lattice, aligned along a slow swirl, the way
     confluent mesenchymal cells line up in a dish.
     ------------------------------------------------------------------------ */
  function seedCulture() {
    seed = 2022;
    cells = []; events = [];
    var s = W < 700 ? 40 : 47;
    var rowH = s * 0.84;
    var row = 0;
    for (var y = -s * 0.5; y < H + s; y += rowH, row++) {
      for (var x = -s * 0.5 + (row % 2) * s * 0.5; x < W + s; x += s) {
        var px = x + (rand() - 0.5) * s * 0.7;
        var py = y + (rand() - 0.5) * s * 0.6;
        var angle = 0.95 * Math.sin(px * 0.0043 + 0.7)
                  + 0.85 * Math.cos(py * 0.0051 - 0.4)
                  + 0.45 * Math.sin((px + py) * 0.0019)
                  + (rand() - 0.5) * 0.5;
        var len = s * (1.15 + rand() * 0.65);
        var wid = len * (0.26 + rand() * 0.16);
        cells.push({
          x: px, y: py,
          cos: Math.cos(angle), sin: Math.sin(angle),
          kx: (len / 2) / (R * 1.2), ky: (wid / 2) / R,
          v: Math.floor(rand() * VARIANTS),
          base: 0.035 + rand() * 0.04,
          c: 0, k: 0, ref: rand() * 2,
          nb: null
        });
      }
    }

    // Neighbours within reach, for propagating waves.
    var reach2 = (s * 1.65) * (s * 1.65);
    var sum = 0;
    for (var i = 0; i < cells.length; i++) {
      var a = cells[i];
      a.c = a.base;
      sum += a.base;
      a.nb = [];
      for (var j = 0; j < cells.length; j++) {
        if (i === j) continue;
        var dx = a.x - cells[j].x, dy = a.y - cells[j].y;
        if (dx * dx + dy * dy < reach2) a.nb.push(j);
      }
    }
    meanBase = sum / cells.length;
    light.r = Math.max(120, Math.min(220, Math.min(W, H) * 0.21));
  }

  function drawSprite(c, cell, sprite) {
    c.setTransform(
      DPR * cell.cos * cell.kx, DPR * cell.sin * cell.kx,
      -DPR * cell.sin * cell.ky, DPR * cell.cos * cell.ky,
      DPR * cell.x, DPR * cell.y
    );
    c.drawImage(sprite, -S / 2, -S / 2);
  }

  /* The resting culture, drawn once per resize. */
  function buildRestLayer() {
    restLayer = document.createElement('canvas');
    restLayer.width = canvas.width;
    restLayer.height = canvas.height;
    var rc = restLayer.getContext('2d');
    rc.fillStyle = INK;
    rc.fillRect(0, 0, restLayer.width, restLayer.height);
    rc.globalAlpha = 0.075;
    for (var i = 0; i < cells.length; i++) drawSprite(rc, cells[i], edges[cells[i].v]);
    rc.setTransform(1, 0, 0, 1, 0, 0);
    rc.globalAlpha = 1;
  }

  function resize() {
    var rect = hero.getBoundingClientRect();
    W = Math.max(320, Math.round(rect.width));
    H = Math.max(480, Math.round(rect.height));
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = Math.round(W * DPR);
    canvas.height = Math.round(H * DPR);
    seedCulture();
    buildRestLayer();
    if (!light.pointer) {
      light.x = light.tx = W * (W < 700 ? 0.55 : 0.68);
      light.y = light.ty = H * 0.36;
    }
    if (tctx) {
      traceCanvas.width = Math.round(190 * DPR);
      traceCanvas.height = Math.round(46 * DPR);
    }
  }

  /* ------------------------------------------------------------------------
     Physiology, cartoon edition.
     ------------------------------------------------------------------------ */
  function fire(cell, gen) {
    cell.k = (0.78 + rand() * 0.28) * (1 - gen * 0.14);
    cell.ref = 2.4 + rand() * 1.4;
    if (gen < 3) {
      for (var n = 0; n < cell.nb.length; n++) {
        if (rand() < 0.25) {
          events.push({ i: cell.nb[n], t: clock + 0.14 + rand() * 0.38, g: gen + 1 });
        }
      }
    }
  }

  function step(dt) {
    clock += dt;

    // The light: follows the pointer, or wanders on its own when left alone.
    var idle = !light.pointer || clock - light.lastMove > 3.5;
    if (idle) {
      var narrow = W < 700;
      light.tx = W * ((narrow ? 0.5 : 0.66) + (narrow ? 0.34 : 0.25) * Math.sin(clock * 0.19));
      light.ty = H * ((narrow ? 0.32 : 0.42) + (narrow ? 0.2 : 0.3) * Math.sin(clock * 0.27 + 1.3));
    }
    var ease = Math.min(1, dt * (idle ? 1.6 : 7));
    light.x += (light.tx - light.x) * ease;
    light.y += (light.ty - light.y) * ease;

    var decay = Math.exp(-dt / 1.2);
    var follow = Math.min(1, dt * 9);
    var r = light.r, r2 = r * r;

    for (var i = 0; i < cells.length; i++) {
      var cell = cells[i];
      if (cell.ref > 0) cell.ref -= dt;
      cell.k *= decay;
      cell.c += (cell.k + cell.base - cell.c) * follow;

      if (cell.ref <= 0) {
        var dx = cell.x - light.x, dy = cell.y - light.y;
        var d2 = dx * dx + dy * dy;
        if (d2 < r2) {
          var p = 4.2 * Math.pow(1 - Math.sqrt(d2) / r, 1.2) * dt;
          if (rand() < p) { fire(cell, 0); continue; }
        }
        if (rand() < 0.008 * dt) fire(cell, 0);
      }
    }

    // Waves: neighbours answer a moment later, if they are able to.
    if (events.length) {
      var pending = [];
      for (var e = 0; e < events.length; e++) {
        var ev = events[e];
        if (ev.t <= clock) {
          var target = cells[ev.i];
          if (target && target.ref <= 0) fire(target, ev.g);
        } else {
          pending.push(ev);
        }
      }
      events = pending;
    }
  }

  function render() {
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(restLayer, 0, 0);

    var r = light.r;

    // The lamp: a warm pool of light with a thin field-stop ring.
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    var g = ctx.createRadialGradient(light.x, light.y, 0, light.x, light.y, r * 1.6);
    g.addColorStop(0, 'rgba(' + GOLD + ', 0.17)');
    g.addColorStop(0.45, 'rgba(' + GOLD + ', 0.06)');
    g.addColorStop(1, 'rgba(' + GOLD + ', 0)');
    ctx.fillStyle = g;
    ctx.fillRect(light.x - r * 1.6, light.y - r * 1.6, r * 3.2, r * 3.2);

    ctx.strokeStyle = 'rgba(' + GOLD + ', 0.26)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.arc(light.x, light.y, r, 0, Math.PI * 2);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(light.x - 6, light.y); ctx.lineTo(light.x + 6, light.y);
    ctx.moveTo(light.x, light.y - 6); ctx.lineTo(light.x, light.y + 6);
    ctx.stroke();

    // Brightfield: the lamp reveals the membranes it passes over.
    var reach = r * 1.3, reach2 = reach * reach;
    for (var i = 0; i < cells.length; i++) {
      var cell = cells[i];
      var dx = cell.x - light.x, dy = cell.y - light.y;
      var d2 = dx * dx + dy * dy;
      if (d2 < reach2) {
        var prox = 1 - Math.sqrt(d2) / reach;
        ctx.globalAlpha = 0.3 * prox * prox;
        drawSprite(ctx, cell, edges[cell.v]);
      }
    }

    // Fluorescence: additive, so overlapping cells bloom.
    ctx.globalCompositeOperation = 'lighter';
    for (var k = 0; k < cells.length; k++) {
      var c = cells[k];
      var a = c.c - 0.02;
      if (a > 0.01) {
        ctx.globalAlpha = Math.min(1, a * 1.05);
        drawSprite(ctx, c, fills[c.v]);
      }
    }
    ctx.globalCompositeOperation = 'source-over';
    ctx.globalAlpha = 1;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
  }

  /* ------------------------------------------------------------------------
     The trace: field-average ΔF/F₀, like the corner of a recording window.
     ------------------------------------------------------------------------ */
  function fieldSignal() {
    var sum = 0, active = 0;
    for (var i = 0; i < cells.length; i++) {
      sum += cells[i].c;
      if (cells[i].c > 0.35) active++;
    }
    var mean = sum / cells.length;
    return { dff: Math.max(0, (mean - meanBase) / meanBase), active: active };
  }

  function drawTrace() {
    if (!tctx) return;
    var w = traceCanvas.width, h = traceCanvas.height;
    tctx.setTransform(1, 0, 0, 1, 0, 0);
    tctx.clearRect(0, 0, w, h);
    tctx.scale(DPR, DPR);
    var cw = 190, ch = 46, pad = 5;

    var peak = 0;
    for (var p = 0; p < trace.length; p++) if (trace[p] > peak) peak = trace[p];
    traceMax += (Math.max(1.2, peak * 1.15) - traceMax) * 0.05;

    tctx.strokeStyle = 'rgba(' + BONE + ', 0.16)';
    tctx.setLineDash([2, 3]);
    tctx.beginPath();
    tctx.moveTo(0, ch - pad); tctx.lineTo(cw, ch - pad);
    tctx.stroke();
    tctx.setLineDash([]);

    tctx.beginPath();
    for (var i = 0; i < trace.length; i++) {
      var val = trace[(traceHead + i) % trace.length];
      var x = (i / (trace.length - 1)) * cw;
      var y = ch - pad - (val / traceMax) * (ch - pad * 2);
      if (i === 0) tctx.moveTo(x, y); else tctx.lineTo(x, y);
    }
    tctx.strokeStyle = 'rgba(' + SIGNAL + ', 0.95)';
    tctx.lineWidth = 1.25;
    tctx.stroke();
    tctx.lineTo(cw, ch - pad);
    tctx.lineTo(0, ch - pad);
    tctx.closePath();
    tctx.fillStyle = 'rgba(' + SIGNAL + ', 0.08)';
    tctx.fill();
  }

  function updateReadout(sig) {
    if (!readout) return;
    readout.innerHTML = 'ΔF/F₀ <b>' + sig.dff.toFixed(2) + '</b> · n = ' +
      cells.length + ' · responding <b>' + sig.active + '</b>';
  }

  /* ------------------------------------------------------------------------
     Loop and lifecycle.
     ------------------------------------------------------------------------ */
  function frame(now) {
    raf = 0;
    var dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    step(dt);
    render();

    traceAcc += dt;
    readoutAcc += dt;
    if (traceAcc >= 1 / 30) {
      traceAcc = 0;
      var sig = fieldSignal();
      trace[traceHead] = sig.dff;
      traceHead = (traceHead + 1) % trace.length;
      drawTrace();
      if (readoutAcc > 0.25) { readoutAcc = 0; updateReadout(sig); }
    }
    schedule();
  }

  function schedule() {
    if (!raf && onScreen && !document.hidden) {
      raf = requestAnimationFrame(frame);
    }
  }

  function staticFrame() {
    // Reduced motion: one still image, a few cells caught mid-answer.
    light.x = W * (W < 700 ? 0.55 : 0.68);
    light.y = H * 0.38;
    for (var i = 0; i < cells.length; i++) {
      var dx = cells[i].x - light.x, dy = cells[i].y - light.y;
      var d = Math.sqrt(dx * dx + dy * dy) / light.r;
      if (d < 1 && rand() < 0.55 * (1 - d) + 0.1) cells[i].c = 0.35 + rand() * 0.6;
    }
    render();
    for (var t = 0; t < trace.length; t++) {
      var x = t / trace.length;
      trace[t] = 0.25 + 1.1 * Math.exp(-Math.pow((x - 0.62) * 9, 2)) + 0.45 * Math.exp(-Math.pow((x - 0.3) * 12, 2));
    }
    traceHead = 0;
    drawTrace();
    updateReadout(fieldSignal());
  }

  makeSprites();
  resize();

  if (reduce) {
    staticFrame();
    var still;
    window.addEventListener('resize', function () {
      clearTimeout(still);
      still = setTimeout(function () { resize(); staticFrame(); }, 200);
    });
    return;
  }

  hero.addEventListener('pointermove', function (e) {
    var rect = canvas.getBoundingClientRect();
    light.tx = e.clientX - rect.left;
    light.ty = e.clientY - rect.top;
    light.pointer = true;
    light.lastMove = clock;
  }, { passive: true });
  hero.addEventListener('pointerleave', function () { light.pointer = false; });

  var resizeTimer;
  var lastWidth = window.innerWidth;
  window.addEventListener('resize', function () {
    // Mobile browsers fire resize when the URL bar collapses; ignore height-only jitters.
    if (Math.abs(window.innerWidth - lastWidth) < 2 && Math.abs(hero.getBoundingClientRect().height - H) < 120) return;
    lastWidth = window.innerWidth;
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 160);
  });

  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      onScreen = entries[0].isIntersecting;
      if (onScreen) { last = performance.now(); schedule(); }
    }).observe(hero);
  }
  document.addEventListener('visibilitychange', function () {
    if (!document.hidden) { last = performance.now(); schedule(); }
  });

  last = performance.now();
  schedule();
})();
