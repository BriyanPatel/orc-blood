import {part,plate,turn,slab,tau} from './parts.mjs';
import {relief} from './relief.mjs';

// The enamel skin is pressed over a dark frame. Rivets have a recessed head and a bright lip.
const porcelain=[0xfaf8f5,.34,.29], pearl=[0xd6cfc8,.53,.35], steel=[0x8f9bad,.32,.78];
const joint=[0x383947,.58,.48], black=[0x132035,.67,.23], bronze=[0xc58343,.4,.7];
const trim=(x,y,w,h,z,mat,angle=0)=>part(mat,slab(w,h,1.9,.45),[x,y,z],[0,0,angle]);
const screw=(x,y,z=4)=>part(steel,turn([[0,0],[3.6,0],[3.45,1.2],[2.5,2],[1.76,1.9],[1.2,.6],[0,.6]],12),[x,y,z],[tau/4,0,0]);
function louvre(x,y,w,d) {
  trim(x,y,w+6,d+6,4.7,steel);
  trim(x,y,w,d,5.1,black);
  for(let off=6;off<d-3;off+=7) trim(x,y-d/2+off,w-6,3,6.6,steel);
}

export function fairing() {
  trim(512,512,1024,1024,1,joint);
  for(let s of [-1,1]) {
    const x=t=>512+s*t;
    const sheet=(mat,poly)=>part(mat,plate(poly.map(([u,v])=>[x(u),v]),3.4,1.2),[0,0,3]);
    // Wing skins divided at the trailing flaps and the leading spar.
    sheet(porcelain,[[3,5],[120,5],[120,490],[83,543],[3,543]]);
    sheet(pearl,[[3,549],[84,549],[120,510],[120,1000],[3,1000]]);
    sheet(porcelain,[[125,5],[262,5],[262,510],[226,551],[125,551]]);
    sheet(pearl,[[125,557],[226,557],[262,517],[262,684],[230,716],[125,716]]);
    sheet(porcelain,[[125,722],[232,722],[262,691],[262,1000],[125,1000]]);
    sheet(pearl,[[267,5],[507,5],[507,890],[267,554]]);
    sheet(porcelain,[[267,563],[421,779],[267,721]]);
    sheet(steel,[[267,726],[410,780],[410,808],[267,756]]);
    sheet(pearl,[[267,762],[410,813],[410,960],[267,960]]);
    for(let i=0;i<9;i++) {
      screw(x(142+i*12),573);
      screw(x(142+i*12),736);
      screw(x(277+i*13),714+i*5);
    }
    for(let i=0;i<18;i++) { screw(x(132),322+i*12); screw(x(256),294+i*12); }

    // Service hatch with a pair of dogging levers.
    trim(x(188),337,82,102,4.36,black);
    trim(x(188),337,76,96,5.1,steel);
    for(const dy of [-34,34]) {
      trim(x(171),337+dy,21,9,5.82,joint);
      trim(x(170),337+dy,14,4,6.53,bronze);
    }
    for(const dx of [-28,28]) screw(x(188+dx),337,5.3);
    louvre(x(188),491,64,78);
    louvre(x(189),772,53,60);
    louvre(x(303),677,36,39);
    for(let i=0;i<4;i++) trim(x(218),454+i*12,4,9,4.8,bronze);
    // Stencilled wing number on both engine covers.
    const seven=x(190);
    trim(seven,611,31,7,4.92,black);
    trim(seven,635,7,47,4.92,black,.49);
    trim(x(148),637,6,47,5.2,bronze);
    for(let i=0;i<7;i++) trim(x(287+i*6),754+i*2,3,16,5,black,.33*s);
    for(let i=0;i<9;i++) screw(x(39),317+i*17);
    for(let i=0;i<3;i++) trim(x(46),601+24*i,13,12,5.1,steel);
  }
  // Separate space above the wing layout for the red enamel.
  trim(512,61,1024,113,6,porcelain);
  for(let i=0;i<9;i++) {
    trim(i*124+3,61,4,112,7,steel);
    for(let j=0;j<5;j++) screw(i*124+12,21+j*19,7);
  }
  for(let i=0;i<7;i++) {
    trim(512,14+i*15,121,1.8,6.45,steel);
    for(const x of [477,547]) trim(x,18+i*15,2.1,2.1,6.62,black);
  }
  // Give the canted rudders their own side projection beside the nose.
  trim(118,241,222,167,6,porcelain);
  trim(158,239,3,121,7,steel);
  for(let i=0;i<6;i++) screw(164,195+15*i,6.6);
  const fin=(y,z)=>[24+308*z,344-310*y];
  return relief(1024,{
    1:(x,y,z)=>y>.26 ? fin(y,z) : [512+405*x,660+405*z],
    2:(x,y,z)=>Math.abs(x)>.35 && (y>.25 || (y>.12 && z<.10))
      ? fin(y,z) : [512+404*x,71+40*z+21*y]
  },agePaint);
}

