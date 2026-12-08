import * as THREE from 'three';
import {GLTFLoader} from 'three/examples/jsm/loaders/GLTFLoader.js';
import sepangUrl from './assets/sepang.glb?url';
import grassUrl from './assets/sepang-grass.png';
import surroundingsUrl from './assets/sepang-surroundings.jpg';

// Load the actual Sepang model supplied for this project, not a generated circuit.
export async function loadSepangFlyover(){
  const gltf=await new GLTFLoader().loadAsync(sepangUrl);
  const scene=new THREE.Scene();
  scene.background=new THREE.Color(0xaac4cf);
  scene.add(new THREE.HemisphereLight(0xdde9ea,0x536b4c,1.35));
  const sunlight=new THREE.DirectionalLight(0xffefdb,1.25);
  sunlight.position.set(-1000,2200,1300);
  scene.add(sunlight,gltf.scene);

  // This export has a near-white terrain texture and distant tree billboards
  // with opaque black backgrounds. Keep its real track/buildings but repair the
  // ground colour and hide only those broken backdrop meshes.
  const strayMesh=gltf.scene.getObjectByName('sepangmissing');
  if(strayMesh)strayMesh.visible=false;
  const terrainMap=await new THREE.TextureLoader().loadAsync(grassUrl);
  terrainMap.flipY=false; // GLTF textures use unflipped UVs.
  terrainMap.encoding=THREE.sRGBEncoding;
  let terrain=null;
  gltf.scene.traverse(obj=>{
    if(!obj.isMesh)return;
    const materials=Array.isArray(obj.material)?obj.material:[obj.material];
    if(materials.some(m=>m?.name==='Sepang1531Mtl'||m?.name==='Sepang1491Mtl'))obj.visible=false;
    for(const material of materials){
      if(material?.name!=='Sepang1641Mtl')continue;
      terrain=obj;
      material.map=terrainMap;
      material.needsUpdate=true;
    }
  });

  const bounds=new THREE.Box3().setFromObject(gltf.scene);
  const grassTexture=await new THREE.TextureLoader().loadAsync(surroundingsUrl);
  grassTexture.wrapS=grassTexture.wrapT=THREE.RepeatWrapping;
  grassTexture.repeat.set(24,24);
  grassTexture.encoding=THREE.sRGBEncoding;
  const ground=new THREE.Mesh(new THREE.PlaneGeometry(9000,9000),new THREE.MeshLambertMaterial({map:grassTexture}));
  ground.rotation.x=-Math.PI/2;
  ground.position.y=terrain?new THREE.Box3().setFromObject(terrain).min.y-3:bounds.min.y-3;
  scene.add(ground);
  const center=bounds.getCenter(new THREE.Vector3());
  const size=bounds.getSize(new THREE.Vector3());
  const radius=Math.max(size.x,size.z);
  // Frame the circuit itself, not the exported terrain tile and empty surroundings.
  // The tighter field of view intentionally lets the outer map edges crop away.
  const camera=new THREE.PerspectiveCamera(28,1,1,Math.max(12000,radius*12));
  const views=[
    new THREE.Vector3(-0.75,0.7,1.25),
    new THREE.Vector3(1.15,0.62,0.55),
    new THREE.Vector3(0.5,0.68,-1.25)
  ];
  const direction=new THREE.Vector3();
  const from=new THREE.Vector3();
  const to=new THREE.Vector3();

  return {
    scene,camera,
    resize(w,h){camera.aspect=w/h;camera.updateProjectionMatrix();},
    update(seconds){
      // Three distinct aerial angles, five seconds each, with slow drone drift.
      const shot=Math.min(2,Math.floor(seconds/5));
      const within=Math.min(1,Math.max(0,(seconds-shot*5)/5));
      from.copy(views[shot]);
      to.copy(views[Math.min(2,shot+1)]);
      const blend=shot<2?Math.max(0,(within-.8)/.2):0;
      const smooth=blend*blend*(3-2*blend);
      direction.copy(from).lerp(to,smooth).normalize();
      const portrait=Math.max(1,1.3/camera.aspect);
      const distance=radius*.72*portrait*(1-.04*within);
      camera.position.copy(center).addScaledVector(direction,distance);
      camera.lookAt(center);
    },
    dispose(){
      ground.geometry.dispose();
      ground.material.dispose();
      grassTexture.dispose();
      gltf.scene.traverse(obj=>{
        obj.geometry?.dispose();
        const materials=Array.isArray(obj.material)?obj.material:[obj.material];
        materials.forEach(material=>{
          if(!material)return;
          for(const value of Object.values(material))if(value?.isTexture)value.dispose();
          material.dispose();
        });
      });
    }
  };
}
