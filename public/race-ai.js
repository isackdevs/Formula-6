// Lightweight, deterministic 13-car Mercedes grid. The player occupies slot 13.
// Shared instanced geometry keeps the complete field to a handful of draw calls.
const RaceAI=(()=>{
 const BOT_SLOTS=[14,11,12,9,10,7,8,5,6,3,4,1,2];
 const DIFFICULTY={easy:.78,normal:1,hard:1.19};
 const clamp=(x,a,b)=>Math.max(a,Math.min(b,x));
 return class {
  constructor(THREE,scene,CL,hl,Y0){
   this.THREE=THREE;this.CL=CL;this.hl=hl;this.Y0=Y0;
   this.distance=new Float64Array(CL.n+1);
   for(let i=0;i<CL.n;i++)this.distance[i+1]=this.distance[i]+Math.hypot(CL.x[(i+1)%CL.n]-CL.x[i],CL.z[(i+1)%CL.n]-CL.z[i]);
   this.length=this.distance[CL.n];this.difficulty='normal';
   // Ten metres between same-lane grid rows keeps a leading Mercedes' rear
   // out of the cockpit near plane (five metres looked like a floating orb).
   this.bots=BOT_SLOTS.map((slot,i)=>({id:'NPC '+(i+1),slot,s:30-Math.floor((slot-1)/2)*10,speed:0,lane:slot%2? -1.8:1.8,targetLane:slot%2?-1.8:1.8,pass:0,position:null,mistake:0,mistakeCooldown:18+i*9,mistakeSide:i%2?1:-1}));
   this.parts=[];const add=(geo,material,transforms)=>{
    const mesh=new THREE.InstancedMesh(geo,material,this.bots.length*transforms.length);
    mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);scene.add(mesh);
    this.parts.push({mesh,transforms});
   };
   const silver=new THREE.MeshLambertMaterial({color:0xaebdc0}),cyan=new THREE.MeshLambertMaterial({color:0x00b9af}),black=new THREE.MeshLambertMaterial({color:0x111619});
   const part=(x,y,z,rx=0,ry=0,rz=0)=>new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),new THREE.Quaternion().setFromEuler(new THREE.Euler(rx,ry,rz)),new THREE.Vector3(1,1,1));
   add(new THREE.BoxGeometry(1.24,.24,2.75),silver,[part(0,.46,0)]);
   add(new THREE.BoxGeometry(.48,.16,1.65),silver,[part(0,.40,1.55)]);
   add(new THREE.BoxGeometry(1.65,.08,.30),cyan,[part(0,.33,2.15),part(0,.82,-1.62)]);
   add(new THREE.BoxGeometry(.58,.20,.75),black,[part(0,.68,-.35)]);
   add(new THREE.CylinderGeometry(.34,.34,.25,10),black,[-1,1].flatMap(x=>[-1.05,1.08].map(z=>part(x*.8,.34,z,0,0,Math.PI/2))));
   this.root=new THREE.Object3D();this.tmp=new THREE.Matrix4();
   this.placeAll();
  }
  sample(s,lane){
   let d=((s%this.length)+this.length)%this.length;
   let lo=0,hi=this.CL.n;
   while(lo+1<hi){let mid=(lo+hi)>>1;if(this.distance[mid]<=d)lo=mid;else hi=mid}
   const i=lo,j=(i+1)%this.CL.n,t=clamp((d-this.distance[i])/(this.distance[i+1]-this.distance[i]||1),0,1);
   const dx=this.CL.x[j]-this.CL.x[i],dz=this.CL.z[j]-this.CL.z[i],len=Math.hypot(dx,dz)||1;
   return {x:this.CL.x[i]+dx*t-dz/len*lane,z:this.CL.z[i]+dz*t+dx/len*lane,y:this.hl(i,lane)-this.Y0+.04,heading:Math.atan2(dx,dz),index:i};
  }
  update(dt,active,playerX,playerZ){
   if(active){
    const difficulty=DIFFICULTY[this.difficulty]||1;
    for(const [i,bot] of this.bots.entries()){
     const point=this.sample(bot.s,bot.lane),next=this.sample(bot.s+42,bot.lane),far=this.sample(bot.s+78,bot.lane);
     const bend=Math.abs(Math.atan2(Math.sin(next.heading-point.heading),Math.cos(next.heading-point.heading)))
       +.35*Math.abs(Math.atan2(Math.sin(far.heading-next.heading),Math.cos(far.heading-next.heading)));
     // Brake early for a bend; the target is a velocity, not a constant
     // progress-per-frame. Cornering difficulty changes both speed and errors.
     const cornerLimit=clamp(75-bend*180,19,75);
     const target=Math.min(cornerLimit,(55+i%5*2)*difficulty);
     bot.speed+=clamp(target-bot.speed,-32*dt,10*dt);
     bot.mistakeCooldown-=dt;
     if(bot.mistake<=0&&bot.mistakeCooldown<=0&&bend>.14){
      bot.mistake=4.2+i%3*.35;bot.mistakeSide=i%2?1:-1;
      bot.mistakeCooldown=(this.difficulty==='easy'?20:32)+i%6*7;
      bot.speed=Math.min(bot.speed,cornerLimit*.62);
     }
     if(bot.mistake>0){
      bot.mistake=Math.max(0,bot.mistake-dt);
      // Slide beyond the painted edge, slow on the runoff, then steer back.
      const paintEdge=bot.mistakeSide>0?this.CL.hr[point.index]:this.CL.hl[point.index];
      const runoff=bot.mistakeSide>0?this.CL.wr[point.index]:this.CL.wl[point.index];
      const edge=bot.mistakeSide*Math.min(paintEdge+2.4,runoff-1.5);
      bot.targetLane=bot.mistake>1.3?edge:bot.slot%2?-1.8:1.8;
      bot.speed=Math.min(bot.speed,bot.mistake>1.3?cornerLimit*.53:cornerLimit*.72);
     }
     // Choose an adjacent safe lane before passing a slower car. Keep a smooth
     // lateral animation, never teleport between lanes or alter the circuit.
     let ahead=null;
     for(const other of this.bots){const gap=other.s-bot.s;if(other!==bot&&gap>0&&gap<12&&Math.abs(other.lane-bot.lane)<2.3){ahead=other;break}}
     if(bot.mistake<=0&&ahead&&bot.speed>ahead.speed+1&&bot.pass<=0){bot.pass=3;bot.targetLane=bot.lane<0?1.85:-1.85}
     if(bot.pass>0){bot.pass-=dt;if(bot.pass<=0&&bot.mistake<=0)bot.targetLane=bot.slot%2?-1.8:1.8}
     if(bot.mistake<=0&&Math.hypot(point.x-playerX,point.z-playerZ)<5)bot.targetLane=bot.lane<0?-2.8:2.8;
     bot.lane+=clamp(bot.targetLane-bot.lane,-(bot.mistake>0?5:1.8)*dt,(bot.mistake>0?5:1.8)*dt);
     bot.s+=Math.max(0,bot.speed)*dt;
    }
    // Keep the Mercedes field from overlapping when two cars converge on the
    // same lane. Sort by progress and cap the trailing car behind the leader.
    const ordered=[...this.bots].sort((a,b)=>b.s-a.s);
    for(let i=1;i<ordered.length;i++){
     const front=ordered[i-1],rear=ordered[i];
     if(front.s-rear.s<3.4&&Math.abs(front.lane-rear.lane)<1.5){
      rear.s=Math.min(rear.s,front.s-3.4);rear.speed=Math.min(rear.speed,front.speed);
     }
    }
   }
   this.placeAll();
  }
  placeAll(){
   // One circuit sample and root transform per car, not per *mesh* per car.
   // The Mercedes has dozens of shared parts: the old loop repeated hundreds
   // of binary track searches every frame and delayed touch handling on phones.
   for(const bot of this.bots){
    const point=this.sample(bot.s,bot.lane);bot.position=point;
    this.root.position.set(point.x,point.y,point.z);this.root.rotation.set(0,point.heading,0);this.root.updateMatrix();
    if(!bot.transform)bot.transform=new this.THREE.Matrix4();
    bot.transform.copy(this.root.matrix);
   }
   for(const part of this.parts){
    for(let i=0;i<this.bots.length;i++){
     const transform=this.bots[i].transform;
     part.transforms.forEach((offset,j)=>{this.tmp.multiplyMatrices(transform,offset);part.mesh.setMatrixAt(i*part.transforms.length+j,this.tmp)});
    }
    part.mesh.instanceMatrix.needsUpdate=true;
   }
  }
  // Use the player's decoded Mercedes meshes, not the old box prototype. Every
  // source geometry/material is shared; one InstancedMesh draws each detail for
  // all 13 opponents. Skip cockpit LCD, steering wheel and stray sponsor atlas.
  useMercedes(car,scene,mobile,lod){
   this.dispose(scene);this.parts=[];this.haloParts=[];
   const THREE=this.THREE, count=this.bots.length;
   for(const group of car.children){
    if(group.userData.partName==='sw')continue; // hidden cockpit steering wheel
    const offset=new THREE.Matrix4().makeTranslation(group.position.x,group.position.y,group.position.z);
    const inside=group.children[0];
    if(!inside)continue;
    for(const source of inside.children){
     if(!source.isMesh||!source.visible||source.material.map?.image?.width===512&&source.material.map?.image?.height===300)continue;
     if(source.userData.materialName==='mercedes_decals.005')continue; // oversized sponsor atlas near cockpit
     // Keep full silhouette and wheel shapes on mobile; discard small accessory
     // triangles only when necessary to stay within the mobile GPU budget.
     if(mobile && source.geometry.index?.count<24)continue;
     let geometry=source.geometry;
     const detail=mobile&&lod&&RACE_LOD[source.userData.lodKey];
     if(detail){
      geometry=new THREE.BufferGeometry();
      for(const [name,attribute] of Object.entries(source.geometry.attributes))geometry.setAttribute(name,attribute);
      geometry.setIndex(new THREE.BufferAttribute(new Uint32Array(lod,detail[0],detail[1]),1));
      // The LOD index comes from the original unsplit body: strip its round
      // head here too. The dedicated head mesh below handles Halo On/Off.
      if(source.userData.materialName==='mercedes_paint.007')splitDriverHead(geometry)?.dispose();
      // Original reduced indices still contain 30 of the eye-line cap's
      // triangles; removing it here keeps mobile NPCs/peers in sync.
      if(source.userData.materialName==='mercedes_detail.007')splitHaloEyeCap(geometry,false)?.dispose();
     }
     const mesh=new THREE.InstancedMesh(geometry,source.material,count);
     mesh.frustumCulled=false;mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
     mesh.userData.materialName=source.userData.materialName;scene.add(mesh);this.parts.push({mesh,transforms:[offset],shared:true,ownGeometry:geometry!==source.geometry});
     if(source.userData.haloPart)this.haloParts.push(mesh);
    }
   }
   this.placeAll();
  }
  setHaloVisible(enabled){for(const mesh of this.haloParts||[])mesh.visible=!!enabled}
  // Resolve contact in the XZ plane after movement. Project onto the swept
  // player segment as well as the current position so a fast car cannot tunnel.
  contact(px,pz,oldX,oldZ,speed,dt){
   let collision=false;
   for(const bot of this.bots){
    const pos=this.sample(bot.s,bot.lane);const dx=px-oldX,dz=pz-oldZ;
    const t=clamp(((pos.x-oldX)*dx+(pos.z-oldZ)*dz)/(dx*dx+dz*dz||1),0,1);
    const nearX=oldX+dx*t,nearZ=oldZ+dz*t;
    const dist=Math.hypot(pos.x-nearX,pos.z-nearZ);
    if(dist>2.6||Math.abs(pos.y-this.hl(pos.index,0)+this.Y0)>4)continue;
    collision=true;
    // Separate sideways, never teleport behind the opponent. A bounded
    // correction each frame removes overlap without a backwards camera snap.
    const lateralX=-Math.cos(pos.heading),lateralZ=Math.sin(pos.heading);
    const side=(px-pos.x)*lateralX+(pz-pos.z)*lateralZ;
    const direction=Math.sign(side)||Math.sign(bot.lane)||1;
    const correction=Math.min(Math.max(0,2.65-dist),Math.max(.02,dt*10));
    px+=lateralX*direction*correction;pz+=lateralZ*direction*correction;
    // Both cars yield slightly, instead of reflecting the whole impact into
    // the player. The NPC's natural lane steering brings it back afterward.
    bot.lane-=direction*Math.min(.08,dt*2);
    bot.speed=Math.max(0,bot.speed-Math.max(0,speed-bot.speed)*.025);
   }
   if(collision)this.placeAll();
   return {x:px,z:pz,collision};
  }
  reset(){this.bots.forEach(bot=>{bot.s=30-Math.floor((bot.slot-1)/2)*10;bot.speed=0;bot.lane=bot.targetLane=bot.slot%2?-1.8:1.8;bot.pass=0;bot.mistake=0;bot.mistakeCooldown=18+this.bots.indexOf(bot)*9});this.placeAll()}
  setDifficulty(value){if(DIFFICULTY[value])this.difficulty=value}
  dispose(scene){for(const {mesh,shared,ownGeometry} of this.parts){scene.remove(mesh);if(ownGeometry)mesh.geometry.dispose();if(!shared){mesh.geometry.dispose();mesh.material.dispose()}}}
 };
})();
