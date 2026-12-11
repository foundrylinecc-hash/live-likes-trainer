"use strict";

/* ============================================================================
   Live Likes Trainer — a social media live "likes" trainer.
   Like a TikTok viewer contest: most likes wins.

   Two modes:
   - Trainer (default): true to TikTok — likes are taps, not swipes.
     Tap a heart to catch it (+1 like). A tap also busts any other
     hearts clustered near the tap point, so a lined-up or stacked
     bunch pops in one tap. Two scores, like TikTok's official Live
     Month contests: TOTAL LIKES is the running total for the level
     attempt — it only ever goes up, and it is what clears the level.
     COMBO is the current unbroken run, shown as x1, x2, x3…; stop
     tapping for a few seconds and the combo fades, but your total
     likes are never lost. Best combo is the high score.
   - Slice Mode: a fun arcade extra. Swipe across the hearts to slice
     them — every heart your swipe touches pops (+1 each). No sets,
     no levels, no comments; just slice as many as you can and beat
     your best. (Deliberately not named after a certain fruit-slicing
     game — that name is trademarked.)

   A heart that sits untapped too long pops. In Trainer it breaks the
   combo — your total likes are safe; in Slice Mode it just pops.
   Best combo = most likes in one unbroken run, tracked per level
   (Trainer); Slice Mode keeps its own separate best run.

   Everything runs in the browser. No sign-in, no server.
   Scores save in localStorage on this device.

   Backdrops: the play area's picture is switchable from the menu.
   The live studio (streamer silhouette) is the default; there are
   two built-in extras (dark stage, starfield) and a My Photo option
   that stores the player's own downscaled picture on the device.
   The picture drifts on a slow Ken Burns pan/zoom with a little
   pointer parallax, under a soft dim so the hearts stay readable.

   Music is four real songs by Austin Barrett (Fed Sheeran), one per
   level, in music/ — each level plays its own song on loop, and the
   track switches when you change levels. A "Now Playing" strip above
   the play area shows the track title and artist while a song is
   playing. Music starts only from the ♫ toggle in the top bar
   (mobile browsers block autoplay), and the toggle works in both
   modes. Catching a heart also plays a short, quiet pop blip
   (generated with the Web Audio API — no file, just a blip).
   ========================================================================== */

/* ---------------- Level tuning ----------------
   fingers: how many fingers the level is designed for.
   balls:    how many hearts bounce at once.
   speed:    ball speed in px per second.
   expireMs: how long a ball lives before it pops and breaks the combo.
   targetLikes / targetComments: what the cumulative total must hit to clear the level.
   baseViewers: fake viewers when a combo starts.
   feedMs:   base gap between fake comments (shrinks as you do well). */
const LEVELS = {
  1: { fingers: 1, balls: 4, speed: 130, expireMs: 5000, targetLikes: 25, targetComments: 1, baseViewers: 12,  feedMs: 2600, idleMs: 3500 },
  2: { fingers: 2, balls: 5, speed: 180, expireMs: 4000, targetLikes: 50, targetComments: 1, baseViewers: 25,  feedMs: 2200, idleMs: 3000 },
  3: { fingers: 3, balls: 5, speed: 230, expireMs: 3000, targetLikes: 75, targetComments: 2, baseViewers: 50,  feedMs: 1800, idleMs: 2500 },
  4: { fingers: 4, balls: 6, speed: 280, expireMs: 2000, targetLikes: 100, targetComments: 2, baseViewers: 100, feedMs: 1400, idleMs: 2500 },
};

/* Stop tapping likes for this long and the combo fades (total kept).
   Early levels give a longer window: Level 1 is one finger on a tall
   screen, and the fade shouldn't punish you for the walk between
   hearts. Endless keeps the tight 2.5s. */
const IDLE_LIMIT_MS = 2500;
function idleLimitMs() {
  return mode === "trainer" ? LEVELS[level].idleMs : IDLE_LIMIT_MS;
}

/* ---------------- Slice Mode tuning ----------------
   A fun arcade extra: swipe to slice hearts. Generous 8-second
   expiry so it feels fun, not punishing. No levels, no sets,
   no comments — just a running slice count and a separate best. */
const SLICE_CFG = { balls: 5, speed: 210, expireMs: 8000 };
const SLICE_HIT = 40;    // px from a heart's center to the swipe path
const TRAIL_MS = 350;    // how long a slash trail segment stays visible

/* ---------------- Endless Mode tuning ----------------
   Survival: 3 lives — lose one when a good heart expires or you
   tap a trap. No target, no clear, just how long you last. The
   hearts get faster and shorter-lived as your total grows: every
   25 likes is a ramp step, every 50 likes one more heart joins
   the field (cap 8). The music cycles through all 4 tracks as
   you survive, one song per ramp stage. */
const ENDLESS_START = { speed: 280, expireMs: 2000, balls: 6 };
const ENDLESS_RAMP_LIKES = 25;    // ramp step: every N likes
const ENDLESS_SPEED_UP = 1.06;    // speed multiplier per step
const ENDLESS_EXPIRE_DOWN = 0.95; // expiry multiplier per step (floor below)
const ENDLESS_EXPIRE_FLOOR = 1200;
const ENDLESS_BALL_STEP = 50;     // +1 heart every N likes
const ENDLESS_BALL_MAX = 8;
const ENDLESS_LIVES = 3;

const BALL_SIZE = 64;
const RING_R = 32;                       // expiry ring radius (SVG units)
const RING_C = 2 * Math.PI * RING_R;     // ring circumference

/* TikTok-style heart (inline SVG, red/pink gradient from #ttHeartGrad in
   index.html). One shared shape used for the bouncing hearts, the
   floating "+1" hearts, and the HUD heart. No external image files. */
const HEART_PATH =
  "M36 58S16 46 16 30c0-7 5-12 11-12 4 0 7 2 9 5 2-3 5-5 9-5 6 0 11 5 11 12 0 16-20 28-20 28z";
const heartSVG = (cls, color) =>
  `<svg class="${cls}" viewBox="0 0 72 72" aria-hidden="true">` +
  `<g transform="translate(36 36) scale(1.4) translate(-36 -36)">` +
  `<path d="${HEART_PATH}" fill="${color ? color.fill : "url(#ttHeartGrad)"}"/>` +
  `<ellipse cx="27" cy="24" rx="6" ry="3.5" fill="#fff" opacity="0.45" transform="rotate(-25 27 24)"/>` +
  `</g></svg>`;

/* Booby-trap heart: dark slate, wrong color on purpose, with a white
   X so it is unmistakable next to the pink good hearts. Tapping one
   costs likes and kills the combo. */
const trapSVG = (cls) =>
  `<svg class="${cls}" viewBox="0 0 72 72" aria-hidden="true">` +
  `<g transform="translate(36 36) scale(1.4) translate(-36 -36)">` +
  `<path d="${HEART_PATH}" fill="url(#trapHeartGrad)"/>` +
  `<g stroke="#fff" stroke-width="4" stroke-linecap="round">` +
  `<line x1="29" y1="29" x2="43" y2="43"/>` +
  `<line x1="43" y1="29" x2="29" y2="43"/>` +
  `</g></g></svg>`;

/* Trap hearts: how often one spawns, and what tapping one costs. */
const TRAP_CHANCE = 0.2;   // ~1 in 5 hearts is a trap (Trainer mode only)
const TRAP_PENALTY = 5;    // likes lost when you tap a trap

/* Flush colors: good Trainer hearts come in 4 colors. Tap 5 of the
   same color in a row — without dropping the combo streak — and
   that's a FLUSH: +10 bonus likes and hearts slow to half speed
   for 5 seconds. Only the tapped heart counts; cluster neighbors
   don't feed or break the run. Slice Mode stays classic pink;
   traps stay dark. */
const FLUSH_COLORS = [
  { name: "pink",  fill: "#ff2d55", dark: "#d61f45" },
  { name: "gold",  fill: "#f5b301", dark: "#b97f00" },
  { name: "blue",  fill: "#38bdf8", dark: "#0284c7" },
  { name: "green", fill: "#4ade80", dark: "#16a34a" },
];
const FLUSH_NEED = 5;       // same-color pops in a row for a flush
const FLUSH_BONUS = 10;     // bonus likes on a flush
const FLUSH_SLOW_MS = 5000; // hearts move at half speed this long after a flush

/* ---------------- Side missions ----------------
   Three little jobs that run alongside the levels, so there's
   something to chase after the four levels are cleared:
   - hot-streak: hit a 25-combo in one run (Trainer or Endless).
   - clean-hands: clear a Trainer level without tapping a trap.
   - no-drop: clear a Trainer level without letting a single good
     heart expire.
   A finished mission stays done on this device (localStorage).
   They are about choosing and surviving, not twitch speed — the
   old-carpenter-hands answer to "more play". */
