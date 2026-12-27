// Orthographic bake of a Bloodshot relief. The master is made in texel units, +Z towards the tool.
// Only the normal, wear and surface maps ship with the small mesh.
import { execFileSync } from 'node:child_process';
import { crc32, deflateSync } from 'node:zlib';
import { forge } from './parts.mjs';
import assert from 'node:assert/strict';

function png(n, rgb) {
  const height=rgb.length/(n*3);
  assert(Number.isInteger(height));
  const word = i => { const w=Buffer.alloc(4); w.writeUInt32BE(i); return w; };
  function chunk(name,data) {
    const body = Buffer.concat([Buffer.from(name),data]);
    return Buffer.concat([word(data.length),body,word(crc32(body))]);
  }
  const lines=Buffer.alloc(height*(n*3+1));
  for (let y=0;y<height;y++) {
    const start=y*(3*n+1);
    // Horizontal bands compress well against the preceding scanline.
    const vertical=height<n;
    lines[start]=vertical?2:1;
    for (let x=0;x<3*n;x++) {
      const i=y*3*n+x;
      lines[start+1+x]=rgb[i]-(vertical?(y?rgb[i-3*n]:0):(x>=3?rgb[i-3]:0));
    }
  }
  return Buffer.concat([Buffer.from('89504e470d0a1a0a','hex'),
    chunk('IHDR',Buffer.concat([word(n),word(height),Buffer.from([8,2,0,0,0])])),
    chunk('IDAT',deflateSync(lines,{level:8})),chunk('IEND',Buffer.alloc(0))]);
}

export function pictures(doc,data) {
  const buffers=[data];
  doc.images=[]; doc.textures=[];
  // Zero keeps the lossless map. No subsampling, even for packed data channels.
  function image(n,rgb,quality=0) {
    let bytes=png(n,rgb), mimeType='image/png';
    if(quality) {
      const ppm=Buffer.concat([Buffer.from(`P6\n${n} ${rgb.length/(3*n)}\n255\n`),rgb]);
      const jpg=execFileSync('cjpeg',['-quality',String(quality),'-sample','1x1','-dct','int','-optimize'],
        {input:ppm,maxBuffer:8<<20});
      if(jpg.length<bytes.length) { bytes=jpg; mimeType='image/jpeg'; }
    }
    const pad=Buffer.alloc((-bytes.length)&3);
    const bufferView=doc.bufferViews.length, index=doc.images.length;
    doc.bufferViews.push({buffer:0,byteOffset:doc.buffers[0].byteLength,byteLength:bytes.length});
    doc.buffers[0].byteLength+=bytes.length+pad.length;
    buffers.push(bytes,pad);
    doc.images.push({mimeType,bufferView});
    doc.textures.push({source:index});
    return {index};
  }
  return {image, pack:()=>Buffer.concat(buffers)};
}

export function atlas(doc,data,n,colors,normal,surface,{paint=91,bump=0,orm=0}={}) {
  const {image,pack}=pictures(doc,data);
  const baseColorTexture=image(n,colors,paint);
  const normalTexture=image(n,normal,bump);
  const metallicRoughnessTexture=image(n,surface,orm);
  return {bytes:pack(),attach(mat) {
    Object.assign(mat.pbrMetallicRoughness,{baseColorTexture,metallicRoughnessTexture,roughnessFactor:1,metallicFactor:1});
    Object.assign(mat,{normalTexture,occlusionTexture:metallicRoughnessTexture});
  }};
}

