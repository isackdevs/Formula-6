import React,{useEffect,useState} from 'react';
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
 const [open,setOpen]=useState(false),[menu,setMenu]=useState(false),[user,setUser]=useState(null),[profile,setProfile]=useState(null),[friends,setFriends]=useState([]),[editing,setEditing]=useState(false),[form,setForm]=useState(blank),[picture,setPicture]=useState(null),[add,setAdd]=useState(false),[friendName,setFriendName]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 useEffect(()=>{
  const popup=()=>{setOpen(true);setEditing(!profile);setMessage('')};
  const screen=e=>{setMenu(e.detail==='menu');if(e.detail!=='play')setOpen(false)};
  const escape=e=>{if(e.key==='Escape'){setOpen(false);setAdd(false);setEditing(false)}};
  root.current.addEventListener('f6-multiplayer',popup);root.current.addEventListener('f6-screen',screen);window.addEventListener('keydown',escape);
  const {data:{subscription}}=client.auth.onAuthStateChange((_event,session)=>{setUser(session?.user||null)});
  client.auth.getUser().then(({data})=>setUser(data.user||null)).catch(()=>{});
  return()=>{root.current?.removeEventListener('f6-multiplayer',popup);root.current?.removeEventListener('f6-screen',screen);window.removeEventListener('keydown',escape);subscription.unsubscribe()};
 },[root,profile]);
 useEffect(()=>{
  if(!user){setProfile(null);setFriends([]);setEditing(false);return}
  let current=true;
  async function load(){const {data,error}=await client.from('racer_profiles').select('*').eq('id',user.id).maybeSingle();if(!current)return;
   if(error){setMessage('Could not load profile: '+error.message);return}setProfile(data);if(!data){setEditing(true);const promptKey='f6-profile-prompted-'+user.id;try{if(!sessionStorage.getItem(promptKey)){sessionStorage.setItem(promptKey,'1');setOpen(true)}}catch{/* Private browsing can disable session storage; setup remains in the title menu. */}}else setForm(data);
   const {data:links,error:friendError}=await client.from('racer_friends').select('friend_id,racer_profiles!racer_friends_friend_id_fkey(username,display_name,avatar_url)').eq('user_id',user.id);
   if(current){if(friendError)setMessage(friendError.message);setFriends(links||[])}
  }load();return()=>{current=false};
 },[user]);
 useEffect(()=>{root.current?.dispatchEvent(new CustomEvent('f6-profile',{detail:profile?.display_name?timingCode(profile.display_name):'YOU'}))},[profile,root]);
 const signIn=async()=>{setBusy(true);const {error}=await client.auth.signInWithOAuth({provider:'google',options:{redirectTo:location.origin+location.pathname}});if(error){setMessage(error.message);setBusy(false)}};
 const save=async e=>{e.preventDefault();if(!user)return;setBusy(true);setMessage('');try{
  const name=form.display_name.trim(),username=form.username.trim().toLowerCase(),abbreviation=timingCode(name),number=Number(form.racing_number);
  if(name.length<1||name.length>10||!(/^[a-z0-9_]{3,20}$/.test(username))||!Number.isInteger(number)||number<1||number>99)throw Error('Check display name (1–10), friend username (3–20), and racing number (1–99).');
  let avatar_url=profile?.avatar_url||null;
  if(picture){if(picture.size>2097152||!['image/jpeg','image/png','image/webp'].includes(picture.type))throw Error('Choose a JPG, PNG or WebP image under 2 MB.');
   const ext=picture.type.split('/')[1].replace('jpeg','jpg');const path=`${user.id}/avatar.${ext}`;
   const {error}=await client.storage.from('racer-avatars').upload(path,picture,{upsert:true,contentType:picture.type});if(error)throw error;
   avatar_url=client.storage.from('racer-avatars').getPublicUrl(path).data.publicUrl+'?v='+Date.now();
  }
  const value={id:user.id,username,display_name:name,abbreviation,racing_number:number,avatar_url};
  const {data,error}=await client.from('racer_profiles').upsert(value).select().single();if(error)throw error;
  setProfile(data);setEditing(false);setPicture(null);setMessage('Profile saved.');
 }catch(err){setMessage(err.message)}finally{setBusy(false)}};
 const addFriend=async e=>{e.preventDefault();setBusy(true);setMessage('');try{const {error}=await client.rpc('add_racer_friend',{target_username:friendName.trim().replace(/^@/,'')});if(error)throw error;
  const {data, error:readError}=await client.from('racer_friends').select('friend_id,racer_profiles!racer_friends_friend_id_fkey(username,display_name,avatar_url)').eq('user_id',user.id);if(readError)throw readError;
  setFriends(data||[]);setAdd(false);setFriendName('');setMessage('Friend added.');
 }catch(err){setMessage(err.message)}finally{setBusy(false)}};
 const logout=async()=>{const {error}=await client.auth.signOut();if(error)setMessage(error.message);else{setOpen(false);setMessage('')}};
 const profileForm=<form className="profileForm" onSubmit={save}>
  <h2>{profile?'EDIT PROFILE':'FIRST SIGN-IN · SET UP PROFILE'}</h2>
  <label>Profile picture <input type="file" accept="image/jpeg,image/png,image/webp" onChange={e=>setPicture(e.target.files?.[0]||null)} /></label>
  <label>Display name (max 10) <input required maxLength="10" value={form.display_name||''} onChange={e=>setForm({...form,display_name:e.target.value})} /></label>
  <label>Friend username <input required minLength="3" maxLength="20" pattern="[a-zA-Z0-9_]{3,20}" value={form.username||''} onChange={e=>setForm({...form,username:e.target.value})} /></label>
  <label>Racing number (1–99) <input required type="number" min="1" max="99" value={form.racing_number??''} onChange={e=>setForm({...form,racing_number:e.target.value})} /></label>
  <div className="profileActions"><button disabled={busy} type="submit">SAVE PROFILE</button>{profile&&<button type="button" onClick={()=>setEditing(false)}>CANCEL</button>}</div>
 </form>;
 return <>
  {menu&&user&&<div className="titleProfile"><span>{profile?`@${profile.username} · #${profile.racing_number}`:'PROFILE SETUP AVAILABLE'}</span><button onClick={()=>{setOpen(true);setEditing(true)}}>{profile?'EDIT PROFILE':'SET UP PROFILE'}</button><button onClick={logout}>LOG OUT</button></div>}
  {open&&<div className="multiBackdrop" role="presentation" onMouseDown={e=>{if(e.target===e.currentTarget){setOpen(false);setEditing(false);setAdd(false)}}}>
   <section className="multiPanel" role="dialog" aria-modal="true" aria-label="Multiplayer">
    <div className="multiSurface">
    {editing&&user?<div className="multiOverlay">{profileForm}</div>:<>
     <img className="multiArtwork" src={!user?signedOut:friends.length?withFriends:noFriends} alt="" />
     {!user?<><button className="imageHit signLeft" onClick={signIn} disabled={busy} aria-label="Sign in with Google for multiplayer"/><button className="imageHit signRight" onClick={signIn} disabled={busy} aria-label="Sign in with Google for friends"/></>:<>
      <button className="imageHit createLobby" onClick={()=>setMessage('Lobby racing is not available yet. Your profile and friends are saved.') } aria-label="Create lobby (not available yet)" />
      <button className="imageHit joinLobby" onClick={()=>setMessage('Lobby racing is not available yet. Your profile and friends are saved.') } aria-label="Join lobby (not available yet)" />
      {friends.length>0&&<div className="friendScroll" aria-label="Friends list">{friends.map(({friend_id,racer_profiles:f})=><div className="friendRow" key={friend_id}>{f?.avatar_url?<img src={f.avatar_url} alt=""/>:<span className="friendAvatar"/>}<strong>@{f?.username}</strong></div>)}</div>}
      <button className="imageHit addFriend" onClick={()=>setAdd(true)} aria-label="Add friends" />
     </>}
    </>}
    {add&&<form className="friendPrompt" onSubmit={addFriend}><label htmlFor="friendUsername">ADD FRIEND BY USERNAME</label><input id="friendUsername" autoFocus required value={friendName} onChange={e=>setFriendName(e.target.value)} placeholder="@username"/><button disabled={busy}>ADD</button><button type="button" onClick={()=>setAdd(false)}>CANCEL</button></form>}
    {message&&<div className="multiMessage" role="status">{message}</div>}
    </div>
    <button className="multiClose" type="button" onClick={()=>{setOpen(false);setEditing(false);setAdd(false)}} aria-label="Close multiplayer">×</button>
   </section>
  </div>}
 </>;
}
