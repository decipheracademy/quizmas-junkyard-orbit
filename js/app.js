// Junkyard Orbit · main game flow (screens, controls, HUD, saving).
import * as audio from "./audio.js";
import { createWorld, drawJunkIcon } from "./game.js";
import { attemptsSoFar, registerAttempt, saveResult, flush, normaliseId } from "./storage.js";
import { burst, confetti } from "./fx.js";
import { renderGradePicker, bandOf, gradeById } from "./grades.js";
import { openScoreboard } from "./scoreboard.js";

const CFG = window.JO_CONFIG;
const PARAMS = new URLSearchParams(location.search);
if (PARAMS.get("fast") === "1") { CFG.PLAY_TIME = 30; CFG.BEAT_THE_CLOCK = 12; }
const FROM = (PARAMS.get("from") || "").toLowerCase();
const gsap = window.gsap;
const $ = (id) => document.getElementById(id);
const sfx = audio.sfx;
const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const TOUCH = window.matchMedia("(pointer: coarse)").matches;
if (TOUCH) document.body.classList.add("touch");

const A = { player: null, play: 0, paused: false, phase: "idle", startedAt: 0, result: null, ended: false };
let world = null;
window.__JO = A; // used by automated tests

// ---------------------------------------------------------------- basics
let current = "loader";
function show(id) {
  const from = $(current), to = $(id);
  if (from === to) return;
  gsap.to(from, { opacity: 0, duration: 0.25, onComplete: () => { from.classList.remove("active"); from.style.opacity = ""; } });
  to.classList.add("active");
  gsap.fromTo(to, { opacity: 0 }, { opacity: 1, duration: 0.35, delay: 0.15 });
  current = id;
  warp.active = id !== "game";
}
let toastTimer = null, lastToast = "";
function toast(msg, ms = 2200) {
  const t = $("toast");
  if (msg === lastToast && t.classList.contains("show")) return;
  lastToast = msg;
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { t.classList.remove("show"); lastToast = ""; }, ms);
}
function banner(big, small = "", ms = 1100) {
  return new Promise((res) => {
    const b = $("banner");
    $("bannerBig").textContent = big;
    $("bannerSmall").textContent = small;
    b.hidden = false;
    gsap.killTweensOf("#bannerBig");
    gsap.fromTo("#bannerBig", { scale: 2.2, opacity: 0 }, { scale: 1, opacity: 1, duration: 0.35, ease: "back.out(2)" });
    setTimeout(() => { b.hidden = true; res(); }, ms);
  });
}

// ---------------------------------------------------------------- warp starfield (loader, intro, entry, results)
const warp = { active: true, speed: 0.6, target: 0.6, stars: [] };
function startWarp() {
  const cv = $("warp"), g = cv.getContext("2d");
  let w = 0, h = 0;
  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    w = cv.clientWidth; h = cv.clientHeight;
    cv.width = w * dpr; cv.height = h * dpr;
    g.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);
  const N = reduceMotion ? 120 : 260;
  for (let i = 0; i < N; i++) warp.stars.push({ x: (Math.random() - 0.5) * 2, y: (Math.random() - 0.5) * 2, z: Math.random() });
  const frame = () => {
    requestAnimationFrame(frame);
    if (!warp.active) return;
    warp.speed += (warp.target - warp.speed) * 0.05;
    g.fillStyle = warp.speed > 3 ? "rgba(4,15,38,.35)" : "#040f26";
    g.fillRect(0, 0, w, h);
    const cx = w / 2, cy = h / 2, f = Math.max(w, h) * 0.5;
    for (const s of warp.stars) {
      const pz = s.z;
      s.z -= 0.004 * warp.speed * (reduceMotion ? 0.3 : 1);
      if (s.z <= 0.02) { s.x = (Math.random() - 0.5) * 2; s.y = (Math.random() - 0.5) * 2; s.z = 1; continue; }
      const x = cx + (s.x / s.z) * f, y = cy + (s.y / s.z) * f;
      const px = cx + (s.x / pz) * f, py = cy + (s.y / pz) * f;
      const b = 1 - s.z;
      g.strokeStyle = b > 0.7 ? "#ffffff" : b > 0.4 ? "#bfe9ff" : "#4fc3f7";
      g.globalAlpha = Math.min(1, b * 1.4);
      g.lineWidth = Math.max(1, b * 3);
      g.beginPath();
      g.moveTo(px, py);
      g.lineTo(x, y);
      g.stroke();
    }
    g.globalAlpha = 1;
  };
  frame();
}

