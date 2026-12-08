// Smoke-test the extracted race in a mocked renderer without a browser/GPU.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import {gunzipSync} from 'node:zlib';
import * as Three from 'three';

class Renderer {
  setPixelRatio(){} setSize(){} render(){}
}
class FakeImage {
  set src(value){this._src=value;queueMicrotask(()=>this.onload?.());}
}
const ctx2d=new Proxy({}, {get:(target,name)=>target[name]??(()=>{})});
const elements=new Map();
function element(id){
  if(elements.has(id))return elements.get(id);
  const events={};const classes=new Set();
  const el={style:{},hidden:false,checked:true,value:70,children:[],dataset:{},
    classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),toggle:(x,on)=>on?classes.add(x):classes.delete(x),contains:x=>classes.has(x)},
    addEventListener:(type,fn)=>{(events[type]??=[]).push(fn)},
    dispatch:(type,event={})=>(events[type]||[]).forEach(fn=>fn(event)),
    getContext:()=>ctx2d,setPointerCapture(){},appendChild(child){this.children.push(child);return child},
    append(...children){children.forEach(child=>this.appendChild(child))},offsetWidth:200,
  };
  if(id==='lights')el.children=Array.from({length:5},()=>({classList:{toggle(){},remove(){}}}));
  elements.set(id,el);return el;
}
const buttons=Array.from({length:3},(_,i)=>Object.assign(element(`weather${i}`),{dataset:{weather:String(i)}}));
const difficultyButtons=['easy','normal','hard'].map((id,i)=>Object.assign(element(`difficulty${i}`),{dataset:{difficulty:id}}));
const drives=['a','d','s','w'].map(k=>Object.assign(element(`drive${k}`),{dataset:{drive:k}}));
const listeners={},docListeners={},messages=[],frames=[];
const document={hidden:false,getElementById:element,addEventListener:(type,fn)=>{(docListeners[type]??=[]).push(fn)},
  createElement:tag=>Object.assign(element(`created${elements.size}`),{tagName:tag,width:200,height:130}),
  querySelectorAll:selector=>selector==='[data-weather]'?buttons:selector==='[data-difficulty]'?difficultyButtons:selector==='[data-drive]'?drives:[],
};
const window={AudioContext:class{constructor(){throw Error('No sound device in smoke test')}},addEventListener:(type,fn)=>{(listeners[type]??=[]).push(fn)}};
const box={THREE:{...Three,WebGLRenderer:Renderer},Image:FakeImage,document,window,innerWidth:1280,innerHeight:720,
  devicePixelRatio:1,matchMedia:()=>({matches:false}),addEventListener:window.addEventListener,
  parent:{postMessage:data=>messages.push(data)},location:{origin:'http://localhost'},
  requestAnimationFrame:fn=>frames.push(fn),performance:{now:()=>0},
  atob,Blob,Response,DecompressionStream,Uint8Array,Int16Array,Float32Array,
  setTimeout:()=>0,clearTimeout:()=>{},console};
const context=vm.createContext(box);
vm.runInContext(fs.readFileSync('public/race-data.js','utf8'),context);
vm.runInContext(fs.readFileSync('public/race-car-lod-meta.js','utf8'),context);
vm.runInContext(fs.readFileSync('public/race-ai.js','utf8'),context);
vm.runInContext(fs.readFileSync('public/race-timing.js','utf8'),context);
vm.runInContext(fs.readFileSync('public/race.js','utf8'),context);
await new Promise(resolve=>setTimeout(resolve,500));
assert(messages.some(m=>m.type==='race-ready'),'Track and car must finish loading');
assert.equal(vm.runInContext('ready',context),true);
assert.equal(vm.runInContext('ai.bots.length',context),13,'Thirteen NPC cars plus the player fill fourteen slots');
assert.equal(vm.runInContext("ai.bots.find(bot=>bot.slot===11).s-ai.bots.find(bot=>bot.slot===14).s",context),10,'Next same-lane row starts well clear of the cockpit instead of rendering as an orb');
assert.equal(vm.runInContext('timing.rows.size',context),14,'Tower has exactly fourteen drivers');
assert.equal(vm.runInContext("timing.rows.get('YOU').row.children[5].textContent",context),'M',
  'Supplied-image tower shows the Mercedes marker for every driver');
