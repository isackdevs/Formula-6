import * as THREE from 'three';
import {loadSepangFlyover} from './sepangFlyover';
import START_MUSIC from '../startinggrid.mp3';
import GRID_VIDEO from './assets/startinggrid.mp4';
import MULTI_GRID_VIDEO from './assets/multiplayer-grid.mp4';
import MULTI_GRID_DUEL from './assets/multiplayer-grid-duel.mp4';
import GRID_FALLBACK from './assets/grid-fallback.png';
import GRID_PORTRAIT from './assets/grid-driver-portrait.png';
import OPEN_IMG from './assets/opening.jpg';
import START_TITLE from './assets/start-title.png';
import OPEN_VID from './assets/opening.mp4';
import AERIAL_IMG from './assets/sepang-aerial.svg';
import playVid from './assets/play.mp4';
import menuVid from './assets/menu.mp4';
import settingsVid from './assets/settings.mp4';

const VIDS={play:playVid,menu:menuVid,settings:settingsVid};

export function mountFormula6(root){
const VW=1122,VH=792,P=(x,y)=>[x-VW/2,VH/2-y];
const cv=root.querySelector('#c'),hint=root.querySelector('#hint'),backBtn=root.querySelector('#back');
const coarsePointer=matchMedia('(pointer:coarse)').matches||navigator.maxTouchPoints>0;
const renderer=new THREE.WebGLRenderer({canvas:cv,antialias:!coarsePointer,powerPreference:'high-performance'});
// Keep the aerial view in the GPU budget, especially on high-DPI phones.
const maxAerialScale=coarsePointer?.8:1;
let aerialScale=Math.min(devicePixelRatio,maxAerialScale);
renderer.setPixelRatio(aerialScale);
const scene=new THREE.Scene(),cam=new THREE.OrthographicCamera(-1,1,1,-1,-10,10);

const bgU={t:{value:0},res:{value:new THREE.Vector2(1,1)},px:{value:0}};
const bg=new THREE.Mesh(new THREE.PlaneGeometry(2,2),new THREE.ShaderMaterial({uniforms:bgU,depthTest:false,
vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
fragmentShader:`varying vec2 u;uniform float t,px;uniform vec2 res;
void main(){
 float hz=.40;vec3 col;
 if(u.y>hz){float k=(u.y-hz)/(1.-hz);col=mix(vec3(.93,.94,.89),vec3(.72,.85,.93),pow(k,.6));}
 else{
  float d=hz-u.y;float asp=res.x/res.y;
  float lat=(u.x-.5+px)*asp/d*.16;
  float al=.18/d-t*2.2;
  float band=step(.5,fract(al*.5));
  vec3 grass=mix(vec3(.62,.76,.50),vec3(.67,.81,.55),band);
  vec3 road=vec3(.77,.79,.76);
  float a=abs(lat);
  col=grass;
  if(a<1.18){float kb=step(.5,fract(al*2.));col=mix(vec3(.93,.93,.90),vec3(.85,.28,.22),kb);}
  if(a<1.0)col=road+.015*band;
  if(a<.035&&fract(al)<.5)col=vec3(.96);
  col=mix(col,vec3(.90,.92,.88),smoothstep(.12,0.,d)*.9);
 }
 vec2 q=u-.5;col*=1.-dot(q,q)*.35;
 gl_FragColor=vec4(col,1.);}`}));
bg.frustumCulled=false;scene.add(bg);

const keyFrag=`varying vec2 u;uniform sampler2D map;uniform float tint;uniform vec4 m0,m1;
bool inR(vec4 m){return u.x>m.x&&u.x<m.z&&u.y>m.y&&u.y<m.w;}
void main(){vec3 c=texture2D(map,u).rgb;float d=1.-min(min(c.r,c.g),c.b);
 float a=smoothstep(0.,.12,d);vec3 o=a>0.001?clamp((c-(1.-a))/a,0.,1.):c;
 if(inR(m0)||inR(m1))a=0.;
 if(u.x<3./1122.||u.x>1.-4./1122.||u.y<3./792.||u.y>1.-4./792.)a=0.;
 o=mix(o,vec3(1.,.83,0.),tint);gl_FragColor=vec4(o,a);}`;
const keyVert='varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}';
const mr=r=>r?new THREE.Vector4(r[0]/VW,1-(r[1]+r[3])/VH,(r[0]+r[2])/VW,1-r[1]/VH):new THREE.Vector4(-1,-1,-1,-1);
function outline(w,h,r,t){
 const rr=(s,w,h,r)=>{s.moveTo(-w/2+r,-h/2);s.lineTo(w/2-r,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);s.lineTo(w/2,h/2-r);s.quadraticCurveTo(w/2,h/2,w/2-r,h/2);s.lineTo(-w/2+r,h/2);s.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);s.lineTo(-w/2,-h/2+r);s.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);};
 const s=new THREE.Shape();rr(s,w+t*2,h+t*2,r+t);const p=new THREE.Path();rr(p,w,h,r);s.holes.push(p);
 return new THREE.ShapeGeometry(s);}
const ym=()=>new THREE.MeshBasicMaterial({color:0xffd400,transparent:true,opacity:0,depthTest:false});
const bm=(c,o=1)=>new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:o,depthTest:false});
const at=(m,x,y,o)=>{m.position.set(...P(x,y),0);m.renderOrder=o;return m;};


const listeners=[];
const listen=(target,type,handler,options)=>{target.addEventListener(type,handler,options);listeners.push(()=>target.removeEventListener(type,handler,options));};
let disposed=false;
const timers=new Set();
const later=(fn,delay)=>{const id=setTimeout(()=>{timers.delete(id);if(!disposed)fn();},delay);timers.add(id);return id;};
const raf=(fn)=>requestAnimationFrame(t=>{if(!disposed)fn(t);});
const hasRVFC='requestVideoFrameCallback' in HTMLVideoElement.prototype;
function vtex(v){const t=new THREE.Texture(v);t.minFilter=t.magFilter=THREE.LinearFilter;t.generateMipmaps=false;
 const tick=()=>{if(disposed)return;if(!v.paused)t.needsUpdate=true;v.requestVideoFrameCallback(tick);};
 if(hasRVFC)v.requestVideoFrameCallback(tick);
 ['seeked','loadeddata'].forEach(e=>listen(v,e,()=>{t.needsUpdate=true;}));return t;}