// ---------------------------------------------------------------- loader
const STATUS = ["Fuelling the tug…", "Polishing the portal…", "Scattering the junk…", "Checking the thrusters…", "Ready for lift-off…"];
async function runLoader() {
  const fill = document.querySelector(".loader-fill"), bar = document.querySelector(".loader-bar");
  const start = performance.now();
  let real = 0;
  const fonts = ["20px Bungee", "800 20px 'Baloo 2'", "700 20px 'Baloo 2'", "700 20px Nunito", "800 20px Nunito", "400 20px Nunito"];
  const tasks = [Promise.all(fonts.map((f) => document.fonts.load(f).catch(() => {}))), new Promise((r) => setTimeout(r, 300))];
  tasks.forEach((p) => p.then(() => { real += 1 / tasks.length; }));
  await new Promise((resolve) => {
    let shown = 0;
    const step = () => {
      const tf = Math.min(1, (performance.now() - start) / CFG.LOADER_MIN_MS);
      const target = Math.min(real, tf);
      shown = Math.min(target, shown + (target - shown) * 0.12 + 0.002);
      const pct = Math.round(shown * 100);
      fill.style.width = pct + "%";
      bar.setAttribute("aria-valuenow", pct);
      $("loaderPct").textContent = pct + "%";
      $("loaderText").textContent = STATUS[Math.min(STATUS.length - 1, Math.floor(shown * STATUS.length))];
      if (shown >= 0.999 && real >= 1 && tf >= 1) return resolve();
      requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  });
  await gsap.to(".loader-card", { scale: 1.08, opacity: 0, duration: 0.45, ease: "power2.in" });
}

// ---------------------------------------------------------------- launch + intro
function showIntro() {
  const name = CFG.TRACK_NAMES[FROM];
  if (name) $("trackTag").textContent = `Quizmas Fun Zone · from ${name}`;
  $("howMove").innerHTML = TOUCH
    ? `<div class="move-demo"><span class="thumb"></span></div>`
    : `<div class="move-demo"><div class="keys"><span class="key">↑</span><span class="key">←</span><span class="key">↓</span><span class="key">→</span></div></div>`;
  show("intro");
  gsap.from("#launchBtn", { y: 30, opacity: 0, duration: 0.5, delay: 0.3 });
  let launched = false;
  const launch = () => {
    if (launched) return;
    launched = true;
    audio.unlock();
    sfx.launch();
    $("launchBtn").hidden = true;
    warp.target = reduceMotion ? 1.5 : 14;
    setTimeout(() => {
      warp.target = 1.2;
      const inner = $("introInner");
      inner.hidden = false;
      gsap.from(".jo-title span", { scale: 0.2, opacity: 0, duration: 0.7, stagger: 0.15, ease: "back.out(2)" });
      gsap.from(".objective", { y: 16, opacity: 0, duration: 0.4, delay: 0.4 });
      gsap.from(".how-card", { y: 30, opacity: 0, duration: 0.4, stagger: 0.1, delay: 0.5, ease: "back.out(2)" });
      gsap.from("#startBtn", { scale: 0, duration: 0.5, delay: 0.9, ease: "back.out(2.2)" });
      sfx.fanfare();
      audio.startMusic();
    }, reduceMotion ? 200 : 1200);
  };
  $("intro").addEventListener("pointerdown", launch, { once: true });
  $("launchBtn").addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") launch(); });
}

// ---------------------------------------------------------------- entry
function setupEntry() {
  const form = $("entryForm"), err = $("entryError");
  renderGradePicker($("gradePicker"), null, (gr) => { A.grade = gr; err.textContent = ""; sfx.pop(); });
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = $("playerName").value.trim().replace(/\s+/g, " ");
    if (name.length < 2) { err.textContent = "Please enter your name."; $("playerName").focus(); sfx.wrong(); return; }
    if (!A.grade) { err.textContent = "Please choose your class."; sfx.wrong(); return; }
    err.textContent = "";
    A.player = { name, id: normaliseId(`${name}|${A.grade.id}`) };
    sfx.pop();
    document.activeElement?.blur?.();
    startGame(true);
  });
}

// ---------------------------------------------------------------- game
function startGame(withPractice) {
  A.play = registerAttempt(A.player.id);
  A.ended = false;
  A.paused = false;
  $("pauseBox").hidden = true;
  show("game");
  setTimeout(() => {
    world.resize();
    if (withPractice) startPractice();
    else countdown();
  }, 60);
}

