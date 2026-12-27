# 1919: The Forgotten · 잊혀진 사람들

A seven-chapter first-person historical drama for desktop browsers. The campaign follows the fictional Han family from rural Korea to the independence struggle in Manchuria. The Historical Archive presents the documented events and sources behind the story.

For mature audiences (21+). Includes colonial violence, torture themes, blood effects, distressing audio, massacres, and the on-screen death of a child. Reduced violence and reduced motion are available in Settings.

## Deploy on Vercel

1. Unzip the source package. Put the contents in a Git repository with `package.json` and `vercel.json` at its root.
2. In Vercel, choose **Add New → Project**, import the repository, and select the Vite preset. Use Node.js 22.12 or newer.
3. Deploy. The project builds with `npm run build` and serves `dist` from the domain root. All assets are included. The environment variable list can stay empty.

To publish from your computer, you can also run `npx vercel --prod` from the unpacked source folder and follow Vercel's sign-in prompts.

## Run locally

Use Node.js 22.12+ and npm. From the source root run

```sh
npm ci
npm run build
npm run preview
```

Open the URL printed by Vite. For development run `npm run dev`. To use the prebuilt ZIP, extract it and serve the folder containing `index.html` over HTTP, for example with `python3 -m http.server 8080`. Serve the game at the site root so the audio and photographs resolve.

## Play

Use a desktop mouse and keyboard with WebGL 2 and hardware acceleration enabled. Choose New Game to begin. Clicking the game captures the mouse. Arrow keys also turn the camera. Press E at a nearby objective, F to advance dialogue and P or Escape to pause. The Controls menu lists the full bindings.

**New Game** opens under fire in Manchuria in 1920. Mark a soldier with X or land two hits to earn five seconds of covering fire. Break through to the crossroads and choose which road to take. Continue resumes at your last raid checkpoint. Returning to camp takes you back to the market in February 1919.

Choose **Start in 1919** to meet Min-jae at the market or play the family opening first. Jun-seo tucks the copies inside his coat. After handing a copy to a seller, face them and press X to draw the sentry toward their stall.

Choose **The Stolen Orders** for a standalone raid. Go west first to rescue a scout or east to intercept a smaller escort. Finish both assignments, ring the bell twice, stop the signal patrol and get the scout and orders back to the tents. Each route has a separate best time. In combat with your squad, aim at a soldier and press X to direct nearby rifles with a clear view.

Choose **Front Lines · Battles** for five standalone fictional missions in Manchuria. Your campaign checkpoint stays available under Continue. Each battle has three or four checkpoints and a personal best time. Restart Checkpoint retries the current leg with its starting time.

**Breakthrough** is a 40-second run through five flags. Land the required hits (3, 3, 4, 4, 5) or clear the opposition to unlock each flag, then run close to its bearer. Sprint through or start a slide with C just before the flag while enemies are still alive to gain up to 40 health, full focus and extra speed for the next leg. Surviving enemies keep chasing you. Restart Run takes you back to the start. The fastest finish and split times are saved separately.

Every three consecutive hits in Breakthrough earn three seconds of covering fire. Your squad fires faster, and enemies under pressure lose accuracy. Reach a flag during covering fire to recover up to 22 HP even at walking speed. Sprinting or sliding still earns the larger reward. A miss breaks the streak. Reloading and switching weapons preserve it.

When the clock expires, choose **Keep playing in practice** to finish the fight without a timer. If you fall, practice lets you retry the current leg with full health. Only timed runs can set a personal best. Orange arcs show the direction of incoming hits. Thin pale arcs mark rounds passing close by.

Choose **Front Lines → Iron Run** to play Breakthrough with one health bar. Sprinting through a flag still grants speed. You get no healing between encounters or at flags. Iron Run tracks best times and splits separately.

Choose **Run all five** for a continuous timed challenge. Each fast stage takes two seconds off the total. Time spent on failed legs counts, including manual checkpoint restarts. The clock pauses between battles. Finish the series in one sitting to save a separate best time on this browser.

