# Alienmon for Roblox (touch / tablet build)

A Roblox version of Alienmon built for phones and tablets first. The code lives here as plain
Luau files and syncs into Roblox Studio with **Rojo**, so it stays in git next to the web game.

## The fidelity decision

**Base it on Alienmon 3D's world, and on the Game Boy version's rules.**

| Take from | What | Why |
| --- | --- | --- |
| **Alienmon 3D** | The free-roam 3D worlds (Dustara first), the town/interior layouts, the rigged character and creature models, the Book 1 cutscene art | Roblox is a 3D engine with a built-in touch thumbstick and camera. A 2D pixel game on Roblox has to be faked in GUI and gives up multiplayer, avatars and discovery, which are the reasons to be on Roblox. |
| **The Game Boy version** | Turn-based battles, the 4-move menu, the Sync-bar capture, the 14-type chart, the progression curves, the 322-species data | Turn-based battles are naturally touch-friendly: one tap per decision, no aiming. Real-time Linker Arena combat on a touchscreen needs a virtual stick plus several action buttons and plays poorly for young kids on tablets. |
| **Neither, cut for mobile** | Console-level PBR interiors, high-poly HD models, post-processing | Roblox caps a single mesh at 20,000 triangles and textures at 1024×1024, and much of the audience plays on low-end phones. |

### Fidelity targets for Roblox
- **Creatures:** about 3,000–6,000 triangles each, one 512×512 texture (1024 for legendaries). Retopologize the existing Tripo/Squatch Studio models; keep the T-pose rigs.
- **Characters:** about 5,000–8,000 triangles, 512×512. Keep Rook's proportions and anime look.
- **Worlds:** modular kit pieces under 2,000 triangles, reused heavily; terrain or flat-shaded parts for ground. StreamingEnabled is on.
- **Look:** flat colour plus a light outline (Highlight or toon textures) instead of PBR. Reads clearly on a small screen.

### Touch rules used in this build
- Every button is at least 72 px at tablet scale; the UI scales with screen size (`UIScale`).
- Moves are a 2×2 grid under the right thumb; Beam, Party and Run sit under the left thumb.
- Dialogue advances on a tap anywhere in the box.
- Capture is the Sync bar: tap **LOCK** while the cursor is inside the window. No throwing, no live catch-percentage display (these keep clear of the throw-to-capture mechanics in the Nintendo v. Pocketpair patent case flagged in the build research).
- Movement uses Roblox's own thumbstick; the character is frozen during battles.

## What is in this first build

- `src/shared/Data/` — generated from the web game's canon data: all **322 species**, 129 moves, 57 traits and every planet's tier-1 encounter table. Regenerate with `node roblox/tools/gen_data.js` from the repo root whenever `data/` changes.
- `src/shared/BattleEngine.luau` — the web game's battle rules ported to Luau: damage formula, STAB, type chart, crits, statuses, stat stages, the main traits, AI move choice, EXP split, Sync-bar capture odds.
- `src/shared/Growth.luau` — the six growth curves, stats with Potential and Training Points, learnsets, level-up, evolution.
- `src/server/` — server-owned battles (clients only send a move slot / swap / sync stop / run), DataStore saves with autosave, wild encounters in tagged zones, Recovery Bay, starter choice.
- `src/server/WorldBuilder.luau` — a greybox of the Dustmere edge so the whole loop is playable on day one: three starter seedpods (Sporix, Plazmo, Gloopa), four scrub-grass zones using Dustara's encounter table, a Recovery Bay.
- `src/client/TouchUI.client.luau` — the touch battle screen, Sync bar, party swap and Linker panel.

The battle engine was run in a Lua VM for 200 simulated battles (wins, captures, level-ups and move learning all worked). It has **not yet been run inside Roblox Studio**, so expect a round of small fixes on first play.

Creatures show as type-coloured orbs with their names until the models are imported (next step).

## Open it in Roblox Studio

