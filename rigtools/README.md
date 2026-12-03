# Rigged models in the game

The new rigged Alienmon and townsfolk for the first 5 levels. Live on maps-v2 (3d.alienmon.com) since Nov 22.
Add `?rig=0` to the address to play the same build with the old models, for comparison.

## What is new

- `sporeholm3d/m/rig/`: rigged copies. `br_rig_<species>` are the 20 first-level Alienmon with every move as its own animation.
  `tr_<name>` are townsfolk with their own idle, walk and run.
- `sporeholm3d/rigged.js`: points the game at those copies (loaded right after `assets.js`).
- `sporeholm3d/game.js`: the live build plus 12 small hooks, made by `rigtools/patch_built_game.py`.

## The 12 hooks, in plain words (port these into the PC source before a local or PC build)

1. Battle model: if `window.RIGGED[species]` exists, load that instead of the old battle model. Plazmo keeps its flame unless listed.
2. When a move is used, pass the move's name along with "lunge", and wait for the clip's contact time before the target flinches.
3. and 4. The creature controller accepts and stores that move name.
5. The lunge plays the clip named after the move (for example `spore_shot`), sped up so the hit lands on time. Unknown moves fall back to "battle attack" or "battle special" as before.
6. Townsfolk: when a `tr_` model has its own `idle_v2`, `walk_v2` and `run_v2`, keep them.
7. Those models are not turned by Rook's idle offset.
8. The animation lookup uses the model's own clips when it has them, else Rook's retargeted ones as before.
9. Every spawn (map wanderers, wild battles, trainer teams) swaps to the rigged copy listed in `window.RIGMAP`.
10. and 11. Rigged Alienmon on the map blend into their own walk cycle while they move, at a speed matched to how fast they travel.
12. The afterimage trail on slam-type moves copies the model without its animation controller (copying it crashed).

## Nov 23 fixes (test branch fixes-1123, not live yet)

Port these into the PC source too.

