import * as THREE from 'three';

// An original, stylized circuit model: two long straights, a pit complex,
// sweeping bends and tight technical corners inspired by Sepang's layout.
const layout=[
  [-98,-45],[-65,-48],[-20,-48],[30,-48],[76,-47],[99,-39],
  [96,-24],[77,-14],[53,-18],[37,-29],[21,-25],[17,-8],
  [35,8],[64,12],[82,24],[79,43],[56,48],[31,36],
  [12,20],[-6,25],[-20,42],[-42,53],[-67,45],[-78,27],
  [-70,11],[-50,2],[-57,-12],[-79,-18],[-100,-31]
];

function circuitRibbon(samples,width,offset,height){
  const vertices=[],indices=[];
  for(let i=0;i<samples.length;i++){
    const before=samples[(i-1+samples.length)%samples.length];
    const after=samples[(i+1)%samples.length];
    const dx=after.x-before.x,dz=after.z-before.z,length=Math.hypot(dx,dz);
    const nx=-dz/length,nz=dx/length;
    for(const side of [-1,1]){
      const distance=offset+side*width/2;
      vertices.push(samples[i].x+nx*distance,height,samples[i].z+nz*distance);
    }
    const next=(i+1)%samples.length;
    indices.push(2*i,2*next,2*i+1,2*i+1,2*next,2*next+1);
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(vertices,3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

export function createSepangFlyover(){
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0xb5c9bf);
  scene.fog=new THREE.Fog(0xb5c9bf,220,570);
  const camera=new THREE.PerspectiveCamera(42,1,0.5,850);
  scene.add(new THREE.HemisphereLight(0xe6f3ff,0x617344,2.2));
  const sun=new THREE.DirectionalLight(0xffedc7,2.5);
  sun.position.set(-80,150,60);
  scene.add(sun);

  const grass=new THREE.Mesh(new THREE.PlaneGeometry(520,430),new THREE.MeshLambertMaterial({color:0x659554}));
  grass.rotation.x=-Math.PI/2;
  grass.position.y=-0.35;
  scene.add(grass);

  // Grass variation gives the site some scale without adding external imagery.
  let seed=271828;
  const random=()=>{seed=(seed*1664525+1013904223)>>>0;return seed/4294967296;};
  const patches=[0x598b4e,0x709d58,0x76a15c,0x5c8d51].map(color=>new THREE.MeshLambertMaterial({color,transparent:true,opacity:0.65,depthWrite:false}));
  const patchGeo=new THREE.PlaneGeometry(1,1);
  for(let i=0;i<170;i++){
    const mesh=new THREE.Mesh(patchGeo,patches[i%patches.length]);
    mesh.rotation.x=-Math.PI/2;
    mesh.rotation.z=random()*Math.PI;
    mesh.position.set((random()-.5)*470,-0.31,(random()-.5)*390);
    mesh.scale.set(8+random()*26,3+random()*11,1);
    scene.add(mesh);
  }

  const route=new THREE.CatmullRomCurve3(layout.map(([x,z])=>new THREE.Vector3(x,0,z)),true,'centripetal');
  const samples=route.getSpacedPoints(419).slice(0,-1);
  const addRibbon=(width,offset,height,color)=>{
    const mesh=new THREE.Mesh(circuitRibbon(samples,width,offset,height),new THREE.MeshLambertMaterial({color,side:THREE.DoubleSide}));
    scene.add(mesh);
    return mesh;
  };
  addRibbon(19,0,0.02,0x74796e); // wide, pale paved runoff
  addRibbon(13.5,0,0.04,0x9a9c89);
  addRibbon(10.5,0,0.07,0x272d30); // asphalt
  addRibbon(0.26,-4.83,0.09,0xeff1e8);
  addRibbon(0.26,4.83,0.09,0xeff1e8);

  // Alternating red/white kerbs along the turns.
  const kerbRed=new THREE.MeshLambertMaterial({color:0xc52b2d,side:THREE.DoubleSide});
  const kerbWhite=new THREE.MeshLambertMaterial({color:0xf2eee1,side:THREE.DoubleSide});
  for(let i=0;i<samples.length;i+=3){
    if(i>20&&i<80)continue; // leave the main straight clean
    const a=[samples[i],samples[(i+3)%samples.length]];
    for(const side of [-1,1]){
      // Small independent quads, not closed loops.
      const start=a[0],end=a[1],dx=end.x-start.x,dz=end.z-start.z,nx=-dz/Math.hypot(dx,dz),nz=dx/Math.hypot(dx,dz);
      const near=side*5.7-0.58,far=side*5.7+0.58;
      const mesh=new THREE.Mesh(new THREE.BufferGeometry(),Math.floor(i/3)%2?kerbRed:kerbWhite);
      mesh.geometry.setAttribute('position',new THREE.Float32BufferAttribute([
        start.x+nx*near,0.1,start.z+nz*near,
        end.x+nx*near,0.1,end.z+nz*near,
        start.x+nx*far,0.1,start.z+nz*far,
        end.x+nx*far,0.1,end.z+nz*far
      ],3));
      mesh.geometry.setIndex([0,1,2,2,1,3]);
      mesh.geometry.computeVertexNormals();
      scene.add(mesh);
    }
  }

  // Sepang-style pit lane and parallel front straight.
  const tarmac=new THREE.MeshLambertMaterial({color:0x343c40});
  const pitLane=new THREE.Mesh(new THREE.BoxGeometry(122,0.1,5),tarmac);
  pitLane.position.set(-10,0.09,-61);
  scene.add(pitLane);
  const white=new THREE.MeshLambertMaterial({color:0xf5f0df});
  const start=new THREE.Mesh(new THREE.BoxGeometry(1.1,0.02,10),white);
  start.position.set(-47,0.11,-48);
  scene.add(start);
  for(let x=-63;x<60;x+=7){
    const mark=new THREE.Mesh(new THREE.BoxGeometry(3.3,0.02,0.22),white);
    mark.position.set(x,0.12,-48);
    scene.add(mark);
  }
  // Grandstand, pit garages, and the distinctive long paddock roof.
  const concrete=new THREE.MeshLambertMaterial({color:0xd5d2c7});
  const roof=new THREE.MeshLambertMaterial({color:0x3c5361});
  const red=new THREE.MeshLambertMaterial({color:0xb52b31});
  const addBox=(w,h,d,x,y,z,material)=>{
    const mesh=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),material);
    mesh.position.set(x,y,z);
    scene.add(mesh);
    return mesh;
  };
  addBox(118,4,14,-10,2.2,-75,concrete);
  addBox(122,1.3,17,-10,5,-75,roof);
  for(let x=-64;x<53;x+=8){
    addBox(5,2.4,0.25,x,2,-67.9,red);
    addBox(0.5,4,12,x,2,-75,concrete);
  }
  addBox(90,5,18,-7,3,-96,concrete);
  addBox(96,1,21,-7,6,-96,roof);
  for(let x=-48;x<42;x+=5)addBox(2.5,0.12,16,x,6.6,-96,red);
  // Shaded spectator stand on the opposite side of the straight.
  addBox(110,3,9,-8,1.5,-31,concrete);
  addBox(116,0.9,13,-8,4,-31,roof);
  for(let x=-58;x<48;x+=8)addBox(3,0.2,8,x,3.2,-31,red);

  const trunkGeo=new THREE.CylinderGeometry(0.18,0.28,3,5);
  const crownGeo=new THREE.ConeGeometry(1.8,4.2,6);
  const trunkMat=new THREE.MeshLambertMaterial({color:0x665b3b});
  const crownMat=new THREE.MeshLambertMaterial({color:0x2f683e});
  const trunks=new THREE.InstancedMesh(trunkGeo,trunkMat,170);
  const crowns=new THREE.InstancedMesh(crownGeo,crownMat,170);
  const dummy=new THREE.Object3D();
  let treeCount=0;
  for(let attempt=0;attempt<1500&&treeCount<170;attempt++){
    const x=(random()-.5)*370,z=(random()-.5)*280;
    if(z<-105&&x>-75&&x<70)continue;
    if(samples.some((p,j)=>j%3===0&&(p.x-x)**2+(p.z-z)**2<260))continue;
    const scale=0.7+random()*0.9;
    dummy.position.set(x,1.5*scale,z);dummy.scale.setScalar(scale);dummy.updateMatrix();trunks.setMatrixAt(treeCount,dummy.matrix);
    dummy.position.y=4.3*scale;dummy.updateMatrix();crowns.setMatrixAt(treeCount,dummy.matrix);
    treeCount++;
  }
  trunks.count=crowns.count=treeCount;
  scene.add(trunks,crowns);

  return {
    scene,camera,
    resize(w,h){camera.aspect=w/h;camera.updateProjectionMatrix();},
    update(elapsed){
      const t=Math.min(elapsed/6000,1);
      const angle=-0.25+t*0.42;
      const portrait=Math.max(1,1.35/camera.aspect);
      const radius=(150-12*t)*portrait;
      camera.position.set(Math.sin(angle)*radius, (190-8*t)*portrait,Math.cos(angle)*radius);
      camera.lookAt(0,0,-5);
    },
    dispose(){
      const geometries=new Set(),materials=new Set();
      scene.traverse(obj=>{
        if(obj.geometry)geometries.add(obj.geometry);
        const mats=Array.isArray(obj.material)?obj.material:[obj.material];
        mats.forEach(m=>{if(m)materials.add(m);});
      });
      geometries.forEach(g=>g.dispose());
      materials.forEach(m=>m.dispose());
    }
  };
}
