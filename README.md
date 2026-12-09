# Live Likes Trainer

A social media live "likes" trainer. Like a TikTok viewer contest — most likes wins.

Two modes:

- **Trainer** (default): true to TikTok — likes are taps, not swipes. Bouncing hearts are the likes — TikTok-style red/pink gradient hearts. Tap them to catch them: a tap busts a cluster, so hearts stacked or lined up near your tap pop together and a lone heart pops alone. Keep tapping without stopping, and comment while you tap. If you stop, the set ends and your count banks. Hearts that sit too long pop and break your set. Every tap shows a finger pressing the heart, and caught likes float up as little hearts, just like a TikTok live.
- **Slice Mode**: a fun arcade extra. Swipe across the hearts to slice them — every heart your swipe touches pops, +1 each. No sets, no levels, no comments — just slice as many as you can and beat your best run. (Deliberately not named after a certain fruit-slicing game — that name is trademarked.)

## How to play (Trainer)

1. **Pick a level.** Level 1 is one finger, Level 2 is two fingers, Level 3 is three, Level 4 is four. Clearing a level unlocks the next one. The finger count is the level's design, not a hard lock — each level's ball count, speed, and expiry are tuned so Level 1 is comfortable with one finger and Level 4 needs all four to keep up.
2. **Tap the hearts** to catch likes. Each heart caught is +1 like — a finger presses the heart and a little heart floats up. A tap busts a cluster: any hearts within about 50px of your tap pop along with the one you tapped, so a stacked or lined-up bunch clears in one tap and a lone heart pops alone. No swiping — TikTok likes are taps.
3. **Keep tapping.** A set is one continuous burst of liking. Stop tapping for about 2.5 seconds and the set ends — your likes bank, and the next set starts from zero. The thin bar under your best score shows how much "keep tapping" time you have left.
4. **Comment while you tap.** Fire a quick comment (🔥, "let's go", "W"…) with one finger while another finger keeps tapping likes — or type one in the comment box. Fake viewers are chatting in the feed the whole time.
5. **Watch the hearts expire.** The ring around each heart is its timer. If a heart sits untapped too long, it pops and breaks your set. Higher levels give you less time.
6. **Clear the level** by hitting the like target **and** sending the comment target in a single set:

   | Level | Fingers | Like target | Comments to send |
   |-------|---------|-------------|------------------|
   | 1 | 1 | 25 likes | 1 |
   | 2 | 2 | 50 likes | 1 |
   | 3 | 3 | 75 likes | 2 |
   | 4 | 4 | 100 likes | 2 |

7. **High score** = most likes in a single set, tracked per level. It saves on your device and shows on the level select screen.

Doing well makes it harder: the fake viewer count climbs as you bank likes in a set, and the comment feed gets faster and busier at higher levels — like a live going viral.

## Slice Mode

Pick "Slice Mode" on the menu and hit Start Slicing. Five hearts bounce around with a generous 8-second timer — swipe (touch drag on your phone, mouse drag on a computer) across them to slice them. Every heart your swipe touches pops, +1 each, with a glowing slash trail showing where your swipe went. A tap on a single heart slices just that one. Hearts that sit too long pop on their own, so slice them first. No sets, no levels, no comments — your best run saves on your device, separate from Trainer high scores. The comment feed and comment box hide in Slice Mode so you get a bigger play area. Tap Menu to switch back to Trainer.

## How to run it

No build step, no sign-in, no server. Just static files.

- **On your phone or computer:** open `index.html` in any modern browser.
- **On GitHub Pages:** push this folder to a repo, turn on Pages (Settings → Pages → deploy from branch), and open the link. Anyone with the link can play.

## Visuals

The hearts and finger are drawn with inline SVG and emoji — no external image files, so the game stays a single self-contained folder for GitHub Pages. The likes are TikTok-style red/pink gradient hearts (one shared SVG gradient), the expiry ring wraps each heart, and every tap spawns a finger-press indicator with a ripple at the tap point. Caught likes float up as little gradient hearts. In Slice Mode, swipes leave a glowing slash trail (pink glow, white core) drawn on a canvas over the play area.

## Files

- `index.html` — the page: live header, score HUD, play area, comment feed, comment controls, level select and level-clear screens.
- `style.css` — all the styling, mobile-first.
- `app.js` — all the game logic, commented so you can follow it.
- `README.md` — this file.

## Open question (not baked in)

Does pressing Enter in the comment box end the set on TikTok, the same way stopping likes does? For now, Enter just sends the comment and the set keeps running — commenting and liking run together. The exact spot to change is marked with an `OPEN QUESTION` comment in `app.js`, in the comment input's Enter handler.

## Ideas for later

- A pop sound when you catch a heart.
- A "gift" or "follow" notification you have to acknowledge mid-set.
- A timer / endurance mode: how long can you keep one set alive?