- **The Broken Line** — Hold E at either flag. Take the road for immediate reinforcements or reach the farther flag for six seconds of crossfire from both sides.
- **The Night Dispatch** — Deliver an order to each runner within 14 seconds of the start of that leg to prevent a second wave and earn five seconds of squad covering fire.
- **The Lantern Road** — Hold E beside each family to beckon quietly, or face them from the opposite side of the road and hold E to whistle. Two guards leave the next patrol to investigate the sound and your squad gives you four seconds of covering fire. Get to shelter with both villagers before the next wave to cancel it.
- **The Rear Guard** — Revive each fighter with E. Land two hits during his retreat to help him run. Get him through under covering fire to cancel the third patrol.
- **The Mountain Relay** — Hold E as you sprint past four lookouts. An on-time handoff restores up to 18 HP. Land two hits to add 1.5 seconds to that leg, vault a crate for one second, or do both for 2.5 seconds. Either feat raises the recovery to 35 HP. Each on-time handoff made at a sprint increases your speed on the next leg. Stopping for a handoff or arriving late breaks the chain.

Press C while sprinting to slide. In standalone battles, hold right mouse and Shift together for a brief period of slow motion. Tap R while the reload indicator crosses the gold band to finish early and regain focus. The gold diamond points toward the current objective.

In a firefight, press H to hold, V to advance, Z to request covering fire or X to direct fire at the soldier under your sights. Aim at a soldier and press **B** to send one nearby fighter left or right for a clear shot. Cover him on the move. He resumes escort duty after 12 seconds. H or V replaces the flank order.

Use F to advance dialogue or hold it to skip an exchange. Pause with P or Escape. Settings includes field of view, toggle aim, mouse sensitivity and subtitle language.

**Story** reduces incoming damage and gives you more time for rescues. **Resistance** is the default and tightens aim assistance as you raise the sights. **Veteran** removes aim assistance at full aim, shortens enemy reaction times, delays recovery and limits your starting rifle reserves in the valley. Covering fire recharges in 12, 21 or 32 seconds respectively.

From the Manchurian camp onward, press Q to switch between rifle and pistol, even during a reload. With one round left, the ammo display shows how many rounds the other weapon has ready. A direct pistol hit to the head can stop a soldier in one shot. Two body hits do the same.

Hold C facing a low crate to duck behind it. Keep C held and aim with right mouse to rise just above the rim and steady the weapon. Release right mouse to drop back down. Reloading also lowers you behind the crate.

Move with WASD and hold Shift to sprint. Press Space to jump or vault a low fence or single crate. In The Broken Line and The Rear Guard, the F prompt shows how many opponents remain. Press F to start the next wave early and refill focus. Any remaining opponents stay in the fight. The victory screen shows your time and result for each leg.

At breakfast, press E to eat. You can look around the table and press E again when Eun-ji speaks to offer Mother some rice. Jun-seo shares it himself if you wait. Meet Eun-ji outside, press E to race her and sprint toward Father. Face the loose rail and hold E to tie it. At the chalkboard, follow the gold strokes with S and D or hold E for help. You can keep walking during ordinary conversations. Once the fence is tied, press E near Eun-ji to take her hand and E again to let go. Tag one of the children in the lane with E, then stay out of reach for eight seconds or run clear of the lane. Tap F for the next line or hold F to skip the exchange. In the procession, hold left mouse near the three marked marchers to signal them to turn back.

In campaign battles, press G when prompted to bring in the next wave early and refill focus. Surviving enemies stay in the fight. If you have squadmates, they give you five seconds of covering fire.

Hold C close to a low crate to duck and hold right mouse to peek. Watch for **Exposed** when an enemy can still see you. Moving closer to the planks and away from the ends can hide your head and shoulders. A soldier approaching the crate can see farther over it. Keep holding fire during a vault to shoot when you land.