**Option A — Rojo (keeps Studio in sync with this folder)**
1. Install Aftman (https://github.com/LPGhatguy/aftman), then run `aftman install` in this folder. Or install Rojo directly.
2. Install the Rojo plugin in Studio (Plugins → Manage Plugins, or `rojo plugin install`).
3. In this folder run `rojo serve`. In Studio open a new Baseplate, click **Rojo → Connect**.
4. Press Play. Walk north to the three seedpods, pick a partner, then walk into the darker scrub grass.
5. For saves while testing: Game Settings → Security → **Enable Studio Access to API Services**.

To make a place file without live sync: `rojo build -o Alienmon.rbxlx` and open it in Studio.

**Option B — let Claude work inside Studio directly**
Roblox Studio has a built-in MCP server. On the computer with Studio:
1. Open **Assistant → … → Manage MCP Servers** and turn on **Enable Studio as MCP server**, then use quick connect for **Claude Desktop**.
2. Open this chat in the Claude desktop app on that computer. Claude can then read the place, run Luau, playtest, and import models.

Test on a tablet with Studio's **Device emulator** (Test → Device) set to iPad and a phone before publishing.

## Next steps
1. Import Dustara's world kit and Rook/NPC models at the Roblox budgets above; replace the greybox, keeping the tags (`EncounterZone` + `Area`, `RecoveryBay`, `StarterPedestal` + `Species`).
2. Replace the battle orbs with ViewportFrame scenes showing the creature models (idle, attack, hit, faint clips).
3. Port quests/story from `data/story.json` and `data/quests.json` (Dustara chapter first), then Keepers and Relay Towers.
4. Decide the player-character question (see below), add trading between players and co-op Keeper raids once the single-player loop is solid.

### Decision needed from the owner
Roblox players normally play as their own avatar. Options: the player is **their own Linker** (Rook, Kit and Sola appear as story characters), or the player **plays as Rook** in story mode. The web game's CLAUDE.md treats the player as a silent protagonist, which fits the first option.


## Walk-in Recovery Bay and Supply (Dec 19, 2026)
Every town's Bay and Supply door on the 13 planets now leads inside (`src/server/Interiors.luau`): two shared rooms
built at runtime far above the worlds, 76 x 60 studs with 26-stud ceilings so the camera never feels cramped.
- Recovery Bay: curved counter with the nurse, a six-pod healing machine, benches, plants, posters. Heal at the counter.
- Supply: shelf aisles, a fridge wall, a capture-pod display, the counter with the clerk. Shop at the counter.
- The glowing ring inside the door takes you back out to the door you came in by (it arms once you step off it).
- While indoors the player still counts as being in the world outside; the client drops the outdoor haze and swings
  the camera behind Rook on the way in and out.
- Studio test hook: `ServerStorage.InteriorDebug:Invoke(player, "heal"|"shop", door)` or `(player, "leave")`.
- Battle test hooks (Studio only): `ServerStorage.BattleDebug:Invoke(player, species, level)` starts a wild battle;
  `ServerStorage.BattleAuto:Invoke(player)` plays whatever battle is running to the end with the lead's first move.
  Dec 19 check with the strong preset: Hank Briggs, Dr. Lysa Moor, Captain Marsh and DJ Static all battle and hand
  over their shards (4 of 8), and a Glyphos trainer battle marks them BEATEN.

## 3D battles (Dec 2026)
Battles are staged in the world, not on a flat screen. `src/client/BattleStage.luau` turns Rook toward the most
open direction, places his partner beside him and the wild Alienmon ~20 studs ahead, and finds a camera spot with a
clear view of both. Models live in `ReplicatedStorage.MonModels.<Species>` (133 species, IDs in `mons/assets.json`);
anything without a model gets a glowing type-coloured stand-in. Every Alienmon you can meet on the first six worlds
(Dustara, Ferrox, Sporeholm, Thalassa, Neonis, Glyphos), wild or on a trainer's team, has a model, and so do the three
starter lines. The Dec 19 batch came from the Tripo models already in Squatch Studio (sources in `mons/mons3_sources.txt`).
Imported SurfaceAppearances sometimes render plain grey, so the importer swaps them for the colour map as TextureID.
Some models face the wrong way after import: `MonImporter.FACING` holds their extra turns. Test any species in Studio with
`ServerStorage.BattleDebug:Invoke(player, "<Species>", level)`.

- Models: Sporeholm_3D_Game GLBs cut to <=8k tris / 512 px by `tools/mon_opt.mjs`, uploaded at about one a minute,
  inserted with `tools/studio/MonImporter.luau` (lives in ServerStorage). Raw models face +X, so the importer turns
  the mesh's PivotOffset 90 deg: `PivotTo(cf)` then makes a creature face `cf.LookVector`.
- Each battle event from `BattleEngine` carries `at`, the dialogue line it belongs to. The HUD plays the lunge,
  projectile, beam or faint and moves the HP bar while that line is on screen.


## Story, NPCs, voice and music (Dec 2026)
Book 1 Act 1 (chapters 1-3) plays in Dustara: the birthday intro, the starter at Dr. Vashti's Observatory (any of
the three; Sola takes the counter, per the canon rule), the humming bridge and Zib, Mom, the rival battle with
Sola in the corral, and the Recovery Bay night. Data is generated from the Alienmon 3D story by
`tools/gen_story.py` into `Data/StoryDustara.luau`; `StoryService` (server) owns each player's step, and
`StoryClient` plays scenes (letterbox, speaker, tap to advance, camera cuts, objective bar with compass).
- Story cast is spawned per player on the client; townsfolk (`Townsfolk.luau`) are shared and talk with a prompt.
- NPC models: Alienmon 3D GLBs cut to 9k (cast) / 6k (townsfolk) tris, rigged with Studio's avatar auto-setup
  (ReplicatedStorage.NpcRigs, arms lowered and pivot turned by ServerStorage.RigPrep), Roblox's R15 idle.
  Unrigged models stand static from ReplicatedStorage.NpcModels.