function makeScreen(src,items,masks,liveAt,base=0){
 const v=document.createElement('video');v.muted=true;v.playsInline=true;v.preload='auto';v.src=src;
 const tex=vtex(v);
 const mkMat=()=>new THREE.ShaderMaterial({uniforms:{map:{value:tex},tint:{value:0},m0:{value:mr(masks[0])},m1:{value:mr(masks[1])}},vertexShader:keyVert,fragmentShader:keyFrag,transparent:true,depthTest:false});
 const stage=new THREE.Group();stage.visible=false;scene.add(stage);
 const main=new THREE.Mesh(new THREE.PlaneGeometry(VW,VH),mkMat());main.renderOrder=1+base;stage.add(main);
 const pad=10;
 items.forEach(b=>{
  b.cx=b.x+b.w/2;b.cy=b.y+b.h/2;b.r=b.r||16;b.h_=0;b.k=9;
  if(b.crop){
   const g=new THREE.PlaneGeometry(b.w+pad*2,b.h+pad*2);
   const u0=(b.x-pad)/VW,u1=(b.x+b.w+pad)/VW,v1=1-(b.y-pad)/VH,v0=1-(b.y+b.h+pad)/VH;
   g.setAttribute('uv',new THREE.BufferAttribute(new Float32Array([u0,v1,u1,v1,u0,v0,u1,v0]),2));
   b.clone=at(new THREE.Mesh(g,mkMat()),b.cx,b.cy,2+base);b.clone.visible=false;stage.add(b.clone);}
  b.ring=at(new THREE.Mesh(outline(b.w-4,b.h-4,b.r,b.t||7),ym()),b.cx,b.cy,3+base);stage.add(b.ring);
  b.burst=at(new THREE.Mesh(outline(b.w,b.h,b.r,4),ym()),b.cx,b.cy,3+base);stage.add(b.burst);
 });
 return {v,tex,stage,items,liveAt,extras:new THREE.Group()};
}

const state={vol:.7,halo:true,weather:0,difficulty:'normal',playerName:'YOU',profile:null};
listen(root,'f6-profile',event=>{
  const racer=event.detail;
  state.playerName=/^[A-Z0-9]{3}$/.test(racer?.code)?racer.code:'YOU';
  state.profile=racer?.name&&Number.isInteger(racer.number)?racer:null;
  const plate=root.querySelector('#gridPlayerPlate');
  plate.hidden=!state.profile;
  if(state.profile){root.querySelector('#gridPlayerName').textContent=state.profile.name;root.querySelector('#gridPlayerNumber').textContent='#'+state.profile.number}
});
const difficultyControl=root.querySelector('#menuDifficulty');
function setDifficulty(value){
 if(!['easy','normal','hard'].includes(value))return;
 state.difficulty=value;
 difficultyControl.querySelectorAll('button').forEach(b=>{
  const selected=b.dataset.menuDifficulty===value;
  b.classList.toggle('selected',selected);b.setAttribute('aria-pressed',String(selected));
 });
}
difficultyControl.querySelectorAll('button').forEach(b=>listen(b,'click',()=>setDifficulty(b.dataset.menuDifficulty)));
setDifficulty('normal');
const slider={x0:40,x1:470,y:285};
const W=[0,1,2];
const menu=makeScreen(VIDS.menu,[
 {n:'play',x:410,y:295,w:357,h:119,crop:1,act(){later(()=>go('play'),280);}},
 {n:'settings',x:410,y:435,w:357,h:118,crop:1,act(){later(()=>go('settings'),280);}},
 {n:'exit',x:410,y:575,w:357,h:118,crop:1,act(){}}],[],2.6);
const setItems=[
 {n:'halo',x:673,y:269,w:367,h:84,crop:1,r:10,act(){state.halo=!state.halo;}},
 ...[[426,0],[527,1],[634,2]].map(([y,i])=>({n:'w'+i,x:31,y,w:366,h:83,crop:1,r:10,act(){setW(i);}})),
 ...[[417,0],[524,1],[630,2]].map(([y,i])=>({n:'b'+i,x:423,y,w:90,h:89,r:18,nav:0,act(){setW(i);}}))];
const sett=makeScreen(VIDS.settings,setItems,[[26,270,458,30],[535,546,312,50]],2.4);
function setW(i){state.weather=i;ticks.forEach((t,j)=>{if(j===i)t.k=0;});}

// Use a pre-rendered transparent title so an undecoded video frame never flashes black.
const startG=new THREE.Group();scene.add(startG);
const titleMesh=at(new THREE.Mesh(new THREE.PlaneGeometry(VW,228),new THREE.MeshBasicMaterial({transparent:true,depthTest:false})),561,320,5);
titleMesh.visible=false;
startG.add(titleMesh);
const titleTexture=new THREE.TextureLoader().load(START_TITLE,()=>{
  if(!disposed)titleMesh.visible=true;
});
titleMesh.material.map=titleTexture;
const pc=document.createElement('canvas');pc.width=1024;pc.height=96;const pcx=pc.getContext('2d');
pcx.fillStyle='#111';pcx.font='700 44px "Trebuchet MS",system-ui,sans-serif';pcx.textAlign='center';pcx.textBaseline='middle';pcx.fillText('Click or press any key to begin',512,48);
const promptM=at(new THREE.Mesh(new THREE.PlaneGeometry(720,67.5),new THREE.MeshBasicMaterial({map:new THREE.CanvasTexture(pc),transparent:true,depthTest:false})),561,480,5);startG.add(promptM);
let lastV=-1;
// play popup: dimmed backdrop, cream panel, and the mode video on top
const PSC=.8;let popT=1;
const dim=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:0x101810,transparent:true,opacity:0,depthTest:false}));
dim.renderOrder=10;dim.visible=false;dim.frustumCulled=false;scene.add(dim);
const playItems=[
 {n:'single',x:12,y:308,w:574,h:468,r:8,t:4,pop:.012,hs:0,act(){startLoading();}},
 {n:'multi',x:598,y:308,w:510,h:468,r:8,t:4,pop:.012,hs:0,act(){root.dispatchEvent(new Event('f6-multiplayer'))}}];