const MISSIONS = [
  { id: "hot-streak",  icon: "🔥", name: "Hot Streak",  desc: "Hit a 25-combo in one run (Trainer or Endless)" },
  { id: "clean-hands", icon: "🧤", name: "Clean Hands", desc: "Clear a level without tapping a trap heart" },
  { id: "no-drop",     icon: "💧", name: "No Drop",     desc: "Clear a level without letting a heart expire" },
];
const HOT_STREAK_NEED = 25;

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
let highScores = { 1: 0, 2: 0, 3: 0, 4: 0 };   // best combo (most likes in one unbroken run), per level
let unlocked = 1;                                // highest level available
let cleared = {};                                // { level: true }
let sliceBest = 0;                               // best Slice Mode run (separate)
let endlessBest = 0;                             // best Endless run (most likes in one run)
let missionsDone = {};                           // { missionId: true } — finished side missions, saved per device
let backdrop = "live";                           // play-area backdrop: "live" | "stage" | "stars" | "custom"
let customBgData = null;                         // downscaled custom photo (data URL) or null

/* Backdrop ids the picker offers. "live" is the default studio. */
const BACKDROPS = ["live", "stage", "stars", "custom"];

function loadState() {
  try {
    const hs = JSON.parse(localStorage.getItem("llt.highScores") || "{}");
    highScores = { 1: 0, 2: 0, 3: 0, 4: 0, ...hs };
    unlocked = parseInt(localStorage.getItem("llt.unlocked") || "1", 10) || 1;
    cleared = JSON.parse(localStorage.getItem("llt.cleared") || "{}");
    sliceBest = parseInt(localStorage.getItem("llt.sliceBest") || "0", 10) || 0;
    endlessBest = parseInt(localStorage.getItem("llt.endlessBest") || "0", 10) || 0;
    missionsDone = JSON.parse(localStorage.getItem("llt.missions") || "{}");
    backdrop = localStorage.getItem("llt.bg") || "live";
    if (!BACKDROPS.includes(backdrop)) backdrop = "live";
    customBgData = localStorage.getItem("llt.customBg") || null;
    // Custom picked but the photo is gone (cleared storage, another
    // device) — fall back to the default instead of an empty backdrop.
    if (backdrop === "custom" && !customBgData) backdrop = "live";
  } catch (e) {
    highScores = { 1: 0, 2: 0, 3: 0, 4: 0 };
    unlocked = 1;
    cleared = {};
    sliceBest = 0;
    endlessBest = 0;
    missionsDone = {};
    backdrop = "live";
    customBgData = null;
  }
}

