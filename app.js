"use strict";

/* ============================================================================
   Live Likes Trainer — a social media live "likes" trainer.
   Like a TikTok viewer contest: most likes wins.

   How it plays:
   - Bouncing hearts are the likes (TikTok-style red/pink gradient hearts).
     Tap a heart to catch it (+1 like). A tap also busts any other
     hearts clustered near the tap point, so a lined-up or stacked
     bunch pops in one tap — no waiting for overlapping hearts to
     separate. TikTok likes are taps, not swipes, so there's no swipe.
   - A "set" is one continuous burst of liking. Keep tapping without
     stopping. If you stop tapping likes, the set ends, your count banks,
     and the next set starts from zero.
   - A heart that sits untapped too long pops and breaks the set.
   - Clear a level by hitting the like target AND sending the comment
     target in ONE set. Clearing unlocks the next level.
   - High score = most likes in a single set, tracked per level.

   Everything runs in the browser. No sign-in, no server.
   Scores save in localStorage on this device.
   ========================================================================== */

/* ---------------- Level tuning ----------------
   fingers: how many fingers the level is designed for.
   balls:    how many hearts bounce at once.
   speed:    ball speed in px per second.
   expireMs: how long a ball lives before it pops and breaks the set.
   targetLikes / targetComments: what one set must hit to clear the level.
   baseViewers: fake viewers when a set starts.
   feedMs:   base gap between fake comments (shrinks as you do well). */
const LEVELS = {
  1: { fingers: 1, balls: 3, speed: 130, expireMs: 5000, targetLikes: 25, targetComments: 1, baseViewers: 12,  feedMs: 2600 },
  2: { fingers: 2, balls: 4, speed: 180, expireMs: 4000, targetLikes: 50, targetComments: 1, baseViewers: 25,  feedMs: 2200 },
  3: { fingers: 3, balls: 5, speed: 230, expireMs: 3000, targetLikes: 75, targetComments: 2, baseViewers: 50,  feedMs: 1800 },
  4: { fingers: 4, balls: 6, speed: 280, expireMs: 2000, targetLikes: 100, targetComments: 2, baseViewers: 100, feedMs: 1400 },
};

/* Stop tapping likes for this long and the set ends. */
const IDLE_LIMIT_MS = 2500;

const BALL_SIZE = 64;
const RING_R = 32;                       // expiry ring radius (SVG units)
const RING_C = 2 * Math.PI * RING_R;     // ring circumference

/* TikTok-style heart (inline SVG, red/pink gradient from #ttHeartGrad in
   index.html). One shared shape used for the bouncing hearts, the
   floating "+1" hearts, and the HUD heart. No external image files. */
const HEART_PATH =
  "M36 58S16 46 16 30c0-7 5-12 11-12 4 0 7 2 9 5 2-3 5-5 9-5 6 0 11 5 11 12 0 16-20 28-20 28z";
const heartSVG = (cls) =>
  `<svg class="${cls}" viewBox="0 0 72 72" aria-hidden="true">` +
  `<g transform="translate(36 36) scale(1.4) translate(-36 -36)">` +
  `<path d="${HEART_PATH}" fill="url(#ttHeartGrad)"/>` +
  `<ellipse cx="27" cy="24" rx="6" ry="3.5" fill="#fff" opacity="0.45" transform="rotate(-25 27 24)"/>` +
  `</g></svg>`;

/* Fake viewers for the comment feed. */
const FAKE_NAMES = [
  "lil_mama", "dj_kev", "roofking88", "texas_t", "nana_v", "bigdre",
  "shawtyyy", "mike_b", "gloria_g", "freddy_f", "queen_bea", "jmoney",
  "slick_rick", "tanya_t", "og_carl", "peaches", "lil_rob", "ms_jackson",
];
const FAKE_MSGS = [
  "LETS GOOO", "that was clean 🔥", "W in the chat", "how u do that so fast",
  "first!!", "🔥🔥🔥", "u fr be going crazy", "i cant keep up lol",
  "tap tap tap", "this live is lit", "do it again!!", "u aint human bro",
  "😂😂😂", "lets run it back", "teach me", "no wayyy", "sheeeesh",
  "that hand speed tho", "im dizzy watching this", "more more more",
  "LETS RUN IT UP", "ur fingers are on fire", "clip it!!",
];

