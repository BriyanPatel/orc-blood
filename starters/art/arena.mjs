// A sun courier. Its wrists, knees and ankles can swing independently of the torso.
import { part, plate, turn, sweep, oval, slab, tau, save } from './parts.mjs';

const saffron=[0xfc851c,.72], ivory=[0xffe6bc,.79], ink=[0x302032,.51], robe=[0x234156,.69];
const teal=[0x009898,.61], gold=[0xefa632,.34,.58], boots=[0x632f30,.49], ruby=[0xd53929,.55];
const make = name => save('arena',name);
const flat=[tau/4,0,0];
const gem = (mat, pos, size, angle=[0,0,0], n=1) => part(mat,oval(n),pos,angle,size);
const loop = (mat,shape,sides=16) => part(mat,turn(shape,sides));
const band = (mat,r,y,h,n=16) => loop(mat,[[r*.93,y],[r,y+.013],[r,y+h-.013],[r*.93,y+h],[r*.93,y]],n);
const point = (r,y,w,h) => [[-w,y],[0,y+h],[w,y],[0,y-h]].map(([x,b])=>[x+r,b]);

// Broad cheeks, black-tipped ears, a headband and lacquered crown.
gem(saffron,[0,.02,0],[.437,.40,.377],[0,0,0],2);
gem(ivory,[0,-.116,-.207],[.366,.203,.232]);
gem(ink,[0,-.098,-.426],[.074,.042,.044]);
for(const s of [-1,1]) {
  const ear=(mat,profile,z,thick) => part(mat,plate(profile,thick,.018),[0,0,z],[.116,0,0],[s,1,1]);
  ear(ink,[[.066,.262],[.379,.658],[.419,.624],[.392,.139]],-.013,.147);
  ear(saffron,[[.066,.24],[.321,.553],[.404,.445],[.389,.117]],-.015,.17);
  ear(ivory,[[.16,.272],[.353,.523],[.33,.21]],-.109,.063);
  part(ivory,sweep([[s*.16,-.144,-.175,.12,.138],[s*.34,-.099,-.13,.089,.111],[s*.505,-.016,-.081,.006,.009]],9,2,[0,0,1]));
  gem(ink,[s*.175,.025,-.35],[.047,.082,.038],[0,-s*.2,-s*.12]);
  gem(ivory,[s*.183,.052,-.382],[.016,.021,.011],undefined,0);
  gem(gold,[s*.397,.157,-.085],[.056,.054,.044]);
}
part(teal,turn([[.394,.083],[.437,.107],[.408,.185],[.367,.204],[.394,.083]],24),[0,0,0],[0,0,0],[1,1,.878]);
part(gold,plate(point(0,.162,.083,.101),.05,.011),[0,0,-.364]);
make('mask');

loop(robe,[[0,-.081],[.264,-.086],[.285,-.029],[.218,.227],[.286,.427],[.22,.54],[.135,.568],[0,.576]]);
band(boots,.257,.113,.113);
band(gold,.269,.126,.041);
loop(teal,[[0,.437],[.276,.428],[.323,.478],[.292,.594],[.174,.641],[0,.634]]);
part(gold,plate(point(0,.29,.098,.123),.06,.02),[0,0,-.258]);
part(gold,plate(point(0,.302,.093,.132),.06,.02),[0,0,.255]);
part(saffron,plate(point(0,.311,.051,.081),.025,.007),[0,0,.289]);
make('coat');

part(teal,sweep([[0,0,0,.116,.063],[-.08,-.09,.24,.093,.023],[-.13,-.028,.511,.095,.021],[-.09,-.10,.744,.137,.018]],8,2));
part(gold,sweep([[-.109,-.069,.65,.116,.024],[-.101,-.078,.696,.124,.026]],8));
make('silk');
part(saffron,sweep([[0,0,0,.077,.081],[0,.054,.186,.104,.12],[0,.168,.424,.134,.172],[0,.205,.552,.128,.145]]));
part(ivory,sweep([[0,.195,.51,.131,.15],[0,.251,.671,.126,.135],[0,.4,.855,.008,.01]],12,2));
make('brush');

loop(saffron,[[0,-.322],[.083,-.315],[.107,-.217],[.134,-.026],[.116,.046],[.057,.1],[0,.104]],12);
band(gold,.121,-.211,.056,12);
make('sleeve');
loop(ink,[[0,-.238],[.073,-.23],[.086,-.107],[.091,.028],[.055,.083],[0,.091]],12);
band(boots,.102,-.184,.101,12);
band(gold,.105,-.121,.048,12);
gem(ivory,[0,-.282,-.019],[.099,.124,.101]);
make('glove');

