// A radial sculpt. Geometry takes the broad planes, the bake takes the finer chips.
import { part,save,tau } from './parts.mjs';
import { atlas } from './relief.mjs';
const {sin,cos,abs,min,max,exp,PI,hypot,floor}=Math;
const clamp=t=>max(0,min(1,t));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
export function belt() {
  // Seed, bake resolution, mesh, stretch, cleavage angle and impact radius.
  sculpt('shale', 0x5ca17,768,80,48,[1,.78,.9],.35,.36);
  sculpt('breccia',0xf3da,448,48,30,[.88,.94,1],-.45,.47);
  sculpt('slate',  0x7aff,384,44,26,[1.27,.53,.9],.07,.23);
  sculpt('flint',  0x5a41,320,32,20,[.78,1.22,.81],.78,.41);
  sculpt('basalt', 0x71bc,256,20,13,[1,.84,.71],-.82,.20);
  sculpt('schist', 0x327e,256,18,12,[1.2,.73,.68],.58,.51);
}

function sculpt(name,seed,n,width,rows,scale,dip,radius) {
  function lattice(k) {
    let h=Math.imul(k^seed,0x45d9f3b);
    h=Math.imul(h^(h>>>16),0x45d9f3b);
    return ((h^(h>>>16))>>>0)/2147483648-1;
  }
  function noise(x,y,z,f) {
    x*=f; y*=f; z*=f;
    const u=floor(x),v=floor(y),w=floor(z), k=u+v*741+w*17547;
    const a=ease(x-u), b=ease(y-v), c=ease(z-w);
    function row(i) {return mix(lattice(i),lattice(i+1),a);}
    return mix(mix(row(k),row(k+741),b),mix(row(k+17547),row(k+18288),b),c);
  }
  const craters=[[.535,.32,.782,radius],[-.49,.62,.61,.18],[.84,-.35,.41,.13],
    [.34,-.53,.78,.08],[-.81,.06,-.57,.35],[.42,.84,-.35,.24],[-.42,-.49,-.76,.18]];
  function sample(u,v) {
    const x=cos(u*tau)*sin(v*PI), y=cos(v*PI), z=sin(u*tau)*sin(v*PI);
    const a=noise(x,y,z,2.4), b=noise(x,y,z,5), c=noise(x,y,z,13);
    const chips=noise(x,y,z,31), sand=noise(x,y,z,89), speck=noise(x,y,z,190);
    // Crossing cleavage planes expose dark fracture lines under the fine regolith.
    const fault=min(abs(x-.38*z+.33*y-.03+.054*c+.016*chips+.004*sand),
      abs(y+.32*x-.59*z+.61+.035*b+.018*c+.005*sand));
    const ridge=min(fault*3.1,abs(b+.16*c+.051*chips+.029*sand));
    const fissure=1-clamp(ridge*17);
    const bedding=sin((y+dip*x-.16*z+.022*b+.009*c)*94+.48*chips);
    let impact=0;
    for (const [i,j,k,r] of craters) {
      const d=((x-i)**2+(y-j)**2+(z-k)**2)/(r*r);
      if(d>2.2) continue;
      const t=d+.089*c+.033*chips;
      impact+=r*(.17*exp(-((t-.95)**2)*21)-.43*max(0,1-t)**.85);
    }
    const planes=max(.86,1.22*y+(dip+.1)*x,1.1*z-.51*y+.32*x,1.01*x-(dip+.16)*z,-1.15*x+.25*z,-1.19*y-.34*x);
    const bed=y+dip*x-.12*z+.022*c;
    const shelf=.026*(floor(bed*9)-bed*9);
    const main=min(1+.17*a+.054*b,.96/planes)+shelf+.012*c-.084*exp(-ridge*8)+impact;
    const fine=.009*chips+.004*sand+.002*speck+.003*bedding-.018*fissure-.018*exp(-fault*68);
    const vein=clamp((.082-abs(b+.12*c-.37))*28)*clamp(.86+chips+sand);
    return {x,y,z,main,fine,fissure,vein,impact,bedding,grain:chips*.46+sand*.65+speck*.55};
  }

  const depth=new Float32Array(n*n), color=Buffer.alloc(n*n*3), normal=Buffer.alloc(n*n*3), orm=Buffer.alloc(n*n*3);
  const byte=v=>max(0,min(255,Math.round(v)));
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const s=sample((i+.5)/n,(j+.5)/n), id=j*n+i, k=id*3;
    depth[id]=(s.fine+s.main*.16)*n/tau;
    const dust=clamp(-s.impact*7);
    const value=151+(s.main-1)*95+s.grain*48+23*s.bedding-97*s.fissure;
    color[k]=byte(value+48*dust+86*s.vein);
    color[k+1]=byte(value*.88+24*dust+24*s.vein);
    color[k+2]=byte(value*.82-14*dust-44*s.vein);
    orm[k+1]=byte(189+s.grain*43-161*s.vein);
    orm[k+2]=byte(12+224*s.vein);
  }
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const id=j*n+i, k=id*3;
    const h=(dx,dy)=>depth[max(0,min(n-1,j+dy))*n+((i+dx+n)%n)]-depth[id];
    const x=(h(-1,0)-h(1,0))*.42/max(.26,sin(PI*(j+.5)/n)), y=(h(0,1)-h(0,-1))*.84;
    const f=127/hypot(x,y,1);
    normal[k]=byte(128+x*f); normal[k+1]=byte(128+y*f); normal[k+2]=byte(128+f);
    let loss=0;
    for(const [a,b] of [[0,1],[0,-1],[1,0],[-1,0],[1,1],[-1,-1],[1,-1],[-1,1]])
      loss+=min(1,max(0,h(a,b),h(4*a,4*b)/4,h(12*a,12*b)/12));
    orm[k]=byte(255-24*loss);
  }
  function pos(u,v) {
    const {x,y,z,main}=sample(u,v);
    return [x*main,y*main,z*main];
  }
  const shape=[7,width,rows,0];
  const diff=(a,b)=>a.map((v,i)=>v-b[i]);
  for(let j=0;j<=rows;j++) for(let i=0;i<=width;i++) {
    const u=i%width/width,v=j/rows;
    const p=pos(u,v);
    const [a,b,c]=diff(pos(u+1/width,v),pos(u-1/width,v));
    const [d,e,f]=diff(pos(u,v+1/rows),pos(u,v-1/rows));
    const face=j===0||j===rows?p:[b*f-c*e,c*d-a*f,a*e-b*d];
    shape.push(...p,...face);
  }
  part([0xf5f2fb,1,1],shape,[0,0,0],[0,0,0],scale);
  save('space',name,null,(doc,bin)=>{
    // Tiny pyrite veins can be a single texel wide on the smaller rocks.
    const paint=n<=320?0:n<=448?94:88;
    const maps=atlas(doc,bin,n,color,normal,orm,{paint,bump:94,orm:88});
    maps.attach(doc.materials[0]);
    return maps.bytes;
  });
}
