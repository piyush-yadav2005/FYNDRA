/* ============================================================
   FYNDRA · 3D Particle Field
   Perspective-projected wave grid + floating dust, fully
   interactive with the cursor (attraction / repulsion + parallax)
   ============================================================ */
(function () {
  'use strict';

  var canvas = document.getElementById('particle-canvas');
  if (!canvas) return;
    var ctx = canvas.getContext('2d');
  if (!ctx) return;

  var DPR = Math.min(window.devicePixelRatio || 1, 2);
  var W = 0, H = 0;

  var reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Camera / field params ---------- */
  var COLS = 46;            // grid columns (x)
  var ROWS = 30;            // grid rows (z depth)
  var SPACING = 70;         // world units between grid points
  var FOV = 620;            // perspective distance
  var CAM_Y = 210;          // camera height
  var CAM_Z = 620;          // camera pull-back

  var mouse = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, worldX: 0, worldZ: 0 };
  var scrollVel = 0, lastScrollY = window.scrollY;
  var t = 0;

  /* ---------- Build wave grid ---------- */
  var grid = [];
  function buildGrid() {
    grid = [];
    for (var r = 0; r < ROWS; r++) {
      for (var c = 0; c < COLS; c++) {
        grid.push({
          x: (c - COLS / 2) * SPACING,
          z: (r - ROWS / 2) * SPACING,
          seed: Math.random() * Math.PI * 2
        });
      }
    }
  }

  /* ---------- Floating dust (3D points) ---------- */
  var dust = [];
  function buildDust() {
    dust = [];
    var n = 130;
    for (var i = 0; i < n; i++) {
      dust.push({
        x: (Math.random() - 0.5) * 3600,
        y: (Math.random() - 0.55) * 1900,
        z: Math.random() * 2200 - 400,
        r: Math.random() * 1.8 + 0.6,
        speed: Math.random() * 0.4 + 0.12,
        hue: Math.random(),
        tw: Math.random() * Math.PI * 2
      });
    }
  }

  /* ---------- Resize ---------- */
  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    canvas.width = W * DPR;
    canvas.height = H * DPR;
    canvas.style.width = W + 'px';
    canvas.style.height = H + 'px';
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
  }

  /* ---------- Wave height field (layered sines) ---------- */
  function waveY(x, z, time, seed) {
    return (
      Math.sin(x * 0.0042 + time * 0.62) * 46 +
      Math.cos(z * 0.0058 - time * 0.44) * 38 +
      Math.sin((x + z) * 0.0031 + time * 0.31 + seed) * 26 +
      Math.cos(x * 0.011 - z * 0.008 + time * 0.85) * 12
    );
  }

  /* ---------- Project 3D point -> 2D screen ---------- */
  function project(x, y, z, yaw, pitch) {
    // yaw rotation around Y
    var cosY = Math.cos(yaw), sinY = Math.sin(yaw);
    var rx = x * cosY - z * sinY;
    var rz = x * sinY + z * cosY;
    // pitch rotation around X
    var cosP = Math.cos(pitch), sinP = Math.sin(pitch);
    var ry = y * cosP - rz * sinP;
    var rz2 = y * sinP + rz * cosP;

    var depth = rz2 + CAM_Z;
    if (depth < 60) return null;
    var scale = FOV / depth;
    return {
      sx: W / 2 + rx * scale,
      sy: H / 2 - (ry + CAM_Y) * scale + H * 0.30,
      scale: scale,
      depth: depth
    };
  }

  /* ---------- Color helper ---------- */
  function pointColor(depth, wave, hueSeed, alphaMul) {
    // depth fog: near = bright magenta/violet, far = deep wine/indigo
    var fog = Math.max(0, Math.min(1, 1.45 - depth / 1900));
    var wv = (wave + 110) / 220; // 0..1
    // blend violet (139,92,246) -> magenta (224,64,158) -> wine (125,22,56)
    var r, g, b;
    if (wv < 0.5) {
      var k = wv / 0.5;
      r = 139 + (224 - 139) * k;
      g = 92 + (64 - 92) * k;
      b = 246 + (158 - 246) * k;
    } else {
      var k2 = (wv - 0.5) / 0.5;
      r = 224 + (125 - 224) * k2;
      g = 64 + (22 - 64) * k2;
      b = 158 + (56 - 158) * k2;
    }
    var a = (0.16 + fog * 0.72) * alphaMul;
    return 'rgba(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ',' + a.toFixed(3) + ')';
  }

  /* ---------- Main loop ---------- */
  var raf = null;
  function frame() {
    t += reduced ? 0.004 : 0.012;

    // smooth mouse
    mouse.x += (mouse.tx - mouse.x) * 0.055;
    mouse.y += (mouse.ty - mouse.y) * 0.055;

    var yaw = (mouse.x - 0.5) * 0.34;
    var pitch = -0.42 + (mouse.y - 0.5) * 0.16;

    // scroll impulse -> subtle vertical wave energy
    scrollVel *= 0.92;

    ctx.clearRect(0, 0, W, H);

    /* ---- wave grid ---- */
    var len = grid.length;
    for (var i = 0; i < len; i++) {
      var p = grid[i];
      var wy = waveY(p.x, p.z, t, p.seed) * (1 + Math.abs(scrollVel) * 0.7);

      // cursor interaction: radial push in world space
      var wdx = p.x - mouse.worldX;
      var wdz = p.z - mouse.worldZ;
      var wd2 = wdx * wdx + wdz * wdz;
      if (wd2 < 420000) {
        var wd = Math.sqrt(wd2) || 1;
        var force = (1 - wd / 650);
        wy += force * force * 70 * Math.sin(t * 2.2 + wd * 0.01);
      }

      var pr = project(p.x, wy, p.z, yaw, pitch);
      if (!pr) continue;
      if (pr.sx < -40 || pr.sx > W + 40 || pr.sy < -40 || pr.sy > H + 40) continue;

      var size = Math.max(0.5, 1.35 * pr.scale * (1 + wy * 0.002));
      ctx.fillStyle = pointColor(pr.depth, wy, p.seed, 1);
      ctx.beginPath();
      ctx.arc(pr.sx, pr.sy, size, 0, Math.PI * 2);
      ctx.fill();

      // occasional glow node
      if ((i & 15) === 0 && pr.depth < 1500) {
        ctx.fillStyle = pointColor(pr.depth, wy, p.seed, 0.16);
        ctx.beginPath();
        ctx.arc(pr.sx, pr.sy, size * 4.2, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    /* ---- floating dust ---- */
    for (var d = 0; d < dust.length; d++) {
      var q = dust[d];
      q.z -= q.speed * (reduced ? 0.2 : 1);
      if (q.z < -500) {
        q.z = 2000;
        q.x = (Math.random() - 0.5) * 3600;
        q.y = (Math.random() - 0.55) * 1900;
      }
      q.tw += 0.018;
      var pd = project(q.x + Math.sin(q.tw) * 30, q.y + Math.cos(q.tw * 0.8) * 22, q.z, yaw * 1.25, pitch * 1.1);
      if (!pd) continue;
      if (pd.sx < -20 || pd.sx > W + 20 || pd.sy < -20 || pd.sy > H + 20) continue;

      var twinkle = 0.45 + 0.55 * Math.abs(Math.sin(q.tw * 1.4));
      var fog2 = Math.max(0, Math.min(1, 1.5 - pd.depth / 2100));
      var alpha = twinkle * fog2 * 0.85;
      var rr = q.r * pd.scale * 1.6;

      if (q.hue < 0.4) {
        ctx.fillStyle = 'rgba(224,64,158,' + alpha.toFixed(3) + ')';
      } else if (q.hue < 0.75) {
        ctx.fillStyle = 'rgba(139,92,246,' + alpha.toFixed(3) + ')';
      } else {
        ctx.fillStyle = 'rgba(245,185,113,' + (alpha * 0.8).toFixed(3) + ')';
      }
      ctx.beginPath();
      ctx.arc(pd.sx, pd.sy, Math.max(0.4, rr), 0, Math.PI * 2);
      ctx.fill();

      // trail for the fastest, nearest motes
      if (q.speed > 0.35 && pd.depth < 1200) {
        var pt = project(q.x + Math.sin(q.tw) * 30, q.y + Math.cos(q.tw * 0.8) * 22, q.z + 60, yaw * 1.25, pitch * 1.1);
        if (pt) {
          ctx.strokeStyle = 'rgba(224,64,158,' + (alpha * 0.3).toFixed(3) + ')';
          ctx.lineWidth = rr * 0.7;
          ctx.beginPath();
          ctx.moveTo(pt.sx, pt.sy);
          ctx.lineTo(pd.sx, pd.sy);
          ctx.stroke();
        }
      }
    }

    raf = requestAnimationFrame(frame);
  }

  /* ---------- Input ---------- */
  window.addEventListener('mousemove', function (e) {
    mouse.tx = e.clientX / W;
    mouse.ty = e.clientY / H;
    // approximate world cursor position on the wave plane
    mouse.worldX = (mouse.tx - 0.5) * 3000;
    mouse.worldZ = (mouse.ty - 0.5) * 1600;
  }, { passive: true });

  window.addEventListener('scroll', function () {
    var dy = window.scrollY - lastScrollY;
    lastScrollY = window.scrollY;
    scrollVel += dy * 0.00045;
    if (scrollVel > 1.2) scrollVel = 1.2;
    if (scrollVel < -1.2) scrollVel = -1.2;
  }, { passive: true });

  window.addEventListener('resize', function () {
    resize();
  });

  /* ---------- Boot ---------- */
  resize();
  buildGrid();
  buildDust();
  raf = requestAnimationFrame(frame);

  // Pause when tab hidden (performance)
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (raf) cancelAnimationFrame(raf);
      raf = null;
    } else if (!raf) {
      raf = requestAnimationFrame(frame);
    }
  });
})();