// Directional streaks, pitting, soot aft of the vents and nicks down to the primer.
function agePaint(n,paint,normal,surface) {
  let seed=2179;
  const random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)>>>8)/16777216;
  for(let j=0;j<n;j++) for(let i=0;i<n;i++) {
    const k=3*(j*n+i), x=Math.abs(i-512);
    if(x>505 || j>967) continue;
    const plume=Math.exp(-((x-188)**2)/1500)*Math.max(0,Math.min(1,(j-493)/65))*Math.exp(-Math.abs(j-536)/90);
    const grime=Math.round((random()-.5)*3+plume*13)*4;
    for(let c=0;c<3;c++) paint[k+c]=Math.max(0,paint[k+c]-Math.max(0,grime));
    surface[k+1]=Math.min(255,surface[k+1]+Math.max(0,grime));
  }
  for(let i=0;i<paint.length;i+=3) {
    if(surface[i]<212 && random()<.48) {
      paint[i]=169; paint[i+1]=172; paint[i+2]=180;
      surface[i+1]=73; surface[i+2]=250;
    }
  }
  for(let s=0;s<3700;s++) {
    const x=random()*954+35,y=random()*925+12;
    const slope=random()-.5, span=2+random()**5*37;
    for(let t=0;t<span;t++) {
      if(random()<.18) continue;
      const k=3*(Math.floor(y+t)*n+Math.floor(x+slope*t));
      for(let c=0;c<3;c++) paint[k+c]=Math.round(paint[k+c]*.58+47);
      normal[k]=t%2?175:82;
      surface[k+1]=87; surface[k+2]=221;
    }
  }
}
export function clamps() {
  trim(512,512,1024,1024,1,steel);
  for(let k=0;k<4;k++) {
    const angle=tau*k/4, c=Math.cos(angle), s=Math.sin(angle);
    const pos=(u,v)=>[512+u*c-v*s,512+v*c+u*s];
    const pad=(u,v,w,h,z,mat)=>trim(...pos(u,v),w,h,z,mat,angle);
    pad(0,421,152,146,3,porcelain);
    pad(0,452,90,6,4,joint);
    for(const sign of [-1,1]) {
      // Two recessed straps and an insulated feed across the outer lug.
      const tilt=angle+sign*.363, c=Math.cos(tilt), s=Math.sin(tilt);
      const lug=(x,y)=>[512+x*c-y*s,512+x*s+y*c];
      trim(...lug(0,395),82,39,3,pearl,tilt);
      trim(...lug(0,393),71,9,3.8,black,tilt);
      trim(...lug(0,393),63,4,4.9,bronze,tilt);
      for(const side of [-1,1]) {
        trim(...lug(side*20,394),5,32,5,steel,tilt);
        for(const y of [384,403]) screw(...lug(side*26,y),4.3);
      }
      pad(sign*46,417,8,121,4,steel);
      pad(sign*31,421,13,38,4,black);
      for(let j=0;j<5;j++) pad(sign*31,407+j*7,11,3,5,bronze);
      for(let i=0;i<8;i++) screw(...pos(sign*40,375+i*11),3.7);
    }
    const a=angle+tau/8;
    trim(512-397*Math.sin(a),512+397*Math.cos(a),57,54,4,pearl,a);
    for(let i=-2;i<=2;i++) trim(512-(397+i*7)*Math.sin(a),512+(397+i*7)*Math.cos(a),30,4,5,joint,a);
  }
  const face=(x,y)=>[512+141*x,512-141*y];
  return relief(1024,{3:face},(n,paint,normal,surface)=>{
    agePaint(n,paint,normal,surface);
    // Keep unused texels free of grain. Leave a margin for the mipmaps.
    for(let i=0;i<n*n;i++){
      const x=Math.abs(i%n-512),y=Math.abs(Math.floor(i/n)-512);
      const r=Math.hypot(x,y);
      if(r<348 || (r>442 && Math.min(x,y)>104)){
        paint.writeUIntBE(0x9296a0,3*i,3);
        normal.writeUIntBE(0x8080ff,3*i,3);
        surface.writeUIntBE(0xff54c7,3*i,3);
      }
    }
  });
}
