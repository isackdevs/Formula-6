// Exercise the actual mobile/WebView branch, not only desktop pointer events.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import * as Three from 'three';

class Renderer {setPixelRatio(value){this.ratio=value}setSize(){}render(){}}
class FakeImage {set src(value){this._src=value;queueMicrotask(()=>this.onload?.())}}
const ctx2d=new Proxy({},{get:(target,name)=>target[name]??(()=>{})});
const elements=new Map(),docListeners={},listeners={},frames=[],messages=[];
function element(id){
 if(elements.has(id))return elements.get(id);
 const events={},classes=new Set();
 const el={id,dataset:{},style:{},hidden:false,checked:true,value:70,children:[],
  classList:{add:x=>classes.add(x),remove:x=>classes.delete(x),toggle:(x,on)=>on?classes.add(x):classes.delete(x),contains:x=>classes.has(x)},
  addEventListener:(kind,fn)=>{(events[kind]??=[]).push(fn)},dispatch:(kind,e)=>(events[kind]||[]).forEach(fn=>fn(e)),
  getContext:()=>ctx2d,setPointerCapture(){},appendChild(child){this.children.push(child)},append(...children){children.forEach(child=>this.appendChild(child))},offsetWidth:150,
  setAttribute(){},
 };
 if(id==='lights')el.children=Array.from({length:5},()=>({classList:{toggle(){},remove(){}}}));
 elements.set(id,el);return el;
}
const drives=['a','d','s','w'].map(key=>Object.assign(element('drive'+key),{dataset:{drive:key}}));
const weather=[0,1,2].map(i=>Object.assign(element('weather'+i),{dataset:{weather:String(i)}}));
const difficulties=['easy','normal','hard'].map(v=>Object.assign(element('difficulty'+v),{dataset:{difficulty:v}}));
const document={hidden:false,getElementById:element,addEventListener:(type,fn)=>{(docListeners[type]??=[]).push(fn)},
 createElement:tag=>Object.assign(element('created'+elements.size),{tagName:tag,width:200,height:130}),
 querySelectorAll:selector=>selector==='[data-drive]'?drives:selector==='[data-weather]'?weather:selector==='[data-difficulty]'?difficulties:[]};
const window={ontouchstart:null,AudioContext:class{constructor(){throw Error('No audio device in smoke test')}},addEventListener:(kind,fn)=>{(listeners[kind]??=[]).push(fn)}};
const ctx=vm.createContext({THREE:{...Three,WebGLRenderer:Renderer},Image:FakeImage,document,window,
 innerWidth:920,innerHeight:420,devicePixelRatio:2.5,matchMedia:()=>({matches:true}),addEventListener:window.addEventListener,
 parent:{postMessage:data=>messages.push(data)},location:{origin:'http://localhost'},
 requestAnimationFrame:fn=>frames.push(fn),performance:{now:()=>0},
 fetch:async path=>{assert.equal(path,'/race-car-lod.bin');return new Response(fs.readFileSync('public/race-car-lod.bin'))},
 atob,Blob,Response,DecompressionStream,Uint8Array,Int16Array,Float32Array,setTimeout:()=>0,clearTimeout:()=>{},console});
