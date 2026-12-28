# Games

## DAYBOOK — contracting work + gym tracker (phone app, works offline)

A personal app for running contracting work and training from one place. Open it on your phone and add it to the
home screen; it then launches full-screen and works without signal on a job site or in a basement gym.

**Open it:** <https://broday6.github.io/Games/daybook/> (after this branch is merged and Pages deploys).
On iPhone: Safari → Share → *Add to Home Screen*. On Android: Chrome menu → *Install app*.

**Work**
- **Schedule** — week view of site visits and personal routines with tap-to-call and tap-for-directions. Items can
  repeat on chosen weekdays (e.g. workouts Mon/Tue/Thu/Fri at 5:40), skip a single day, and workout items get a Start
  button that opens your next gym template. Export a week, or a repeating series, as an
  `.ics` file so visits land in your phone's calendar with a 30-minute reminder.
- **Jobs and clients** — status (lead → quoted → scheduled → in progress → complete), hourly or fixed price, per-job
  hours, costs, what's left to bill, and your **effective hourly rate** (earnings minus costs, divided by hours).
- **Time clock** — clock in to a job with one tap; the clock keeps running if you close the app. Manual entries with
  unpaid breaks. CSV export.
- **Expenses and mileage** — materials, fuel, tools, subs, permits; mileage at your per-mile rate; mark items billable
  and set a materials markup.
- **Invoices** — built from a job's unbilled hours (one line per day) and billable expenses, so nothing gets billed
  twice. Edit lines, add sales tax, print or save as PDF, copy as text, or email. Tracks sent, overdue and paid.
- **Money** — monthly and year-to-date invoiced, collected, spent, net and a tax set-aside; CSV exports for your accountant.

**Fitness** (the Gym tab, now with its own scoreboard look)
- **Coach**: a cutting plan to a lean body-fat goal while keeping muscle. You enter height (feet and inches, or cm),
  weight and body fat three ways: pick the description that looks like you, measure waist/neck (and hips) for a
  Navy-method estimate, or type a known number. Then your activity, a goal and a pace (0.5–1% of body weight a week).
  It sets daily calories, protein (about 1 g per lb of goal weight), carbs, fat and steps; tracks a smoothed weight
  trend and weekly rate; estimates body fat from lean mass between weekly measurements; learns your real calorie burn
  from two weeks of weigh-ins and food logs; and posts notes with one-tap fixes (too fast, stalled, protein short,
  short sleep, strength slipping, diet break due, goal reached). Unsafe goals and calories below a floor are refused.
- **Recovery score** from the morning check-in (sleep, energy) and the prior evening's stress, shown on the Coach and at
  the top of each workout with what to change today.
- **Strength check**: each lift's best estimated 1RM over the last 3 weeks vs the 3 before (up, holding, slipping).
- **Fuel**: calories and macros against targets, quick-add favorites, custom foods, and (inside Claude) a meal
  description that Claude turns into logged items. Steps and cardio feed the Body ring on rest days.

**Gym**
- Workout logger with templates (Push / Pull / Legs / Upper / Lower to start, fully editable) and a rotation that
  suggests what's next.
- **Progression suggestions** on every exercise (double progression: hit the top of the rep range on every set,
  then add the smallest jump). The suggested weight and reps are pre-filled, so tapping ✓ logs the set.
- **PR detection** by estimated 1-rep max, **rest timer** with sound and vibration, and the screen stays awake mid-workout.
- **Bluetooth heart-rate straps** (Polar, Garmin, Wahoo, Coros…) show live BPM and zones and save average and max
  per workout. Chrome/Edge on Android or desktop; iPhone browsers don't support Bluetooth.
- **Voice logging** — tap the mic and say "225 for 8 at RPE 8".
- Progress charts per lift, weekly hard sets per muscle group, body-weight log with a 7-day average, and tools:
  plate calculator, 1RM percentages, warm-up sets, RPE guide.

**Life**
- **Check-ins that ask how you're doing.** Morning: sleep, energy, mood, and pick up to three things to focus on
  today, with your schedule and due to-dos shown for context. Evening: mood, stress, check off your focus items
  (unfinished ones roll to tomorrow), habits, win of the day, and a rotating reflection question. Weekly review:
  the week in numbers (hours, money collected, workouts, to-dos done, average mood and sleep), a goal check that
  asks for your latest numbers, and four reflection questions. Today shows whichever check-in is due.