loop(robe,[[0,-.361],[.086,-.354],[.102,-.277],[.145,-.191],[.143,-.046],[.089,.049],[0,.064]],12);
band(teal,.135,-.272,.062,12);
make('thigh');
loop(boots,[[0,-.294],[.096,-.291],[.097,-.162],[.122,-.048],[.107,.023],[.064,.078],[0,.082]],12);
band(gold,.125,-.071,.054,12);
part(ink,sweep([[0,-.319,.093,.107,.072],[0,-.33,0,.123,.082],[0,-.339,-.146,.121,.071],[0,-.325,-.238,.057,.044]],10));
gem(boots,[0,-.286,-.071],[.119,.081,.159]);
make('boot');

// Limestone on a plinth, glazed borders and brass sun rays.
const limestone=[0xeac08b,.78], peach=[0xd39668,.82], cream=[0xffdfa4,.71], clay=[0xaf6941,.78];
const jade=[0x147881,.26], blue=[0x185066,.38], grout=[0x96623e,.81];
const pave=(mat,points,y,h=.016,bev=.004) => part(mat,plate(points,h,bev),[0,y,0],flat);
const square=(m,r,y,h,b=.02)=>pave(m,[[-r,-r],[r,-r],[r,r],[-r,r]],y,h,b);
square(grout,6.83,-.25,.44,.07);
square(blue,6.93,-.556,.174,.034);
square(gold,6.95,-.691,.12);
square(clay,6.87,-1.394,1.31,.1);
square(limestone,7.04,-1.919,.244);
square(peach,7.334,-2.14,.233);
square(clay,7.514,-2.386,.28);
for(let x=-4;x<=4;x++) for(let z=-4;z<=4;z++){
  const t=(x*x*13+z*13+11*x*z+1000)%7;
  const r=.715, c=x*13/9, d=z*13/9;
  pave(t===1?cream:limestone,[[c-r,d-r],[c+r,d-r],[c+r,d+r],[c-r,d+r]],-.051,.10,.018);
}
make('terrace');
// One border per edge. The gold-coloured track carries the beam's ends.
part(peach,slab(13.6,.25,.35,.042),[0,.081,0]);
part(blue,slab(13.56,.075,.29,.015),[0,.215,0]);
part(gold,slab(13.57,.026,.067,.009),[0,.255,0]);
pave(jade,[[-6.445,-.165],[6.445,-.165],[6.049,-.688],[-6.049,-.688]],.013);
for(const [z,r] of [[-.206,6.405],[-.65,6.069]]) pave(gold,[[-r,z],[r,z],[r,z-.042],[-r,z-.042]],.024);
for(let i=-13;i<=13;i++) {
  const x=i*.444;
  pave(i%2===0?cream:blue,point(x,-.441,.183,.16),.024);
}
make('track');

const disc=(m,r,y,h,n=32) => loop(m,[[0,y-h],[r-.02,y-h],[r,y-.018],[r-.021,y],[0,y]],n);
const hoop=(m,r,w,y,n=40) => loop(m,[[r-w,y-.024],[r,y-.024],[r,y],[r-w,y],[r-w,y-.024]],n);
disc(jade,1.16,.025,.048,48);
hoop(gold,1.165,.053,.05);
hoop(cream,1.018,.032,.049);
disc(gold,.536,.053,.038);
disc(clay,.409,.067,.04);
for(let i=0;i<16;i++){
  const a=i*tau/16;
  const ray = (m,pts,y) => part(m,plate(pts,.018,.004),[0,y,0],[tau/4,a,0]);
  ray(i%2?gold:cream,[[0,.542],[.095,.68],[0,.943],[-.095,.68]],.041);
  ray(i%2?clay:peach,[[0,1.19],[.187,1.37],[0,i%2?1.69:2.08],[-.187,1.37]],.017);
}
make('sun');
disc(blue,1.116,.038,.06);
hoop(gold,1.118,.044,.055,32);
disc(ink,.978,.063,.029);
disc(jade,.794,.077,.022);
for (let i=0;i<8;i++) part(cream,plate(point(0,1.022,.052,.086),.023,.004),[0,.062,0],[tau/4,i*tau/8,0]);
make('socket');
const light=[0xfefdfa,.33,.06,1];
hoop(light,.939,.11,.08,32);
disc(light,.341,.109,.032,24);
for (let i=0;i<8;i++) part(light,plate(point(0,.554,.136,.185),.021,.003),[0,.091,0],[tau/4,i*tau/8,0]);
make('dial');
part(gold,plate(point(0,0,.389,.576),.193,.054));
part(light,plate(point(0,0,.299,.454),.201,.036));
part(gold,plate(point(0,0,.12,.195),.24,.029));
make('prism');

