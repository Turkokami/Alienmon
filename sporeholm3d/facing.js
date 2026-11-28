/* Facing fixes: many Alienmon models were built facing sideways (their nose points along +X or -X instead of +Z,
   the way the game turns every creature). In battle that made them look away from their opponent and toward or away
   from the camera; out in the world they walked sideways. Each of these was checked from four sides (Nov 28).
   The number is the turn the game gives the model when it loads (radians); it replaces any built-in turn for that model. */
(function(){
  var Q=-Math.PI/2;   // model faced +X: turn it a quarter to the right
  var fix={};
  ("br_rig_blinkit lo_mycora lo_dreamcap br_stormray lo_girderon lo_anvilox lo_forgemaul "+
   "f4w_mycelith f4w_fungaroth f4w_bouldron f4w_orbitusk f4w_grayvision f4w_cindermole f4w_kilnback f4w_nutbug "+
   "f4w_magnaxis f4w_tinwing f4w_blightfang f4w_tidepull f4w_tidemoon f4w_fogwisp f4w_mistphantom f4w_barnacolos "+
   "f4w_krillo f4w_anchorath f4w_gullwhistle f4w_galecry f4w_croakle f4w_divebot f4w_divekraken f4w_drizzlit "+
   "f4w_brineback f4w_fiddlesnap f4w_squidmiral f4w_sulklet f4w_bulbit f4w_filamaw f4w_arclume f4w_pixbot "+
   "f4w_datadron f4w_ampup f4w_amplion f4w_transmitron f4w_glitchbug f4w_glitchmoth f4w_blackwatt f4w_nullgrid "+
   "f4w_holopup f4w_holofox f4w_bassquake f4w_quartzle f4w_turbinit f4w_turbinox f4w_boombastadon f4w_squawkbox "+
   "f4w_novaling f4w_glyphling f4w_runeguard f4w_monolet f4w_obeliskor f4w_shardpup f4w_shardwolf f4w_prismwolf "+
   "f4w_fossilily f4w_chimelet f4w_chimeral f4w_vortiny f4w_vortexus f4w_oracub f4w_oraclaw f4w_croakoustic "+
   "f4w_tarbit f4w_lacefin f4w_vitramoth f4w_gemmling").split(' ').forEach(function(k){fix[k]=Q;});
  // these were already turned a quarter by the game, the wrong way for the current models: no turn needed
  "n4_abyssor n4_moodshroom n5_plazmet lo_coilossus lo_gongorr".split(' ').forEach(function(k){fix[k]=0;});
  window.YAWFIX=Object.assign(window.YAWFIX||{},fix);
})();