const plays=makeScreen(VIDS.play,playItems,[],2.4,10);
const rf=(w,h,r)=>{const s=new THREE.Shape();s.moveTo(-w/2+r,-h/2);s.lineTo(w/2-r,-h/2);s.quadraticCurveTo(w/2,-h/2,w/2,-h/2+r);s.lineTo(w/2,h/2-r);s.quadraticCurveTo(w/2,h/2,w/2-r,h/2);s.lineTo(-w/2+r,h/2);s.quadraticCurveTo(-w/2,h/2,-w/2,h/2-r);s.lineTo(-w/2,-h/2+r);s.quadraticCurveTo(-w/2,-h/2,-w/2+r,-h/2);return new THREE.ShapeGeometry(s);};
const pf=new THREE.Mesh(rf(VW,VH,22),bm(0xf6ecd9));pf.renderOrder=10.2;plays.stage.add(pf);
const pb=new THREE.Mesh(outline(VW,VH,22,18),bm(0x6b7f5a));pb.renderOrder=10.3;plays.stage.add(pb);
playItems.forEach(b=>{b.fillM=at(new THREE.Mesh(new THREE.PlaneGeometry(b.w,b.h),bm(0xffd400,0)),b.cx,b.cy,10.6);plays.stage.add(b.fillM);});
// settings-only widgets: volume slider, ticks, halo lamp, percent label
const ex=sett.extras;sett.stage.add(ex);const fadeM=[];
const addM=(mesh)=>{ex.add(mesh);fadeM.push(mesh.material);return mesh;};
const trackW=slider.x1-slider.x0;
const track=addM(at(new THREE.Mesh(new THREE.PlaneGeometry(trackW,10),bm(0xd2d2cc)),(slider.x0+slider.x1)/2,slider.y,4));
const fill=addM(at(new THREE.Mesh(new THREE.PlaneGeometry(1,10),bm(0xc4161c)),slider.x0,slider.y,5));
const knob=new THREE.Group();ex.add(knob);
const kd=new THREE.Mesh(new THREE.CircleGeometry(13,32),bm(0xffffff)),kr=new THREE.Mesh(new THREE.RingGeometry(12,18,32),bm(0xc4161c));
kd.renderOrder=7;kr.renderOrder=6;knob.add(kr,kd);fadeM.push(kd.material,kr.material);
const kh=new THREE.Mesh(new THREE.RingGeometry(20,26,40),ym());kh.renderOrder=8;knob.add(kh);
const lbl=document.createElement('canvas');lbl.width=256;lbl.height=80;const lx=lbl.getContext('2d');
const ltex=new THREE.CanvasTexture(lbl);
const lmesh=addM(at(new THREE.Mesh(new THREE.PlaneGeometry(128,40),new THREE.MeshBasicMaterial({map:ltex,transparent:true,depthTest:false})),548,slider.y,5));
let lastPct=-1;
function drawLbl(){const p=Math.round(state.vol*100);if(p===lastPct)return;lastPct=p;lx.clearRect(0,0,256,80);lx.fillStyle='#000';lx.font='italic 800 46px "Arial Black",Trebuchet MS,sans-serif';lx.textAlign='left';lx.textBaseline='middle';lx.fillText(p+'%',10,42);ltex.needsUpdate=true;}
const lamp=addM(at(new THREE.Mesh(new THREE.CircleGeometry(15,32),bm(0x2e9e4f)),1081,311,5));
const ticks=W.map(i=>{const g=new THREE.Group();const [cx,cy]=[468,[462,569,675][i]];
 const st=(a,b,t)=>{const dx=b[0]-a[0],dy=b[1]-a[1],L=Math.hypot(dx,dy);const m=new THREE.Mesh(new THREE.PlaneGeometry(L+t,t),bm(0xc4161c));m.position.set((a[0]+b[0])/2,(a[1]+b[1])/2,0);m.rotation.z=Math.atan2(dy,dx);m.renderOrder=6;g.add(m);fadeM.push(m.material);};
 st([-22,-2],[-6,-20],9);st([-6,-20],[24,22],9);
 at(g,cx,cy,6);g.k=9;ex.add(g);return g;});

const scr={menu,settings:sett,play:plays,start:{v:menu.v,items:[],liveAt:0}};let cur='start';
function go(to){cur=to;root.dispatchEvent(new CustomEvent('f6-screen',{detail:sequence==='idle'?to:'sequence'}));difficultyControl.hidden=to!=='settings';difficultyControl.style.opacity='0';difficultyControl.style.pointerEvents='none';menu.stage.visible=to==='menu'||to==='play';sett.stage.visible=to==='settings';plays.stage.visible=to==='play';dim.visible=to==='play';popT=0;if(to==='play'){menu.items.forEach(b=>{b.h_=0;b.ring.material.opacity=0;if(b.clone)b.clone.visible=false;});plays.v.currentTime=0;plays.v.play().catch(()=>{});}else plays.v.pause();
 if(to==='settings'){sett.v.currentTime=0;sett.v.play().catch(()=>{});}
 else{sett.v.pause();}
 backBtn.style.display=to!=='menu'?'block':'none';sel=-1;
 hint.textContent=to==='play'?'Choose Single Player or Multiplayer. Esc or Back closes this.':to==='settings'?'Drag the slider, tick a weather option, toggle the halo. Esc goes back.':'Hover a button and click it. Arrow keys and Enter work too. Press R to replay the intro.';}
listen(backBtn,'click',()=>go('menu'));
function begin(){if(cur!=='start')return;cur='menu';root.dispatchEvent(new CustomEvent('f6-screen',{detail:'menu'}));kbd=false;startG.visible=false;menu.stage.visible=true;[menu,sett,plays].forEach(s=>{s.v.muted=false;s.v.volume=state.vol;});menu.v.currentTime=0;menu.v.play().catch(()=>{});hint.textContent='Hover a button and click it. Arrow keys and Enter work too. Press R to replay the intro.';hint.style.display='';}
menu.stage.visible=false;hint.style.display='none';
listen(menu.v,'ended',()=>{});

let S=1,mx=-1e4,my=-1e4,sel=-1,kbd=false,par=0,drag=false;
let flyover=null,flyoverPromise=null,flyoverStart=0,lastAerialRender=0,sequence='idle',sequenceId=0;
let aerialFrameMs=coarsePointer?33:20;
let slowAerialFrames=0;
function resize(){const w=innerWidth,h=innerHeight;renderer.setSize(w,h,false);
 cam.left=-w/2;cam.right=w/2;cam.top=h/2;cam.bottom=-h/2;cam.updateProjectionMatrix();
 S=Math.min(w/VW,h/VH)*1.02;difficultyControl.style.setProperty('--settings-scale',String(S));[menu,sett].forEach(s=>s.stage.scale.setScalar(S));plays.stage.scale.setScalar(S*PSC);startG.scale.setScalar(S);dim.scale.set(w,h,1);bgU.res.value.set(w,h);flyover?.resize(w,h);}
listen(window,'resize',resize);resize();