- **Reminders**: *More → Check-ins → Add reminders to my calendar* puts daily and weekly prompts in your phone's
  calendar with a link back to the app.
- **Patterns**: 30-day mood, energy and sleep charts, week-over-week changes, and comparisons such as mood on
  training days vs rest days, energy after 7+ hours of sleep, long workdays, and habit days.
- **To-dos**: due dates, categories, linked jobs, notes, a star for today's focus, quick snooze, and repeats
  (daily, weekdays, chosen weekdays such as Mon & Thu, weekly, every 2 weeks, monthly, quarterly for estimated taxes,
  yearly), and Work / Personal / Home filters.
- **Bills**: what you owe, how much, how often (weekly to yearly, or one time), category and whether it's on autopay.
  Bills due within their reminder window show on Today with a one-tap Paid that logs the amount and moves the bill to
  its next date (skip a cycle when needed). Autopay bills log themselves once their date passes. Totals for the next
  7 days, paid this month and the monthly cost; paused bills are kept but not counted.
- **Goals** with progress bars and pace (on track / behind). Track by hand, or automatically from body weight,
  workouts logged, money collected or hours worked.
- **Habits** with a 7-day grid and streaks, and a searchable **journal** of every check-in (exportable as Markdown).

**Inside Claude** (the claude.ai published copy): your data syncs to your Claude account, so it is the same on your
phone and computer and Claude can read and update it from a chat. An **Ask Claude** button lets you change things by
talking ("move Bible study to 6:30", "plan my day", "how did this week go?"); every change it makes can be undone.

