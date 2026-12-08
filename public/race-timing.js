// Live 14-driver F6 timing tower. Rows move with CSS transforms on overtakes.
const RaceTiming=class {
 constructor(node,ai){
  this.node=node;this.ai=ai;this.lastRanks=new Map();this.nextDraw=0;
  this.drivers=[{id:'YOU',slot:13},...ai.bots];
  this.rows=new Map();
  for(const driver of this.drivers){
   const row=document.createElement('div');row.className='timingRow'+(driver.id==='YOU'?' player':'');
   const number=document.createElement('b');number.className='timingPosition';
   const star=document.createElement('span');star.className='timingStar';star.textContent='✳';
   const name=document.createElement('strong');name.className='timingName';name.textContent=driver.id;
   const gap=document.createElement('span');gap.className='timingGap';
   const trend=document.createElement('span');trend.className='timingTrend';
   row.append(number,star,name,gap,trend);node.appendChild(row);
   this.rows.set(driver.id,{row,number,gap,trend});
  }
  this.draw(-30,0,true);
 }
 draw(playerMeters,elapsed,force=false){
  if(!force&&elapsed<this.nextDraw)return;
  this.nextDraw=elapsed+.15;
  const standings=[{id:'YOU',s:playerMeters,speed:0,slot:13},...this.ai.bots];
  standings.sort((a,b)=>b.s-a.s||a.slot-b.slot);
  const lead=standings[0].s;
  const leadSpeed=Math.max(24,standings[0].speed||60);
  const lap=Math.max(1,Math.floor(Math.max(0,lead)/this.ai.length)+1);
  document.getElementById('towerLap').textContent='RACE · LAP '+lap;
  standings.forEach((driver,rank)=>{
   const {row,number,gap,trend}=this.rows.get(driver.id);
   const old=this.lastRanks.get(driver.id);
   row.style.transform=`translateY(${rank*28}px)`;
   number.textContent=String(rank+1);
   gap.textContent=rank?`+${((lead-driver.s)/leadSpeed).toFixed(1)}`:'LEADER';
   if(old!==undefined&&old!==rank){
    trend.textContent=old>rank?'▲':'▼';
    row.classList.remove('overtake-up','overtake-down');
    // Restart the animation even if the same driver passes again.
    void row.offsetWidth;
    row.classList.add(old>rank?'overtake-up':'overtake-down');
   }
   this.lastRanks.set(driver.id,rank);
  });
 }
};