const A=()=>scr[cur];
const live=()=>{const s=A();return s.v.ended||s.v.currentTime>s.liveAt;};
const SS=()=>cur==='play'?plays.stage.scale.x:S;const vx=()=>(mx-innerWidth/2)/SS()+VW/2,vy=()=>(my-innerHeight/2)/SS()+VH/2;
const onSlider=()=>cur==='settings'&&live()&&vx()>slider.x0-30&&vx()<slider.x1+30&&Math.abs(vy()-slider.y)<26;
function hit(){const x=vx(),y=vy();return A().items.findIndex(b=>x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h);}
let ac;function blip(f=660){try{ac=ac||new (window.AudioContext||window.webkitAudioContext)();const o=ac.createOscillator(),g=ac.createGain();o.type='square';o.frequency.value=f;g.gain.value=.12*state.vol;g.gain.exponentialRampToValueAtTime(.0001,ac.currentTime+.09);o.connect(g);g.connect(ac.destination);o.start();o.stop(ac.currentTime+.1);}catch(e){}}
function press(i){const it=A().items[i];if(!it||!live())return;it.k=0;it.act();blip(520+i*90);}
function setVol(){state.vol=Math.max(0,Math.min(1,(vx()-slider.x0)/trackW));}
listen(cv,'pointermove',e=>{mx=e.clientX;my=e.clientY;kbd=false;par=(e.clientX/innerWidth-.5)*.06;if(drag)setVol();});
listen(cv,'pointerdown',e=>{mx=e.clientX;my=e.clientY;kbd=false;if(cur==='start'){begin();return;}if(sequence!=='idle')return;const m=scr.menu.v;if(m.paused&&!m.ended&&cur==='menu')m.play();
 if(cur==='play'&&live()&&(vx()<-16||vx()>VW+16||vy()<-16||vy()>VH+16)){go('menu');return;}if(onSlider()){drag=true;cv.setPointerCapture(e.pointerId);setVol();return;}press(hit());});
const endDrag=()=>{if(drag){drag=false;blip(700);}};
listen(cv,'pointerup',endDrag);listen(cv,'pointercancel',endDrag);
listen(cv,'pointerleave',()=>{if(!drag)mx=my=-1e4;});
listen(window,'keydown',e=>{if(root.querySelector('.multiBackdrop')||document.activeElement?.closest?.('.titleProfile'))return;
 if(cur==='start'){if(!['Shift','Control','Alt','Meta','CapsLock'].includes(e.key)){begin();e.preventDefault();}return;}
 if(sequence!=='idle')return;
 if(e.key==='r'||e.key==='R'){A().v.currentTime=0;A().v.play();return;}
 if(e.key==='Escape'&&cur!=='menu'){go('menu');return;}
 if(!live())return;
 const nav=A().items.map((b,i)=>b.nav===0?-1:i).filter(i=>i>=0);
 const dn=e.key==='ArrowDown'||(cur==='play'&&e.key==='ArrowRight'),up=e.key==='ArrowUp'||(cur==='play'&&e.key==='ArrowLeft');
 if(dn||up){kbd=true;const p=nav.indexOf(sel);const d=dn?1:-1;sel=nav[p<0?0:(p+d+nav.length)%nav.length];e.preventDefault();}
 if(cur==='settings'&&(e.key==='ArrowLeft'||e.key==='ArrowRight')){state.vol=Math.max(0,Math.min(1,state.vol+(e.key==='ArrowRight'?.05:-.05)));blip(700);}
 if(e.key==='Enter'&&sel>=0)press(sel);});

const reduce=matchMedia('(prefers-reduced-motion: reduce)').matches;

// --- Loading, cinematic, flyovers and starting-grid video ---
const loadScr=root.querySelector('#loadscr');
const loadImg=root.querySelector('#loadimg');
const loadProgress=root.querySelector('#loadprogress');
const loadBar=root.querySelector('#loadbar');
const loadLbl=root.querySelector('#loadlbl');
const loadPct=root.querySelector('#loadpct');
const cinScr=root.querySelector('#cinscr');
const cinVid=root.querySelector('#cinvid');
const gridScr=root.querySelector('#gridscr');
const gridVid=root.querySelector('#gridvid');
const gridPlayerPlate=root.querySelector('#gridPlayerPlate');
const multiGridIntro=root.querySelector('#multiGridIntro');
const aerialFallback=root.querySelector('#aerialFallback');
aerialFallback.style.backgroundImage=`url(${AERIAL_IMG})`;
let multiplayer=null;
const raceFrame=root.querySelector('#raceframe');
let raceReady=false,raceRendered=false,raceFadeStart=0,gridLastTime=0,gridLastProgressWall=0,gridShowAt=0,gridSegments=[],gridDuel=false,gridLastSeek=0,gridShotShownAt=0,gridTransitionPending=false;
const shade=root.querySelector('#sequenceShade');
const aerialStatus=root.querySelector('#aerialStatus');
const sponsors=root.querySelector('#sepangSponsors');
const soundButton=root.querySelector('#enableSound');
const music=new Audio(START_MUSIC);
music.preload='auto';
loadImg.src=OPEN_IMG;
cinVid.src=OPEN_VID;
gridVid.src=GRID_VIDEO;
gridVid.muted=true; // The uninterrupted startinggrid.mp3 is the only soundtrack.
gridVid.preload='auto';
listen(gridVid,'ended',()=>{if(sequence==='gridVideo'||sequence==='gridStarting')beginRaceTransition();});
listen(window,'message',event=>{
  if(event.origin!==location.origin||event.source!==raceFrame.contentWindow)return;
  if(event.data?.type==='race-ready'){
    raceReady=true;
    raceFrame.contentWindow.postMessage({type:'race-config',settings:{weather:state.weather,halo:state.halo,volume:state.vol,difficulty:state.difficulty,playerName:state.playerName,multiplayer}},location.origin);
    if(sequence==='raceStarting')raceFrame.contentWindow.postMessage({type:'prepare-race'},location.origin);
  }
  if(event.data?.type==='race-rendered'&&sequence==='raceStarting'){raceRendered=true;revealRace();}
  if(event.data?.type==='race-settings'&&sequence==='race'){
    const settings=event.data.settings;
    if(settings && Number.isInteger(settings.weather)&&settings.weather>=0&&settings.weather<=2)setW(settings.weather);
    if(settings && typeof settings.halo==='boolean')state.halo=settings.halo;
    if(settings && Number.isFinite(settings.volume))state.vol=Math.max(0,Math.min(1,settings.volume));
    if(settings && typeof settings.difficulty==='string')setDifficulty(settings.difficulty);
  }
  if(event.data?.type==='race-state'&&multiplayer&&sequence==='race')root.dispatchEvent(new CustomEvent('f6-race-state',{detail:{position:event.data.position,npcs:event.data.npcs}}));
  if(event.data?.type==='race-exit'&&sequence==='race')exitRace();
});
listen(root,'f6-start-multiplayer',event=>{if(sequence!=='idle')return;multiplayer=event.detail;startLoading();});
listen(root,'f6-multi-snapshot',event=>{if(multiplayer&&raceReady)raceFrame.contentWindow?.postMessage({type:'race-snapshot',players:event.detail.players,npcs:event.detail.npcs},location.origin)});
listen(root,'f6-multi-ping',event=>{if(multiplayer&&raceReady)raceFrame.contentWindow?.postMessage({type:'race-ping',ms:event.detail},location.origin)});
listen(root,'f6-multi-ended',()=>{if(!multiplayer)return;if(sequence==='race')exitRace();else {raceFrame.removeAttribute('src');raceReady=false;loadScr.style.display='none';multiGridIntro.hidden=true;cinVid.pause();if(flyover){flyover.dispose();flyover=null;flyoverPromise=null}endSequence(250)}});
listen(root,'f6-multi-finished',event=>{if(multiplayer&&raceReady)raceFrame.contentWindow?.postMessage({type:'race-finished',winner:event.detail},location.origin)});
listen(soundButton,'click',()=>{
  music.play().then(()=>{soundButton.hidden=true;}).catch(()=>{});
});