function startPractice() {
  A.phase = "practice";
  world.reset("practice");
  $("practiceBar").hidden = false;
  $("practiceText").textContent = TOUCH ? "Practice: drag your thumb on the left to fly into the bauble" : "Practice: use the arrow keys (or W A S D) to fly into the bauble";
  gsap.from("#practiceBar", { y: 40, opacity: 0, duration: 0.4 });
  updateHud(true);
}
function endPractice() {
  $("practiceBar").hidden = true;
  countdown();
}

async function countdown() {
  A.phase = "countdown";
  world.reset("play");
  world.S.mode = "frozen";
  updateHud(true);
  for (const n of ["3", "2", "1"]) { sfx.tick(); await banner(n, n === "3" ? "Collect junk · deliver it to the portal" : "", 700); }
  sfx.bells();
  banner("GO!", "", 700);
  world.S.mode = "play";
  A.phase = "play";
  A.startedAt = performance.now();
  updateHud(true);
}

let lastHud = "";
function updateHud(force = false) {
  const S = world.S;
  const left = A.phase === "play" ? Math.max(0, CFG.PLAY_TIME - S.t) : CFG.PLAY_TIME;
  const sec = Math.ceil(left);
  const key = [S.score, S.delivered, sec, S.combo, S.towed.length, S.towed.map((j) => j.type).join()].join("|");
  if (!force && key === lastHud) return;
  lastHud = key;
  $("hudScore").textContent = S.score;
  $("hudDelivered").textContent = S.delivered;
  $("hudTime").textContent = `${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, "0")}`;
  $("hudTimeBox").classList.toggle("low", A.phase === "play" && sec <= 10);
  const into = S.delivered % CFG.MILESTONE_EVERY;
  $("mileFill").style.width = `${(into / CFG.MILESTONE_EVERY) * 100}%`;
  $("mileText").textContent = `Next +${CFG.MILESTONE_BONUS} bonus: ${into} / ${CFG.MILESTONE_EVERY}`;
  $("combo").hidden = S.combo < 2;
  $("comboNum").textContent = `×${S.combo}`;
  // towing slots
  const tow = $("tow");
  tow.innerHTML = "";
  for (let i = 0; i < CFG.TOW_LIMIT; i++) {
    const j = S.towed[i];
    if (j) {
      const c = document.createElement("canvas");
      c.width = c.height = 60;
      drawJunkIcon(c, j.type);
      tow.appendChild(c);
    } else {
      const e = document.createElement("i");
      e.className = "empty-slot";
      tow.appendChild(e);
    }
  }
  const fb = $("flingBtn");
  fb.classList.toggle("ready", S.towed.length > 0);
  fb.classList.toggle("dim", S.towed.length === 0);
}

function onWorldEvent(type, data = {}) {
  const S = world.S;
  if (type === "grab") sfx.grab();
  else if (type === "fling") sfx.zap();
  else if (type === "nofling") toast("Grab some junk first, then FLING it!", 1600);
  else if (type === "miss") {
    sfx.miss();
    if (A.phase === "practice" && S.practiceStep === 0) $("practiceText").textContent = "Missed! Grab the bauble again and fly it into the portal";
  }
  else if (type === "comboEnd" && data.reason === "time") toast("Combo ended. Keep delivering to start a new one!", 2000);
  else if (type === "warp") sfx.whoosh();
  else if (type === "deliver") {
    sfx.deliver(data.combo - 1);
    if (data.milestone) {
      setTimeout(() => sfx.fanfare(), 150);
      banner(`+${CFG.MILESTONE_BONUS}`, `Milestone! ${S.delivered} delivered`, 1100);
    }
  } else if (type === "beat") {
    sfx.bells();
    banner("BEAT THE CLOCK!", "The portal is speeding up and warping around!", 1600);
  } else if (type === "practiceGrab") {
    sfx.chime();
    $("practiceText").textContent = TOUCH ? "Great! Now fly into the portal, or tap FLING to throw it in" : "Great! Now fly into the portal, or press Space to fling it in";
  } else if (type === "practiceDone") {
    sfx.fanfare();
    $("practiceText").textContent = "Brilliant! That's how it works. Get ready…";
    setTimeout(endPractice, 1300);
  }
  updateHud();
}

