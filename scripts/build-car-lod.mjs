// Rebuild the mobile NPC LOD from the exact packed Mercedes player model.
import fs from 'node:fs';
import vm from 'node:vm';
import {gunzipSync,gzipSync} from 'node:zlib';
import {MeshoptSimplifier} from 'meshoptimizer';
await MeshoptSimplifier.ready;
const context=vm.createContext({});
vm.runInContext(fs.readFileSync('public/race-data.js','utf8')+';globalThis.car=CM;globalThis.packed=CB',context);
const ab=gunzipSync(Buffer.from(context.packed,'base64'));
const meta={};let chunks=[],offset=0;
for(const [pi,part] of context.car.parts.entries()){
 if(part.name==='sw')continue;
 for(const [gi,g] of part.groups.entries()){
  const vertex=new Int16Array(ab.buffer,ab.byteOffset+g.o[0],g.n*3);
  const positions=new Float32Array(g.n*3);
  for(let i=0;i<positions.length;i++)positions[i]=g.pm[i%3]+(vertex[i]+32768)*g.ps[i%3];
  const original=g.i32?new Uint32Array(ab.buffer,ab.byteOffset+g.o[2],g.t*3):new Uint16Array(ab.buffer,ab.byteOffset+g.o[2],g.t*3);
  const [simplified]=MeshoptSimplifier.simplify(Uint32Array.from(original),positions,3,Math.max(3,Math.floor(original.length*.23/3)*3),.025,['LockBorder']);
  const out=Buffer.from(simplified.buffer,simplified.byteOffset,simplified.byteLength);
  meta[`${pi}:${gi}`]=[offset,simplified.length];chunks.push(out);offset+=out.length;
 }
}
fs.writeFileSync('public/race-car-lod.bin',gzipSync(Buffer.concat(chunks),{level:9}));
fs.writeFileSync('public/race-car-lod-meta.js','// Generated from the supplied Mercedes model using meshoptimizer.\nconst RACE_LOD='+JSON.stringify(meta)+';\n');
console.log('Mobile NPC LOD:',fs.statSync('public/race-car-lod.bin').size,'bytes,',offset/4/3,'triangles per car');
