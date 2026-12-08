import React,{useEffect,useRef,useState} from 'react';
import {mountFormula6} from './engine';
import sepangSponsors from './assets/sepang-sponsors.png';
import gridPortrait from './assets/grid-driver-portrait.png';
import './styles.css';
import Multiplayer from './Multiplayer';

export default function App(){
  const root=useRef(null);
  const [outdated,setOutdated]=useState(false);
  useEffect(()=>mountFormula6(root.current),[]);
  useEffect(()=>{
    let stopped=false;
    const check=async()=>{
      if(document.hidden)return;
      try{
        const url=new URL('version.json',document.baseURI);
        url.searchParams.set('check',String(Date.now()));
        const response=await fetch(url,{cache:'no-store'});
        if(!response.ok)return; // No warning just because the user is offline.
        const {buildId}=await response.json();
        if(!stopped&&buildId&&buildId!==__APP_BUILD_ID__)setOutdated(true);
      }catch{ /* No network in offline mode; the current session remains usable. */ }
    };
    const onVisible=()=>{if(!document.hidden)check();};
    const interval=setInterval(check,45000);
    document.addEventListener('visibilitychange',onVisible);
    window.addEventListener('focus',check);
    window.addEventListener('pageshow',check); // Also recheck sessions restored from mobile back/forward cache.
    window.addEventListener('online',check);
    check();
    return ()=>{stopped=true;clearInterval(interval);document.removeEventListener('visibilitychange',onVisible);window.removeEventListener('focus',check);window.removeEventListener('pageshow',check);window.removeEventListener('online',check);};
  },[]);
  const refresh=()=>{
    const url=new URL(window.location.href);
    url.searchParams.set('refresh',String(Date.now()));
    window.location.replace(url.href);
  };
  return <main ref={root} onContextMenu={event=>event.preventDefault()}>
    <canvas id="c" aria-label="Formula 6 menu" />
    <div id="loadscr">
      <div id="mediaframe">
        <img id="loadimg" alt="Formula 6 logo" />
        <div id="loadprogress">
          <div id="loadlbl">LOADING...</div>
          <div id="loadtrack"><div id="loadbar" /></div>
          <div id="loadpct">0%</div>
        </div>
      </div>
    </div>
    <div id="cinscr" onContextMenu={event=>event.preventDefault()}><video id="cinvid" playsInline /></div>
    <div id="gridscr" onContextMenu={event=>event.preventDefault()}><video id="gridvid" playsInline /><div id="multiGridIntro" hidden /><img id="gridFilmPortrait" src={gridPortrait} alt="" hidden /><div id="gridPlayerPlate" aria-label="Your starting grid profile" hidden><strong id="gridPlayerName" /><span id="gridPlayerNumber" /></div></div>
    <iframe id="raceframe" title="Sepang Grand Prix race" tabIndex={0} allow="autoplay" />
    <div id="sequenceShade" />
    <div id="aerialFallback" hidden aria-label="Sepang circuit aerial view" />
    <div id="aerialStatus" role="status" hidden>Loading aerial view…</div>
    <img id="sepangSponsors" src={sepangSponsors} alt="PETRONAS Sepang International Circuit partners" />
    <button id="enableSound" type="button" hidden>Tap to play music</button>
    <button id="back" type="button">Back</button>
    <div id="menuDifficulty" hidden aria-label="NPC difficulty">
      <strong>NPC DIFFICULTY</strong>
      <button type="button" data-menu-difficulty="easy">EASY</button>
      <button type="button" data-menu-difficulty="normal">NORMAL</button>
      <button type="button" data-menu-difficulty="hard">HARD</button>
    </div>
    <div id="hint">Hover a button and click it. Arrow keys and Enter work too. Press R to replay the intro.</div>
    <Multiplayer root={root} />
    {outdated&&<div id="oldSession" role="alertdialog" aria-modal="true" aria-label="Refresh required">
      <div><p>The current session is old. Refresh the page.</p><button type="button" onClick={refresh}>Refresh</button></div>
    </div>}
  </main>;
}