async function finishGame() {
  if (A.ended) return;
  A.ended = true;
  A.phase = "over";
  world.S.mode = "over";
  sfx.fanfare();
  await banner("TIME!", "Great flying, pilot!", 1400);
  const S = world.S;
  const seconds = Math.round((performance.now() - A.startedAt) / 1000);
  const title = achievement(S.delivered);
  const base = S.delivered * CFG.POINTS_PER_DELIVERY;
  A.result = {
    timestamp: new Date().toISOString(),
    name: A.player.name,
    grade: A.grade.label,
    gradeNumber: A.grade.n,
    band: bandOf(A.grade).name,
    game: CFG.GAME_ID,
    gameName: CFG.GAME_NAME,
    category: CFG.CATEGORY,
    official: false,
    attempt: A.play,
    score: S.score,
    maxScore: "",
    level: title,
    breakdown: `Deliveries ${S.delivered} × ${CFG.POINTS_PER_DELIVERY} = ${base} · Combo bonus ${S.comboBonus} · Milestones ${S.milestoneBonus}`,
    progress: `${S.delivered} delivered · best combo ${S.bestCombo}`,
    delivered: S.delivered, bestCombo: S.bestCombo, comboBonus: S.comboBonus, milestoneBonus: S.milestoneBonus, flings: S.flings, misses: S.misses,
    totalSeconds: seconds,
    device: TOUCH ? (Math.min(screen.width, screen.height) < 700 ? "phone" : "tablet") : "computer",
    track: FROM || "",
  };
  showResults(A.result, base);
}

function achievement(n) {
  if (n >= 30) return "Galactic Junk Legend!";
  if (n >= 20) return "Orbit Recycler!";
  if (n >= 12) return "Star Sweeper!";
  if (n >= 5) return "Junk Hunter!";
  return "Space Cadet!";
}

async function showResults(r, base) {
  show("results");
  const S = world.S;
  $("achievement").textContent = r.level;
  $("resultsName").textContent = `${r.name} · Flight #${r.attempt}`;
  $("statDelivered").textContent = S.delivered;
  $("statCombo").textContent = S.bestCombo > 1 ? `×${S.bestCombo}` : "–";
  $("statMiles").textContent = S.milestones;
  $("sumList").innerHTML = [
    `<li><span>Deliveries (${S.delivered} × ${CFG.POINTS_PER_DELIVERY})</span><b>${base}</b></li>`,
    `<li><span>Combo bonus</span><b>+${S.comboBonus}</b></li>`,
    `<li><span>Milestone bonus (${S.milestones} × ${CFG.MILESTONE_BONUS})</span><b>+${S.milestoneBonus}</b></li>`,
    `<li class="total"><span>Total</span><b>${r.score}</b></li>`,
  ].join("");
  const counter = { v: 0 };
  $("scoreNum").textContent = "0";
  gsap.to(counter, { v: r.score, duration: 1.4, delay: 0.5, ease: "power2.out", onUpdate: () => { $("scoreNum").textContent = Math.round(counter.v); sfx.count(); } });
  gsap.from(".trophy", { scale: 0, rotation: -30, duration: 0.7, delay: 0.3, ease: "back.out(2.5)" });
  gsap.from("#achievement", { y: 20, opacity: 0, duration: 0.5, delay: 0.5 });
  setTimeout(() => confetti($("confetti"), 3.5), 600);
  const back = backLink();
  $("backBtn").hidden = !back;
  if (back) $("backBtn").textContent = `Back to ${back.name}`;
  $("saveStatus").className = "save-status";
  $("saveStatus").textContent = "Saving your score…";
  const status = await saveResult(r);
  $("saveStatus").classList.toggle("ok", status === "sent");
  $("saveStatus").textContent = status === "sent" ? "✓ Score saved! Tap 🏆 Scoreboard to see your position." : status === "queued" ? "✓ Score saved on this device. It will be sent to Quizmas automatically." : "✓ Saved on this device. It will upload when you're back online.";
}

function backLink() {
  const url = CFG.TRACK_LINKS[FROM];
  if (url) return { url, name: CFG.TRACK_NAMES[FROM] || "my track" };
  if (document.referrer && history.length > 1) return { url: null, name: "my track" };
  return null;
}