function saveState() {
  try {
    localStorage.setItem("llt.highScores", JSON.stringify(highScores));
    localStorage.setItem("llt.unlocked", String(unlocked));
    localStorage.setItem("llt.cleared", JSON.stringify(cleared));
    localStorage.setItem("llt.sliceBest", String(sliceBest));
    localStorage.setItem("llt.endlessBest", String(endlessBest));
    localStorage.setItem("llt.missions", JSON.stringify(missionsDone));
    localStorage.setItem("llt.bg", backdrop);
    /* NOTE: llt.customBg is NOT written here. The photo data URL is
       big, and saveState runs constantly (every banked combo). The
       photo is saved once, by the upload handler, in its own
       try/catch — a full store must never break a save. */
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
const feedWrap = $("feedWrap");
const controlsEl = $("controls");
const setLabelEl = $("setLabel");
const setMeterWrap = $("setMeterWrap");
const levelBadge = $("levelBadge");
const levelBadgeLabel = $("levelBadgeLabel");
const tapHintText = $("tapHintText");
const slashCanvas = $("slashCanvas");
const slashCtx = slashCanvas.getContext("2d");
const giftLayer = $("giftLayer");
const alertBanner = $("alertBanner");
const musicBtn = $("musicBtn");
const nowPlayingEl = $("nowPlaying");
const npTitleEl = $("npTitle");
const flushMeterEl = $("flushMeter");
const flushDotsEl = $("flushDots");
const flushLabelEl = $("flushLabel");
const flushBannerEl = $("flushBanner");
const missionLineEl = $("missionLine");
const missionListEl = $("missionList");
const missionBannerEl = $("missionBanner");
const liveBgEl = $("liveBg");
const customBgEl = $("customBg");
const bgParallaxEl = $("bgParallax");
const bgPhotoEl = $("bgPhoto");
const bgCustomRowEl = $("bgCustomRow");
const bgNoteEl = $("bgNote");
const bgFileInputEl = $("bgFileInput");
const bgChangeBtnEl = $("bgChangeBtn");
const bgRemoveBtnEl = $("bgRemoveBtn");

/* ---------------- Game state ---------------- */
let gameState = "menu";      // "menu" | "playing" | "clear"
let mode = "trainer";        // "trainer" | "slice" — Trainer is the default
let menuMode = "trainer";    // which tab the menu is showing
let level = 1;
let sliceScore = 0;          // hearts sliced in the current Slice Mode run
let balls = [];              // live ball objects
let ballSeq = 0;
let comboActive = false;     // is an unbroken tapping run currently live?
let combo = 0;               // likes in the current combo (unbroken run)
let flushColor = null;       // color object of the current flush run, or null
let flushCount = 0;          // same-color pops in a row right now
let flushTotal = 0;          // flushes hit this level (shown on the clear screen)
let flushSlowUntil = 0;      // performance.now() timestamp: hearts half-speed until then
let runStats = { trapTapped: false, expired: 0, maxCombo: 0 }; // this run's mission tracking — reset on every start
let endlessLives = ENDLESS_LIVES; // lives left in the current Endless run
let endlessStartedAt = 0;    // performance.now() when the Endless run started
let endlessStage = 0;        // ramp stage (totalLikes / 25), drives speed + music
let endlessBestCombo = 0;    // best combo in the current Endless run
let totalLikes = 0;          // cumulative likes in this level attempt — never resets
let totalComments = 0;       // cumulative comments in this level attempt
let lastTapAt = 0;           // timestamp of the last ball tap
let inputFocused = false;    // is the comment box focused?
let viewers = 0;
let viewerJitter = 0;
let rafId = null;
let lastFrame = 0;
let feedTimer = null;
let toastTimer = null;
let swipePointers = new Map(); // pointerId -> {x, y} of active Slice Mode swipes
let trailSegments = [];        // {x1, y1, x2, y2, bornAt} slash trail pieces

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
      `<span class="lv-hs">Best combo: x${highScores[l] || 0}</span>` +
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
  swipePointers.clear();
  clearTrail();
  tapHint.style.display = "none";
  comboActive = false;
  combo = 0;
  menuMode = mode; // open the menu on the mode you were just playing
  renderLevels();
  renderMissions();
  renderMenuMode();
  updateModeUI();
  clearOverlay.classList.add("hidden");
  menuOverlay.classList.remove("hidden");
}

/* Menu mode tabs: Trainer shows the level grid, Slice Mode shows the
   slice panel, Endless shows the endless panel — each with its own
   best score and a Start button. */
function renderMenuMode() {
  const isSlice = menuMode === "slice";
  const isEndless = menuMode === "endless";
  $("modeTrainerBtn").classList.toggle("active", !isSlice && !isEndless);
  $("modeSliceBtn").classList.toggle("active", isSlice);
  $("modeEndlessBtn").classList.toggle("active", isEndless);
  $("howtoTrainer").classList.toggle("hidden", isSlice || isEndless);
  $("levelGrid").classList.toggle("hidden", isSlice || isEndless);
  $("howtoSlice").classList.toggle("hidden", !isSlice);
  $("slicePanel").classList.toggle("hidden", !isSlice);
  $("howtoEndless").classList.toggle("hidden", !isEndless);
  $("endlessPanel").classList.toggle("hidden", !isEndless);
  if (isSlice) $("sliceBestMenu").textContent = sliceBest;
  if (isEndless) $("endlessBestMenu").textContent = endlessBest;
}

$("modeTrainerBtn").addEventListener("click", () => {
  menuMode = "trainer";
  renderMenuMode();
});
$("modeSliceBtn").addEventListener("click", () => {
  menuMode = "slice";
  renderMenuMode();
});
$("modeEndlessBtn").addEventListener("click", () => {
  menuMode = "endless";
  renderMenuMode();
});
$("startSliceBtn").addEventListener("click", startSlice);
$("startEndlessBtn").addEventListener("click", startEndless);

/* ---------------- Starting a level ---------------- */
function startLevel(l) {
  level = l;
  mode = "trainer";
  menuMode = "trainer";
  clearBalls();
  comboActive = false;
  combo = 0;
  flushColor = null;
  flushCount = 0;
  flushTotal = 0;
  flushSlowUntil = 0;
  updateFlushMeter();
  resetRunStats();
  totalLikes = 0;
  totalComments = 0;
  viewers = LEVELS[l].baseViewers;
  viewerJitter = 0;
  gameState = "playing";
  menuOverlay.classList.add("hidden");
  clearOverlay.classList.add("hidden");
  updateModeUI();
  updateHUD();
  updateViewers();
  loadTrackForLevel(l); // switch the music to this level's song

  // Fill the field with hearts.
  for (let i = 0; i < LEVELS[l].balls; i++) spawnBall();
  tapHint.style.display = "flex";

  // (Re)start the animation loop and the fake comment feed.
  cancelAnimationFrame(rafId);
  lastFrame = performance.now();
  rafId = requestAnimationFrame(loop);
  scheduleFeed();
  addFeedItem("live", `You are LIVE — Level ${l}. Tap a heart to start liking!`, false);
}

/* ---------------- Slice Mode ----------------
   Fun arcade extra: swipe to slice hearts. No sets, no levels,
   no comments — a running slice count and a separate best score.
   The feed and comment controls hide so the play area is bigger. */
function startSlice() {
  mode = "slice";
  menuMode = "slice";
  clearBalls();
  comboActive = false;
  combo = 0;
  sliceScore = 0;
  gameState = "playing";
  menuOverlay.classList.add("hidden");
  clearOverlay.classList.add("hidden");
  updateModeUI();
  updateSliceHUD();
  loadTrackForLevel(currentTrackLevel); // keep the current song playing

  for (let i = 0; i < SLICE_CFG.balls; i++) spawnBall();
  tapHint.style.display = "flex";

  swipePointers.clear();
  clearTrail();
  sizeSlashCanvas();

  cancelAnimationFrame(rafId);
  lastFrame = performance.now();
  rafId = requestAnimationFrame(loop);
}

/* ---------------- Endless Mode ----------------
   Survival: 3 lives, no target, no clear. A good heart that
   expires or a trap tap costs a life; lose all 3 and the run is
   over. The hearts get faster and shorter-lived as your total
   grows, the music cycles through all 4 tracks, and the flush
   still works exactly like Trainer. */
function startEndless() {
  mode = "endless";
  menuMode = "endless";
  clearBalls();
  comboActive = false;
  combo = 0;
  flushColor = null;
  flushCount = 0;
  flushTotal = 0;
  flushSlowUntil = 0;
  updateFlushMeter();
  resetRunStats();
  totalLikes = 0;
  totalComments = 0;
  endlessLives = ENDLESS_LIVES;
  endlessStartedAt = performance.now();
  endlessStage = 0;
  endlessBestCombo = 0;
  gameState = "playing";
  menuOverlay.classList.add("hidden");
  clearOverlay.classList.add("hidden");
  updateModeUI();
  updateEndlessHUD();
  loadTrackForLevel(1); // Endless starts on track 1, cycles as you survive

  for (let i = 0; i < ENDLESS_START.balls; i++) spawnBall();
  tapHint.style.display = "flex";

  cancelAnimationFrame(rafId);
  lastFrame = performance.now();
  rafId = requestAnimationFrame(loop);
  scheduleFeed();
  addFeedItem("live", "You are LIVE — Endless Mode. 3 lives. How long can you last?", false);
}

/* Current Endless difficulty: ramps with total likes. New spawns
   pick it up, so the field gets harder gradually as hearts cycle. */
function endlessCfg() {
  const stage = Math.floor(totalLikes / ENDLESS_RAMP_LIKES);
  return {
    speed: ENDLESS_START.speed * Math.pow(ENDLESS_SPEED_UP, stage),
    expireMs: Math.max(ENDLESS_EXPIRE_FLOOR, ENDLESS_START.expireMs * Math.pow(ENDLESS_EXPIRE_DOWN, stage)),
    balls: Math.min(ENDLESS_BALL_MAX, ENDLESS_START.balls + Math.floor(totalLikes / ENDLESS_BALL_STEP)),
  };
}

/* Endless HUD: lives + survival time where the goal line sits, best
   Endless run where the best-combo number sits. */
function updateEndlessHUD() {
  setLikesEl.textContent = totalLikes;
  highScoreEl.textContent = endlessBest;
  const seconds = Math.floor((performance.now() - endlessStartedAt) / 1000);
  const mm = Math.floor(seconds / 60);
  const ss = String(seconds % 60).padStart(2, "0");
  const hearts = "❤".repeat(Math.max(0, endlessLives)) + "🖤".repeat(Math.max(0, ENDLESS_LIVES - endlessLives));
  targetEl.textContent = `${hearts} · ${mm}:${ss} survived`;
  targetEl.classList.remove("done");
}

/* In Endless, the music cycles through the 4 tracks as you survive —
   every 25 likes moves to the next song. */
function endlessMusicCheck() {
  if (mode !== "endless") return;
  const stage = Math.floor(totalLikes / ENDLESS_RAMP_LIKES);
  if (stage !== endlessStage) {
    endlessStage = stage;
    loadTrackForLevel((stage % 4) + 1);
  }
}

/* Endless: lose a life. A good heart expiring or a trap tap costs
   one of your 3 lives. At 0, the run is over. */
function loseLife(reason) {
  if (mode !== "endless" || gameState !== "playing") return;
  endlessLives--;
  updateEndlessHUD();
  if (endlessLives > 0) {
    showToast(reason === "trap"
      ? `Trap! ${endlessLives} ${endlessLives === 1 ? "life" : "lives"} left.`
      : `A heart expired — ${endlessLives} ${endlessLives === 1 ? "life" : "lives"} left.`);
    return;
  }
  gameOverEndless();
}

/* Endless game over: stats on the shared overlay, with a replay
   button that starts a fresh Endless run. */
function gameOverEndless() {
  const likes = totalLikes;
  const isNewBest = likes > endlessBest;
  if (isNewBest) endlessBest = likes;
  saveState();
  const seconds = Math.floor((performance.now() - endlessStartedAt) / 1000);
  const mm = Math.floor(seconds / 60);
  const ss = String(seconds % 60).padStart(2, "0");
  comboActive = false;
  combo = 0;
  resetFlush();
  tapHint.style.display = "none";
  gameState = "clear";
  cancelAnimationFrame(rafId);
  clearTimeout(feedTimer);
  $("clearOverlay").querySelector("h1").textContent = "💀 Game Over";
  $("clearStats").textContent =
    `Endless run over — ${likes} likes in ${mm}:${ss}. Best combo: x${endlessBestCombo}.` +
    (flushTotal > 0 ? ` Flushes hit: ${flushTotal}.` : "") +
    (isNewBest ? " New best!" : ` Best Endless: ${endlessBest} likes.`);
  const nextBtn = $("nextLevelBtn");
  nextBtn.textContent = "Play Endless again";
  nextBtn.onclick = () => startEndless();
  $("replayBtn").style.display = "none";
  clearOverlay.classList.remove("hidden");
  renderLevels();
}

/* Mode-dependent chrome: top-bar badge, HUD labels, combo meter, feed
   and comment controls, tap-hint text. Trainer restores everything
   to the live-stream layout; Slice Mode hides the feed, the comment
   controls, and the combo meter for a bigger swipe area. Endless
   keeps the Trainer layout, with its own badge and HUD. */
function updateModeUI() {
  const isSlice = mode === "slice";
  const isEndless = mode === "endless";
  levelBadgeLabel.textContent = isSlice ? "Slice" : isEndless ? "Endless" : "Level";
  levelNumEl.textContent = isSlice ? "Mode" : isEndless ? "∞" : String(level);
  setLabelEl.textContent = isSlice ? "SLICED" : "TOTAL LIKES";
  setMeterWrap.style.display = isSlice ? "none" : "";
  flushMeterEl.style.display = isSlice ? "none" : "";
  missionLineEl.style.display = isSlice ? "none" : "";
  feedWrap.style.display = isSlice ? "none" : "";
  controlsEl.style.display = isSlice ? "none" : "";
  tapHintText.textContent = isSlice
    ? "swipe to slice the hearts"
    : "tap a heart to start";
}

/* Slice Mode HUD: running slice count, separate best, fun viewer count. */
function updateSliceHUD() {
  setLikesEl.textContent = sliceScore;
  highScoreEl.textContent = sliceBest;
  targetEl.textContent = "Swipe to slice — no sets, just slice!";
  targetEl.classList.remove("done");
  viewerCountEl.textContent = 50 + sliceScore * 2;
}

function clearBalls() {
  for (const b of balls) b.el.remove();
  balls = [];
}

/* ---------------- Balls ---------------- */
function spawnBall() {
  const area = playArea.getBoundingClientRect();
  if (area.width < BALL_SIZE + 10 || area.height < BALL_SIZE + 10) return;
  const cfg = mode === "slice" ? SLICE_CFG : mode === "endless" ? endlessCfg() : LEVELS[level];
  const angle = Math.random() * Math.PI * 2;
  const speed = cfg.speed * (0.8 + Math.random() * 0.4);
  // Booby trap: ~1 in 5 hearts in Trainer and Endless is a dark
  // trap heart. Slice Mode stays pure (swipe to slice, no traps).
  // Cap: traps never take over the field — at most a third of the
  // hearts alive (just 1 in the early levels), so there's always
  // something worth tapping instead of a screen of X's.
  const trapCap = Math.max(1, Math.floor(targetBallCount() / 3));
  const liveTraps = balls.filter((b) => b.trap && !b.popped).length;
  const isTrap = mode !== "slice" && liveTraps < trapCap && Math.random() < TRAP_CHANCE;
  // Flush colors: good Trainer hearts come in 4 colors. Slice stays
  // classic pink, traps stay dark.
  const color = (!isTrap && mode !== "slice")
    ? FLUSH_COLORS[Math.floor(Math.random() * FLUSH_COLORS.length)]
    : null;
  const ball = {
    id: ++ballSeq,
    x: rand(0, area.width - BALL_SIZE),
    y: rand(0, area.height - BALL_SIZE),
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    bornAt: performance.now(),
    lifetime: cfg.expireMs,
    popped: false,
    trap: isTrap,
    color,
  };

  const el = document.createElement("div");
  el.className = "ball" + (isTrap ? " trap" : "");
  el.innerHTML =
    `<div class="ball-inner">` +
    `<svg class="ring" viewBox="0 0 72 72">` +
    `<circle class="ring-bg" cx="36" cy="36" r="${RING_R}"></circle>` +
    `<circle class="ring-fg" cx="36" cy="36" r="${RING_R}"></circle>` +
    `</svg>` + (isTrap ? trapSVG("heart-svg") : heartSVG("heart-svg", color)) + `</div>`;
  // pointerdown (not click) so multi-touch registers each finger separately.
  el.addEventListener("pointerdown", (e) => {
    e.preventDefault();
    // In Slice Mode the play-area swipe handler does the slicing;
    // the ball's own tap stays Trainer-only.
    if (mode === "slice") return;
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

/* How many hearts the field should hold right now (mode-aware). */
function targetBallCount() {
  if (mode === "slice") return SLICE_CFG.balls;
  if (mode === "endless") return endlessCfg().balls;
  return LEVELS[level].balls;
}

function removeBall(ball) {
  balls = balls.filter((b) => b !== ball);
  // Keep the field full so there are always hearts to tap.
  setTimeout(() => {
    if (gameState === "playing" && balls.length < targetBallCount()) spawnBall();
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

  // Booby trap: tapping a dark trap heart costs likes and kills the
  // combo. Only a direct tap triggers it — traps never pop as part
  // of a cluster, so a good tap near a trap stays safe.
  if (ball.trap) {
    ball.popped = true;
    runStats.trapTapped = true; // Clean Hands is blown for this run
    updateMissionLine();
    const lost = Math.min(TRAP_PENALTY, totalLikes);
    totalLikes -= lost;
    const area = playArea.getBoundingClientRect();
    const cx = area.left + ball.x + BALL_SIZE / 2;
    const cy = area.top + ball.y + BALL_SIZE / 2;
    floatMinus(cx, cy, lost);
    if (comboActive) resetCombo("trap");
    ball.el.classList.add("popping");
    setTimeout(() => ball.el.remove(), 220);
    removeBall(ball);
    playTrap();
    shakePlayArea();
    refreshHUD();
    updateViewers();
    if (mode === "endless") loseLife("trap");
    return;
  }

  if (!comboActive) startCombo();

  // The tap point, in play-area coordinates.
  const area = playArea.getBoundingClientRect();
  const tx = clientX - area.left;
  const ty = clientY - area.top;

  // The tapped heart, plus every other live GOOD heart clustered near
  // the tap point. Traps are never caught in a cluster.
  const cluster = [ball];
  for (const b of [...balls]) {
    if (b === ball || b.popped || b.trap) continue;
    const cx = b.x + BALL_SIZE / 2;
    const cy = b.y + BALL_SIZE / 2;
    if (Math.hypot(cx - tx, cy - ty) <= CLUSTER_RADIUS) cluster.push(b);
  }

  for (const b of cluster) {
    if (b.popped) continue;
    b.popped = true;
    totalLikes++;
    combo++;
    if (mode === "endless" && combo > endlessBestCombo) endlessBestCombo = combo;
    lastTapAt = performance.now();
    // Only the heart you actually tap counts toward the flush run.
    // Cluster neighbors pay likes but don't feed or break the run,
    // so a lined-up bunch can't steal a flush you were building.
    if (b === ball) feedFlush(b);
    // Float +1 and finger at each heart's own center.
    const cx = area.left + b.x + BALL_SIZE / 2;
    const cy = area.top + b.y + BALL_SIZE / 2;
    floatPlusOne(cx, cy, b.color);
    spawnTapFinger(cx, cy);
    b.el.classList.add("popping");
    setTimeout(() => b.el.remove(), 220);
    removeBall(b);
  }

  // Track the run's best combo for the Hot Streak mission.
  if (combo > runStats.maxCombo) runStats.maxCombo = combo;
  checkMissions(false);
  playPop(); // one quiet pop per tap, even if a cluster pops
  refreshHUD();
  updateViewers();
  endlessMusicCheck();
  checkClear();
}

/* ---------------- Flush ----------------
   Tap 5 hearts of the same color in a row — without dropping the
   combo streak — and that's a FLUSH: +10 bonus likes, a banner,
   a little fanfare, and hearts slow to half speed for 5 seconds.
   Only the heart you actually tap counts toward the run; cluster
   neighbors pay likes but neither feed nor break it. Pick your
   color and hunt it — don't just tap the nearest heart. */
function feedFlush(ball) {
  if (!ball.color || (mode !== "trainer" && mode !== "endless")) return;
  if (flushColor && ball.color.name === flushColor.name) {
    flushCount++;
  } else {
    flushColor = ball.color;
    flushCount = 1;
  }
  if (flushCount >= FLUSH_NEED) {
    const color = flushColor;
    totalLikes += FLUSH_BONUS;
    flushTotal++;
    flushSlowUntil = performance.now() + FLUSH_SLOW_MS;
    flushColor = null;
    flushCount = 0;
    showFlushBanner(color);
    playFlush();
    showToast(`FLUSH! Five ${color.name} in a row — +${FLUSH_BONUS} likes, hearts slowed!`);
  }
  updateFlushMeter();
}

/* A dropped streak kills the flush run too — no color run survives
   a broken combo. */
function resetFlush() {
  flushColor = null;
  flushCount = 0;
  updateFlushMeter();
}

/* The flush meter: five dots that fill in with the run's color. */
function updateFlushMeter() {
  const dots = flushDotsEl.children;
  for (let i = 0; i < dots.length; i++) {
    const on = flushColor && i < flushCount;
    dots[i].style.background = on ? flushColor.fill : "transparent";
    dots[i].style.borderColor = on ? flushColor.fill : "#52525b";
  }
  flushLabelEl.textContent = flushColor
    ? `flush: ${flushCount}/${FLUSH_NEED} ${flushColor.name}`
    : `flush: tap 5 same-color hearts in a row`;
}

/* Big center-screen FLUSH! banner, in the flush color. */
function showFlushBanner(color) {
  flushBannerEl.textContent = `FLUSH! +${FLUSH_BONUS}`;
  flushBannerEl.style.color = color.fill;
  flushBannerEl.style.textShadow = `0 0 18px ${color.fill}, 0 2px 0 rgba(0,0,0,.4)`;
  flushBannerEl.classList.remove("show");
  void flushBannerEl.offsetWidth; /* restart the animation */
  flushBannerEl.classList.add("show");
}

/* ---------------- Side missions ---------------- */
function resetRunStats() {
  runStats = { trapTapped: false, expired: 0, maxCombo: 0 };
  updateMissionLine();
}

/* The mission line under the flush meter: one compact line showing
   where this run stands on each mission. */
function updateMissionLine() {
  if (!missionLineEl) return;
  const hot = missionsDone["hot-streak"]
    ? "🔥 done"
    : `🔥 ${Math.min(runStats.maxCombo, HOT_STREAK_NEED)}/${HOT_STREAK_NEED}`;
  const clean = missionsDone["clean-hands"]
    ? "🧤 done"
    : runStats.trapTapped ? "🧤 ✗ trap tapped" : "🧤 clean so far";
  const nodrop = missionsDone["no-drop"]
    ? "💧 done"
    : runStats.expired === 0 ? "💧 no drops yet" : `💧 ${runStats.expired} dropped`;
  missionLineEl.textContent = `🎯 ${hot} · ${clean} · ${nodrop}`;
}

/* The menu's mission checklist: each mission with its description
   and a ✓ once it's done on this device. */
function renderMissions() {
  if (!missionListEl) return;
  missionListEl.innerHTML = "";
  for (const m of MISSIONS) {
    const done = !!missionsDone[m.id];
    const item = document.createElement("div");
    item.className = "mission-item" + (done ? " done" : "");
    item.innerHTML =
      `<span class="mission-check">${done ? "✓" : "○"}</span>` +
      `<span class="mission-text"><span class="mission-name">${m.icon} ${m.name}</span>` +
      `<span class="mission-desc">${m.desc}</span></span>`;
    missionListEl.appendChild(item);
  }
}

/* Finish a mission: save it, celebrate it, refresh the displays.
   A mission already done stays done — no double banner. */
function completeMission(id) {
  if (missionsDone[id]) return;
  const m = MISSIONS.find((x) => x.id === id);
  if (!m) return;
  missionsDone[id] = true;
  saveState();
  missionBannerEl.textContent = `🎯 ${m.name} — DONE!`;
  missionBannerEl.classList.remove("show");
  void missionBannerEl.offsetWidth; /* restart the animation */
  missionBannerEl.classList.add("show");
  playFlush();
  showToast(`Side mission done: ${m.name}!`);
  updateMissionLine();
  renderMissions();
}

/* Check the missions that can complete mid-run (Hot Streak) and the
   ones that complete at a level clear (Clean Hands, No Drop). */
function checkMissions(atClear) {
  if (runStats.maxCombo >= HOT_STREAK_NEED) completeMission("hot-streak");
  if (!atClear || mode !== "trainer") return;
  if (!runStats.trapTapped) completeMission("clean-hands");
  if (runStats.expired === 0) completeMission("no-drop");
}

/* A heart sat untapped past its lifetime. A good heart pops and breaks
   the combo (total kept). A trap heart just fades away, no penalty —
   letting a trap expire is the safe play. */
function expireBall(ball) {
  if (ball.popped) return;
  ball.popped = true;
  ball.el.classList.add("expiring");
  setTimeout(() => ball.el.remove(), 220);
  removeBall(ball);
  if (!ball.trap) {
    // A good heart expired — No Drop is blown for this run.
    if (mode === "trainer" || mode === "endless") {
      runStats.expired++;
      updateMissionLine();
    }
    if (comboActive) resetCombo("expired");
  }
  if (mode === "endless" && !ball.trap) loseLife("expired");
}

/* ---------------- Slice Mode: slicing ---------------- */

/* Distance from a point to a line segment — the swipe's blade test. */
function distToSegment(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1;
  const dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  let t = len2 === 0 ? 0 : ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + t * dx), py - (y1 + t * dy));
}

/* Slice every live heart whose center is within SLICE_HIT of the
   segment (a tap is just a zero-length segment). */
function sliceAlong(x1, y1, x2, y2) {
  for (const b of [...balls]) {
    if (b.popped) continue;
    const cx = b.x + BALL_SIZE / 2;
    const cy = b.y + BALL_SIZE / 2;
    if (distToSegment(cx, cy, x1, y1, x2, y2) <= SLICE_HIT) sliceBall(b);
  }
}

/* Slice one heart: +1 to the run, pop animation, floating +1, a
   replacement spawns. Separate best score from Trainer high scores. */
function sliceBall(ball) {
  if (ball.popped) return;
  ball.popped = true;
  sliceScore++;
  const area = playArea.getBoundingClientRect();
  floatPlusOne(area.left + ball.x + BALL_SIZE / 2, area.top + ball.y + BALL_SIZE / 2);
  ball.el.classList.add("popping");
  setTimeout(() => ball.el.remove(), 220);
  removeBall(ball);
  playPop(); // throttled inside, so fast slicing stays one pop per beat
  if (sliceScore > sliceBest) {
    sliceBest = sliceScore;
    saveState();
  }
  updateSliceHUD();
}

/* Pointer position in play-area coordinates. */
function playAreaPoint(e) {
  const r = playArea.getBoundingClientRect();
  return { x: e.clientX - r.left, y: e.clientY - r.top };
}

/* Near-miss taps in Trainer: a finger is wider than a 64px heart, so
   a tap that lands on empty space but near a heart should still pop
   it. Traps never trigger on a near-miss — only a direct tap on a
   trap costs likes. */
const NEAR_TAP_RADIUS = 70;

/* Slice Mode swipe: pointerdown starts a swipe (and slices at the
   touch point), pointermove slices along the path and grows the
   slash trail, pointerup/cancel ends it. Multiple fingers swipe
   independently (tracked by pointerId). Trainer uses pointerdown
   for the near-miss catch below. */
playArea.addEventListener("pointerdown", (e) => {
  if (gameState !== "playing") return;
  if (mode === "slice") {
    e.preventDefault();
    const p = playAreaPoint(e);
    swipePointers.set(e.pointerId, p);
    sliceAlong(p.x, p.y, p.x, p.y);
    try { playArea.setPointerCapture(e.pointerId); } catch (err) { /* no-op */ }
    return;
  }
  // Trainer/Endless: a tap that lands on a heart is handled by the
  // heart's own pointerdown. Anything else is a near-miss — catch
  // the nearest live good heart within reach.
  if (e.target.closest && e.target.closest(".ball")) return;
  const p = playAreaPoint(e);
  let best = null, bestD = NEAR_TAP_RADIUS;
  for (const b of balls) {
    if (b.popped || b.trap) continue;
    const d = Math.hypot(b.x + BALL_SIZE / 2 - p.x, b.y + BALL_SIZE / 2 - p.y);
    if (d < bestD) { bestD = d; best = b; }
  }
  if (best) popBall(best, e.clientX, e.clientY);
});

playArea.addEventListener("pointermove", (e) => {
  if (mode !== "slice" || gameState !== "playing") return;
  const last = swipePointers.get(e.pointerId);
  if (!last) return;
  const p = playAreaPoint(e);
  trailSegments.push({ x1: last.x, y1: last.y, x2: p.x, y2: p.y, bornAt: performance.now() });
  sliceAlong(last.x, last.y, p.x, p.y);
  swipePointers.set(e.pointerId, p);
});

const endSlicePointer = (e) => { swipePointers.delete(e.pointerId); };
playArea.addEventListener("pointerup", endSlicePointer);
playArea.addEventListener("pointercancel", endSlicePointer);

/* ---------------- Slash trail (Slice Mode) ---------------- */

/* Size the trail canvas to the play area. */
function sizeSlashCanvas() {
  const r = playArea.getBoundingClientRect();
  slashCanvas.width = Math.max(1, Math.round(r.width));
  slashCanvas.height = Math.max(1, Math.round(r.height));
}

function clearTrail() {
  trailSegments = [];
  if (slashCtx) slashCtx.clearRect(0, 0, slashCanvas.width, slashCanvas.height);
}

/* Draw the fading slash trail: a pink glow with a bright white core. */
function drawTrail(now) {
  if (!slashCtx) return;
  slashCtx.clearRect(0, 0, slashCanvas.width, slashCanvas.height);
  trailSegments = trailSegments.filter((s) => now - s.bornAt < TRAIL_MS);
  for (const s of trailSegments) {
    const alpha = Math.max(0, 1 - (now - s.bornAt) / TRAIL_MS);
    slashCtx.globalAlpha = alpha * 0.35;
    slashCtx.strokeStyle = "#fe2c55";
    slashCtx.lineWidth = 16;
    slashCtx.lineCap = "round";
    slashCtx.beginPath();
    slashCtx.moveTo(s.x1, s.y1);
    slashCtx.lineTo(s.x2, s.y2);
    slashCtx.stroke();
    slashCtx.globalAlpha = alpha;
    slashCtx.strokeStyle = "#ffffff";
    slashCtx.lineWidth = 4;
    slashCtx.beginPath();
    slashCtx.moveTo(s.x1, s.y1);
    slashCtx.lineTo(s.x2, s.y2);
    slashCtx.stroke();
  }
  slashCtx.globalAlpha = 1;
}

/* ---------------- Combo ----------------
   The combo is the current unbroken run — the visual x1, x2, x3…
   counter, like TikTok's combo animation. It is NOT the score:
   the cumulative total (totalLikes) is the score and it never resets.
   When the combo fades, only the combo resets; no likes are lost. */
function startCombo() {
  comboActive = true;
  combo = 0;
  tapHint.style.display = "none";
  lastTapAt = performance.now();
  // Fresh expiry clock for every ball, so the run starts fair.
  const now = performance.now();
  for (const b of balls) b.bornAt = now;
  updateHUD();
}

/* Best combo is the high score: most likes in one unbroken run.
   Trainer only — Endless and Slice keep their own bests. */
function bankCombo() {
  if (mode !== "trainer") return;
  if (combo > (highScores[level] || 0)) {
    highScores[level] = combo;
    saveState();
  }
}

function resetCombo(reason) {
  if (!comboActive) return;
  comboActive = false;
  tapHint.style.display = "flex";

  bankCombo();

  // In Endless the life-lost toast covers it — no double message.
  if (mode !== "endless") {
    showToast(
      reason === "expired"
        ? `A heart expired — combo lost, but your ${totalLikes} likes are safe.`
        : `Combo faded — your ${totalLikes} likes are still counted.`
    );
  }

  combo = 0;
  resetFlush();
  refreshHUD();
  updateViewers();
}

/* Called after every like and every comment: the level clears when
   the CUMULATIVE totals hit the targets — no need for one unbroken
   run, just like TikTok's Live Month contests. Trainer only —
   Endless has no target to clear. */
function checkClear() {
  if (gameState !== "playing" || mode !== "trainer") return;
  const cfg = LEVELS[level];
  if (totalLikes >= cfg.targetLikes && totalComments >= cfg.targetComments) {
    clearLevel();
  }
}

function clearLevel() {
  checkMissions(true); // Clean Hands / No Drop are decided by the whole run
  bankCombo();
  const likes = totalLikes;
  const best = highScores[level] || 0;
  cleared[level] = true;
  if (level < 4 && unlocked < level + 1) unlocked = level + 1;
  saveState();

  comboActive = false;
  combo = 0;
  resetFlush();
  tapHint.style.display = "none";
  gameState = "clear";
  cancelAnimationFrame(rafId);
  clearTimeout(feedTimer);

  // Restore the shared overlay's Trainer chrome (Endless game-over
  // reuses it with a different heading and hides the replay button).
  $("clearOverlay").querySelector("h1").textContent = "🎉 Level Clear!";
  $("replayBtn").style.display = "";
  const nextBtn = $("nextLevelBtn");
  if (level < 4) {
    nextBtn.textContent = `Next level — Level ${level + 1}`;
    nextBtn.onclick = () => startLevel(level + 1);
  } else {
    nextBtn.textContent = "You beat all 4 levels!";
    nextBtn.onclick = () => showMenu();
  }
  $("clearStats").textContent =
    `Level ${level} clear — ${likes} likes and ${totalComments} comment${totalComments === 1 ? "" : "s"} total. Best combo: x${best}.` +
    (flushTotal > 0 ? ` Flushes hit: ${flushTotal}.` : "") +
    (level < 4 ? ` Level ${level + 1} is unlocked.` : " That's the whole game — nice work.");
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
  // A fresh flush slows the hearts to half speed for a few seconds.
  // Only movement slows — the expiry clocks keep running.
  const moveDt = dt * (now < flushSlowUntil ? 0.5 : 1);

  for (const b of [...balls]) {
    if (b.popped) continue;

    // Move and bounce off the walls.
    b.x += b.vx * moveDt;
    b.y += b.vy * moveDt;
    if (b.x < 0) { b.x = 0; b.vx = Math.abs(b.vx); }
    if (b.x > area.width - BALL_SIZE) { b.x = area.width - BALL_SIZE; b.vx = -Math.abs(b.vx); }
    if (b.y < 0) { b.y = 0; b.vy = Math.abs(b.vy); }
    if (b.y > area.height - BALL_SIZE) { b.y = area.height - BALL_SIZE; b.vy = -Math.abs(b.vy); }
    b.el.style.transform = `translate3d(${b.x}px, ${b.y}px, 0)`;

    if (mode === "slice") {
      // Slice Mode: hearts expire on their own generous clock.
      // An expired heart just pops — there is no combo to break.
      const remaining = 1 - (now - b.bornAt) / b.lifetime;
      if (remaining <= 0) { expireBall(b); continue; }
      b.ringFg.style.strokeDashoffset = RING_C * (1 - remaining);
      b.el.classList.toggle("danger", remaining < 0.3);
      continue;
    }

    if (!comboActive && !b.trap) {
      // No combo running yet: GOOD balls bounce in attract mode, clock paused.
      // Trap balls keep their clock running even in attract mode, so they
      // cycle out instead of piling up and flooding the field — a trap you
      // never tap should not sit there forever blocking good hearts.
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

  // Stop tapping likes this long and the combo fades — unless you're
  // mid-comment (input focused). The total is untouched; only the
  // combo resets. Balls still expire while you type, so you can't
  // park on the keyboard forever.
  // Waiting on the game doesn't count against you: if no good heart
  // is on the field (all traps, or replacements still spawning), the
  // idle clock holds instead of burning your combo.
  if (comboActive && !balls.some((b) => !b.trap && !b.popped)) {
    lastTapAt = now;
  }
  if (comboActive && !inputFocused && now - lastTapAt > idleLimitMs()) {
    resetCombo("idle");
  }

  updateMeter(now);
  drawTrail(now);
  rafId = requestAnimationFrame(loop);
}

/* The thin bar that shows how much "keep tapping" time is left in a combo. */
function updateMeter(now) {
  if (!comboActive) {
    setMeter.style.width = "0%";
    setMeter.style.background = "#4ade80";
    setMeterLabel.textContent = "tap a heart to start a combo";
    return;
  }
  if (inputFocused) {
    setMeter.style.width = "100%";
    setMeter.style.background = "#7dd3fc";
    setMeterLabel.textContent = "typing… hearts still expire!";
    return;
  }
  const remaining = Math.max(0, 1 - (now - lastTapAt) / idleLimitMs());
  setMeter.style.width = `${remaining * 100}%`;
  setMeter.style.background = remaining < 0.35 ? "#f87171" : "#4ade80";
  setMeterLabel.textContent = remaining < 0.35
    ? `combo x${combo} — tap now or it fades!`
    : `combo x${combo} — keep tapping!`;
}

/* ---------------- HUD / viewers ---------------- */
/* Refresh the HUD for whichever mode is running. */
function refreshHUD() {
  if (mode === "endless") updateEndlessHUD();
  else updateHUD();
  updateMissionLine();
}

function updateHUD() {
  const cfg = LEVELS[level];
  setLikesEl.textContent = totalLikes;
  highScoreEl.textContent = highScores[level] || 0;
  const likesDone = totalLikes >= cfg.targetLikes;
  const commentsDone = totalComments >= cfg.targetComments;
  targetEl.textContent =
    `Goal: ${Math.min(totalLikes, cfg.targetLikes)}/${cfg.targetLikes} likes · ` +
    `${Math.min(totalComments, cfg.targetComments)}/${cfg.targetComments} comment${cfg.targetComments > 1 ? "s" : ""}`;
  targetEl.classList.toggle("done", likesDone && commentsDone);
}

function updateViewers() {
  if (mode === "endless") {
    viewerCountEl.textContent = Math.max(0, 100 + totalLikes * 2 + viewerJitter);
    return;
  }
  const cfg = LEVELS[level];
  const total = Math.max(0, cfg.baseViewers + totalLikes * 2 + viewerJitter);
  viewerCountEl.textContent = total;
}

/* Little random walk so the viewer count feels alive. */
setInterval(() => {
  if (gameState !== "playing" || mode !== "trainer") return;
  viewerJitter = Math.floor(rand(-2, 3));
  updateViewers();
}, 1000);

/* Endless survival clock: the HUD's timer ticks once a second. */
setInterval(() => {
  if (gameState !== "playing" || mode !== "endless") return;
  updateEndlessHUD();
  updateViewers();
}, 1000);

/* ---------------- Live background (Options A + C) ----------------
   The play area looks like a real live now: an animated streamer
   silhouette in a room (A) plus live-UI distractions (C) — a
   streamer avatar chip, gift emojis floating up the side, and
   occasional alert banners. Pure decoration: the layer is
   pointer-events: none and never touches any score. The game's
   own comment feed (below the play area) and the top-bar viewer
   count already cover the scrolling feed and the jumping viewer
   count, so those aren't duplicated here. */
const GIFT_EMOJIS = ["🎁", "🌹", "💎", "⭐", "🔥", "💖"];
const LIVE_ALERTS = [
  "🎉 New follower: @mia",
  "🔥 1,000 likes reached!",
  "💬 @kai: this is so good",
  "⭐ @zoe became a top fan",
];

/* A gift emoji floats up the right side of the play area. Only
   while the live-studio backdrop is active — the gifts live inside
   #liveBg, so there's no point spawning them behind another backdrop. */
setInterval(() => {
  if (gameState !== "playing" || backdrop !== "live" || !giftLayer) return;
  const el = document.createElement("span");
  el.className = "gift-float";
  el.textContent = GIFT_EMOJIS[Math.floor(Math.random() * GIFT_EMOJIS.length)];
  el.style.left = `${58 + Math.random() * 36}%`;
  giftLayer.appendChild(el);
  setTimeout(() => el.remove(), 2700);
}, 1300);

/* An alert banner pops up near the top of the play area now and then. */
setInterval(() => {
  if (gameState !== "playing" || backdrop !== "live" || !alertBanner) return;
  alertBanner.textContent = LIVE_ALERTS[Math.floor(Math.random() * LIVE_ALERTS.length)];
  alertBanner.classList.add("show");
  setTimeout(() => alertBanner.classList.remove("show"), 2400);
}, 6000);

/* ---------------- Custom backdrops ----------------
   The play area's picture is switchable from the menu picker:
   "live" (the default streamer studio), "stage" (dark stage
   gradient), "stars" (twinkling starfield), or "custom" (the
   player's own photo, stored on the device). Switching only
   toggles layers and a background image — it never touches game
   state, so it applies immediately and can never restart a run.
   In practice the picker lives in the menu, so you pick between
   games; if an in-game button is ever added, the same call works.
   The custom layer stays pointer-events: none at z-index 0,
   below the hearts, so it can never block a tap. */

/* Show the selected backdrop, hide the other one. */
function applyBackdrop() {
  const isLive = backdrop === "live";
  liveBgEl.style.display = isLive ? "" : "none";
  customBgEl.classList.toggle("hidden", isLive);
  if (isLive) return;
  if (backdrop === "custom") {
    bgPhotoEl.className = "bg-photo";
    bgPhotoEl.style.backgroundImage = customBgData ? `url("${customBgData}")` : "none";
  } else {
    bgPhotoEl.style.backgroundImage = "";
    bgPhotoEl.className = "bg-photo bg-" + backdrop; // bg-stage | bg-stars
  }
  updateParallax(lastPointer.x, lastPointer.y);
}

/* Pick a backdrop. "custom" with no photo stored opens the file
   picker instead of switching to an empty backdrop. */
function selectBackdrop(id) {
  if (id === "custom" && !customBgData) { openBgPicker(); return; }
  backdrop = id;
  saveState(); // persists the llt.bg choice
  applyBackdrop();
  renderBackdropPicker();
}

function openBgPicker() { bgFileInputEl.click(); }

/* Picker chrome: which option reads active, and the Change/Remove
   row only shows when a custom photo is actually stored. */
function renderBackdropPicker() {
  document.querySelectorAll("#backdropOptions .bg-opt").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.bg === backdrop);
  });
  bgCustomRowEl.classList.toggle("hidden", !(backdrop === "custom" && customBgData));
}

/* Short note under the picker (saved, too big, not a photo…).
   Fades on its own after a few seconds. */
let bgNoteTimer = null;
function showBgNote(msg) {
  bgNoteEl.textContent = msg;
  bgNoteEl.classList.remove("hidden");
  clearTimeout(bgNoteTimer);
  bgNoteTimer = setTimeout(() => bgNoteEl.classList.add("hidden"), 3500);
}

/* Shrink a picked photo to at most 1280px wide and re-encode it as
   JPEG quality 0.7, so it fits in localStorage (~5MB). Calls done()
   with the data URL, or shows a note and calls done(null) if the
   file can't be read or drawn. */
function downscalePhoto(file, done) {
  const reader = new FileReader();
  reader.onerror = () => { showBgNote("Couldn't read that photo — try another one."); done(null); };
  reader.onload = () => {
    const img = new Image();
    img.onerror = () => { showBgNote("That file didn't look like a photo — try another one."); done(null); };
    img.onload = () => {
      const MAX_W = 1280;
      const scale = Math.min(1, MAX_W / img.width);
      const w = Math.max(1, Math.round(img.width * scale));
      const h = Math.max(1, Math.round(img.height * scale));
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const ctx = canvas.getContext("2d");
      if (!ctx) { showBgNote("Couldn't save that photo — try another one."); done(null); return; }
      ctx.drawImage(img, 0, 0, w, h);
      let dataUrl;
      try { dataUrl = canvas.toDataURL("image/jpeg", 0.7); }
      catch (e) { showBgNote("Couldn't save that photo — try another one."); done(null); return; }
      done(dataUrl);
    };
    img.src = reader.result;
  };
  reader.readAsDataURL(file);
}

document.querySelectorAll("#backdropOptions .bg-opt").forEach((btn) => {
  btn.addEventListener("click", () => selectBackdrop(btn.dataset.bg));
});
bgChangeBtnEl.addEventListener("click", openBgPicker);
bgRemoveBtnEl.addEventListener("click", () => {
  try { localStorage.removeItem("llt.customBg"); } catch (e) { /* no-op */ }
  customBgData = null;
  if (backdrop === "custom") backdrop = "live";
  saveState();
  applyBackdrop();
  renderBackdropPicker();
  showBgNote("Photo removed — back to the live studio.");
});
bgFileInputEl.addEventListener("change", () => {
  const file = bgFileInputEl.files && bgFileInputEl.files[0];
  bgFileInputEl.value = ""; // let the same file be picked again later
  if (!file) return; // user cancelled the picker — nothing changes
  if (!file.type || file.type.indexOf("image/") !== 0) {
    showBgNote("Pick an image file.");
    return;
  }
  downscalePhoto(file, (dataUrl) => {
    if (!dataUrl) return;
    // Pre-check the size before touching storage: localStorage is
    // ~5MB total, and a failed write must never lose the old photo.
    if (dataUrl.length > 2000000) {
      showBgNote("That photo is too big to save — try a smaller one.");
      return;
    }
    try {
      localStorage.setItem("llt.customBg", dataUrl);
    } catch (e) {
      showBgNote("That photo is too big to save — try a smaller one.");
      return;
    }
    customBgData = dataUrl;
    backdrop = "custom";
    saveState(); // persists the llt.bg choice
    applyBackdrop();
    renderBackdropPicker();
    showBgNote("Photo saved — it stays on this device.");
  });
});

/* Backdrop parallax: the picture drifts a few px opposite the
   pointer, so it feels alive without ever distracting from the
   hearts. Subtle on purpose — max 8px sideways, 6px up/down.
   The Ken Burns pan/zoom runs on the inner .bg-photo element, so
   the two transforms compose instead of fighting. */
let lastPointer = { x: window.innerWidth / 2, y: window.innerHeight / 2 };
function updateParallax(x, y) {
  lastPointer = { x, y };
  if (backdrop === "live" || !bgParallaxEl) return;
  const r = playArea.getBoundingClientRect();
  if (!r.width || !r.height) return;
  const nx = Math.max(-1, Math.min(1, ((x - (r.left + r.width / 2)) / r.width) * 2));
  const ny = Math.max(-1, Math.min(1, ((y - (r.top + r.height / 2)) / r.height) * 2));
  bgParallaxEl.style.transform = `translate(${(-nx * 8).toFixed(1)}px, ${(-ny * 6).toFixed(1)}px)`;
}
document.addEventListener("pointermove", (e) => updateParallax(e.clientX, e.clientY), { passive: true });
window.addEventListener("resize", () => updateParallax(lastPointer.x, lastPointer.y));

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

/* Fake viewers chime in. The feed gets faster as your total heats up,
   so doing well makes it harder — like a live going viral. */
function scheduleFeed() {
  clearTimeout(feedTimer);
  const feedMs = mode === "endless" ? 1600 : LEVELS[level].feedMs;
  const hype = Math.min(totalLikes, 60) / 60; // 0..1 as your total grows
  const ms = Math.max(500, feedMs * (1 - hype * 0.45));
  feedTimer = setTimeout(() => {
    if (gameState === "playing") addFeedItem(pick(FAKE_NAMES), pick(FAKE_MSGS), false);
    scheduleFeed();
  }, ms);
}

/* Send a comment (quick chip or typed). Counts toward the level's
   comment target whenever you're playing — comments are cumulative,
   like the likes. */
function sendComment(text) {
  text = (text || "").trim();
  if (!text) return;
  addFeedItem("you", text, true);
  if (gameState === "playing" && mode === "trainer") {
    totalComments++;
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
  /* Resolved Dec 8, 2026 (Ben's search): on TikTok you CAN comment
     during a Live without breaking a like streak — commenting and
     liking run together. So Enter just sends the comment; it never
     touches the combo or the total. (Stopping taps for too long
     while typing still costs you, because hearts keep expiring —
     see the focus/blur handling below.) */
  sendComment(commentInput.value);
});

/* While the comment box is focused, the combo timer pauses (see loop)
   — but hearts still expire, so you can't linger on the keyboard. */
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
   up and fades, like the hearts floating up a live. Colored to match
   the heart that popped, so a flush run reads at a glance. */
function floatPlusOne(clientX, clientY, color) {
  const area = playArea.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "float-one";
  el.innerHTML = heartSVG("float-heart", color) + `<span>+1</span>`;
  el.style.left = `${clientX - area.left}px`;
  el.style.top = `${clientY - area.top}px`;
  floatLayer.appendChild(el);
  setTimeout(() => el.remove(), 900);
}

/* Trap penalty float: a red "-5" that floats up and fades when you
   tap a booby-trap heart. */
function floatMinus(clientX, clientY, lost) {
  const area = playArea.getBoundingClientRect();
  const el = document.createElement("div");
  el.className = "float-minus";
  el.textContent = `-${lost}`;
  el.style.left = `${clientX - area.left}px`;
  el.style.top = `${clientY - area.top}px`;
  floatLayer.appendChild(el);
  setTimeout(() => el.remove(), 900);
}

/* Screen shake on a trap tap: a quick jolt so the penalty lands. */
function shakePlayArea() {
  playArea.classList.remove("shake");
  void playArea.offsetWidth; /* restart the animation */
  playArea.classList.add("shake");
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
  sizeSlashCanvas();
});

/* ---------------- Music: Austin Barrett, one song per level ----------------
   Four real songs by Austin Barrett (Fed Sheeran), in music/ — each
   level plays its own song on loop, and the track switches when you
   change levels. The "Now Playing" strip above the play area shows
   the track title and artist while a song is playing.

   Mobile browsers block autoplay, so music starts only from a user
   gesture: the ♫ toggle in the top bar. The toggle lives in the top
   bar (not inside a mode), so it works in Trainer and Slice Mode
   alike. Slice Mode plays the 8-bit version of the same song
   (music/8bit/ — downsampled to 11025 Hz and bitcrushed, so it
   sounds like an old-school video game), and going back to a
   Trainer level swaps back to the normal version. The
   preference saves in localStorage; on the next visit it arms a
   one-time tap listener, since audio still can't start without a
   gesture. The pop blip (playPop) is the catch sound — short and
   quiet, throttled so a cluster tap or a fast swipe is one pop. */

const ARTIST = "Austin Barrett";

/* One song per level, in this order. Filenames are the clean,
   URL-safe names in music/; titles are the real track names.
   file8 is the 8-bit version (music/8bit/) — Slice Mode plays the
   crunchy old-school-video-game version of the same song. The MP3s
   live in the repo now (pushed with Ben's GitHub token), so the
   game serves them straight from GitHub Pages. */
const TRACKS = {
  1: { file: "music/one-in-a-million.mp3", file8: "music/8bit/one-in-a-million.mp3", title: "ONE IN A MILLION" },
  2: { file: "music/in-the-static.mp3",    file8: "music/8bit/in-the-static.mp3",    title: "IN THE STATIC" },
  3: { file: "music/i-told-you-so.mp3",    file8: "music/8bit/i-told-you-so.mp3",    title: "I TOLD YOU SO" },
  4: { file: "music/fly-all-night.mp3",    file8: "music/8bit/fly-all-night.mp3",    title: "FLY ALL NIGHT" },
};

/* Which file a level's song plays from right now: the 8-bit version
   in Slice Mode, the normal version everywhere else. */
function trackFileFor(l) {
  const track = TRACKS[l] || TRACKS[1];
  return mode === "slice" ? track.file8 : track.file;
}

/* One shared player: the song loops while its level is being played,
   and switching levels just swaps the source. Modest volume so it
   sits behind the gameplay. */
const trackAudio = new Audio();
trackAudio.loop = true;
trackAudio.volume = 0.35;
trackAudio.preload = "auto";

let musicOn = false;
let currentTrackLevel = 1; // which level's song is loaded right now

/* The pop blip still uses a tiny Web Audio context (no file, just a
   blip) — created lazily on the first user gesture. */
let audioCtx = null;
let sfxBus = null;    // gain for the pop blip
let lastPopAt = 0;

/* Create (or resume) the pop-blip AudioContext. Must be called from
   a user gesture the first time — mobile browsers block it otherwise.
   Best effort only: the MP3 player doesn't need it. */
function ensureAudio() {
  if (!audioCtx) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return false;
    audioCtx = new AC();
    sfxBus = audioCtx.createGain();
    sfxBus.gain.value = 0.10;
    sfxBus.connect(audioCtx.destination);
  }
  if (audioCtx.state === "suspended") audioCtx.resume();
  return true;
}

/* Show (or hide) the Now Playing strip. Visible only while a song
   is actually playing. In Slice Mode it notes the 8-bit version. */
function updateNowPlaying() {
  const track = TRACKS[currentTrackLevel];
  npTitleEl.textContent = track.title + (mode === "slice" ? " (8-bit)" : "");
  nowPlayingEl.classList.toggle("hidden", !musicOn);
}

/* Load a level's song (swapping the source only if it changed) and
   play it if music is on. Called on every level start and on
   entering Slice Mode — entering Slice Mode swaps the same song to
   its 8-bit version, and going back to a Trainer level swaps it
   back to the normal version. */
function loadTrackForLevel(l) {
  const file = trackFileFor(l);
  if (currentTrackLevel !== l || !trackAudio.src || !trackAudio.src.endsWith(file)) {
    currentTrackLevel = l;
    trackAudio.src = file;
    trackAudio.load();
  }
  updateNowPlaying();
  if (musicOn) {
    const p = trackAudio.play();
    if (p && p.catch) p.catch(() => { /* autoplay blocked — the toggle retries on the next tap */ });
  }
}

/* The catch sound: a short sine blip that rises 700 → 1150 Hz.
   Throttled to one pop per 45 ms, so a cluster tap or a fast swipe
   is a single pop, not a burst. Silent until audio exists (music
   doesn't have to be on — the toggle is what unlocks the context). */
function playPop() {
  if (!audioCtx || audioCtx.state !== "running") return;
  const now = performance.now();
  if (now - lastPopAt < 45) return;
  lastPopAt = now;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(700, t);
  osc.frequency.exponentialRampToValueAtTime(1150, t + 0.06);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(1, t + 0.008);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.09);
  osc.connect(g);
  g.connect(sfxBus);
  osc.start(t);
  osc.stop(t + 0.1);
}

