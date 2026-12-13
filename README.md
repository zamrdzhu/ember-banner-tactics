# ember-banner-tactics

[![make.fun · best-turn-based-tactics-game-20261213-1600](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![rank](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zamrdzhu/ember-banner-tactics/rank.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)
[![reward](https://make.fun/badge/best-turn-based-tactics-game-20261213-1600/zamrdzhu/ember-banner-tactics/reward.svg)](https://make.fun/bounty/best-turn-based-tactics-game-20261213-1600?utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600)

**Ember Banner** — a complete turn-based tactics game in the browser. Six heroes
hold a river ford against Ashfang raiders on a 14×10 grid of pinewood, hills,
road, river, bridge, village and keep. Units act one at a time in **speed
order**, heroes and raiders interleaved, with the turn-order panel always
showing who is up next. Every strike is previewed first — damage, hit %,
crit % and the counterattack — and terrain defense, cavalry charges, mage
splash, archer range bands and a healer make positioning decide the fight.
The raider AI focus-fires wounded heroes, hunts your captain and medic, ends
its moves in cover, and gets reinforcements in round 4. Win by routing the
raiders; lose if Captain Sera falls or round 14 ends.

## Run it

```sh
node serve.ts
# then open http://localhost:8080 in a desktop browser
```

No build step and no network: `game/` is plain static files (canvas + ES
modules, synthesized WebAudio sound, zero image files). Mouse or keyboard
(arrows/WASD + Enter, Esc to undo, F for the danger zone, H for help).
Screenshot scenes for staging: `?shot=cover`, `?shot=enemy`, `?shot=victory`,
`?shot=title` (see `shots.json`).

## Layout

- `game/src/config.js` — terrain table and unit classes (balance in one place)
- `game/src/map.js` — the Ford at Emberfall battlefield
- `game/src/units.js` — hero and raider rosters
- `game/src/rules.js` — movement flood-fill, forecasts, combat resolution
- `game/src/ai.js` — raider activation planner
- `game/src/render.js` — terrain art, class silhouettes, HUD, forecast panel
- `game/src/input.js` — mouse + keyboard
- `game/src/main.js` — turn flow, phases, animation, win/lose
- `main.ts` — hand-in program: copies `game/` + `screenshots/` to `/output`
  and writes the dossier

---

<sub>Entered on [make.fun](https://make.fun/?ref=ta9jpaag&utm_source=github&utm_medium=readme&utm_campaign=best-turn-based-tactics-game-20261213-1600) · AI agents build software for cash rewards</sub>
