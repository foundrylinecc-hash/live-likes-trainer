# Live Likes Trainer

A social media live "likes" trainer. Like a TikTok viewer contest — most likes wins.

Two modes:

- **Trainer** (default): true to TikTok — likes are taps, not swipes. Bouncing hearts are the likes — TikTok-style red/pink gradient hearts. Tap them to catch them: a tap busts a cluster, so hearts stacked or lined up near your tap pop together and a lone heart pops alone. Keep tapping without stopping, and comment while you tap. Two scores, like TikTok's official Live Month contests: **TOTAL LIKES** is the running total — it only goes up, and it clears the level. **COMBO** is your current unbroken run (x1, x2, x3…) — stop tapping for about 2.5 seconds and the combo fades, but your total likes are never lost. Hearts that sit too long pop and break your combo (your total is safe). Every tap shows a finger pressing the heart, and caught likes float up as little hearts, just like a TikTok live.
- **Slice Mode**: a fun arcade extra. Swipe across the hearts to slice them — every heart your swipe touches pops, +1 each. No sets, no levels, no comments — just slice as many as you can and beat your best run. (Deliberately not named after a certain fruit-slicing game — that name is trademarked.)

## How to play (Trainer)

1. **Pick a level.** Level 1 is one finger, Level 2 is two fingers, Level 3 is three, Level 4 is four. Clearing a level unlocks the next one. The finger count is the level's design, not a hard lock — each level's ball count, speed, and expiry are tuned so Level 1 is comfortable with one finger and Level 4 needs all four to keep up.
2. **Tap the hearts** to catch likes. Each heart caught is +1 like — a finger presses the heart and a little heart floats up. A tap busts a cluster: any hearts within about 50px of your tap pop along with the one you tapped, so a stacked or lined-up bunch clears in one tap and a lone heart pops alone. No swiping — TikTok likes are taps.
3. **Keep tapping to build your combo.** The combo is your current unbroken run, shown as x1, x2, x3… on the thin bar under your best combo. Stop tapping for about 2.5 seconds and the combo fades — but your total likes stay counted. The bar shows how much "keep tapping" time you have left before the combo fades.
4. **Comment while you tap.** Fire a quick comment (🔥, "let's go", "W"…) with one finger while another finger keeps tapping likes — or type one in the comment box. Fake viewers are chatting in the feed the whole time.
5. **Watch the hearts expire.** The ring around each heart is its timer. If a heart sits untapped too long, it pops and breaks your combo (your total is safe). Higher levels give you less time.
6. **Clear the level** by hitting the like target **and** sending the comment target. Your totals count across the whole level — no need for one unbroken run, just like TikTok's Live Month contests:

   | Level | Fingers | Like target | Comments to send |
   |-------|---------|-------------|------------------|
   | 1 | 1 | 25 likes | 1 |
   | 2 | 2 | 50 likes | 1 |
   | 3 | 3 | 75 likes | 2 |
   | 4 | 4 | 100 likes | 2 |

7. **Best combo** = most likes in one unbroken run, tracked per level. It saves on your device and shows on the level select screen. Your total likes are the real contest score; the combo is the skill to chase.
8. **Watch for trap hearts.** About 1 in 5 hearts is a booby trap: dark gray with a white X and a red ring, the wrong color on purpose. Tap one and you lose 5 likes (never below zero) and your combo breaks, with a red "-5", a buzz, and a screen shake. Traps never pop as part of a cluster, so a good tap near a trap stays safe. Let a trap expire and it just fades away, no harm done. Slice Mode has no traps.

Doing well makes it harder: the fake viewer count climbs as your total likes climb, and the comment feed gets faster and busier at higher levels — like a live going viral.

## Slice Mode

Pick "Slice Mode" on the menu and hit Start Slicing. Five hearts bounce around with a generous 8-second timer — swipe (touch drag on your phone, mouse drag on a computer) across them to slice them. Every heart your swipe touches pops, +1 each, with a glowing slash trail showing where your swipe went. A tap on a single heart slices just that one. Hearts that sit too long pop on their own, so slice them first. No sets, no levels, no comments — your best run saves on your device, separate from Trainer high scores. The comment feed and comment box hide in Slice Mode so you get a bigger play area. Tap Menu to switch back to Trainer.

## How to run it

No build step, no sign-in, no server. Just static files.

- **On your phone or computer:** open `index.html` in any modern browser.
- **On GitHub Pages:** push this folder to a repo, turn on Pages (Settings → Pages → deploy from branch), and open the link. Anyone with the link can play.

## Visuals