/* Trap buzz: a low, harsh square-wave buzz when you tap a trap heart.
   Unmistakable next to the soft pop. */
function playTrap() {
  if (!audioCtx || audioCtx.state !== "running") return;
  const t = audioCtx.currentTime;
  const osc = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  osc.type = "square";
  osc.frequency.setValueAtTime(140, t);
  osc.frequency.setValueAtTime(110, t + 0.12);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.linearRampToValueAtTime(0.5, t + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, t + 0.25);
  osc.connect(g);
  g.connect(sfxBus);
  osc.start(t);
  osc.stop(t + 0.26);
}

/* Flush fanfare: three quick rising triangle blips. */
function playFlush() {
  if (!audioCtx || audioCtx.state !== "running") return;
  const t = audioCtx.currentTime;
  [523, 659, 784].forEach((freq, i) => {
    const osc = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    osc.type = "triangle";
    osc.frequency.setValueAtTime(freq, t + i * 0.07);
    g.gain.setValueAtTime(0.0001, t + i * 0.07);
    g.gain.linearRampToValueAtTime(0.8, t + i * 0.07 + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + i * 0.07 + 0.18);
    osc.connect(g);
    g.connect(sfxBus);
    osc.start(t + i * 0.07);
    osc.stop(t + i * 0.07 + 0.2);
  });
}

