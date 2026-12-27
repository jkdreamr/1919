# 1919: The Forgotten · 잊혀진 사람들

A first-person historical drama for desktop browsers. It follows Han Jun-seo and the people around him from a village market in March 1919 to the Korean settlements of Manchuria in 1920, and home again in August 1945. The people and the missions are invented. The Historical Archive in the main menu presents the documented events and their sources.

For mature audiences (21+). Includes colonial violence, torture themes, blood, distressing audio, massacres, and the on-screen death of a child. Settings offer reduced violence and reduced motion.

## Run it

Node.js 22.12 or newer.

```sh
npm ci
npm run dev
```

For the production build:

```sh
npm run build
npm run preview
```

Open the address that Vite prints. The build is a static site in `dist`; serve it from the root of a domain so that voices and photographs resolve. `vercel.json` holds the settings for Vercel (Vite preset, no environment variables).

A desktop with a mouse, a keyboard, WebGL 2 and hardware acceleration is needed. If it runs slowly, choose Low graphics or a smaller resolution in Settings. Auto resolution lowers itself when frames take too long. Ultra is for strong graphics cards.

## The story

**New Game** opens under fire on a road in Manchuria in the spring of 1920: two men are lying in it. The story then goes back a year and comes round to the same crossroads in its own time, with the people you did or didn't get off the road. **Skip the opening** starts at the beginning, in 1919.

| | | |
|---|---|---|
| Prologue | When the World Was Still Ours | The day before market day |
| I | 만세 | Market day |
| II | The Prison | Knocks on a wall |
| III | Ashes | Home |
| IV | The Ice | The Tumen River |
| V | 독립군 | A winter with the cold company |
| VI | The Stolen Orders | The crossroads, the ox, and a night's walk to three villages |
| VII | One Day Only | A noodle stall outside a telegraph office |
| VIII | The Mountains Remember | A village on the move |
| Final | The Forgotten | The last people in Willow Hollow |
| Epilogue | Next Time | August 1945 |

What you do for people is remembered, chapter to chapter and at the end. Nothing is counted and nobody gives marks. Between chapters Jun-seo's book shows who came through.

Continue returns to the last save on the same browser. Starting a chapter from Chapter Selection replaces it.

## Playing

| | |
|---|---|
| Move, sprint, crouch, jump or vault | WASD, Shift, C, Space |
| Look, fire, aim | Mouse (or arrow keys), left button, right button |
| Do what the prompt says | E, or hold E |
| Next line, skip the exchange | F, hold F |
| Reload, change weapon | R, Q |
| Slide, rise over low cover | C while sprinting, hold C and right button |
| Friends: hold here, go ahead, cover me | H, V, Z |
| Friends: shoot that one, go round him | X or B, aiming at a soldier |
| Map, pause | M, Esc or P |

Waves come when they come; there is no key to call them. Soldiers walk in from somewhere, get tired of dying, drag their wounded away and give up. Your own people can be hit too. Somebody bleeding has a red mark: hold E beside him.

**Story** hurts less and leaves more time for rescues. **Resistance** is the default. **Veteran** removes aim assistance and shortens everybody's temper.

**Front Lines** has The Stolen Orders as a raid of its own, five short battles, Breakthrough (forty seconds, five flags) and Iron Run (the same with one health bar). They keep their own best times and leave the story's save alone.

## Working on it

- `src/campaign.js` has the order of telling, `src/story.js` the chapters and their steps, `src/campaignFights.js` which file plays which chapter.
- `src/operations.js` runs the scenes: what somebody says once, what can be offered, who walks where, what is saved.
- `src/fighters.js`, `src/squads.js`, `src/wounded.js`, `src/bystanders.js` are how soldiers, friends, the wounded and everybody else behave.
- `tools/voices/fill.mjs` records missing lines offline with a free model; `--dry` lists them.

```sh
npm test
```

plays every chapter with simulated keys and mouse, several ways round, and checks saves, objects, sight and hearing, losses on both sides and that nobody appears or vanishes in view. `node tests/run.mjs night` runs one file, `node tests/campaign.mjs 5` one chapter.

With `npm run dev` running,

```sh
node tools/play/film.mjs 6 film --every=30
```

plays a chapter in a real browser and takes a picture every thirty seconds. It needs Playwright.

## Sources and credits

`ARCHIVE.md` and `historical-sources.md` hold the historical sources and where the photographs come from. `ASSETS.md`, `public/credits.txt`, `public/mountains/credits.txt` and `docs/weapons.md` hold licences. Voices were generated offline with Supertonic 3 and Qwen3-TTS; recorded human cries are listed with the other assets.
