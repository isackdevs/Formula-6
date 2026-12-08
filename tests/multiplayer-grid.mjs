import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('src/engine.js','utf8');
const code=source.slice(source.indexOf('const GRID_SHOTS=['),source.indexOf('function playCinematic(){'));
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.hidden=false;this.textContent='';this.dataset={};this.classes=new Set();this.classList={add:(name)=>this.classes.add(name),remove:(name)=>this.classes.delete(name)}}
 append(...children){this.children.push(...children)}
 replaceChildren(){this.children=[]}
 descendants(){return this.children.flatMap(child=>[child,...child.descendants()])}
}
const root=new Element('grid'),document={createElement:tag=>new Element(tag)},gridVid={currentTime:0};
let clock=100000,finished=false;
const racer=(name,username,number)=>({name,username,number});
const context=vm.createContext({document,multiGridIntro:root,GRID_PORTRAIT:'film-portrait.png',gridVid,gridShowAt:clock,gridSegments:[],gridDuel:false,gridLastSeek:0,gridShotShownAt:0,sequence:'gridVideo',multiplayer:{players:[racer('Zachary','zachie',67),racer('Zachary','imzachie',67)],npcs:false},Date:{now:()=>clock},Math,String,beginRaceTransition:()=>{finished=true}});
vm.runInContext(code,context);
let shots=vm.runInContext('gridTimeline()',context);
assert.equal(shots.length,2,'Drivers-only uses the supplied film title and the last 1/2 grid shot, no NPC shots');
assert.equal(shots[0].start,0);assert.equal(shots[1].start,33.1);
context.gridSegments=shots;
vm.runInContext('syncMultiplayerGrid(true)',context);
assert.equal(gridVid.currentTime,0);
clock+=4500;vm.runInContext('syncMultiplayerGrid()',context);
assert(gridVid.currentTime>33&&gridVid.currentTime<34,'The original final grid-film shot shows positions 1 and 2');
vm.runInContext('onGridDecoded(3.9)',context);
assert(!root.classes.has('active'),'A stale title frame can never show 1st/2nd labels while a seek is decoding');
vm.runInContext('onGridDecoded(33.25)',context);
assert(root.classes.has('active'),'Captions appear after the matching shot has decoded');
assert.equal(context.gridShotShownAt,clock,'Minimum visible grid time begins only after a decoded driver shot');
const cards=root.children;
assert.deepEqual(cards.map(c=>c.children.find(el=>el.className==='gridFilmSuffix')?.textContent),['ST','ND'],'The original moving 1 and 2 numerals need only their corrected suffixes');
assert.deepEqual(cards.map(c=>c.children.find(el=>el.className==='gridFilmPortrait')?.src),['film-portrait.png','film-portrait.png'],'Both human drivers show the supplied-film portrait');
assert.deepEqual(cards.map(c=>c.children.find(el=>el.tag==='b').textContent),['Zachary','Zachary'],'Never invent different profile display names');
assert.deepEqual(cards.map(c=>c.children.find(el=>el.tag==='small').textContent),['#67 · @zachie','#67 · @imzachie'],'Actual accounts remain distinguishable');
assert(!root.descendants().some(c=>c.textContent.includes('NPC')),'Drivers-only never displays NPC labels');
clock+=6000;vm.runInContext('syncMultiplayerGrid(true)',context);assert(finished,'Background tab return finishes local film without waiting for another player');
finished=false;clock=200000;context.gridShowAt=clock;
context.multiplayer={players:[racer('First','first',7),racer('Second','second',8),racer('Third','third',9)],npcs:false};
shots=vm.runInContext('gridTimeline()',context);assert.deepEqual(Array.from(shots.slice(1),s=>s.slots[0]),[3,1]);
vm.runInContext('showGridShot(gridTimeline()[1])',context);
assert.equal(root.children[0].children.find(el=>el.tag==='b').textContent,'Third');
assert.equal(root.children[0].children.find(el=>el.className==='gridFilmPortrait').src,'film-portrait.png','Third driver gets a portrait too');
assert.equal(root.children[1].children.find(el=>el.tag==='b').textContent,'EMPTY');
assert.equal(root.children[1].children.find(el=>el.tag==='small').textContent,'','An empty slot has no fake NPC number');
assert(!root.children[1].children.some(el=>el.className==='gridFilmPortrait'),'Empty slot has no person');
context.multiplayer={players:Array.from({length:5},(_,i)=>racer(`Driver ${i+1}`,`driver${i+1}`,i+1)),npcs:false};root.dataset.shot='';
vm.runInContext('showGridShot({slots:[5,6]})',context);
assert.equal(root.children[0].children.find(el=>el.className==='gridFilmPortrait').src,'film-portrait.png','Fifth occupied grid place gets the source portrait');
assert(!root.children[1].children.some(el=>el.className==='gridFilmPortrait'),'Sixth unoccupied grid place stays empty');
context.multiplayer.npcs=true;root.dataset.shot='';
shots=vm.runInContext('gridTimeline()',context);assert.equal(shots.length,8,'NPC races retain every shot of the full original film');
vm.runInContext('showGridShot({slots:[5,6]})',context);
assert.equal(root.children[1].children.find(el=>el.tag==='b').textContent,'NPC 1','NPCs fill only places after all live racers');
assert(root.children[1].children.some(el=>el.className==='gridFilmPortrait'),'An occupied NPC slot also has the supplied-film portrait');
context.gridDuel=true;shots=vm.runInContext('gridTimeline()',context);assert.equal(shots[1].start,4.35,'Two-driver clip plays the final 1st/2nd shot without a runtime seek');
root.classList.remove('active');root.dataset.shot='';gridVid.currentTime=4.4;vm.runInContext('onGridDecoded(4.4)',context);assert(!root.classes.has('active'),'Captions stay off during the actual title-to-grid cut');
gridVid.currentTime=4.55;vm.runInContext('onGridDecoded(4.55)',context);assert(root.classes.has('active'),'Captions arrive after the first decoded grid frame');
context.gridShowAt=0;gridVid.currentTime=0;clock=300000;vm.runInContext('syncMultiplayerGrid()',context);assert.equal(context.gridShowAt,0,'No clock runs before the first decoded mobile frame');
vm.runInContext('onGridDecoded(0)',context);assert.equal(context.gridShowAt,clock,'Grid clock begins only when a frame actually decodes');
console.log('Supplied grid film passed: actual 1/2 shot, correct names, no NPCs in drivers-only, and no peer-video wait.');
