# Visual assets and licences

Full credits ship in `public/credits.txt`. This table covers the surfaces and light data that feed `src/art.js` and `src/lighting.js`.

| File in `public/surfaces` | Source | Licence | Changes |
| --- | --- | --- | --- |
| `crag.webp`, `crag_normal.webp` | [Marble Cliff 03, Poly Haven](https://polyhaven.com/a/marble_cliff_03) | [CC0 1.0](https://polyhaven.com/license) | Neutralised to local grey stone, AO baked in, roughness in alpha |
| `ash_ground.webp`, `ash_ground_normal.webp` | [Burned Ground 01, Poly Haven](https://polyhaven.com/a/burned_ground_01) | CC0 1.0 | Tonal drift removed, contrast raised, AO baked in, roughness in alpha |
| `wet_mud.webp`, `wet_mud_normal.webp` | [Brown Mud 03, Poly Haven](https://polyhaven.com/a/brown_mud_03) | CC0 1.0 | Tone matched to the road, AO baked in, roughness in alpha |
| `rock_face_03`, `brown_mud_dry`, `mud_forest`, `dirt_floor`, `sparse_grass`, `clay_plaster`, `pine_bark`, `rough_wood`, `rough_linen` | Poly Haven, same slug | CC0 1.0 | Unchanged by this work |
| Remaining files | Made for 1919 | Project original | Unchanged by this work |

`src/skyProbes.js` holds spherical harmonics computed from `public/skies/*.webp`. Those panoramas derive from the Poly Haven CC0 HDRIs listed in the credits.

CC0 needs no attribution. The sources are recorded so the files can be rebuilt.

## Rebuilding

```
npm i --no-save sharp
node tools/visual/surfaces.mjs
node tools/visual/skylight.mjs > src/skyProbes.js
```

`surfaces.mjs` downloads the 2K scans from the Poly Haven API. Diffuse alpha stores roughness as `.4 + .6r`.

# Voices and sound

| Files | Source | Licence | Changes |
| --- | --- | --- | --- |
| `public/voices/*.mp3` | [Supertonic 3](https://huggingface.co/Supertone/supertonic-3), run locally. `crowd` takes and ids without a name in them are older, some made with [Qwen3-TTS](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-CustomVoice) | OpenRAIL-M, Apache 2.0 | Preset voices blended and shifted per character, levelled, 24 kHz mono at 48 kbps |
| `public/voices/cry-*.mp3` | `tools/voices/cries.mjs`: grunts and groans from Supertonic 3, screams reshaped from `cry.mp3`, `call.mp3` and `panic.mp3` in `public/sound` | As above and CC BY 3.0 | Pitch, length and throat changed per character, broken off, breath added |
| `public/sound/walla.mp3`, `manse.mp3` | A street and a march mixed from the minor voices by `tools/voices/walla.mjs` | As above | |
| Other `public/sound/*.mp3` | See `public/credits.txt` | CC0 1.0 and CC BY 3.0 | |
| Everything else you hear | Made while the game runs by `src/audio.js` | Own work | |

`tools/voices/setup.sh` fetches the model once. After that `node tools/voices/fill.mjs` records every line that has no take yet, wherever it
is in `src/`. Who sounds like what is in `tools/voices/cast.json`. `node tools/voices/cries.mjs` does the same for
cries of pain. `node tools/sound/render.mjs` renders cues to WAV for checking.
