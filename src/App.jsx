import React,{useEffect,useRef} from 'react';
import {mountFormula6} from './engine';
import sepangSponsors from './assets/sepang-sponsors.png';
import './styles.css';

export default function App(){
  const root=useRef(null);
  useEffect(()=>mountFormula6(root.current),[]);
  return <main ref={root}>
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
    <div id="gridscr" onContextMenu={event=>event.preventDefault()}><video id="gridvid" playsInline /></div>
    <iframe id="raceframe" title="Sepang Grand Prix race" tabIndex={0} allow="autoplay" />
    <div id="sequenceShade" />
    <img id="sepangSponsors" src={sepangSponsors} alt="PETRONAS Sepang International Circuit partners" />
    <button id="enableSound" type="button" hidden>Tap to play music</button>
    <button id="back" type="button">Back</button>
    <div id="hint">Hover a button and click it. Arrow keys and Enter work too. Press R to replay the intro.</div>
  </main>;
}
