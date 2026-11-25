// Junkyard Orbit · the space world: tug, junk, portal, scoring events and drawing.
// The world is 600 units on the short side of the screen, so everything is the same size on any device.

const TAU = Math.PI * 2;
const rand = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);

export const C = {
  navy: "#0b2f6b", deep: "#040f26", sky: "#4fc3f7", white: "#ffffff", gold: "#f6c453", red: "#ef3b4f",
  green: "#2ee59d", purple: "#9b6bff", pink: "#ff6fb5", orange: "#ff9f43",
};
const JUNK_TYPES = ["can", "bauble", "paper", "robot", "sock", "lights", "box", "dish"];
export const JUNK_NAMES = {
  can: "tin can", bauble: "cracked bauble", paper: "wrapping paper", robot: "broken robot", sock: "lost stocking",
  lights: "tangled lights", box: "empty gift box", dish: "satellite dish",
};

export function createWorld(canvas, opts) {
  const g = canvas.getContext("2d");
  const cfg = opts.config;
  const events = opts.events || (() => {});
  let W = 1000, H = 600, scale = 1, dpr = 1, bg = null, TOP = 80;
  const stars = [];
  const keys = new Set();
  const stick = { x: 0, y: 0 };

  const S = {
    mode: "idle", // idle | practice | play | over
    t: 0, // seconds since play started
    tug: { x: 300, y: 300, vx: 0, vy: 0, a: 0, thrust: 0 },
    junk: [], // {x,y,vx,vy,r,type,spin,a,state: float|towed|flung|gone, ft}
    towed: [],
    portal: { x: 700, y: 300, r: 52, phase: 0, warpT: 1, nextWarp: 12, tx: 0, ty: 0, spin: 0 },
    parts: [],
    pops: [],
    score: 0, delivered: 0, combo: 0, bestCombo: 0, comboBonus: 0, milestones: 0, milestoneBonus: 0,
    lastDelivery: 0, flings: 0, misses: 0,
    beat: false,
    practiceStep: 0,
  };

  // ---------- sizing ----------
  function resize() {
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    scale = Math.min(cw, ch) / 600;
    W = cw / scale;
    H = ch / scale;
    TOP = Math.min(H * 0.25, 84 / scale); // keep play below the score bar
    stars.length = 0;
    const n = Math.round((W * H) / 2200);
    for (let i = 0; i < n; i++) stars.push({ x: Math.random() * W, y: Math.random() * H, z: Math.random(), tw: Math.random() * TAU });
    bg = document.createElement("canvas");
    bg.width = canvas.width;
    bg.height = canvas.height;
    paintBackground(bg.getContext("2d"));
    // keep things on screen after a rotation
    const keep = (o) => { o.x = clamp(o.x, 30, W - 30); o.y = clamp(o.y, TOP, H - 30); };
    keep(S.tug);
    S.junk.forEach(keep);
    keep(S.portal);
  }

  function paintBackground(b) {
    b.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    const gr = b.createLinearGradient(0, 0, W * 0.3, H);
    gr.addColorStop(0, "#0a1f4d");
    gr.addColorStop(0.6, "#06143a");
    gr.addColorStop(1, "#030b22");
    b.fillStyle = gr;
    b.fillRect(0, 0, W, H);
    // nebulae
    for (const [x, y, r, c] of [[W * 0.15, H * 0.2, 260, "rgba(155,107,255,.20)"], [W * 0.85, H * 0.75, 300, "rgba(255,111,181,.14)"], [W * 0.6, H * 0.15, 220, "rgba(79,195,247,.18)"], [W * 0.3, H * 0.9, 240, "rgba(46,229,157,.10)"]]) {
      const n = b.createRadialGradient(x, y, 10, x, y, r);
      n.addColorStop(0, c);
      n.addColorStop(1, "rgba(0,0,0,0)");
      b.fillStyle = n;
      b.fillRect(0, 0, W, H);
    }
    // snowy planet in the corner
    const px = W - 70, py = H + 40, pr = 170;
    const pg = b.createRadialGradient(px - 60, py - 80, 20, px, py, pr);
    pg.addColorStop(0, "#7fd4ff");
    pg.addColorStop(0.6, "#1f6fc0");
    pg.addColorStop(1, "#0b2f6b");
    b.fillStyle = pg;
    b.beginPath();
    b.arc(px, py, pr, 0, TAU);
    b.fill();
    b.fillStyle = "rgba(255,255,255,.85)";
    b.beginPath();
    b.ellipse(px - 30, py - pr + 26, 70, 22, -0.2, 0, TAU);
    b.fill();
    b.strokeStyle = "rgba(79,195,247,.35)";
    b.lineWidth = 6;
    b.beginPath();
    b.arc(px, py, pr + 10, Math.PI * 1.05, Math.PI * 1.6);
    b.stroke();
    // little moon
    b.fillStyle = "#cfd8e6";
    b.beginPath();
    b.arc(90, 190, 22, 0, TAU);
    b.fill();
    b.fillStyle = "rgba(0,0,0,.12)";
    for (const [x, y, r] of [[82, 184, 5], [98, 198, 4], [94, 180, 3]]) { b.beginPath(); b.arc(x, y, r, 0, TAU); b.fill(); }
  }

  // ---------- setup ----------
  function reset(mode) {
    S.mode = mode;
    S.t = 0;
    Object.assign(S.tug, { x: W * 0.3, y: H * 0.55, vx: 0, vy: 0, a: 0, thrust: 0 });
    S.junk = [];
    S.towed = [];
    S.parts = [];
    S.pops = [];
    Object.assign(S, { score: 0, delivered: 0, combo: 0, bestCombo: 0, comboBonus: 0, milestones: 0, milestoneBonus: 0, lastDelivery: 0, flings: 0, misses: 0, beat: false, practiceStep: 0 });
    Object.assign(S.portal, { x: W * 0.72, y: H * 0.45, phase: 0, warpT: 1, nextWarp: 12, spin: 0 });
    S.portal.cx = W * 0.62;
    S.portal.cy = TOP + (H - TOP) * 0.5;
    if (mode === "practice") {
      addJunk({ x: W * 0.47, y: H * 0.55, vx: 0, vy: 0, type: "bauble" });
    } else {
      for (let i = 0; i < 5; i++) spawnJunk(true);
    }
  }

  function addJunk(o) {
    const j = { r: 17, spin: rand(-0.03, 0.03), a: rand(0, TAU), state: "float", ft: 0, born: S.t, ...o };
    S.junk.push(j);
    return j;
  }
  function spawnJunk(anywhere = false) {
    let x, y;
    for (let k = 0; k < 20; k++) {
      if (anywhere) { x = rand(60, W - 60); y = rand(TOP + 30, H - 60); }
      else {
        const side = Math.floor(rand(0, 4));
        x = side === 0 ? 30 : side === 1 ? W - 30 : rand(40, W - 40);
        y = side === 2 ? TOP : side === 3 ? H - 30 : rand(TOP, H - 40);
      }
      if (dist({ x, y }, S.portal) > 160 && dist({ x, y }, S.tug) > 120) break;
    }
    const toward = Math.atan2(H / 2 - y, W / 2 - x) + rand(-0.6, 0.6);
    const sp = rand(0.25, 0.6) * (S.beat ? 1.4 : 1);
    addJunk({ x, y, vx: Math.cos(toward) * sp, vy: Math.sin(toward) * sp, type: JUNK_TYPES[Math.floor(rand(0, JUNK_TYPES.length))] });
  }

  // ---------- input ----------
  function onKey(e, down) {
    const k = e.key.toLowerCase();
    const map = { arrowup: "u", w: "u", arrowdown: "d", s: "d", arrowleft: "l", a: "l", arrowright: "r", d: "r" };
    if (map[k]) { down ? keys.add(map[k]) : keys.delete(map[k]); e.preventDefault(); return true; }
    if ((k === " " || k === "enter" || k === "f") && down && !e.repeat) { fling(); e.preventDefault(); return true; }
    return false;
  }
  function input() {
    let x = stick.x, y = stick.y;
    if (keys.size) {
      x = (keys.has("r") ? 1 : 0) - (keys.has("l") ? 1 : 0);
      y = (keys.has("d") ? 1 : 0) - (keys.has("u") ? 1 : 0);
      const m = Math.hypot(x, y);
      if (m > 1) { x /= m; y /= m; }
    }
    return { x, y };
  }

  function fling() {
    if (S.mode !== "play" && S.mode !== "practice") return;
    if (!S.towed.length) { events("nofling"); return; }
    const t = S.tug;
    const dx = Math.cos(t.a), dy = Math.sin(t.a);
    S.towed.forEach((j, i) => {
      j.state = "flung";
      j.ft = 0;
      const spread = (i - (S.towed.length - 1) / 2) * 0.12;
      const sp = 9.5 - i * 0.6;
      j.vx = Math.cos(t.a + spread) * sp + t.vx * 0.4;
      j.vy = Math.sin(t.a + spread) * sp + t.vy * 0.4;
      // start the throw from just in front of the tug
      j.x = t.x + dx * 30;
      j.y = t.y + dy * 30;
    });
    S.towed = [];
    S.flings++;
    t.vx -= dx * 2;
    t.vy -= dy * 2;
    for (let i = 0; i < 12; i++) S.parts.push({ x: t.x + dx * 26, y: t.y + dy * 26, vx: dx * rand(2, 5) + rand(-1, 1), vy: dy * rand(2, 5) + rand(-1, 1), life: 0.5, t: 0, c: C.gold, r: rand(2, 4) });
    events("fling");
  }

  // ---------- delivery & scoring ----------
  function deliver(j) {
    j.state = "gone";
    j.suck = 0;
    S.towed = S.towed.filter((q) => q !== j);
    const p = S.portal;
    for (let i = 0; i < 18; i++) {
      const a = rand(0, TAU);
      S.parts.push({ x: p.x + Math.cos(a) * 10, y: p.y + Math.sin(a) * 10, vx: Math.cos(a) * rand(1, 4), vy: Math.sin(a) * rand(1, 4), life: 0.7, t: 0, c: [C.green, C.sky, C.white, C.gold][i % 4], r: rand(2, 4.5) });
    }
    if (S.mode === "practice") {
      S.practiceStep = 3;
      pop("Perfect!", p.x, p.y - 70, C.green, 1.4);
      events("practiceDone");
      return;
    }
    S.combo += 1;
    S.bestCombo = Math.max(S.bestCombo, S.combo);
    const steps = Math.min(S.combo - 1, cfg.COMBO_MAX_STEPS);
    const bonus = steps * cfg.COMBO_BONUS_PER_STEP;
    S.delivered += 1;
    S.comboBonus += bonus;
    S.score += cfg.POINTS_PER_DELIVERY + bonus;
    S.lastDelivery = S.t;
    pop(`+${cfg.POINTS_PER_DELIVERY + bonus}`, p.x, p.y - 60, C.gold, 1.1);
    if (S.combo > 1) pop(`COMBO ×${S.combo}`, p.x, p.y - 88, C.pink, 1.1);
    let milestone = false;
    if (S.delivered % cfg.MILESTONE_EVERY === 0) {
      S.milestones += 1;
      S.milestoneBonus += cfg.MILESTONE_BONUS;
      S.score += cfg.MILESTONE_BONUS;
      milestone = true;
    }
    events("deliver", { combo: S.combo, bonus, milestone });
  }
  function breakCombo(reason) {
    if (S.combo > 1) events("comboEnd", { reason });
    S.combo = 0;
  }
  function pop(text, x, y, c, size = 1) {
    S.pops.push({ text, x, y, c, size, t: 0 });
  }

  // ---------- update ----------
  function step(dt) {
    if (S.mode === "idle" || S.mode === "over" || S.mode === "frozen") { decor(dt); return; }
    S.t += dt;
    const t = S.tug, p = S.portal;
    const { x: ix, y: iy } = input();
    const mag = Math.hypot(ix, iy);
    t.vx += ix * 0.42;
    t.vy += iy * 0.42;
    t.vx *= 0.94;
    t.vy *= 0.94;
    t.x += t.vx;
    t.y += t.vy;
    if (t.x < 24) { t.x = 24; t.vx = Math.abs(t.vx) * 0.5; }
    if (t.x > W - 24) { t.x = W - 24; t.vx = -Math.abs(t.vx) * 0.5; }
    if (t.y < TOP - 20) { t.y = TOP - 20; t.vy = Math.abs(t.vy) * 0.5; }
    if (t.y > H - 24) { t.y = H - 24; t.vy = -Math.abs(t.vy) * 0.5; }
    t.thrust = mag;
    if (mag > 0.15) {
      const target = Math.atan2(iy, ix);
      let d = target - t.a;
      while (d > Math.PI) d -= TAU;
      while (d < -Math.PI) d += TAU;
      t.a += d * 0.2;
      if (Math.random() < 0.7) {
        const bx = t.x - Math.cos(t.a) * 22, by = t.y - Math.sin(t.a) * 22;
        S.parts.push({ x: bx, y: by, vx: -Math.cos(t.a) * rand(1.5, 3) + rand(-0.5, 0.5), vy: -Math.sin(t.a) * rand(1.5, 3) + rand(-0.5, 0.5), life: 0.35, t: 0, c: Math.random() < 0.5 ? C.gold : C.orange, r: rand(2, 4) });
      }
    }

    // portal path
    p.spin += dt * (S.beat ? 3.2 : 2);
    if (S.mode === "play") {
      const speed = S.beat ? 0.55 : 0.28;
      p.phase += dt * speed;
      const ax = Math.min(W * 0.3, 260), ay = Math.min((H - TOP) * 0.28, 200);
      const tx = p.cx + Math.sin(p.phase) * ax, ty = p.cy + Math.sin(p.phase * 2) * ay * 0.6;
      if (p.warping) {
        p.warpT += dt * 2.5;
        if (p.warpT >= 1 && p.warping === "out") { p.cx = p.tx; p.cy = p.ty; p.warping = "in"; p.warpT = 0; p.x = p.cx + Math.sin(p.phase) * ax; p.y = p.cy + Math.sin(p.phase * 2) * ay * 0.6; events("warp"); }
        else if (p.warpT >= 1 && p.warping === "in") { p.warping = null; p.warpT = 1; }
      }
      p.x += (tx - p.x) * 0.08;
      p.y += (ty - p.y) * 0.08;
      p.x = clamp(p.x, p.r + 10, W - p.r - 10);
      p.y = clamp(p.y, TOP + p.r * 0.6, H - p.r - 10);
      if (S.beat && S.t >= p.nextWarp && !p.warping) {
        p.nextWarp = S.t + 11;
        p.warping = "out";
        p.warpT = 0;
        p.tx = rand(W * 0.3, W * 0.7);
        p.ty = rand(TOP + (H - TOP) * 0.25, H * 0.75);
      }
      // beat the clock
      if (!S.beat && S.t >= cfg.PLAY_TIME - cfg.BEAT_THE_CLOCK) {
        S.beat = true;
        p.nextWarp = S.t + 6;
        events("beat");
      }
      if (S.combo > 0 && S.t - S.lastDelivery > cfg.COMBO_TIMEOUT) breakCombo("time");
      // keep junk coming
      const want = S.beat ? 8 : 6;
      const floating = S.junk.filter((j) => j.state === "float").length;
      if (floating + S.towed.length < want && Math.random() < dt * (S.beat ? 1.6 : 0.9)) spawnJunk();
    }
    const portalSize = p.warping ? (p.warping === "out" ? 1 - p.warpT : p.warpT) : 1;
    const pr = p.r * portalSize;

    // junk
    for (const j of S.junk) {
      j.a += j.spin;
      if (j.state === "float") {
        j.x += j.vx;
        j.y += j.vy;
        if (j.x < 20 || j.x > W - 20) j.vx *= -1;
        if (j.y < TOP || j.y > H - 20) j.vy *= -1;
        j.x = clamp(j.x, 20, W - 20);
        j.y = clamp(j.y, TOP, H - 20);
        // the portal only takes junk that the tug brings, so loose junk drifts around it
        const dp = dist(j, p);
        if (dp < pr + 30) { j.vx += ((j.x - p.x) / dp) * 0.08; j.vy += ((j.y - p.y) / dp) * 0.08; }
        const sp = Math.hypot(j.vx, j.vy);
        if (sp > 1.2) { j.vx *= 0.97; j.vy *= 0.97; }
        // grab it
        if (S.towed.length < cfg.TOW_LIMIT && dist(j, t) < 22 + j.r + 6) {
          j.state = "towed";
          S.towed.push(j);
          pop("Got it!", j.x, j.y - 30, C.sky, 0.8);
          if (S.mode === "practice" && S.practiceStep === 0) { S.practiceStep = 1; events("practiceGrab"); }
          events("grab");
        }
      } else if (j.state === "towed") {
        const i = S.towed.indexOf(j);
        const lead = i === 0 ? { x: t.x - Math.cos(t.a) * 26, y: t.y - Math.sin(t.a) * 26 } : S.towed[i - 1];
        const d = dist(j, lead) || 1;
        const L = i === 0 ? 26 : 38;
        const f = (d - L) * 0.09;
        j.vx += ((lead.x - j.x) / d) * f;
        j.vy += ((lead.y - j.y) / d) * f;
        j.vx *= 0.82;
        j.vy *= 0.82;
        j.x += j.vx;
        j.y += j.vy;
        if (!p.warping && dist(j, p) < pr * 0.85) deliver(j);
      } else if (j.state === "flung") {
        j.ft += dt;
        j.x += j.vx;
        j.y += j.vy;
        j.vx *= 0.993;
        j.vy *= 0.993;
        // a little portal pull makes near misses fun
        const dp = dist(j, p);
        if (dp < pr * 2.2 && !p.warping) { j.vx += ((p.x - j.x) / dp) * 0.35; j.vy += ((p.y - j.y) / dp) * 0.35; }
        if (j.x < 18 || j.x > W - 18) { j.vx *= -0.6; j.x = clamp(j.x, 18, W - 18); }
        if (j.y < 18 || j.y > H - 18) { j.vy *= -0.6; j.y = clamp(j.y, 18, H - 18); }
        if (!p.warping && dp < pr * 0.9) deliver(j);
        else if (j.ft > 2.2) {
          j.state = "float";
          j.vx *= 0.3;
          j.vy *= 0.3;
          S.misses++;
          if (S.mode === "play") { pop("Missed!", j.x, j.y - 26, "#ffb3bd", 0.8); breakCombo("miss"); }
          if (S.mode === "practice" && !S.towed.length) { S.practiceStep = 0; pop("So close! Grab it again", j.x, j.y - 26, "#ffffff", 0.8); }
          events("miss");
        }
      } else if (j.state === "gone") {
        j.suck += dt * 2.5;
        j.x += (p.x - j.x) * 0.25;
        j.y += (p.y - j.y) * 0.25;
      }
    }
    S.junk = S.junk.filter((j) => !(j.state === "gone" && j.suck >= 1));
    decor(dt);
  }

  function decor(dt) {
    for (const q of S.parts) { q.t += dt; q.x += q.vx; q.y += q.vy; q.vx *= 0.96; q.vy *= 0.96; }
    S.parts = S.parts.filter((q) => q.t < q.life);
    if (S.parts.length > 400) S.parts.splice(0, S.parts.length - 400);
    for (const q of S.pops) q.t += dt;
    S.pops = S.pops.filter((q) => q.t < 1.2);
  }

  // ---------- drawing ----------
  function draw(time) {
    g.setTransform(1, 0, 0, 1, 0, 0);
    if (bg) g.drawImage(bg, 0, 0);
    g.setTransform(dpr * scale, 0, 0, dpr * scale, 0, 0);
    const t = S.tug;
    // twinkling stars with a little parallax
    for (const s of stars) {
      const px = ((s.x - (t.x - W / 2) * s.z * 0.05) % W + W) % W;
      const py = ((s.y - (t.y - H / 2) * s.z * 0.05) % H + H) % H;
      g.globalAlpha = 0.35 + 0.4 * s.z + Math.sin(time / 600 + s.tw) * 0.2;
      g.fillStyle = s.z > 0.85 ? C.sky : C.white;
      g.fillRect(px, py, 1 + s.z * 1.6, 1 + s.z * 1.6);
    }
    g.globalAlpha = 1;
    if (S.mode !== "idle") drawPortal(time);
    // tow ropes
    g.setLineDash([4, 5]);
    g.lineWidth = 2;
    g.strokeStyle = "rgba(246,196,83,.85)";
    S.towed.forEach((j, i) => {
      const lead = i === 0 ? t : S.towed[i - 1];
      g.beginPath();
      g.moveTo(lead.x, lead.y);
      g.lineTo(j.x, j.y);
      g.stroke();
    });
    g.setLineDash([]);
    for (const j of S.junk) drawJunk(j, time);
    for (const q of S.parts) {
      g.globalAlpha = 1 - q.t / q.life;
      g.fillStyle = q.c;
      g.beginPath();
      g.arc(q.x, q.y, q.r * (1 - q.t / q.life * 0.5), 0, TAU);
      g.fill();
    }
    g.globalAlpha = 1;
    if (S.mode !== "idle") drawTug(time);
    // practice arrow
    if (S.mode === "practice" && S.practiceStep < 3) {
      const target = S.practiceStep === 0 ? S.junk.find((j) => j.state === "float") : S.portal;
      if (target) drawArrow(target, time, S.practiceStep === 0 ? "Grab the junk" : "Into the portal!");
    }
    for (const q of S.pops) {
      const k = q.t / 1.2;
      g.globalAlpha = 1 - k * k;
      g.font = `800 ${Math.round(22 * q.size)}px 'Baloo 2', Nunito, sans-serif`;
      g.textAlign = "center";
      g.lineWidth = 5;
      g.strokeStyle = C.deep;
      g.strokeText(q.text, q.x, q.y - k * 36);
      g.fillStyle = q.c;
      g.fillText(q.text, q.x, q.y - k * 36);
    }
    g.globalAlpha = 1;
  }

  function drawArrow(target, time, label) {
    const bob = Math.sin(time / 200) * 6;
    g.save();
    g.translate(target.x, target.y - (target.r || 17) - 30 + bob);
    g.fillStyle = C.gold;
    g.beginPath();
    g.moveTo(-12, -10);
    g.lineTo(12, -10);
    g.lineTo(0, 6);
    g.closePath();
    g.fill();
    g.font = "800 16px 'Baloo 2', Nunito, sans-serif";
    g.textAlign = "center";
    g.lineWidth = 4;
    g.strokeStyle = C.deep;
    g.strokeText(label, 0, -18);
    g.fillStyle = "#fff";
    g.fillText(label, 0, -18);
    g.restore();
  }

  function drawPortal(time) {
    const p = S.portal;
    const k = p.warping ? (p.warping === "out" ? 1 - p.warpT : p.warpT) : 1;
    if (k <= 0.01) return;
    g.save();
    g.translate(p.x, p.y);
    g.scale(k, k);
    const glow = g.createRadialGradient(0, 0, 10, 0, 0, p.r * 1.9);
    glow.addColorStop(0, "rgba(46,229,157,.55)");
    glow.addColorStop(0.5, "rgba(79,195,247,.2)");
    glow.addColorStop(1, "rgba(79,195,247,0)");
    g.fillStyle = glow;
    g.beginPath();
    g.arc(0, 0, p.r * 1.9, 0, TAU);
    g.fill();
    // swirling core
    const core = g.createRadialGradient(0, 0, 4, 0, 0, p.r);
    core.addColorStop(0, "#ffffff");
    core.addColorStop(0.25, "#9ff7d4");
    core.addColorStop(0.7, "#1aa0d8");
    core.addColorStop(1, "#0b2f6b");
    g.fillStyle = core;
    g.beginPath();
    g.arc(0, 0, p.r, 0, TAU);
    g.fill();
    g.lineCap = "round";
    for (let i = 0; i < 3; i++) {
      g.save();
      g.rotate(p.spin * (i % 2 ? -1 : 1) + i * 2);
      g.strokeStyle = [C.green, C.white, C.sky][i];
      g.lineWidth = 5 - i;
      g.beginPath();
      g.arc(0, 0, p.r - 6 - i * 9, 0, Math.PI * 1.2);
      g.stroke();
      g.restore();
    }
    // recycling arrows in the middle
    g.save();
    g.rotate(-p.spin * 0.6);
    g.strokeStyle = "rgba(255,255,255,.95)";
    g.fillStyle = "rgba(255,255,255,.95)";
    g.lineWidth = 3.5;
    for (let i = 0; i < 3; i++) {
      g.rotate(TAU / 3);
      g.beginPath();
      g.arc(0, 0, 13, 0.25, 1.65);
      g.stroke();
      const ax = Math.cos(1.65) * 13, ay = Math.sin(1.65) * 13;
      g.beginPath();
      g.moveTo(ax - 5, ay - 2);
      g.lineTo(ax + 3, ay + 5);
      g.lineTo(ax + 3, ay - 5);
      g.closePath();
      g.fill();
    }
    g.restore();
    // outer ring with lights
    g.strokeStyle = C.gold;
    g.lineWidth = 4;
    g.beginPath();
    g.arc(0, 0, p.r + 3, 0, TAU);
    g.stroke();
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * TAU + p.spin * 0.3;
      g.fillStyle = Math.sin(time / 150 + i) > 0 ? C.white : [C.red, C.green, C.sky][i % 3];
      g.beginPath();
      g.arc(Math.cos(a) * (p.r + 3), Math.sin(a) * (p.r + 3), 3, 0, TAU);
      g.fill();
    }
    g.restore();
  }

  function drawTug(time) {
    const t = S.tug;
    g.save();
    g.translate(t.x, t.y);
    g.rotate(t.a);
    // flame
    if (t.thrust > 0.15) {
      const fl = 14 + Math.random() * 8 * t.thrust;
      const fg = g.createLinearGradient(-22, 0, -22 - fl, 0);
      fg.addColorStop(0, "#fff3b0");
      fg.addColorStop(0.5, C.orange);
      fg.addColorStop(1, "rgba(239,59,79,0)");
      g.fillStyle = fg;
      g.beginPath();
      g.moveTo(-20, -7);
      g.lineTo(-22 - fl, 0);
      g.lineTo(-20, 7);
      g.closePath();
      g.fill();
    }
    // grabber claws at the back
    g.strokeStyle = "#9fb6d1";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-16, -12); g.lineTo(-26, -16);
    g.moveTo(-16, 12); g.lineTo(-26, 16);
    g.stroke();
    // body
    const bodyG = g.createLinearGradient(0, -18, 0, 18);
    bodyG.addColorStop(0, "#ffffff");
    bodyG.addColorStop(1, "#b9e6ff");
    g.fillStyle = bodyG;
    g.beginPath();
    g.moveTo(26, 0);
    g.bezierCurveTo(22, -16, -6, -20, -20, -14);
    g.lineTo(-20, 14);
    g.bezierCurveTo(-6, 20, 22, 16, 26, 0);
    g.closePath();
    g.fill();
    g.strokeStyle = C.navy;
    g.lineWidth = 2;
    g.stroke();
    // candy stripes
    g.save();
    g.clip();
    g.fillStyle = C.red;
    for (let x = -24; x < 30; x += 12) {
      g.beginPath();
      g.moveTo(x, 20); g.lineTo(x + 5, 20); g.lineTo(x + 13, -20); g.lineTo(x + 8, -20);
      g.fill();
    }
    g.restore();
    // side fins
    g.fillStyle = C.sky;
    g.beginPath();
    g.moveTo(-10, -15); g.lineTo(-22, -26); g.lineTo(-2, -16); g.closePath();
    g.moveTo(-10, 15); g.lineTo(-22, 26); g.lineTo(-2, 16); g.closePath();
    g.fill();
    // cockpit
    const cg = g.createRadialGradient(6, -4, 1, 8, 0, 11);
    cg.addColorStop(0, "#e9fbff");
    cg.addColorStop(1, "#1f88d8");
    g.fillStyle = cg;
    g.beginPath();
    g.ellipse(8, 0, 10, 8, 0, 0, TAU);
    g.fill();
    g.strokeStyle = C.navy;
    g.stroke();
    // antenna with a bobble (a festive touch)
    g.strokeStyle = "#dfe9f5";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-6, -14);
    g.lineTo(-10, -24 + Math.sin(time / 180) * 1.5);
    g.stroke();
    g.fillStyle = Math.sin(time / 250) > 0 ? C.red : C.gold;
    g.beginPath();
    g.arc(-10, -25 + Math.sin(time / 180) * 1.5, 3, 0, TAU);
    g.fill();
    g.restore();
  }

  function drawJunk(j, time) {
    const k = j.state === "gone" ? 1 - j.suck : 1;
    if (k <= 0) return;
    g.save();
    g.translate(j.x, j.y);
    g.rotate(j.a + (j.state === "gone" ? j.suck * 8 : 0));
    g.scale(k, k);
    if (j.state === "float") {
      // soft glow so junk is easy to spot
      g.fillStyle = "rgba(255,255,255,.08)";
      g.beginPath();
      g.arc(0, 0, j.r + 8 + Math.sin(time / 300 + j.x) * 2, 0, TAU);
      g.fill();
    }
    JUNK_ART[j.type](g);
    g.restore();
  }

  return { S, step, draw, resize, reset, fling, onKey, stick, get W() { return W; }, get H() { return H; }, get scale() { return scale; } };
}