function prepareFlyover(){
  if(flyoverPromise||coarsePointer)return; // Avoid decoding the 17 MB GLB on the mobile main thread.
  // Bound a stalled network/model decode; never strand the player under black.
  let expired=false;
  const loading=loadSepangFlyover();
  const deadline=new Promise((_,reject)=>{
    const id=setTimeout(()=>{expired=true;reject(new Error('Aerial model load timed out'))},8000);
    loading.finally(()=>clearTimeout(id)).catch(()=>{});
  });
  loading.then(model=>{if(expired||disposed)model.dispose()}).catch(()=>{});
  flyoverPromise=Promise.race([loading,deadline]).then(model=>{
    if(disposed)return null;
    flyover=model;
    flyover.resize(innerWidth,innerHeight);
    return model;
  }).catch(error=>{
    console.error('Sepang model could not be loaded',error);
    return null;
  });
}

function startLoading(){
  if(sequence!=='idle')return;
  sequence='loading';
  root.dispatchEvent(new CustomEvent('f6-screen',{detail:'sequence'}));
  difficultyControl.hidden=true;
  [menu.v,sett.v,plays.v].forEach(v=>v.pause());
  raceReady=false;raceRendered=false;
  if(!coarsePointer)raceFrame.src='/race.html'; // Phones load during the opening film instead of blocking the grid.
  prepareFlyover();
  loadScr.style.display='flex';
  loadScr.style.opacity='0';
  sponsors.style.opacity='0';
  loadProgress.style.opacity='1';
  loadProgress.style.transition='';
  loadBar.style.width='0%';
  loadPct.textContent='0%';
  loadLbl.textContent='LOADING...';
  raf(()=>{loadScr.style.opacity='1';});
  // The play popup remains visible under the fade; don't jump to the menu yet.
  later(()=>{go('menu');runLoadingBar();},650);
}

function runLoadingBar(){
  const DUR=4000, START=performance.now();
  function tick(now){
    if(sequence!=='loading')return;
    const raw=Math.min((now-START)/DUR,1);
    const eased=1-Math.pow(1-raw,2);
    const pct=Math.round(eased*100);
    loadBar.style.width=pct+'%';
    loadPct.textContent=pct+'%';
    if(raw<1){raf(tick);return;}
    loadLbl.textContent='DONE!';
    loadProgress.style.transition='opacity .6s';
    loadProgress.style.opacity='0';
    later(playCinematic,700);
  }
  raf(tick);
}

// The original grid film has seven two-car shots in reverse grid order.
// Multiplayer uses its derived blank-caption version, preserving the supplied
// title, Mercedes sidewalls, red markers and transitions. Only real names and
// race positions are superimposed; the baked Russell/PLAYER/NPC captions are gone.
const GRID_SHOTS=[
 {start:4.4,end:8.9,slots:[13,14]},
 {start:9.0,end:14.3,slots:[11,12]},
 {start:14.5,end:19.2,slots:[9,10]},
 {start:19.3,end:23.7,slots:[7,8]},
 {start:23.8,end:28.8,slots:[5,6]},
 {start:28.9,end:33.0,slots:[3,4]},
 {start:33.1,end:37.85,slots:[1,2]}
];
function gridTimeline(){
 if(gridDuel)return [{start:0,end:4.35,slots:null},{start:4.35,end:9.1,slots:[1,2]}];
 const shots=multiplayer.npcs?GRID_SHOTS:GRID_SHOTS.filter(shot=>shot.slots[0]<=multiplayer.players.length);
 return [{start:0,end:4.35,slots:null},...shots];
}
function gridPosition(n){return n+(n%10===1&&n%100!==11?'ST':n%10===2&&n%100!==12?'ND':n%10===3&&n%100!==13?'RD':'TH')}
function showGridShot(shot){
 if(multiplayer&&shot?.slots?.includes(1)&&!gridShotShownAt)gridShotShownAt=Date.now();
 if(!shot?.slots){multiGridIntro.classList.remove('active');multiGridIntro.dataset.shot='';return;}
 if(multiGridIntro.dataset.shot===String(shot.slots[0]))return;
 multiGridIntro.dataset.shot=String(shot.slots[0]);
 multiGridIntro.replaceChildren();
 shot.slots.forEach((slot,index)=>{
  const racer=multiplayer.players[slot-1],card=document.createElement('div');card.className='gridFilmDriver';
  // The source film retains its exact outlined numerals at their own positions.
  // Only its incorrect 1TH/2TH/3TH suffixes need a live correction.
  if(slot<=3){const suffix=document.createElement('strong');suffix.className='gridFilmSuffix';suffix.textContent=gridPosition(slot).slice(-2);card.append(suffix)}
  if(racer||multiplayer.npcs){const portrait=document.createElement('img');portrait.className='gridFilmPortrait';portrait.src=GRID_PORTRAIT;portrait.alt='';card.append(portrait)}
  const name=document.createElement('b');
  name.textContent=racer?.name||(multiplayer.npcs?`NPC ${slot-multiplayer.players.length}`:'EMPTY');
  const number=document.createElement('small');number.textContent=racer?`#${racer.number} · @${racer.username||'racer'}`:'';
  card.append(name,number);multiGridIntro.append(card);
 });
 multiGridIntro.hidden=false;multiGridIntro.classList.add('active');
}
// Captions follow the frame that actually reached the screen, not the seek
// request: currentTime advances before H.264 has decoded its new picture.
function onGridDecoded(time){
 if(!multiplayer||!['gridStarting','gridVideo'].includes(sequence)||gridVid.seeking)return;
 if(!gridShowAt)gridShowAt=Date.now()-Math.min(time,1)*1000;
 if(Math.abs(gridVid.currentTime-time)>.65)return;
 const shot=gridDuel?(time>=4.5?{slots:[1,2]}:null):GRID_SHOTS.find(part=>time>=part.start+.12&&time<part.end);
 showGridShot(shot);
}
function syncMultiplayerGrid(force=false){
 if(!multiplayer||!gridShowAt||!['gridStarting','gridVideo'].includes(sequence))return;
 const elapsed=Math.max(0,(Date.now()-gridShowAt)/1000);
 let remaining=elapsed,shot=gridSegments.at(-1);
 for(const part of gridSegments){
  const duration=part.end-part.start;
  if(remaining<duration){shot=part;break;}
  remaining-=duration;
 }
 const total=gridSegments.reduce((sum,part)=>sum+part.end-part.start,0);
 if(elapsed>=total){
  if(force||gridVid.ended||gridVid.duration&&gridVid.currentTime>=gridVid.duration-.2)beginRaceTransition();
  return;
 }
 const target=Math.min(shot.end-.04,shot.start+remaining);
 if(!gridVid.seeking&&(force||!gridDuel&&(gridVid.currentTime<shot.start-.15||gridVid.currentTime>shot.end+.15))&&Date.now()-gridLastSeek>700){
  // Hide old captions until a frame from the new shot has decoded.
  multiGridIntro.classList.remove('active');multiGridIntro.dataset.shot='';gridLastSeek=Date.now();gridVid.currentTime=target;
 }
}

