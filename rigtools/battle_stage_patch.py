"""battle_stage_patch.py <game.js> : README item 102, open battle view. Each hook must match once.

Battles used to play out wherever the fight started, so walls, houses, trees and townsfolk often stood between the
camera and the two Alienmon. battlestage.js (window.BSTAGE) now hides the town around a battle while it runs and puts
the battlers, Rook and the trainer on a floor inside a painted backdrop of the world (art/battle/<world>_sky.jpg and
_floor.jpg). These hooks connect it to the battle code in game.js:
  1. BSTAGE.on when the battle view opens, BSTAGE.off when it closes, BSTAGE.tick every frame while it runs,
  2. the battle camera's three "keep the camera above the ground" checks use the stage floor (BSTAGE.gy) during a
     battle, so the camera never dips under the floor on a slope,
  3. the camera's "what is in the way" checks only look at things that are shown (traverseVisible), so the hidden
     town can't push the camera in,
  4. the ambient-shadow pass (GTAO) leaves the hidden town hidden when it puts visibility back.
"""
import sys
p = sys.argv[1]; g = open(p, encoding="utf-8").read()
R = [
 [
  "s.play(\"idle\"),tn(),f.style.display=\"block\"",
  "s.play(\"idle\"),tn(),window.BSTAGE&&BSTAGE.on(N,e,t),f.style.display=\"block\""
 ],
 [
  "for(let[R,F,U]of w.ihid||[])R.setMatrixAt(F,U),R.instanceMatrix.needsUpdate=!0;",
  "for(let[R,F,U]of w.ihid||[])R.setMatrixAt(F,U),R.instanceMatrix.needsUpdate=!0;window.BSTAGE&&BSTAGE.off();"
 ],
 [
  "ci(y),i.lookAt(Dt.look)",
  "ci(y),window.BSTAGE&&BSTAGE.tick(y),i.lookAt(Dt.look)"
 ],
 [
  "e.traverse(ue=>{(ue.isMesh||ue.isInstancedMesh)&&ue.visible&&!R.has(ue)",
  "e.traverseVisible(ue=>{(ue.isMesh||ue.isInstancedMesh)&&ue.visible&&!R.has(ue)"
 ],
 [
  "e.traverse(U=>{U.isMesh&&U.visible&&!w.has(U)&&!U.isInstancedMesh&&R.push(U)})",
  "e.traverseVisible(U=>{U.isMesh&&U.visible&&!w.has(U)&&!U.isInstancedMesh&&R.push(U)})"
 ],
 [
  "e.traverse(ee=>{if(!(!ee.visible||R.has(ee)||!ee.geometry)){",
  "e.traverseVisible(ee=>{if(!(!ee.visible||R.has(ee)||!ee.geometry)){"
 ],
 [
  "let ee=Ye(R.x,R.z)+(Dt.mode===\"free\"?.5:1.2)",
  "let ee=(window.BSTAGE?BSTAGE.gy(R.x,R.z,Ye):Ye(R.x,R.z))+(Dt.mode===\"free\"?.5:1.2)"
 ],
 [
  "Bi=(y,w)=>{if(y.y<Ye(y.x,y.z)+.8)return!1",
  "Bi=(y,w)=>{if(y.y<(window.BSTAGE?BSTAGE.gy(y.x,y.z,Ye):Ye(y.x,y.z))+.8)return!1"
 ],
 [
  "en=Ye($e.x,$e.z)+1.9",
  "en=(window.BSTAGE?BSTAGE.gy($e.x,$e.z,Ye):Ye($e.x,$e.z))+1.9"
 ],
 [
  "overrideVisibility(){let e=this.scene,t=this._visibilityCache;e.traverse(function(n){t.set(n,n.visible)",
  "overrideVisibility(){let e=this.scene,t=this._visibilityCache;e.traverse(function(n){if(n.__bsHid)return;t.set(n,n.visible)"
 ],
 [
  "restoreVisibility(){let e=this.scene,t=this._visibilityCache;e.traverse(function(n){let i=t.get(n);n.visible=i})",
  "restoreVisibility(){let e=this.scene,t=this._visibilityCache;e.traverse(function(n){if(n.__bsHid||!t.has(n))return;let i=t.get(n);n.visible=i})"
 ]
]
for a, b in R:
    c = g.count(a)
    if c != 1:
        sys.exit("hook matched %d times: %s" % (c, a[:70]))
    g = g.replace(a, b)
open(p, "w", encoding="utf-8").write(g)
print("battle stage hooks added")