/* ---------------- Saved state (localStorage) ---------------- */
let highScores = { 1: 0, 2: 0, 3: 0, 4: 0 };   // best single set, per level
let unlocked = 1;                                // highest level available
let cleared = {};                                // { level: true }

function loadState() {
  try {
    const hs = JSON.parse(localStorage.getItem("llt.highScores") || "{}");
    highScores = { 1: 0, 2: 0, 3: 0, 4: 0, ...hs };
    unlocked = parseInt(localStorage.getItem("llt.unlocked") || "1", 10) || 1;
    cleared = JSON.parse(localStorage.getItem("llt.cleared") || "{}");
  } catch (e) {
    highScores = { 1: 0, 2: 0, 3: 0, 4: 0 };
    unlocked = 1;
    cleared = {};
  }
}

function saveState() {
  try {
    localStorage.setItem("llt.highScores", JSON.stringify(highScores));
    localStorage.setItem("llt.unlocked", String(unlocked));
    localStorage.setItem("llt.cleared", JSON.stringify(cleared));
  } catch (e) { /* storage unavailable (private mode) — game still plays */ }
}

/* ---------------- DOM ---------------- */
const $ = (id) => document.getElementById(id);
const playArea = $("playArea");
const ballsEl = $("balls");
const floatLayer = $("floatLayer");
const feedEl = $("feed");
const setToast = $("setToast");
const tapHint = $("tapHint");
const setLikesEl = $("setLikes");
const targetEl = $("targetText");
const highScoreEl = $("highScore");
const setMeter = $("setMeter");
const setMeterLabel = $("setMeterLabel");
const viewerCountEl = $("viewerCount");
const levelNumEl = $("levelNum");
const commentInput = $("commentInput");
const menuOverlay = $("menuOverlay");
const clearOverlay = $("clearOverlay");

/* ---------------- Game state ---------------- */
let gameState = "menu";      // "menu" | "playing" | "clear"
let level = 1;
let balls = [];              // live ball objects
let ballSeq = 0;
let setActive = false;       // is a set currently running?
let setLikes = 0;            // likes in the current set
let setComments = 0;         // comments sent in the current set
let lastTapAt = 0;           // timestamp of the last ball tap
let inputFocused = false;    // is the comment box focused?
let viewers = 0;
let viewerJitter = 0;
let rafId = null;
let lastFrame = 0;
let feedTimer = null;
let toastTimer = null;

const rand = (min, max) => min + Math.random() * (max - min);
const pick = (arr) => arr[Math.floor(Math.random() * arr.length)];