function playCinematic(){
  if(sequence!=='loading')return; // A multiplayer disconnect can cancel the loading bar.
  sequence='video';
  const playback=++sequenceId;
  cinScr.style.display='flex';
  cinScr.style.opacity='0';
  cinVid.muted=false;
  cinVid.volume=state.vol;
  cinVid.currentTime=0;
  if(coarsePointer)later(()=>{if(sequence==='video'&&!raceFrame.getAttribute('src'))raceFrame.src='/race.html'},11000);
  const onPlaying=()=>{
    raf(()=>{cinScr.style.opacity='1';});
    later(()=>{loadScr.style.display='none';cinScr.style.background='#000';},700);
  };
  const finish=()=>{
    if(sequence!=='video'||playback!==sequenceId)return;
    cinVid.removeEventListener('playing',onPlaying);
    cinVid.removeEventListener('ended',finish);
    // Keep the screen completely black for two seconds after the video.
    shade.style.transition='none';
    shade.style.display='block';
    shade.classList.add('active');
    shade.style.opacity='1';
    cinScr.style.display='none';
    cinScr.style.opacity='0';
    cinScr.style.background='transparent';
    loadScr.style.display='none';
    sequence='black';
    later(beginMusicAndFlyover,2000);
  };
  later(()=>{if(sequence==='video'&&playback===sequenceId)finish();},35000);
  listen(cinVid,'playing',onPlaying,{once:true});
  listen(cinVid,'ended',finish,{once:true});
  cinVid.play().catch(()=>{
    cinVid.muted=true;
    cinVid.play().catch(finish);
  });
}

function beginMusicAndFlyover(){
  if(sequence!=='black')return;
  const playback=sequenceId;
  aerialStatus.textContent='Loading aerial view…';
  if(!coarsePointer)later(()=>{if(sequence==='black')aerialStatus.hidden=false;},350);
  // Mobile uses a light track-derived aerial rather than decoding the huge GLB.
  // Desktop also uses it if the model misses its deadline; neither path skips the grid.
  Promise.resolve(flyoverPromise).then(model=>{
    if(disposed||sequence!=='black'||playback!==sequenceId)return;
    aerialStatus.hidden=true;
    music.currentTime=0;music.volume=state.vol;
    music.play().catch(()=>{if(!disposed&&sequence!=='idle')soundButton.hidden=false;});
    sequence='flyover';hint.style.display='none';flyoverStart=performance.now();
    if(model){
      flyover.update(0);
      renderer.render(flyover.scene,flyover.camera);
    }else{
      aerialFallback.hidden=false;
      aerialFallback.classList.add('active');
    }
    shade.style.transition='opacity .9s ease';
    raf(()=>{shade.style.opacity='0';sponsors.style.opacity='1';});
    later(()=>{sponsors.style.opacity='0';},10000);
  });
}

// Keep rendering the track beneath the transparent video layer until the
// first decoded frame is actually playing. This prevents a black flash on load.
function beginGridVideo(){
  if(sequence!=='flyover')return;
  sequence='gridStarting';
  gridLastProgressWall=Date.now();gridLastTime=0;
  gridPlayerPlate.hidden=!state.profile||!!multiplayer;gridPlayerPlate.classList.remove('active');
  multiGridIntro.hidden=true;multiGridIntro.classList.remove('active');multiGridIntro.dataset.shot='';
  gridDuel=!!multiplayer&&!multiplayer.npcs&&multiplayer.players.length===2;
  gridVid.style.display='block';gridVid.src=multiplayer?(gridDuel?MULTI_GRID_DUEL:MULTI_GRID_VIDEO):GRID_VIDEO;
  gridSegments=multiplayer?gridTimeline():[];gridShowAt=0;gridLastSeek=0;gridShotShownAt=0;gridTransitionPending=false;
  gridVid.currentTime=0;
  if(!raceFrame.getAttribute('src'))raceFrame.src='/race.html';
  gridScr.style.display='flex';gridScr.style.backgroundImage='';
  gridScr.style.opacity='0';
  const reveal=()=>{
    if(disposed||sequence!=='gridStarting')return;
    aerialStatus.hidden=true;
    raf(()=>{gridScr.style.opacity='1';});
    later(()=>{if(sequence==='gridStarting')sequence='gridVideo';},900);
  };
  // Do not wait forever for a browser that never fires the first-frame callback.
  later(()=>{if(sequence==='gridStarting'){
    aerialStatus.textContent='Loading starting grid…';aerialStatus.hidden=false;
    if(gridVid.readyState>=2)reveal();
  }},5000);
  later(()=>{if(sequence==='gridStarting'&&!document.hidden&&Date.now()-gridLastProgressWall>30000){
    aerialStatus.hidden=true;
    console.warn('Grid video stalled; showing the supplied-film fallback');
    showGridFallback();
  }},30000);
  let retries=0;
  const startFilm=()=>gridVid.play().then(()=>{
    if('requestVideoFrameCallback' in gridVid){
      const decoded=(_now,metadata)=>{if(disposed||!['gridStarting','gridVideo'].includes(sequence))return;onGridDecoded(metadata.mediaTime);gridVid.requestVideoFrameCallback(decoded)};
      gridVid.requestVideoFrameCallback(decoded);gridVid.requestVideoFrameCallback(reveal);
    }
    else if(gridVid.readyState>=2)reveal();
    else listen(gridVid,'loadeddata',reveal,{once:true});
  }).catch(error=>{
    if(multiplayer&&retries++<2&&sequence==='gridStarting'){later(startFilm,800);return}
    console.error('Starting-grid video could not play',error);
    if(multiplayer)showGridFallback();
    else{gridScr.style.display='none';beginRaceTransition()}
  });
  startFilm();
}
function showGridFallback(){
 if(!multiplayer||!['gridStarting','gridVideo'].includes(sequence))return;
 sequence='gridFallback';gridVid.pause();gridVid.style.display='none';
 gridScr.style.backgroundImage=`url(${GRID_FALLBACK})`;gridScr.style.backgroundSize='100% 100%';
 gridScr.style.display='flex';gridScr.style.opacity='1';aerialStatus.hidden=true;
 showGridShot({slots:[1,2]});
 later(()=>{if(sequence==='gridFallback')beginRaceTransition()},6000);
}

