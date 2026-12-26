// Slipstream. The Kestrel's swept wings, split tail and twin hot exhausts read from behind.
import { part, plate, turn, sweep, rock, slab, tau, save } from './parts.mjs';

const china = [0xeee7db,.27,.25], scarlet = [0xf53617,.24,.31], navy = [0x18223d,.42,.55];
const alloy = [0x909db5,.3,.76], dark = navy, honey = [0xffaa29,.29,.45];
const glass = [0x125575,.09,.75], ice = [0x63faff,.14,.08,1], lamp = [0xff6223,.22,.1,1];
const horizontal = [tau/4,0,0];
const hull = (mat, path) => part(mat, sweep(path.map(([z,y,w,h]) => [0,y,z,w,h]),16,2));
hull(navy,[[-1.28,-.04,.04,.04],[-.64,0,.2,.1],[-.08,0,.32,.16],[.52,-.02,.245,.14],[.75,.024,.09,.044]]);
hull(china,[[-1.32,-.02,.017,.022],[-.98,.02,.15,.07],[-.34,.08,.24,.121],[.16,.093,.28,.138],[.63,.085,.127,.057]]);
hull(scarlet,[[-1.33,-.02,.012,.014],[-.94,.08,.072,.036],[-.64,.121,.092,.04],[.18,.182,.2,.054],[.65,.116,.099,.034],[.76,.08,.047,.021]]);
hull(dark,[[-.76,.15,.023,.02],[-.41,.2,.144,.082],[-.11,.211,.174,.098],[.20,.207,.142,.06],[.37,.2,.086,.04]]);
hull(glass,[[-.69,.176,.039,.022],[-.38,.223,.139,.108],[-.095,.247,.155,.142],[.146,.23,.128,.09],[.26,.224,.102,.049]]);
for (const s of [-1,1]) {
  const wing = (mat, path, height, thickness) => part(mat, plate(path,thickness,.012),[0,height,0],horizontal,[s,1,1]);
  wing(navy,[[.09,-.73],[1.17,.39],[1.20,.67],[.42,.37],[.13,.53]],-.025,.108);
  wing(china,[[.10,-.77],[1.176,.39],[1.19,.603],[.42,.315],[.145,.443]],.033,.075);
  wing(scarlet,[[.68,-.166],[1.188,.38],[1.196,.645],[.958,.534]],.073,.029);
  wing(honey,[[.80,.045],[.867,.121],[1.057,.576],[.997,.564]],.088,.009);
  // Raised tips and the long canted rudders on the engine shells.
  const fin = (mat, x, path, width, cant) => part(mat, plate(path,width,.009),[x*s,0,0],[0,-tau/4,-s*cant]);
  fin(scarlet,1.14,[[.36,.015],[.59,.195],[.72,.218],[.654,.02]],.045,.16);
  fin(navy,.39,[[-.08,.085],[.324,.482],[.584,.53],[.391,.166]],.065,.36);
  fin(scarlet,.39,[[.01,.16],[.35,.517],[.585,.544],[.45,.245]],.072,.36);
  fin(china,.39,[[.217,.37],[.279,.44],[.533,.435],[.504,.372]],.077,.36);
  const x = .46*s;
  const engine = (mat, points, sides=16) => part(mat,turn(points,sides),[x,.05,0],horizontal);
  engine(navy,[[0,-.492],[.095,-.47],[.167,-.15],[.173,.44],[.143,.686],[0,.686]]);
  engine(china,[[.114,-.434],[.168,-.285],[.19,.036],[.185,.31],[.152,.416],[.114,-.434]]);
  engine(scarlet,[[.155,.274],[.191,.305],[.188,.429],[.165,.472],[.156,.438],[.155,.274]]);
  engine(alloy,[[.142,.497],[.17,.523],[.176,.68],[.155,.705],[.13,.705],[.134,.535],[.142,.497]]);
  engine(dark,[[.147,.552],[.179,.571],[.181,.612],[.148,.624],[.147,.552]]);
  engine(ice,[[0,.698],[.122,.697],[.13,.71],[.123,.727],[0,.727]]);
  for (let k=0;k<8;k++) {
    const angle=tau*k/8;
    part(navy,slab(.019,.026,.13,.004),[x-.17*Math.sin(angle),.05+.17*Math.cos(angle),.611],[0,0,angle]);
  }
  part(lamp,slab(.097,.024,.028,.009),[s*1.126,.077,.624],[0,-s*.29,0]);
  part(alloy,sweep([[s*.094,.134,-.68,.012,.012],[s*.159,.306,-.11,.014,.014],[s*.12,.256,.215,.014,.014],[s*.09,.148,.546,.014,.014]],6,2));
}
for (let i=0;i<4;i++) part(dark,slab(.117-i*.015,.016,.034,.006),[0,.22-i*.019,.316+i*.07],[.23,0,0]);
part(lamp,slab(.133,.033,.031,.009),[0,.072,.75]);
save('space','kestrel');