13. Townsfolk arm settling (`bn` in game.js, called every frame for each townsperson): the `tr_` models face +X inside their
    group, but the code took +Z as "forward", so it pushed one forearm across the body and the other out to the side.
    DX-4's thin robot arms showed it worst. Now "forward" is worked out from the shoulders: the direction from L_Upperarm to
    R_Upperarm, turned a quarter to the front. The forearm may keep up to 0.2 of its own outward angle (was 0.04, which pulled
    DX-4's hands into his thighs), and it only gets a small forward bend (up to 0.18) when the clip doesn't already have one.
14. Head look-at (`At` in game.js): same wrong "forward", so townsfolk turned their heads sideways when you stood in front of
    them. It now uses the same shoulder-based forward.
15. world.js, all 5 world kits: open walk-in door leaves no longer carry the gold ring (it was left floating beside doors whose
    leaf didn't show, like Your House). Grass tips and seed heads sway with their blades instead of hanging in the air. Window
    frames and sills sit on the real wall surface, sampled from the wall mesh. A door leaf that would swing into a neighbouring
    dome or its own wall swings inward instead.
16. world.js: rooms with a stair notch get a real door (frame, two leaves that swing open, a step and a lamp).

## Nov 23 voice fixes (made by `rigtools/voice_fix.py`; port these into the PC source too)

Run `python rigtools/voice_fix.py sporeholm3d` on a fresh built game. It is safe to run twice; it skips what is already done.

17. `audio/voicebank.json`: 713 clip offsets were 5,802 bytes early, so those lines started with a scrap of the previous line.
    Every start offset now moves forward by 5,802.
18. `VOICELINE` (3 places in game.js): if the full text has no clip, try again without a leading "Name: " (trainer and
    townsfolk lines are stored without the speaker's name).
19. Battle log: after a voiced line, wait for the clip to end (up to 14 s) instead of moving on after 0.9 s, which cut voices off.
20. Sporeholm quest lines: quest text given as a plain string now looks up its clip, so the 79 quest lines speak.

17. Resting palms face the body (Nov 23, game.js `bn`): after the hand is placed, the forearm turns about its own axis so the hand's palm (hand-bone local +Z on the Tripo rig) faces the body's centre line instead of forward. Scaled by the settle weight, so walk/run blend the same way. index.html loads game.js?v=bt3.

## Nov 24 playtest fixes (branch opening-1123, merged into maps-v2; port these into the PC source too)

Copy `sporeholm3d/game.js`, `world.js`, `index.html`, and the new `hudpos.js` and `perf.js` from maps-v2. What changed:

21. Trainer "!" soft-lock (game.js, live since bt3h): if a trainer battle can't start (team fainted, model failed), that trainer gets an 8 s cool-down instead of re-firing every frame; errors are logged; the "!" line auto-advances after 6 s.
22. Load warm-up (end of `startGame`, before the render loop starts): the loading screen stays up while every texture is uploaded, one game step runs (so DX-4's orb light is already off), shaders compile with `compileAsync`, and five warm-up frames render around Rook. This removes the long stutter in the first seconds of play.
23. Talk-box typing runs on real time (46 characters a second), not per frame, so it no longer crawls when the frame rate dips.
24. `hudpos.js` (new): the Objective banner sits at the bottom centre, just above the talk box.
25. Opening walk (game.js + world.js): Dusty stops Rook at the fountain, a lab aide greets him at Dr. Vashti's door, the "long day" line is reworded, and the first objective after the starter is new.
26. Dustara waterfalls are animated (world.js, all 4 Dustara kit copies, plus the lava falls).
27. Battles: Rook's panel always on the left, the enemy's on the right; battle cameras keep Rook's side on the left; enemies turn to face Rook at the "!" and keep facing him all battle.
28. `__brFix` (game.js): battle rigs drop stray unused vertices before sizing, so Dunetrot, Skitterbit, Tiktrill, Liftant, Hivemaw and Cactling load at full size with feet on the ground.
29. world.js: Dustara docks, decks, the DFC3 causeway and the lava and canyon bridges follow the map warp, so rails, planks and pilings line up with the walkable path.
30. world.js: mine doorways (`D.caveMouth`) and the Sunset Tunnel exit show a lantern-lit recess instead of a flat black void.
31. game.js `bi`: the Sunset Tunnel ambush "lanterns go out" overlay is now a soft edge vignette under the battle UI (z-index 14) instead of near-solid black above it.

index.html loads world.js?v=wd8, game.js?v=bt5, hudpos.js?v=1 and perf.js?v=1.
32. Tamsin uses her own rigged model: assets.js adds "tr_tamsin" as a streamed model, and her NPC entry in game.js uses model "tamsin" instead of d032_dust_bell_ringer (assets.js?v=wd4t, game.js?v=bt6).
33. Sunset Tunnel expanded (world.js `sunset1`/`sunset2` grids grow from 40x30 to 78x56, about 4.4x the walkable floor): new chambers on B1 and B2, lantern posts, light baked into the floor texture, and a hidden crawl to the Still Water Shrine (pond and altar). game.js stashes accept a fixed spot, a height offset and a custom message; 7 new Linker stashes save as `stash[id]` in dustara_rpg. index.html loads world.js?v=wd9, game.js?v=bt7.
34. Phone / touch controls: new file `sporeholm3d/touch.js` (loaded before perf.js as touch.js?v=5). It turns on only on touch screens (`pointer: coarse`) or with `?touch=1` in the address (`?touch=0` turns it off); on desktop it does nothing. Left side: floating joystick (push far to run). Right side: drag to turn the camera, pinch to zoom. Buttons: A (talk / confirm, sends KeyE), Jump (Space), B (back, sends Escape or closes Linker screens), Bag (Tab), Map and Menu (calls window.LINKER), and full screen. Taps on dialogs and the prompt line advance them. On phones the help text and key hints are hidden and the HUD is shrunk and tucked to the edges.
35. index.html: viewport meta (`width=device-width,initial-scale=1,maximum-scale=1,user-scalable=no,viewport-fit=cover`) plus mobile-web-app-capable and theme-color, so phones render at their real width; loads touch.js?v=5 and game.js?v=bt7m3.
36. game.js `sp` (movement): if no movement key is held, it reads the analog joystick from `window.__TM` (`f` forward, `s` strafe, `run`); keyboard still wins. Graphics presets `Xs` and the startGame `setPixelRatio` multiply their pixel ratio by `window.__PRM` (set by touch.js on phones, 1 when unset), so desktop is unchanged.
37. touch.js v2: on phones the cutscene/talk box keeps room on the left for the speaker portrait (it had covered the name and first words), and in landscape the portrait sits at the same height as the box.
38. touch.js v3: a townsperson's speech bubble (#dlg) no longer hides the joystick, so you can walk away to end it like on desktop (it was trapping phone players). On phones the bubble sits above the buttons, and the "Tab / Start: Bag & Team" line is hidden.
39. game.js: Old Dusty stands at the bonfire (DB2, `dustyFire`) during the "lab" story step too, since his "Every crack in that canyon" line plays there; his market copy (`dusty`, DB4) is hidden for that step (game.js?v=bt7m2).
40. Townsperson chats can be force-closed on phones: touch.js v4 adds a round ✕ on the speech bubble, and B also closes it. game.js sets `window.__closeDlg` in the main loop (hides #dlg, clears the talking NPC `Ri`, stops the voice line) so the close is clean (game.js?v=bt7m3).
41. Objective guidance arrow is bigger: hudpos.js v2 makes #objArrow 40px (was 22px) with a soft green glow; on phones touch.js v5 makes it 34px. index.html loads hudpos.js?v=2.

## Nov 24 stairs + NPC facing fixes (branch stairs-npc-1124, live on maps-v2 Nov 25 together with mobile-touch; port these into the PC source too)

42. Stairs ground check (game.js `et`, `ip`, `sp`): the player's ground ray no longer stops looking 3.2 m above the terrain (new 4th argument `fr`), so tall built stairs and upper floors stay under Rook instead of going invisible. `__gL` keeps the last ground height so the next step is probed from the step, not from under it, and when climbing Rook can trail the surface by at most 0.08 m (was unlimited), which stops the sprint sink.
43. Steep-ground block (game.js `__gT` inside `ip`): Rook can't walk into a steep slope of drawn terrain that sits more than 0.45 m above his feet (face steeper than about 45 degrees, terrain meshes only). This is the waist-deep sink beside the 112 steps: the walk strip is 2 m wide but the drawn slope beside it is wider, so walking up beside the strip put Rook inside it. Now he rides on what you see.
44. NPC facing and walk speed (game.js `__trFace`, `ki`, `$t`, NPC `w`, `Ut`): townsfolk with their own walk clips are turned to face where they walk, measured from each model's shoulders and toes (41 Dustara townsfolk were a quarter turn off, so they walked sideways or backwards). Their walk clip now plays at the speed their feet actually travel, so feet don't slide, and the arm-settle pose fades out while they walk. index.html loads game.js?v=bt8n.
45. world.js (Canyon Steps, DB3/DB4, wd10): canyon walls (D.canyonWalls) now stop at the walk height when the cell inside the lip is lowWalk (steps, canyon floor, bakery path), so they no longer stand 8-16 m tall over the steps and the floor. The 112 steps get exact heights (0.3 m at the top to -15.8 m at the floor, minus the smoothed tile height `cHb`), with a flat square landing where the two flights meet (`cS`, lines up with the bakery path at about -2.8 m). Tread loop split into two flights plus a landing slab; no rope across the landing. index.html world.js?v=wd10.

46. Interiors and textures detail pass, first slice (branch interiors-detail, Nov 25 2026). Port all of this into the PC source:
    - NEW sporeholm3d/roomkit.js (`ASSETS.roomKit(THREE, { add, std, root, seed })`): a shared kit for finished rooms. Thin plaster walls with wood wainscot, baseboard, crown and cap; plank or tile floors; windows with casings, steel grids, glass, a painted canyon view inside the wall, curtains, and cheap sun beams and sun patches; plus props (bookcases with books, wall shelves, plants, rugs, lamps, speakers, frames with art, cushions, clocks, cork board, baskets, crates, string lights). Everything merges into a handful of meshes per room (merged batches by material), at most 2 sun lights plus the lamps that ask for one.
    - NEW textures in sporeholm3d/tex/: rk_plank_d/_n, rk_tile_d/_n, rk_plaster_d/_n, rk_rug1_d, rk_rug2_d, rk_view_d, rk_pave_d/_n (pave not used yet). All original, made by NEW rigtools/make_rk_textures.py (numpy + Pillow, fixed seed, run `python3 rigtools/make_rk_textures.py`). The plaza flagstones are drawn in code, not from a picture.
    - roomkit textures load as 4x4 colour stand-ins and swap to the picture on load; the swap calls texture.dispose() first, because a texture already drawn at 4x4 keeps its small GPU storage otherwise (that showed as flat-coloured floors and rugs).
    - world.js (Dustara kit, buildPlace): a place with `fine: { floor, wins, panel, trimC, dress({ K, X, Z, lite, fy, Y }) }` skips the painted floor and the old block walls and builds through roomKit.shell; its floor sits at 0.065 (door notches and portal rings follow). house1f and house2f now have `fine` definitions: downstairs kitchen (teal cabinets, butcher-block top, blue tile backsplash, sink, cooktop, hood), dining table, living corner (TV between floor speakers, couch, coffee table, rug), stairs, bookcase, reading chair, entry table, gallery; upstairs Rook's room (bed with nightstand, telescope at its window, desk with screen and speakers, cork board, string lights, bookcase, wardrobe, Alienmon posters from the game's own dex art, rug with a board game, bean-bag corner, bench, pendant).
    - world.js SCN.DB2 (Dustmere Plaza): rings of sandstone setts with a terracotta border course and the compass star drawn into a ground painter and onto a thin overlay disc that follows the ground height (the shipped ground picture for DB2 is pre-baked, so the overlay is what shows); a low sandstone kerb round the plaza, open at the roads and the shuttle landing; six big potted desert plants framing the north, west and south entrances.
    - index.html adds roomkit.js?v=rk3 before world.js and loads world.js?v=wd13 (after merging the live stairs/phone-controls work).
47. Interiors detail pass, second slice: Recovery Bay, Dustmere Shop, Abernathy's Bakery (branch interiors-detail, Nov 25 2026). Port into the PC source:
    - rigtools/make_rk_textures.py adds stone(): rk_stone_d / rk_stone_n (cream limestone slabs, 4x4 per 2 m, thin grout); new files tex/rk_stone_d.webp and tex/rk_stone_n.webp.
    - roomkit.js: new "stone" floor material; shell() takes fine.floor "stone" as well as "tile" and plank.
    - world.js recoveryBay gets a fine block: stone floor, arched healing alcove with a glowing basin, curved reception desk, medicine cabinets, waiting lounge with two sofas and a rug, water cooler, records desk, bench and cork board, pendants. The ladder to the attic is unchanged.
    - world.js (Dustara block, before DROOM): dFineRoom / dGoods / dShelfUnit helpers; DFURN.dShop and DFURN.bakery rebuilt with the room kit (old versions kept as dShopOld / bakeryOld as fallbacks). dShop also furnishes Harbor Store, Lantern Shop and the other rooms mapped to it. Each room lays its own textured oval floor and hides the building's old floor disc.
    - world.js Dustara GHT: inside a walk-in room the ground uses that room's own level (the pad the point is most inside wins), so a neighbour's flattened yard no longer rises through the shop floor.
    - index.html loads roomkit.js?v=rk4 and world.js?v=wd14.

## Nov 25 live hotfix: catching and falling (maps-v2, port into the PC source)

48. Battle Linker menu (game.js `Fn`): a save with no pods at all (a new Dustara start has `pods:{stasis:0,harmonic:0}`) showed only "Back", so nothing could be caught. Now the first time this happens the bag gets 5 Stasis Pods ("You found 5 Stasis Pods packed in your bag!", flag `flags.starterPods`); after that an empty bag says "You're out of pods. Shops sell Stasis Pods." index.html loads game.js?v=bt8u.
49. Safety net (new safety.js, loaded after sidequests.js): every 0.1 s it checks the player against `GAME.groundY(x, z, y, 1)` and `GAME.canStand`, remembers the last spot they stood on firmly, and puts them back there with "Back on solid ground" if they are more than 0.6 m under the ground for 0.4 s, hang more than 0.3 m in the air without dropping for 1.6 s (or 5 s airborne in all), or drop 1.2 m into a spot nobody can stand on for 0.6 s. Teleports (more than 6 m in a step) and a hidden player (cutscenes, flights) reset it. Works the same with keyboard, controller and the phone joystick.
50. Talk camera through walls (game.js `ht`, the talk-shot picker): on a tall phone screen the shot in Vashti's lab ("The Cactus Gardens are east...") could sit outside the room, so the frame split between the inside and the wall. The picker now also collects walls, ceilings and big buildings (bounding radius 7 to 60 m) and adds a penalty of 7 to any camera spot whose line to either speaker crosses one, seen from either side, so it picks a spot inside the room. index.html loads game.js?v=bt8w.
51. Vashti's Observatory Lab roof (world.js `defPlace("vashtiLab")` dress): the round room had no roof, so low talk shots showed black sky above the walls. It now has a plastered dome with 16 timber ribs and a brass-studded ring beam (painted canvas texture, its own seeded random so nothing else in the map moves), radius 7.75 x 6.15, 2.6 m high, from 3.15 m. It draws back faces only, so the play camera can still look in from above. Named "nocol" (no collision). index.html loads world.js?v=wd13d.
52. Tamsin in the Cactus Gardens scene (new tamsin-seat.js, loaded after safety.js): she stood where the cacti and the talk camera hid her. Now, until the story moves past the garden (steps field, cactling, map, pack, bonfire, tunnel, stowaway, coral, gate, done), she sits 3 m west and 3.5 m north of her old spot on open dirt, on a flat sandstone rock, eating an apple (bitten red apple with a stem and leaf in her right hand, left hand on her knee). Her body is turned to face 45 degrees whatever way the rig is built inside its group; small plants and pebbles within 1.4 m are cleared so nothing pokes through her. During her intro line ("An explorer sits on a flat rock eating an apple...") the talk camera is set 2.9 m in front of her at seated eye height. After the garden she stands normally and the rock and apple are hidden. Port to the PC source as a story-actor pose plus two small props.

## Nov 25 Observatory move, now live (built Nov 24 on branch dustara-observatory; port these into the PC source too)

Copy `sporeholm3d/world.js`, `game.js`, `linker-data.js` and `index.html` from maps-v2. What changed:

53. world.js (Dustara `dmap` only): two new scenes east of Sola's Yard. DA5 "Observatory Switchbacks" at [120,0] (five rope-railed legs up a banded red hillside) and DA6 "Vashti's Observatory" at [150,0] (grand stair, summit courtyard, the Crater Observatory, a balcony over the town with two coin telescopes). The summit is 26 m up. A path is carved out of DA4's east edge (rows 13-16, x 112-119) with an "OBSERVATORY / 112 steps up" sign.
54. world.js: the old observatory on DB1 is taken off after DB1 builds (dome, telescope, dish, pipes and its walk-in); the hill becomes Stargazers' Hill with a coin telescope aimed at the new dome. Its sign now reads "STARGAZERS' HILL / lookout & garden".
55. world.js: the "Crater Observatory" door (OUTPORTALS) is now on DA6 at [168.46, 11.41]; the lab's "Go outside" door returns to DA6.
56. world.js: far view of the town from the summit. `OBS2.town()` builds low-detail stand-in roofs (data baked into `/*IMPD*/`) for town scenes that are not loaded, hidden whenever the real scene loads. The frontier detail pass takes `D.XLITE` / `D.xClear` so the new slopes and balcony aren't buried in rock stacks.
57. game.js: every Observatory objective points to DA6 (k("DB1") -> k("DA6")); objective and hint text say "over the canyon bridge and up the switchbacks"; Dr. Vashti (outdoor, after the map step), her story NPC and the Lab Aide stand in the DA6 courtyard; the Lab Aide's greeting fires at the top of the grand stair (Ct(161.5,17.5,4.5)). DA5/DA6 are added to G3[1] (act 1 scenes) and the d_town zone; the map manifest gets the two scenes, their exits, the moved door, NPC spots and walk-in, and DB1 is renamed Stargazers' Hill.
58. game.js: Mom's line now reads "Past the fountain, over the canyon bridge and up the switchbacks." Its old voice clip (v3d_dus_0151_mom.mp3) is unmapped because it said "West across the plaza"; record the new line in the next voice pack.
59. linker-data.js: DA5 and DA6 added to the Dustmere Rim zone.

index.html loads world.js?v=wd14ob, game.js?v=bt8ob, linker-data.js?v=cl1ob. The lab's new domed roof (above) stays; only its "Go outside" door now leads to DA6.

## Nov 25 bigger shop, bakery and clinic (interiors slice 2, now live; port into the PC source)

60. Roomier rooms, at least Rook's room size, with the camera at its normal distance:
    - world.js: Recovery Bay grid grows to 18x14; new places `dShopIn` (Dustmere Shop, 16x13, plank floor) and `bakeryIn` (Abernathy's Bakery, 16x13, tile floor), each with a fine room-kit block (shelving and gondolas, east checkout with Stasis Pod capsules; oven, racks, display cases, cafe tables) and the old furniture kept as a fallback. Two OUTPORTALS replace the DB2 walk-ins "Dustmere Shop" and "Abernathy's Bakery" (doors at [52.86, 34.75] and [52.75, 50.4]). The middle pendant in the shop is removed and the bakery's moved to (10.4, 3.6) so they don't block the view.
    - game.js: the DB2 Clerk stands in dShopIn at (14.1, 7); Mr. Abernathy in bakeryIn at (7.75, 4.45); the Recovery Bay nurse at (9.6, 3.15). The shop menu still opens by the Clerk's name.
    - game.js static-mesh merge keeps the room-kit wall side tag: the merge key and the merged mesh and its outline carry `userData.rkEdge`.
    - roomkit.js: wall pieces inside a doorway notch in the outer row, and the corner posts on the outer walls (door jambs), are tagged with that outer wall; world.js doorNotches tags the door, frame, header and lantern with the wall side in fine rooms.
    - cutaway.js: hides the tagged pieces on the camera's side (world-space boxes); restores them when the camera moves.
    - index.html loads roomkit.js?v=rk7, world.js?v=wd20ob, game.js?v=bt9ob, cutaway.js?v=3.


## Nov 26 Dustara outdoor surfaces (now live; port into the PC source)

61. Outdoor surfaces at the interiors' level of detail, with no new meshes or draw calls:
    - new `sporeholm3d/surfaces.js` (loaded before world.js): a world-space (triplanar) shader patch with colour and normal maps. It finds tagged surfaces in the scene every 1.5 s and upgrades their material once, so streamed scenes, walk-ins and merged statics all get it. It chains any patch a material already has (the merged statics' per-vertex glow, Dustara's swatch shader). Phones load the textures at 512 px.
    - new textures `sporeholm3d/tex/ex_*.webp` (adobe, rock, block, roof, grit, dxstone, dxwood; colour + normal), all drawn from noise by `rigtools/make_ex_textures.py`. No photos, no outside art.
    - world.js (Dustara `dmap` only): tags the painted textures in `mk()` (adobe, stone, rock, stalk, shingle), the canyon wall canvas, each ground mesh and its map, the far mesa material (`OBS2.stand`), and the swatch textures through `DXSURF` in `dxT()`. Sandstone domes and walls and the boards are redrawn at full detail in the swatches' own colours; the red rock and canyon keep their own colours and gain rock bedding and relief; the ground gains grain, pebbles and small cracks.
    - index.html loads surfaces.js?v=ex7 and world.js?v=wd23ex.


## Nov 26 blocking fixes and ground seating (now live; port into the PC source)

62. The Crater Observatory door could not be reached: the far-view stand-in pieces that a real scene hides (`K.grounds` with a matching `userData.rect`) were taken out of the floor list but stayed in the wall list, so an invisible stand-in wall sat in front of the door. game.js now removes them from the walls too (both load paths) and puts them back on unload. Walked from the summit courtyard into the lab on a phone-size screen.
63. The market row in Dustmere's south lane (DB4) parted round the rope bridge's head: three stalls west, two east, lemonade stand past the copper stall, so the walk from the road onto the bridge is clear. Walked market → bridge → Oasis Fork end to end along the deck's centre.
64. New `sporeholm3d/seat.js` (loaded before world.js): keeps scattered plants, pebbles and small props on the ground in every world.
    - Each world builder calls `SEAT.run(root, GHT, THREE)` before it returns; game.js calls it again on each assembled scene group 1.5 s and 6 s after it loads (`SEAT.later`), because the scatter fills in over the first frames.
    - Surface = terrain height, or the rock skin where one covers a steep face (skins are tagged `userData.skin`; their raster is kept on the root as `userData.seatSkin`).
    - A plant's parts share one origin across meshes (stem, leaves, bloom, seed tip), so they move together, by the amount the lowest part needs. Tiny things only follow, unless they sit low (pebbles); motes in the air are left alone.
    - Small props are lowered only when they hover over sloped ground, so things set on tables, shelves or walls stay put.
    - The automatic check: `SEAT.check(group, GHT)` counts what still floats (instances and props) and lists the worst. The test page probe (`rigtools/ground_check.js`) runs it on every loaded scene group.
    - index.html: seat.js?v=s4, world.js?v=wd24seat, game.js?v=bt11seat.
65. Feet on the floor, in every world:
    - game.js static-mesh merge (`P`): a new mesh name "floor" means "the player stands on it, it is never a wall". It joins the floor list even when its material has a custom shader (Dustara's swatch shader made the mesa rock and the sandstone terrace count as neither floor nor wall, so feet sank 0.3 to 0.5 m into them).
    - world.js: named "floor": the DA5/DA6 mesa rock skin (near view), the DA6 grand stair slabs, the switchback kerb stones, the observatory terrace, a 6-step sandstone stair in Dustara, the Ferrox wide iron steps.
    - seat.js: the player model's boot soles sat 4 cm under the player's origin; each model under the player is lifted 4 cm once (`userData.__lift`).
    - Checked with a probe that compares the visible floor top under every walkable spot with where the feet land (rigtools/ground_check.js covers the plants and props).
66. Dr. Vashti's Crater Observatory is about 2.2x bigger outside (DA6 build): radius 6.7 m, walls 6.2 m, dome and great telescope scaled to match (FSPEC `d_obsXL`, no walk-in; the lab is its own place). Closed arched double doors replace the open leaves. A sandstone terrace rings it and a red-rock plinth runs down the cliff on its north side. The SE turret came off; the dish moved to (177, 7.6); the planters flank the door at z 13.6. The door is now at [168.46, 13.4] (world.js OUTPORTALS and the game.js map manifest), arrival [168.64, 15.3]; Dr. Vashti's courtyard spot moves to (171.6, 15.6). The far view (`OBS2.stand`) uses the same size.
    - index.html: seat.js?v=s5, world.js?v=wd25fl3, game.js?v=bt12fl2.
67. Route to Dr. Vashti's lab checked end to end (town → canyon bridge → five switchback legs → grand stair → courtyard → the observatory's front door → inside the lab):
    - world.js DA5 ground: every switchback bend gets a round walkable landing (radius 2 tiles), so the bend never pinches the walk.
    - The lab door marker and arrival point moved to the new front door (OUTPORTALS DA6 at 168.46, 13.4; map manifest "Crater Observatory door").
    - index.html: surfaces.js?v=ex8 (adds `three()` for the ground check), world.js?v=wd26turn.
68. Feet on the floor on Sporeholm, Ferrox, Thalassa and Neonis (same check as item 65, spots where the drawn floor sat above the feet near each world's start: Sporeholm 80 → 4, Ferrox 141 → 3, Thalassa 251 → 9, Neonis 292 → 4; what's left is crate and rock tops beside the path):
    - game.js merge: a thin flat piece (named "" or "nocol", opaque, under 0.32 m tall, at least 0.5 m across and 0.8 m² in area) becomes "floor": house plinths, plaza discs, dock boards and stepping stones. Floor buckets are solid even when they hold a single small piece (the 30-vertex minimum skipped lone slabs).
    - game.js: meshes kept out of the merge (custom shaders such as Neonis' PBR stone) are solid too when opaque and not grass, water or "nocol" (Dustara 14 of them, Neonis none).
    - world.js Sporeholm mushrooms: the walkable cap top and the cap's rim lip are "floor", so you stand on the cap you see.
    - Debug only: `?dbgsrc=1` records what went into each merged mesh (userData.src) for the probes.
    - index.html: seat.js?v=s6, world.js?v=wd27ft2, game.js?v=bt13ft3.
69. Dustara restyle toward Kristofer's 12 reference frames (environment look only, no creature designs copied):
    - game.js Dustara day sky: purple-to-pink gradient into a golden horizon; a big ringed planet low in the north-east sky, two small moons and a band of pink clouds (all day-only, no fog). Haze turns lavender pink (#c99ac6); warmer, pinker hemisphere, ambient and sun light. Other worlds untouched.
    - world.js DX pass section 13 "the reference look": violet, teal and pink crystal clusters (instanced, one mesh per colour, never solid) at the foot of the rock, along trail edges and on the deep canyon floor; violet agaves with glowing hearts, cyan glow mushrooms, teal fiddlehead curls and turquoise glow cracks in the dirt; purple banners on the town's wider walkways.
    - world.js Dustara banner texture: a gold ringed planet with teal diamonds (replaces the three diamonds).
    - Speed: software-render test 6.0 → 5.6 fps at the plaza; ground check unchanged (crystals stay out of the solid list).
    - Still to do for the look: the tall rock walls around town hide most of the sky; lowering the far mesas comes next.
    - index.html: world.js?v=wd28st6, game.js?v=bt14st2.

70. Sunset Tunnel grown into a broad cavern (both levels, B1 and B2):
    - world.js: new scalePlace(id, k, ox) grows a place's whole layout k times on each axis. Sunset Tunnel B1 and B2 are now scale 2 (156 × 112 m each, 4× the floor area; walkable floor 1,882 → 7,450 m² on B1 and 1,395 → 5,540 m² on B2). They moved to ox 5000 and 5400 so they don't overlap other places.
    - Paths, rough edges and the place painters (pRect, pCirc, pPath, pRough, dcRough) scale with the layout; boulders, pillars, altar, waystones and pump keep their real size (oCirc / oRect). Walls are 1.7× taller, cave lights spread with the layout, and every dress() call places through X()/Z() so rails, timbers, lanterns, stashes and the arch land in the same spots, just farther apart.
    - The grown floor gets up to 50 violet, teal and pink crystal clusters along the cavern walls, a few glowing cap clumps and up to 8 crystal lights; spots near arrivals, portals and stashes stay clear.
    - game.js: arrivals, portals, item spots, NPC spots and door targets inside a place multiply by the place's scale (placeMeta scg), so a scale-1 place is unchanged.
    - Checked: both arrivals and all four portals stand on floor. Software-render test 24 → 21 fps in B2.
    - index.html: world.js?v=wd29tn4, game.js?v=bt15tn1.

71. Dustara sky over town:
    - world.js horizon (stand pass): the purple Sunset Range east of town is a third of its old height (front row 14-42 m, was 45-130 m; back row 12-20 m, was 26-44 m), so it sits low on the skyline and the pink sky shows above it when you look east or up.
    - Found while checking: from the plaza the camera's default tilt shows only about 9° above the horizon, and the town's own ring of mesa cliffs (22-30 m, 70-110 m away) fills that. Dragging the view up shows the sky; the cliffs themselves are town layout and stay.
    - index.html: world.js?v=wd30sk1.

72. Map screen (M, or the Map button):
    - New mapview.js: the map is now a real top-down picture of the whole world, baked from the game itself (map/<world>/: overview.webp plus 30 m tiles at 16 px per metre, about 30 KB each). Drag to look around; pinch, the wheel, + and − zoom from the whole world down to about 28 px per metre, and the sharp tiles load only for the part you're looking at. The target button jumps back to you.
    - Fog of war: everything is dark until you've walked within about 24 m of it outdoors; it's saved per world (localStorage am_fog_<world>).
    - Your arrow points the way you face. Inside a building or cave you show at its door.
    - Key places are named once found, coloured by kind: Home (teal), shops (gold), arenas and the tower (coral), the Recovery Bay (green), caves and tunnels (violet). Names come from each door's label or the place's own name.
    - linker.js opens it in place of the old block map (mode "map2"; M, Enter or Back closes, arrows/WASD pan, Q/R or +/− zoom) and keeps the old map for any world without a baked picture.
    - Baked so far: Dustara (9 × 12 tiles, 2.3 MB of tiles, 0.6 MB overview). The baker (bake.js / stitch.py) stays outside the repo.
    - index.html: mapview.js?v=1, linker.js?v=mv1.

73. Map screen for Sporeholm and Ferrox:
    - Baked map/sporeholm (10 × 7 tiles, 2.2 MB of tiles) and map/ferrox (8 × 8 tiles, 1.8 MB). All three live worlds now open the new map.
    - Baker fix: in a long page session Sporeholm's mushroom houses and gardens dropped out of the picture, so the baker now loads a fresh page every 5 tiles and re-bakes any tile that comes out as unloaded night-blue.
    - Labels: a door that isn't "Enter ..." (Climb the stair to ..., Crawl through ..., Open the ... door) is named by the place it leads to, with floor words dropped (Music Hall, Library, Clinic, Co-op Hall, Guesthouse). Places with "secret" in their name never get a label, so Ferrox's Helix Secret Lab stays hidden.
    - index.html: mapview.js?v=2.

74. Dustara's far-off rock reads as rock:
    - The flat salmon "mesas" on the skyline were the far-view stand-ins for town scenes that aren't loaded yet (OBS2.town in world.js): each one dropped a single flat-coloured wall from its roof sheet to the ground.
    - Those walls are now three rows high with a talus that flares out toward the ground, noise relief that matches at shared corners, red rock strata bands that darken toward the foot, and the far-rock surface texture ("d_far" in surfaces.js). Building walls (cream, not red) keep their own colour with the same light-to-dark shading.
    - No new meshes or draw calls; the stand-ins use about three times the vertices on their sides only. Frame rate in the market test view unchanged.
    - index.html: world.js?v=wd30rk1.

75. Sporeholm outdoor surfaces (first world after Dustara in the outdoor detail pass):
    - Four new painted-and-bumped surface textures made in house by make_ex_textures.py (tex/ex_spcap, ex_spfibre, ex_spbark, ex_sploam, 1024 px, diffuse plus normal): mushroom-cap felt with pores and dents, stalk fibre with long grooves, bark furrows with cross cracks, and forest loam with fallen leaves, twigs, pebbles and moss.
    - surfaces.js rules s_cap, s_stalk, s_bark, s_stone, s_wood, s_thatch, s_moss, s_ground. They keep each mesh's own painted colour and spots and add the surface relief on top (detail mode), so no designs change.
    - New emid option: the glow (emissive) of a self-lit surface takes the same light/dark relief, otherwise Sporeholm's glowing caps washed the relief out at night. Used on caps, moss and ground.
    - world.js (Sporeholm kit only, the map function): the kit's stalk, bark, stone, shingle, thatch, moss, plank and door textures, every cap texture and the ground mesh are tagged with those rules.
    - Seen while testing, already there before this change: black jagged speckles on the grass east of (137, 74), next to the blue tall grass. They stay with shadows, water and grass hidden, so they are most likely the headless test renderer; check on a real phone before chasing them.
    - index.html: surfaces.js?v=ex9, world.js?v=wd31sp1.

76. Ferrox outdoor surfaces:
    - Ferrox's riveted plate, rust, patch and shell materials (FXTRI in world.js's fmap) now take relief from their own pictures: one extra blurred texture read per face gives a height, and the shader bends the lighting by it, so rivets, weld seams, dents and rust pits stand off the metal. Strength FXBUMP 0.06, fading out from about 10 m to 29 m so far walls don't glitter. No new textures or meshes.
    - New ground texture tex/ex_fxsoil (packed rusty dirt, gravel, scrap flakes, bolts, washers, ruts and cracks) as surfaces.js rule f_ground, on Ferrox's open ground only. Town scenes (town: true) keep their painted plaza plates, which the gravel was hiding.
    - Thalassa's and Neonis's own FXTRI copies are unchanged.
    - index.html: surfaces.js?v=ex11, world.js?v=wd32fx3.

77. Dustara: the sky and the ringed planet show from town (finishes the "lower the tall rock walls" step left open in 69):
    - world.js Dustara outer wild (the red mesa country beyond the map's edges, right behind the town's north side): the hills rise about half as high (5–14 m → 2.5–6.5 m), the mesas are less than half as tall (3–18 m → 1.6–7.6 m) and the hoodoos about 60%. Same random draws, so every other piece stays where it was. Only Dustara's copy changed (Ferrox, Thalassa, Neonis and Sporeholm untouched). Walkable ground is untouched (all of this sits outside the playable map).
    - game.js Dustara day sky: the ringed planet sat low (about 6° up) and hid behind the cliffs; it now hangs about 22° up in the north-east sky, and the two small moons move up with it.
    - The canyon cliffs inside the map (Observatory hill, the cliff dwellings) keep their height: they're walkable terrain.
    - Picture: alienmon-reference/dustara-style/dustara_town_sky_before_after.jpg (plaza, looking north-east).
    - index.html: world.js?v=wd33sky, game.js?v=bt16sky.

## 78. Map screen: Close button, back gesture, opens centred (Nov 26)
- mapview.js: the "✕ Close" button on the map screen was hidden by CSS (`#mv .x{display:none}`), so on phone there was no way out. It now shows top right (52 px tall), and Esc and the phone back gesture close the map too (opening pushes a history entry; popstate closes it; closing by button steps that entry back).
- The view re-centres on the player one frame after opening, once the canvas has its final size.
- index.html: mapview.js?v=3.

## 79. Voices straight from the Book 1 audiobook (Nov 26)
- New `bookvoice-data.js` + `bookvoice.js` (loaded just before game.js). They wrap `window.VPLAY`: 156 story and NPC lines now play from the audiobook chapter files (ElevenLabs_Alienmon_Book1_V3 in Squatch Studio, prologue and chapters 1–11, chapter 4 not yet). The player seeks the chapter and plays only the matched pieces, skipping "he said" parts. If the chapter can't load in 4 s (offline PC build, bad signal) the game's own clip plays instead. `?bookvoice=0` switches it off.
- 82 lines already matched the book word for word and keep their text. 74 lines were paraphrases of the book; their on-screen text (game.js and comic-data.js) is now the book's own wording so the words match what you hear.
- `bookvoice-check.html`: lists every book-voiced line with a Play button and a Play all.
- The PC download needs internet for these lines; offline it falls back to the old clips.
- index.html: comic-data.js?v=gn1bv1, bookvoice-data.js?v=bv1, bookvoice.js?v=bv1, game.js?v=bt16bv1.

## 80. Fountain kerb flush, calmer plants, observatory door (Nov 26)
- world.js (DB2 plaza, roomKit kerb at r 7.62): the sandstone kerb ring round the plaza was 0.18 m tall and not solid, so you walked through it. It is now an inlaid band 0.06 m high (base 0.05 + 0.012 cap) that you walk over.
- game.js (the shared wind shader `windify`): mode 0 swayed by `pow(clamp(wp.y,0,8),2)*0.05` of WORLD height, so any bush or tuft standing on raised ground (terraces, mesas: y up to 8+) swung up to ~3 m. It now uses height above the plant's own base (`wp.y - wb.y`, base from instanceMatrix/modelMatrix), clamped to 3 m, times 0.012: bases stay locked to the ground and tops move a few cm. Mode 1 (tall grass) cut from `pow(y,1.5)*0.14` to `pow(clamp(y,0,2),1.5)*0.04`.
- world.js (DA6 observatory): the fitted door sat inside the 2.2x walls, so the wall under the telescope sign was blank. A gold-framed arched double door (2.5 x 3.5 m, brass bar, ring handles, hinge straps, turquoise glass diamonds) and a sandstone step now stand at x 168.46, z 15.75 (the wall leans out at its foot), on a 1.4 m deep sandstone surround. The group is `noLift` and placed at GHT height, so the path guard does not strip it.
- index.html: world.js?v=wd34b, game.js?v=bt17bv.

## 81. Canyon water, canyon steps, Canyon Garden, Rook's house moved, Vashti's scope scene, wider switchbacks (Nov 26)
- world.js `canyonFloor`: the canyon floor is water now, a slow turquoise river (scrolling ripple texture, merged quads over the c / deep-k / fissure tiles at CANYON_Y + 0.14; the fissure runs deeper at CANYON_Y - 0.95) with a few teal lights. It was an orange glow. Name "water", noLift.
- world.js dRim falls: each fall runs down to the water and lands in foam (new `D.foam`: two pulsing radial-gradient discs). The fall texture's bottom is white-teal water, not orange. Fissure glow discs and lights recoloured teal.
- Canyon steps: `cIsStep` now includes row 49, so the top step meets the bridge deck (it stopped one canyon tile short and you hit a wall). The deck's south rail stops 2.9 m short of its west end, so its posts no longer stand across the top step. Walk-tested both ways.
- Canyon Garden (DC3, `DXPARK`): four patches of tall grass ("oasis" table: wild Alienmon) on the canyon floor along the water, six stone-and-wood benches facing the fissure stream, ferns and tufts, four blue lamps and a CANYON GARDEN sign. Floor clutter skips the grass. Walk-tested on the floor and over the carved bridge.
- Rook's house (Your House) moved from the plaza (DB2) to DB1 (it swapped places with the Scholar's Home and Cottage), so the sneak to the canyon bridge crosses the whole town (about 48 tiles, was 27). OUTPORTALS, map/dustara/info.json, game.js objectives, markers, Mom's outdoor spot, the door manifest, the new-game spawn and "west of the plaza" wording all point at DB1 (door at 22.68, 54.62). Door portal tested.
- game.js: Vashti's telescope scene (watching Rook) now plays once, right after Rook leaves the lab (`r.flags.scopeDue`), not when he first steps on the bridge.
- world.js DA5 switchbacks: trail half-width 1.25 -> 1.55 with a softer edge blend, and the crystals on the trail scenes (DA5/DA6 top row) are 0.42x size so the path stays in view.
- index.html: world.js?v=wd35c, game.js?v=bt18bv.

## 82. Seedpod Fountain rebuilt (Nov 26)
- world.js (DB2 plaza): the egg-shaped seedpod statue is replaced by a landmark fountain on the same 3.1 m footprint: an eight-sided carved sandstone basin with a brass lip and glowing turquoise swirl panels, a fluted column, a brass upper bowl spilling eight thin falls, and on top a golden Starfall seedpod opening in six petals round a glowing violet crystal heart, circled by a tilted brass ring.

## 83. Bigger Dustara houses, crystals kept out of walls (Nov 26)
- world.js `dHouse` (Dustara only): walk-in houses with a fixed front now build at 1.45x (about 2.1x the floor area). The front door stays where it was; the house grows back and to the sides (`fungal` option `grow`, applied after the walk-in scale, cz moved back by the extra depth), so doors, door portals, OUTPORTALS, paths and NPC spots are unchanged. The rooms inside are furnished from the shell size, so they grow with the house; keepers stay at their spots inside.
- Not grown: the observatory, the tower, the Courier Relay Hut and other `walkin: false` stalls, houses placed with `dirFixed: false`, and twelve houses packed against a neighbour where there is no room (Dustmere Shop, Reyes House, Scholar's Home, Scholar's Cottage, Farm Store, Farm Kid's Family Home, the Port Ember row of four, Palm Isle Recovery Hut, Islander's Stilt Hut): these pass `grow: 1`.
- Overlap check (`GAME.WK()` walk-in shells over every loaded chunk): no new overlaps; the two touching pairs that remain (Dustmere Shop / Reyes House, Farm Store / Farm Kid's Family Home) already touched before.
- `?dgrow=N` overrides the scale for testing (`?dgrow=1` = old sizes).
- world.js dxPass crystals: every building group registers in `D.BLD`; a crystal cluster whose footprint (size x 1.1 + 0.2 m) reaches a building's box is skipped, so no crystal pokes through a wall. The random stream is unchanged, so the other crystals stay where they were.
- game.js: `GAME.WK()` returns the loaded walk-in shells (debug).
- index.html: world.js?v=wd36d, game.js?v=bt19bv (also covers 81 and 82).

## 84. DX-4 follows Rook's house; bonfire spot moved out of the cottage
- game.js `P("dx4")`: was scene DB2 at `ae(41,56.5)` (the old house spot). Now scene DB1 at `ae(20.6,56.6)`, beside Your House (door 22.68,54.62; Mom 24.4,56.2).
- game.js `P("dxFire")`: was `ae(38.8,50.8)`, which sat inside the Scholar's Cottage shell after the README 81 swap. Now `ae(44.4,51.6)`, beside Old Dusty.
- Both spots checked: standable, open on all 4 sides, not inside a shell.
- index.html: game.js?v=bt20bv.

## 85. Auto-unstick, Farm Kid off the Arena path (play bot follow-ups)
- game.js `sp()` (movement step): if the player holds a direction, isn't jumping, doesn't move, and a 4 cm step fails in all four directions for 1.2 s, the game looks for the nearest open spot (strict pass: 1 m clear each way within 14 m; loose pass: 0.3 m clear within 30 m). If none, it puts the player back where they were walking a moment ago (`window.__lgB`, positions every 0.5 s, kept 1.5 to 40 m away). Pressing into a wall never triggers it, since the other directions are free.
- Covers the 8 dead-end pockets the play bot found (Dustara DF6/DB7, Sporeholm C2/B4/B7 x2, Ferrox FD7/FA8). Tested each: freed by search or by stepping back.
- game.js Farm Kid (DC2): `x:44,z:85` -> `x:41,z:82`. The old spot sat in a house's door zone, so the spawn push put him on the Arena barn path (50.2,88.1). He now stands on open ground at about 38.8,76.5.
- Sola (DB4, `ae(105.2,44.5)`): checked, she stands on open walkable ground; the play bot's flag came from `canStand`, not from walking. No change.
- game.js: `GAME.IP(x,z,y,dx,dz)` exposes the move check (debug). `window.__unstuck` counts rescues.
- index.html: game.js?v=bt21bv.

## 86. Dustara play-test fixes: doors, walls, bridge, Stargazers' Hill, Sola, EXP Link (Nov 26)
- House exit: the door and its surround are solid, so the exit trigger sits on the doorstep and Rook comes out in front of his own door (it used to drop him at the Alienmon center).
- Seedpod Fountain paving: each corner of the overlay goes to the bent ground at its own spot (no more floating rim).
- Doors game-wide (world.js portals): every door that leads inside gets a blacked-out doorway in its wall with a solid surround, plus a glowing ring on the ground in front. Step on the ring to go in. The observatory door now meets its curved wall (surround runs 4.4 m back).
- Walls game-wide (game.js `cu` walls): building shells and surrounds count as walls for movement, so you can't walk through the observatory or other shells.
- Bridges and paths: long thin pieces (rails, ropes, cables, fences, kerbs) follow the terrain bend vertex by vertex so they stay on their posts; moved pieces also turn with the bend so steps and fence runs stay square (no saw-tooth). Canyon stairs to the bridge use the same helper.
- Dustmere Bridge (DB3): the book's night picture: carved spirals glow at night; by day they are plain carvings in the stone.
- Stargazers' Hill (DB1 terrace, about 8.2, 39.1): a big brass refractor in the middle aimed at the observatory mesa, 4 smaller telescopes round the rim, 4 benches set inward between them.
- Sola (both battles): `mustLose`, `plazmo` flags. Plazmo always leads, no Team button, no "choose who goes next", the foe can't be knocked out (damage, recoil and burn stop at 1 HP), and the loss goes straight to the lose lines and cutscene. Both battles had win branches before. Play bot: lost=1 after 4 turns, no menus after the faint.
- Dr. Vashti (game.js `J`): a story character that spawned before its room loaded took the wrong floor height. It now settles on the real floor once the room is there (skips sitting actors and anyone with `noSnap`; Tamsin has `noSnap`).
- Tamsin (tamsin-seat.js): both hands rest in her lap, apple in the right hand. Lifting the hand to her chin pulled her face and chest out of shape. Two UniRig rebuilds of her model failed ("no skeleton"), so she keeps her current rig.
- EXP Link (game.js `An`), as in the original game: the Alienmon in battle gets the full XP, every other partner that hasn't fainted gets half. "The rest of your team gained XP through EXP Link." shows once per battle, then each partner's own level-ups and new moves. Play bot: passed.
- Wall check (play bot, 7 Dustara areas, 3,408 test walks toward nearby objects): no walk-through on any solid wall or building shell. The only flags were ground overlays that are meant to be walked over, and points inside the observatory dome's own floor, which you can't reach from outside.
- Cactling scene: the graphic novel has no Chapter 4 pages (art/gn has E01-E14 except E04), so no comic panels were added.
- index.html: world.js?v=wd37, game.js?v=bt22bv, tamsin-seat.js?v=2.

## 87. Lantern light for Dustara (Nov 27, from Kristofer's lantern and glow inspiration pictures)
- world.js (`dmap`, the `LANTERNS` block just before the builder returns): warm lantern light in Dustara's own colours (amber lanterns against the turquoise runes and the blue night).
  - Path lanterns: an iron crook post on the sand beside each trail and town lane, about every 7.5 m, the lantern hanging out over the path. Skips doorsteps, buildings, water, the canyon, tall grass and the old rune lamps. Each has a soft glow and a pool of light on the ground at night.
  - Dustmere Bridge: a brass-spiked lantern on every other rail post, both sides (the west end of the south rail stays open for the canyon steps).
  - Sky lanterns: 150 paper lanterns rise from the canyon floor past the bridge at night only, drifting and fading out high above the rim.
  - Canyon mist: two slow haze layers under the bridge, pale by day and blue at night.
  - Everything is instanced (a handful of draw calls), named `nocol` (no collision), `noSeat` and `noLift`. The glows are camera-facing sprites, so lanterns still glow on phones where bloom is off. By day the lantern glass shows a faint amber; the halos, light pools and sky lanterns switch on with the game's night.
- `H.lanterns === false` turns the block off for tests.
- Bridge carvings (DB3): the night glow from 86 never showed in game, because the merge pass joined those meshes and dropped their day/night switch. The carving material now has an `onBeforeCompile` so it stays out of the merge; at night it glows a soft turquoise (#8fe6dc, 1.15) instead of white.
- game.js `U()`: Dustara's night is a little darker (hemisphere .6, sun .72, other worlds unchanged) so the lantern light reads.
- index.html: world.js?v=wd38, game.js?v=bt22bw.

## 88. Chapter 4 comic panels: the Cactus Garden catch (Nov 27, from Kristofer's own Chapter 4 renders)
- art/gn/E04_P01 … E04_P52 (31 used, WebP at 768 px high, same as the other chapters). The full 52-panel set and his PDF are kept at /mnt/project-files/alienmon-reference/graphic-novel/chapter-04/.
- comic-data.js: 31 lines mapped, inserted in story order in place of the old Vashti null line:
  - Vashti fits the Linker (P01, P02, P10 "LINKER SYNCED", P03 the road east).
  - Tamsin on her rock (S28): apple P07, upside-down Linker P09/P08, patch P12, rules one to three P13/P14/P16, drift grass P17.
  - After the first wild catch (S29): P23, P27.
  - The Cactling scene (S30): barrel cactus P28, hello P29, darts P31, Rook holds back P33/P34, Pip P35, rockfall P37/P38, the shield P40, scuffed P42, the ask P45/P46, PARTNER CONFIRMED P49, Tamsin P51/P52.
  - Too early at the barrel cactus (S44): glare P48, Tamsin's "not that one" P11.
- index.html: comic-data.js?v=gn4c1.

## 89. Sporeholm and Ferrox night lanterns (Nov 27)
- world.js: one LANTERNS block in each builder (`map` before its SEATED, `fmap` before its SEATED), same build as Dustara's (README 87): instanced, nocol/noSeat/noLift, camera-facing glows, night only.
  - Sporeholm: cream stalk posts with a violet mushroom cap and a teal-green glow (#3fffb4), drifting yellow-green fireflies. Gap 6 tiles.
  - Ferrox: steel posts with caged orange furnace lamps (#ff7a1e), rising embers, brighter halo (1.7) and light pool (0.75) because Ferrox nights are very dark. Gap 6.5 tiles.
- Placement: soft ground next to a path, plaza or stair tile; no building, canyon or edge tile within 1 tile; kept 3.2 away from doors.
- index.html: world.js?v=wd39.

## 90. Sky lighting: each world's own sky lights the scene (Nov 28, graphics plan step 1)
- game.js, right after the sun's shadow settings (`le.shadow.normalBias=.04;`): a new `__ENV` block. At start it photographs the world's own sky group (`se`, plus the night sky `re` on Dustara, Ferrox, Thalassa and Neonis) into a small cube and turns it into a blurred reflection map (PMREM), one for day, one for night, and one warm room light for indoors. 64 px on Low, 128 px on Medium and High, all three the same size so switching never recompiles shaders. Stars, sprites and lines are left out of the photo.
- Each map's brightness is measured once from a 16 px copy. The hemisphere light is turned down and `scene.environmentIntensity` set so the sky map gives about half of the old fill light and the total stays the same, so no world gets brighter or darker. Painted and PBR (MeshStandard) surfaces now pick up the sky's colour from the right direction and show soft sky reflections; the sun light and shadows are unchanged.
- game.js `U()` end: `le.intensity=v?.25:1.6;__ENV&&__ENV.use(v?2:ts&&he?1:0)` picks indoor, night or day each time the lighting changes.
- Tests: `?noenv` turns it off; `ENV.set(false)` / `ENV.set(true)` in the console switches it live for a side-by-side.
- PC source: copy the `__ENV` block and the one-line `U()` change into the same two places (the minified names are the bundled three.js classes: Wc PMREMGenerator, _u WebGLCubeRenderTarget, yu CubeCamera, wl Scene, Jt Group).
- index.html: game.js?v=bt23mw (shipped together with items 91-94).

## 91. Neonis: no grey squares behind tree leaves; battle buttons stay bright in the dark lantern tunnel (Nov 28, from neonis-leaf-fix)
- world.js (`nmap`): the tree-leaf material gets `side: THREE.DoubleSide`, so the back of each leaf card no longer shows as a grey square.
- game.js, the battle flash vignette function `bi=X=>{...radial-gradient...}`: while a dark vignette shows it sets `_.style.zIndex="14"` (under the battle UI `#btUI`, z-index 15), and the reset timeout clears it with `_.style.zIndex=""`. Battle buttons in the Neonis lantern tunnel were being covered by the vignette.

## 92. Thalassa: restyle on the live map, nine interiors, Thalassa natives in the grass (Nov 28, branch md-thalassa)
- world.js (`tmap`): the Thalassa restyle (e27e7ca4 + 9a88c374) is ported onto the live closure and merged with the ad179366 jungle: warm whitewash, terracotta roofs, blue-tile trim, the lost-boys jungle, and alien flora left as the jungle had it. The ground textures (sporeholm3d/ground/T_*.webp, 216 files) are rebaked for it.
- world.js (`tmap`, the THALASSA INTERIORS block just before `// ================= assemble =================`): nine places made with `defPlace`/`buildPlace`. Each opens from its building, ship or cave and leads back out the same way.
  - Harbor Tower (TD door): the book's round white room. It has blue wave tiles, round windows, a spiral stair with a brass rail, the crystal core held by big brass bolts, a glowing ceiling ring, a chart table and lanterns.
  - Keeper's quarters (the tower stair): the kitchen with a stove and kettle, a table, stools and mugs. It also has two palm-frond hammocks, a writing desk with the log, a sea chest, a coat on its hook and the round balcony door.
  - Ghost ship deck (TH rope ladder): a hull-shaped grey deck, rail and bulwark, fog. The wheelhouse has the wheel turning by itself, a coat on the hook by the door, a chart table and a console. On deck are rust-red cranes, containers, rope and the hatch.
  - Ghost ship below decks (the hatch): the metal stair down to a low corridor with dripping pipes, closed doors and caged bulbs. Hazard-striped stairs lead to the hold, with cages (big ones at the bottom, small ones on top). The desk sits under one bare bulb with the black logbook (orange ring-and-slash), and the folded yellow wool blanket is there too.
  - Sea Cave 1-3 (D6 cave mouth): rock walls, a ceiling, tide pools with sand lips and pebbles, kelp, anemones, barnacles, crystals, starfish and shells. Cave 3 holds the clam with the pearl and a chest.
  - Harbormaster's Office (TB, new building): a fine room with a desk, ledgers, a chart, an inkwell, a lamp and a bell. It also has a bookcase, a cabinet with a ship model, a cork board, a globe, a chart barrel, a clock, a ship's wheel, portholes and a compass runner.
  - Captain's Cabin (S5 gangplank): "maps, compasses, and lots of seashells", with a striped hammock, a sea chest, a map table with compasses, framed charts, a bottle-and-shell shelf, a barrel and rope.
- Outdoor pieces for those doors (no `R()`, so every scene keeps its random sequence):
  - TB gets the harbourmaster's office from build pack 04: two storeys, a hip roof, a belfry with a bell and a flagpole with a blank flag. It also has an anchor sign, shutters, a balcony and a lantern. It stands on open sand east of the street.
  - S5 gets a gangplank with rope rails, TH a rope ladder over the side, and D6 five stepping stones to the cave.
- Fixes:
  - The Harbor Tower door arch was turned edge-on. It now stands upright over the door.
  - Below decks, `buildPlace` skips walls next to `o` tiles. A hand-placed hull wall closes the gap behind the side cages.
- newmons.js, `NM_AREA`: `if(w==="thalassa"&&/^T/.test(s))` became `if(w==="thalassa")`.
  - Before, all 23 Thalassa tall-grass patches sit in N/R/M/S/D/F scenes, so none reached the `t_wild` pool. They fell back to Sporeholm habitat monsters.
  - Now they spawn the 35 Thalassa natives (Bubbub, Crabot, Zapfin, Inklet, Fogwisp, Gullwhistle, Brineback, Fiddlesnap, …) at levels 13-31.
  - Thalassa D1 and D2 still match Sporeholm's Amberwood area ids first in game.js `q0`. Fixing them needs `q0` to check the world.
- game.js: Thalassa's day hemisphere light is warm (`rr?"#ece2d0"`).
- assets.js: `groundV` "thsty3" (new ground textures).
- game.js `q0`: on Thalassa the area lookup asks `NM_AREA` first (`if(window.WORLD==="thalassa"&&window.NM_AREA)return window.NM_AREA(s);`), so the D1/D2 grass no longer falls back to Sporeholm's Amberwood list. newmons.js is generated by wire/build_newmons.py (not in this repo): make the same NM_AREA change there.
- index.html: world.js?v=wd39, assets.js?v=wd5t, newmons.js?v=nm3, game.js?v=bt23mw.

## 93. The Dustmere Schoolhouse, and Ferrox City's name (Nov 28, from Book 1)
- Book 1 on the school: "Helix had paid for the new roof on the schoolhouse, and there was a shiny brass plaque by the door that said so, with the orange ring and the slash." (ch. 5) and Rook's "We learned it at school. Dustara's the red one. Third ring." (ch. 4, at Vashti's map). The book never says where the schoolhouse stands and has no scene inside it.
- world.js (`dmap`, one self-contained block between `DX PASS END` and `assemble`, marked `SCHOOL BEGIN` / `SCHOOL END`):
  - Where: the open north side of the Quiet Court (DA1), between the Rune Workshop and the Old Resident's Home, the door facing the Old Well (door at about 16.1, 7.2). The plaza (DB2), the house row (DC3) and the farm lots had no free lot.
  - Outside: FSPEC `d_school`, a two-storey walk-in dome (`dHouse`, `grow: 1`, no room to grow) with a fresh terracotta tile roof (the book's new roof), a book sign, a double door. East of the door, the Helix brass plaque (ring-and-slash, "THE NEW ROOF WAS GIVEN BY HELIX"), set on the real wall with a ray. A bell post with a little tiled gable to the west, a Dustmere flag (purple, gold ringed planet) to the east, chalk hopscotch on the court.
  - The `dHouse` call runs on its own seed (`seed` is saved and restored), so no existing R() sequence changes. New fittings use their own hash.
  - Inside: a new place `schoolIn` (16x13, plank floor, roomkit, the same pattern as `bakeryIn`) and an OUTPORTAL on DA1 (`at` 15.14, 6.18, `arrive` 15.19, 7.98, "Enter the Schoolhouse", replaces the walk-in). A one-room classroom: the chalkboard ("Dustara - the third ring", a chalk sketch of the rings, sums), the teacher's desk (hand bell, red globe with a ring, slates, lamp), 12 pupils' desks with chairs either side of a middle aisle, the Kessler system chart (14 rings, Dustara red on the third), a Dustara map, two bookcases, a cork board, a nature table, coat pegs with satchels and caps, the pupils' drawings, paper bunting, ceiling beams, a reading corner by the purple-curtained west windows. 4 pendant lamps (unlit), 2 lights. No NPC. The old classroom furniture (`FURN.school`) is the fallback.
  - The walk-in's own clearing took one saguaro, a few wild bushes and rocks and one cliff-foot boulder off the lot. The sundial, the well, the rune lamp and the paths stay. The path lantern that stood 1.2 m in front of the new door is skipped by the lantern block's own doorstep rule.
  - Vertices: DA1 1,716,939 -> 1,710,908 (the school is 80.6k, the cleared lot gave back more); schoolIn 90.4k (bakeryIn is 130.7k).
- Ferrox: the book only says "Ferrox City" ("It rose up out of the middle of Ferrox City like a giant iron spear", "Hank Briggs's hangar was at the far end of Ferrox City"). "Rustvale" was never in the book. It is one place, and the game's labels now use the book's name:
  - world.js (`fmap`): "Ferrox City Square", "Ferrox City Recovery Bay", "Ferrox City Shop", "Ferrox City Works Office", "Ferrox City Lane Homes", "Ferrox City Quiet Court", "Ferrox City Farmstead", "Ferrox City Back Lot".
  - game.js: the f_town region name, the "Ferrox — Ferrox City" title, the loading line "Welding Ferrox City together…", and the two Scrap Route directions.
  - linker-data.js: `f_town` -> "Ferrox City". Internal ids are unchanged.
  - Still "Rustvale": 8 voiced Ferrox NPC lines (v3d_fer_*.mp3). They need new voice files before their text changes.

## 94. Glyphos goes live, with a detail pass from Book 1 Ch23-25 (Nov 28, from the book, build pack 06 and the Nov 20 audit)
- Glyphos is the sixth world. It is reached like Thalassa and Neonis: `?world=glyphos` (remembered in localStorage am_world) or the F9 tester-travel list ("Glyphos (preview)"). Spawn is YL Sunken Landing at 55.5, 166.
- Source lives in tools/glyphos3d/ (gy_ground, gy_thmat, gy_mats, gy_kit, gy_jungle, gy_scenes, gy_places and the new gy_detail.js). `python3 tools/glyphos3d/build.py` builds them into sporeholm3d/glyphos.js (`ASSETS.fn.gmap`) from the Neonis nmap closure in world.js. world.js and detailkit.js are not changed.
- index.html: one small inline script after detailkit.js loads `glyphos.js?v=gy1` only when the game is going to Glyphos (1.5 MB, so the other worlds don't pay for it).
- game.js: the GY1 flag (set only when glyphos.js loaded) also sets Ne0X, so Glyphos runs on the Neonis scene-streaming pipeline with its own map function, spawn, sky, fog and light. tools/glyphos3d/patch_game.py makes every change with a count-checked exact replacement; re-run it on a newer game.js and it fails loudly if a pattern moved.
- Golden dusk (map guide: "an ancient ruins world at golden dusk"), GY1 branches only:
  - sky gradient #3a5a8a → #7a9ac0 → #e8c890 → #ffd890 at the horizon → #e0b070 → #a89060 → #4a5a38;
  - warm fog #d8c49a, exposure 1.12, sun #ffd9a0 at 2.3, hemisphere ground #6a6040;
  - the sun disc instead of Neonis's two moons, and no daytime stars.
  - build.py also turns the shallow water from teal to green ("a calm green glassy sea").
- New place gyFerry, the Deep Sea Ferry (Ch23). Board it at the end of the YL jetty ("Board the Deep Sea Ferry"); leave by the hatch at the back. Inside:
  - The glass bubble with gleaming brass ribs, brass benches with red velvet cushions, and the brass wheelhouse with the big wheel, bell and lever. The wheelhouse is left empty: the Squid Sailor actor stays where story3 puts it.
  - A see-through glass window in the floor.
  - Outside the glass, the dive: sunbeams, plankton glittering like a night sky, schools of silver fish, and jellyfish domes in pink, violet and pale gold (two bigger than the ferry).
  - Below, the Old One's long gray back with a sail-sized fin and rows of pale blue glowing spots.
  - On the sandy seabed, the Sunken Gate: a ring of pale stone standing on its edge, crusted with barnacles, coral and sea-grass, every carving glowing.
  - 62k verts, 119 draw calls, two lights.
- YL Sunken Landing:
  - the half-sunk GLYPHOS stone tablet in the water off the jetty, with the letters in gold and a swirl of glyphs under them;
  - the moored ferry with its sign "DEEP SEA FERRY. DIVES DAILY.";
  - two lantern poles;
  - the old boat moved off the jetty end into open water.
- Sea-temple lagoon (YN, Y7, YI): temples with wave-carved roofs, standing, half-sunk and leaning, and tops of pillars poking out of the water "like the fingers of giants". Pillars lean against each other in pairs. Gold lines run on the stone. Archaeologist work spots have brushes, string lines, notebooks and magnifying glasses. Coral grows in the shallows.
- YD Dig Camp: lanterns hanging from poles, map tables with notebooks and tools, two more flags, and a work spot.
- Y9 Temple of Voices front:
  - a gold-covered facade (painted gold swirl panels), with two tall columns carved like tree trunks whose stone branches spread across the top;
  - Liss's small clear crystal by the door at the top;
  - side flights of steps up the wall row;
  - two unnamed stone guardian figures at the foot.
- YM Mural Overlook:
  - the Ancient Obelisk, a black monolith with glowing glyphs (map guide landmark);
  - two painted wall murals, the Seedmother and the shadow eating the sky like ink (Ch25);
  - the arch curtain of vines replaced by two pier vines, so the north path to YA is open again.
- YY Glyph Hollow: two small humming obelisks (world.json: "obelisks in Glyph Hollow hum").
- YO is renamed "Coral Ruins" (world page and 2D maps). The quest id coral-grove is kept.
- Every Glyphos scene gets a density pass: pale drift grass with glyph-shaped seed heads (glow) on grass tiles, broken paving at path edges, fallen carved blocks only on rubble tiles, pebbles in clearings, and shore stones. All of it uses its own hash (gh), never R().
- Version notes:
  - glyphos.js?v=gy1 is new;
  - game.js and index.html need the main session's usual ?v= bump at push time;
  - world.js and detailkit.js are untouched.

## 95. Picture finish: glow bloom, colour grade, smoothing, cutscene focus (Nov 28, graphics plan step 2)
- game.js, a new `__PP` block just before the window `resize` listener, plus a `uLift`/`uGain` pair added to the existing grade-and-vignette pass (`__GRP`).
- Glow bloom: the bloom only catches what is truly bright now (threshold .95, was .82; strength .62, radius .5, softer knee .35), so the self-lit sand, walls and sky no longer haze over. Every 1.5 s the block tags glowing materials: coloured emissive ones without a texture (lantern glass, runes, neon, crystals) get a x2.2 boost and additive glows (halos, sprites, sky lanterns) a x1.6 boost, only while bloom is on, so they bloom and the rest stays crisp. Shader materials are left alone. Low (no bloom) keeps them at x1.
- Colour grade per world, day and night, applied after tone mapping: a small lift (shadows) and gain (highlights) per channel. Dustara warm sand by day and blue night, Ferrox copper and smoke, Thalassa sea-green shade and teal night, Neonis magenta-violet, Glyphos warm parchment gold, Sporeholm a soft green, rooms warm. `U()` picks the preset each time the lighting changes (`__PP.grade(st)`).
- Smoothing: an FXAA pass at the very end, on whenever the picture has no MSAA (Medium, Low and phones); High keeps its 4x MSAA and skips it.
- Cutscene focus: Medium and High fade in a light depth-of-field blur (edges and corners, the centre stays sharp) over about half a second while a dialog or cutscene box is up, and fade it out after; the pass is switched off completely between scenes.
- `U()` end now also calls `__PP&&__PP.grade(...)`.
- Tests: `?noglow`, `?nograde`, `?nodof`, `?nofxaa`, `?oldbloom` turn each part off; `PP` in the console holds the live settings.
- PC source: copy the `__PP` block, the grade pass change and the `U()` line into the same places.
- index.html: game.js?v=bt24pp1.

## 96. Caves run at outdoor speed (Nov 28, from Kristofer: "why do I run slower in the cave")
- Why: every place marked `indoor: true` used the slow room walk in the walk step: 1.35 m/s with the stick part way (3.6 outdoors) and 2.52 m/s running (5.2 outdoors). The caves are indoor places, so they got the room walk too, and after the Sunset Tunnel grew to 156 × 112 m (item 70) it took minutes to cross.
- game.js walk step (`sp`): the speed line is now `Ke=Ue?lc&&!window.__CAVE?H?en*.7:xi:H?un:en:0`, so the room walk applies only when indoors and not in a cave.
- game.js `Y()` (travel): before `U(!!Ce[D].indoor)` it sets `window.__CAVE` when the place is indoor and its style is one of cave, crystal-cave, deep, mine, basalt, redcave, crimson, geode, xmine, xhot, xdepths, seacave (Maze Cave, Sunset Tunnel, Red Rock Caves, Deepcut Mine, Sea Cave). Going back outside sets it to false.
- Houses, shops, labs, towers, arenas, temples and halls keep the room walk.
- Checked from the built code: caves now 3.6 m/s jog and 5.2 m/s run, the same as outdoors (6.9 m and 9.7 m in the first 2 seconds from standing, was 2.7 m and 4.9 m).
- index.html: game.js?v=bt25cv1.
- PC source: make the same two changes in the walk step and in travel.

## 97. God mode button for phones (Nov 28, live on maps-v2)
- New file `sporeholm3d/godbtn.js`, loaded in index.html right after sidequests.js (`godbtn.js?v=1`). It does nothing unless the address has `?god`.
- With `?god`, a small gold "God" button opens a God mode menu with what the tester keys do on a computer: Battle any Alienmon (the F10 list from newmons.js), Travel (the F9 tester panel, `window.TESTER`) and Day / night (F7, `window.SETNIGHT`). The F keys still work as before.
- Phones: the button sits in the right-hand column of touch buttons, above full screen (portrait, 328px up), or above B on short landscape screens (150px up). Like Bag and Map it shows only while walking around (`html.tc-free`), not in battles, menus or talk boxes. Computer: bottom-right corner, hidden while loading, in battles and in menus.
- On phones the two lists (`#nmPanel`, `#testerPanel`) get bigger rows, finger scrolling inside the list, and the "F10 closes" / "(F9 to close)" notes are hidden. Both lists (phone and computer) get a round ✕ close button.
- newmons.js, touch.js and game.js are untouched.
- PC source: add godbtn.js and its script tag. It only shows with `?god`, so a PC build without that never sees it.

## 98. Forge Gate ridge, mining camp and Dax's Rumbler (Nov 28, from Kristofer: "I didn't get to fight the forge gate guards actual alienmon ig was a pebblet and there was no forge gate to match the book and I didn't climb anything to get there")
- Why: Ridge Path Lower, Ridge Path Upper and the Forge Gate shelf (DFB6, DFB5, DFB4) were flat at height 0 with a straight path, so there was nothing to climb. The ring stood in a pen of basalt columns with no cliff or sky behind it, and the console box and Dax's overturned cart were missing. Dax's team was `[["Pebblet",10],["Dunetrot",12]]`, so he sent out a Pebblet first, and his cutscene line called Rumbler "my Dunetrot". The 3D game had no Rumbler species.
- Book 1 ch. 7 (lines 2672-3200) drove every choice: "The path up the ridge was steep and black and hot, with little rivers of lava trickling down on either side" (the climb), the three signs at 2711-2716, the shelf and camp at 2718-2732, the ring "on the edge of the cliff" at 2734-2747, Dax, the overturned cart and Rumbler at 2751-2761, and the console at 2799.
- world.js, dmap closure only. A new `FG` module, placed before "FB2 LAVA BRIDGES WEST", adds heights through the `D.elev` chain in tile coordinates. Nothing in `ground()` changed and no `R()` call was added, removed or reordered.
  - DFB6 is a three-lane switchback that climbs 5.4 m from the DFC6 crossing, 1.8 m per lane. Lane 1 is cols 168-174 going north, lane 2 is cols 164-166 going south, and lane 3 is cols 160-162 going north onto the top.
  - DFB5 runs up the black spine to 7 m, and its sides fall away 1.3 m.
  - DFB4 is a flat shelf at 7 m. Behind the ring (b < 294.6) there is a sheer drop to a gorge floor at -9 m (`D.lowWalk` is chained so the gorge cells count as low).
  - A steep miners' road drops 7 m from the west end of the shelf to the Fortress road in DFB3.
  - `FX.outer` now calls `FG.outer`, so the hills just outside the rooms follow the ridge up and fall into the gorge behind the ring.
  - `FG.tiles()` runs after `dxTiles`. It turns the lane walls solid ('x'), opens the landing at lane 1's foot ('p'), and closes the plaza's back row at the drop.
  - `D.xClear` is wrapped so the frontier detail pass puts no scree on the lane walls, and `D.XLITE` covers DFB4 and DFB6.
- world.js dxPass block for DFB3-DFB6. This replaces the old Forge Gate block.
  - Ridge (DFB6/DFB5):
    - basalt retaining walls in coursed masonry along every lane
    - gravel treads on the lanes and the top path
    - lava rivulets down both sides, and lava falls on the wall faces
    - hook lamps
  - The three book signs:
    - "FORGE MINING CAMP. / AUTHORIZED MINERS ONLY." at the top
    - "NO BATTLING NEAR THE LAVA. / YES, THIS MEANS YOU." on the lane 2/3 hairpin
    - "IF YOU CAN READ THIS SIGN, / YOU ARE TOO CLOSE TO / THE EDGE." on lane 3 above the drop
  - Forge Gate (DFB4):
    - The old ring is rebuilt in place at tile (104.5, 296.2) as pale carved stone: 48 voussoirs, a keystone, plinths and swirl runes. It stands on the cliff edge with sky and the volcano through it.
    - The runes light up (cyan, emissive 0 to about 2) while the game's "portal" object within 25 m is visible, so the gate-wake moment in game.js now lights the carvings too.
    - Scaffolding with ladders, planks, ropes, lanterns, tools and a hanging iron beam.
    - The stone console box with a lit doorway and a control slab.
    - Dax's overturned ore cart with spilled ore.
    - A lava river and two falls in the gorge, and basalt cliff columns along the drop.
  - Forge Mining Camp (DFB4):
    - three black-stone huts with tin roofs and lanterns
    - rails and ore carts, a mine mouth, ore heaps, crates and lantern posts
    - no new named characters
  - DFB3 miners' road: timber step edges, rope rails and edge stones. The fortress wall panels are stretched so they still stand 7.5 m over the road.
  - Backdrop (stand block): three lava falls on the volcano's SW face, plus two dark peaks, the larger with two falls.
  - Real-time lights in DFB4: 3 (two on the scaffold, one in the console), down from 4.
- Vertex counts (probe, without grass or flora), before → after:
  - DFB3: 113,827 → 119,175
  - DFB4: 212,072 → 231,929
  - DFB5: 274,545 → 279,267
  - DFB6: 283,074 → 316,315
- Reachability (grid BFS): every NPC, trainer, stash, grass patch, the west exit and the fortress gate can still be reached. The only way up from the south is the switchback, so the ridge is the story route.
- game.js (exact string replacements):
  - Species table, after Pebblet: `,Rumbler:{t:["Magma","Gravity"],s:[85,115,110,40,60,70],m:"lo_rumbler",h:1.6,r:"normal",st:1}`
  - Dax: `team:[["Pebblet",10],["Dunetrot",12]]` → `team:[["Rumbler",15]]`
  - Dax's line: `This is Rumbler, my Dunetrot. And` → `This is Rumbler. And`
  - New props after Kit's DFB4 prop:
    - `rumbler` (Rumbler beside Dax, tile 102.7, 300.7)
    - `pebA` and `pebB` (two Pebblets in the camp, tiles 113, 300.4 and 110.6, 309.2; the book says "Most of them looked like rocks")
- Rumbler is level 15 because Dustara's toughest trainers top out at Girderon 13 and Anvilox 14, and the next area opens at Oozel 16 and Gloomtoad 18. He uses Rumbler alone because the book has only "This is Rumbler". Stats, types, `st` and lore come from data/batches/batch01_kessler/alienmon.json.
- The Dax battle cannot be skipped. The gate wakes from Dax's or Kit's story trigger, and the end card appears only after a win.
- Other files:
  - comic-data.js: panel E07_P08 now reads "This is Rumbler. And nobody gets near the Forge Gate without beating me first."
  - assets.js: added `lo_rumbler` → `m/lo_rumbler.704113db.glb`. This is a new procedural rock-golem model (8,628 vertices) with red eyes and lava cracks.
  - linker-data.js: added a Rumbler Xenodex entry (#322).
  - art/dex/Rumbler.png: new picture.
- index.html: untouched. No `?v=` bump; it is needed when this ships.
- Not fixed: the Cactling cutscene still has the line "When the dust cleared, Rumbler was sitting down hard on its bottom."
- PC source: copy the FG module and its two wrappers, the `FX.outer` hook, the `FG.tiles()` call, the xClear/XLITE wrapper, the dxPass DFB3-DFB6 block and the stand-block backdrop. Then apply the four game.js changes and add the Rumbler files.
- index.html: assets.js?v=wd6fg, world.js?v=wd40fg, comic-data.js?v=gn4c2, game.js?v=bt26fg, linker-data.js?v=cl2fg.

## 99. Xenodex filled for every Alienmon (Nov 28, from Kristofer: "No info?" on Rustadillo)
- Why: the Xenodex reads `window.LINKER_DATA.species` in linker-data.js, and the 124 new Alienmon (plus 11 older species) were never added to it, so their page showed "No. ???" with no picture or lore. 17 of the 25 Ferrox Alienmon were missing.
- New tool `rigtools/dex_fill.js` adds every missing species from the game's own data, never invented: number, types and lore from data/batches/batch01_kessler/alienmon.json (types from newmons.js where they differ), picture from art/sprites; the Holopup line from data/holopup_line.json with pictures from art/holo, numbered the way tools/build.js numbers it (Dunehound 337 to Worldwarden 364). Existing entries and their voice lines are untouched.
- Result: 135 added, 195 species in the Xenodex, no number used twice, none without a source. The new entries have no voice line yet.
- sporeholm3d/linker-data.js rewritten (sorted by name); 135 new pictures in sporeholm3d/art/dex/ (4.3 MB).
- index.html: linker-data.js?v=dex135.
- PC source: copy linker-data.js and the art/dex folder.

## 100. Ferrox no longer crashes phones: big new models kept light (Nov 28, from Kristofer: Chrome "Aw, Snap!" on Ferrox)
- Why: the new Tripo Alienmon (f4w_ models, about 45 MB each, 0.5 to 1.5 million triangles) were loaded once and kept for the whole session, each with three 2048 px pictures decoded although the game only keeps a 512 px copy of one. Ferrox has 17 of them among its wild Alienmon, so walking around loaded one after another until the phone tab ran out of memory.
- New file `sporeholm3d/lowpoly.js` (`window.LOWPOLY`), loaded in index.html just before game.js (`lowpoly.js?v=1`): makes a lighter copy of a model's shape by merging points that fall in the same small cube and share a spot on the picture. `?fullmodels` turns it off.
- game.js, applied with `rigtools/phone_mem_patch.py` (each hook must match once), f4w_ models only:
  1. `Qf` passes the file through `__glbLite`, which drops the normal, shine and shadow pictures from the file before it is read, so they are never decoded.
  2. `ki` frees each full-size decoded picture right after the 512 px copy is made.
  3. On Low (phones), `__hvLoad` loads one f4w_ model at a time and runs LOWPOLY on it (grid 90) before it is kept.
  4. `__hvEvict` lets go of f4w_ models nothing on screen uses once more are kept than the tier allows (Low 3, Medium 6, High 12). A model let go of is simply loaded again when needed.
  5. `GAME.hvStats()` shows how many are kept, let go of, and the triangle counts before and after.
- Measured in Chrome at phone size on Low, Ferrox, all 25 Ferrox Alienmon shown four at a time (GitHub Actions, software graphics): model memory grew by about 620 MB before (17 big models kept, 611 MB of shapes, JS heap 525 to 1,147 MB) and by about 130 MB after (5 kept, 51 MB of shapes, JS heap 542 to 664 MB, 12 let go of). Triangles per big model went from 0.5 to 1.5 million to 56k to 118k. No page errors.
- Medium and High keep the full shapes; only the picture savings and the keep limit apply there.
- index.html: lowpoly.js?v=1 added before game.js, and game.js?v=bt27mem.
- PC source: copy lowpoly.js and its script tag, and run phone_mem_patch.py on the PC game.js (or make the same five changes by hand).

## 101. Battling Alienmon face each other (Nov 28, from Kristofer: "make sure people's alienmon in battle are facing each other alot are turned away from us")
- Why: many Alienmon models were built with their nose along +X or -X instead of +Z, the way the game turns every creature, so in battle they looked sideways, toward the camera or away from their opponent, and out in the world they walked sideways.
- New file `sporeholm3d/facing.js`, loaded in index.html right after rigged.js (`facing.js?v=f1`). It fills `window.YAWFIX`, which game.js already reads when a model loads (`Di=window.YAWFIX||{}`) and uses as that model's turn: 75 models get a quarter turn (-PI/2), 5 models that were already right get 0 so no other fix turns them. Every one was checked from four sides on a contact sheet and in battle.
- No game.js change.
- PC source: copy facing.js and add its script tag after rigged.js.

## 102. Every battle in an open view with a world backdrop (Nov 28, from Kristofer: "battles should only happen in a open view to see the battle with a generic world background applied so it doesnt feel obstructed")
- Why: battles played out wherever the fight started, so houses, walls, trees and townsfolk often stood between the camera and the two Alienmon.
- New file `sporeholm3d/battlestage.js` (`window.BSTAGE`), loaded just before game.js (`battlestage.js?v=bs1`). While a battle runs it hides the town around it and stands the two Alienmon, Rook and the trainer on a floor (radius 24 m, tilted to match the ground under them) inside a painted backdrop of that world (the original game's battle paintings, mirrored four times round). Everything comes back when the battle ends. Townsfolk that wander in during the battle are hidden too. It also makes battles lighter to draw on phones. `?stage=0` turns it off.
- New pictures `sporeholm3d/art/battle/<world>_sky.jpg` and `<world>_floor.jpg` for all six worlds (844 KB in all, served from Vercel, not R2). Each world's backdrop loads about six seconds after the game starts, so the first battle doesn't wait.
- game.js, applied with `rigtools/battle_stage_patch.py` (11 hooks, each must match once): BSTAGE.on/off/tick in the battle view, the battle camera's three ground checks use the stage floor, its "what is in the way" checks only look at things shown, and the ambient shadow pass leaves the hidden town hidden.
- Checked in battle on Ferrox (Kilnback), Sporeholm (Sporix) and Thalassa (Krillo), with before and after pictures in `/mnt/project-files/alienmon-reference/battle-view-2026-11-28/`.
- PC source: copy battlestage.js, art/battle/ and the script tag, and run battle_stage_patch.py on the PC game.js.

## 103. Characters moved out of walls on every world (Nov 28, from Kristofer: "Check all character positions in maps i had a few on coglett mission hidden in walls")
- Why: some story characters, trainers, townsfolk and mission targets stood inside walls, scrap piles, bushes or fountain rims, or in spots the player couldn't reach.
- How it was checked: every character's spot was tested in the game (can it be stood on, wall rays in 8 directions at two heights, what is overhead, and a walk test from the spot), then every flagged one was looked at in a picture, because far, half-loaded chunks give false wall hits.
- Moved (all with `rigtools/positions_patch.py`, which lists each change):
  - Ferrox: the two Cogglet kids and their two Cogglets at the schoolhouse (inside a scrap pile), three Cogglet hiding spots (on a pipe, in scrap heaps), trainers Rail Hand Brura, Scrapper Brais, Scrapper Chiol, Miner Cedo and Rail Hand Don, and the Pump Keeper (behind the pump).
  - Dustara: trainer Canyon Scout (inside a shrub patch). 207 characters checked.
  - Sporeholm: Fenna and the Botanist (in the fountain rim), the Traveler (in a house wall), Caproof Thatcher Wyn (behind the market stall fence). 129 checked.
  - Thalassa, Neonis and Glyphos have no townsfolk or story characters out in the world yet; their wild Alienmon (7, 48 and 64) were checked. Wild Alienmon wander inside their tall-grass patches, and a patch is only checked for standing room and decorations, not walls, so a few on Glyphos were caught brushing a wall at the moment of the check (not changed). The people listed for the Glyphos temple and tower rooms in glyphos.js (`npcs:`) are not placed by the game at the moment.
- New townsperson field `pin`: the game moves a townsperson whose spot touches a decoration to the nearest free spot within 7 m without checking walls (the fountain plaza is covered in decorations, so plaza townsfolk landed on the rim). `pin:1` keeps a hand-checked spot. Used for the Botanist, the Traveler and Wyn.
- index.html: assets.js?v=wd6fp, game.js?v=bt28st.
- PC source: run positions_patch.py on the folder with the PC game.js and assets.js (after battle_stage_patch.py; the order doesn't matter).

## 104. Night glow for Thalassa, Neonis and Glyphos (Nov 28, lantern pass from the visual inspiration pictures)
- A `LANTERNS` block runs once per world chunk just before `SEATED` (Thalassa in `tmap`, Neonis at the end of `nmap`; Glyphos gets it through `tools/glyphos3d/build.py`, rule (d2) swaps in its colours). All of it is instanced, `nocol`, `noSeat`, `noLift`, and shows only at night (`window.ISNIGHT`); `H.lanterns === false` turns it off.
- The lamps each world already has get a camera-facing halo and a soft pool of light on the ground. Thalassa finds them by the PointLight in `thLamp` (`userData.lamp = 1`); Neonis and Glyphos find them in the `NND.glow` batch (lamp-sized glass 1.2 to 5 m up, not signs or windows).
- Thalassa: bamboo poles with round paper lanterns on trails more than 7 m from any lamp, green fireflies, and paper sky lanterns rising off the shallows near shore.
- Neonis: warm halos on the street lamps, magenta and cyan sparks drifting up. Glyphos: gold halos on the stone lanterns and braziers, turquoise and gold glyph motes, sky lanterns over the lagoon.
- Rebuilding `glyphos.js` also carried over item 91's leaf fix from Neonis, so Glyphos trees lose the grey squares too.
- index.html: world.js?v=wd41, glyphos.js?v=gy2.
- In your PC source: copy `world.js`, `glyphos.js`, `index.html` and `tools/glyphos3d/build.py`.

## 105. Phone setting: lighter Medium on phones, soft blob shadows when sun shadows are off (Nov 28, graphics plan step 3)
- game.js, tier picker (`Sv`): `window.__PHONE` is true on touch devices (`window.__TOUCH` from touch.js). On a phone with no `?low`/`?med`/`?high` in the address, a recent GPU (Apple A14+/M-series, Adreno 640+/7xx/8xx, Mali-G77/78/G610-G920, Immortalis, Xclipse) with 4+ cores starts on Medium, everything else on Low. Desktops keep the old pick.
- Medium on a phone: pixel ratio 1 (was 1.25), and no sun shadow map (`s.shadowMap.enabled`, `le.castShadow` and the shadow updater `ue.on` are all off for Medium + phone). Glow bloom, colour grade, FXAA and the sky lighting stay on. Desktop Medium is unchanged.
- Blob shadows (`__BLOB`, a new block just before `__PP`): whenever the sun casts no shadow (Low anywhere, Medium on phones) every rigged character (the player, NPCs and any rigged Alienmon) gets a soft dark disc on the ground under it, from one instanced mesh (48 at most, within 40 m of the camera, rescanned every 2 s). The disc sits on `GAME.groundY` (or the lowest bone when the character is up on a step), shrinks a little when they jump, and is a bit lighter at night and indoors. It is hidden automatically when sun shadows are on (High, desktop Medium).
- The disc texture is a small generated alpha map (no canvas), drawn with depth test so feet and walls cover it, and is quite dark in the middle: with ACES tone mapping a 50% shadow on bright sand barely shows, so the centre is 95%.
- Tests: `?noblob` turns the discs off; `BLOB` in the console holds the mesh and the character list; `?touch=1&med` on a computer acts like a phone on Medium.
- Phones on Medium keep the Ferrox phone fix (100): `__hvLoad` makes the lighter LOWPOLY copies one at a time when `Ki||window.__PHONE` (was Low only), and `__hvEvict` keeps at most 3 big f4w_ models on phones (`cap=Ki||window.__PHONE?3:tp?6:12`). Applied with `rigtools/phonemem_tier.py` after `phone_mem_patch.py`.
- PC source: copy the `Sv` phone lines, the Medium preset `pr`/`sh` change, the three shadow lines and the `__BLOB` block (and `__BLOB=null` in the `let __PP...` line). The PC build never sets `__TOUCH`, so nothing changes there unless it is copied.

## 106. Atmosphere: low mist, sun shafts, water ripples, and a resolution-drop flash fix (Nov 28, graphics plan step 4)
- Low mist (scene creation, `e.userData.mist`): the three.js fog chunks get a height mist on top of the normal FogExp2 fog. It hugs the ground (thickest at the town's ground height, thinning with height), builds up with distance, and has its own colour per world, a blend of the fog colour and a world tint (`MT` in `__ATM`: pale sea mist in Thalassa, dusty pink in Dustara, lilac in Neonis, warm haze in Ferrox and Glyphos, green in Sporeholm). Night strengthens it a little; indoors it is off. `?nomist` turns it off. If a future three.js changes the fog chunk text, the patch switches itself off (no error).
- `__ATM` (new block): per-world mist values (`MP`), mist colour (`MT`, eased toward a cool night tint), and the existing floating motes recoloured per world and day/night. `ATM.set(0|1|2)` is day/night/indoor and is called from the lighting update. `?nomotes` hides the motes. Console: `ATM.mist`, `ATM.mistC`, `ATM.base`.
- Sun shafts (`__SHAFT`, before `__PP`): a quarter-resolution pass finds open sky near the sun (pixels further than 230 m), blurs it outward from the sun, and adds it back before the glow pass, so sun light spills round trees, masts and rooftops when you face the sun. Only in the sunny worlds (Dustara, Ferrox, Thalassa, Glyphos), only by day outdoors, and not on Low or on phones. It fades with how directly you face the sun. Uses the composer's depth texture (added to both composer targets). `?noshafts` turns it off; `SHAFT.str=0..1` sets strength.
- Water (`__WATER`, before `__PP`): every 4 s it finds water surfaces (meshes named `water`, plus the merged see-through harbour layers: transparent, roughness 0.12 or less, flat, 6 m or wider) and patches their shader with moving ripples (four small wave trains) that bend the surface normal, so the sky light and the sun break into moving sparkles. Ripples fade out beyond 30 to 90 m to avoid shimmer. Glow pools (basic material) get a gentle brightness shimmer. A material that non-water objects also use is cloned first, so only water ripples. `?nowater` off; `WATER.amp` sets strength (default 1).
- Resolution-drop flash: the frame-rate governor (`cp`) resized the canvas just after drawing, so the next frame shown was blank (a one-frame black flash whenever the game lowered or raised its resolution, also in the live build). `cp` now draws once more straight after resizing.
- PC source: copy the mist block at scene creation (the `e.userData.mist=` line), the `__MOTE=` capture where the floating motes are added (`e.add(__MOTE=new ...)`), the `__ATM`, `__SHAFT` and `__WATER` blocks with `__MOTE=null,__ATM=null,__SHAFT=null,__WATER=null` added to the `let __PP...` line, and the one-line `cp` change. No new files or assets.

## 107. Grass draw distance per quality level (Nov 28, graphics plan step 5)
- `__GLOD` (new block, before `__PP`): grass and mushroom-cluster instances (instanced meshes named `grass`) beyond a set distance from the camera are no longer drawn. High 90 m, Medium 65 m (48 m on phones), Low 42 m; bigger pieces (100 or more triangles each) get 1.6 times that. Every frame it checks up to 8 grass meshes in turn and re-sorts one only when the camera has moved 4 m or the quality changed: near instances go first and `count` is set to the near ones, so far grass costs nothing. It waits until a chunk has been seated on the ground (or 15 s) before touching it.
- Density by quality (`hy`) still works: GLOD does the random shuffle itself and sets `n0` to the full count when `hy` has not run yet (High), and when the quality lowers the density it reshuffles first, so lower settings thin the grass evenly instead of keeping only the grass near the player.
- Sporeholm at the start: Low 2.83M to 2.39M triangles drawn, Medium 4.57M to 4.22M; draw calls unchanged; no visible change at the start view.
- `?nolod` turns it off. Console: `GLOD.list`, `GLOD.radius`, `GLOD.on=false`, `GLOD.flush()` (re-sort all now).
- PC source: copy the `__GLOD` block and add `__GLOD=null` to the `let __PP...` line. No new files or assets.

## 108. Texture size limit for phones and Low (Nov 28, graphics plan step 5)
- `__TC` (new, right after `Wi=Ki?2:tp?1:0,`): sets the renderer's largest texture size, so three.js shrinks any bigger picture when it first sends it to the graphics card (the art files on R2 are not changed). Phones and Low: 1024. Medium: 2048. High: no limit. The limit is set once at start and stays for the session (changing it later would break textures that are updated after upload).
- A few textures are sent before that line runs (in Thalassa two 4096 x 2048 painted sky canvases); `__TC` frees those once so they are sent again at the new size.
- three.js's "Texture has been resized" console warning is hidden.
- Graphics memory for textures: Sporeholm 694 MB on High, 626 MB on Medium (the HD Tripo character's 4096 colour map drops to 2048), 482 MB on phones and Low (about 30% less); Thalassa on Low about 30% less. No visible change at normal play distance.
- `?texcap=N` forces a limit (256 or more); `?notexcap` turns it off. Console: `TEXCAP` ({cap, max, before, redo}).
- PC source: copy the `__TC=(()=>{...})(),` part after `Wi=Ki?2:tp?1:0,`. No new files or assets.

## 109. Talk shots: the speaker stays sharp and what is behind them blurs (Nov 28, graphics plan, post-processing)
- game.js, inside the `__PP` block: the cutscene focus from 95 now reads the depth of the picture instead of only blurring the edges. Whatever is near the camera (the player, the person talking, the nearby rails and lamps) stays sharp; things farther away blur more the farther they are, fully blurred at a bit over twice the focus distance. The edges still get a lighter version of the old blur.
- How: a small pass right after the scene is drawn (`Z0`, it draws nothing on screen) copies the distance of every pixel into a half-size picture; the blur pass reads it. Each blur sample is weighted by its own blur amount, so a sharp face next to a blurred wall does not get a soft halo. The focus point is the player's distance from the camera plus 6 m (3 to 60 m). `Z0` only runs while a dialog or cutscene box is up, the same as the blur.
- Phones keep the old edge-only blur (no extra pass). Low still has no blur.
- Tests: `?nodofz` goes back to the old edge-only blur; `?nodof` turns the blur off. Console: `PP.DZ` ({Z0, ZT, zP}), `PP.dof.uniforms.fz` (focus distance).
- PC source: copy the new `__PP` block over the old one (the `dof` shader, `mkZ`, the `DZ` line after `He.insertPass(dof,...)`, and the focus lines in the `fr` loop). No new files or assets.

## 110. Compressed game art (KTX2) on Cloudflare R2 for Medium, Low and phones (Nov 28, graphics plan step 5)
- New files: `sporeholm3d/ktx2.js` (three.js r170's KTX2Loader, built to use the game's own three.js, loaded before game.js) and `sporeholm3d/basis/basis_transcoder.js` + `.wasm` (three.js r170's Basis transcoder, unchanged).
- New job `.github/workflows/r2-ktx2.yml` with `tools/r2/ktx2.mjs`: for every model listed in assets.js, newmons.js and rigged.js it makes a copy whose pictures are KTX2 / Basis (ETC1S colour and roughness, UASTC normal maps, mipmaps, at most 2048 px), uploads it to R2 under `ktx2/`, checks it, and writes the list `ktx2/index.json`. Only new or changed models are converted on later runs. The originals in the repo, on Vercel and on R2 are not touched.
- game.js:
  - after three.js is set up: `window.__T3=ls;` (ktx2.js needs the game's three.js classes).
  - `window.startGame`, right after the renderer is made: on Medium, Low and phones (not High), make the KTX2 loader (`window.__KX`: `L` loader, `B` folder, `man` list, counts `used`, `tex`, `drop`, `bad`) and fetch `ktx2/index.json` (4 s limit; no list means no change).
  - `$3` (model download): if the list has a copy of that model, download the copy; if that fails, download the original.
  - `Qf` (model parse): parse with the KTX2 loader; if a copy fails to parse, download and parse the original instead.
  - Low and phones: compressed pictures wider than 1024 px drop their top mip level (same limit as 108).
- Why: compressed pictures stay compressed on the graphics card, about a sixth to an eighth of the memory of a normal picture, and skip the picture decoding that stalls phones. High keeps the original pictures.
- Tests: `?noktx2` turns it off, `?ktx2` turns it on for High too, `?ktx2base=<folder>/` reads the copies and list from another folder. Console: `__KX`.
- PC source: copy `ktx2.js` and the `basis` folder next to game.js and add `<script src="ktx2.js"></script>` before game.js; copy the four game.js changes above. Without ktx2.js the game just loads the originals. The PC build can keep loading the originals (it runs on High).
- index.html (105 to 110 went live together on Nov 29): `ktx2.js?v=kx1` added just before game.js, `game.js?v=bt29gx`.

## 111. Hank Briggs fights in the Ferrox Relay Tower arena, with a level 19 and 20 team (Nov 29)
- What: Hank Briggs's Keeper battle no longer uses the painted Ferrox backdrop. It builds the arena from Book 1's Hank Briggs chapter and the game's Keeper Room: a round riveted plate floor with hazard stripes, the glowing battle ring and the tower's swirl in the middle, a dented arena wall with a cyan relay line whose pulses run round the room, a railing with cage lamps, nine tiers of metal stands with a stamping crowd (miners in hard hats with headlamps, train drivers, kids, old folks), the junk market kids' GO ROOK! (AND KIT!!!) sign in the front rows on both sides (one is always behind the battle in the camera's view), the pearly star-seed shell plates, copper pipes, cyan relay conduits, rafters with hanging lamps, dust, and the blue crystal's light from the top of the tower. Warm and blue lights and the room's own fog and dark background replace the world's while the battle runs; everything goes back when it ends.
- Hank's team: Girderon level 19 and Anvilox level 20 (was 13 and 14); the stand-in Dunetrot is level 20.
- battlestage.js: new `relayArena(T)` and an `ARENAS` list (`match(N)` on the trainer's name, `build(T)`); `BSTAGE.on` uses an arena when one matches and the generic painted backdrop otherwise. The arena is built once and cached. Low and phones get a thinner crowd (42% of seats) and no dust. Glow and light meshes are skipped by the battle camera's wall check.
- game.js: Hank's `team:` list in the Ferrox Keeper battle (`[["Girderon",19],["Anvilox",20]]`, Dunetrot 20).
- Tests: `?stage=0` turns the battle stage off, as before.
- PC source: copy battlestage.js (it needs no other change) and the one game.js team change.
- index.html: `battlestage.js?v=bs2`, `game.js?v=bt29gy`.

## 112. Sporeholm lead-in while it loads, and cutscene stills that fit phones (Nov 29)
- New `leadin.js` (loaded right after game.js). When the Sporeholm story is still on its first step, a short story reel from Book 1 plays over the loading screen: chapter 10 title card, Hank's launch clearance (E10_P13), Kit's launch-window line (E10_P07), Hank's goodbye (E10_P06), "Launch clearance granted" (E10_P04), then the escape picture (art/cs/cut_14.jpg) with Pell's tractor beam, the row of empty cages and "The Dandelion... slips out of Pell's tractor beam". Voices are the game's own files through VPLAY (book audio where bookvoice maps them). Two lines have no recording yet and show as text only: the narrator line about the Helix shuttle and cages, and Pell's "Hello again, Rook. Cut your engines, and nobody gets hurt." Tap the caption for the next line, Skip ends it. If the browser blocks sound, a "Start the story" button shows first. `?noleadin` turns it off.
- game.js (Sporeholm): the intro check waits while `window.__REEL.on()`. The opening cutscene no longer has the chapter 10 card, the "Twenty years ago" line or the Dandelion line (the reel covers them); it starts at the landing with Kit's cages line, which now shows the landing still (cs_landing) for two lines.
- comic.js: the game's cutscene stills (#csStill) and chapter title cards (#csTitle) used "cover", which cut most of a wide picture off on an upright phone. They now show whole ("contain") over a blurred copy, like the book panels. Test page: `still-preview.html?img=cs_landing`.
- index.html: comic.js?v=gn3, game.js?v=bt30li, leadin.js?v=li2.
- PC build: copy leadin.js, comic.js, game.js and index.html into the PC source with the other README changes.

## 113. More book story around Mother Willow and her missing baby (Nov 29)
Lines from Book 1 chapter 11 (The Spore Choir) added to the Sporeholm turtle scenes in game.js. Existing voiced lines are unchanged; the new lines have no recording yet and show as text (add them to the next voice pack).
- Fenna's scene (step willow starts): after "Mother Willow's only baby", Fenna: "She had a baby this spring. Just one. She's only ever had one. It didn't come home."; narrator: the swamp-boats come back empty; narrator: Rook thinks of the glowing seeds with nobody singing to bring them home. The first two show the Mother Willow still (cs_willow).
- Mother Willow scene: "She is even bigger than a house. She swings her great head from side to side, calling into the dark water for her baby." (cs_willow now holds for 4 lines).
- Baby scene: three narrator lines first (the thick mist, "This is what it's like for the sporelings", Sporix stopping at the fern); Rook: "We're here to take you home. Your mom's looking for you."; Sporix puffing spores before "Not for Kit. Not even for Sporix."
- Return scene: Zib leading the baby back humming, and Mother Willow lowering her head to the mud (cs_willow for 2 lines), before "HOOOOOM!".
- index.html: game.js?v=bt30wl.
- PC build: copy game.js and index.html with the other README changes.

## 114. Rope rails only where they guard a drop or open water (Nov 29)
- What: the owner found rope barriers running across walkways and boardwalk junctions. Boardwalk rails used to go on both long sides of every boardwalk piece, so where two pieces met, or a boardwalk touched a path, shore or grass, a rope ran straight across the way. Each rail span now stays only when the ground just outside it is open water ("w" tiles, checked at three points along the span); spans over land, paths, shores and other boardwalk are gone, with their posts. In Sporeholm 138 of 308 boardwalk rail spans stay (all over water). Thalassa's deck ropes already faced only water.
- Dustara: the miners' road (DFB3) loses its north rope, which stood between the road and the Fortress road's paved edge; the south rope along the lava field stays. The canyon path behind the bakery loses the rope that ran along the rock cut face; the plank lips stay.
- Kept on purpose: the Overlook Deck rail over the drop (A4), the cliff rope along A6's south ridge, the roped-off broken boardwalk, the round lookout and Well-Root crown rails (drops all round, gap at the way in), the Observatory switchback ropes on the downhill side, the stair rails, Port Ember's walks over the water, and the Dustmere Bridge rails.
- world.js only: `boardwalk()` in all five closures (new `bwWet`/`bwRun` helpers; a post that is left out still draws its one R(), so the random layout of everything after it is unchanged); DFB3 rail loop; the bakery canyon block. No game.js change.
- PC source: copy world.js.
- index.html: `world.js?v=wd42`.

## 115. Alienmon evolve by levelling up during play, with Plazmo held to his story point (Nov 29)
- What: the owner asked for Alienmon to evolve from normal levelling, not only in story scenes, with Plazmo kept from evolving until his story point. After every won battle (wild or trainer), once the win lines finish, each party Alienmon that has not fainted and is at or above its evolution level gets the 2D game's prompt (`src/progression.js` evoSteps): "X's signal is surging... it's changing!", then Evolve or Stop. Benched partners count, since EXP Link (86) levels them up.
- Evolve reuses evolveMon `ji` and the orange "EVOLVED" banner the story uses; the model swaps in place when it is the Alienmon out in battle (`N.mG` updated so the battle end removes the right model). HP keeps its percentage, moves are learned as in ji (new ones listed as "learned"), the new form gets `r.seen` and a Field log entry (`s.LOG[to] ||= 1`) so the Xenodex shows it caught. Stop sets `mon.evoNo = mon.lv`, and it asks again after the next level-up.
- Rules: new `sporeholm3d/evolve.js` (`EVOLVE`, `EVOLVE_NEED`, `EVOLVE_INTO`), built by `rigtools/build_evolve.py` from `data/progression.json` (146 evolutions) and `data/holopup_line.json` (14 hounds to final form at Lv 45). 160 in all; 74 evolve now, 31 are held by a need, the rest skip until their 3D model exists (checked against `Mn` at run time, so a new model switches its evolution on with no code change).
- Held: Plazmo to Plazmet until the Sporeholm keeper sets `story.flags.shard` (Book 1, Ch 14; that scene still evolves Rook's Plazmo itself); Plazmet to Solarach (Book 3); the 29 Resonance evolutions (Shard 4, all 8 Shards, Halo tower roof, Rift Expanse), because the 3D game has no Shard count or those places.
- game.js: one inline hook in the enemy-fainted function `An`, final-win branch: `it(U,()=>Ms("win"))` becomes a queue that asks each ready partner, then calls `Ms("win")`. Added by `rigtools/patch_evolve.py` (safe to run twice).
- Guide with every evolution, story locks and gaps: /mnt/project-files/alienmon/alienmon-3d-evolutions.md.
- PC source: copy evolve.js, add it before game.js in index.html, and port the `An` hook from patch_evolve.py.
- index.html: `evolve.js?v=ev1` before game.js, `game.js?v=bt31ev`.

## 116. Rook's own Cactling and Ashpup wait for their book moments (Nov 29)
- What: the owner said to follow the story line for Rook's Cactling. Rook's own Cactling now waits for Book 2, Ch 7 (Spinelord on the Aurora Route) and Rook's own Ashpup for Book 3, Ch 14 (Cinderhound). No 3D world reaches Book 2 or 3 yet, so both stay as they are for now. Any other Cactling or Ashpup the player links still evolves by level (22 and 24).
- Which one is Rook's: the Alienmon tagged `rookOwn`, else the first of that species in the party, then the box, which gets the tag so it stays the same one after team swaps. This matches the Dustara story, which gives Rook a Cactling only if there isn't one already. An old save whose story Cactling sits in the box while a linked one is in the party will pick the party one; rare, and fixable by hand in the save.
- evolve.js only (`EVOLVE_NEED` now gets the Alienmon; new needs `rookBook2`, `rookBook3`), rebuilt by `rigtools/build_evolve.py`. No game.js change.
- PC source: copy evolve.js.
- index.html: `evolve.js?v=ev2`.

## 117. Sporeholm loads lighter: smaller copies of 56 character and creature models (Nov 29)
- What: the owner said Sporeholm is very laggy online and has too much to load. A phone or computer opening Sporeholm on the live site downloaded about 71 MB before play, 58 MB of it character and creature models (the compressed copies on R2 are about the same size as the originals, because the bulk is mesh and animation data, not pictures, and R2 sends .glb files uncompressed).
- New `rigtools/glbslim.py` (own code, no downloaded library) writes a smaller copy of a model next to the old one, with a new hash name: normals stored as 8-bit, texture coordinates as 16-bit, skin weights as 8-bit (KHR_mesh_quantization, which the game's loader reads), 32-bit triangle lists as 16-bit where they fit, animation keys that change nothing dropped (within 0.023 degrees for turns and 0.01% for moves), rotations as 16-bit, and identical key lists and samplers stored once. Positions, bones, bind poses and pictures are untouched. It reads every copy back against the original and refuses one that differs beyond those limits. Usage: `python3 rigtools/glbslim.py sporeholm3d/m/a.1234abcd.glb ...` (`--dry` only reports).
- Swapped in assets.js and rigged.js: the 29 models a Sporeholm start loads (Rook and his walk, run and jump, the 22 townsfolk and story rigs around the start, Sporix, Gloopa, Chirpod, Pebblet, Blinkit, Dreamcap) 52.4 -> 28.6 MB, and the 27 townsfolk that load as you walk around Sporeholm 41.1 -> 24.0 MB. The n4_ wild Alienmon were already small and are unchanged. Old files stay in m/ so an open game keeps working.
- Checked: each old and new model drawn the same way with the game's own three.js (3 animation frames x 2 views per clip): at most 0.6% of pixels differ by more than 16 of 255, the rest identical to the eye. Test copy at phone size (models from m/, R2 blocked in the test): 71 -> 48 MB before play, no page errors (the wild Alienmon at the start are random, so this moves by a megabyte or two). Every Sporeholm area with townsfolk loaded one at a time with no errors, townsfolk appearing as fast or faster than with the old files. In-game phone pictures of Rook and Kit match.
- Not changed: game.js, world.js, ground tiles. The KTX2 job makes compressed copies of the new files after this push, as for any new model.
- PC source: copy the new m/ files (names in assets.js and rigged.js), assets.js and rigged.js.
- index.html: `assets.js?v=wd6sl`, `rigged.js?v=rg8`.

## 118. No more gray slabs on desktop: outlines hide with their shape (Nov 29)
- What: the owner saw big flat gray bars and gray halos all over Dustara on desktop (behind the domes, around cacti and door arches). They were the cartoon outline shells of the far-town stand-in (`townimp`, world.js `OBS2.town`, plus the 2 `obsrock` grounds). When a scene loads, game.js hides that scene's stand-in (`K.grounds` with the same rect) but its outline shell stayed on, so its back faces drew as one flat gray silhouette over the real scene.
- Why desktop: outline shells exist only on High and Medium (`outl:!Ki`, and none are built when `Ki`); most phones run Low. iPhones that pick Medium could see it too. Only Dustara has outlined stand-ins; the other five worlds had none (checked on a test copy).
- Fix, game.js static-mesh merge `P`: each outline is added as a child of its own merged mesh instead of the group (`D.group.add(ni)` becomes `In.add(ni)`). Same geometry and transform, so it draws the same, but it now hides whenever its mesh hides, for any reason (scene stand-ins, cutaway walls). The O key and the quality presets still switch outlines as before. All raycasts use `intersectObjects(list,false)`, so nothing new is hit.
- Checked on a test copy, same frame with old and new: Dustara on High at desktop size and on Medium at phone landscape size; gray slabs gone, scene unchanged otherwise. Phone default (Low) unchanged.
- PC source: in the merge function, parent the outline mesh to the merged mesh it was made from.
- index.html: `game.js?v=bt31ol`.
## 119. Lighter copies of the heaviest models when they are far away (model levels of detail) (Nov 29, graphics plan step 5)
- New file `sporeholm3d/lod.js`, loaded right after `lowpoly.js`. It uses no outside code. For every model over 8,000 triangles (Tripo houses are 30,000 to 80,000, characters about 30,000) a background worker builds up to four lighter copies: the points inside one small cube become one point, placed where it keeps the model's shape best; pictures, colours, outlines and rigs stay, and separate pieces never merge. Each frame, just before the world is drawn, each model shows the lightest copy whose missing detail stays under 2 screen pixels on High, 3 on Medium and 4 on Low and phones, so anything near the camera stays full and a camera cut (talk shots, doors) switches back at once.
- Never touched: ground, water, floor and grass tiles, see-through and cut-out materials, models with morph shapes or several materials, and anything marked `userData.nolod`.
- Walls, floors and every ray test still use the full model (each copied model's ray test is pointed back at it).
- game.js (two hooks, `python3 rigtools/lod_hook.py` adds them and is safe to run twice):
  - the quarter-second distance check `if(jn-=v,jn<=0){jn=.25;` now also calls `window.LODTICK&&LODTICK(e,ee,Wi);` (finds new models, starts the next build, notices changed models).
  - `__hvEvict` (Ferrox model cache on phones): a full model whose lighter copy is on screen counts as in use, so it is never freed under it.
- Freeing works both ways: when the game frees a copy (chunk unloading), the full model is freed too, and the other way round.
- Measured in the test browser at the start spots, same pictures side by side: Sporeholm Medium 25% fewer triangles drawn and 33% fewer in the shadow pass; Sporeholm Low about half of the heavy models' triangles; Ferrox Low 17% fewer; Neonis Medium 10% fewer (16% with shadows). Building all copies takes about 10 seconds of background work per world. Gains are largest on phones and Low, smallest on a big High screen.
- Tests: `?nolod` turns it off. Console: `LODSTATS()` (models, copies, triangles now vs full), `LODDBG(n)` (first n models with their switch distances; negative n lists characters).
- PC source: copy `lod.js` next to game.js, add `<script src="lod.js"></script>` after lowpoly.js, and run `rigtools/lod_hook.py` on the PC game.js (or copy the two hooks). Without lod.js the game just shows the full models.
- index.html: `lod.js?v=1` after `lowpoly.js`, `game.js?v=bt32gl` (from bt31ol).
