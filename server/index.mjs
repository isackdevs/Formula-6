import {createServer} from 'node:http';
import {createLobbyServer} from './lobby.mjs';

const base=(process.env.SUPABASE_URL||'https://cbbcrajyxgnwtmsyoswy.supabase.co').replace(/\/$/,'');
const key=process.env.SUPABASE_ANON_KEY;
if(!key){console.error('SUPABASE_ANON_KEY is required');process.exit(1)}
const headers=token=>({apikey:key,Authorization:`Bearer ${token}`});
async function supabase(path,token){
 const res=await fetch(base+path,{headers:headers(token),signal:AbortSignal.timeout(7000)});
 if(!res.ok)throw Error('Session expired or profile unavailable');return res.json();
}
async function authenticate(token){
 const user=await supabase('/auth/v1/user',token);
 if(!user?.id)throw Error('Invalid account');
 const rows=await supabase(`/rest/v1/racer_profiles?select=id,display_name,racing_number,username&id=eq.${encodeURIComponent(user.id)}&limit=1`,token);
 const profile=rows[0];if(!profile||profile.id!==user.id)throw Error('Complete your racer profile first');
 const friends=await supabase(`/rest/v1/racer_friends?select=friend_id&user_id=eq.${encodeURIComponent(user.id)}`,token);
 return {id:user.id,name:profile.display_name,number:profile.racing_number,username:profile.username,friends:friends.map(row=>row.friend_id)};
}
async function friendship(token,id,friend){
 const rows=await supabase(`/rest/v1/racer_friends?select=friend_id&user_id=eq.${encodeURIComponent(id)}&friend_id=eq.${encodeURIComponent(friend)}&limit=1`,token);
 return rows[0]?.friend_id===friend;
}
const server=createServer((req,res)=>{
 if(req.url==='/health'){res.writeHead(200,{'Content-Type':'application/json'});res.end(JSON.stringify({ok:true}));return}
 res.writeHead(404);res.end('Not found');
});
const origins=(process.env.ALLOWED_ORIGINS||'https://formula-6.pages.dev,http://localhost:5173').split(',').map(s=>s.trim()).filter(Boolean);
createLobbyServer(server,{authenticate,friendship,origins});
server.listen(Number(process.env.PORT)||10000,'0.0.0.0',()=>console.log('F6 lobby server listening'));