// Single player resumes the decoded frame without seeking or replaying.
// Multiplayer catches up to its fixed shared start on tab return; the other
// racer never waits for this browser's throttled video playback.
function resumeMediaAfterFocus(){
  if(document.hidden||disposed)return;
  if(multiplayer&&['gridStarting','gridVideo'].includes(sequence))syncMultiplayerGrid(true);
  if(sequence==='raceStarting')revealRace();
  gridLastProgressWall=Date.now();
  const video=sequence==='video'?cinVid:['gridStarting','gridVideo'].includes(sequence)?gridVid:null;
  if(video?.paused&&!video.ended)video.play().catch(()=>{});
}
listen(gridVid,'seeking',()=>{if(multiplayer){multiGridIntro.classList.remove('active');multiGridIntro.dataset.shot=''}});
listen(document,'visibilitychange',resumeMediaAfterFocus);
listen(window,'focus',resumeMediaAfterFocus);
listen(window,'pageshow',resumeMediaAfterFocus);

function beginRaceTransition(){
  if(!['gridVideo','gridStarting','gridFallback'].includes(sequence))return;
  if(multiplayer&&sequence!=='gridFallback'){
    if(!gridShotShownAt){showGridFallback();return}
    const remaining=4000-(Date.now()-gridShotShownAt);
    if(remaining>0){if(!gridTransitionPending){gridTransitionPending=true;later(()=>{gridTransitionPending=false;beginRaceTransition()},remaining)}return}
  }
  sequence='raceStarting';
  // Hold this client's grid until its own race scene is ready; never wait for a peer.
  gridVid.pause();gridPlayerPlate.classList.remove('active');
  if(raceReady)raceFrame.contentWindow?.postMessage({type:'prepare-race'},location.origin);
}


function revealRace(){
  if(sequence!=='raceStarting'||disposed||!raceRendered)return;
  if(multiplayer&&Date.now()<multiplayer.startAt-7000){later(revealRace,Math.min(2000,multiplayer.startAt-7000-Date.now()));return;}
  sequence='race';
  raceFadeStart=performance.now();
  raceFrame.classList.add('visible');
  raf(()=>{raceFrame.style.opacity='1';gridScr.style.opacity='0';});
  later(()=>{
    gridScr.style.display='none';multiGridIntro.hidden=true;multiGridIntro.classList.remove('active','gridFallback');aerialFallback.hidden=true;aerialFallback.classList.remove('active');
    music.pause();music.currentTime=0;
    soundButton.hidden=true;
    if(flyover){flyover.dispose();flyover=null;}
    raceFrame.focus();
    raceFrame.contentWindow?.postMessage({type:'start-race'},location.origin);
  },1000);
}

function exitRace(){
  sequenceId++;
  raceFrame.classList.remove('visible');
  raceFrame.style.opacity='0';
  raceFrame.removeAttribute('src'); // Stops the race animation, input and engine audio.
  gridVid.pause();gridPlayerPlate.classList.remove('active');gridScr.style.display='none';multiGridIntro.hidden=true;multiGridIntro.classList.remove('active','gridFallback');aerialFallback.hidden=true;aerialFallback.classList.remove('active');
  shade.style.display='none';shade.classList.remove('active');shade.style.opacity='0';
  music.pause();music.currentTime=0;soundButton.hidden=true;
  flyoverPromise=null; // The cinematic model was disposed when the race began.
  raceReady=false;raceRendered=false;sequence='idle';
  if(multiplayer){root.dispatchEvent(new Event('f6-multi-leave'));multiplayer=null}
  go('menu');menu.v.play().catch(()=>{});
  hint.style.display='';
  cv.focus();
}

function endSequence(fadeMs){
  sequenceId++;cinVid.pause();cinScr.style.display='none';loadScr.style.display='none';multiGridIntro.hidden=true;multiGridIntro.classList.remove('active','gridFallback');aerialFallback.hidden=true;aerialFallback.classList.remove('active');
  if(!flyover)flyoverPromise=null; // Retry the model on the next play attempt.
  aerialStatus.hidden=true;
  sequence='idle';
  go('menu');
  menu.v.play().catch(()=>{});
  hint.style.display='';
  sponsors.style.opacity='0';
  gridVid.pause();gridPlayerPlate.classList.remove('active');
  gridScr.style.display='none';
  sequence='idle';
  if(multiplayer){root.dispatchEvent(new Event('f6-multi-leave'));multiplayer=null}
  music.pause();
  music.currentTime=0;
  soundButton.hidden=true;
  shade.classList.remove('active');
  shade.style.transition=`opacity ${fadeMs}ms ease`;
  shade.style.opacity='0';
  later(()=>{shade.style.display='none';},fadeMs);
}