assert(fs.statSync('public/timing-tower.png').size>1000,'Tower uses cleaned, cropped user-supplied artwork');
assert.match(fs.readFileSync('public/race.css','utf8'),/url\('\/timing-tower\.png'\)/,'Tower panel displays supplied image');
assert.equal(vm.runInContext('ai.parts.every(part=>part.mesh.isInstancedMesh)',context),true,'NPCs share efficient instanced car geometry');
const samplesPerPlacement=vm.runInContext(`(()=>{const original=ai.sample;let count=0;ai.sample=function(...args){count++;return original.apply(this,args)};ai.placeAll();ai.sample=original;return count})()`,context);
assert.equal(samplesPerPlacement,13,'Mobile NPC placement samples each bot once per frame, not once per Mercedes mesh');
assert(vm.runInContext('ai.parts.length',context)>20,'NPCs reuse the actual multi-part Mercedes source model');
assert.equal(vm.runInContext('ai.parts[0].mesh.geometry === car.children[0].children[0].children[0].geometry',context),true,'NPC geometry must be shared with the player car');
assert(vm.runInContext("ai.parts.some(part=>part.mesh.material === car.children[0].children[0].children.find(mesh=>mesh.userData.materialName==='mercedes_carbon3.007').material)",context),'Mercedes NPCs must include carbon body panels, not just detached wheels');
assert.equal(vm.runInContext('carDecals.visible',context),false,
  'Cockpit camera must not project mirrored car sponsorship over the grandstand');
assert.equal(vm.runInContext('sc.children.find(child=>child.isGroup && child!==car).children.length',context),
  vm.runInContext('TM.groups.length-22',context),
  'All branded trackside sign meshes must be omitted');
let idleFrames=frames.length;
for(let i=0;i<5;i++)frames.shift()(i*16);
assert.equal(frames.length,idleFrames,'Waiting race must not schedule extra animation loops');
const message=data=>(listeners.message||[]).forEach(fn=>fn({origin:box.location.origin,data}));
message({type:'race-config',settings:{weather:2,halo:false,volume:.4}});
assert.equal(vm.runInContext('rain.visible',context),true);
assert.equal(vm.runInContext('haloMesh?.visible',context),false);
assert(vm.runInContext('haloMast?.geometry.index.count',context)>0,'Remaining mast geometry is separated');
assert.equal(vm.runInContext('haloMast.visible',context),false,'Halo off hides the mast too');
assert(vm.runInContext('haloDetails.length',context)>=2,'Centre cockpit fragments are separated from body materials');
assert.equal(vm.runInContext('haloDetails.every(mesh=>!mesh.visible)',context),true,'Halo off hides cockpit fragments as well');
assert.equal(vm.runInContext('haloDetails.find(mesh=>mesh.userData.haloEyeCap)?.geometry.index.count',context),96,'The exact 32-triangle eye-line cap is split out of the detail mesh');
assert.equal(vm.runInContext('haloDetails.find(mesh=>mesh.userData.haloEyeCap).visible',context),false,'Halo Off hides the raycast-identified black dot');
assert.equal(vm.runInContext(`(()=>{place(24);render(0);cam.aspect=933/433;cam.updateProjectionMatrix();sc.updateMatrixWorld(true);cam.updateMatrixWorld(true);const ray=new THREE.Raycaster();ray.setFromCamera(new THREE.Vector2(465/933*2-1,1-222/433*2),cam);const remaining=ray.intersectObjects(car.children,true).filter(hit=>hit.distance<1&&hit.object.visible).length;place(N-6);px-=R[idx][0]*1.8;pz-=R[idx][1]*1.8;py=gy();cam.aspect=1280/720;cam.updateProjectionMatrix();return remaining})()`,context),0,'The cockpit sightline no longer intersects a visible floating dot');
assert.equal(vm.runInContext('haloDetails.filter(mesh=>mesh.userData.driverHead).length',context),1,'The round head remains separated from the permanent body');
assert.equal(vm.runInContext('haloDetails.find(mesh=>mesh.userData.driverHead).visible',context),false,'Halo Off hides the separate round head');
assert.equal(vm.runInContext('haloDetails.find(mesh=>mesh.userData.driverHead).geometry.index.count',context),1698*3,'Only the round head shell is removed, not the Mercedes body');
assert(vm.runInContext("car.children[0].children[0].children.find(mesh=>mesh.userData.lodKey==='0:8').geometry.index.count",context)>30000,'The main Mercedes paint still renders');
assert(vm.runInContext("haloDetails.some(mesh=>mesh.userData.materialName==='mercedes_carbon1.007')",context),
  'Halo carbon fasteners must be separate from the permanent car body');