function escapeHtml(s) {
  return s.replace(/[&<>"']/g, (c) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  }[c]));
}

/* ---------------- Level select ---------------- */
function renderLevels() {
  const grid = $("levelGrid");
  grid.innerHTML = "";
  for (let l = 1; l <= 4; l++) {
    const cfg = LEVELS[l];
    const locked = l > unlocked;
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "level-btn" + (locked ? " locked" : "");
    btn.innerHTML =
      `<span class="lv">Level ${l}${cleared[l] ? " ✓" : ""}</span>` +
      `<span class="lv-sub">${cfg.fingers} finger${cfg.fingers > 1 ? "s" : ""} · ` +
      `${cfg.targetLikes} likes + ${cfg.targetComments} comment${cfg.targetComments > 1 ? "s" : ""} to clear</span>` +
      `<span class="lv-hs">Best set: ${highScores[l] || 0} likes</span>` +
      (cleared[l] ? `<span class="lv-clear">Cleared</span>` : "") +
      (locked ? `<span class="lv-lock">🔒 locked — clear Level ${l - 1} first</span>` : "");
    if (!locked) btn.addEventListener("click", () => startLevel(l));
    grid.appendChild(btn);
  }
}

function showMenu() {
  gameState = "menu";
  cancelAnimationFrame(rafId);
  clearTimeout(feedTimer);
  clearBalls();
  tapHint.style.display = "none";
  setActive = false;
  renderLevels();
  clearOverlay.classList.add("hidden");
  menuOverlay.classList.remove("hidden");
}

/* ---------------- Starting a level ---------------- */
function startLevel(l) {
  level = l;
  clearBalls();
  setActive = false;
  setLikes = 0;
  setComments = 0;
  viewers = LEVELS[l].baseViewers;
  viewerJitter = 0;
  gameState = "playing";
  menuOverlay.classList.add("hidden");
  clearOverlay.classList.add("hidden");
  levelNumEl.textContent = l;
  updateHUD();
  updateViewers();

  // Fill the field with hearts.
  for (let i = 0; i < LEVELS[l].balls; i++) spawnBall();
  tapHint.style.display = "flex";

  // (Re)start the animation loop and the fake comment feed.
  cancelAnimationFrame(rafId);
  lastFrame = performance.now();
  rafId = requestAnimationFrame(loop);
  scheduleFeed();
  addFeedItem("live", `You are LIVE — Level ${l}. Tap a heart to start your set!`, false);
}

function clearBalls() {
  for (const b of balls) b.el.remove();
  balls = [];
}

/* ---------------- Balls ---------------- */
function spawnBall() {
  const area = playArea.getBoundingClientRect();
  if (area.width < BALL_SIZE + 10 || area.height < BALL_SIZE + 10) return;
  const cfg = LEVELS[level];
  const angle = Math.random() * Math.PI * 2;
  const speed = cfg.speed * (0.8 + Math.random() * 0.4);
  const ball = {
    id: ++ballSeq,
    x: rand(0, area.width - BALL_SIZE),
    y: rand(0, area.height - BALL_SIZE),
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    bornAt: performance.now(),
    lifetime: cfg.expireMs,
    popped: false,
  };

  const el = document.createElement("div");
  el.className = "ball";
  el.innerHTML =
    `<div class="ball-inner">` +
    `<svg class="ring" viewBox="0 0 72 72">` +
    `<circle class="ring-bg" cx="36" cy="36" r="${RING_R}"></circle>` +
    `<circle class="ring-fg" cx="36" cy="36" r="${RING_R}"></circle>` +
    `</svg>` + heartSVG("heart-svg") + `</div>`;
  // pointerdown (not click) so multi-touch registers each finger separately.
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    popBall(ball, e.clientX, e.clientY);
  });
  el.addEventListener("contextmenu", (e) => e.preventDefault());
  ballsEl.appendChild(el);

  ball.el = el;
  ball.ringFg = el.querySelector(".ring-fg");
  ball.ringFg.style.strokeDasharray = RING_C;
  ball.ringFg.style.strokeDashoffset = 0;
  balls.push(ball);
}

function removeBall(ball) {
  balls = balls.filter((b) => b !== ball);
  // Keep the field full so the next set has hearts to tap.
  setTimeout(() => {
    if (gameState === "playing" && balls.length < LEVELS[level].balls) spawnBall();
  }, 250);
}

/* A tap busts a cluster: hearts whose center is within this many px
   of the tap point pop along with the heart you tapped. */
const CLUSTER_RADIUS = 50;

/* Tap a heart: +1 like per heart caught, pop animation, replacements
   spawn. The tap catches the heart you tapped PLUS any other hearts
   whose center is within CLUSTER_RADIUS of the tap point, so a
   lined-up or stacked bunch pops in one tap and a lone heart pops
   alone. No waiting for overlapping hearts to separate — and no
   swipe: TikTok likes are taps. */
