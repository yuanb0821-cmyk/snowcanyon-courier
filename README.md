# Snowcanyon Courier · 雪峡信使

[![make.fun · best-open-world-game-20261224-0000](https://make.fun/badge/best-open-world-game-20261224-0000.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![rank](https://make.fun/badge/best-open-world-game-20261224-0000/yuanb0821-cmyk/snowcanyon-courier/rank.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)
[![reward](https://make.fun/badge/best-open-world-game-20261224-0000/yuanb0821-cmyk/snowcanyon-courier/reward.svg)](https://make.fun/bounty/best-open-world-game-20261224-0000?utm_source=github&utm_medium=readme&utm_campaign=best-open-world-game-20261224-0000)

Entered in [Make the best open world game](https://make.fun/bounty/best-open-world-game-20261224-0000) on make.fun.

An open-world dusk delivery game. You are the canyon post courier: carry
letters and parcels between Ember Village, Mirror Ice Lake, Veil Falls,
the Cable Station, the Aurora Lighthouse and the Crystal Grotto hot
spring, on foot, by snowmobile and
on a glider wing, under a fading sunset and the northern lights.

## What's in the world

| System | What it does |
| --- | --- |
| 📮 Delivery chain | 5 timed, S/A/B/C-graded legs between 5 landmarks, keeper dialogue, guidance pillar + bearing arrow + dashed minimap route, overall grade + restart |
| 🥾🛷🪂 Three travel modes | Walk / snowmobile / glider wing, camera-relative WASD, velocity movement, 0.65s blended mode switches with momentum kept |
| ◎ Aurora Ring Race | 8 checkpoint rings (ground gates + sky rings) against the clock, live HUD, graded finish, persistent best time |
| 🌨 Living weather | Clear aurora dusk → snowfall → blizzard cycle; blizzards close fog, thicken snow, roar in the wind mix and shove the glider sideways |
| 🦌 Reindeer herd | 6 deer graze/wander/startle; hand-feed with **F** for a befriended count and a 12s speed blessing |
| 🥚 Five easter eggs | Snowman family, whale under the ice, cable-car cat, morse LOVE lamp, aurora lookout — proximity whispers, discovery banners, HUD counter |
| 🎵 Procedural score | Fully synthesized WebAudio music (no audio files) that re-arranges itself per mode and leg, plus synthesized SFX |
| 🏕 Lived-in details | Campfire sparks, laundry line, red post box, bilingual signpost, footprints and sled tracks, glowing ice cracks, ice-fishing kit, icicle curtains, prayer flags, Milky Way + shooting stars |
| 🧱 Solid world | ~2,000 colliders (cabins, trees, towers, keepers), slide-along-wall movement, camera anti-clip, slope slide |
| 🔮 Crystal Grotto & Hot Spring | Sixth region: crystal cave mouth with glowing teeth, steaming turquoise pools, vermilion gate, stone lanterns, shrine |
| ✦ Aurora shards | 12 collectible shards hidden across all six regions, light beams to spot them, achievements at 4 / 8 / 12 |
| 🌇🌌🌄 Day cycle | 300s dusk → aurora night → dawn; sun, fog, exposure and aurora strength re-light the whole world, HUD phase label |
| 💬 Villager side quests | 4 residents （村长婆婆 / 冰钓翁 / 缆车检修员 / 守汤人） with name plates, ！markers and in-character dialogue (E); fetch-and-return errands, violet minimap objective, speed blessings |
| 🌀 Thermal updrafts | 6 spiralling warm-air columns (canyon, lake shore, falls mist, grotto steam, lighthouse slope, village smoke) the glider rides to climb |
| ♨ Hot-spring soak | Sit in the grotto pools (E) for a 25s warm speed buff, steam and all |
| 🎣 Ice-fishing minigame | At the glowing lake hole: cast (E), strike on the bobber dip, stop the sweeping needle in the shrinking green zone 3× to land one of 5 weighted species — the aurora salmon is the trophy |
| ✉ Lost letters | 6 wind-stolen letters, one per region, each with a two-line story (the valley's little novel); collect all six for the finale |
| 🌌 Aurora storm | Every ~3 minutes the sky erupts for 36s: aurora curtains surge past double strength under a meteor shower |
| 📖 Achievement codex | G opens a codex tracking all 11 pursuits — post route, ring race, shards, eggs, side quests, herd, soak, thermals, fishing, letters, storm |
| 🎆 Spectacle | Celebration fireworks on quest / race / achievement completions, drifting sky lanterns over village, lake and grotto, aurora spirit wisps |
| ⚙ Settings | Sensitivity / camera distance / move speed / music & wind volume, persisted in localStorage |

356 headless tests cover movement, camera-relative steering, quest flow,
easter eggs, ring race / weather / herd logic, detail helpers, music,
settings wiring, collision, day cycle, the shard hunt, villager side
quests and dialogue, thermal lift, the spring soak, the codex,
firework physics, the ice-fishing state machine, the aurora-storm
curve and the lost-letter hunt.

## Play

Serve `game/` with any static server and open `index.html` in desktop
Chrome. No network requests; three.js is vendored under `game/vendor/`.

- **W A S D** move **relative to the camera** (W = screen forward,
  A/D strafe, S back; arrow keys work too), **mouse drag** look —
  holding a key while turning the view bends your path with it, and
  the camera gently eases in behind you while you move. **Shift**
  hurry, **Space** jump / climb
- **1** walk · **2** snowmobile · **3** glide — switching blends pose,
  vehicle and camera over ~0.65s and keeps your momentum
- **Esc** (or the ⚙ button) opens settings: mouse sensitivity, camera
  distance, move speed, music volume/mute and wind volume, saved in
  localStorage. **M** toggles the music
- **Background music** is a fully procedural WebAudio score (no audio
  files): an original D-major dusk theme — piano-like melody, plucked
  arpeggios, string pads, soft bass and brush percussion across four
  8-bar sections. It starts on your first click/keypress, thins out
  with bells while gliding, grooves harder on the snowmobile, and
  turns dreamy on the lighthouse leg; pickup / delivery / switch /
  bump sound effects are synthesized in the same key
- Follow the golden pillar, the HUD bearing arrow and the dashed
  minimap route to each delivery. The quest card tracks step, phase
  (pick up / deliver), distance, a live leg clock with current grade
  pace and progress dots; keepers hand over and thank you in character,
  long legs suggest the snowmobile or glider, and finishing the route
  shows an overall grade with **R** to run it again. Every leg is
  timed and graded S / A / B / C — slow legs grade lower, never fail.
- **Five easter eggs** hide off the route (a snowman family, a whale
  under the ice, the cable-car cat, a lighthouse morse lamp spelling
  LOVE, an aurora lookout deck). Exploring near one whispers a hint;
  finding it banners the discovery and fills the HUD egg counter.
- **Aurora Ring Race**: eight glowing checkpoint rings (ground gates
  for the sled, sky rings for the wing) thread the canyon in order
  against the clock — live HUD progress, S/A/B/C finish grade and a
  persistent best time. The next ring pulses with a light beam.
- **Crystal Grotto & Hot Spring**: a sixth region on the east shelf —
  a crystal-toothed cave mouth spilling teal light, three steaming
  turquoise pools in rock rims, a vermilion gate, stone lanterns and
  a shrine. Marked 冰洞温泉 on the minimap.
- **Villagers**: four residents with ！markers — press **E** to talk,
  run their errands (a lost lantern, the golden fish under the ice, a
  spare cable-car gear, a snow-lotus herb) and earn speed blessings.
  The violet minimap diamond marks the current side objective.
- **Thermals & soak**: glide into a spiralling 🌀 column to climb on
  warm air; press **E** at the grotto pools to ♨ soak for a warm buff.
  Press **G** any time for the 📖 achievement codex.
- **Aurora shards**: twelve glowing shards hide across all six
  regions (grotto heart, ice-lake whale back, falls mist, cable-car
  clouds, lighthouse beam…), each with a light beam; collecting
  4 / 8 / 12 earns achievements, tracked in the HUD.
- **Day cycle**: every 300 seconds the world turns from golden dusk
  through deep aurora night (sun dies, fog darkens, aurora blazes)
  to pale dawn; the HUD shows 🌇/🌌/🌄.
- **Living weather**: clear aurora dusk, snowfall and blizzard fronts
  roll through on a cycle; blizzards close the fog in, thicken the
  snow, roar in the wind mix and shove the glider sideways.
- **A lived-in canyon**: a crackling village campfire with rising
  sparks and a kettle tripod, laundry swaying on the line, the red
  post box, a hand-painted signpost, footprint and sled-track trails,
  glowing ice cracks and aurora reflections with a full ice-fishing
  kit on the lake, icicle curtains and foam rings at the falls,
  bunting at the cable station, a beacon glow ring and prayer flags
  at the lighthouse, snow-capped boulders, and a Milky Way band with
  periodic shooting stars.
- **Reindeer herd**: six deer graze and wander the flats (fast
  approaches startle them). Walk up and press **F** to hand-feed one
  for a befriended count and a 12-second speed blessing.
- Movement is camera-relative and velocity-based (snappy acceleration,
  coasting, damped turning, slope slide; the snowmobile steers like a
  vehicle with a speed-sensitive turn radius, the wing banks toward
  the view) and the world is solid: cabins, trees, towers and keepers
  collide, and the camera pulls in instead of clipping through walls.

## Layout

- `game/src/terrain.js` — analytic height field shared by mesh, physics, minimap
- `game/src/landmarks.js` — village, lake, waterfall, cable car, lighthouse, forest
- `game/src/sky.js` — dusk gradient, aurora, stars, snowfall
- `game/src/player.js` — courier, snowmobile, glider and smooth movement
- `game/src/collision.js` — spatial-hash collision vs ~2000 registered obstacles
- `tests/` — 356 headless checks: camera-relative movement, flow, easter eggs, gameplay (ring race / weather / herd), living-detail helpers, music, settings wiring, world collision (`node --experimental-loader ./tests/three-loader.mjs tests/<name>.test.mjs`)
- `game/src/music.js` — procedural background score + sound effects (WebAudio)
- `game/src/quests.js` — delivery state machine, keeper lines, grading, guidance
- `game/src/eggs.js` — five hidden easter eggs and the hunt logic
- `game/src/gameplay.js` — ring race, weather cycle, reindeer herd
- `game/src/details.js` — campfire, laundry, post box, ice cracks, icicles, Milky Way
- `game/src/hud.js` — quest card, banner, minimap
- `game/src/main.js` — scene assembly, input, camera, game loop
- `main.ts` — hand-in program writing `dossier.json` via `vendor/makefun-game.ts`
