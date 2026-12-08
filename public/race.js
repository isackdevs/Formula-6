// Race rendering and WASD/Space driving adapted from the supplied HTML; pit features removed.
const $=id=>document.getElementById(id),V3=THREE.Vector3,N=CL.n,Y0=CL.y[0];
const ren=new THREE.WebGLRenderer({canvas:$('c'),antialias:false,powerPreference:'high-performance'});ren.outputEncoding=THREE.sRGBEncoding;
const touchDisplay=matchMedia('(pointer:coarse)').matches;
const BASE=Math.min(devicePixelRatio,touchDisplay?1.05:1.25);
let rsc=touchDisplay?.95:1;const minScale=touchDisplay?.65:.8;
const sc=new THREE.Scene();sc.fog=new THREE.Fog(0xcfe6f2,500,4500);
const cam=new THREE.PerspectiveCamera(72,1,.3,5200);
const settings={weather:0,halo:true,volume:.7,difficulty:'normal',playerName:'YOU'};
let multiplayerConfig=null,peers=[],remoteMeshes=[],lastNetworkSend=0;
let haloMesh=null,haloMast=null,haloDetails=[],pausedFrom=null;
function rs(){ren.setPixelRatio(BASE*rsc);ren.setSize(innerWidth,innerHeight,false);cam.aspect=innerWidth/innerHeight;cam.updateProjectionMatrix()}addEventListener('resize',rs);rs();
sc.add(new THREE.HemisphereLight(0xcfe8ff,0x6a8a55,.9));const sun=new THREE.DirectionalLight(0xfff1d6,.8);sun.position.set(300,500,200);sc.add(sun);
const pts=CL.x.map((x,i)=>({x,z:CL.z[i]})),T=pts.map((p,i)=>{const a=pts[(i+1)%N],b=pts[(i-1+N)%N],dx=a.x-b.x,dz=a.z-b.z,l=Math.hypot(dx,dz);return[dx/l,dz/l]}),R=T.map(t=>[-t[1],t[0]]),ht=i=>Math.atan2(T[i][0],T[i][1]);
const CX=-19,CZ=-19,GY=78-Y0;
const GH=new Int16Array(Uint8Array.from(atob(CL.g),c=>c.charCodeAt(0)).buffer);
function hl(i,l){const f=Math.max(0,Math.min(69.999,(l+70)/2)),b=f|0,u=f-b;return 80+(GH[i*71+b]*(1-u)+GH[i*71+b+1]*u)/100}
const ai=new RaceAI(THREE,sc,CL,hl,Y0),npcRoster=ai.bots.slice();
/* sky, ground, hills, clouds */
const sky=(()=>{const g=new THREE.SphereGeometry(4500,16,12),cl=[],a=new THREE.Color(0xcfe6f2),b=new THREE.Color(0x3d8fd6),p=g.attributes.position;
for(let i=0;i<p.count;i++){const t=Math.pow(Math.max(0,p.getY(i)/4500),.6),c=a.clone().lerp(b,t);cl.push(c.r,c.g,c.b)}
g.setAttribute('color',new THREE.Float32BufferAttribute(cl,3));const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide,fog:false}));sc.add(m);return m})();
const grassT=(()=>{const c=document.createElement('canvas');c.width=c.height=128;const g=c.getContext('2d');g.fillStyle='#3f7d2c';g.fillRect(0,0,128,128);for(let i=0;i<700;i++){g.fillStyle=i%2?'#4a8c34':'#356b25';g.fillRect(Math.random()*128,Math.random()*128,2,2)}const t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(600,600);t.encoding=THREE.sRGBEncoding;return t})();
const gr=new THREE.Mesh(new THREE.PlaneGeometry(14000,14000),new THREE.MeshLambertMaterial({map:grassT}));gr.rotation.x=-Math.PI/2;gr.position.set(CX,GY,CZ);sc.add(gr);
for(let i=0;i<40;i++){const a=Math.random()*6.283,r=3000+Math.random()*1200,hh=200+Math.random()*350,m=new THREE.Mesh(new THREE.ConeGeometry(300+Math.random()*400,hh,8),new THREE.MeshLambertMaterial({color:0x2e6b41}));m.position.set(CX+Math.cos(a)*r,GY+hh/2-20,CZ+Math.sin(a)*r);sc.add(m)}
for(let i=0;i<28;i++){const m=new THREE.Mesh(new THREE.SphereGeometry(1,8,6),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.88,fog:false}));const a=Math.random()*6.283,r=Math.random()*3500;m.scale.set(120+Math.random()*160,25,80+Math.random()*80);m.position.set(CX+Math.cos(a)*r,350+Math.random()*250,CZ+Math.sin(a)*r);sc.add(m)}
/* model loading */
async function inflate(b64){const bin=atob(b64),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new Response(new Blob([u]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()}
const loadTex=uri=>new Promise(r=>{const t=new THREE.Texture(),im=new Image();t.flipY=false;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.encoding=THREE.sRGBEncoding;t.anisotropy=4;im.onload=()=>{t.image=im;t.needsUpdate=true;r(t)};im.onerror=()=>r(t);im.src=uri});
function mkGeo(ab,g){const P=new Int16Array(ab,g.o[0],g.n*3),U=new Int16Array(ab,g.o[1],g.n*2),I=g.i32?new Uint32Array(ab,g.o[2],g.t*3):new Uint16Array(ab,g.o[2],g.t*3),p=new Float32Array(g.n*3),u=new Float32Array(g.n*2);
for(let i=0;i<g.n;i++){for(let k=0;k<3;k++)p[i*3+k]=g.pm[k]+(P[i*3+k]+32768)*g.ps[k];for(let k=0;k<2;k++)u[i*2+k]=g.um[k]+(U[i*2+k]+32768)*g.us[k]}
const geo=new THREE.BufferGeometry();geo.setAttribute('position',new THREE.BufferAttribute(p,3));geo.setAttribute('uv',new THREE.BufferAttribute(u,2));geo.setIndex(new THREE.BufferAttribute(I,1));geo.computeVertexNormals();return geo}
// Split the centre mast and its small surrounding brackets from the detail
// material. Narrow bounds left floating fragments when Halo was switched off.
function splitHaloMast(geo,detail=false){
 const uv=geo.attributes.position,normal=geo.attributes.normal,tex=geo.attributes.uv,index=geo.index.array;
 const body=[],mast=[];
 for(let i=0;i<index.length;i+=3){
  const ids=[index[i],index[i+1],index[i+2]];
  const isMast=ids.some(j=>Math.abs(uv.getX(j))<(detail?.25:.22)&&uv.getZ(j)>(detail?.34:1.05)&&uv.getZ(j)<(detail?1.15:1.95)&&uv.getY(j)>(detail?.63:.60)&&uv.getY(j)<1.15);
  (isMast?mast:body).push(...ids);
 }
 if(!mast.length)return null;
 const accessory=new THREE.BufferGeometry();
 accessory.setAttribute('position',uv);accessory.setAttribute('normal',normal);accessory.setAttribute('uv',tex);
 accessory.setIndex(mast);geo.setIndex(body);
 return accessory;
}
// The Mercedes detail atlas contains a tiny, 32-triangle round cap at the
// driver's eye line. A rendered cockpit raycast (screen centre, Halo Off)
// hits this at 0.41 m; perspective makes it the black dot on the road. The
// broader mast crop starts farther forward and did not include this cap.
function splitHaloEyeCap(geo,strict=true){
 const p=geo.attributes.position,indices=geo.index.array,body=[],cap=[];
 for(let i=0;i<indices.length;i+=3){
  const ids=[indices[i],indices[i+1],indices[i+2]];
  const eye=ids.every(j=>Math.abs(p.getX(j))<.01&&p.getY(j)>.82&&p.getY(j)<.84&&p.getZ(j)>.505&&p.getZ(j)<.518);
  (eye?cap:body).push(...ids);
 }
 if(!cap.length||strict&&cap.length!==96)return null; // Full model: fail closed if it changes.
 const shell=new THREE.BufferGeometry();
 for(const [name,attribute] of Object.entries(geo.attributes))shell.setAttribute(name,attribute);
 shell.setIndex(cap);geo.setIndex(body);return shell;
}
// The film's Mercedes includes a separate, round driver-head shell in the
// paint atlas. Split the connected component, not a rectangular vertex crop:
// the neighbouring chassis shares the same texture and bounds.
function splitDriverHead(geo){
 const position=geo.attributes.position,index=geo.index.array;
 const parent=new Int32Array(position.count);for(let i=0;i<parent.length;i++)parent[i]=i;
 const find=i=>{while(parent[i]!==i){parent[i]=parent[parent[i]];i=parent[i]}return i};
 for(let i=0;i<index.length;i+=3){const root=find(index[i]);parent[find(index[i+1])]=root;parent[find(index[i+2])]=root}
 const components=new Map();
 for(let i=0;i<index.length;i+=3){
  const root=find(index[i]);let part=components.get(root);
  if(!part){part={count:0,min:[Infinity,Infinity,Infinity],max:[-Infinity,-Infinity,-Infinity]};components.set(root,part)}
  part.count++;
  for(let j=0;j<3;j++)for(let axis=0;axis<3;axis++){
   const v=position.array[index[i+j]*position.itemSize+axis];
   part.min[axis]=Math.min(part.min[axis],v);part.max[axis]=Math.max(part.max[axis],v);
  }
 }
 const head=[...components].find(([,part])=>part.count>50&&part.min[0]>-.18&&part.max[0]<.18&&
  part.min[1]>.74&&part.max[1]<1.05&&part.min[2]>-.56&&part.max[2]<-.18);
 if(!head)return null;
 const body=[],round=[];
 for(let i=0;i<index.length;i+=3)(find(index[i])===head[0]?round:body).push(index[i],index[i+1],index[i+2]);
 const shell=new THREE.BufferGeometry();
 for(const [name,attribute] of Object.entries(geo.attributes))shell.setAttribute(name,attribute);
 shell.setIndex(round);geo.setIndex(body);return shell;
}
function mat(m,tx,car){const o={color:new THREE.Color(m.c[0],m.c[1],m.c[2]),side:THREE.DoubleSide};if(m.i>=0)o.map=tx[m.i];
if(m.a){if(car){o.transparent=true;o.depthWrite=false;o.polygonOffset=true;o.polygonOffsetFactor=o.polygonOffsetUnits=-2}else o.alphaTest=.5}return new THREE.MeshLambertMaterial(o)}
/* live steering-wheel screen */
const lc=document.createElement('canvas');lc.width=512;lc.height=300;const lg=lc.getContext('2d'),lt=new THREE.CanvasTexture(lc);lt.flipY=false;lt.encoding=THREE.sRGBEncoding;
function fixLCD(geo){const p=geo.attributes.position,bb=new THREE.Box3().setFromBufferAttribute(p),u=geo.attributes.uv;for(let i=0;i<p.count;i++)u.setXY(i,(bb.max.x-p.getX(i))/(bb.max.x-bb.min.x),1-(p.getY(i)-bb.min.y)/(bb.max.y-bb.min.y))}
const car=new THREE.Group();car.rotation.order='YXZ';sc.add(car);const fw=[],wh=[];let sw=null,ready=false,carDecals=null;
(async()=>{
const [tb,cb]=await Promise.all([inflate(TB),inflate(CB)]),tx=await Promise.all(TM.imgs.map(loadTex)),cx=await Promise.all(CM.imgs.map(loadTex));
const lod=touchDisplay?await fetch('/race-car-lod.bin').then(r=>{if(!r.ok)throw Error('No mobile LOD');return r.arrayBuffer()}).then(b=>new Response(new Blob([b]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()).catch(()=>null):null;
const tg=new THREE.Group();tg.position.y=-Y0;sc.add(tg);
// The source model contains giant reversed/hovering sponsor billboards.
// Keep the circuit, kerbs and scenery, but omit detached gantry fixtures
// (atlas 1) and branded sign meshes that float in cockpit view.
// Include the small grandstand/trackside PETRONAS panels (69), which were
// missed by the first pass because their texture is earlier in the atlas.
const raceSignMaterials=new Set([1,15,16,17,40,45,47,51,69,75,76,79,80,81,82,83,84,85,98,104,109,114]);
for(const g of TM.groups){
 if(raceSignMaterials.has(g.m))continue;
 tg.add(new THREE.Mesh(mkGeo(tb,g),mat(TM.mats[g.m],tx)));
}
for(const [pi,p] of CM.parts.entries()){const g=new THREE.Group(),inn=new THREE.Group();g.position.set(p.o[0],p.o[1],p.o[2]);g.userData.partName=p.name;g.add(inn);
for(const [gi,gr] of p.groups.entries()){const m=CM.mats[gr.m],geo=mkGeo(cb,gr);let mt;if(m.n.indexOf('generics_lcd')==0){fixLCD(geo);mt=new THREE.MeshBasicMaterial({map:lt,side:THREE.DoubleSide})}else mt=mat(m,cx,1);const mesh=new THREE.Mesh(geo,mt);mesh.userData.lodKey=`${pi}:${gi}`;mesh.userData.materialName=m.n;inn.add(mesh);
if(p.name==='body'&&['generics.007','mercedes_carbon3.007','mercedes_carbon1.007'].includes(m.n)){
 // The carbon1 material also contains three tiny halo fasteners. Leaving
 // those in the body mesh makes them float alone when the arch is hidden.
 const bits=splitHaloMast(geo,true);
 if(bits){const part=new THREE.Mesh(bits,mt);part.userData.haloPart=true;part.userData.materialName=m.n;inn.add(part);haloDetails.push(part)}
}
if(p.name==='body'&&m.n==='mercedes_paint.007'){
 const head=splitDriverHead(geo);
 if(head){const part=new THREE.Mesh(head,mt);part.userData.haloPart=true;part.userData.materialName=m.n;part.userData.driverHead=true;inn.add(part);haloDetails.push(part)}
}
if(p.name==='body'&&m.n==='mercedes_detail.007'){
 const cap=splitHaloEyeCap(geo);
 if(cap){const part=new THREE.Mesh(cap,mt);part.userData.haloPart=true;part.userData.haloEyeCap=true;part.userData.materialName=m.n;inn.add(part);haloDetails.push(part)}
 const mast=splitHaloMast(geo);
 if(mast){haloMast=new THREE.Mesh(mast,mt);haloMast.userData.haloPart=true;inn.add(haloMast)}
}
if(p.name==='body'&&m.n==='mercedes_decals.005'){
 // This atlas crosses the cockpit near-plane: in first person its sponsorship
 // projects across the grandstand as giant, mirrored floating text.
 carDecals=mesh;mesh.visible=false;
}
if(p.name==='body'&&m.n==='mercedes_paint2.007'){haloMesh=mesh;mesh.userData.haloPart=true}}
car.add(g);if(p.name[0]=='w'){wh.push(inn);if(p.o[2]>0)fw.push(g)}if(p.name=='sw')sw=g}
ai.useMercedes(car,sc,touchDisplay,lod);
ready=true;applySettings();update(0);
// Keep the hidden iframe's GL textures unallocated during the aerial and grid.
// The host requests the first render while holding the last grid-video frame.
parent.postMessage({type:'race-ready'},location.origin)})();
/* minimap */
const mm=$('mini').getContext('2d'),bx=[Math.min(...CL.x),Math.max(...CL.x),Math.min(...CL.z),Math.max(...CL.z)];
const ms=Math.min(170/(bx[1]-bx[0]),100/(bx[3]-bx[2])),mx=x=>15+(bx[1]-x)*ms,mz=z=>15+(bx[3]-z)*ms,oc=document.createElement('canvas');oc.width=200;oc.height=130;
{const g=oc.getContext('2d');g.lineWidth=4;g.lineJoin='round';g.strokeStyle='#fff';g.beginPath();pts.forEach((p,i)=>i?g.lineTo(mx(p.x),mz(p.z)):g.moveTo(mx(p.x),mz(p.z)));g.closePath();g.stroke();g.fillStyle='#e10600';g.fillRect(mx(pts[0].x)-1,mz(pts[0].z)-6,3,12)}
/* audio: Mercedes engine loops + synthesised sfx */
let AC,mg,eg,ef,mute=false,rpmS=.45,lastG=1,litN=0,wasThr=0;const NZ={};let osc=null;
function initAudio(){try{AC=new(window.AudioContext||window.webkitAudioContext)();mg=AC.createGain();mg.gain.value=settings.volume;const cp=AC.createDynamicsCompressor();mg.connect(cp);cp.connect(AC.destination);
eg=AC.createGain();eg.gain.value=0;ef=AC.createBiquadFilter();ef.type='lowpass';ef.frequency.value=3000;ef.connect(eg);eg.connect(mg);
const nb=AC.createBuffer(1,AC.sampleRate*2,AC.sampleRate),d=nb.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;NZ.buf=nb;
const mkN=(n,t,f,q)=>{const s=AC.createBufferSource();s.buffer=nb;s.loop=true;const fl=AC.createBiquadFilter();fl.type=t;fl.frequency.value=f;fl.Q.value=q;const g=AC.createGain();g.gain.value=0;s.connect(fl);fl.connect(g);g.connect(mg);s.start();NZ[n]={s,fl,g}};
mkN('sq','bandpass',1900,6);mkN('rb','lowpass',170,.7);mkN('gv','lowpass',1100,.7);mkN('wd','lowpass',500,.5);
osc=AC.createOscillator();osc.type='sawtooth';osc.frequency.value=90;osc.connect(ef);osc.start();}catch(e){AC=null}}
const sm=(p,v)=>p.setTargetAtTime(v,AC.currentTime,.04);
function beep(f,d,vol){if(!AC)return;const o=AC.createOscillator(),g=AC.createGain();o.type='square';o.frequency.value=f;g.gain.setValueAtTime(vol,AC.currentTime);g.gain.exponentialRampToValueAtTime(.001,AC.currentTime+d);o.connect(g);g.connect(mg);o.start();o.stop(AC.currentTime+d)}
function burst(t,f,q,d,vol,dl){if(!AC||!NZ.buf)return;const s=AC.createBufferSource();s.buffer=NZ.buf;const fl=AC.createBiquadFilter();fl.type=t;fl.frequency.value=f;fl.Q.value=q;const g=AC.createGain(),t0=AC.currentTime+(dl||0);g.gain.setValueAtTime(vol,t0);g.gain.exponentialRampToValueAtTime(.001,t0+d);s.connect(fl);fl.connect(g);g.connect(mg);s.start(t0,Math.random());s.stop(t0+d)}
function chime(b){beep(880,.25,.15);setTimeout(()=>beep(b?1760:1320,.4,.15),140)}
function crackle(){for(let i=0;i<3+(Math.random()*3|0);i++)burst('lowpass',700+Math.random()*500,1,.06,.35,i*.07+Math.random()*.05)}
function audioUpdate(dt,thr,brk,rpm,g,yaw){if(!AC||!osc)return;const on=(state==='count'||state==='run')&&!mute;
rpmS+=((state==='run'?rpm:.45+(K.w||K.arrowup?.18:0))-rpmS)*Math.min(1,dt*12);
sm(osc.frequency,60+rpmS*rpmS*420+(on?tpv*30:0));
sm(eg.gain,on?.3+.55*tpv+.15*(K.w||K.arrowup?1:0):0);sm(ef.frequency,1500+5500*tpv);
if(g!==lastG){if(state==='run'&&g>lastG){burst('bandpass',2600,1.2,.1,.12);}lastG=g}
if(wasThr>.5&&!thr&&rpm>.8&&state==='run')crackle();wasThr=thr;
const sl=Math.abs(yaw)*v,sq=Math.max(Math.max(0,Math.min(1,(sl/26-.7)/.3)),brk>.5&&bpv>.85?Math.max(0,Math.min(1,(v-30)/40))*.6:0)*(v>8?1:0),onK=edge>0&&edge<2.8,onG=edge>=2.8;
sm(NZ.sq.g.gain,on?sq*.16:0);sm(NZ.sq.fl.frequency,1500+v*9);sm(NZ.rb.g.gain,on&&onK?Math.min(1,v/60)*.7:0);sm(NZ.rb.s.playbackRate,.5+v/70);sm(NZ.gv.g.gain,on&&onG?Math.min(1,v/60)*.5:0);
sm(NZ.wd.g.gain,on?Math.pow(v/95,2)*.2:0);sm(NZ.wd.fl.frequency,400+v*9)}
/* game */
let tpv=0,bpv=0,state='waiting',cd=0,gt=0,v=0,h=0,px=0,pz=0,py=0,pitch=0,roll=0,st=0,idx=0,lat=0,edge=0,spin=0,lap=0,lapStart=null,best=null,last=null,half=false,hit=false,chase=false,shake=0,ft,fr=0,lastCarContact=-10;
const K={},touchK={},fmt=t=>(t/60|0)+':'+(t%60).toFixed(3).padStart(6,'0');
function grd(x,z){let j=idx,b=1e18;for(let k=-6;k<=6;k++){const i=(idx+k+N)%N,dx=x-pts[i].x,dz=z-pts[i].z,d=dx*dx+dz*dz;if(d<b){b=d;j=i}}
const l=(x-pts[j].x)*R[j][0]+(z-pts[j].z)*R[j][1],al=((x-pts[j].x)*T[j][0]+(z-pts[j].z)*T[j][1])/5,j2=(al>=0?j+1:j-1+N)%N,t=Math.min(1,Math.abs(al));return hl(j,l)*(1-t)+hl(j2,l)*t-Y0}
const gy=()=>grd(px,pz);
function place(i){idx=i;px=pts[i].x;pz=pts[i].z;h=ht(i);v=0;st=0;py=gy()}
function flash(t){const e=$('flash');e.textContent=t;e.style.opacity=1;clearTimeout(ft);ft=setTimeout(()=>e.style.opacity=0,2200)}
// Other players reuse the decoded Mercedes geometry. Their transforms are
// interpolated from server snapshots; NPCs remain local to the same circuit.
function configureMultiplayer(config){
 if(!config||!Array.isArray(config.players)||config.players.length<2)return;
 multiplayerConfig=config;
 const slots=Array.from({length:14},(_,i)=>i+1);
 ai.bots=config.npcs?npcRoster.slice(0,14-config.players.length).map((bot,i)=>{
  const slot=config.players.length+i+1,lane=slot%2?-1.8:1.8;
  return Object.assign(bot,{slot,s:30-Math.floor((slot-1)/2)*10,lane,targetLane:lane});
 }):[];
 ai.parts.forEach(part=>part.mesh.count=ai.bots.length);ai.placeAll();
 const own=Math.max(0,config.players.findIndex(player=>player.id===config.self));
 const slot=slots[own],row=Math.floor((slot-1)/2);
 place((N-6+(6-row)*2)%N);px+=R[idx][0]*(slot%2?-1.8:1.8);pz+=R[idx][1]*(slot%2?-1.8:1.8);py=gy();
 for(const part of remoteMeshes){sc.remove(part.mesh);part.mesh.dispose?.()}
 remoteMeshes=[];
 peers=config.players.map((player,i)=>({...player,slot:slots[i]})).filter(player=>player.id!==config.self).map(player=>({id:player.id,label:(player.name.toUpperCase().match(/[A-Z0-9]+/g)||['RACER']).at(-1).padEnd(3,'X').slice(0,3),slot:player.slot,s:-30,speed:0,x:null,y:0,z:0,h:0,last:0}));
 if(touchDisplay&&peers.length){
  // Reuse the *real* Mercedes mesh and the same reduced-index geometry as the
  // mobile NPCs. The previous three boxes were not a Mercedes at all.
  for(const part of ai.parts){
   const mesh=new THREE.InstancedMesh(part.mesh.geometry,part.mesh.material,peers.length);
   mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   mesh.userData.haloPart=ai.haloParts?.includes(part.mesh)||false;
   sc.add(mesh);remoteMeshes.push({mesh,offset:part.transforms[0]});
  }
 }else for(const group of car.children){if(group.userData.partName==='sw')continue;
  const offset=new THREE.Matrix4().makeTranslation(group.position.x,group.position.y,group.position.z);
  for(const source of group.children[0].children){
   if(!source.isMesh||!source.visible||source.userData.materialName==='mercedes_decals.005'||source.userData.materialName?.startsWith('generics_lcd'))continue;
   const mesh=new THREE.InstancedMesh(source.geometry,source.material,peers.length);
   mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
   mesh.userData.haloPart=!!source.userData.haloPart;sc.add(mesh);remoteMeshes.push({mesh,offset});
  }
 }
 $('timingRows').textContent='';timing=new RaceTiming($('timingRows'),ai,peers);timing.setPlayerName(settings.playerName);
 $('racePing').hidden=false;$('pauseRestart').hidden=true;
}
function receiveSnapshot(players,npcs){
 if(multiplayerConfig?.host!==multiplayerConfig?.self&&Array.isArray(npcs)&&npcs.length===ai.bots.length){
  npcs.forEach((n,i)=>{if([n.s,n.lane,n.speed].every(Number.isFinite)){ai.bots[i].s=n.s;ai.bots[i].lane=n.lane;ai.bots[i].speed=n.speed}});ai.placeAll();
 }
 if(!Array.isArray(players))return;
 for(const remote of players){const peer=peers.find(p=>p.id===remote.id);if(!peer||![remote.x,remote.y,remote.z,remote.h].every(Number.isFinite))continue;
  Object.assign(peer,{targetX:remote.x,targetY:remote.y,targetZ:remote.z,targetH:remote.h,s:remote.meters,speed:remote.speed,last:Date.now()});
  if(peer.x===null)Object.assign(peer,{x:remote.x,y:remote.y,z:remote.z,h:remote.h});
 }
}
const remoteRoot=new THREE.Object3D(),remoteTransform=new THREE.Matrix4();
function drawPeers(dt){if(!multiplayerConfig)return;
 // Interpolate each other driver ONCE per frame. The previous inner loop
 // interpolated once per Mercedes mesh, amplifying a single network update
 // dozens of times and producing jerky jumps on mobile and desktop.
 const now=Date.now(),mix=Math.min(1,dt*8);
 const transforms=peers.map(p=>{
  const matrix=new THREE.Matrix4();
  if(p.x===null||now-p.last>5000)return matrix.makeScale(0,0,0);
  p.x+=(p.targetX-p.x)*mix;p.y+=(p.targetY-p.y)*mix;p.z+=(p.targetZ-p.z)*mix;
  p.h+=Math.atan2(Math.sin(p.targetH-p.h),Math.cos(p.targetH-p.h))*mix;
  remoteRoot.position.set(p.x,p.y+.04,p.z);remoteRoot.rotation.set(0,p.h,0);remoteRoot.updateMatrix();
  return matrix.copy(remoteRoot.matrix);
 });
 for(const {mesh,offset} of remoteMeshes){
  for(let i=0;i<peers.length;i++)mesh.setMatrixAt(i,remoteTransform.multiplyMatrices(transforms[i],offset));
  mesh.instanceMatrix.needsUpdate=true;
 }
}
// The host starts the race only after the starting-grid film fades away.
// Five custom start lamps illuminate in sequence, with an unpredictable hold.
let releaseAt=0;
function begin(){
 if(state!=='waiting'||!ready)return;
 if(AC&&AC.state==='suspended')AC.resume().catch(()=>{});
 state='count';cd=0;releaseAt=multiplayerConfig?Math.max(5.2,(multiplayerConfig.startAt-Date.now())/1000):4.25+0.7+Math.random()*.85;
 $('lights').style.display='flex';$('gridStatus').textContent='RACE START';
}
addEventListener('message',e=>{
 if(e.origin!==location.origin)return;
 if(e.data?.type==='start-race')begin();
 if(e.data?.type==='prepare-race'&&ready){render(0);parent.postMessage({type:'race-rendered'},location.origin)}
 if(e.data?.type==='race-finished'&&multiplayerConfig){
  state='paused';clearInput();$('pauseMenu').hidden=false;$('pauseSettings').hidden=true;$('pauseMain').hidden=false;
  document.querySelector('.pauseCard h1').textContent=String(e.data.winner).slice(0,10)+' WINS';
  $('pauseResume').hidden=true;flash('RACE FINISHED');
 }
 if(e.data?.type==='race-ping'&&multiplayerConfig){const ms=Math.max(0,Math.round(e.data.ms));$('racePing').textContent=ms+' ms';$('racePing').classList.toggle('slow',ms>150)}
 if(e.data?.type==='race-snapshot'&&multiplayerConfig)receiveSnapshot(e.data.players,e.data.npcs);
 if(e.data?.type==='race-config'&&e.data.settings){
   Object.assign(settings,e.data.settings);
   if(e.data.settings.multiplayer)configureMultiplayer(e.data.settings.multiplayer);
   timing.setPlayerName(settings.playerName);applySettings();syncSettingsUI();
 }
});
addEventListener('keydown',e=>{
 const k=e.key.toLowerCase();K[k]=1;
 if(k.startsWith('arrow')||k===' ')e.preventDefault();
 if(k==='escape'||k==='p'){togglePause();return}
 if(state==='paused')return;
 if(k==='c')chase=!chase;
 if(k==='r'&&state==='run')place(idx);
 if(k==='m')mute=!mute;
 if(AC&&AC.state==='suspended')AC.resume().catch(()=>{});
});
addEventListener('keyup',e=>K[e.key.toLowerCase()]=0);
addEventListener('blur',clearInput);
place(N-6);
px-=R[idx][0]*1.8;pz-=R[idx][1]*1.8;py=gy(); // Video slot 13: left-hand grid lane.
let timing=new RaceTiming($('timingRows'),ai);
initAudio();
function near(x,z){let b=1e9,bi=idx;for(let k=-25;k<=25;k++){const i=(idx+k+N)%N,dx=x-pts[i].x,dz=z-pts[i].z,d=dx*dx+dz*dz;if(d<b){b=d;bi=i}}const pi=idx;idx=bi;if(pi>N*.9&&idx<N*.1)cross();if(idx>N*.45&&idx<N*.55)half=true;return(x-pts[bi].x)*R[bi][0]+(z-pts[bi].z)*R[bi][1]}
function cross(){if(lapStart===null){lap=1}else if(half){const t=gt-lapStart;last=t;if(best===null||t<best)best=t;flash('LAP '+lap+'  '+fmt(t));chime(t===best);lap++}else return;lapStart=gt;half=false}
function drawLCD(rpm,kmh,gs){const g=lg;g.fillStyle='#03080c';g.fillRect(0,0,512,300);const on=Math.round(Math.max(0,(rpm-.62)/.38)*15);
for(let i=0;i<15;i++){g.fillStyle=i<on?(i<5?'#2ecc71':i<10?'#e10600':'#3b82ff'):'#16222c';g.fillRect(16+i*32,14,26,20)}
g.textAlign='center';g.fillStyle='#fff';g.font='800 150px Orbitron,Arial,sans-serif';g.fillText(kmh,256,175);g.font='600 26px Orbitron,Arial,sans-serif';g.fillStyle='#7aa';g.fillText('KM/H',256,208);
g.textAlign='left';g.fillStyle='#00e5d1';g.font='800 84px Orbitron,Arial,sans-serif';g.fillText(gs,24,282);
g.textAlign='right';g.fillStyle='#fff';g.font='600 34px Orbitron,Arial,sans-serif';g.fillText(lapStart!==null?fmt(gt-lapStart):'-:--.---',488,262);g.fillStyle='#9bd';g.font='600 22px Orbitron,Arial,sans-serif';g.fillText(best?'BEST '+fmt(best):'LAP '+(lap||'-'),488,288);lt.needsUpdate=true}
function update(dt){
if(state==='count'){
 cd+=dt;
 const lit=Math.min(5,Math.floor(cd/.85));
 [...$('lights').children].forEach((d,i)=>d.classList.toggle('on',i<lit));
 if(lit>litN){beep(660,.12,.2);litN=lit}
 if(cd>=releaseAt){state='run';$('lights').classList.add('out');
   $('gridStatus').textContent='GO!';flash('LIGHTS OUT — GO!');beep(1320,.4,.25);
   setTimeout(()=>{$('lights').style.display='none';$('gridStatus').style.display='none'},850)}
}
const run=state==='run',k=n=>K[n]||touchK[n];let thr=run&&(k('w')||k('arrowup'))?1:0,brk=run&&(k('s')||k('arrowdown')||k(' '))?1:0,str=run?((k('d')||k('arrowright'))?1:0)-((k('a')||k('arrowleft'))?1:0):0;
if(run)gt+=dt;tpv+=(thr-tpv)*Math.min(1,dt*(touchDisplay?10:4));bpv+=(brk-bpv)*Math.min(1,dt*(touchDisplay?9:6));
const rate=str?(touchDisplay?8:4)/(1+v/40):(touchDisplay?9:6);st+=Math.max(-rate*dt,Math.min(rate*dt,str-st));
let a=tpv*(settings.weather===2?11.5:14)*(1-Math.pow(v/95,1.6))-bpv*(settings.weather===2?31:40)-.0003*v*v-(thr||brk?0:2);v=Math.max(0,v+a*dt);
if(edge>2.5)v-=v*.9*dt;
const my=Math.min(v/3.5*.3,26/Math.max(v,1))*(settings.weather===2?.74:1),yaw=Math.sign(st)*Math.pow(Math.abs(st),1.4)*my;h-=yaw*dt;v=Math.max(0,v-Math.abs(yaw)*v*.06*dt);
const oldX=px,oldZ=pz;
px+=Math.sin(h)*v*dt;pz+=Math.cos(h)*v*dt;lat=near(px,pz);
edge=lat>0?lat-CL.hr[idx]:-lat-CL.hl[idx];
const ab=Math.abs(lat),lim=lat>0?CL.wr[idx]:CL.wl[idx];
if(ab>lim){const s=Math.sign(lat),d=ab-lim;px-=R[idx][0]*s*d;pz-=R[idx][1]*s*d;if(!hit){hit=true;v*=.9;shake=.15}let df=ht(idx)-h;df=Math.atan2(Math.sin(df),Math.cos(df));h+=df*.15}else hit=false;
{const c=Math.cos(h),s=Math.sin(h),P=(a,b)=>grd(px+s*a-c*b,pz+c*a+s*b),f1=P(1.65,.78),f2=P(1.65,-.78),r1=P(-1.78,.78),r2=P(-1.78,-.78),kk=Math.min(1,dt*12);
py+=((f1+f2+r1+r2)/4-py)*Math.min(1,dt*30);pitch+=(Math.atan(((f1+f2)-(r1+r2))/6.86)-pitch)*kk;roll+=(Math.atan(((f2+r2)-(f1+r1))/3.12)-roll)*kk}
spin+=v*dt/.355;
const g=Math.min(8,Math.floor(v/11.5)+1),rpm=Math.min(1,.45+(v-(g-1)*11.5)/11.5*.55),kmh=Math.round(v*3.6),gs=v<.5?'N':g;
if(fr%5==0){$('spd').textContent=kmh+' km/h';$('gr').textContent='Gear '+gs;$('lp').textContent='Lap '+(lap||'–');$('cur').textContent='Time '+fmt(lapStart!==null?gt-lapStart:0);$('lst').textContent='Last '+(last?fmt(last):'–');$('bst').textContent='Best '+(best?fmt(best):'–')}
fr++;if(ready&&fr%3==0)drawLCD(rpm,kmh,gs);
if(run){if(!multiplayerConfig||multiplayerConfig.self===multiplayerConfig.host)ai.update(dt,true,px,pz);const touch=ai.contact(px,pz,oldX,oldZ,v,dt);if(touch.collision){
 px=touch.x;pz=touch.z;lat=near(px,pz);py=gy();
 // A glancing or sustained contact nudges the car but does not repeatedly
 // multiply its speed down to zero while the two bodies separate.
 if(gt-lastCarContact>.25){v*=.98;shake=.06;lastCarContact=gt}
}}
if(run&&multiplayerConfig){
 for(const peer of peers){if(peer.x===null||Date.now()-peer.last>5000)continue;const d=Math.hypot(px-peer.x,pz-peer.z);if(d<2.6){const side=Math.sign((px-peer.x)*Math.cos(peer.h)-(pz-peer.z)*Math.sin(peer.h))||1;const shift=Math.min(.12,(2.6-d)*.12);px+=Math.cos(peer.h)*side*shift;pz-=Math.sin(peer.h)*side*shift;if(gt-lastCarContact>.25){v*=.98;lastCarContact=gt}}}
}
const playerMeters=(lapStart===null&&idx>N/2?-ai.length:Math.max(0,(lap||1)-1)*ai.length)+ai.distance[idx];
timing.draw(playerMeters,gt);
if(run&&multiplayerConfig&&Date.now()-lastNetworkSend>=100){lastNetworkSend=Date.now();parent.postMessage({type:'race-state',position:{x:px,y:py,z:pz,h,speed:v,meters:playerMeters,lap},npcs:multiplayerConfig.self===multiplayerConfig.host?ai.bots.map(bot=>({s:bot.s,lane:bot.lane,speed:bot.speed})):undefined},location.origin)}
audioUpdate(dt,thr,brk,rpm,g,yaw);
}
function render(dt){
if(carDecals)carDecals.visible=chase;
drawPeers(dt);
car.position.set(px,py+.04,pz);car.rotation.set(-pitch,h,roll);fw.forEach(w=>w.rotation.y=-st*.35);wh.forEach(w=>w.rotation.x=spin);if(sw)sw.rotation.z=st*1.6;
const sh=(shake*.25+v/90*.01)*(Math.random()-.5);shake=Math.max(0,shake-dt*2);car.updateMatrixWorld();
if(chase){cam.position.copy(car.localToWorld(new V3(0,2.4,-7.5)));cam.lookAt(car.localToWorld(new V3(0,.6,4)))}else{cam.position.copy(car.localToWorld(new V3(0,.84+sh*.3,.1)));cam.lookAt(car.localToWorld(new V3(sh,.8+sh,6)))}
cam.fov=chase?65:72+v*.12;cam.updateProjectionMatrix();sky.position.copy(cam.position);
mm.clearRect(0,0,200,130);mm.drawImage(oc,0,0);mm.fillStyle='#00e5d1';mm.beginPath();mm.arc(mx(px),mz(pz),4.5,0,6.283);mm.fill();
mm.fillStyle='#fff';for(const bot of ai.bots){if(!bot.position)continue;mm.fillRect(mx(bot.position.x)-2,mz(bot.position.z)-2,4,4)}
ren.render(sc,cam)}
// Persisted menu choices become live race conditions, also editable while paused.
const rainCount=180,rainPositions=new Float32Array(rainCount*3);
for(let i=0;i<rainCount;i++){
 rainPositions[i*3]=(Math.random()-.5)*100;
 rainPositions[i*3+1]=Math.random()*80+5;
 rainPositions[i*3+2]=(Math.random()-.5)*100;
}
const rainGeometry=new THREE.BufferGeometry();
rainGeometry.setAttribute('position',new THREE.BufferAttribute(rainPositions,3));
const rain=new THREE.Points(rainGeometry,new THREE.PointsMaterial({color:0xc6e7ff,size:.65,transparent:true,opacity:.65,depthWrite:false}));
rain.frustumCulled=false;rain.visible=false;sc.add(rain);
function applySettings(){
 ai.setDifficulty(settings.difficulty);
 const condition=Math.max(0,Math.min(2,Number(settings.weather)||0));
 settings.weather=condition;
 sc.fog.color.setHex([0xcfe6f2,0xa8b8c1,0x71818b][condition]);
 sc.fog.near=[500,320,140][condition];sc.fog.far=[4500,3100,1700][condition];
 sky.material.color.setHex([0xffffff,0xc1c9d0,0x8796a3][condition]);
 sun.intensity=[.8,.48,.26][condition];
 gr.material.color.setHex([0xffffff,0xb7c2b5,0x89998d][condition]);
 rain.visible=condition===2;
 if(haloMesh)haloMesh.visible=!!settings.halo;
 if(haloMast)haloMast.visible=!!settings.halo;
 haloDetails.forEach(part=>part.visible=!!settings.halo);
 ai.setHaloVisible(settings.halo);
 remoteMeshes.forEach(part=>{if(part.mesh.userData.haloPart)part.mesh.visible=!!settings.halo});
 if(mg&&AC)mg.gain.setTargetAtTime(state==='paused'?0:settings.volume,AC.currentTime,.05);
}
function updateRain(dt){
 if(!rain.visible)return;
 rain.position.set(px,py,pz);
 for(let i=0;i<rainCount;i++){
  const y=i*3+1;rainPositions[y]-=dt*65;
  if(rainPositions[y]<0)rainPositions[y]=65+Math.random()*20;
 }
 rainGeometry.attributes.position.needsUpdate=true;
}
function syncSettingsUI(){
 $('pauseVolume').value=Math.round(settings.volume*100);
 $('volumeValue').textContent=Math.round(settings.volume*100)+'%';
 $('pauseHalo').checked=!!settings.halo;
 document.querySelectorAll('[data-weather]').forEach(b=>b.classList.toggle('selected',Number(b.dataset.weather)===settings.weather));
 document.querySelectorAll('[data-difficulty]').forEach(b=>b.classList.toggle('selected',b.dataset.difficulty===settings.difficulty));
}
function sendSettings(){
 applySettings();syncSettingsUI();
 parent.postMessage({type:'race-settings',settings:{weather:settings.weather,halo:settings.halo,volume:settings.volume,difficulty:settings.difficulty}},location.origin);
}
function clearInput(){
 for(const k in K)K[k]=0;
 for(const k in touchK)touchK[k]=0;
 document.querySelectorAll('[data-drive]').forEach(b=>b.classList.remove('pressed'));
 heldPointers.clear();heldTouches.clear();
}
function togglePause(){
 if(state==='paused'){
  state=pausedFrom;pausedFrom=null;
  $('pauseMenu').hidden=true;$('pauseSettings').hidden=true;$('pauseMain').hidden=false;
  if(AC){AC.resume().catch(()=>{});mg.gain.setTargetAtTime(settings.volume,AC.currentTime,.05)}
  clearInput();
 }else if(state==='run'||state==='count'){
  pausedFrom=state;state='paused';clearInput();
  $('pauseMenu').hidden=false;syncSettingsUI();
  if(AC)mg.gain.setTargetAtTime(0,AC.currentTime,.04);
 }
}
$('timingToggle').addEventListener('click',()=>{
 const hidden=document.body.classList.toggle('timingCollapsed');
 $('timingToggle').textContent=hidden?'TIMING':'‹';
 $('timingToggle').setAttribute('aria-expanded',String(!hidden));
 $('timingToggle').setAttribute('aria-label',hidden?'Show live timing':'Hide live timing');
});
$('pauseButton').addEventListener('click',togglePause);
$('pauseResume').addEventListener('click',togglePause);
$('pauseOpenSettings').addEventListener('click',()=>{$('pauseMain').hidden=true;$('pauseSettings').hidden=false;syncSettingsUI()});
$('pauseBack').addEventListener('click',()=>{$('pauseSettings').hidden=true;$('pauseMain').hidden=false});
$('pauseRestart').addEventListener('click',()=>{
 if(multiplayerConfig)return;
 clearInput();ai.reset();place(N-6);px-=R[idx][0]*1.8;pz-=R[idx][1]*1.8;py=gy();
 gt=0;cd=0;litN=0;lastCarContact=-10;lap=0;lapStart=best=last=null;half=false;edge=0;spin=0;shake=0;chase=false;
 state='count';pausedFrom=null;releaseAt=4.95+Math.random()*.85;
 $('pauseMenu').hidden=true;$('pauseSettings').hidden=true;$('pauseMain').hidden=false;
 $('lights').classList.remove('out');$('lights').style.display='flex';[...$('lights').children].forEach(l=>l.classList.remove('on'));
 $('gridStatus').style.display='block';$('gridStatus').textContent='RACE START';$('flash').style.opacity=0;
 timing.nextDraw=0;timing.lastRanks.clear();timing.draw(-30,0,true);
 if(AC){AC.resume().catch(()=>{});mg.gain.setTargetAtTime(settings.volume,AC.currentTime,.05)}
});
$('pauseExit').addEventListener('click',()=>{clearInput();parent.postMessage({type:'race-exit'},location.origin)});
$('pauseVolume').addEventListener('input',e=>{settings.volume=Number(e.target.value)/100;sendSettings()});
$('pauseHalo').addEventListener('change',e=>{settings.halo=e.target.checked;sendSettings()});
document.querySelectorAll('[data-weather]').forEach(b=>b.addEventListener('click',()=>{settings.weather=Number(b.dataset.weather);sendSettings()}));
document.querySelectorAll('[data-difficulty]').forEach(b=>b.addEventListener('click',()=>{settings.difficulty=b.dataset.difficulty;sendSettings()}));
const heldPointers=new Map(),heldTouches=new Map();
const driveButtons=[...document.querySelectorAll('[data-drive]')];
function syncDrive(key){
 const held=[...heldPointers.values(),...heldTouches.values()].includes(key);
 touchK[key]=held?1:0;
 driveButtons.find(button=>button.dataset.drive===key)?.classList.toggle('pressed',held);
}
function releaseContact(map,id){
 const key=map.get(id);if(!key)return;
 map.delete(id);syncDrive(key);
}
driveButtons.forEach(button=>{
 button.addEventListener('pointerdown',e=>{
  // Touch Events retain two independent thumbs in Android WebView even when a
  // second PointerEvent is cancelled by its gesture recognizer.
  if(e.pointerType==='touch'&&'ontouchstart' in window)return;
  e.preventDefault();if(state==='paused')return;
  button.setPointerCapture(e.pointerId);heldPointers.set(e.pointerId,button.dataset.drive);
  syncDrive(button.dataset.drive);
  if(AC&&AC.state==='suspended')AC.resume().catch(()=>{});
 });
 const release=e=>releaseContact(heldPointers,e.pointerId);
 button.addEventListener('pointerup',release);
 button.addEventListener('pointercancel',release);
 button.addEventListener('lostpointercapture',release);
});
document.addEventListener('touchstart',e=>{
 let driving=false;
 for(const touch of Array.from(e.changedTouches)){
  const button=touch.target.closest?.('[data-drive]')||(touch.target.dataset?.drive?touch.target:null);
  if(!button)continue;
  driving=true;if(state==='paused')continue;
  heldTouches.set(touch.identifier,button.dataset.drive);syncDrive(button.dataset.drive);
 }
 if(driving){e.preventDefault();if(AC&&AC.state==='suspended')AC.resume().catch(()=>{})}
},{passive:false});
document.addEventListener('touchmove',e=>{if(heldTouches.size)e.preventDefault()},{passive:false});
const releaseTouches=e=>{
 let driving=false;
 for(const touch of Array.from(e.changedTouches)){if(heldTouches.has(touch.identifier))driving=true;releaseContact(heldTouches,touch.identifier)}
 if(driving)e.preventDefault();
};
document.addEventListener('touchend',releaseTouches,{passive:false});
document.addEventListener('touchcancel',releaseTouches,{passive:false});
$('touchCamera').addEventListener('click',()=>{if(state==='run'||state==='count')chase=!chase});
syncSettingsUI();

let hiddenAt=0;
document.addEventListener('visibilitychange',()=>{
 if(document.hidden){hiddenAt=Date.now();clearInput()}
 else if(hiddenAt){
  const elapsed=Math.max(0,(Date.now()-hiddenAt)/1000);hiddenAt=0;
  // Background WebGL frames are browser-throttled. Keep elapsed race time and
  // the start-light countdown current without steering an unattended car.
  if(state==='run')gt+=elapsed;
  if(state==='count')cd+=elapsed;
  pt=performance.now();
 }
});
let pt=performance.now(),slowFrames=0,fastFrames=0,lastMobileRender=0;
(function loop(n){
 requestAnimationFrame(loop);
 const rd=Math.max(0,(n-pt)/1000);pt=n;
 if(document.hidden||state==='paused'||state==='waiting')return;
 // A 20fps phone used to simulate at most 0.05s per frame, so steering and
 // acceleration fell behind real time. Substeps preserve the actual elapsed
 // time without one huge unstable physics step after a temporary GPU stall.
 const elapsed=Math.min(rd,.2),steps=Math.max(1,Math.ceil(elapsed/.035)),dt=elapsed/steps;
 if(touchDisplay){
  slowFrames=rd>.034?slowFrames+1:Math.max(0,slowFrames-1);fastFrames=rd<.019?fastFrames+1:0;
  if(slowFrames>=16&&rsc>minScale){rsc=Math.max(minScale,rsc-.07);rs();slowFrames=0}
  else if(fastFrames>=120&&!multiplayerConfig&&rsc<1){rsc=Math.min(1,rsc+.025);rs();fastFrames=0}
 }
 for(let i=0;i<steps;i++)update(dt);
 updateRain(elapsed);
 if(!touchDisplay||!multiplayerConfig||n-lastMobileRender>=30){render(elapsed);lastMobileRender=n}
})(pt);
document.addEventListener('contextmenu',e=>e.preventDefault());