function popBall(ball, clientX, clientY) {
  if (gameState !== "playing" || ball.popped) return;

  if (!setActive) startSet();

  // The tap point, in play-area coordinates.
  const area = playArea.getBoundingClientRect();
  const tx = clientX - area.left;
  const ty = clientY - area.top;

  // The tapped heart, plus every other live heart clustered near
  // the tap point.
  const cluster = [ball];
  for (const b of [...balls]) {
    if (b === ball || b.popped) continue;
    const cx = b.x + BALL_SIZE / 2;
    const cy = b.y + BALL_SIZE / 2;
    if (Math.hypot(cx - tx, cy - ty) <= CLUSTER_RADIUS) cluster.push(b);
  }

  for (const b of cluster) {
    if (b.popped) continue;
    b.popped = true;
    setLikes++;
    lastTapAt = performance.now();
    // Float +1 and finger at each heart's own center.
    const cx = area.left + b.x + BALL_SIZE / 2;
    const cy = area.top + b.y + BALL_SIZE / 2;
    floatPlusOne(cx, cy);
    spawnTapFinger(cx, cy);
    b.el.classList.add("popping");
    setTimeout(() => b.el.remove(), 220);
    removeBall(b);
  }

  updateHUD();
  updateViewers();
  checkClear();
}

/* A heart sat untapped past its lifetime. It pops and breaks the set. */
function expireBall(ball) {
  if (ball.popped) return;
  ball.popped = true;
  ball.el.classList.add("expiring");
  setTimeout(() => ball.el.remove(), 220);
  removeBall(ball);
  if (setActive) endSet("expired");
}

/* ---------------- Sets ---------------- */
function startSet() {
  setActive = true;
  setLikes = 0;
  setComments = 0;
  tapHint.style.display = "none";
  lastTapAt = performance.now();
  // Fresh expiry clock for every ball, so the set starts fair.
  const now = performance.now();
  for (const b of balls) b.bornAt = now;
  updateHUD();
}

function endSet(reason) {
  if (!setActive) return;
  setActive = false;
  tapHint.style.display = "flex";

  // Bank the score: high score is the most likes in a single set.
  const likes = setLikes;
  if (likes > (highScores[level] || 0)) {
    highScores[level] = likes;
    saveState();
  }

  showToast(
    reason === "expired"
      ? `A heart expired — set over. Banked ${likes} likes.`
      : `Set over — banked ${likes} likes.`
  );

  setLikes = 0;
  setComments = 0;
  updateHUD();
  updateViewers();
}

/* Called after every like and every comment: if the set just hit the
   level target, clear the level right away. */
function checkClear() {
  if (!setActive || gameState !== "playing") return;
  const cfg = LEVELS[level];
  if (setLikes >= cfg.targetLikes && setComments >= cfg.targetComments) {
    clearLevel();
  }
}

function clearLevel() {
  const likes = setLikes;
  if (likes > (highScores[level] || 0)) highScores[level] = likes;
  cleared[level] = true;
  if (level < 4 && unlocked < level + 1) unlocked = level + 1;
  saveState();

  setActive = false;
  tapHint.style.display = "none";
  gameState = "clear";
  cancelAnimationFrame(rafId);
  clearTimeout(feedTimer);

  const nextBtn = $("nextLevelBtn");
  if (level < 4) {
    nextBtn.textContent = `Next level — Level ${level + 1}`;
    nextBtn.onclick = () => startLevel(level + 1);
  } else {
    nextBtn.textContent = "You beat all 4 levels!";
    nextBtn.onclick = () => showMenu();
  }
  $("clearStats").textContent =
    `You banked ${likes} likes in one set on Level ${level}. ` +
    (level < 4 ? `Level ${level + 1} is unlocked.` : "That's the whole game — nice work.");
  clearOverlay.classList.remove("hidden");
  renderLevels();
}