- Voice: Roblox limits audio uploads, so recorded lines are stitched into three ~3.5 min OGG sheets
  (`voice/index.json` -> `Data/VoiceIndex.luau`, ids in `Data/Audio.luau`). A line's recording plays only when the
  shown text is exactly what was recorded (so non-Plazmo starter paths play the changed lines silently).
- Music: Dustara theme, Battle Spark, Victory! (`Music.client.luau`), ducked under voice.

## Linker menu, Xenodex, Bag and Supply shop (step 5)

- **Linker button** (top right) opens one touch-first hub with three tabs. Every control is at least ~72 px at tablet scale, and the panel scales down to fit phones in landscape.
  - **Party**: cards with HP, status, lead and fainted states. Tap a card for its summary: a turning 3D model, EXP to the next level, stats, moves and lore. **Make lead** swaps that Alienmon to the front.
  - **Xenodex**: all 322 species by number, with All / Seen / Linked filters. Seen Alienmon show a black silhouette; linked ones show the full model, lore and evolution.
  - **Bag**: Items and Pods. Healing items ask which Alienmon to use them on.
- **Battle Bag**: the gold **Bag** button beside Beam/Run. Using an item takes the turn. Tether Pulse and Stun Spray only work on wild Alienmon.
- **Supply stall** beside the Recovery Bay, staffed by the clerk from the 3D game. Items, prices and shelf tiers match the web game (`src/progression.js`): the shelves fill as the player earns Star Shards. Ether Gel is left out because the Roblox battles have no PP.
- Data: `src/shared/Data/Items.luau`. Server: `src/server/LinkerService.luau`. Client: `src/client/LinkerMenu.client.luau`. Saves made before the Bag existed get the web game's starting items.
- Studio test hook: `ServerStorage.LinkerDebug:Invoke(player, "team")` (or `"shards"`) sets up a test save during a Studio playtest. It only exists in Studio.

## The 14 worlds (WorldKit)

Every world from the World Build Packs is built in Studio and can be walked:

- each world has its towns, a Recovery Bay, a Supply shop and wild zones
- the ship pad opens a STAR CHART where you fly between worlds

**How the worlds are made**

1. `python3 tools/parse_build_packs.py <packs folder> worlds` reads the Build Pack markdown files and writes `worlds/<key>.json`. Each file lists the world's scenes, zone grids, crossings and buildings.
2. `python3 tools/pack_worlds.py` packs those files into:
   - `src/shared/Worlds/<Key>.luau`
   - `src/shared/Data/EncounterAreas.luau`, the web game's wild tables for each section
3. In Studio, `require(ServerStorage.WorldKit).buildWorld("<key>")` builds the world under `workspace.Worlds.<key>`. It takes about 0.6 seconds per world. The source is in `tools/studio/WorldKit.luau`.
   - It writes the terrain: cliffs, water or ice, lava and chasms.
   - It adds paths, bridges, fences and buildings, each with a dark doorway and a glowing ring.
   - It adds landmarks, grass with an `EncounterZone`, lamps and the ship pad.
   - Recovery Bay and Supply doors get `Service=heal|shop`.