// A focused core, split hot rails and two ceramic emitters with brass collars.
const heat=[0xff0a14,.36,0,1], filament=[0xff6945,.27,.12,1];
const ray = (mat,r,y,z) => part(mat,turn([[0,-6.54],[r,-6.54],[r,6.54],[0,6.54]],10),[0,y,z],[0,0,tau/4]);
ray(filament,.078,0,0);
ray(heat,.042,.084,.085);
ray(heat,.042,-.084,-.085);
ray(heat,.034,.084,-.085);
ray(heat,.034,-.084,.085);
make('beam');
part(blue,slab(.56,.23,.844,.062),[0,.112,0]);
part(ruby,slab(.449,.291,.729,.079),[0,.327,0]);
part(gold,turn([[.18,-.31],[.239,-.29],[.245,-.204],[.21,-.146],[.18,-.31]],16),[0,.254,0],[0,0,-tau/4]);
gem(heat,[-.29,.243,0],[.14,.159,.159]);
part(heat,plate(point(0,0,.153,.211),.045,.013),[0,.466,0],flat);
make('emitter');

// A portico on the far bank. Capitals sit below the arch spring line.
part(peach,slab(1.43,.47,1.43,.076),[0,.21,0]);
part(cream,slab(1.22,.19,1.22,.038),[0,.49,0]);
loop(limestone,[[0,.54],[.626,.541],[.632,.70],[.508,.815],[.424,.873],[.356,3.55],[.454,3.71],[.554,3.89],[0,3.89]]);
band(jade,.517,.754,.243);
band(gold,.523,.792,.064);
band(jade,.463,3.55,.18);
band(gold,.479,3.691,.083);
part(cream,slab(1.28,.236,1.28,.053),[0,3.965,0]);
for(let k=0;k<8;k++) {
  const a=k*tau/8;
  part(clay,plate(point(0,0,.056,1.12),.03,.007),[.39*Math.sin(a),2.164,.39*Math.cos(a)],[.026,a,0]);
}
make('column');

const arc=(r,a)=>[Math.cos(a)*r,Math.sin(a)*r*.69];
for(let i=0;i<13;i++) {
  const a=i*Math.PI/13+.004, b=(i+1)*Math.PI/13-.004;
  const r=i===6?2.45:2.26;
  part(i===6?gold:i%2?limestone:cream,plate([arc(1.71,a),arc(r,a),arc(r,b),arc(1.71,b)],i===6?1.08:.87,.025));
}
part(jade,slab(4.5,.164,.91,.022),[0,1.611,0]);
part(cream,slab(4.5,.24,1.095,.035),[0,1.784,0]);
part(gold,slab(4.5,.049,1.11,.008),[0,1.932,0]);
make('arch');

for(let i=0;i<8;i++){
  const dz=-i*.39;
  part(i%2?limestone:cream,slab(4.3,.24,.46,.035),[0,i*.197,dz]);
  for(const s of [-1,1])part(jade,slab(.265,.06,.394,.015),[s*1.72,.121+i*.197,dz]);
}
make('stairs');

const leaf=[0x239368,.8], shade=[0x145959,.79], tip=[0x85bc43,.65];
part(grout,sweep([[0,0,0,.274,.25],[.072,1.064,0,.206,.211],[.339,2.117,0,.163,.161],[.717,2.981,0,.129,.125]],8,2));
for(let i=0;i<13;i++){
  const a=i*2.4, h=.45+i*.07;
  const mat=i<4?shade:i<9?leaf:tip;
  part(mat,sweep([[0,0,0,.064,.03],[0,.481*h,.578,.236,.064],[0,.507*h,1.16,.272,.048],[0,.23*h,1.73,.147,.05],[0,-.196,1.987,.008,.01]],5),[.718,2.962,0],[.554-i*.094,a,0]);
}
for(let i=0;i<4;i++)gem(gold,[.7+.17*Math.sin(i*1.57),2.85,.17*Math.cos(i*1.57)],[.151,.183,.148],undefined,0);
make('palm');

// Two levels of water lap against the steps. Foam has a brighter irregular fringe.
const water=[0x18b9bc,.29,.12,.068], foam=[0xb3fff0,.71,0,.09];
square(water,38,-.16,.31,.05);
for(let k=0;k<96;k++){
  const a=k*2.39996, d=7.6+10*(.5+.5*Math.sin(27.1*k));
  const x=d*Math.sin(a), z=d*Math.cos(a), w=.24+.164*Math.cos(k*11);
  pave(foam,point(x,z,w,.017+.02*(k%3)),.028,.01,0);
}
make('pool');

const foliage=[0x237460,.84],stone=[0x975544,.92];
loop(stone,[[0,-.15],[1,-.15],[.948,.266],[.796,.413],[.735,1.079],[.492,1.19],[0,1.19]],9);
loop(foliage,[[0,1.078],[.864,1.08],[.68,1.242],[0,1.25]],9);
for(let i=0;i<6;i++) gem(leaf,[.49*Math.sin(i*2),1.241,.5*Math.cos(i*2)],[.32,.161,.32],undefined,0);
make('isle');
