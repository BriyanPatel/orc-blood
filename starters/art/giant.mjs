// Fixed planet and sun. Trace both cast shadows once in the planet's local frame.
import {part,turn,tau,save} from './parts.mjs';
import {pictures} from './relief.mjs';
const {sin,cos,hypot,exp,min,max,round}=Math;
const clamp=t=>max(0,min(1,t));
const normalize=([x,y,z])=>[x,y,z].map(i=>i/hypot(x,y,z));
function local(x,y,z) {
  const pitch=.40, roll=.29;
  const h=y*cos(roll)-x*sin(roll);
  return normalize([x*cos(roll)+y*sin(roll),h*cos(pitch)+z*sin(pitch),z*cos(pitch)-h*sin(pitch)]);
}
const [lx,ly,lz]=local(.96,.53,-.16);
const [vx,vy,vz]=local(286,45,514);
const bands=[[1.12,1.165],[1.174,1.31],[1.32,1.473],[1.503,1.567],[1.575,1.605]];
function density(r) {
  if(!bands.some(([a,b])=>a<=r && r<=b)) return 0;
  return clamp(.65+.13*cos(83*r)-.17*sin(278*r)+.19*sin(927*r)+.18*cos(4070*r)+.11*sin(9820*r));
}
function texture(w,h,fill) {
  const rgb=Buffer.alloc(w*h*3);
  for(let j=0;j<h;j++) for(let i=0;i<w;i++){
    const c=fill((i+.5)/w,(j+.5)/h);
    for(let k=0;k<3;k++) rgb[3*(j*w+i)+k]=round(255*clamp(c[k]));
  }
  return rgb;
}
function atmosphere(u,v,light) {
  const a=u*tau, b=(.5-v)*tau/2;
  const x=cos(a)*cos(b), y=sin(b), z=-sin(a)*cos(b);
  const day=clamp(.17+2.7*(lx*x+ly*y+lz*z));
  if(light) {
    // Forward scattering along the sunlit limb at the flight camera's mean distance.
    const edge=exp(-max(0,vx*x+vy*y+vz*z-.23)*11);
    return [edge*(.13+.87*day),edge*(.19+.46*day),edge*(.39-.06*day)];
  }
  const t=-y/ly, r=hypot(x+t*lx,z+t*lz);
  const shadow=t>0?1-.69*density(r):1;
  let wind=y, eye=0;
  // Differential rotation wraps adjacent clouds into nested vortices.
  for(const [center,lat,w,h] of [[5.47,.15,.37,.136],[4.92,-.26,.19,.07],[6.02,.37,.2,.08],[5.72,-.39,.26,.1],[4.36,.53,.28,.09]]) {
    const dx=Math.atan2(sin(a-center),cos(a-center))/w, dy=(y-lat)/h;
    const d=dx*dx+dy*dy;
    if(d>=12) continue;
    const spin=4.8*exp(-d*.53)*clamp((12-d)*.2);
    wind+=h*(dx*sin(spin)+dy*(cos(spin)-1));
    eye+=exp(-d*2.7)-.38*exp(-((d-.81)**2)*13);
  }
  const eddy=sin(7*x+13*z+61*wind)+sin(27*x-32*z+39*wind);
  const wave=sin(21*x+9*z+33*wind+eddy)+.43*sin(72*z-38*x+87*wind+2*eddy);
  wind+=.009*wave+.002*sin(151*wind+68*x+4*wave);
  const grain=sin(wind*557+2*wave)*.027+sin(wind*1140+6*wave)*.024;
  const clouds=.5+.24*sin(19*wind)+.13*sin(58*wind)+.09*sin(139*wind)+.08*cos(222*wind)+grain;
  const gold=clouds-.60*eye;
  const tone=shadow*(.42+.58*day);
  return [min(1,.73+.38*clouds)*tone,(.34+.53*gold)*tone,(.21+.53*gold)*tone];
}

function particles(u,v) {
  const r=1.1+.53*u;
  const d=r*(cos(v*tau)*lx-sin(v*tau)*lz);
  const shade=d<0?.12+.88*clamp((r*r-d*d-.96)*10):1;
  // Irregular icy grains, repeated at the seam.
  const grain=sin(1923*u+1287*sin(tau*v))*cos(529*u-383*cos(tau*v));
  const value=shade*(.31+.68*density(r)+.115*grain);
  return [value,value*.87,value*(.78+.12*cos(r*83))];
}

export function giant() {
  const profile=Array.from({length:49},(_,i)=>{
    const a=(i/48-.5)*Math.PI;
    return [i===0||i===48?0:cos(a),sin(a)];
  });
  part([0xfefefe,.94,0,.96],turn(profile,88));
  const ice=[0xfaf8f5,.67,.15,.65];
  for(const [a,b] of bands) part(ice,turn([[a,0],[b,0],[b,.002],[a,.002],[a,0]],96));
  save('space','giant',null,(doc,bin)=>{
    const {image,pack}=pictures(doc,bin);
    const [planet,rings]=doc.materials;
    planet.pbrMetallicRoughness.baseColorTexture=image(1024,texture(1024,768,(u,v)=>atmosphere(u,v,false)),88);
    planet.emissiveTexture=image(512,texture(512,256,(u,v)=>atmosphere(u,v,true)));
    const streaks=image(1024,texture(1024,192,particles),88);
    rings.pbrMetallicRoughness.baseColorTexture=streaks;
    rings.emissiveTexture=streaks;
    for(const mesh of doc.meshes) for(const p of mesh.primitives){
      if(p.material!==1) continue;
      const acc=doc.accessors[p.attributes.POSITION], view=doc.bufferViews[acc.bufferView];
      for(let i=0;i<acc.count;i++){
        const j=view.byteOffset+i*view.byteStride;
        const r=hypot(bin.readFloatLE(j),bin.readFloatLE(j+8));
        bin.writeFloatLE(bin.readFloatLE(j+24),j+28);
        bin.writeFloatLE((r-1.1)/.53,j+24);
      }
    }
    return pack();
  });
}