/* ---------------- Game loop ---------------- */
function loop(ts) {
  if (gameState !== "playing") return;
  const dt = Math.min((ts - lastFrame) / 1000, 0.05);
  lastFrame = ts;
  const now = performance.now();
  const area = playArea.getBoundingClientRect();

  for (const b of [...balls]) {
    if (b.popped) continue;

    // Move and bounce off the walls.
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx); }
    if (b.x > area.width - BALL_SIZE) { b.x = area.width - BALL_SIZE; b.vx = -Math.abs(b.vx); }
    if (b.y < 0) { b.y = 0; b.vy = Math.abs(b.vy); }
    if (b.y > area.height - BALL_SIZE) { b.y = area.height - BALL_SIZE; b.vy = -Math.abs(b.vy); }
    b.el.style.transform = `translate3d(${b.x}px, ${b.y}px, 0)`;

    if (!setActive) {
      // No set running yet: balls bounce in attract mode, clock paused.
      b.bornAt = now;
      b.ringFg.style.strokeDashoffset = 0;
      b.el.classList.remove("danger");
      continue;
    }

    // Expiry ring + danger state.
    const remaining = 1 - (now - b.bornAt) / b.lifetime;
    if (remaining <= 0) { expireBall(b); continue; }
    b.ringFg.style.strokeDashoffset = RING_C * (1 - remaining);
    b.el.classList.toggle("danger", remaining < 0.3);
  }

  // Stop tapping likes this long and the set ends — unless you're
  // mid-comment (input focused). Balls still expire while you type,
  // so you can't park on the keyboard forever.
  if (setActive && !inputFocused && now - lastTapAt > IDLE_LIMIT_MS) {
    endSet("idle");
  }

  updateMeter(now);
  rafId = requestAnimationFrame(loop);
}

/* The thin bar that shows how much "keep tapping" time is left in a set. */
function updateMeter(now) {
  if (!setActive) {
    setMeter.style.width = "0%";
    setMeter.style.background = "#4ade80";
    setMeterLabel.textContent = "tap a heart to start a set";
    return;
  }
  if (inputFocused) {
    setMeter.style.width = "100%";
    setMeter.style.background = "#7dd3fc";
    setMeterLabel.textContent = "typing… balls still expire!";
    return;
  }
  const remaining = Math.max(0, 1 - (now - lastTapAt) / IDLE_LIMIT_MS);
  setMeter.style.width = `${remaining * 100}%`;
  setMeter.style.background = remaining < 0.35 ? "#f87171" : "#4ade80";
  setMeterLabel.textContent = remaining < 0.35 ? "tap now or the set ends!" : "keep tapping!";
}

/* ---------------- HUD / viewers ---------------- */
function updateHUD() {
  const cfg = LEVELS[level];
  setLikesEl.textContent = setLikes;
  highScoreEl.textContent = highScores[level] || 0;
  const likesDone = setLikes >= cfg.targetLikes;
  const commentsDone = setComments >= cfg.targetComments;
  targetEl.textContent =
    `Goal: ${Math.min(setLikes, cfg.targetLikes)}/${cfg.targetLikes} likes · ` +
    `${Math.min(setComments, cfg.targetComments)}/${cfg.targetComments} comment${cfg.targetComments > 1 ? "s" : ""}`;
  targetEl.classList.toggle("done", likesDone && commentsDone);
}

function updateViewers() {
  const cfg = LEVELS[level];
  const total = Math.max(0, cfg.baseViewers + setLikes * 2 + viewerJitter);
  viewerCountEl.textContent = total;
}

/* Little random walk so the viewer count feels alive. */
setInterval(() => {
  if (gameState !== "playing") return;
  viewerJitter = Math.floor(rand(-2, 3));
  updateViewers();
}, 1000);

/* ---------------- Comments ---------------- */
function addFeedItem(name, msg, isYou) {
  const item = document.createElement("div");
  item.className = "feed-item" + (isYou ? " you" : "");
  item.innerHTML =
    `<span class="feed-name">${escapeHtml(name)}</span> ` +
    `<span class="feed-msg">${escapeHtml(msg)}</span>`;
  feedEl.appendChild(item);
  while (feedEl.children.length > 8) feedEl.removeChild(feedEl.firstChild);
  feedEl.scrollTop = feedEl.scrollHeight;
}

/* Fake viewers chime in. The feed gets faster as your set heats up,
   so doing well makes it harder — like a live going viral. */