/* The toggle: ♫ on, 🔇 off. Persists the preference. */
function setMusic(on, { save = true } = {}) {
  musicOn = on;
  if (save) {
    try { localStorage.setItem("llt.musicOn", on ? "1" : "0"); } catch (e) { /* no-op */ }
  }
  musicBtn.textContent = on ? "♫" : "🔇";
  musicBtn.classList.toggle("on", on);
  musicBtn.setAttribute("aria-pressed", String(on));
  updateNowPlaying();
  if (on) {
    // Make sure a track is loaded (the toggle can be hit from the
    // menu before any level has started).
    loadTrackForLevel(currentTrackLevel);
  } else {
    trackAudio.pause();
  }
}

musicBtn.addEventListener("click", () => {
  ensureAudio(); // best effort — unlocks the pop blip; the MP3 doesn't need it
  setMusic(!musicOn);
});

/* Restore the music preference. Audio still can't start until a user
   gesture, so if the preference is on, arm a one-time tap listener
   that starts the song on the first tap anywhere. */
let musicPrefOn = false;
try { musicPrefOn = localStorage.getItem("llt.musicOn") === "1"; } catch (e) { /* no-op */ }
if (musicPrefOn) {
  musicBtn.textContent = "♫";
  musicBtn.classList.add("on");
  musicBtn.setAttribute("aria-pressed", "true");
  const armMusic = () => {
    document.removeEventListener("pointerdown", armMusic);
    if (musicPrefOn && !musicOn) setMusic(true, { save: false });
  };
  document.addEventListener("pointerdown", armMusic);
}

