/* Battle stage: every battle gets an open view. While a battle runs, the town, trees and walls around it are hidden
   and the two Alienmon, Rook and the trainer stand on a world-matched floor inside a painted backdrop of their world
   (the original game's battle paintings). Everything comes back when the battle ends. It also makes battles lighter
   to draw, so phones run them more smoothly. Add ?stage=0 to the address to battle in the open world as before.
   A Keeper can have an arena of their own in place of the painting: Hank Briggs fights in the Ferrox Relay Tower arena
   (see ARENAS below). */
(function(){
  if(/[?&]stage=0/.test(location.search))return;
  var R=24, H=26, D=6;                // floor / backdrop radius (m), backdrop height, how far the backdrop reaches below the floor
  var ASPECT={thalassa:3.7};          // width:height of each painted band (the others are 2.4)
  var cache={}, st=null;
  function worldKey(){
    var w=(window.WORLD||'sporeholm')+'';
    if(w==='pyros')return 'ferrox';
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
  /* ---------------- Keeper arenas ----------------
     ARENAS lists the trainers who fight in a built arena instead of in front of the world painting. Each arena is
     made in code (canvas textures, nothing extra to download), built the first time it is needed and kept for rematches. */
  function rng(s){return function(){s=(s*16807)%2147483647;return (s-1)/2147483646;};}
  function cvs(w,h,draw){var c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);return c;}
  function ctex(T,c,rx,ry,srgb){
    var t=new T.CanvasTexture(c);
    if(srgb!==false)t.colorSpace=T.SRGBColorSpace;
    t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(rx||1,ry||1); t.anisotropy=4;
    return t;
  }
  // a soft blob, drawn again across the edges so a tiling texture shows no seam
  function blob(g,W,H,x,y,rad,c0,c1){
    for(var dx=-1;dx<=1;dx++)for(var dy=-1;dy<=1;dy++){
      var X=x+dx*W,Y=y+dy*H; if(X+rad<0||X-rad>W||Y+rad<0||Y-rad>H)continue;
      var gr=g.createRadialGradient(X,Y,0,X,Y,rad); gr.addColorStop(0,c0); gr.addColorStop(1,c1);
      g.fillStyle=gr; g.fillRect(X-rad,Y-rad,rad*2,rad*2);
    }
  }
  function rivet(g,x,y,r){
    g.fillStyle='rgba(0,0,0,.45)'; g.beginPath(); g.arc(x+1.2,y+1.4,r+.6,0,6.283); g.fill();
    g.fillStyle='#8d867e'; g.beginPath(); g.arc(x,y,r,0,6.283); g.fill();
    g.fillStyle='rgba(255,248,236,.55)'; g.beginPath(); g.arc(x-r*.35,y-r*.35,r*.38,0,6.283); g.fill();
  }
  // riveted steel plates: P x P plates on an S px square, base tone v, tread = share of diamond-tread plates
  function plates(S,P,v,tread,seed,rust){
    return cvs(S,S,function(g,W,Hh){
      var r=rng(seed), Q=S/P, k, x, y, m;
      g.fillStyle='#1d1916'; g.fillRect(0,0,W,Hh);
      for(var py=0;py<P;py++)for(var px=0;px<P;px++){
        x=px*Q; y=py*Q; var t=v+(r()*24-12)|0;
        var gr=g.createLinearGradient(x,y,x+Q,y+Q);
        gr.addColorStop(0,'rgb('+(t+10)+','+(t+5)+','+t+')'); gr.addColorStop(1,'rgb('+(t-12)+','+(t-14)+','+(t-16)+')');
        g.fillStyle=gr; g.fillRect(x+2,y+2,Q-4,Q-4);
        if(r()<tread){
          var s=Q/16;
          for(var ty=y+s;ty<y+Q-s*.5;ty+=s)for(var tx=x+s*.7+((Math.round((ty-y)/s))%2)*s*.5;tx<x+Q-s*.5;tx+=s){
            g.save(); g.translate(tx,ty); g.rotate(.62);
            g.fillStyle='rgba(0,0,0,.28)'; g.fillRect(-s*.32+1,-s*.09+1,s*.64,s*.18);
            g.fillStyle='rgba(255,246,232,.16)'; g.fillRect(-s*.32,-s*.09,s*.64,s*.18); g.restore();
          }
        }
        g.fillStyle='rgba(255,244,228,.14)'; g.fillRect(x+2,y+2,Q-4,2); g.fillRect(x+2,y+2,2,Q-4);
        g.fillStyle='rgba(0,0,0,.4)'; g.fillRect(x+2,y+Q-4,Q-4,2); g.fillRect(x+Q-4,y+2,2,Q-4);
        var n=Math.max(4,Math.round(Q/24));
        for(k=0;k<=n;k++){var o=Q*.07+k*(Q*.86)/n; rivet(g,x+o,y+Q*.05,Q*.016+1); rivet(g,x+o,y+Q*.95,Q*.016+1);
          if(k>0&&k<n){rivet(g,x+Q*.05,y+o,Q*.016+1); rivet(g,x+Q*.95,y+o,Q*.016+1);}}
      }
      for(k=0;k<(rust||40);k++){x=r()*W; y=r()*Hh; var rad=S*(.012+r()*.06), a=(.12+r()*.3).toFixed(2);
        blob(g,W,Hh,x,y,rad,'rgba(146,64,22,'+a+')','rgba(146,64,22,0)');}
      for(k=0;k<12;k++){x=r()*W; y=r()*Hh; blob(g,W,Hh,x,y,S*(.02+r()*.05),'rgba(14,44,46,.38)','rgba(14,44,46,0)');}      // oily teal stains
      g.lineCap='round';
      for(k=0;k<26;k++){x=r()*W; y=r()*Hh; var L=S*(.03+r()*.08), a0=r()*6.28;                                              // claw scuffs
        g.strokeStyle='rgba(225,214,196,'+(.08+r()*.12).toFixed(2)+')'; g.lineWidth=1+r()*1.5;
        for(m=0;m<3;m++){g.beginPath(); g.arc(x+m*4*Math.cos(a0+1.57),y+m*4*Math.sin(a0+1.57),L,a0,a0+.5); g.stroke();}}
    });
  }
  // the tower's base is made of curved star-seed shell plates: pearly under the rust, held with bolts the size of a head
  function shellCanvas(seed){
    return cvs(1024,1024,function(g,W,Hh){
      var r=rng(seed), cw=W/2, ch=Hh/2, x, y, k, i;
      g.fillStyle='#231c18'; g.fillRect(0,0,W,Hh);
      for(var py=0;py<2;py++)for(var px=0;px<2;px++){
        x=px*cw; y=py*ch;
        var gr=g.createLinearGradient(x,y,x+cw*.6,y+ch);
        gr.addColorStop(0,'#cfc6ba'); gr.addColorStop(.45,'#b9b3aa'); gr.addColorStop(.7,'#c3c9c6'); gr.addColorStop(1,'#9a958e');
        g.fillStyle=gr; g.beginPath(); g.moveTo(x+14,y+10); g.quadraticCurveTo(x+cw/2,y-4,x+cw-14,y+10); g.lineTo(x+cw-12,y+ch-10);
        g.quadraticCurveTo(x+cw/2,y+ch+4,x+14,y+ch-10); g.closePath(); g.fill();
        for(k=0;k<3;k++){var sy=y+r()*ch, sg=g.createLinearGradient(x,sy-60,x+cw,sy+60);                                     // pearly sheen
          sg.addColorStop(0,'rgba(232,206,216,0)'); sg.addColorStop(.5,r()<.5?'rgba(232,206,216,.22)':'rgba(190,226,222,.22)'); sg.addColorStop(1,'rgba(232,206,216,0)');
          g.fillStyle=sg; g.fillRect(x+14,y+10,cw-28,ch-20);}
        g.fillStyle='rgba(255,255,255,.12)'; g.fillRect(x+18,y+14,cw-36,3);
        g.fillStyle='rgba(0,0,0,.35)'; g.fillRect(x+16,y+ch-16,cw-32,4);
      }
      for(k=0;k<70;k++){x=r()*W; y=r()*Hh; blob(g,W,Hh,x,y,20+r()*90,'rgba(120,50,18,'+(.18+r()*.32).toFixed(2)+')','rgba(120,50,18,0)');}
      var bolts=[];
      for(i=0;i<=8;i++)bolts.push([i*W/8,8],[i*W/8,ch],[i*W/8,Hh-8]);
      for(i=0;i<=6;i++)bolts.push([8,i*Hh/6],[cw,i*Hh/6],[W-8,i*Hh/6]);
      bolts.forEach(function(b){                     // rust runs down from every bolt
        var L=40+r()*170, sg=g.createLinearGradient(0,b[1],0,b[1]+L); sg.addColorStop(0,'rgba(128,52,16,.6)'); sg.addColorStop(1,'rgba(128,52,16,0)');
        g.fillStyle=sg; g.fillRect(b[0]-4-r()*5,b[1],8+r()*8,L);});
      bolts.forEach(function(b){
        g.fillStyle='rgba(0,0,0,.5)'; g.beginPath(); g.arc(b[0]+2,b[1]+3,17,0,6.283); g.fill();
        var bg=g.createRadialGradient(b[0]-5,b[1]-5,2,b[0],b[1],15); bg.addColorStop(0,'#c49a6a'); bg.addColorStop(.6,'#7a5636'); bg.addColorStop(1,'#3e2a1c');
        g.fillStyle=bg; g.beginPath(); g.arc(b[0],b[1],15,0,6.283); g.fill();
        g.strokeStyle='rgba(30,18,10,.7)'; g.lineWidth=2; g.beginPath(); g.moveTo(b[0]-7,b[1]); g.lineTo(b[0]+7,b[1]); g.stroke();});
      g.fillStyle='rgba(22,16,12,.18)'; g.fillRect(0,0,W,Hh);
    });
  }
  // what glows on the shell: a faint pearly light in each plate and, on some, the tower's old swirling marks
  function shellGlow(seed){
    return cvs(512,512,function(g,W,Hh){
      var r=rng(seed); g.fillStyle='#000'; g.fillRect(0,0,W,Hh);
      for(var py=0;py<2;py++)for(var px=0;px<2;px++){var x=px*W/2,y=py*Hh/2;
        var gr=g.createRadialGradient(x+W/4,y+Hh/4,10,x+W/4,y+Hh/4,W/3); gr.addColorStop(0,'rgba(120,128,140,.55)'); gr.addColorStop(1,'rgba(40,40,48,0)');
        g.fillStyle=gr; g.fillRect(x,y,W/2,Hh/2);}
      g.strokeStyle='rgba(90,210,255,.9)'; g.lineCap='round'; g.lineWidth=3;
      for(var k=0;k<2;k++){var cx=W*(.25+.5*k), cy=Hh*(.25+.5*((k+1)%2)), rr=40+r()*14;
        for(var s=0;s<3;s++){g.beginPath(); for(var a=0;a<9;a+=.15){var q=rr*(1-a/11), X=cx+Math.cos(a+s*2.09)*q, Y=cy+Math.sin(a+s*2.09)*q; a?g.lineTo(X,Y):g.moveTo(X,Y);} g.stroke();}}
    });
  }
  function glowDot(){
    return cvs(64,64,function(g){var gr=g.createRadialGradient(32,32,0,32,32,32);
      gr.addColorStop(0,'rgba(255,255,255,1)'); gr.addColorStop(.25,'rgba(255,255,255,.55)'); gr.addColorStop(1,'rgba(255,255,255,0)'); g.fillStyle=gr; g.fillRect(0,0,64,64);});
  }
  // rings of the room (floors, steps, walls, the roof) built as bands around the centre and collected into one geometry
  function Bands(T){
    var P=[],N=[],U=[],I=[];
    return {
      band:function(r0,y0,r1,y1,seg,ur){
        var dr=r1-r0, dy=y1-y0, nr=-dy, ny=dr, L=Math.hypot(nr,ny)||1, b=P.length/3; nr/=L; ny/=L;
        for(var i=0;i<=seg;i++){var a=Math.PI*2*i/seg, c=Math.cos(a), s=Math.sin(a), u=i/seg*ur;
          P.push(r0*c,y0,r0*s, r1*c,y1,r1*s); N.push(nr*c,ny,nr*s, nr*c,ny,nr*s); U.push(u,0, u,1);}
        for(i=0;i<seg;i++){var p=b+i*2; I.push(p,p+2,p+1, p+1,p+2,p+3);}
      },
      geo:function(){var g=new T.BufferGeometry();
        g.setAttribute('position',new T.Float32BufferAttribute(P,3)); g.setAttribute('normal',new T.Float32BufferAttribute(N,3));
        g.setAttribute('uv',new T.Float32BufferAttribute(U,2)); g.setIndex(I); g.computeBoundingSphere(); return g;}
    };
  }
  function merge(T,list){   // several geometries, each already moved into place, as one
    var P=[],N=[],U=[];
    list.forEach(function(g){g=g.index?g.toNonIndexed():g;
      var p=g.attributes.position.array,n=g.attributes.normal.array,u=g.attributes.uv?g.attributes.uv.array:null;
      for(var i=0;i<p.length/3;i++){P.push(p[i*3],p[i*3+1],p[i*3+2]); N.push(n[i*3],n[i*3+1],n[i*3+2]); U.push(u?u[i*2]:0,u?u[i*2+1]:0);}});
    var g=new T.BufferGeometry(); g.setAttribute('position',new T.Float32BufferAttribute(P,3));
    g.setAttribute('normal',new T.Float32BufferAttribute(N,3)); g.setAttribute('uv',new T.Float32BufferAttribute(U,2)); return g;
  }
  function noRay(m){m.raycast=function(){};return m;}   // glow and light: the battle camera may pass through them

  /* The Ferrox Relay Tower arena, from Book 1's Hank Briggs chapter and the game's Keeper Room: a great round room inside
     the tower's base with a ringing metal floor and a glowing battle ring, a dented arena wall with a railing, metal stands
     climbing the walls on every side packed with miners, train drivers, junk market kids and old folks who stamp in time,
     the kids' GO ROOK! (AND KIT!!!) sign near the top, the tower's riveted star-seed shell plates glowing pearly under the
     rust, copper pipes and humming cyan relay lines, iron rafters with hanging lamps and drifting dust, and the great
     blue crystal's light falling from the top of the tower. Local +Z points from the player's side to the Keeper's. */
  function relayArena(T){
    var Gp=new T.Group(); Gp.name='relayTowerArena';
    var low=!!window.__PHONE; try{low=low||localStorage.getItem('sp_q')==='2';}catch(e){}
    var r=rng(29), anim=[], TAU=Math.PI*2, o=new T.Object3D(), col=new T.Color(), i, k, q;
    var FL=14, WALL=1.3, T0=15, TD=.82, TR=.6, TIERS=9, SH=23, TOP=30, SHAFT=7;   // floor radius, wall height, first tier, tier depth and rise, tiers, shell radius, wall top, shaft radius
    var topR=T0+TIERS*TD, topY=WALL+TIERS*TR, BACK=topY+1.2;
    function add(m){Gp.add(m); return m;}
    function glowMat(hex,kk,extra){var c=new T.Color(hex).multiplyScalar(kk||1), op={color:c,toneMapped:false,fog:false};for(var p in extra)op[p]=extra[p];return new T.MeshBasicMaterial(op);}
    var dot=ctex(T,glowDot(),1,1);
    var copper=new T.MeshStandardMaterial({color:'#c07a3e',roughness:.36,metalness:.65});
    var iron=new T.MeshStandardMaterial({color:'#3b3532',roughness:.7,metalness:.4});
    var steel=new T.MeshStandardMaterial({color:'#a49c94',map:ctex(T,plates(256,2,104,.6,7,14),1,1),roughness:.62,metalness:.25});

    // the floor: big riveted plates (about 2 m) that ring like a drum when the crowd stamps
    var floor=add(new T.Mesh(new T.CircleGeometry(FL+.25,96),new T.MeshStandardMaterial({map:ctex(T,plates(1024,4,104,.28,11,60),3.6,3.6),roughness:.58,metalness:.3,color:'#b8b0a8'})));
    floor.rotation.x=-Math.PI/2; floor.receiveShadow=true;
    var hz=cvs(256,64,function(g,W,Hh){var rr=rng(3);g.fillStyle='#1c1612';g.fillRect(0,0,W,Hh);g.fillStyle='#e8b52e';
      for(var j=-1;j<5;j++){g.beginPath();g.moveTo(j*64,0);g.lineTo(j*64+32,0);g.lineTo(j*64+32+Hh,Hh);g.lineTo(j*64+Hh,Hh);g.closePath();g.fill();}
      for(j=0;j<30;j++)blob(g,W,Hh,rr()*W,rr()*Hh,4+rr()*10,'rgba(120,60,20,.45)','rgba(120,60,20,0)');});
    var B=Bands(T); B.band(FL-.95,.012,FL+.25,.012,128,20);                               // hazard stripes round the foot of the wall
    add(new T.Mesh(B.geo(),new T.MeshStandardMaterial({map:ctex(T,hz,1,1),roughness:.6,polygonOffset:true,polygonOffsetFactor:-2})));
    // the battle ring (sized to each battle) with its soft glow, the centre line, and the centre mark with the tower's swirl
    var ringG=new T.Group(); add(ringG);
    B=Bands(T); B.band(.965,.02,1.035,.02,128,1);
    ringG.add(noRay(new T.Mesh(B.geo(),glowMat('#62dcff',.95,{polygonOffset:true,polygonOffsetFactor:-3}))));
    var soft=cvs(8,64,function(g,W,Hh){var gr=g.createLinearGradient(0,0,0,Hh);gr.addColorStop(0,'#000');gr.addColorStop(.5,'#fff');gr.addColorStop(1,'#000');g.fillStyle=gr;g.fillRect(0,0,W,Hh);});
    B=Bands(T); B.band(.86,.016,1.14,.016,128,1);
    ringG.add(noRay(new T.Mesh(B.geo(),glowMat('#2a8fd8',1,{map:ctex(T,soft,1,1,false),transparent:true,opacity:.3,blending:T.AdditiveBlending,depthWrite:false}))));
    var mark=cvs(512,512,function(g,W){var c=W/2;g.strokeStyle='#fff';g.lineCap='round';
      g.lineWidth=7;g.beginPath();g.arc(c,c,236,0,TAU);g.stroke(); g.lineWidth=4;g.beginPath();g.arc(c,c,200,0,TAU);g.stroke();
      for(var j=0;j<24;j++){var a=j/24*TAU;g.beginPath();g.moveTo(c+Math.cos(a)*200,c+Math.sin(a)*200);g.lineTo(c+Math.cos(a)*228,c+Math.sin(a)*228);g.stroke();}
      g.lineWidth=6;for(var s=0;s<3;s++){g.beginPath();for(var a2=0;a2<9;a2+=.1){var qq=150*(1-a2/10.5),X=c+Math.cos(a2+s*2.094)*qq,Y=c+Math.sin(a2+s*2.094)*qq;a2?g.lineTo(X,Y):g.moveTo(X,Y);}g.stroke();}});
    var mk=add(noRay(new T.Mesh(new T.PlaneGeometry(4.6,4.6),glowMat('#4fc4f0',1.1,{map:ctex(T,mark,1,1),transparent:true,opacity:.45,blending:T.AdditiveBlending,depthWrite:false}))));
    mk.rotation.x=-Math.PI/2; mk.position.y=.024;
    var line=add(noRay(new T.Mesh(new T.PlaneGeometry(FL*2-2.2,.07),glowMat('#62dcff',.9,{transparent:true,opacity:.4,depthWrite:false}))));
    line.rotation.x=-Math.PI/2; line.position.y=.022;

    // the arena wall (dented plates, a rust-orange cap), the walkway behind it and the railing on top
    var wallC=cvs(1024,128,function(g,W,Hh){var rr=rng(5);g.fillStyle='#1a1512';g.fillRect(0,0,W,Hh);
      for(var j=0;j<8;j++){var x=j*128,t=74+rr()*18|0;g.fillStyle='rgb('+t+','+(t-6)+','+(t-10)+')';g.fillRect(x+2,10,124,Hh-14);
        g.fillStyle='rgba(255,240,220,.12)';g.fillRect(x+2,10,124,2);for(var m=0;m<5;m++){rivet(g,x+12+m*26,18,3);rivet(g,x+12+m*26,Hh-12,3);}
        if(rr()<.6){var dx=x+30+rr()*60,dy=40+rr()*40;blob(g,W,Hh,dx,dy,16+rr()*10,'rgba(0,0,0,.45)','rgba(0,0,0,0)');g.strokeStyle='rgba(255,240,220,.18)';g.lineWidth=2;g.beginPath();g.arc(dx-3,dy-3,14,3.6,5.4);g.stroke();}}
      g.fillStyle='#b5541c';g.fillRect(0,0,W,9);g.fillStyle='rgba(0,0,0,.4)';g.fillRect(0,8,W,2);
      for(j=0;j<40;j++)blob(g,W,Hh,rr()*W,rr()*Hh,8+rr()*30,'rgba(140,60,20,.35)','rgba(140,60,20,0)');});
    B=Bands(T); B.band(FL+.25,0,FL+.25,WALL,128,14);
    add(new T.Mesh(B.geo(),new T.MeshStandardMaterial({map:ctex(T,wallC,1,1),roughness:.6,metalness:.35})));
    // a relay line set into the arena wall, with pulses of signal running round the room
    var pulse=cvs(256,16,function(g,W,Hh){g.fillStyle='#06141a';g.fillRect(0,0,W,Hh);
      var gr=g.createLinearGradient(0,0,W,0);gr.addColorStop(0,'rgba(80,200,255,0)');gr.addColorStop(.55,'rgba(80,200,255,.9)');gr.addColorStop(.62,'rgba(220,250,255,1)');gr.addColorStop(.66,'rgba(80,200,255,0)');
      g.fillStyle=gr;g.fillRect(0,3,W,Hh-6);g.fillStyle='rgba(80,200,255,.35)';g.fillRect(0,6,W,Hh-12);});
    var pulseT=ctex(T,pulse,1,1,false);
    B=Bands(T); B.band(FL+.23,.74,FL+.23,.86,128,36);
    add(noRay(new T.Mesh(B.geo(),glowMat('#ffffff',1,{map:pulseT,polygonOffset:true,polygonOffsetFactor:-2}))));
    anim.push(function(t,dt){pulseT.offset.x-=dt*.5;});
    var tread=Bands(T), riser=Bands(T), nose=Bands(T);
    tread.band(FL+.25,WALL,T0,WALL,128,40);
    var posts=Math.round(TAU*(FL+.35)/1.5), pi=add(new T.InstancedMesh(new T.CylinderGeometry(.035,.04,1.05,6),iron,posts));
    for(i=0;i<posts;i++){var a=i/posts*TAU;o.position.set(Math.cos(a)*(FL+.35),WALL+.525,Math.sin(a)*(FL+.35));o.updateMatrix();pi.setMatrixAt(i,o.matrix);}
    [WALL+1.02,WALL+.55].forEach(function(y){var t=add(new T.Mesh(new T.TorusGeometry(FL+.35,.045,5,160),copper));t.rotation.x=Math.PI/2;t.position.y=y;});

    // the stands: metal steps climbing toward the walls, a hazard-yellow nose on every step, aisles with half steps
    for(k=0;k<TIERS;k++){var rk=T0+k*TD, yk=WALL+k*TR;
      riser.band(rk,yk,rk,yk+TR,128,Math.round(TAU*rk/2.2));
      tread.band(rk,yk+TR,rk+TD,yk+TR,128,Math.round(TAU*rk/2.2));
      nose.band(rk-.004,yk+TR+.004,rk+.07,yk+TR+.004,128,1);}
    riser.band(topR,topY,topR,BACK,128,60); tread.band(topR,BACK,SH,BACK,128,60);
    add(new T.Mesh(tread.geo(),new T.MeshStandardMaterial({map:ctex(T,plates(256,2,96,.6,13,14),1,1),color:'#a8a098',roughness:.6,metalness:.3})));
    add(new T.Mesh(riser.geo(),new T.MeshStandardMaterial({map:ctex(T,plates(256,1,78,0,17,10),1,1),color:'#8a8078',roughness:.65,metalness:.3})));
    add(new T.Mesh(nose.geo(),new T.MeshStandardMaterial({color:'#d9a52a',roughness:.55,polygonOffset:true,polygonOffsetFactor:-2})));
    var AISLE=8, aisleA=function(j){return j/AISLE*TAU+TAU/16;};
    var inAisle=function(a){for(var j=0;j<AISLE;j++){var d=Math.abs(((a-aisleA(j))%TAU+TAU+Math.PI)%TAU-Math.PI);if(d<.045)return true;}return false;};
    var steps=add(new T.InstancedMesh(new T.BoxGeometry(1.05,TR/2,TD/2),steel,AISLE*TIERS)), si=0;
    for(q=0;q<AISLE;q++)for(k=0;k<TIERS;k++){var aa=aisleA(q), rs=T0+k*TD+TD*.25;
      o.position.set(Math.cos(aa)*rs,WALL+(k+1)*TR+TR/4,Math.sin(aa)*rs);o.rotation.set(0,Math.PI/2-aa,0);o.updateMatrix();steps.setMatrixAt(si++,o.matrix);}
    o.rotation.set(0,0,0);

    // the crowd: miners in hard hats with headlamps, train drivers in caps, kids, old folks; they stamp in time
    var bodyG=new T.CapsuleGeometry(.17,.72,2,7); bodyG.translate(0,.62,0);
    var headG=new T.SphereGeometry(.135,7,5); headG.translate(0,1.33,0);
    var dome=new T.SphereGeometry(.152,7,3,0,TAU,0,Math.PI/2); dome.translate(0,1.37,0);
    var brim=new T.CylinderGeometry(.2,.2,.025,8); brim.translate(0,1.375,0);
    var hatG=merge(T,[dome.clone(),brim]), hairG=dome;
    var armL=new T.BoxGeometry(.085,.5,.085); armL.translate(0,.25,0); armL.rotateZ(.42); armL.translate(-.17,1.08,0);
    var armR=new T.BoxGeometry(.085,.5,.085); armR.translate(0,.25,0); armR.rotateZ(-.42); armR.translate(.17,1.08,0);
    var armG=merge(T,[armL,armR]);
    var CL=['#b5541c','#c8683a','#4a9a92','#2f6f73','#5a6f8f','#3b4a63','#8f949a','#d8d0c0','#a8483a','#c8a040','#6a5a4a','#2e2a28','#7a4a2a','#4f6a3a','#2c4a6e'];
    var SK=['#f1c9a5','#e0ac83','#c68e63','#a5714b','#7d5235','#5c3a24','#f5d2b8'];
    var HH=['#f2c230','#f2c230','#e0782a','#ece6d8','#d84a2a'], CAP=['#1f2a44','#2b2b2b','#3a2a5a','#b5541c','#4a9a92'], HAIR=['#2a1d14','#5a3a22','#8a5a2a','#c9c2b8','#1a1412','#d8d4cc'];
    var seats=[], fill=low?.42:.8;
    var nearSign=function(a){return Math.abs(Math.sin(a))<.14;};   // the kids sit in the front rows on both sides, under their sign
    for(k=0;k<TIERS;k++){var rc=T0+k*TD+TD*.55, yc=WALL+(k+1)*TR, n=Math.floor(TAU*rc/.92);
      for(i=0;i<n;i++){var sa=(i+(k%2)*.5)/n*TAU; if(inAisle(sa)||r()>fill)continue;
        var kid=(k<=2&&nearSign(sa))||r()<.12;
        seats.push({a:sa,r:rc+(r()-.5)*.12,y:yc,s:kid?.72+r()*.08:.92+r()*.16});}}
    var NP=seats.length, zero=new T.Matrix4().makeScale(0,0,0);
    var crowd=[bodyG,headG,hatG,hairG,armG].map(function(gg,j){var m=add(new T.InstancedMesh(gg,new T.MeshStandardMaterial({roughness:[.85,.7,.5,.9,.85][j],metalness:j===2?.1:0}),NP));
      m.instanceMatrix.setUsage(T.DynamicDrawUsage); return m;});
    var lampP=[], lampIdx=[], baseY=new Float32Array(NP), ph=new Float32Array(NP), amp=new Float32Array(NP);
    seats.forEach(function(p,j){
      o.position.set(Math.cos(p.a)*p.r,p.y,Math.sin(p.a)*p.r); o.rotation.set(0,Math.atan2(-o.position.x,-o.position.z),0); o.scale.setScalar(p.s); o.updateMatrix();
      baseY[j]=p.y; ph[j]=r()*.9; amp[j]=.07+r()*.04;
      var shirt=CL[(r()*CL.length)|0], h=r();
      crowd[0].setMatrixAt(j,o.matrix); crowd[0].setColorAt(j,col.set(shirt));
      crowd[1].setMatrixAt(j,o.matrix); crowd[1].setColorAt(j,col.set(SK[(r()*SK.length)|0]));
      if(h<.6){crowd[2].setMatrixAt(j,o.matrix); crowd[2].setColorAt(j,col.set(h<.42?HH[(r()*HH.length)|0]:CAP[(r()*CAP.length)|0])); crowd[3].setMatrixAt(j,zero);
        if(h<.42){var f=new T.Vector3(0,1.42*p.s,.16*p.s).applyAxisAngle(new T.Vector3(0,1,0),o.rotation.y); lampP.push(o.position.x+f.x,p.y+f.y,o.position.z+f.z); lampIdx.push(j);}}   // miner: hard hat and headlamp
      else {crowd[3].setMatrixAt(j,o.matrix); crowd[3].setColorAt(j,col.set(HAIR[(r()*HAIR.length)|0])); crowd[2].setMatrixAt(j,zero);}
      if(r()<.38){crowd[4].setMatrixAt(j,o.matrix); crowd[4].setColorAt(j,col.set(shirt));} else crowd[4].setMatrixAt(j,zero);
    });
    crowd.forEach(function(m){if(!m.instanceColor)m.setColorAt(0,col.set('#888'));});
    o.scale.setScalar(1); o.rotation.set(0,0,0);
    var lampGeo=new T.BufferGeometry(); lampGeo.setAttribute('position',new T.Float32BufferAttribute(lampP,3));
    add(new T.Points(lampGeo,new T.PointsMaterial({map:dot,color:new T.Color('#fff2c0').multiplyScalar(1.6),size:.22,transparent:true,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false})));
    var lampBase=lampP.filter(function(v,j){return j%3===1;});
    anim.push(function(t){                                   // stamp, stamp, stamp
      var beat=t*5.6, j, m, y;
      for(j=0;j<NP;j++){y=baseY[j]+Math.max(0,Math.sin(beat+ph[j]))*amp[j]; for(m=0;m<5;m++)crowd[m].instanceMatrix.array[j*16+13]=y;}
      for(m=0;m<5;m++)crowd[m].instanceMatrix.needsUpdate=true;
      var lp=lampGeo.attributes.position.array;
      for(j=0;j<lampIdx.length;j++){var x=lampIdx[j];lp[j*3+1]=lampBase[j]+Math.max(0,Math.sin(beat+ph[x]))*amp[x];}
      lampGeo.attributes.position.needsUpdate=true;
    });
    // the junk market kids' hand-painted sign, held up over the front rows on both sides, behind the battle where the camera looks
    var signC=cvs(512,160,function(g,W,Hh){var rr=rng(9);g.fillStyle='#efe6d2';g.fillRect(0,0,W,Hh);
      for(var j=0;j<40;j++){g.fillStyle='rgba(150,120,80,'+(rr()*.08).toFixed(2)+')';g.fillRect(rr()*W,rr()*Hh,30,3);}
      g.save();g.translate(W/2,Hh/2+4);g.rotate(-.03);g.textAlign='center';g.textBaseline='middle';
      g.font='900 62px "Comic Sans MS","Chalkboard SE","Trebuchet MS",sans-serif';g.lineWidth=6;g.strokeStyle='#1a2a5a';g.fillStyle='#d8382a';
      g.strokeText('GO ROOK!',-6,-26);g.fillText('GO ROOK!',-6,-26);
      g.font='900 40px "Comic Sans MS","Chalkboard SE","Trebuchet MS",sans-serif';g.fillStyle='#2a5aa8';
      g.fillText('(AND KIT!!!)',18,36);g.restore();});
    var signM=new T.MeshStandardMaterial({map:ctex(T,signC,1,1),color:0xbbbbbb,roughness:.9,side:T.DoubleSide}), signs=[];
    [0,Math.PI].forEach(function(a){var hold=add(new T.Group()), rs=T0+TD*1.55-.1;
      hold.position.set(Math.cos(a)*rs,WALL+2*TR+1.75,Math.sin(a)*rs); hold.lookAt(0,hold.position.y-1.2,0);
      var sg=new T.Mesh(new T.PlaneGeometry(4.2,1.31),signM); hold.add(sg); signs.push(sg);
      [-1.6,1.6].forEach(function(x){var st=new T.Mesh(new T.CylinderGeometry(.03,.03,1.3,5),iron); st.position.set(x,-.9,-.02); hold.add(st);});});
    anim.push(function(t){signs.forEach(function(s,j){s.position.y=Math.max(0,Math.sin(t*5.6+j))*.07; s.rotation.z=Math.sin(t*1.7+j)*.04;});});

    // the tower's shell: curved star-seed plates, pearly under the rust
    var shellB=Bands(T); shellB.band(SH,BACK,SH,TOP,96,10);
    add(new T.Mesh(shellB.geo(),new T.MeshStandardMaterial({map:ctex(T,shellCanvas(41),1,1),emissiveMap:ctex(T,shellGlow(43),1,1),emissive:new T.Color('#9fd8ff'),emissiveIntensity:.55,roughness:.45,metalness:.15,color:'#d8d2ca'})));
    // copper pipes round the walls, and the humming cyan relay lines running up into the dark
    [BACK+.55,BACK+.85,16,24].forEach(function(y,j){var t=add(new T.Mesh(new T.TorusGeometry(SH-.25-(j%2)*.1,.13,6,160),copper));t.rotation.x=Math.PI/2;t.position.y=y;});
    var NC=12, flow=cvs(32,256,function(g,W,Hh){g.fillStyle='#000';g.fillRect(0,0,W,Hh);
      var gr=g.createLinearGradient(0,0,W,0);gr.addColorStop(0,'rgba(0,0,0,0)');gr.addColorStop(.5,'rgba(110,170,200,1)');gr.addColorStop(1,'rgba(0,0,0,0)');g.fillStyle=gr;g.fillRect(0,0,W,Hh);
      g.globalCompositeOperation='lighter';
      for(var j=0;j<5;j++){var y=j*Hh/5+10,pg=g.createLinearGradient(0,y,0,y+34);pg.addColorStop(0,'rgba(255,255,255,0)');pg.addColorStop(.5,'rgba(255,255,255,1)');pg.addColorStop(1,'rgba(255,255,255,0)');g.fillStyle=pg;g.fillRect(W*.25,y,W*.5,34);}});
    var flowT=ctex(T,flow,1,5,false), relayM=glowMat('#3fc8ff',1.8,{map:flowT,transparent:true,blending:T.AdditiveBlending,depthWrite:false});
    var PH=TOP-BACK, pipes=add(new T.InstancedMesh(new T.CylinderGeometry(.11,.11,PH,7),copper,NC*2)), boxes=add(new T.InstancedMesh(new T.BoxGeometry(1.7,1.9,.8),iron,NC));
    var screenC=cvs(128,128,function(g,W){g.fillStyle='#02121a';g.fillRect(0,0,W,W);g.strokeStyle='rgba(110,230,255,.9)';g.lineWidth=2;
      for(var j=0;j<5;j++){g.beginPath();for(var x=0;x<=W;x+=4){var y=18+j*22+Math.sin(x*.12+j*1.7)*7*(j%2?1:.5);x?g.lineTo(x,y):g.moveTo(x,y);}g.stroke();}
      g.fillStyle='rgba(255,190,90,.95)';for(j=0;j<4;j++){g.beginPath();g.arc(16+j*32,118,5,0,6.283);g.fill();}});
    var screens=add(new T.InstancedMesh(new T.PlaneGeometry(1.25,1.05),glowMat('#ffffff',1.4,{map:ctex(T,screenC,1,1)}),NC));
    for(q=0;q<NC;q++){var ca=q/NC*TAU+TAU/24;
      var cl=add(noRay(new T.Mesh(new T.PlaneGeometry(.34,TOP-BACK-1.5),relayM))); cl.position.set(Math.cos(ca)*(SH-.08),(BACK+1+TOP-.5)/2,Math.sin(ca)*(SH-.08)); cl.lookAt(0,cl.position.y,0);
      [-.42,.42].forEach(function(d,s){var pa=ca+d/SH;o.position.set(Math.cos(pa)*(SH-.2),BACK+PH/2,Math.sin(pa)*(SH-.2));o.rotation.set(0,0,0);o.updateMatrix();pipes.setMatrixAt(q*2+s,o.matrix);});
      o.position.set(Math.cos(ca)*(SH-.55),BACK+.95,Math.sin(ca)*(SH-.55)); o.rotation.set(0,Math.atan2(-o.position.x,-o.position.z),0); o.updateMatrix(); boxes.setMatrixAt(q,o.matrix);
      o.position.set(Math.cos(ca)*(SH-.97),BACK+1.05,Math.sin(ca)*(SH-.97)); o.updateMatrix(); screens.setMatrixAt(q,o.matrix);}
    o.rotation.set(0,0,0);
    anim.push(function(t,dt){flowT.offset.y-=dt*.35;});

    // pennants strung between the relay lines
    var flagG=new T.BufferGeometry(); flagG.setAttribute('position',new T.Float32BufferAttribute([-.22,0,0, .22,0,0, 0,-.5,0],3)); flagG.computeVertexNormals();
    var FPS=14, flags=add(new T.InstancedMesh(flagG,new T.MeshStandardMaterial({roughness:.8,side:T.DoubleSide}),NC*FPS)), FC=['#b5541c','#4a9a92','#e8b52e','#d8d0c0'];
    for(q=0;q<NC;q++)for(i=0;i<FPS;i++){var u=(i+.5)/FPS, fa=(q+u)/NC*TAU+TAU/24, fy=BACK+4.4-Math.sin(u*Math.PI)*1.3;
      o.position.set(Math.cos(fa)*(SH-.5),fy,Math.sin(fa)*(SH-.5)); o.rotation.set(0,Math.atan2(-o.position.x,-o.position.z),0); o.updateMatrix();
      flags.setMatrixAt(q*FPS+i,o.matrix); flags.setColorAt(q*FPS+i,col.set(FC[i%4]));}
    o.rotation.set(0,0,0);

    // iron rafters under the roof, from the top of the wall up to the shaft
    var RY0=TOP-.4, RY1=TOP+9.6, NB=16;
    var raf=function(a,t){var rr=SH-.3+(SHAFT+.2-(SH-.3))*t;return new T.Vector3(Math.cos(a)*rr,RY0+(RY1-RY0)*t,Math.sin(a)*rr);};
    var beams=add(new T.InstancedMesh(new T.BoxGeometry(.42,.7,1),iron,NB)), braces=add(new T.InstancedMesh(new T.BoxGeometry(.14,.14,1),iron,NB*2));
    var span=function(m,idx,p0,p1){o.position.copy(p0).add(p1).multiplyScalar(.5);o.scale.set(1,1,p0.distanceTo(p1));o.lookAt(p1);o.updateMatrix();m.setMatrixAt(idx,o.matrix);o.scale.setScalar(1);};
    for(q=0;q<NB;q++){var b0=q/NB*TAU, b1=(q+1)/NB*TAU; span(beams,q,raf(b0,0),raf(b0,1)); span(braces,q*2,raf(b0,.12),raf(b1,.55)); span(braces,q*2+1,raf(b1,.12),raf(b0,.55));}
    o.rotation.set(0,0,0);
    [0,.5,1].forEach(function(t,j){var p=raf(0,t), tt=add(new T.Mesh(new T.TorusGeometry(Math.hypot(p.x,p.z),[.32,.24,.34][j],6,128),iron)); tt.rotation.x=Math.PI/2; tt.position.y=p.y;});
    var roof=Bands(T); roof.band(SH,TOP,SHAFT,TOP+10,96,10); roof.band(SHAFT,TOP+10,SHAFT,75,48,4); roof.band(SHAFT,75,0,75.01,48,1);   // the roof up to the shaft, the shaft, and its top
    add(new T.Mesh(roof.geo(),new T.MeshStandardMaterial({color:'#2a2420',map:ctex(T,plates(256,2,70,0,23,20),1,1),roughness:.8,metalness:.3,side:T.DoubleSide})));
    // amber cage lamps on the railing, and lamps hanging on chains from the rafters
    var NL=10, NH=12, halo=[];
    var cage=add(new T.InstancedMesh(new T.SphereGeometry(.13,8,6),glowMat('#ffb050',2.6),NL+NH)), chains=add(new T.InstancedMesh(new T.CylinderGeometry(.025,.025,1,4),iron,NH)), shades=add(new T.InstancedMesh(new T.CylinderGeometry(.18,.42,.32,10,1,true),iron,NH));
    for(q=0;q<NL;q++){var la=q/NL*TAU+TAU/40; o.position.set(Math.cos(la)*(FL+.35),WALL+1.18,Math.sin(la)*(FL+.35)); o.updateMatrix(); cage.setMatrixAt(q,o.matrix); halo.push(o.position.x,o.position.y,o.position.z);}
    for(q=0;q<NH;q++){var ha=q/NH*TAU+TAU/24, hr=12.5, hy=14.2+(q%3)*1.4, top=RY0+(RY1-RY0)*(SH-.3-hr)/(SH-.3-SHAFT-.2);
      o.position.set(Math.cos(ha)*hr,hy,Math.sin(ha)*hr); o.updateMatrix(); cage.setMatrixAt(NL+q,o.matrix); halo.push(o.position.x,hy-.05,o.position.z);
      o.position.y=hy+.12; o.updateMatrix(); shades.setMatrixAt(q,o.matrix);
      o.position.y=(hy+.28+top)/2; o.scale.set(1,top-hy-.28,1); o.updateMatrix(); chains.setMatrixAt(q,o.matrix); o.scale.setScalar(1);}
    var haloG=new T.BufferGeometry(); haloG.setAttribute('position',new T.Float32BufferAttribute(halo,3));
    add(new T.Points(haloG,new T.PointsMaterial({map:dot,color:new T.Color('#ff9a3c').multiplyScalar(.9),size:2.6,transparent:true,opacity:.75,blending:T.AdditiveBlending,depthWrite:false,toneMapped:false})));
    // the great blue crystal at the very top of the tower, and its light falling all the way down
    var cr=add(noRay(new T.Mesh(new T.OctahedronGeometry(2.4,0),glowMat('#7cc8ff',2.6)))); cr.scale.set(1,2.3,1); cr.position.y=66;
    var shaftC=cvs(8,256,function(g,W,Hh){var gr=g.createLinearGradient(0,Hh,0,0);gr.addColorStop(0,'#000');gr.addColorStop(.12,'#282828');gr.addColorStop(.5,'#969696');gr.addColorStop(.9,'#fff');gr.addColorStop(1,'#fff');g.fillStyle=gr;g.fillRect(0,0,W,Hh);});
    B=Bands(T); B.band(8.8,5.2,4.6,64,64,1);
    add(noRay(new T.Mesh(B.geo(),new T.MeshBasicMaterial({map:ctex(T,shaftC,1,1,false),color:new T.Color('#3d8fff'),transparent:true,opacity:.2,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false,toneMapped:false}))));
    // dust drifting down from the rafters through the light
    var ND=low?0:320;
    if(ND){var dp=new Float32Array(ND*3);for(i=0;i<ND;i++){var da=r()*TAU,dr=Math.sqrt(r())*11;dp[i*3]=Math.cos(da)*dr;dp[i*3+1]=2+r()*24;dp[i*3+2]=Math.sin(da)*dr;}
      var dg=new T.BufferGeometry(); dg.setAttribute('position',new T.BufferAttribute(dp,3));
      add(new T.Points(dg,new T.PointsMaterial({map:dot,color:'#ffe2b0',size:.09,transparent:true,opacity:.6,blending:T.AdditiveBlending,depthWrite:false})));
      anim.push(function(t,dt){for(var j=0;j<ND;j++){var y=dp[j*3+1]-dt*(.12+(j%5)*.03);if(y<1.2)y=26;dp[j*3+1]=y;dp[j*3]+=Math.sin(t*.5+j)*dt*.04;}dg.attributes.position.needsUpdate=true;});}
    // light: blue from the crystal above, warm from the lamps; a soft fill so the stands read
    var blue=new T.PointLight(0x6ab8ff,900,70,1.6), warm=new T.PointLight(0xffa850,320,34,1.6);
    blue.position.set(0,26,0); warm.position.set(0,9,0); Gp.add(blue); Gp.add(warm);
    var hemi=new T.HemisphereLight(0xffe2c0,0x2a1d16,1.15);
    Gp.traverse(function(c){c.userData.__bstage=1; if(c.isMesh||c.isPoints)c.frustumCulled=false;});
    hemi.userData.__bstage=1;
    return {group:Gp,hemi:hemi,lights:[blue,warm],fog:new T.Fog(0x15100d,30,95),fogC:0x15100d,bg:new T.Color(0x0c0907),
      setRing:function(rr){ringG.scale.set(rr,1,rr);},
      tick:function(t,dt){for(var j=0;j<anim.length;j++)anim[j](t,dt);}};
  }
  var ARENAS=[{key:'ferroxRelay',match:function(N){return !!(N.tr&&/Hank Briggs/i.test(N.tr.name||''));},build:relayArena}];
  function arenaFor(N){for(var i=0;i<ARENAS.length;i++)if(ARENAS[i].match(N))return ARENAS[i];return null;}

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
        var ry=Math.atan2(N.wpos.x-N.rpos.x,N.wpos.z-N.rpos.z), ar=arenaFor(N);
        if(ar){
          // a Keeper's own arena: built once, then set level under this battle, its far side behind the Keeper
          var AK=cache['arena:'+ar.key]||(cache['arena:'+ar.key]=ar.build(T));
          AK.group.position.set(c0.x,py(c0.x,c0.z),c0.z);
          AK.group.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),n).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,1,0),ry));
          AK.setRing(Math.max(4.4,a.distanceTo(b)/2+1.8));
          scene.add(AK.group); scene.add(AK.hemi);
          var fog0=scene.fog, bg0=scene.background;
          scene.fog=AK.fog; scene.background=AK.bg;
          g.copy(AK.group.position);
          st={N:N,scene:scene,hide:hide,AK:AK,keep:keep,t:0,at:0,g:g,n:n.clone(),fog0:fog0,bg0:bg0};
          return;
        }
        var K=kit(T);
        // the floor is centred where the backdrop is, so it reaches the backdrop all the way round
        K.floor.position.set(c0.x,py(c0.x,c0.z),c0.z);
        K.floor.quaternion.setFromUnitVectors(new T.Vector3(0,0,1),n);
        var cy=K.floor.position.y;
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
        st={N:N,scene:scene,hide:hide,K:K,keep:keep,t:0,g:g,n:n.clone()};
      }catch(e){console.warn('battle stage',e);st=null;}
    },
    tick:function(dt){
      if(!st)return;
      if(st.AK){
        var AK=st.AK, sc0=st.scene;
        st.at+=dt; try{AK.tick(st.at,Math.min(dt,.1));}catch(e){}
        // the game's day and weather may change the fog and sky colour every frame: inside the tower it stays dark
        if(sc0.fog!==AK.fog){st.fog0=sc0.fog;sc0.fog=AK.fog;}
        AK.fog.color.setHex(AK.fogC); AK.fog.near=30; AK.fog.far=95;
        if(sc0.background!==AK.bg){st.bg0=sc0.background;sc0.background=AK.bg;}
        AK.bg.setHex(0x0c0907);
      }
      st.t+=dt; if(st.t<.5)return; st.t=0;
      // townsfolk, or a part of the town, that appeared after the battle started
      var sc=st.scene, npc=new Set();
      // the Keeper's next Alienmon is a new model: keep it
      [st.N.wG,st.N.mG].forEach(function(o){if(o&&!st.keep.has(o))o.traverse(function(c){st.keep.add(c);});});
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
      if(s.AK){
        s.scene.remove(s.AK.group); s.scene.remove(s.AK.hemi);
        if(s.scene.fog===s.AK.fog)s.scene.fog=s.fog0;
        if(s.scene.background===s.AK.bg)s.scene.background=s.bg0;
        return;
      }
      s.scene.remove(s.K.cyl);s.scene.remove(s.K.floor);
    }
  };
  // load this world's backdrop early, so the first battle doesn't wait for it
  var pre=0,iv=setInterval(function(){
    if(++pre>120){clearInterval(iv);return;}
    if(window.GAME&&window.GAME.T&&window.GAME.sc){clearInterval(iv);setTimeout(function(){try{kit(window.GAME.T);}catch(e){}},6000);}
  },1000);
})();
