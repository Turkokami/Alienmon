/* Battle stage: every battle gets an open view. While a battle runs, the town, trees and walls around it are hidden
   and the two Alienmon, Rook and the trainer stand on a world-matched floor inside a painted backdrop of their world
   (the original game's battle paintings). Everything comes back when the battle ends. It also makes battles lighter
   to draw, so phones run them more smoothly. Add ?stage=0 to the address to battle in the open world as before. */
(function(){
  if(/[?&]stage=0/.test(location.search))return;
  var R=24, H=26, D=6;                // floor / backdrop radius (m), backdrop height, how far the backdrop reaches below the floor
  var ASPECT={thalassa:3.7};          // width:height of each painted band (the others are 2.4)
  var cache={}, st=null;
  function worldKey(){
    var w=(window.WORLD||'sporeholm')+'';
    return /^(sporeholm|dustara|ferrox|thalassa|neonis|glyphos)$/.test(w)?w:'sporeholm';
  }
  function tex(T,url,fn){
    var t=new T.TextureLoader().load(url,function(){fn&&fn();});
    t.colorSpace=T.SRGBColorSpace;
    return t;
  }
  function kit(T){
    var k=worldKey();
    if(cache[k])return cache[k];
    var sky=tex(T,'art/battle/'+k+'_sky.jpg'), fl=tex(T,'art/battle/'+k+'_floor.jpg');
    sky.wrapS=T.MirroredRepeatWrapping; sky.wrapT=T.ClampToEdgeWrapping;
    // 4 mirrored copies around the circle; the painting starts 1 m below the floor and its top row (sky) carries on upward
    var BAND=2*Math.PI*R/4/(ASPECT[k]||2.4);
    sky.repeat.set(4,H/BAND); sky.offset.set(0,-(D-1)/BAND);
    fl.wrapS=fl.wrapT=T.MirroredRepeatWrapping; fl.repeat.set(R/3.5,R/3.5);
    var cyl=new T.Mesh(new T.CylinderGeometry(R,R,H,64,1,true),
      new T.MeshBasicMaterial({map:sky,side:T.BackSide,fog:false,depthWrite:true}));
    var floor=new T.Mesh(new T.CircleGeometry(R+1,64),new T.MeshLambertMaterial({map:fl}));
    floor.receiveShadow=true;
    cyl.name='battleStageBackdrop'; floor.name='battleStageFloor';
    cyl.frustumCulled=floor.frustumCulled=false;
    return cache[k]={cyl:cyl,floor:floor,base:cyl.geometry.attributes.position.array.slice()};
  }
  // hide a thing for the length of the battle: the game's own code may switch townsfolk and story characters back on
  // every frame, so while the battle runs their switch is caught and kept for later instead of showing them
  function hideObj(o){
    if(o.__bsHid)return;
    o.__bsHid={v:o.visible};
    Object.defineProperty(o,'visible',{configurable:true,enumerable:true,
      get:function(){return false;},set:function(x){this.__bsHid.v=x;}});
  }
  function showObj(o){
    var h=o.__bsHid; if(!h)return;
    delete o.visible; delete o.__bsHid; o.visible=h.v;
  }
  // which top-level things stay: lights, the sky dome, particles, and anything that holds a battler or Rook
  function plan(scene,keep,T){
    var hide=[], box=new T.Box3(), v=new T.Vector3();
    var holds=function(o){var f=false;o.traverse(function(c){if(!f&&keep.has(c))f=true;});return f;};
    var walk=function(list){
      for(var i=0;i<list.length;i++){
        var o=list[i];
        if(o.isLight||o.isCamera||o.isPoints||o.userData.__bstage)continue;
        if(keep.has(o))continue;
        var mesh=false;o.traverse(function(c){if(c.isMesh||c.isInstancedMesh||c.isLine)mesh=true;});
        if(!mesh)continue;
        if(o.parent===scene){
          if(o.children.length<=6)try{box.setFromObject(o);box.getSize(v);if(v.x>500&&v.z>500)continue;}catch(e){}   // sky dome
        }
        if(holds(o)){walk(o.children);continue;}
        hide.push(o);
      }
    };
    walk(scene.children);
    return hide;
  }
  window.BSTAGE={
    // N: battle state (wpos, rpos, mpos, wG, tr), scene, player, ground height function
    on:function(N,scene,player){
      try{
        var T=window.GAME&&window.GAME.T; if(!T||!N||!scene)return;
        if(st)this.off();
        var keep=new Set();
        [N.wG,player,N.tr&&N.tr.npc,N.mG].forEach(function(o){o&&o.traverse(function(c){keep.add(c);});});
        var hide=plan(scene,keep,T);
        for(var i=0;i<hide.length;i++)hideObj(hide[i]);
        var K=kit(T);
        // floor: the plane through the three spots where the battlers and Rook stand, so nobody floats or sinks
        var a=N.wpos, b=N.rpos, c=N.mpos||N.rpos.clone().add(new T.Vector3(.85,0,0));
        var c0=a.clone().add(b).multiplyScalar(.5);
        var n=new T.Vector3().subVectors(b,a).cross(new T.Vector3().subVectors(c,a));
        if(n.y<0)n.negate();
        if(n.lengthSq()<1e-8||n.y<.2)n.set(0,1,0);
        n.normalize();
        // keep the slope gentle at the far edge
        var tilt=Math.acos(Math.min(1,n.y)); if(tilt>.18){var h=new T.Vector3(n.x,0,n.z).normalize();n.copy(h.multiplyScalar(Math.sin(.18))).setY(Math.cos(.18));}
        var g=new T.Vector3((a.x+b.x+c.x)/3,(a.y+b.y+c.y)/3-.015,(a.z+b.z+c.z)/3);
        var py=function(x,z){return g.y-(n.x*(x-g.x)+n.z*(z-g.z))/n.y;};
        // the floor is centred where the backdrop is, so it reaches the backdrop all the way round
        K.floor.position.set(c0.x,py(c0.x,c0.z),c0.z);
        K.floor.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),n);
        var cy=K.floor.position.y, ry=Math.atan2(N.wpos.x-N.rpos.x,N.wpos.z-N.rpos.z);
        K.cyl.position.set(c0.x,cy+H/2-D,c0.z);
        K.cyl.rotation.y=ry;
        // on a slope, slide each column of the painting up or down with the floor's edge, so the painted ground
        // always meets the floor (a level painting showed its stretched bottom row on the low side)
        var pa=K.cyl.geometry.attributes.position, A=pa.array, B=K.base, cs=Math.cos(ry), sn=Math.sin(ry);
        for(var q=0;q<A.length;q+=3){
          var wx=c0.x+B[q]*cs+B[q+2]*sn, wz=c0.z-B[q]*sn+B[q+2]*cs;
          A[q+1]=B[q+1]+py(wx,wz)-cy;
        }
        pa.needsUpdate=true; K.cyl.geometry.computeBoundingSphere();
        g.copy(K.floor.position);
        K.cyl.userData.__bstage=K.floor.userData.__bstage=1;
        scene.add(K.cyl);scene.add(K.floor);
        st={scene:scene,hide:hide,K:K,keep:keep,t:0,g:g,n:n.clone()};
      }catch(e){console.warn('battle stage',e);st=null;}
    },
    tick:function(dt){
      if(!st)return;
      st.t+=dt; if(st.t<.5)return; st.t=0;
      // townsfolk, or a part of the town, that appeared after the battle started
      var sc=st.scene, npc=new Set();
      ((window.GAME&&window.GAME.NPCS)||[]).forEach(function(n){n&&n.G&&npc.add(n.G);});
      for(var j=0;j<sc.children.length;j++){
        var o=sc.children[j];
        if(o.__bsHid||o.userData.__bstage||o.isLight||o.isPoints||st.keep.has(o))continue;
        if(!(npc.has(o)||(o.isGroup&&o.children.length>=20)))continue;
        var held=false;o.traverse(function(c){if(st.keep.has(c))held=true;});
        if(!held){hideObj(o);st.hide.push(o);}
      }
    },
    active:function(){return !!st;},
    // ground height for the battle camera: the stage floor while a battle runs, the real ground otherwise
    gy:function(x,z,f){
      if(!st)return f(x,z);
      var g=st.g,n=st.n;
      return g.y-(n.x*(x-g.x)+n.z*(z-g.z))/n.y;
    },
    off:function(){
      if(!st)return;
      var s=st; st=null;
      for(var i=0;i<s.hide.length;i++)showObj(s.hide[i]);
      s.scene.remove(s.K.cyl);s.scene.remove(s.K.floor);
    }
  };
  // load this world's backdrop early, so the first battle doesn't wait for it
  var pre=0,iv=setInterval(function(){
    if(++pre>120){clearInterval(iv);return;}
    if(window.GAME&&window.GAME.T&&window.GAME.sc){clearInterval(iv);setTimeout(function(){try{kit(window.GAME.T);}catch(e){}},6000);}
  },1000);
})();
