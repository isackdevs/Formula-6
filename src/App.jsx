import React,{useEffect,useRef} from 'react';
import {mountFormula6} from './engine';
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
    <div id="cinscr"><video id="cinvid" playsInline /></div>
    <div id="flyover" aria-label="Aerial view of Sepang International Circuit">
      <div className="flyover-label"><span>F6 / MALAYSIA</span><strong>SEPANG INTERNATIONAL CIRCUIT</strong><small>AERIAL FLYOVER</small></div>
      <div id="flyover-shade" />
    </div>
    <button id="back" type="button">Back</button>
    <div id="hint">Hover a button and click it. Arrow keys and Enter work too. Press R to replay the intro.</div>
  </main>;
}