// ---------- junk pictures (each drawn around 0,0, about 34 units across) ----------
function rr(g, x, y, w, h, r) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
}
const JUNK_ART = {
  can(g) {
    rr(g, -10, -14, 20, 28, 4);
    g.fillStyle = "#c9d6e3";
    g.fill();
    g.fillStyle = C.red;
    g.fillRect(-10, -6, 20, 12);
    g.fillStyle = "#fff";
    g.fillRect(-6, -2, 12, 3);
    g.strokeStyle = "#7d8fa3";
    g.lineWidth = 1.5;
    rr(g, -10, -14, 20, 28, 4);
    g.stroke();
  },
  bauble(g) {
    const gr = g.createRadialGradient(-5, -5, 1, 0, 0, 15);
    gr.addColorStop(0, "#fff");
    gr.addColorStop(0.3, "#ff7a8a");
    gr.addColorStop(1, "#a3162a");
    g.fillStyle = gr;
    g.beginPath();
    g.arc(0, 2, 14, 0, Math.PI * 2);
    g.fill();
    g.fillStyle = C.gold;
    g.fillRect(-4, -16, 8, 5);
    g.strokeStyle = "rgba(255,255,255,.8)";
    g.lineWidth = 1.5;
    g.beginPath();
    g.moveTo(2, -8); g.lineTo(6, 0); g.lineTo(3, 5); g.lineTo(8, 12);
    g.stroke();
  },
  paper(g) {
    g.fillStyle = C.green;
    g.beginPath();
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2, r = i % 2 ? 11 : 16;
      g.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    g.closePath();
    g.fill();
    g.strokeStyle = C.gold;
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-10, -6); g.lineTo(10, 8);
    g.moveTo(-6, 10); g.lineTo(8, -10);
    g.stroke();
  },
  robot(g) {
    rr(g, -11, -6, 22, 18, 4);
    g.fillStyle = "#8fa4bd";
    g.fill();
    rr(g, -8, -18, 16, 12, 3);
    g.fillStyle = "#b8c7d8";
    g.fill();
    g.fillStyle = C.sky;
    g.fillRect(-5, -14, 3, 3);
    g.fillRect(2, -14, 3, 3);
    g.strokeStyle = "#5f7590";
    g.lineWidth = 3;
    g.beginPath();
    g.moveTo(-11, 0); g.lineTo(-17, 6);
    g.moveTo(11, 0); g.lineTo(15, -6);
    g.stroke();
    g.fillStyle = C.orange;
    g.beginPath();
    g.arc(0, 3, 3, 0, Math.PI * 2);
    g.fill();
  },
  sock(g) {
    g.fillStyle = C.red;
    g.beginPath();
    g.moveTo(-6, -16); g.lineTo(6, -16); g.lineTo(6, 4);
    g.quadraticCurveTo(6, 14, -6, 14); g.lineTo(-14, 14);
    g.quadraticCurveTo(-18, 6, -8, 4); g.lineTo(-6, 4);
    g.closePath();
    g.fill();
    g.fillStyle = "#fff";
    rr(g, -8, -18, 16, 7, 3);
    g.fill();
    g.fillStyle = "#fff";
    g.beginPath();
    g.arc(-1, 0, 2, 0, Math.PI * 2);
    g.fill();
  },
  lights(g) {
    g.strokeStyle = "#2c6b3f";
    g.lineWidth = 2;
    g.beginPath();
    g.moveTo(-14, 0);
    g.bezierCurveTo(-8, -18, 8, 18, 14, -4);
    g.moveTo(-10, 10);
    g.bezierCurveTo(-2, -12, 6, 8, 12, 10);
    g.stroke();
    const cols = [C.gold, C.sky, C.pink, C.green, C.orange];
    [[-12, -4], [-4, -6], [4, 4], [12, -3], [-6, 6], [6, 9]].forEach(([x, y], i) => {
      g.fillStyle = cols[i % cols.length];
      g.beginPath();
      g.ellipse(x, y, 3, 4.5, i, 0, Math.PI * 2);
      g.fill();
    });
  },
  box(g) {
    rr(g, -13, -11, 26, 24, 3);
    g.fillStyle = C.purple;
    g.fill();
    g.fillStyle = C.gold;
    g.fillRect(-2, -11, 4, 24);
    // open lid
    g.save();
    g.translate(-13, -11);
    g.rotate(-0.5);
    rr(g, 0, -6, 28, 6, 2);
    g.fillStyle = "#7a4fe0";
    g.fill();
    g.restore();
  },
  dish(g) {
    g.fillStyle = "#dfe9f5";
    g.beginPath();
    g.arc(0, 0, 15, -0.3, Math.PI + 0.3);
    g.closePath();
    g.fill();
    g.strokeStyle = "#7d8fa3";
    g.lineWidth = 2;
    g.stroke();
    g.beginPath();
    g.moveTo(0, 2); g.lineTo(0, -12);
    g.stroke();
    g.fillStyle = C.red;
    g.beginPath();
    g.arc(0, -13, 3, 0, Math.PI * 2);
    g.fill();
  },
};

export function drawJunkIcon(canvas, type) {
  const g = canvas.getContext("2d");
  g.save();
  g.translate(canvas.width / 2, canvas.height / 2);
  const s = canvas.width / 44;
  g.scale(s, s);
  JUNK_ART[type](g);
  g.restore();
}