// ---------------------------------------------------------------- controls
function setupControls() {
  const space = $("space"), stickEl = $("stick"), knob = $("knob");
  let pid = null, ox = 0, oy = 0;
  const R = () => stickEl.offsetWidth * 0.36 || 40;
  space.addEventListener("pointerdown", (e) => {
    if (A.paused || pid !== null) return;
    e.preventDefault();
    audio.unlock();
    pid = e.pointerId;
    ox = e.clientX; oy = e.clientY;
    stickEl.hidden = false;
    stickEl.style.left = ox + "px";
    stickEl.style.top = oy + "px";
    knob.style.transform = "translate(0,0)";
    space.setPointerCapture?.(pid);
  });
  const move = (e) => {
    if (e.pointerId !== pid) return;
    let dx = e.clientX - ox, dy = e.clientY - oy;
    const r = R(), m = Math.hypot(dx, dy);
    if (m > r) { dx = (dx / m) * r; dy = (dy / m) * r; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    const k = Math.min(1, m / r);
    world.stick.x = m > 4 ? (dx / (Math.hypot(dx, dy) || 1)) * k : 0;
    world.stick.y = m > 4 ? (dy / (Math.hypot(dx, dy) || 1)) * k : 0;
  };
  const up = (e) => {
    if (e.pointerId !== pid) return;
    pid = null;
    stickEl.hidden = true;
    world.stick.x = world.stick.y = 0;
  };
  space.addEventListener("pointermove", move);
  space.addEventListener("pointerup", up);
  space.addEventListener("pointercancel", up);
  $("flingBtn").addEventListener("pointerdown", (e) => { e.preventDefault(); e.stopPropagation(); audio.unlock(); if (!A.paused) world.fling(); });
  window.addEventListener("keydown", (e) => {
    if (current !== "game") return;
    if (e.key === "Escape" || e.key.toLowerCase() === "p") { togglePause(); return; }
    if (!A.paused) world.onKey(e, true);
  });
  window.addEventListener("keyup", (e) => { if (current === "game") world.onKey(e, false); });
  window.addEventListener("blur", () => { if (current === "game" && (A.phase === "play" || A.phase === "practice") && !A.paused) togglePause(); });
  document.addEventListener("visibilitychange", () => { if (document.hidden && current === "game" && (A.phase === "play" || A.phase === "practice") && !A.paused) togglePause(); });
}
function togglePause() {
  if (A.phase !== "play" && A.phase !== "practice" && !A.paused) return;
  A.paused = !A.paused;
  $("pauseBox").hidden = !A.paused;
  world.stick.x = world.stick.y = 0;
  $("pauseBtn").textContent = A.paused ? "▶" : "❚❚";
  if (A.paused) setTimeout(() => $("resumeBtn").focus(), 50);
}

// ---------------------------------------------------------------- loop
let acc = 0, last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  if (current !== "game") return;
  if (!A.paused) {
    acc += dt;
    let n = 0;
    while (acc >= 1 / 60 && n < 5) {
      world.step(1 / 60);
      acc -= 1 / 60;
      n++;
    }
    if (n >= 5) acc = 0;
    if (A.phase === "play" && world.S.t >= CFG.PLAY_TIME) finishGame();
  }
  world.draw(now);
  updateHud();
}

// ---------------------------------------------------------------- boot
function boot() {
  startWarp();
  world = createWorld($("space"), { config: CFG, events: onWorldEvent });
  A.world = world;
  setupEntry();
  setupControls();
  $("startBtn").addEventListener("click", (e) => {
    e.stopPropagation();
    audio.unlock();
    sfx.pop();
    show("entry");
    setTimeout(() => $("playerName").focus(), 450);
  });
  $("skipPractice").addEventListener("click", () => { sfx.pop(); endPractice(); });
  $("pauseBtn").addEventListener("click", togglePause);
  $("resumeBtn").addEventListener("click", togglePause);
  $("restartBtn").addEventListener("click", () => { togglePause(); sfx.pop(); A.ended = false; countdown(); });
  $("againBtn").addEventListener("click", () => { sfx.pop(); startGame(false); });
  $("boardBtn").addEventListener("click", () => { sfx.pop(); openScoreboard({ name: A.player && A.player.name, grade: A.grade, game: CFG.GAME_ID }); });
  $("backBtn").addEventListener("click", () => {
    const b = backLink();
    if (b?.url) location.href = b.url + (b.url.includes("?") ? "&" : "?") + "from=fun";
    else history.back();
  });
  $("muteBtn").addEventListener("click", () => {
    const m = !audio.isMuted();
    audio.setMuted(m);
    $("muteBtn").firstChild.textContent = m ? "🔇" : "🔊";
    $("muteBtn").setAttribute("aria-label", m ? "Sound off" : "Sound on");
  });
  window.addEventListener("resize", () => { if (current === "game") world.resize(); });
  requestAnimationFrame(frame);
  flush();
  // Staff testing shortcut: ?skip=1 jumps straight into the game.
  if (PARAMS.get("skip") === "1") {
    $("loader").classList.remove("active");
    current = "entry";
    A.grade = gradeById(PARAMS.get("class") || "J1");
    A.player = { name: "Test Player", id: "TEST-1" };
    startGame(PARAMS.get("practice") === "1");
    return;
  }
  runLoader().then(showIntro);
}
boot();