Press E to pass a copy to each merchant in gold. If police can see you, hold C during the exchange to keep it low. An obvious handoff draws police to the stall and prevents the sellers from distracting the sentry until the search ends. The people you reach join the procession. Hold the left mouse button during the march to raise the Taegeukgi. Press E near Min-jae to hold his sleeve and he leads you through the crowd while you signal with your other hand. Walk away or press E to let go. When the crackdown starts, watch the danger indicator and get out of the line of fire. Two marchers fall in the road. Hold E beside each one to pull them up. The police hesitate for a moment and the woman goes to sit with the printer. When an officer takes hold of Min-jae, hold E to keep your grip.

At supper with the resistance, press 1 or 2 to send a courier. Your choice changes what you learn in the mountains and what Jun-seo says by the fire. In the mountain battles, look for the campfire crossing and a wounded fighter. Completing either optional objective cancels the remaining waves in that encounter.

Deliver both copies and reach the gate in one run to set a personal best.

In Chapter II, shoot a lamp and move into its shadow to make it harder for distant guards to aim. Muzzle flashes briefly reveal your position. If you pass the stacked crates before the second pair arrives, listen for guards coming from the cells behind you.

In Chapter IV, intercept the runner before he calls in two patrols. Reach his papers during the fight to earn seven seconds of squad cover at the settlement. Warn the village by holding E at the bell or shooting the bronze twice within three seconds.

In **Chapter V · The Mountains Remember**, press M for the valley map. Pick a route through the ridge, village or ford, then choose who to reach first. The scout brings rifles, the farmhouse supplies dressings and cartridges, and the ferrymen show you a shortcut. Look for the register before the aid post burns. The two isolated pairs can leave in either order.

At each crossing, hold within 9 metres of the marker or aim north and press V to send the squad ahead. Suppress the patrol until a rifleman moves 6 metres beyond the marker to open the route early. At a rescue, take the patrol post marked on the map to clear the way faster.

Shoot the timber braces three times or hold E at the roadblock. Cover the wounded or flank the east bank and hold E behind the log wall to cut off reinforcements. Question marks on the map mark missing groups. Hold E nearby to rally them or head back to camp to end the search. Bind Dong-wook’s wound and stay within 12 metres to help him keep moving. The next chapter remembers who reached shelter and whether you saved the register.

At the lanterns in Chapter VI, move between the west and east courtyards. Hit a soldier from the marked side to send each family across early and refill focus. Get all three families through early to avoid the last wave.

Continue restores the most recent objective on the same browser and origin. Starting another chapter replaces that checkpoint. Progress and preferences use local storage. Auto adjusts render resolution based on recent frame times. Choose Low graphics and 50% or 70% resolution on slower machines.

In other outdoor chapters, press M to visit districts. Choose Story Route to return to the active objective. Travel pauses during dialogue, pursuit, combat and activities such as carrying the declaration or escorting a survivor. Villagers follow scripted routines and react to nearby events.

Korean and Japanese dialogue plays from bundled MP3s. Settings offers independent voice, effects and music levels and English or bilingual captions. Characters share a stylized rig with animated faces, portrait textures and articulated sleeves. Jun-seo’s hands use five sculpted poses for different grips. Supertonic 3 and Qwen3-TTS generated the dialogue offline. The mix also includes recorded human distress sounds. Speech volume drives mouth movement for both story dialogue and nearby conversations.

## Verification and credits

Run `npm test` to simulate the campaign and check checkpoint restoration, crowd spacing, patrol damage, both race outcomes, hold interactions, district travel, resident routines, adaptive resolution, the valley retreat, archive links and the final evacuation.

The simulation also checks all five Front Lines missions, an early rally, a missed dispatch deadline, a family crossing, vault landings and the settlement bell.

See `public/credits.txt`, `public/mountains/credits.txt`, `ASSETS.md` and `docs/weapons.md` for asset credits and licenses. See `ARCHIVE.md` and `historical-sources.md` for historical sources and photograph provenance.
