// Slipstream. The Kestrel's swept wings, split tail and twin hot exhausts read from behind.
import { part, plate, turn, sweep, rock, slab, tau, save } from './parts.mjs';

import {shale} from './shale.mjs';
import {fairing,clamps} from './panels.mjs';
const enamel=fairing(), casing=clamps();

const china = [0xeee7db,.27,.25], scarlet = [0xf53617,.24,.31], navy = [0x2d3650,.38,.7];
const alloy = [0xb3bbce,.26,1], dark = navy, honey = [0xe0ab70,.28,.81];
const glass = [0x387aab,.042,.04], ice = [0x63faff,.14,.08,.51], lamp = [0xff6223,.22,.1,1];
const horizontal = [tau/4,0,0];
const hull = (mat, path) => part(mat, sweep(path.map(([z,y,w,h]) => [0,y,z,w,h]),16,2));
hull(navy,[[-1.28,-.04,.04,.04],[-.64,0,.2,.1],[-.08,0,.32,.16],[.52,-.02,.245,.14],[.75,.024,.09,.044]]);
hull(china,[[-1.32,-.02,.017,.022],[-.98,.02,.15,.07],[-.34,.08,.24,.121],[.16,.093,.28,.138],[.63,.085,.127,.057]]);
hull(scarlet,[[-1.33,-.02,.012,.014],[-.94,.08,.072,.036],[-.64,.121,.092,.04],[.18,.182,.2,.054],[.65,.116,.099,.034],[.76,.08,.047,.021]]);
hull(alloy,[[-.855,.099,.085,.044],[-.844,.101,.087,.045],[-.834,.101,.084,.043]]);
hull(dark,[[-.76,.15,.023,.02],[-.41,.17,.154,.059],[-.11,.18,.174,.063],[.20,.19,.142,.041],[.37,.2,.086,.04]]);
hull(glass,[[-.69,.176,.039,.022],[-.38,.217,.147,.162],[-.095,.224,.17,.214],[.146,.216,.145,.154],[.26,.224,.102,.049]]);
// Two canopy hoops over the instrument deck, bucket seat and padded headrest.
part(dark,slab(.188,.126,.069,.021),[0,.293,.059],[-.19,0,0]);
part(dark,sweep([[0,.294,.033,.066,.029],[0,.348,.056,.060,.036],[0,.375,.057,.044,.024]],16,3));
for(const side of [-1,1]) {
  part(scarlet,sweep([[side*.068,.25,-.019,.012,.007],[side*.044,.327,.005,.012,.008],[side*.048,.34,.044,.009,.006]],8,2));
  part(navy,sweep([[side*.081,.25,-.17,.026,.016],[side*.083,.307,-.023,.024,.021],[side*.075,.32,.034,.02,.018]],8,2));
  part(alloy,slab(.014,.032,.029,.004),[side*.069,.312,-.022]);
  for(let i=0;i<4;i++) part(i%2?lamp:ice,slab(.012,.009,.005,0),[side*(.04+i*.017),.269,-.308]);
}
part(navy,slab(.221,.068,.084,.013),[0,.253,-.367],[.23,0,0]);
part(ice,slab(.082,.026,.008,.003),[0,.263,-.318],[.23,0,0]);
for(const [z,r,h] of [[-.388,.15,.161],[.117,.151,.167]]) {
  const rim=Array.from({length:25},(_,i)=>{
    const a=tau*i/48;
    return [r*Math.cos(a),.22+h*Math.sin(a),z,.009,.012];
  });
  part(alloy,sweep(rim,8,1,[0,0,1]));
}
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
  part(alloy,slab(.031,.091,.131,.009),[s*.106,.268,-.044]);
  part(lamp,slab(.021,.009,.01,.002),[s*.071,.266,-.319]);
  // The split chevron on the tail is repeated on the wing.
  fin(navy,.39,[[.339,.492],[.38,.511],[.44,.492],[.44,.475],[.38,.491],[.339,.475]],.079,.36);
  wing(navy,[[.907,.228],[1.016,.356],[1.034,.456],[.996,.387]],.094,.008);
  const engine = (mat, points, sides=20) => part(mat,turn(points,sides),[x,.05,0],horizontal);
  engine(navy,[[0,-.492],[.095,-.47],[.167,-.15],[.173,.44],[.143,.686],[0,.686]]);
  engine(china,[[.114,-.434],[.168,-.285],[.19,.036],[.185,.31],[.152,.416],[.114,-.434]]);
  engine(scarlet,[[.155,.274],[.191,.305],[.188,.429],[.165,.472],[.156,.438],[.155,.274]]);
  engine(alloy,[[.142,.497],[.17,.523],[.176,.68],[.155,.705],[.13,.705],[.134,.535],[.142,.497]]);
  // Converging titanium petals. The raised seam shields the neighbouring plate.
  for(let k=0;k<14;k++) {
    const a=k*tau/14;
    const pos=(r,z)=>[x-r*Math.sin(a),.05+r*Math.cos(a),z];
    part(alloy,sweep([[...pos(.179,.54),.039,.009],[...pos(.188,.594),.044,.012],
      [...pos(.17,.715),.035,.007],[...pos(.152,.754),.031,.003]],6,1,[Math.cos(a),Math.sin(a),0]));
  }
  engine(honey,[[.171,.529],[.181,.535],[.181,.547],[.175,.55],[.171,.529]]);
  engine(alloy,[[.09,-.477],[.106,-.496],[.123,-.481],[.128,-.387],[.092,-.421],[.09,-.477]]);
  engine(dark,[[0,-.498],[.084,-.498],[.094,-.49],[0,-.49]]);
  engine(honey,[[.12,.708],[.145,.696],[.15,.709],[.142,.725],[.12,.708]]);
  engine(ice,[[0,.682],[.075,.684],[.083,.69],[.076,.705],[0,.705]]);
  engine(navy,[[.076,.703],[.088,.676],[.116,.681],[.123,.733],[.098,.721],[.076,.703]]);
  engine(honey,[[.09,.704],[.098,.712],[.101,.73],[.092,.718],[.09,.704]]);
  engine(alloy,[[.083,-.506],[.09,-.521],[.1,-.512],[.098,-.492],[.083,-.506]]);
  engine(alloy,[[0,-.558],[.019,-.549],[.024,-.531],[.026,-.495],[0,-.495]]);
  engine(dark,[[.089,-.516],[.094,-.518],[.098,-.515],[.089,-.516]]);
  engine(alloy,[[.107,-.474],[.124,-.475],[.127,-.463],[.117,-.461],[.107,-.474]]);
  engine(alloy,[[.159,.418],[.164,.454],[.149,.493],[.165,.502],[.156,.514],[.145,.48],[.159,.418]]);
  for(let i=0;i<16;i++) {
    const a=tau*i/16;

    part(alloy,slab(.011,.075,.013,0),[x-.048*Math.sin(a),.05+.048*Math.cos(a),-.504],[0,.42,a]);
  }
  part(honey,sweep([[s*.278,.128,-.14,.012,.013],[s*.288,.159,.173,.016,.02],[s*.3,.093,.423,.014,.014],[s*.323,.094,.544,.015,.013]],8,3));
  part(alloy,sweep([[s*.22,.137,-.13,.023,.02],[s*.235,.144,.082,.022,.023],[s*.203,.064,.416,.017,.024]],8,3));
  fin(alloy,.39,[[.352,.503],[.49,.524],[.516,.514],[.364,.493]],.082,.36);
  fin(dark,.39,[[.197,.26],[.445,.313],[.445,.326],[.197,.268]],.074,.36);
  part(lamp,slab(.097,.024,.028,.009),[s*1.126,.077,.624],[0,-s*.29,0]);
  part(dark,sweep([[s*.079,.164,-.61,.011,.013],[s*.145,.218,-.38,.014,.017],[s*.165,.224,-.11,.016,.018],[s*.138,.22,.144,.014,.017],[s*.101,.202,.27,.01,.012]],10,3));
}
for (let i=0;i<4;i++) part(dark,slab(.117-i*.015,.016,.034,.006),[0,.22-i*.019,.316+i*.07],[.23,0,0]);
part(lamp,slab(.133,.033,.031,.009),[0,.072,.75]);
save('space','kestrel',(x,y,z,mat)=>{
  // Titanium shifts from bronze to violet around the hot end of the engine.
  if(mat===3 && z>.49 && y<.27) {
    const heat=Math.sin((z-.49)*34)*.5+.5;
    const soot=1-Math.max(0,z-.70)*12;
    return [(.26+.72*heat)*soot,(.36+.32*heat)*soot,(.87-.61*heat)*soot];
  }
  return [1,1,1];
},(g,bin)=>{
  const canopy=g.materials[4];
  canopy.alphaMode='BLEND';
  canopy.pbrMetallicRoughness.baseColorFactor[3]=.17;
  return enamel(g,bin);
});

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
  // Insulated power lines arc behind each jaw. The bronze straps stand proud of the shell.
  for(const sign of [-1,1]) {
    const path = [.09,.27,.39,.59,.78].map((t,i)=>{
      const r=[2.92,2.95,2.89,2.81,2.78][i];
      return [sign*r*Math.sin(t),r*Math.cos(t),[.11,.16,.17,.22,.21][i],.043,.043];
    });
    part(honey,sweep(path,6,1,[0,0,1]),[0,0,0],[0,0,a]);
    for(const t of [.29,.55]) {
      radial(navy,[[-.067,2.71],[.067,2.71],[.067,2.99],[-.067,2.99]],.13,.26,a+sign*t,0);
      radial(honey,[[-.03,2.77],[.03,2.77],[.03,2.95],[-.03,2.95]],.27,.023,a+sign*t,0);
    }
    for(let i=0;i<3;i++) {
      const t=a+sign*(.47+i*.059);
      radial(honey,[[-.06,2.60],[.024,2.60],[.057,2.70],[-.029,2.70]],.325,.03,t,0);
    }
  }
}
save('space','lock',null,casing);
const luminous = [0xf8fcff,.22,.07,1];
rim(luminous,[[2.455,-.24],[2.514,-.24],[2.514,.31],[2.455,.31]],64);
for (let i=0;i<4;i++) {
  const a=i*tau/4;
  radial(luminous,[[-.362,2.765],[0,2.594],[.362,2.765],[.348,2.823],[0,2.661],[-.348,2.823]],.595,.035,a,0);
  radial(luminous,[[-.138,3.18],[0,3.092],[.138,3.18],[0,3.28]],.59,.05,a,0);
  for (const sign of [-1,1]) radial(luminous,[[-.92,2.855],[-.345,3.11],[-.37,3.153],[-.92,2.919]].map(([x,y])=>[x*sign,y]),.007,.048,a,0);
}
save('space','signal');

shale();
{
  const name='cinder', n=1;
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