for(const script of ['race-data','race-car-lod-meta','race-ai','race-timing','race'])vm.runInContext(fs.readFileSync(`public/${script}.js`,'utf8'),ctx);
await new Promise(resolve=>setTimeout(resolve,500));
assert(messages.some(m=>m.type==='race-ready'),'Mobile LOD and textures load');
assert(vm.runInContext('touchDisplay',ctx),'The mobile branch is active');
assert(vm.runInContext('ai.parts[0].mesh.geometry.index.count < car.children[0].children[0].children[0].geometry.index.count',ctx),'Mobile uses reduced Mercedes geometry');
assert(vm.runInContext('ai.haloParts.some(mesh=>mesh.geometry.index.count===1698*3)',ctx),'Mobile halo state also includes the separated round head');
assert(vm.runInContext('ai.haloParts.some(mesh=>mesh.geometry.index.count===96)',ctx),'Mobile Halo Off includes the exact eye-line cap');
assert.equal(vm.runInContext(`(()=>{const geo=ai.parts.find(part=>part.mesh.userData.materialName==='mercedes_detail.007'&&!ai.haloParts.includes(part.mesh)).mesh.geometry,p=geo.attributes.position,a=geo.index.array;let count=0;for(let i=0;i<a.length;i+=3)if([a[i],a[i+1],a[i+2]].every(j=>Math.abs(p.getX(j))<.01&&p.getY(j)>.82&&p.getY(j)<.84&&p.getZ(j)>.505&&p.getZ(j)<.518))count++;return count})()`,ctx),0,'Reduced mobile NPC/remote geometry does not reintroduce the black dot');
assert(vm.runInContext("ai.parts.find(part=>part.mesh.userData.materialName==='mercedes_paint.007'&&!ai.haloParts.includes(part.mesh)).mesh.geometry.index.count",ctx)>1000,'The rest of the mobile car paint remains');
assert(vm.runInContext("ai.parts.find(part=>part.mesh.userData.materialName==='mercedes_paint.007'&&!ai.haloParts.includes(part.mesh)).mesh.geometry.index.count < RACE_LOD['0:8'][1]",ctx),'The raw mobile paint LOD no longer contains a second unhideable round head');
assert(vm.runInContext('BASE*rsc',ctx)<=1,'Initial mobile render scale avoids expensive full-device DPR');
for(const fn of listeners.message||[])fn({origin:'http://localhost',data:{type:'start-race'}});
let now=0;
for(let i=0;i<370;i++){now+=1000/60;const next=frames.shift();assert(next,'Mobile frame missing');next(now)}
assert.equal(vm.runInContext('state',ctx),'run');
const gas=drives.find(b=>b.dataset.drive==='w'),left=drives.find(b=>b.dataset.drive==='a');
gas.dispatch('pointerdown',{pointerType:'touch',pointerId:8,preventDefault(){}});
assert.equal(vm.runInContext('touchK.w',ctx),undefined,'Android touch pointer event is not double-counted');
const touch=(type,changedTouches)=>{let prevented=false;for(const fn of docListeners[type]||[])fn({changedTouches,preventDefault(){prevented=true}});return prevented};
const first={identifier:101,target:gas},second={identifier:202,target:left};
assert(touch('touchstart',[first]),'Gas touch prevents scroll/zoom');
assert(touch('touchstart',[second]),'Second steering finger is accepted while gas is held');
assert.equal(vm.runInContext('touchK.w&&touchK.a',ctx),1,'Gas and left are held at once');
assert(gas.classList.contains('pressed')&&left.classList.contains('pressed'),'Both buttons immediately show their held state');
const oldSpeed=vm.runInContext('v',ctx),oldHeading=vm.runInContext('h',ctx);
for(let i=0;i<12;i++){now+=1000/60;frames.shift()(now)}
assert(vm.runInContext('v',ctx)>oldSpeed,'Gas accelerates while left is held');
assert.notEqual(vm.runInContext('h',ctx),oldHeading,'Left steers while gas is held');
assert(vm.runInContext('Math.abs(cam.position.y-car.localToWorld(new V3(0,.84,.1)).y)',ctx)<.05,'Mobile cockpit keeps the desktop wheel-height camera');
touch('touchend',[second]);assert.equal(vm.runInContext('touchK.w',ctx),1,'Lifting left does not release gas');
touch('touchcancel',[first]);assert.equal(vm.runInContext('touchK.w||touchK.a',ctx),0,'Cancelled touches release cleanly');
for(const fn of listeners.message||[])fn({origin:'http://localhost',data:{type:'race-config',settings:{multiplayer:{self:'first',host:'first',npcs:false,laps:1,startAt:Date.now()+65000,players:[{id:'first',name:'FIRST'},{id:'second',name:'SECOND'}]}}}});
assert.equal(vm.runInContext('remoteMeshes.length',ctx),vm.runInContext('ai.parts.length',ctx),'Mobile peers reuse the real Mercedes meshes');
assert(vm.runInContext('remoteMeshes[0].mesh.geometry===ai.parts[0].mesh.geometry',ctx),'Remote car shares the mobile Mercedes LOD geometry');
for(const fn of listeners.message||[])fn({origin:'http://localhost',data:{type:'race-config',settings:{halo:false}}});
assert(vm.runInContext('remoteMeshes.filter(part=>part.mesh.userData.haloPart).every(part=>!part.mesh.visible)',ctx),'Halo Off hides the black shell on remote cars too');
console.log('Mobile race passed: reduced geometry, wheel-height cockpit, simultaneous gas/steer and independent release.');
