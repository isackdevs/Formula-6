import assert from 'node:assert/strict';
import {createServer} from 'node:http';
import WebSocket from 'ws';
import {createLobbyServer} from '../server/lobby.mjs';
const http=createServer((_,res)=>{res.end('ok')});
const ids={a:'00000000-0000-4000-8000-000000000001',b:'00000000-0000-4000-8000-000000000002'};
const profiles={a:{name:'A',username:'racera',number:7},b:{name:'B',username:'racerb',number:7}};
const {rooms,wss}=createLobbyServer(http,{
 authenticate:async token=>ids[token]?{id:ids[token],...profiles[token],friends:Object.values(ids).filter(id=>id!==ids[token])}:null,
 friendship:async (_token,id,friend)=>id===ids.a&&friend===ids.b,
 origins:['https://formula-6.pages.dev']
});
await new Promise(resolve=>http.listen(0,'127.0.0.1',resolve));
const url=`ws://127.0.0.1:${http.address().port}/ws`;
const sockets=[];
const connect=async token=>{const ws=new WebSocket(url,{origin:'https://formula-6.pages.dev'});sockets.push(ws);await new Promise(resolve=>ws.once('open',resolve));ws.send(JSON.stringify({type:'auth',token}));await message(ws,'auth_ok');return ws};
function message(ws,type){return new Promise((resolve,reject)=>{const timer=setTimeout(()=>{ws.off('message',check);reject(Error('Timed out waiting for '+type))},2500);function check(data){const m=JSON.parse(data);if(m.type!==type)return;clearTimeout(timer);ws.off('message',check);resolve(m)}ws.on('message',check)})}
const emit=(ws,m)=>ws.send(JSON.stringify(m));
try{
 const a=await connect('a');emit(a,{type:'create'});const lobby=await message(a,'lobby');
 assert.match(lobby.code,/^[A-Z]{6}$/);assert.equal(lobby.players.length,1);
 emit(a,{type:'start'});assert.match((await message(a,'error')).message,/two players/i);
 const b=await connect('b');emit(b,{type:'join',code:lobby.code});
 assert.equal((await message(b,'lobby')).players.length,2);
 emit(b,{type:'options',laps:9,npcs:false});assert.match((await message(b,'error')).message,/host/i);
 emit(a,{type:'options',laps:8,npcs:false});assert.equal((await message(a,'lobby')).laps,8);
 emit(a,{type:'invite',friend:ids.b});assert.equal((await message(b,'invite')).code,lobby.code);
 profiles.a={name:'NewDriver',username:'newfriend',number:42};
 const acknowledged=message(a,'profile_refreshed');
 emit(a,{type:'refresh_profile'});
 const refreshed=await message(b,'lobby');
 assert.deepEqual(refreshed.players[0],{id:ids.a,name:'NewDriver',username:'newfriend',number:42},'Saved profile edits propagate to both lobby members');
 await acknowledged;
 // Simulate a second edit whose refresh was missed: start must verify DB again.
 profiles.a={name:'FinalName',username:'finalfriend',number:19};
 profiles.b={name:'OtherName',username:'otherfriend',number:38};
 emit(a,{type:'start'});const start=await message(a,'race_start');
 assert.equal(start.players.length,2);assert.equal(start.laps,8);assert.equal(start.npcs,false);
 assert.deepEqual(start.players.map(({name,username,number})=>({name,username,number})),[
  {name:'FinalName',username:'finalfriend',number:19},{name:'OtherName',username:'otherfriend',number:38}
 ],'Starting grid checks both racers’ latest saved profiles, not cached socket identities');
 assert(start.startAt>Date.now()+59000,'The start time is fixed before either cinematic plays');
 assert.equal(rooms.get(lobby.code).phase,'race');
 emit(a,{type:'race_ready'}); // Old clients cannot gate a new race.
 assert.equal(rooms.get(lobby.code).startAt,start.startAt);
 emit(a,{type:'state',position:{x:100,y:2,z:30,h:0,speed:20}});
 assert.equal(rooms.get(lobby.code).startAt,start.startAt,'The other client cannot delay the race');
 rooms.get(lobby.code).startAt=Date.now()-8000;
 emit(a,{type:'state',position:{x:100,y:2,z:30,h:0,speed:20,meters:40,lap:1}});
 const snap=await message(b,'snapshot');assert(snap.players.some(p=>p.id===ids.a));
 emit(b,{type:'ping',sent:123});assert.equal((await message(b,'pong')).sent,123);
 emit(a,{type:'leave'});assert.match((await message(b,'race_ended')).reason,/disconnected/);
 console.log('Lobby server passed: six-letter join, host options, 2-player gate, invite, state sync, ping and disconnect.');
}finally{for(const ws of sockets)ws.terminate();await new Promise(resolve=>wss.close(resolve));await new Promise(resolve=>http.close(resolve))}
