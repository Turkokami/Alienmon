# Dustara → Roblox pipeline

1. `export_scene.mjs <ID>` (run on the PC, in a scratch folder with three, @napi-rs/canvas) builds a scene from
   `Sporeholm_3D_Game/dustara/out_dustara.js` headlessly, drops the flat ground sheet, gives two-sided surfaces real
   back faces, adds two corner markers, and writes the GLB plus terrain samples (height + tile letter every metre).
2. `opt.mjs` bakes texture transforms into UVs, flattens alpha on solid textures, joins meshes by material,
   simplifies scenes over ~120k triangles, splits any mesh over 18k triangles, and names each node after its
   material (`c<rgb>_a<alpha>_e<glow>...`) so Studio can restore colours.
3. Upload each GLB as a Model asset (Open Cloud), one at a time, about one a minute.
4. In Studio: `ServerStorage.SceneImporter` restores colours/glow, `DustaraPlacer` aligns each model to the grid
   (metre (x,z) -> studs (48-3.2x, 3.2y, 48-3.2z)), and `TerrainBuilder.buildPacked` builds the ground from
   `terrain/dustara/chunk*.lua` (16x16 samples every 2 m).
Asset IDs: `terrain/dustara/assets.json`.