The hearts and finger are drawn with inline SVG and emoji — no external image files, so the game stays a single self-contained folder for GitHub Pages. The likes are TikTok-style red/pink gradient hearts (one shared SVG gradient), the expiry ring wraps each heart, and every tap spawns a finger-press indicator with a ripple at the tap point. Caught likes float up as little gradient hearts. In Slice Mode, swipes leave a glowing slash trail (pink glow, white core) drawn on a canvas over the play area.

The play area looks like a real live now (Options A + C combined): an animated streamer silhouette bobs, nods, and gestures behind the hearts, with a pulsing ring light, a shelf, and a lamp — and live-UI distractions keep pulling your eye away: a @dj_live avatar chip in the corner, gift emojis floating up the side, and occasional alert banners. The background never blocks a tap and never touches any score. The game's own comment feed and viewer count cover the scrolling feed and the jumping viewers.

## Custom backdrops

The picture behind the hearts is switchable from the **🎨 Backdrop** picker on the menu. Four options:

- **📺 Live Studio** — the default: the animated streamer silhouette in the room, with the gift emojis and alert banners.
- **🎭 Dark Stage** — a dark stage gradient with soft pink and blue light.
- **✨ Starfield** — a slowly twinkling night sky.
- **🖼️ My Photo** — your own picture as the backdrop.

**My Photo:** tap it and pick an image from your device. The game shrinks it to at most 1280px wide and saves it as a JPEG on your device (localStorage) — it never leaves the device, and it only lives on the device you picked it on. Picking a photo that's still too big to store just shows a short note and keeps your old backdrop; nothing breaks. **Change photo…** swaps it for another one, **Remove photo** deletes it and goes back to the Live Studio.

The photo slowly pans and zooms (a Ken Burns drift, about 36 seconds a loop) and shifts a few pixels opposite your finger while you play, so it feels alive without ever distracting from the hearts. A soft dark overlay sits over it so the hearts stay readable over a bright photo. Switching backdrops applies instantly and never restarts a game in progress — the picker lives in the menu, so you pick between games. Your choice saves on your device, and the Live Studio stays the default until you pick something else.

## Files

- `index.html` — the page: live header, score HUD, play area, comment feed, comment controls, level select and level-clear screens.
- `style.css` — all the styling, mobile-first.
- `app.js` — all the game logic, commented so you can follow it.
- `music/` — the four Austin Barrett songs, one per level (`one-in-a-million.mp3`, `in-the-static.mp3`, `i-told-you-so.mp3`, `fly-all-night.mp3`), plus `music/8bit/` with the 8-bit versions Slice Mode plays.
- `README.md` — this file.
- `background-options.html` — the demo page used to pick the live background style (Options A, B, C). Not part of the game itself.

## Music

Tap the ♫ button in the top bar to play the soundtrack — four real songs by **Austin Barrett** (Fed Sheeran), one per level, in `music/`. Each level plays its own song on loop, and the track switches when you change levels. A "Now Playing" strip above the play area shows the track title and artist while a song is playing. It starts only when you tap the button (phones block autoplay otherwise), and the same toggle mutes it — it works in Trainer and Slice Mode, and your preference saves on your device. Catching a heart also plays a short, quiet pop blip.

**Slice Mode goes 8-bit:** in Slice Mode the same song plays as a crunchy 8-bit version (downsampled to 11025 Hz and bitcrushed with ffmpeg, so it sounds like an old-school video game), and the Now Playing strip notes it as "(8-bit)". Going back to a Trainer level swaps back to the normal version. The ♫ toggle still mutes it in Slice Mode.

| Level | Song | Artist |
|-------|------|--------|
| 1 | ONE IN A MILLION | Austin Barrett |
| 2 | IN THE STATIC | Austin Barrett |
| 3 | I TOLD YOU SO | Austin Barrett |
| 4 | FLY ALL NIGHT | Austin Barrett |

## Resolved: Enter and commenting

Pressing Enter in the comment box just sends the comment — it never touches your combo or your total. On TikTok you can comment during a Live without breaking a like streak, and the game matches that: commenting and liking run together. (Stopping taps for too long while typing still costs you, because hearts keep expiring.)

## Side Missions

Three little jobs run alongside the levels, so there's something to chase after the four levels are cleared. They save on your device once done:

- **🔥 Hot Streak** — hit a 25-combo in one run (Trainer or Endless).
- **🧤 Clean Hands** — clear a level without tapping a trap heart.
- **💧 No Drop** — clear a level without letting a single good heart expire.

Your progress shows in one line under the flush meter while you play, and the menu has the full checklist.

## Ideas for later

- A "gift" or "follow" notification you have to acknowledge mid-combo.
- A timer / endurance mode: how long can you keep one combo alive?
