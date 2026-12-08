import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
const source=fs.readFileSync('src/engine.js','utf8');
const build=source.slice(source.indexOf('function buildMultiplayerGrid(){'),source.indexOf('function beginMultiplayerGrid(){'));
const finish=source.slice(source.indexOf('function finishMultiplayerGrid(){'),source.indexOf('function playCinematic(){'));
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.hidden=false;this.className='';this.textContent='';this.classList={add:()=>{}}}
 append(...children){this.children.push(...children)}
 replaceChildren(){this.children=[]}
 setAttribute(){}
 querySelectorAll(selector){return selector==='.gridDriver'?this.descendants().filter(e=>e.className==='gridDriver'):[]}
 descendants(){return this.children.flatMap(child=>[child,...child.descendants()])}
}
const root=new Element('grid'),document={createElement:tag=>new Element(tag)};
let time=1000;
const DateClock={now:()=>time};
let multiplayer={players:[{id:'one',name:'Zachary',username:'zach_a',number:67},{id:'two',name:'Zachary',username:'zach_b',number:67}],laps:1,npcs:false};
const ctx=vm.createContext({document,multiGridIntro:root,multiplayer,Date:DateClock,Math,String,console,gridDuration:0,gridShowAt:0,sequence:'multiGrid',beginRaceTransition:()=>{ctx.transitioned=true}});
vm.runInContext(build+finish,ctx);
vm.runInContext('buildMultiplayerGrid()',ctx);
let cards=root.querySelectorAll('.gridDriver');
assert.equal(cards.length,2);
assert.deepEqual(cards.map(card=>card.children[0].textContent),['01','02']);
assert.deepEqual(cards.map(card=>card.children[2].children[1].textContent),['zach_a','zach_b'],'Two accounts with identical display names are visibly distinct');
assert(cards.every(card=>card.children[2].children[2].textContent.includes('Zachary')),'True display names remain visible');
assert(root.descendants().some(el=>el.textContent.includes('03 · EMPTY GRID SLOT')));
assert(!root.descendants().some(el=>el.textContent.includes('NPC 1')),'Drivers-only grid has no imaginary NPC');
multiplayer={...multiplayer,npcs:true};ctx.multiplayer=multiplayer;vm.runInContext('buildMultiplayerGrid()',ctx);
assert(root.descendants().some(el=>el.textContent.includes('03 · NPC 1')));
const players=Array.from({length:6},(_,i)=>({id:String(i),name:'Driver'+i,username:'driver'+i,number:i+1}));
ctx.multiplayer={players,laps:3,npcs:false};vm.runInContext('buildMultiplayerGrid()',ctx);
cards=root.querySelectorAll('.gridDriver');assert.deepEqual(cards.map(card=>card.hidden),[false,false,true,true,true,true]);
time+=3000;vm.runInContext('finishMultiplayerGrid()',ctx);
assert.deepEqual(cards.map(card=>card.hidden),[true,true,false,false,true,true],'Additional drivers get full-size timed cards');
time+=20000;vm.runInContext('finishMultiplayerGrid()',ctx);assert(ctx.transitioned,'Wall-clock expiry completes a backgrounded grid without waiting for other players');
console.log('Live multiplayer grid passed: unique identities, 1/2 slots, optional NPCs, timed pages and tab return.');