assert(vm.runInContext("car.children[0].children[0].children.filter(mesh=>mesh.userData.materialName==='mercedes_carbon1.007'&&mesh.userData.haloPart).every(mesh=>!mesh.visible)",context),
  'The halo-off setting must hide the previously detached carbon fasteners');
vm.runInContext('settings.halo=true;applySettings()',context);
assert.equal(vm.runInContext('haloDetails.find(mesh=>mesh.userData.driverHead).visible',context),true,'Turning Halo back on restores the original complete Mercedes');
vm.runInContext('settings.halo=false;applySettings()',context);
assert(vm.runInContext('ai.haloParts.length',context)>=2,'NPC halo includes both painted shell and mast');
assert.equal(vm.runInContext('ai.haloParts.every(mesh=>!mesh.visible)',context),true,'Halo off also hides every NPC halo remnant');
message({type:'prepare-race'});
assert(messages.some(m=>m.type==='race-rendered'),'First GPU frame is rendered only on host request');
message({type:'start-race'});
assert.equal(vm.runInContext('state',context),'count');
let time=0;
function step(count){for(let i=0;i<count;i++){time+=1000/60;const next=frames.shift();assert(next,'Race RAF missing');next(time)}}
step(180);
assert.equal(vm.runInContext('v',context),0,'Car must not move while lights are red');
step(210);
assert.equal(vm.runInContext('state',context),'run');
assert(vm.runInContext('ai.bots[0].speed',context)>0,'Mercedes NPCs leave the grid after lights out');
const npcProgress=vm.runInContext('ai.bots[0].s',context);
assert(npcProgress>-30,'NPC grid progress advances along the actual circuit');
// A bot brakes for corners and periodically runs wide beyond the painted
// racing surface before returning without teleporting or leaving the circuit.
const cornering=vm.runInContext(`(()=>{
 const bot=ai.bots[0],initial=bot.s;let slid=false,rejoined=false,minimum=100,maximum=0;
 bot.mistakeCooldown=0;
 for(let k=0;k<2800;k++){
  ai.update(.1,true,-10000,-10000);
  const index=ai.sample(bot.s,bot.lane).index;
  if(bot.mistake>0&&Math.abs(bot.lane)>(bot.lane>0?CL.hr[index]:CL.hl[index]))slid=true;
  if(slid&&bot.mistake===0&&Math.abs(bot.lane)<4)rejoined=true;
  minimum=Math.min(minimum,bot.speed);maximum=Math.max(maximum,bot.speed);
 }
 return {slid,rejoined,minimum,maximum,distance:bot.s-initial};
})()`,context);
assert(cornering.slid&&cornering.rejoined,'NPC slips beyond the painted edge and rejoins the race');
assert(cornering.minimum<cornering.maximum*.7,'NPC brakes substantially for bends instead of taking them flat out');
assert(cornering.distance>0,'NPC still makes forward progress');
vm.runInContext('ai.reset()',context);
assert(vm.runInContext("timing.rows.get('YOU').row.classList.contains('overtake-down')",context),
  'Timing tower animates a position drop when an NPC passes the stationary player');