/* ---------------- Googly eyes ---------------- */
/* The pupils follow the pointer, so the rock and the streamer watch you play. */
const petRockEl = $("petRock");
const sPupils = document.querySelectorAll(".s-eye-pupil");
const sEyes = document.querySelectorAll(".s-eye");
const moveEyes = (x, y) => {
  if (petRockEl) {
    const pupils = petRockEl.querySelectorAll(".pupil");
    const eyes = petRockEl.querySelectorAll(".eye");
    eyes.forEach((eye, i) => {
      const r = eye.getBoundingClientRect();
      const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
      const dx = x - cx, dy = y - cy;
      const d = Math.hypot(dx, dy) || 1;
      const max = 5; /* pupils stay inside the white of the eye */
      pupils[i].style.transform = `translate(${(dx / d) * Math.min(max, d / 12)}px, ${(dy / d) * Math.min(max, d / 12)}px)`;
    });
  }
  /* Silhouette pupils: same idea, in SVG units. */
  sEyes.forEach((eye, i) => {
    const r = eye.getBoundingClientRect();
    const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    const dx = x - cx, dy = y - cy;
    const d = Math.hypot(dx, dy) || 1;
    const max = 3.5;
    sPupils[i].style.transform = `translate(${(dx / d) * Math.min(max, d / 14)}px, ${(dy / d) * Math.min(max, d / 14)}px)`;
  });
};
document.addEventListener("pointermove", (e) => moveEyes(e.clientX, e.clientY), { passive: true });

/* ---------------- Boot ---------------- */
loadState();
renderLevels();
renderMissions();
renderMenuMode();
updateMissionLine();
updateViewers();
applyBackdrop();
renderBackdropPicker();
