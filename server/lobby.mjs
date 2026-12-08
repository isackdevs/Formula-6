import {randomInt} from 'node:crypto';
import {WebSocketServer,WebSocket} from 'ws';

const CODE='ABCDEFGHJKLMNPQRSTUVWXYZ';
const send=(ws,value)=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify(value))};
const code=()=>Array.from({length:6},()=>CODE[randomInt(CODE.length)]).join('');
const roster=room=>[...room.members].map(c=>({id:c.id,name:c.name,username:c.username||'',number:c.number}));

// One Render instance owns the active rooms. No browser can set another user's
// identity, start a solo race, or forge a position outside the sane track bounds.
export function createLobbyServer(server,{authenticate,friendship=async()=>false,origins=[]}={}){
 const wss=new WebSocketServer({server,path:'/ws',maxPayload:8192});
 const rooms=new Map(), clients=new Map();
 function presence(){for(const c of clients.values())send(c.ws,{type:'presence',ids:[...clients.keys()].filter(id=>c.friends?.has(id))})}
 // A socket can stay open while its owner edits a profile. Never trust new
 // identity values from the browser; re-read the saved row under its JWT.
 async function refreshProfile(c){
  const identity=await authenticate(c.token);
  if(identity?.id!==c.id||!identity.name||!Number.isInteger(identity.number))throw Error('Could not verify the updated racer profile. Reconnect and try again.');
  c.name=identity.name.slice(0,10);c.username=identity.username?.slice(0,20)||'';c.number=identity.number;
 }
 function publish(room){const data={type:'lobby',code:room.code,host:room.host,players:roster(room),laps:room.laps,npcs:room.npcs,phase:room.phase,startAt:room.startAt||null};for(const c of room.members)send(c.ws,data)}
 function leave(c){const room=c.room;if(!room)return;c.room=null;room.members.delete(c);if(room.phase!=='waiting'){
   for(const member of room.members){send(member.ws,{type:'race_ended',reason:'A racer disconnected. The room has closed.'});member.room=null}
   rooms.delete(room.code);return;
  }
  if(!room.members.size){rooms.delete(room.code);return}
  if(room.host===c.id)room.host=room.members.values().next().value.id;
  publish(room)
 }
 wss.on('connection',(ws,req)=>{
  const origin=req.headers.origin||'';
  if(origins.length&&!origins.includes(origin)){ws.close(1008,'Origin not allowed');return}
  const c={ws,id:null,room:null,last:0,position:null,token:null};
  const deadline=setTimeout(()=>{if(!c.id)ws.close(1008,'Sign in required')},10000);
  ws.on('close',()=>{clearTimeout(deadline);if(c.id&&clients.get(c.id)===c){clients.delete(c.id);leave(c);presence()}});
  ws.on('message',async buffer=>{
   let m;try{m=JSON.parse(String(buffer))}catch{return send(ws,{type:'error',message:'Invalid message'})}
   if(!m||typeof m.type!=='string')return;
   try{
    if(!c.id){if(m.type!=='auth'||typeof m.token!=='string'||m.token.length>6144)throw Error('Sign in required');
     const identity=await authenticate(m.token);
     if(!identity?.id||!identity.name)throw Error('Complete your racer profile first');
     const previous=clients.get(identity.id);if(previous){previous.ws.close(1008,'Another session signed in');clients.delete(identity.id);leave(previous)}
     Object.assign(c,{id:identity.id,name:identity.name.slice(0,10),username:identity.username?.slice(0,20)||'',number:identity.number,token:m.token,friends:new Set(identity.friends||[])});clients.set(c.id,c);clearTimeout(deadline);
     send(ws,{type:'auth_ok',id:c.id});presence();return;
    }
    if(m.type==='refresh_friends'){const identity=await authenticate(c.token);c.friends=new Set(identity.friends||[]);presence();return}
    if(m.type==='refresh_profile'){await refreshProfile(c);if(c.room?.phase==='waiting')publish(c.room);send(ws,{type:'profile_refreshed'});return}
    if(m.type==='ping'){send(ws,{type:'pong',sent:Number(m.sent)||0});return}
    if(m.type==='create'){
     if(c.room)throw Error('Leave your current lobby first');let key;do{key=code()}while(rooms.has(key));
     const room={code:key,host:c.id,members:new Set([c]),laps:3,npcs:true,phase:'waiting',startAt:null};rooms.set(key,room);c.room=room;publish(room);return;
    }
    if(m.type==='join'){
     if(c.room)throw Error('Leave your current lobby first');
     const key=String(m.code||'').toUpperCase().trim();if(!/^[A-Z]{6}$/.test(key))throw Error('Enter a six-letter lobby code');
     const room=rooms.get(key);if(!room||room.phase!=='waiting')throw Error('Lobby not found or race already started');
     if(room.members.size>=14)throw Error('Lobby is full');room.members.add(c);c.room=room;publish(room);return;
    }
    if(m.type==='leave'){leave(c);send(ws,{type:'left'});return}
    if(m.type==='invite'){
     if(!c.room||c.room.phase!=='waiting')throw Error('Join a lobby first');
     const friend=String(m.friend||'');if(!/^[0-9a-f-]{36}$/i.test(friend)||!await friendship(c.token,c.id,friend))throw Error('Only your friends can be invited');
     const target=clients.get(friend);if(!target)throw Error('Friend is offline');
     send(target.ws,{type:'invite',code:c.room.code,from:c.name});send(ws,{type:'notice',message:'Invite sent'});return;
    }
    if(!c.room)throw Error('Join a lobby first');const room=c.room;
    if(m.type==='options'){
     if(room.host!==c.id||room.phase!=='waiting')throw Error('Only the host can change lobby options');
     if(!Number.isInteger(m.laps)||m.laps<1||m.laps>8||typeof m.npcs!=='boolean')throw Error('Choose 1–8 laps and an NPC setting');
     room.laps=m.laps;room.npcs=m.npcs;publish(room);return;
    }
    if(m.type==='start'){
     if(room.host!==c.id||room.phase!=='waiting')throw Error('Only the host can start');
     if(room.members.size<2)throw Error('At least two players are required');
     // Verify every saved profile immediately before publishing the cinematic
     // roster, even if a client missed its post-save refresh message.
     await Promise.all([...room.members].map(refreshProfile));
     if(room.phase!=='waiting'||room.members.size<2||c.room!==room)throw Error('Lobby changed while checking racer profiles. Try again.');
     room.phase='race';room.startAt=Date.now()+(room.npcs?92000:57000+Math.ceil(room.members.size/2)*4800);publish(room);
     for(const member of room.members)send(member.ws,{type:'race_start',code:room.code,startAt:room.startAt,laps:room.laps,npcs:room.npcs,host:room.host,players:roster(room)});
     return;
    }
    if(m.type==='state'){
     if(room.phase!=='race'||!room.startAt||Date.now()<room.startAt-7000)return;
     const p=m.position;if(!p||![p.x,p.y,p.z,p.h,p.speed].every(Number.isFinite)||Math.abs(p.x)>1200||Math.abs(p.z)>1200||Math.abs(p.y)>150||Math.abs(p.h)>30||p.speed<0||p.speed>125)return;
     const now=Date.now(),dt=(now-c.last)/1000;
     if(c.position&&dt>0&&dt<3&&Math.hypot(p.x-c.position.x,p.z-c.position.z)>Math.max(8,dt*145))return;
     if(now-c.last<60)return;
     c.position={x:p.x,y:p.y,z:p.z,h:p.h,speed:p.speed,meters:Number.isFinite(p.meters)?Math.max(-500,Math.min(40000,p.meters)):0,lap:Number.isInteger(p.lap)?Math.max(0,Math.min(room.laps+1,p.lap)):0};c.last=now;
     if(c.id===room.host&&room.npcs&&Array.isArray(m.npcs)&&m.npcs.length<=13&&m.npcs.every(n=>[n.s,n.lane,n.speed].every(Number.isFinite)&&Math.abs(n.s)<40000&&Math.abs(n.lane)<60&&n.speed>=0&&n.speed<=125))room.npcStates=m.npcs;
     if(c.position.lap>room.laps){for(const member of room.members)send(member.ws,{type:'race_finished',winner:c.name});room.phase='finished';publish(room)}
     return;
    }
   }catch(error){send(ws,{type:'error',message:error.message||'Request failed'})}
  });
 });
 const ticker=setInterval(()=>{
  for(const room of rooms.values())if(room.phase==='race'&&Date.now()>=room.startAt-7000){
   const players=[...room.members].filter(c=>c.position&&Date.now()-c.last<5000).map(c=>({id:c.id,name:c.name,...c.position}));
   for(const c of room.members)send(c.ws,{type:'snapshot',players,npcs:room.npcStates||[],serverTime:Date.now()});
  }
 },100);
 wss.on('close',()=>clearInterval(ticker));
 return {wss,rooms,clients,close:()=>new Promise(resolve=>wss.close(resolve))};
}