let last=performance.now();
function frame(now){
 if(disposed)return;
 const dt=Math.min((now-last)/1000,.05);last=now;
 bgU.t.value+=dt;bgU.px.value+=(par-bgU.px.value)*.05;
 if(sequence==='race'){
  music.volume=state.vol*Math.max(0,1-(now-raceFadeStart)/950);
  raf(frame);
  return;
 }
 if(sequence==='flyover'||sequence==='gridStarting'||sequence==='raceStarting'){
  const elapsed=now-flyoverStart;
  flyover?.update(elapsed/1000);
  if(sequence==='flyover'&&elapsed>=15000)beginGridVideo();
  // Once the grid film is on screen, freeze the aerial renderer entirely.
  // Rendering two WebGL scenes while decoding video caused dropped grid frames.
  if((sequence==='flyover'||(sequence==='gridStarting'&&gridScr.style.opacity==='0'))&&flyover&&now-lastAerialRender>=aerialFrameMs){
    const lastAerialRenderBefore=lastAerialRender;
    const before=performance.now();
    renderer.render(flyover.scene,flyover.camera);
    const renderMs=performance.now()-before;
    lastAerialRender=now;
    if(sequence==='flyover'){
      // WebGL CPU time and RAF gaps catch different GPU/decoder bottlenecks.
      const frameGap=now-lastAerialRenderBefore;
      slowAerialFrames=renderMs>20||frameGap>65?slowAerialFrames+1:Math.max(0,slowAerialFrames-1);
      if(slowAerialFrames>=8){
        aerialScale=Math.max(coarsePointer?.6:.7,Math.round((aerialScale-.08)*100)/100);
        renderer.setPixelRatio(aerialScale);
        resize();
        aerialFrameMs=Math.min(50,aerialFrameMs+4);
        slowAerialFrames=0;
      }
    }
  }
  raf(frame);
  return;
 }
 if(sequence==='gridFallback'){later(()=>raf(frame),200);return;}
 if(sequence==='gridVideo'){
  if(multiplayer){syncMultiplayerGrid();if(!('requestVideoFrameCallback' in gridVid)&&gridVid.readyState>=2&&!gridVid.seeking)onGridDecoded(gridVid.currentTime);}
  gridPlayerPlate.classList.toggle('active',!!state.profile&&!multiplayer&&gridVid.currentTime>=4.35&&gridVid.currentTime<=8.9);
  if(gridVid.currentTime>gridLastTime+.08){gridLastTime=gridVid.currentTime;gridLastProgressWall=Date.now();}
  if(!multiplayer&&gridVid.duration&&gridVid.currentTime>=gridVid.duration-1.2)beginRaceTransition();
  else if(!document.hidden&&Date.now()-gridLastProgressWall>20000){
    aerialStatus.hidden=true;console.warn('Grid video stopped progressing; showing fallback');if(multiplayer)showGridFallback();else beginRaceTransition();
  }
  // Video composites natively: avoid a 60 fps JavaScript loop while it plays.
  later(()=>raf(frame),200);return;
 }
 if(sequence==='video'||sequence==='black'){later(()=>raf(frame),200);return;}

 if(cur==='play'){popT=Math.min(1,popT+dt/.22);const e=1-Math.pow(1-popT,3);plays.stage.scale.setScalar(S*PSC*(.86+.14*e));dim.material.opacity=.5*e;}
 if(cur==='start')promptM.material.opacity=.55+.45*Math.sin(now/450);
 if(state.vol!==lastV){lastV=state.vol;[menu.v,sett.v,plays.v].forEach(v=>v.volume=state.vol);}
 const s=A(),isL=live();
 if(!hasRVFC&&!s.v.paused)s.tex.needsUpdate=true;
 const sl=onSlider()||drag;
 const hi=kbd?sel:(isL&&!sl?hit():-1);
 cv.style.cursor=(!kbd&&(hi>=0||sl))?(drag?'grabbing':'pointer'):'default';
 s.items.forEach((b,i)=>{
  b.h_+=((i===hi?1:0)-b.h_)*Math.min(1,dt*16);b.k+=dt;
  const kk=b.k/.45,pulse=kk<1?Math.sin(kk*Math.PI)*(b.pop??.09):0;
  const wob=kk<1&&!reduce&&!b.fillM?Math.sin(kk*26)*.025*(1-kk):0;
  const sc=1+(b.hs??.035)*b.h_+pulse;
  if(b.clone){b.clone.scale.setScalar(sc);b.clone.rotation.z=wob;b.clone.material.uniforms.tint.value=kk<1?(1-kk)*.45:0;b.clone.visible=sc>1.002||kk<1;}
  b.ring.material.opacity=b.h_;b.ring.scale.setScalar(sc);b.ring.rotation.z=wob;if(b.fillM)b.fillM.material.opacity=.08*b.h_+(kk<1?(1-kk)*.3:0);
  const bk=b.k/.6;b.burst.visible=bk<1;
  if(bk<1){b.burst.scale.setScalar(1+bk*(b.fillM?.08:.35));b.burst.material.opacity=(1-bk)*.9;}
 });
 if(cur==='settings'){
  const f=Math.max(0,Math.min(1,(sett.v.currentTime-1.5)/.7));
  fadeM.forEach(m=>m.opacity=f);
  difficultyControl.style.opacity=String(f);
  difficultyControl.style.pointerEvents=f>.95?'auto':'none';
  const kx=slider.x0+trackW*state.vol;
  fill.scale.x=Math.max(.001,trackW*state.vol);fill.position.x=P(slider.x0,0)[0]+trackW*state.vol/2;
  knob.position.set(...P(kx,slider.y),8);knob.scale.setScalar(sl?1.15:1);
  kh.material.opacity=(sl?1:0)*f;
  lamp.material.color.set(state.halo?0x2e9e4f:0x9a9a94);
  ticks.forEach((t,i)=>{t.k+=dt;t.visible=i===state.weather;const q=Math.min(t.k/.25,1);t.scale.setScalar(1+.3*Math.sin(q*Math.PI)+(q<1?-(1-q)*.5:0));});
  drawLbl();
 }
 renderer.render(scene,cam);raf(frame);}
raf(frame);

  return ()=>{
    disposed=true;
    listeners.forEach(off=>off());
    timers.forEach(clearTimeout);
    [menu.v,sett.v,plays.v,cinVid,gridVid].forEach(v=>{v.pause();v.removeAttribute('src');v.load();});
    music.pause();
    music.removeAttribute('src');
    flyover?.dispose();
    raceFrame.removeAttribute('src');
    scene.traverse(obj=>{
      obj.geometry?.dispose();
      const materials=Array.isArray(obj.material)?obj.material:[obj.material];
      materials.forEach(m=>m?.dispose());
    });
    [menu.tex,sett.tex,plays.tex,ltex,promptM.material.map,titleTexture].forEach(t=>t.dispose());
    renderer.dispose();
    ac?.close();
  };
}