// A slip ring, four bayonet clasps and a separate, colour-changing annular light.
const rim = (material, path, sides=48) => part(material, turn([...path,path[0]],sides), [0,0,0], horizontal);
rim(navy,[[2.475,-.25],[2.67,-.29],[2.82,-.12],[2.82,.16],[2.71,.29],[2.475,.24]]);
rim(alloy,[[2.68,.22],[2.78,.176],[2.686,.31],[2.632,.29]]);
rim(honey,[[2.52,.23],[2.60,.245],[2.57,.289],[2.52,.283]]);
const radial = (mat,path,z,d,a,b=.01) => part(mat,plate(path,d,b),[0,0,z],[0,0,a]);
for (let k=0;k<4;k++) {
  const a = k*tau/4;
  radial(navy,[[-.55,2.52],[-.31,3.39],[0,3.53],[.31,3.39],[.55,2.52]],0,.87,a,.074);
  radial(china,[[-.47,2.75],[-.295,3.37],[0,3.51],[.295,3.37],[.47,2.75],[0,2.53]],.34,.4,a,.036);
  radial(scarlet,[[-.44,2.73],[0,2.51],[.44,2.73],[.39,2.9],[0,2.7],[-.39,2.9]],.55,.055,a);
  radial(navy,[[-.19,3.17],[0,3.05],[.19,3.17],[0,3.34]],.55,.05,a);
  for (const sign of [-1,1]) {
    const t = a+sign*.363;
    radial(alloy,[[-.30,2.674],[-.237,2.92],[.237,2.92],[.30,2.674]],0,.57,t,.031);
  }
  radial(china,[[-.23,2.677],[-.16,2.99],[.16,2.99],[.23,2.677]],0,.62,a+tau/8,.031);
}
save('space','lock');
const luminous = [0xf8fcff,.22,.07,1];
rim(luminous,[[2.455,-.24],[2.514,-.24],[2.514,.31],[2.455,.31]],64);
for (let i=0;i<4;i++) {
  const a=i*tau/4;
  radial(luminous,[[-.362,2.765],[0,2.594],[.362,2.765],[.348,2.823],[0,2.661],[-.348,2.823]],.595,.035,a,0);
  radial(luminous,[[-.138,3.18],[0,3.092],[.138,3.18],[0,3.28]],.59,.05,a,0);
  for (const sign of [-1,1]) radial(luminous,[[-.92,2.855],[-.345,3.11],[-.37,3.153],[-.92,2.919]].map(([x,y])=>[x*sign,y]),.007,.048,a,0);
}
save('space','signal');

for (const [name,n] of [['shale',2],['cinder',1]]) {
  part([0xb4a6a6,.88],rock(n,n*3.2),[0,0,0],[.5,.4,.2],[1,.73,.92]);
  save('space',name, (x,y,z) => {
    const c = .3 + .3*Math.sin(6*x+4*y+z)**2 + .4*Math.cos(2*x+3*z)**4;
    return [c*.95,c*.94,c];
  });
}

// A gas giant with a luminous limb, wind belts and three bands of ice in orbit.
const latitudes = Array.from({length:61},(_,i) => (i/60-.5)*Math.PI);
part([0xfacb9d,.94,0,.24],turn(latitudes.map(a=>[Math.cos(a),Math.sin(a)]),64));
for (const [r,w,tint] of [[1.14,.11,0x948896],[1.27,.14,0xd7b499],[1.44,.02,0xffd9aa],[1.49,.051,0x9c8987]]) {
  part([tint,.62,.18,.48],turn([[r,0],[r+w,0],[r+w,.003],[r,.003],[r,0]],64));
}
save('space','giant',(x,y,z,i) => {
  if (i) return [.91,.92,1];
  const a = y+.019*Math.cos(14*x+4*y)+.011*Math.sin(17*z+9*x);
  const c = .51+.18*Math.sin(a*16)+.10*Math.cos(60*a)+.08*Math.sin(118*a);
  const edge = Math.max(0,1-Math.abs(z))**5;
  return [Math.min(1,c+.16+edge),Math.min(1,c**2+.13+edge),Math.min(1,.17+c**3+edge)];
});