**Today** shows one thing up next (start the workout, check in, what's on now or next), then a short list of what's
due (to-dos, follow-ups, bills) and three tappable numbers: weight, food left for the day, and steps. An abandoned
workout with nothing logged clears itself, and missed follow-ups read "due since" instead of a growing overdue count.

**People and follow-ups**: the people you keep up with, each with a rhythm (every N days, or set weekdays). Log a
call, text or visit and the next follow-up is scheduled; overdue ones show on Today.

**Weekly training plan**: pick a template for each training weekday, or match your scheduled workout days in one tap
(alternating Upper and Lower), so Start opens the right session. A workout left open from an earlier day gets a prompt
to save it to that day or discard it.

**Themes**: six complete looks, each with its own typefaces, colors, shapes and card style, in light and dark:
Chalk Line, Field Notes (kraft paper and typewriter type), Blueprint, Iron (gym-floor graphite and poster type), Sunday
(sage and a soft serif) and Job Site (maximum contrast and big type for full sun). Text size, spacing and a floating or
edge tab bar are separate options under More → Appearance. **Make it yours** in the same place changes any theme's
accent color (swatches or any color, with text kept readable), headline and body fonts, corner shape, card style and
heading case.

**Estimates**: quote a job before you do it. Line items (with one-tap Labor at your rate, Materials, Disposal,
Equipment, Permit, Travel), tax, a deposit percentage and how long the price holds; print or save as PDF with a
signature line, copy as text, email or text it to the client. A sent estimate with no answer after 3 days shows under
Needs attention with a ready-made follow-up. When the client says yes, one tap turns it into a fixed-price job and,
if you want, a deposit invoice. Work shows what's out for approval, what you've won and your win rate. Ask Claude can
draft one from a sentence ("estimate gutters for Dana, 6 hours plus $640 materials, 30% down").

**Snap your meal**: in Log food, take a photo and Claude lists each food with a portion, calories and protein; fix
anything that looks off, then log it in one tap.

**Workout done** card after every session: time, sets, volume against the last time you did that workout, personal
records with a small celebration, muscles worked, weeks in a row, and a copyable summary. **Your week** recap (on
Today at the end and start of the week, and any week from You) puts training, weight, food, money collected and
invoiced, estimates, to-dos, follow-ups and habits on one card, with the week's best moment and one thing to aim at.

**Layout**: four tabs (Today, Work, Train, You) and a **+** button in the middle of the tab bar. The + opens one box
that understands what you type: `138.4` logs your weight, `$45 gas` an expense, `40 miles to the yard` mileage,
`chicken and rice 650 cal 45g` a meal, `called Sam` a follow-up, and anything else becomes a to-do with its date and
time. Tiles under the box open the full form for each kind of entry. **Work** opens on what you're owed, what needs
attention (overdue invoices, finished jobs not invoiced, billable costs not on a job, empty drafts) and your open jobs;
schedule, invoices, time, money and clients are one tap in. **Train** opens on today's session, the coach in brief and
links to progress, history, plan and tools. Starting a workout switches to **focus mode**: one exercise at a time, big
+/− buttons for weight and reps prefilled from your last session or the progression suggestion, an optional "reps
left" tap, and the rest timer across the bottom. **You** holds check-ins, to-dos, people, habits, bills, goals and the
journal, with settings underneath.

**Make it yours**: rearrange or hide Today's sections, write your own check-in questions and choose which scales to
ask, rename or add to-do categories, and type to-dos in plain language with a live preview
("Call Wes tomorrow 9am #work", "Follow up with Mark every Mon and Thu", "Gutters this weekend #home").
Habits take a cue, time of day, days of the week and a daily count; streaks forgive a single miss
("never miss twice") and some habits check themselves off when you log a workout or a check-in.

**Your data** on GitHub Pages stays in your browser on your device; there is no account or server. Use *More → Download backup*
regularly and to move to a new phone (*Restore from file*). First launch offers sample data to explore.

Source: [`daybook/`](daybook/) — vanilla JS modules, no build step, no dependencies. `js/work.js` (contracting),
`js/gym.js` (training), `js/life.js` + `js/tasks.js` (to-dos, habits), `js/checkin.js` (check-ins, patterns, journal),
`js/goals.js`, `js/habits.js`, `js/parse.js` (quick-add language), `js/sync.js` + `js/assistant.js` (Claude), `js/plan.js` (timeline, plan my day), `js/people.js`, `js/bills.js`, `js/fitness.js` (coach, fuel, recovery), `js/theme.js` (themes and custom looks),
`js/today.js`, `js/capture.js` (the + button), `js/estimates.js`, `js/recap.js`, `js/you.js`, `js/more.js` (settings, backup), `js/store.js` (state),
`sw.js` (offline cache).

## DRIFTWOOD — a co-op survival roguelike (browser, 1–4 players)

A Muck-inspired **first-person** survival roguelike you can play with a friend straight from a link. Wash ashore
on a procedurally generated island, punch trees, craft up through wood → stone → iron → gold →
obsidian, survive escalating nights, collect stackable powerups from chests, slay the three
biome guardians for their gems, repair the shipwreck and kill what rises when you set sail.

- **Design prompt** (what we took from Muck, what we fixed, what we borrowed from Risk of Rain 2,
  Valheim, Core Keeper, Hades, Don't Starve Together, Deep Rock): [`docs/DESIGN_PROMPT.md`](docs/DESIGN_PROMPT.md)
- **Game source:** [`driftwood/`](driftwood/) — vanilla JS + raw WebGL (first-person, low-poly procedural meshes, heightmapped island, dynamic lighting, sky shader), zero assets (all geometry, icons & sound are procedural), no build step, no libraries except PeerJS for room codes.

### Play

**Play online:** <https://broday6.github.io/Games/driftwood/> — this is the copy to use for multiplayer.
Or open `driftwood/index.html` from any static host (see *Hosting* below). No install.

> The claude.ai artifact preview of the game runs in a sandbox that blocks the room server, so **room codes only
> connect from the hosted link above, the downloaded `Driftwood-browser.html`, or the desktop app**. The preview's
> lobby says so and links out.

| Key | Action |
|---|---|
| **Mouse** | look (click the game to grab the mouse, Esc to release) |
| **WASD** / arrows | move · **Shift** sprint (stamina; *Settings → sprint toggle* makes one tap sprint until you stop) · **Space** jump |
| **Q** | dodge (i-frames, camera stays upright; extra charges from Feathers) · **Alt+1–4** pick a boon |
| **LMB** | attack / chop / mine / place the held building piece where you look |
| **RMB** | draw bow (hold, release to fire) · raise shield (block; block in the first instant to parry) |
| **E** | interact: open chest, use altar, deposit at the ship, open/close door · **hold E** near a downed friend to revive |
| **F** | quick-eat the best food you carry |
| **X** | drop one of the held item (**Shift+X** the whole stack; in the bag, **Ctrl-click** drops one, **Shift-click** the stack, or drag a stack onto the drop bar) |
| **E** or **F** near a drop | pick it up (plus anything piled within a tile). Items stay on the ground until someone picks them up; only coins are collected automatically |
| **LMB** with a rod | cast at the water you face; click again when the bobber dips (`REEL!`). Bait in the bag: faster bites, rarer fish |
| **E** at a Storage Chest | open it — click bag slots to stow, chest slots to take, **Take all** / **Stow matching** / **Sort** buttons. Craft one from 8 wood + 2 sticks; the whole party shares it and it spills its contents when broken. Chests placed within two tiles of each other **link into one store**: stowing tops up whichever chest already holds that item, tabs switch between them, and Sort groups everything by kind |
| **1–9** / wheel | hotbar · **Tab** or **I** inventory + crafting (**Shift-click** a recipe crafts 5, **Sort bag** merges and orders your stacks) · **Enter** chat · **T** ping · **M** mute |

**The loop:** gather → craft a workbench → tools → furnace (iron bars) → anvil (iron/gold/obsidian gear). Gathering is quick: a tree or rock takes about 5 hits with the matching tier-1 tool (10 with fists), higher tiers fewer; ore veins need a pickaxe of their tier.
**Combat:** LMB swings chain into 3-hit combos (the finisher hits harder); **hold RMB** with a melee weapon for a charged heavy attack, with a bow to draw, with a staff to cast, with a shield to block (block in the first instant to parry).
**Roguelike layer:** kills give XP → every level (and every chest) offers a **pick of 3 boons** (Hades-style; 35+ stackable perks). Weapons drop from chests and bosses with **rarity and random affixes** (Swift, Brutal, Vampiric, Flaming, Frozen, Lucky, Heavy, Keen, Cursed). Elites roam with tripled stats and better loot. Each night after the first rolls a **night event** (Blood Moon, Dead Fog, The Swarm, Smuggler's Night, Long Dark, Champions Rise).
**10 bosses per run:** from night 2 the heavy wave brings a **night boss** — Bonecrusher, the Warden, the Matriarch, Frostmaw, the Lich, the Titan — each dropping a unique legendary weapon (shockwave hammer, shadow-bolt blade, fire-trail fang, executioner's cleaver, parry-wave bulwark, venom bow, freezing maul, chain-lightning staff, quaking gauntlet) and a unique armor piece. The three **altar guardians** (Gronk, the Hollow King, the Cinderwyrm) drop the gems for the ship, and the **Leviathan** guards the way out.
**Between runs — the Camp:** every run, won or lost, earns Shards. Spend them on permanent upgrades (Vitality, Might, Swiftness, Fortune, Endurance, Chest Sense, Sharp Start, Second Chance, Wider Choice, Scholar, Armory) and unlock starting classes (Warrior, Hunter, Builder) through the Castaway Log. Saved in your browser.
Every night spawns waves that scale with the day count *and* elapsed time. Placed torches and
campfires create a claim radius where monsters cannot spawn — build walls and a door so they have to
break in. Kill things for coins, spend coins on chests (grey/green/red/gold), stack the powerups.
Craft each biome's **totem** (meadow / dark forest / volcano), use it at that biome's altar to summon
the guardian, take its gem to the shipwreck with 60 wood, 20 iron bars and 10 rope. Set sail → hold
the dock 90 seconds → kill the Leviathan → victory screen with your day count and seed.

Downed players bleed out for 30 s and can be revived; if everyone is down the run ends. Dead players
wash back ashore at dawn (empty inventory, powerups kept). The seed is always shown — type it in the
lobby to replay an island.

### Modes

Pick a mode in the lobby (host or solo); dedicated servers take `--mode`.

- **Survival** — the classic run. Every seed now draws one of five island shapes (round, crescent bay, twin lobes with a
  sandbar, caldera lake, archipelago with islets), carves one to three rivers with gravel banks down to the sea, and caps the
  highest ground with snow. Ore comes in **big, rare clusters**: every pick strike knocks a chunk loose, the break pays the rest,
  and the deposit grows back from rubble. **Weather** rolls at dawn and dusk (rain speeds regrowth, sea fog closes the view,
  storms flash with lightning) and the tide leaves **driftwood and crates** on nearby beaches every morning. A fishmonger stands
  by the wreck.
- **Gamble With Friends** — a neon plaza with six Dealer's Tables and no monsters, no hunger, permanent neon night. Everyone
  starts with 300 coins, the house pays 25 a minute, and the first to 2500 takes the table. The **Duel a friend** tab challenges
  another player to two-dice-versus-two-dice for 10 to 250 coins (they get 25 seconds to accept). The HUD objective is the
  leaderboard.
- **Bastion Fishing** — you land inside a stone bastion with two doors, a campfire, workbench, furnace, anvil, storage chest and a
  fishmonger, with a dock running out over the water, holding a rod and bait. Hold the rod, face the water and click to cast;
  click again when the bobber dips. Shallow water gives perch and bass, deep water tuna and swordfish, nights bring eels and the
  rare moonfish, volcano waters emberfish. Sell the catch to the fishmonger for coins and buy rods, bait, arrows, bandages, torches
  and stone for wall repairs. Nights still bring the waves, so keep the doors shut. Fishing works in every mode: craft a rod from
  3 sticks and 2 fibre, bait from wheat or mushrooms.

### Multiplayer

Three ways to play together, all host-authoritative (one machine runs the island, everyone else sends inputs):

| | How friends connect | Works from | Best for |
|---|---|---|---|
| **Room code** | 5-letter code or invite link | hosted web page, downloaded HTML, desktop app | quick games; peer-to-peer over WebRTC, no port forwarding |
| **Host on this computer** (desktop app) | your address `ip:7777` | desktop app hosts; anyone connects from the app, the downloaded HTML, or by opening `http://ip:7777/` in a browser | LAN parties, or internet play once the port is forwarded |
| **Dedicated server** (`node server.js`) | the server's address | any copy of the game, or the page the server serves itself | a persistent island friends drop into any time |

**Room codes.**

1. Host clicks **Create room**, then **Copy invite link** (or shares the 5-letter code). The link is
   `https://broday6.github.io/Games/driftwood/?room=CODE`; opening it lands a friend in the Join tab with the code filled in.
2. Friends enter the code under **Join a friend**. Up to 4 players. Friends can join mid-run.
3. If the room server is unreachable (corporate network, blocked WebSocket…), expand **Manual invite**:
   host clicks *Make invite* and sends the text to the friend (Discord etc.), the friend pastes it,
   clicks *Make reply*, sends that back, host pastes it and clicks *Accept reply*. Pure WebRTC, no
   third party at all.

Room codes use the free public [PeerJS](https://peerjs.com) signalling server only for the handshake; all
game traffic is direct between browsers. Google STUN plus the free Open Relay TURN servers are configured, so players
behind strict NATs (phone hotspots, campus networks) still connect — through the relay if a direct path cannot be found.

**Host on this computer (desktop app).** In the Host tab, *Host on this computer → Open port*. The app lists your
addresses (for example `192.168.1.20:7777`). Friends type that under *Join a friend → Server address*, or just open
`http://192.168.1.20:7777/` in any browser — the app serves the game page with the address filled in. Works together with a
room code, so the same lobby can take both kinds of guests. For friends outside your network, forward TCP port 7777 on your
router to your computer and share your public IP (or run a tunnel such as `cloudflared tunnel --url http://localhost:7777`
and share its URL).

**Dedicated server.** Anyone with Node 18+ can run an island that keeps going without a host player:

```
cd driftwood
node server.js --port 7777 --seed REEF --name "Brody's island" --password secret --max 8
```

It serves the game at `http://<ip>:7777/` (address pre-filled), runs the simulation headless at 30 Hz, pauses while nobody
is on, and starts a fresh island 20 seconds after a run ends. `/health` returns JSON (players, day, seed) for status pages.
It needs no dependencies — copy the `driftwood/` folder (or just `server.js`, `wsserver.js` and `dist/driftwood.html`) to a
VPS, a Raspberry Pi or a spare laptop, forward the port, and share the address. Direct connections are plain `ws://`, so the
https-hosted page cannot use them (the browser blocks mixed content); use the server's own page, the downloaded HTML, or the
desktop app for those.

### Download (desktop game)

Driftwood also ships as a standalone desktop game, built with Electron from the same single-file bundle:

- **Windows:** `Driftwood-Setup-x.y.z.exe` (one-click installer, adds a Start-menu shortcut) or `Driftwood-Portable-x.y.z.exe` (no install, just run it).
- **macOS:** `Driftwood-x.y.z-mac-universal.dmg` — drag to Applications. First launch: right-click → Open (the app isn't notarised).
- **Linux:** `Driftwood-x.y.z-linux.AppImage` — `chmod +x` then run.
- **Any browser:** `Driftwood-browser.html` — the whole game in one file, double-click to play.

Grab them from the repo's **Releases** page. New releases are built automatically by `.github/workflows/desktop.yml`
whenever a `v*` tag is pushed (or from the Actions tab → "Desktop release" → Run workflow).

Build locally from `desktop/`: `npm install`, then `npm run pack` for portable zips of every platform (no code signing
needed), or `npm run dist` for installers of the platform you're on. Multiplayer works the same as in the browser: host,
share the 5-letter room code, friends join — the networking library is bundled, no CDN required.

### Hosting

It is a static site — anything that serves files works.

**GitHub Pages (recommended, free):** `.github/workflows/pages.yml` deploys on every push. It uses the official
Pages actions when Pages is enabled and otherwise publishes a `gh-pages` branch, which GitHub serves automatically for
public repos. If the site still does not appear, enable it once under *Settings → Pages* (Source: "Deploy from a
branch", `gh-pages`, `/ (root)` — or "GitHub Actions"). The game is then at `https://<user>.github.io/<repo>/driftwood/`
and the single-file build at `…/Driftwood-browser.html`. Nothing else to configure — multiplayer needs no backend.
`node build.js` bakes the public URL into the bundle for invite links; override it with `DRIFTWOOD_URL=https://… node build.js`.

**Single file:** `cd driftwood && node build.js` writes `dist/driftwood.html`, one self-contained page
you can drop on any host (Netlify drop, itch.io, a USB stick…).

**Local:** `cd driftwood && python3 -m http.server 8000` then open http://localhost:8000/ — friends on
your LAN can join with your machine's IP, or over the internet via the room code.

### Characters & art

The look follows *Gamble With Your Friends* and *PEAK*: non-human party-game avatars, saturated colours, toon shading with dark
outlines and neon light at night (research notes in `docs/GWF_RESEARCH.md`). Players are **castaway blobs**: a capsule body in
your paint colour, big googly eyes that blink and follow the camera, a mouth and brows that react (angry mid-swing, "o" when hit,
grinning on the cheer emote), stubby waddling legs and mitten arms that hold your weapon. Pick a **face** (Happy, Wide-eyed,
Sleepy, Grumpy, Goofy) and an unlockable **hat** in the lobby and see it live on the beach preview. Goblins, skeletons and the
humanoid bosses are tinted KayKit Adventurers/Skeletons rigs (CC0), wolves use the flat-shaded Fox rig, scout drones are Kenney's.
The world matches: trees, stumps, rocks and ore are KayKit Medieval Hexagon props baked into the terrain chunks by
`tools/bakeprops.js`. In game, **G** plays the cheer emote and hits trigger a flinch. Enemy rigs are GPU-skinned by the in-house
glTF loader (`js/gltf.js`) with idle / walk / run / weapon-specific attack / block / dodge / death clips; `tools/slimglb.js` strips
packs down to the clips we use. Swap or add enemy models by dropping a `.glb` into `driftwood/assets/` and editing `assets/models.json`.

### The Dealer's Table (gambling)

Every game shows its real odds and what each outcome pays, and the rarer the outcome the bigger the multiplier: three cherries (2.7%)
pay ×3, three sevens (1 in 4,600) pay ×200 plus an epic boon and a hat; the Dice Duel lets you bet on beating the dealer (×2), winning by
four or more (×6), doubles (×5.5) or boxcars (×33), with payouts derived from the exact 2d6-vs-2d6 probabilities at ~92% return; the
Wheel's coin segment pays more on the tiers where it is rarer. The slots table prints its return-to-player so nothing is hidden.

A neon slot cabinet stands by the shipwreck and next to every altar. Press **E** to sit down and bet coins on **Slots**, a **Dice Duel**,
the **Wheel of Fates** or **Blackjack**. Wins pay coins; better results grant **boons** (the same pick-of-3 skills you get from chests
and levels — the wheel shows the exact odds per bet), triple-7 jackpots also unlock a **hat**, skulls and busts **hex** you (−15%
damage for a while). **Sketchy items** rig the next game: Loaded Dice, Lucky Chip, Holy Statue, Dealer's Peek. Everything is resolved
by the host, so it is fair in multiplayer.

### Tutorial

**Start tutorial run** (solo tab) drops you in a clearing with a tree, a rock, a berry bush and a coal vein a few steps from the
beach. The clock stands still and nothing spawns until you light your first campfire, so you can learn at your pace. The checklist
walks through gathering, the crafting screen (the recipe you need pulses green), tools, the workbench, fire, food and basic gear.

New players get a checklist on the left of the HUD that follows their progress (move → wood → axe → workbench → fire → food →
survive a night → gamble → guardian → ship) with the keys they actually have bound. It disappears once completed and can be toggled
under Controls & settings. **How to play** in the lobby shows the same steps, the controls and the loop. `docs/TUTORIAL.md` is the
written version.

### Hands, swings and items

First-person hands are stubby castaway arms in your player colour. Every attack has a wind-up, a snappy strike that lands exactly
when the sim registers the hit (30% into the swing) and an eased recovery: swords sweep (horizontal → rising backhand → overhead
finisher across the 3-hit combo), axes and picks chop over the shoulder, daggers and spears thrust, fists alternate left/right jabs.
Tools are held with the head turned inward so the blade reads, weapons rest blade-forward. Every connecting hit freezes the hand for a
few frames (hitstop) and nods the camera a touch; the chop holds a beat at the top before slamming down and recoils off the bite. Gathering
reach is generous and forgives aim (the swing samples a little to either side of the crosshair), tools swing at 2 per second, and the
look-at label shows how many hits a resource has left. Items are modelled with wrapped hafts,
bevelled axe heads, two-pronged picks, cylinder crossguards with knobs and pommels, and fullered blades.

### Feedback and feel

Item icons are 32-pixel shaded vector drawings with a drop shadow and outline (logs, ingots, ore chunks, bread, bandages, bevelled
axes, fullered swords, emblemed shields, helm/plate/greaves silhouettes). Tooltips show damage per second, reach, knockback, crit and
specials, and compare against what you hold or wear. Enemies ramp red through their wind-up on every model, procedural or glTF. Drops
are pulled in from further away. A Bandage (2 fiber + 1 stick) heals 16 without food value.

Every hit you land is confirmed three ways: the crosshair blooms (gold on a crit, a red X on a kill), the enemy flashes white and
squashes for a frame (textured models too — the flash used to be a no-op on them), and the hand freezes on the impact frame while the
camera nods. Damage *you* take shows where it came from (a red arc around the crosshair on that side) and everything that happens to you
— damage taken, dodges, parries, pickups, level-ups — reads in a stack above the hotbar instead of spawning at the camera where it was
invisible. Parries flash the screen white, blocks kick the view a touch, enemy wind-ups resolve into a distinct 120 ms strike state so the
swing you see is the swing that hurts, knockback is visible, and a melee hit grants 0.35 s of immunity so a pack cannot chain you down.
Hands sway with your stride (without moving the horizon), lower and rise when you switch items, and the sprint FOV kick is 4°.
Sound has distance falloff and stereo panning, footsteps per surface, a heartbeat under 30% health, and a volume slider.
Movement has a touch of acceleration (full speed in about 0.1 s, mirrored in client prediction), round obstacles are resolved analytically
so you slide around trees instead of catching on them, and the host's own view is interpolated between 30 Hz sim steps like a client's.

### Terrain

The island has rolling hills and valleys (a slope-limited relief layer on top of the biome height, so every rise is walkable
without jumping), smooth-shaded grass and rock with crisp beaches, KayKit trees and rocks, and ore veins with glowing crystal
clusters (bigger, brighter and collared so they read from across a clearing); grass is drawn as tapered two-tone blades that opt out of
the outline pass, meadows are patchy (warm and cool swathes from smooth noise) and dressed with flowers and pebbles, and every tree's foliage
is tinted a little differently. Movement follows Muck's feel (notes in `docs/MUCK_NOTES.md`): sprint is 1.8× walk, head bob is off by default (a whisper if
enabled), the sprint field-of-view kick is 1.5°, landings dip softly, swinging barely slows you, base FOV is 80.

### Performance

Rendering is one WebGL pass into an offscreen target plus a post pass (outlines, anti-aliasing, grading). The 3D target renders at
**device pixels** (the render-quality default is 100%; earlier builds rendered a 75% CSS-pixel buffer and upscaled it, which is what made
everything look soft) and the HUD overlay is always drawn at full device resolution. **Auto quality** lowers the internal resolution when
frames take too long and raises it again when there is headroom; the quality slider sets the ceiling. It re-evaluates
only every six seconds and never drops below 60%, so the picture no longer visibly pumps between resolutions. The hurt and low-health
vignettes are drawn in the post shader (the old per-frame canvas gradient was a real frame-time sink at low HP), the hit kick is a small
pitch nudge and dodging no longer rolls the camera. Toon outlines fade out past ~10 m so distant grass stays green instead of turning
into black spikes.

Chunks stream through vertex array objects (2 GL calls per draw instead of 9), dynamic geometry uploads with bufferSubData into fixed
stores, chunks unseen for 15 s are evicted, and prefab instancing writes straight into the chunk array (a tree break now costs ~4 ms
instead of ~270). A chunk that comes into view (or whose objects changed) is queued and built nearest-first within a 5 ms per-frame budget,
so crossing a chunk border no longer stalls the frame; breaking a tree rebuilds only that chunk's object buffer. The sky is drawn after
the opaque world so the depth test discards it behind terrain, per-frame allocations were cut by two thirds (colour parsing is cached,
light and ghost buffers are reused), particle emitters are frame-rate independent and capped, the post target is freed on resize, and a
lost WebGL context is rebuilt instead of leaving a black screen. The audit that drove this round, with what was fixed and what remains,
is in `docs/AUDIT.md`.
Ten point lights per fragment, GPU skinning, chunked terrain with object culling. If it still stutters: lower the quality slider,
turn off toon outlines, or close other tabs — the game is single-threaded JavaScript.

### Launch readiness

Credits & licences (the CC-BY attributions the art requires) are in the lobby and the pause menu and bundled into every build. An
uncaught error shows a panel with the details instead of freezing; a browser without WebGL gets a clear message; losing the host shows
a modal with *Back to lobby* / *Try rejoining*. Settings cover volume, HUD scale (auto by screen size), frame-rate display, reduced motion,
fullscreen (F11 in the browser too), and all prompts use your real key binds. The pause menu has How to play and a party roster; the HUD
has a compass strip (wreck, altars, Dealer's Tables, pings, friends), low stamina/food warnings, a boon timer bar, and a co-op roster
with health bars. Quitting asks first; the run summary shows before the Camp; the version is printed next to the seed.

### Code map

```
driftwood/
  index.html      shell + lobby/HUD markup
  style.css
  js/util.js      seeded RNG, value noise, math
  js/data.js      tiles, items, recipes, world objects, powerups, enemies, boat cost
  js/world.js     island generation (noise + biomes + altars + chests), collision queries
  js/sim.js       authoritative simulation: players, combat, harvesting, crafting, building, chests, boat
  js/enemies.js   enemy AI, spawning/waves/claims, 3 guardians + Leviathan
  js/net.js       PeerJS rooms + manual WebRTC fallback, chunked JSON transport
  js/sprites.js   procedural pixel-art sprite generation
  js/gltf.js      minimal glTF/GLB loader: node animation with crossfades, CPU skinning, embedded textures
  js/render3d.js  first-person WebGL renderer: heightmap terrain chunks, glTF characters, 16 point lights, fog, overlay HUD, minimap
  assets/         character models (CC0 / CC-BY, see assets/LICENSES.md) + models.json mapping roles → files, scale, facing, sockets, clip sets
  tools/slimglb.js strips a GLB to the animations we use (drops pack weapons, prunes still channels, resamples keys)
  js/audio.js     WebAudio synthesised SFX and ambient
  js/input.js     pointer-lock mouse look, WASD relative to view, discrete actions
  js/ui.js        lobby, HUD, inventory/crafting, chat, end screen
  js/main.js      game loop, host/client sync, prediction/interpolation
  vendor/         bundled PeerJS (MIT)
  build.js        bundles everything (models, PeerJS embedded) into dist/driftwood.html
desktop/          Electron shell: main.js, pack.js (portable zips), electron-builder.yml (installers), icon generator
```