function scheduleFeed() {
  clearTimeout(feedTimer);
  const cfg = LEVELS[level];
  const hype = Math.min(setLikes, 60) / 60; // 0..1 as the set grows
  const ms = Math.max(500, cfg.feedMs * (1 - hype * 0.45));
  feedTimer = setTimeout(() => {
    if (gameState === "playing") addFeedItem(pick(FAKE_NAMES), pick(FAKE_MSGS), false);
    scheduleFeed();
  }, ms);
}

/* Send a comment (quick chip or typed). Counts toward the set's
   comment target when a set is running. */
function sendComment(text) {
  text = (text || "").trim();
  if (!text) return;
  addFeedItem("you", text, true);
  if (setActive) {
    setComments++;
    updateHUD();
    checkClear();
  }
  commentInput.value = "";
}

/* Quick-tap comment chips: fire a comment with one finger while
   another finger keeps tapping likes. */
document.querySelectorAll(".qc").forEach((btn) => {
  btn.addEventListener("click", () => sendComment(btn.dataset.msg));
});

$("sendBtn").addEventListener("click", () => sendComment(commentInput.value));

commentInput.addEventListener("keydown", (e) => {
  if (e.key !== "Enter") return;
  /* ---------------------------------------------------------------
     OPEN QUESTION — do not bake in an assumption:
     On TikTok, does pressing Enter to send a comment end the set the
     same way stopping likes does? For now, Enter just sends the
     comment and the set keeps running (commenting and liking run
     together). If the screen recording shows Enter ends the set,
     call endSet("enter") right here before/after sendComment().
     --------------------------------------------------------------- */
  sendComment(commentInput.value);
});

/* While the comment box is focused, the idle timer pauses (see loop)
   — but balls still expire, so you can't linger on the keyboard. */
commentInput.addEventListener("focus", () => { inputFocused = true; });
commentInput.addEventListener("blur", () => {
  inputFocused = false;
  lastTapAt = performance.now(); // fresh idle window when you come back
});

/* ---------------- Toasts / floats ---------------- */
function showToast(msg) {
  setToast.textContent = msg;
  setToast.style.opacity = "1";
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => { setToast.style.opacity = "0"; }, 2500);
}

/* TikTok-style floating like: a little gradient heart + "+1" that floats
   up and fades, like the hearts floating up a live. */
function floatPlusOne(clientX, clientY) {
  const area = playArea.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "float-one";
  el.innerHTML = heartSVG("float-heart") + `<span>+1</span>`;
  el.style.left = `${clientX - area.left}px`;
  el.style.top = `${clientY - area.top}px`;
  floatLayer.appendChild(el);
  setTimeout(() => el.remove(), 900);
}

/* Finger-tap indicator: a finger pressing the heart plus an expanding
   ripple, spawned at the tap point on every caught like. */
function spawnTapFinger(clientX, clientY) {
  const area = playArea.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "tap-fx";
  el.innerHTML = `<span class="tap-ripple"></span><span class="tap-finger">👇</span>`;
  el.style.left = `${clientX - area.left}px`;
  el.style.top = `${clientY - area.top}px`;
  floatLayer.appendChild(el);
  setTimeout(() => el.remove(), 450);
}

/* ---------------- Menu / clear buttons ---------------- */
$("menuBtnTop").addEventListener("click", showMenu);
$("menuBtnClear").addEventListener("click", showMenu);
$("replayBtn").addEventListener("click", () => startLevel(level));

/* Keep balls inside the play area if the screen rotates or resizes. */
window.addEventListener("resize", () => {
  const area = playArea.getBoundingClientRect();
  for (const b of balls) {
    b.x = Math.min(Math.max(b.x, 0), Math.max(0, area.width - BALL_SIZE));
    b.y = Math.min(Math.max(b.y, 0), Math.max(0, area.height - BALL_SIZE));
  }
});

/* ---------------- Boot ---------------- */
loadState();
renderLevels();
updateViewers();
