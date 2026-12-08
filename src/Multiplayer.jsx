import React,{useEffect,useRef,useState} from 'react';
import {configuredLobbyUrl,socketUrl} from './lobbyClient';
import {createClient} from '@supabase/supabase-js';
import signedOut from './assets/multiplayer/signed-out.png';
import withFriends from './assets/multiplayer/with-friends.png';
import noFriends from './assets/multiplayer/no-friends.png';
import './multiplayer.css';

// Publishable keys are intentionally public; never place a secret/service-role key here.
const url='https://cbbcrajyxgnwtmsyoswy.supabase.co';
const client=createClient(url,'sb_publishable_FPm6IJZPOMDS-OJsGtMR1g_DzN9J8xc');
const blank={display_name:'',username:'',racing_number:''};
// Three-letter timing code comes from the current display name, not an old
// stored abbreviation. For a full name use the last word (racing surname);
// a one-word display name uses its first three letters.
export const timingCode=name=>{
 const words=(name.toUpperCase().match(/[A-Z0-9]+/g)||[]);
 const letters=words.join('');
 return ((words.length>1?words.at(-1):letters)+'XXX').slice(0,3);
};
export default function Multiplayer({root}){
 const socket=useRef(null),pingTimer=useRef(null),racing=useRef(false),knownFriends=useRef(''),profileRef=useRef(null);
 const [retry,setRetry]=useState(0);
 const [disconnectNotice,setDisconnectNotice]=useState(null);
 const [connected,setConnected]=useState(false),[lobby,setLobby]=useState(null),[online,setOnline]=useState([]),[invite,setInvite]=useState(null),[joinCode,setJoinCode]=useState(''),[view,setView]=useState('home');
 const [incoming,setIncoming]=useState([]),[outgoing,setOutgoing]=useState([]),[confirmFriend,setConfirmFriend]=useState(null);
 const [open,setOpen]=useState(false),[menu,setMenu]=useState(false),[user,setUser]=useState(null),[profile,setProfile]=useState(null),[friends,setFriends]=useState([]),[editing,setEditing]=useState(false),[form,setForm]=useState(blank),[picture,setPicture]=useState(null),[add,setAdd]=useState(false),[friendName,setFriendName]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 profileRef.current=profile;
 useEffect(()=>{
  // The native keyboard changes viewport height, not the designed size of the
  // menu. Keep its layout height until a real width/orientation change.
  let width=window.innerWidth;
  const measure=()=>{
   const input=document.activeElement?.matches('input')&&document.activeElement.closest('.multiPanel');
   if(width!==window.innerWidth||!input){
    width=window.innerWidth;document.documentElement.style.setProperty('--multi-layout-height',`${window.innerHeight}px`);
   }
   document.documentElement.style.setProperty('--multi-visible-height',`${Math.min(window.innerHeight,window.visualViewport?.height||window.innerHeight)}px`);
   if(input)setTimeout(()=>input.scrollIntoView({block:'nearest'}),80);
  };
  measure();window.addEventListener('resize',measure);window.visualViewport?.addEventListener('resize',measure);
  return()=>{window.removeEventListener('resize',measure);window.visualViewport?.removeEventListener('resize',measure);document.documentElement.style.removeProperty('--multi-layout-height');document.documentElement.style.removeProperty('--multi-visible-height')};
 },[]);
 useEffect(()=>{
  const popup=()=>{setOpen(true);setEditing(!profileRef.current);setMessage('')};
  const screen=e=>{setMenu(e.detail==='menu');if(e.detail!=='play')setOpen(false)};
  const escape=e=>{if(e.key==='Escape'){setOpen(false);setAdd(false);setEditing(false);setConfirmFriend(null)}};
  const authReturn=()=>setBusy(false);
  root.current.addEventListener('f6-multiplayer',popup);root.current.addEventListener('f6-screen',screen);window.addEventListener('keydown',escape);window.addEventListener('f6-auth-return',authReturn);
  const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>{setUser(session?.user||null)});
  client.auth.getUser().then(({data})=>setUser(data.user||null)).catch(()=>{});
  return()=>{root.current?.removeEventListener('f6-multiplayer',popup);root.current?.removeEventListener('f6-screen',screen);window.removeEventListener('keydown',escape);window.removeEventListener('f6-auth-return',authReturn);subscription.unsubscribe()};
 },[root]);
 useEffect(()=>{
  if(!user){setProfile(null);setFriends([]);setIncoming([]);setOutgoing([]);knownFriends.current='';setEditing(false);return}
  let current=true;
  async function load(){const {data,error}=await client.from('racer_profiles').select('*').eq('id',user.id).maybeSingle();if(!current)return;
   if(error){setMessage('Could not load profile: '+error.message);return}setProfile(data);if(!data){setEditing(true);const promptKey='f6-profile-prompted-'+user.id;try{if(!sessionStorage.getItem(promptKey)){sessionStorage.setItem(promptKey,'1');setOpen(true)}}catch{/* Private browsing can disable session storage; setup remains in the title menu. */}}else setForm(data);
   const {data:links,error:friendError}=await client.from('racer_friends').select('friend_id,racer_profiles!racer_friends_friend_id_fkey(username,display_name,avatar_url)').eq('user_id',user.id);
   if(current){if(friendError)setMessage(friendError.message);setFriends(links||[])}
  }load();return()=>{current=false};
 },[user?.id]);
 const send=message=>{if(socket.current?.readyState===WebSocket.OPEN){socket.current.send(JSON.stringify(message));return true}setMessage('Multiplayer is connecting. If it takes too long, tap Try Again.');return false};
 useEffect(()=>{
  if(!user||!profile)return;
  let ws,stopped=false;
  try{ws=new WebSocket(socketUrl(configuredLobbyUrl()))}catch(e){setMessage(e.message);return}
  socket.current=ws;
  ws.onopen=async()=>{
   try{const {data:{session},error}=await client.auth.getSession();
    if(error||!session?.access_token){ws.close();setMessage('Sign in again to join a lobby.');return}
    if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify({type:'auth',token:session.access_token}));
   }catch{ws.close();setMessage('Sign in again to join a lobby.')}
  };
  ws.onmessage=event=>{
   let m;try{m=JSON.parse(event.data)}catch{return}
   if(m.type==='auth_ok'){
    setConnected(true);setMessage('');
    pingTimer.current=setInterval(()=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify({type:'ping',sent:Date.now()}))},2000);
   }else if(m.type==='presence')setOnline(m.ids||[]);
   else if(m.type==='lobby'){setLobby(m);setView('room')}
   else if(m.type==='left'){setLobby(null);setView('home')}
   else if(m.type==='invite'){setInvite(m);setOpen(true);setView('home')}
   else if(m.type==='race_start'){
    racing.current=true;setDisconnectNotice(null);setOpen(false);setInvite(null);
    root.current?.dispatchEvent(new CustomEvent('f6-start-multiplayer',{detail:{...m,self:user.id}}));
   }else if(m.type==='snapshot')root.current?.dispatchEvent(new CustomEvent('f6-multi-snapshot',{detail:m}));
   else if(m.type==='pong')root.current?.dispatchEvent(new CustomEvent('f6-multi-ping',{detail:Math.max(0,Date.now()-m.sent)}));
   else if(m.type==='race_finished'){racing.current=false;setMessage(`${m.winner} won the race!`);root.current?.dispatchEvent(new CustomEvent('f6-multi-finished',{detail:m.winner}))}
   else if(m.type==='race_ended'){
    const interrupted=racing.current;
    racing.current=false;setLobby(null);setOpen(false);setMessage(m.reason);
    if(interrupted)setDisconnectNotice('The other driver left the server. Your multiplayer race has ended.');
    root.current?.dispatchEvent(new Event('f6-multi-ended'));
   }
   else if(m.type==='error'||m.type==='notice')setMessage(m.message);
  };
  ws.onerror=()=>setMessage('Multiplayer is temporarily unavailable. Tap Try Again in a moment.');
  ws.onclose=()=>{clearInterval(pingTimer.current);if(!stopped){setConnected(false);setOnline([]);setLobby(null);setMessage('Multiplayer disconnected. Tap Try Again.');if(racing.current){racing.current=false;setOpen(false);setDisconnectNotice('Your connection to the multiplayer server was lost.');root.current?.dispatchEvent(new Event('f6-multi-ended'))}}};
  const raceState=e=>{if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify({type:'state',position:e.detail.position,npcs:e.detail.npcs}))};
  const leaveRace=()=>{racing.current=false;if(ws.readyState===WebSocket.OPEN)ws.send(JSON.stringify({type:'leave'}))};
  root.current?.addEventListener('f6-race-state',raceState);root.current?.addEventListener('f6-multi-leave',leaveRace);
  return()=>{stopped=true;clearInterval(pingTimer.current);root.current?.removeEventListener('f6-race-state',raceState);root.current?.removeEventListener('f6-multi-leave',leaveRace);ws.close();if(socket.current===ws)socket.current=null;setConnected(false)};
 },[user?.id,profile?.id,retry,root]);
 const reconnect=()=>{setMessage('Connecting to multiplayer…');setRetry(n=>n+1)};
 const enterLobby=kind=>{if(!profile){setEditing(true);setMessage('Complete your profile first.');return}setView(kind);setMessage('')};
 const refreshSocial=async()=>{
  if(!user?.id)return;
  const [links,received,sent]=await Promise.all([
   client.from('racer_friends').select('friend_id,racer_profiles!racer_friends_friend_id_fkey(username,display_name,avatar_url)').eq('user_id',user.id),
   client.from('racer_friend_requests').select('requester_id,racer_profiles!racer_friend_requests_requester_id_fkey(username,display_name,avatar_url)').eq('recipient_id',user.id),
   client.from('racer_friend_requests').select('recipient_id,racer_profiles!racer_friend_requests_recipient_id_fkey(username,display_name,avatar_url)').eq('requester_id',user.id)
  ]);
  for(const result of [links,received,sent])if(result.error)throw result.error;
  const ids=(links.data||[]).map(row=>row.friend_id).sort().join(',');
  setFriends(links.data||[]);setIncoming(received.data||[]);setOutgoing(sent.data||[]);
  if(ids!==knownFriends.current){knownFriends.current=ids;if(socket.current?.readyState===WebSocket.OPEN)socket.current.send(JSON.stringify({type:'refresh_friends'}))}
 };
 useEffect(()=>{
  if(!user?.id||!profile?.id)return;
  let active=true,busy=false;
  const check=async()=>{if(busy)return;busy=true;try{await refreshSocial()}catch(error){if(active)setMessage('Could not refresh friend requests: '+error.message)}finally{busy=false}};
  check();const timer=setInterval(check,10000);
  return()=>{active=false;clearInterval(timer)};
 },[user?.id,profile?.id]);
 const friendAction=async(name,args,success)=>{setBusy(true);setMessage('');try{
  const {error}=await client.rpc(name,args);if(error)throw error;
  await refreshSocial();setMessage(success);
 }catch(error){setMessage(error.message||'Friend request failed.')}finally{setBusy(false)}};
 const removeFriend=async()=>{if(!confirmFriend)return;const person=confirmFriend;setConfirmFriend(null);
  await friendAction('remove_racer_friend',{target_friend:person.id},`@${person.username} removed from friends.`);
 };
 useEffect(()=>{root.current?.dispatchEvent(new CustomEvent('f6-profile',{detail:profile?.display_name?{code:timingCode(profile.display_name),name:profile.display_name,number:profile.racing_number}:null}))},[profile,root]);
 const signIn=async()=>{setBusy(true);setMessage('');try{
  const inApp=new URLSearchParams(location.search).has('f6_android_app');
  const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:inApp?'formula6://auth/callback':location.origin+location.pathname}});
  if(error)throw error;
 }catch(error){setMessage(error.message||'Google sign-in could not start.');setBusy(false)}};
 const save=async e=>{e.preventDefault();if(!user)return;setBusy(true);setMessage('');try{
  const name=form.display_name,username=form.username.trim().toLowerCase(),abbreviation=timingCode(name),number=Number(form.racing_number);
  if(!(/^[a-zA-Z0-9_]{1,10}$/.test(name))||!(/^[a-z0-9_]{3,20}$/.test(username))||!Number.isInteger(number)||number<1||number>99)throw Error('Display name must be 1–10 letters, numbers or underscores with no spaces. Check friend username (3–20) and racing number (1–99).');
  let avatar_url=profile?.avatar_url||null;
  if(picture){if(picture.size>2097152||!['image/jpeg','image/png','image/webp'].includes(picture.type))throw Error('Choose a JPG, PNG or WebP image under 2 MB.');
   const ext=picture.type.split('/')[1].replace('jpeg','jpg');const path=`${user.id}/avatar.${ext}`;
   const {error}=await client.storage.from('racer-avatars').upload(path,picture,{upsert:true,contentType:picture.type});if(error)throw error;
   avatar_url=client.storage.from('racer-avatars').getPublicUrl(path).data.publicUrl+'?v='+Date.now();
  }
  const value={id:user.id,username,display_name:name,abbreviation,racing_number:number,avatar_url};
  const {data,error}=await client.from('racer_profiles').upsert(value).select().single();if(error)throw error;
  setProfile(data);setForm(data);setEditing(false);setPicture(null);setMessage('Profile saved.');
  // The lobby WebSocket outlives profile edits. Update its authenticated
  // roster from the saved database row, not from unsaved form text.
  if(connected&&socket.current?.readyState===WebSocket.OPEN)socket.current.send(JSON.stringify({type:'refresh_profile'}));
 }catch(err){setMessage(err.message)}finally{setBusy(false)}};
 const addFriend=async e=>{e.preventDefault();setBusy(true);setMessage('');try{const {error}=await client.rpc('request_racer_friend',{target_username:friendName.trim().replace(/^@/,'')});if(error)throw error;
  await refreshSocial();setAdd(false);setFriendName('');setView('requests');setMessage('Friend request sent. They can accept it in Multiplayer.');
 }catch(err){setMessage(err.message)}finally{setBusy(false)}};
 const logout=async()=>{if(lobby)send({type:'leave'});const {error}=await client.auth.signOut();if(error)setMessage(error.message);else{setOpen(false);setMessage('')}};
 const profileForm=<form className="profileForm" onSubmit={save}>
  <h2>{profile?'EDIT PROFILE':'FIRST SIGN-IN · SET UP PROFILE'}</h2>
  <label>Profile picture <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setPicture(e.target.files?.[0]||null)} /></label>
  <label>Display name (no spaces, max 10) <input required pattern="[a-zA-Z0-9_]{1,10}" title="Use letters, numbers or underscores—no spaces" maxLength="10" value={form.display_name||''} onChange={e=>setForm({...form,display_name:e.target.value})} /></label>
  <label>Friend username <input required minLength="3" maxLength="20" pattern="[a-zA-Z0-9_]{3,20}" value={form.username||''} onChange={e=>setForm({...form,username:e.target.value})} /></label>
  <label>Racing number (1–99) <input required type="number" min="1" max="99" value={form.racing_number??''} onChange={e=>setForm({...form,racing_number:e.target.value})} /></label>
  <div className="profileActions"><button disabled={busy} type="submit">SAVE PROFILE</button>{profile&&<button type="button" onClick={()=>setEditing(false)}>CANCEL</button>}</div>
 </form>;
 return <>
  {disconnectNotice&&<div className="raceDisconnectBackdrop">
   <section className="raceDisconnectPanel" role="alertdialog" aria-modal="true" aria-labelledby="raceDisconnectTitle" aria-describedby="raceDisconnectBody">
    <div className="raceDisconnectSurface">
     <button className="raceDisconnectClose" type="button" aria-label="Close disconnect message" onClick={()=>setDisconnectNotice(null)}>×</button>
     <h2 id="raceDisconnectTitle">YOU HAVE BEEN DISCONNECTED</h2>
     <strong>ERROR CODE: DX281</strong>
     <p id="raceDisconnectBody">You may have been kicked out of the server, have poor internet, or the other side has left the game. If this keeps happening, your device may be too old.</p>
     <p className="raceDisconnectReason">{disconnectNotice}</p>
    </div>
   </section>
  </div>}
  {menu&&user&&!open&&<div className="titleProfile"><span>{profile?`@${profile.username} · #${profile.racing_number}`:'PROFILE SETUP AVAILABLE'}</span><button onClick={()=>{setOpen(true);setEditing(true)}}>{profile?'EDIT PROFILE':'SET UP PROFILE'}</button>{profile&&incoming.length>0&&<button className="requestBadge" onClick={()=>{setOpen(true);setEditing(false);setView('requests')}}>FRIEND REQUESTS · {incoming.length}</button>}<button onClick={logout}>LOG OUT</button></div>}
  {open&&<div className="multiBackdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget){setConfirmFriend(null);setOpen(false);setEditing(false);setAdd(false)}}}>
   <section className={`multiPanel${editing&&user?' profilePanel':''}`} role="dialog" aria-modal="true" aria-label="Multiplayer">
    <div className="multiSurface">
    {editing&&user?<div className="multiOverlay">{profileForm}</div>:<>
     <img className="multiArtwork" src={!user?signedOut:friends.length?withFriends:noFriends} alt="" />
     {!user?<><button className="imageHit signLeft" onClick={signIn} disabled={busy} aria-label="Sign in with Google for multiplayer"/><button className="imageHit signRight" onClick={signIn} disabled={busy} aria-label="Sign in with Google for friends"/></>:<>
      <button className="imageHit createLobby" onClick={()=>enterLobby('create')} aria-label="Create lobby" />
      <button className="imageHit joinLobby" onClick={()=>enterLobby('join')} aria-label="Join lobby" />
      {friends.length>0&&<div className="friendScroll" aria-label="Friends list">{friends.map(({friend_id,racer_profiles:f})=><div className="friendRow" key={friend_id}>{f?.avatar_url?<img src={f.avatar_url} alt=""/>:<span className="friendAvatar"/>}<strong>@{f?.username} <small className={online.includes(friend_id)?'online':'offline'}>{online.includes(friend_id)?'ONLINE':'OFFLINE'}</small></strong><button className="friendRemove" onClick={()=>setConfirmFriend({id:friend_id,username:f?.username})} aria-label={`Remove friend @${f?.username}`}>×</button></div>)}</div>}
      <button className="imageHit addFriend" onClick={()=>setAdd(true)} aria-label="Add friends" />
      <button className="requestInboxButton" onClick={()=>setView('requests')}>FRIEND REQUESTS {incoming.length>0?`(${incoming.length})`:''}{outgoing.length>0?` · ${outgoing.length} SENT`:''}</button>
     </>}
    </>}
    {user&&view!=='home'&&!editing&&<div className="lobbyOverlay">
      <h2>{view==='requests'?'FRIEND REQUESTS':view==='room'?'F6 LOBBY':view==='join'?'JOIN LOBBY':'CREATE LOBBY'}</h2>
      {!connected&&view!=='requests'&&<div className="lobbySetup"><p>Connecting to multiplayer…</p><button onClick={reconnect}>TRY AGAIN</button></div>}
      {view==='requests'&&<div className="requestLists">
       <h3>RECEIVED {incoming.length>0&&`(${incoming.length})`}</h3>
       {incoming.length===0&&<p>No new friend requests.</p>}
       {incoming.map(({requester_id,racer_profiles:f})=><div className="requestRow" key={requester_id}><strong>@{f?.username||'Racer'}</strong><span>sent you a friend request</span><button disabled={busy} onClick={()=>friendAction('accept_racer_friend_request',{requester:requester_id},`You and @${f?.username} are now friends.`)}>ACCEPT</button><button className="quietAction" disabled={busy} onClick={()=>friendAction('decline_racer_friend_request',{requester:requester_id},'Friend request declined.')}>DECLINE</button></div>)}
       <h3>SENT {outgoing.length>0&&`(${outgoing.length})`}</h3>
       {outgoing.length===0&&<p>No requests waiting for a reply.</p>}
       {outgoing.map(({recipient_id,racer_profiles:f})=><div className="requestRow" key={recipient_id}><strong>@{f?.username||'Racer'}</strong><span>waiting for acceptance</span><button className="requestCancel" title="Cancel friend request" aria-label={`Cancel friend request to @${f?.username}`} disabled={busy} onClick={()=>friendAction('cancel_racer_friend_request',{recipient:recipient_id},'Friend request cancelled.')}>× <small>CANCEL REQUEST</small></button></div>)}
       <h3>FRIENDS ({friends.length})</h3>
       {friends.map(({friend_id,racer_profiles:f})=><div className="requestRow" key={friend_id}><strong>@{f?.username||'Racer'}</strong><span>{online.includes(friend_id)?'● ONLINE':'○ OFFLINE'}</span><button className="quietAction" aria-label={`Remove friend @${f?.username}`} onClick={()=>setConfirmFriend({id:friend_id,username:f?.username})}>REMOVE</button></div>)}
      </div>}
      {connected&&view==='create'&&<button onClick={()=>send({type:'create'})}>CREATE SIX-LETTER CODE</button>}
      {connected&&view==='join'&&<form onSubmit={e=>{e.preventDefault();send({type:'join',code:joinCode})}}><label>Six-letter code <input maxLength={6} pattern="[A-Za-z]{6}" required value={joinCode} onChange={e=>setJoinCode(e.target.value.toUpperCase())} placeholder="ABCDEF" /></label><button>JOIN</button></form>}
      {view==='room'&&lobby&&<><p className="lobbyCode">CODE: <strong>{lobby.code}</strong> <button onClick={()=>navigator.clipboard?.writeText(lobby.code)}>COPY</button></p>
       <p>{lobby.players.length} player{lobby.players.length===1?'':'s'} · {lobby.phase==='waiting'?'Waiting for racers': 'Race in progress'}</p>
       <ul className="lobbyPlayers">{lobby.players.map(p=><li key={p.id}>{p.name}{p.id===lobby.host?' ★ HOST':''}</li>)}</ul>
       {lobby.phase==='waiting'&&<><label>Laps: <strong>{lobby.laps}</strong> <input type="range" min="1" max="8" value={lobby.laps} disabled={lobby.host!==user.id} onChange={e=>send({type:'options',laps:Number(e.target.value),npcs:lobby.npcs})} /></label>
        <label className="lobbyCheck"><input type="checkbox" checked={lobby.npcs} disabled={lobby.host!==user.id} onChange={e=>send({type:'options',laps:lobby.laps,npcs:e.target.checked})} /> Race with NPCs (short grid intro)</label>
        <h3>INVITE ONLINE FRIENDS</h3><div className="lobbyInvites">{friends.map(({friend_id,racer_profiles:f})=><button key={friend_id} disabled={!online.includes(friend_id)||lobby.players.some(p=>p.id===friend_id)} onClick={()=>send({type:'invite',friend:friend_id})}>@{f?.username} · {online.includes(friend_id)?'INVITE':'OFFLINE'}</button>)}</div>
        {lobby.host===user.id&&<button className="lobbyStart" disabled={lobby.players.length<2} onClick={()=>send({type:'start'})}>START RACE {lobby.players.length<2?'(NEED 2 PLAYERS)':''}</button>}</>}
       <button onClick={()=>send({type:'leave'})}>LEAVE LOBBY</button></>}
      {view!=='room'&&<button onClick={()=>setView(lobby?'room':'home')}>BACK</button>}
    </div>}
    {invite&&<div className="invitePrompt"><strong>{invite.from} invited you to lobby {invite.code}</strong><button onClick={()=>{if(lobby)send({type:'leave'});send({type:'join',code:invite.code});setInvite(null)}}>JOIN</button><button onClick={()=>setInvite(null)}>DECLINE</button></div>}
    {add&&<form className="friendPrompt" onSubmit={addFriend}><label htmlFor="friendUsername">SEND FRIEND REQUEST BY USERNAME</label><input id="friendUsername" autoFocus required value={friendName} onChange={e=>setFriendName(e.target.value)} placeholder="@username"/><button disabled={busy}>SEND REQUEST</button><button type="button" onClick={()=>setAdd(false)}>CANCEL</button></form>}
    {confirmFriend&&<div className="friendConfirm" role="dialog" aria-modal="true" aria-label="Remove friend"><div className="friendConfirmCard"><span className="confirmIcon">✕</span><h2>Remove @{confirmFriend.username}?</h2><p>You will both disappear from each other's friends lists. You can send a new request later.</p><div><button onClick={()=>setConfirmFriend(null)}>KEEP FRIEND</button><button className="confirmRemove" disabled={busy} onClick={removeFriend}>REMOVE FRIEND</button></div></div></div>}
    {message&&<div className="multiMessage" role="status">{message}</div>}
    </div>
    <button className="multiClose" type="button" onClick={()=>{setOpen(false);setEditing(false);setAdd(false);setConfirmFriend(null)}} aria-label="Close multiplayer">×</button>
   </section>
  </div>}
 </>;
}