// Rasterise the tallest face at each sample. The sculpt can include thousands of fasteners
// and bevels without costing any triangles when the game runs.
export function relief(n,layout,finish) {
  const {doc,binary}=forge();
  const depth=new Float32Array(n*n), ink=new Uint8Array(n*n);
  const finishes=doc.materials.map(m=>m.pbrMetallicRoughness);
  let faces=0;
  for (const mesh of doc.meshes) for (const p of mesh.primitives) {
    const pos=doc.accessors[p.attributes.POSITION], idx=doc.accessors[p.indices];
    const v=doc.bufferViews[pos.bufferView], ib=doc.bufferViews[idx.bufferView];
    function point(k) {
      const i=binary.readUInt32LE(ib.byteOffset+4*k);
      const offset=v.byteOffset+v.byteStride*i;
      return [0,4,8].map(j=>binary.readFloatLE(offset+j));
    }
    faces+=idx.count/3;
    for(let k=0;k<idx.count;k+=3) {
      const [x,y,z]=point(k), [a,b,c]=point(k+1), [d,e,f]=point(k+2);
      const area=(a-x)*(e-y)-(b-y)*(d-x);
      if(Math.abs(area)<1e-6) continue;
      for(let j=Math.max(0,Math.ceil(Math.min(y,b,e)));j<=Math.min(n-1,Math.max(y,b,e));j++) {
        for(let i=Math.max(0,Math.ceil(Math.min(x,a,d)));i<=Math.min(n-1,Math.max(x,a,d));i++) {
          const u=((i-x)*(e-y)-(j-y)*(d-x))/area, v=((j-y)*(a-x)-(i-x)*(b-y))/area;
          if(u<0 || v<0 || u+v>1) continue;
          const h=z+u*(c-z)+v*(f-z), id=j*n+i;
          if(h>depth[id]) { depth[id]=h; ink[id]=p.material; }
        }
      }
    }
  }
  console.log('Relief master',faces,'triangles');
  const paint=Buffer.alloc(n*n*3), normal=Buffer.alloc(n*n*3), surface=Buffer.alloc(n*n*3);
  const byte=v=>Math.max(0,Math.min(255,Math.round(v)));
  const ramp=finishes.map(m=>m.baseColorFactor.map(v=>255*v**(1/2.2)));
  for(let i=0;i<depth.length;i++) {
    const z=depth[i], mat=ink[i], {roughnessFactor,metallicFactor}=finishes[mat];
    const h=d=>(depth[i+d]??z)-z;
    const dx=(h(-1)-h(1))*.44, dy=(h(n)-h(-n))*.44;
    const length=127/Math.hypot(dx,dy,1);
    // Eight short horizon probes darken the foot of a raised part. Exposed lips lose paint first.
    let shade=0;
    for(const dir of [-1,1,n,-n,n+1,n-1,-n+1,-n-1]) {
      shade+=Math.min(1,Math.max(0,h(dir),h(3*dir)/3,h(8*dir)/8,h(17*dir)/17));
    }
    const edge=Math.max(0,Math.min(1,-(h(-1)+h(1)+h(n)+h(-n))*.4));
    const wear=byte(edge*5)/5;
    const off=i*3;
    for(let k=0;k<3;k++) paint[off+k]=byte(ramp[mat][k]*(1-.055*shade)+wear*26);
    normal[off]=byte(128+dx*length); normal[off+1]=byte(128+dy*length); normal[off+2]=byte(128+length);
    surface[off]=byte(255-22*shade); surface[off+1]=byte(roughnessFactor*255+7*shade-47*wear);
    surface[off+2]=byte(metallicFactor*255+103*wear);
  }
  finish(n,paint,normal,surface);
  return (g,data)=>{
    let count=0;
    for (const m of g.meshes) for (const p of m.primitives) {
      const acc=g.accessors[p.attributes.POSITION], view=g.bufferViews[acc.bufferView];
      const uv=layout[p.material];
      if(!uv) continue;
      for(let i=0;i<acc.count;i++) {
        const pos=view.byteOffset+i*view.byteStride;
        const [u,v]=uv(...[0,4,8].map(j=>data.readFloatLE(pos+j)));
        assert(u>=0 && v>=0 && u<n && v<n);
        data.writeFloatLE((u+.5)/n,pos+24); data.writeFloatLE((v+.5)/n,pos+28);
      }
      count++;
    }
    assert(count>0);
    const a=atlas(g,data,n,paint,normal,surface);
    for(const i of Object.keys(layout)) a.attach(g.materials[i]);
    return a.bytes;
  };
}