**Where the worlds are and how they run**

- Worlds sit far apart in one place; StreamingEnabled loads only the area around you.
- `WorldService` (server) handles:
  - which world you are in
  - flying between worlds
  - heal and shop doors
  - a safety net that brings you back if you fall below the map
- `WorldClient` (client) handles:
  - each world's lighting
  - the star chart UI
  - hiding Dustara's story bar while you're on another world

**Wild Alienmon**

- A scene with its own web-game table uses that table.
- A scene without one borrows the nearest scene's table in the same world.
- If there is none, the planet pool is used.

**Playtest switch:** `UNLOCK_ALL = true` in `WorldService` opens every world.

**Still to do**

- Keepers and Star Shards for each world
- Story quests for each world
- Townsfolk NPCs
- Trainer battles at `TrainerSpot`s
- Surf encounters

## People and quests on the 13 worlds (WorldLife)

`python3 tools/pack_people.py` turns the game data into two data modules:

- `Shared.Data.WorldPeople`, from `planets.json`, `town_people.json` and `progression.json`:
  - Keepers and their teams
  - 163 trainers
  - townsfolk lines
  - Ystra's three legends
- `Shared.Data.WorldQuests`, from `quests.json` and `story.json`. The story text is copied unchanged:
  - 59 quests: the main story from M05 to P03, plus every side quest on these worlds
  - 14 book-sync scenes

Each objective is given the Build Pack scene it happens in. The script works this out from the web game's section numbers, from scene roles that mention the quest id, and from the spot names.

`src/server/WorldLife.luau` places everyone and runs the quests.

**Keepers**
- The 8 Shard Keepers stand in their scene with a glowing ring.
- Beating one gives that world's Star Shard, which also opens the next shop shelves.
- Their own side quests start from talking to them, with a "!" over their head.

**Trainers**
- Trainers stand on the Build Packs' trainer spots.
- Each one can be beaten once, for Stardust.

**Quests**
- Main quests start on their own once the one before is done. Their opening lines play when you reach their world.
- Side quests come from givers marked with "!".
- Objectives that happen on the Molten Frontier or in Dustara are told as lines, not played.
- Objectives on these worlds get markers that only show for players who are on that step:
  - NPCs for talks and battles
  - gold beacons for things to examine or collect

**Supported objective types**
- visit, talk, show, deliver
- examine, collect
- catch, catch_type, xenodex
- battle_trainer, defeat_boss, battle_rival (Sola's team is the starter that beats yours), defeat_keeper
- legendary_encounter
- cutscene / spot_event
- choice (shown as a card with big buttons)
- win_battle

**Tracker bar**
- A gold bar at the top shows the story or quest step, with an arrow and the distance.
- It is hidden on Dustara, which has its own story bar, and during battles.

**Surfing**
- Swimming in a world's water meets the nearest area's surf table.

**Studio test hooks**
- `ServerStorage.LinkerDebug:Invoke(player, "strong")` gives a level 80 team and skips the intro.

**Character models**
- 22 new rigged models were uploaded on Dec 18, 2026, at about one a minute. The asset ids are in `npcs/world_npc_assets.json`.
- Named cast with their own model: Hank Briggs, Dr. Lysa Moor, Captain Marsh, DJ Static, Old Basalt, Ingrid Vale, Echo and Iris, Mortimer Kade, Strand, Pell, Teo Reyes and Orra Venn. One Helix grunt model is used for every Helix person.
- Nine townsfolk models add variety: spice vendor, sand ranger, mesa mechanic, mirage surveyor, windmill tender, deep-well diver, and Sporeholm's technician, coach and sampler.
- `castFor` in WorldLife picks the model at runtime:
  - named story people get their own model
  - everyone else is cast by role from the shared pool
- Pipeline:
  1. `tools/npc_opt2.mjs` cuts each model to 9k / 6k tris with 512 px textures.
  2. Upload as a Model asset (Open Cloud).
  3. `tools/studio/NpcStager.luau` stages it and turns it to face -Z.
  4. Studio avatar auto-setup (Development) rigs it.
  5. `NpcStager.finish` preps the rig and files it.

**Limits**
- Interiors are not built. Quest steps that happen inside a building take place outside it.