element('touchCamera').dispatch('click');step(1);
assert.equal(vm.runInContext('carDecals.visible',context),true,'Chase camera retains car livery');
element('touchCamera').dispatch('click');step(1);
assert.equal(vm.runInContext('carDecals.visible',context),false,'Cockpit camera hides oversized decals');
listeners.keydown[0]({key:'w',preventDefault(){}});step(60);
assert(vm.runInContext('v',context)>0,'Throttle should move car after lights out');
listeners.keyup[0]({key:'w'});
const touchThrottle=drives.find(b=>b.dataset.drive==='w');
touchThrottle.dispatch('pointerdown',{pointerId:5,preventDefault(){}});
assert.equal(vm.runInContext('touchK.w',context),1,'Mobile throttle should engage');
const touchLeft=drives.find(b=>b.dataset.drive==='a');
touchLeft.dispatch('pointerdown',{pointerId:6,preventDefault(){}});
assert.equal(vm.runInContext('touchK.w&&touchK.a',context),1,'Throttle and steering must work together with two thumbs');
touchLeft.dispatch('pointerup',{pointerId:6});
assert.equal(vm.runInContext('touchK.w',context),1,'Releasing steering must not release the throttle');
touchThrottle.dispatch('pointerup',{pointerId:5});
assert.equal(vm.runInContext('touchK.w',context),0,'Mobile throttle must release');
const touchEvent=(kind,changedTouches)=>{let prevented=false;
 for(const handler of docListeners[kind]||[])handler({changedTouches,preventDefault(){prevented=true}});
 return prevented;
};
const gas={identifier:18,target:touchThrottle},left={identifier:19,target:touchLeft};
assert(touchEvent('touchstart',[gas,left]),'Two-finger touchstart prevents a browser gesture');
assert.equal(vm.runInContext('touchK.w&&touchK.a',context),1,'Two independent thumbs keep gas and left active together');
const beforeTouchSpeed=vm.runInContext('v',context),beforeTouchHeading=vm.runInContext('h',context);
step(12);
assert(vm.runInContext('v',context)>beforeTouchSpeed,'Throttle responds while steering is held');
assert.notEqual(vm.runInContext('h',context),beforeTouchHeading,'Left steering responds while throttle is held');
touchEvent('touchend',[left]);
assert.equal(vm.runInContext('touchK.w',context),1,'Releasing left finger keeps gas held');
touchEvent('touchcancel',[gas]);
assert.equal(vm.runInContext('touchK.w||touchK.a',context),0,'Cancelled touches release both controls cleanly');
let slowTime=time;const beforeSlow=vm.runInContext('gt',context);
for(let i=0;i<8;i++){slowTime+=100;const next=frames.shift();assert(next,'Slow frame RAF missing');next(slowTime)}
time=slowTime;
assert(vm.runInContext('gt',context)-beforeSlow>.72,'10fps frames must advance physics close to wall time instead of half speed');
const beforeFive=vm.runInContext('gt',context);
for(let i=0;i<3;i++){time+=200;const next=frames.shift();assert(next,'Five-fps frame RAF missing');next(time)}
assert(vm.runInContext('gt',context)-beforeFive>.55,'5fps frames must not artificially halve racing and touch input');
element('pauseButton').dispatch('click');
const pausedSpeed=vm.runInContext('v',context);step(30);
assert.equal(vm.runInContext('v',context),pausedSpeed,'Pause must freeze physics');
element('pauseOpenSettings').dispatch('click');
buttons[1].dispatch('click');
difficultyButtons[2].dispatch('click');
assert.equal(vm.runInContext('settings.weather',context),1);
assert.equal(vm.runInContext('ai.difficulty',context),'hard');
assert(messages.some(m=>m.type==='race-settings'&&m.settings.difficulty==='hard'));
assert(messages.some(m=>m.type==='race-settings'&&m.settings.weather===1));
element('pauseBack').dispatch('click');
element('pauseResume').dispatch('click');
assert.equal(vm.runInContext('state',context),'run');
element('pauseButton').dispatch('click');
element('pauseRestart').dispatch('click');
assert.equal(vm.runInContext('state',context),'count','Restart race returns to five-light countdown');
assert.equal(vm.runInContext('gt',context),0,'Restart clears elapsed race time');
assert.equal(vm.runInContext('ai.bots[0].speed',context),0,'Restart resets Mercedes field');
step(400);element('pauseButton').dispatch('click');element('pauseExit').dispatch('click');
assert(messages.some(m=>m.type==='race-exit'));
assert.match(fs.readFileSync('public/race.js','utf8'),/if\(gt-lastCarContact>\.25\)\{v\*=\.98/,'Contact must retain most of the player speed and throttle repeated impacts');
const before=vm.runInContext('ai.bots[0].position',context);
const contact=vm.runInContext('ai.contact(ai.bots[0].position.x,ai.bots[0].position.z,ai.bots[0].position.x,ai.bots[0].position.z,70,.016)',context);
assert(contact.collision,'Player and Mercedes NPCs must physically contact');
const heading=before.heading;
const forward=(contact.x-before.x)*Math.sin(heading)+(contact.z-before.z)*Math.cos(heading);
assert(Math.abs(forward)<.005,'Contact resolution only slides sideways, never pushes the player back');
assert(Math.hypot(contact.x-before.x,contact.z-before.z)<.2,'Contact resolution is incremental rather than a teleport');
assert.doesNotMatch(fs.readFileSync('public/race.js','utf8'),/thud\(/,'Car and wall contact are silent');
const compressed=gunzipSync(fs.readFileSync('public/race-car-lod.bin'));
const lod=compressed.buffer.slice(compressed.byteOffset,compressed.byteOffset+compressed.byteLength);
context.mobileLod=lod;
vm.runInContext('ai.useMercedes(car,sc,true,mobileLod)',context);
assert(vm.runInContext('ai.parts[0].mesh.geometry.index.count < car.children[0].children[0].children[0].geometry.index.count',context),'Mobile NPCs use a reduced-triangle Mercedes LOD');
message({type:'race-config',settings:{playerName:'HAM',multiplayer:{self:'first',host:'first',npcs:false,laps:8,startAt:Date.now()+25000,players:[{id:'first',name:'Lewis Hamilton'},{id:'second',name:'Max Verstappen'}]}}});
assert.equal(vm.runInContext('ai.bots.length',context),0,'No-NPC lobby removes AI competitors');
assert.equal(vm.runInContext('remoteMeshes.length>15',context),true,'Remote racer renders shared Mercedes meshes');
assert.equal(vm.runInContext('peers.length',context),1);
assert.equal(vm.runInContext('timing.rows.size',context),2,'Tower shows only real racers when NPCs are disabled');
assert.equal(element('racePing').hidden,false,'Ping HUD is visible only in multiplayer');
assert.equal(element('pauseRestart').hidden,true,'Network race cannot restart unilaterally');
message({type:'race-ping',ms:83});assert.equal(element('racePing').textContent,'83 ms');
message({type:'race-snapshot',players:[{id:'second',x:170,y:0,z:-51,h:1,speed:40,meters:100}],npcs:[]});
assert.equal(vm.runInContext('peers[0].s',context),100,'Remote race position reaches the live timing tower');
vm.runInContext('drawPeers(.016)',context);
message({type:'race-snapshot',players:[{id:'second',x:180,y:0,z:-51,h:1,speed:40,meters:110}],npcs:[]});
vm.runInContext('drawPeers(.016)',context);
assert(vm.runInContext('peers[0].x',context)<173,'A remote car interpolates once per frame, not once per mesh');
assert.equal(vm.runInContext('peers[0].slot',context),2,'The guest starts beside the host in grid slot 2');
message({type:'race-config',settings:{playerName:'VER',multiplayer:{self:'second',host:'first',npcs:false,laps:8,startAt:Date.now()+25000,players:[{id:'first',name:'Lewis Hamilton'},{id:'second',name:'Max Verstappen'}]}}});
assert.equal(vm.runInContext('peers[0].slot',context),1,'A joining racer sees the host in grid slot 1');

message({type:'race-config',settings:{multiplayer:{self:'first',host:'first',npcs:true,laps:2,startAt:Date.now()+65000,players:[{id:'first',name:'Lewis Hamilton'},{id:'second',name:'Max Verstappen'}]}}});
assert.equal(vm.runInContext('ai.bots[0].slot',context),3,'NPCs begin after the human drivers in slot 3');
assert.equal(vm.runInContext('ai.bots.length',context),12,'Two drivers and twelve NPCs fill fourteen places');
const raceCss=fs.readFileSync('public/race.css','utf8');
assert.match(raceCss,/bottom:calc\(clamp\(24px,8dvh,44px\) \+ env\(safe-area-inset-bottom\)\)/,'Landscape pedals sit above the screen bottom');
assert.match(raceCss,/width:clamp\(78px,11vw,106px\);height:clamp\(70px,19dvh,88px\)/,'Mobile controls use thumb-sized targets');
const raceJs=fs.readFileSync('public/race.js','utf8');
assert.match(raceJs,/new V3\(0,\.84\+sh\*\.3,\.1\)/,'Mobile cockpit restores the desktop steering-wheel POV');
assert.match(raceJs,/for\(let i=0;i<steps;i\+\+\)update\(dt\)/,'Slow frames use stable substeps');
console.log('Race smoke passed: model load, 13-sample NPC placement, two-thumb touch, low-FPS physics, cockpit POV and pause/exit.');
