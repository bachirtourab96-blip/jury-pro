// Personnages, animaux et véhicules
const PEAU=[0x6b4129,0x7d4e31,0x57331f,0x8c5a3a];
const mesh=(b,mat=M.plain)=>{const m=new THREE.Mesh(b.build(),mat);m.castShadow=true;return m};
// Personnage : corps, bras et jambes animés. o.kind : macawiis | dirac | pantalon
function humanGeo(o){const b=new Builder(),sk=o.skin,g=o.kind;
  b.cyl(0,1.47,0,.055,.065,.12,sk,8);b.sph(0,1.61,.005,.105,.135,.12,sk);b.sph(0,1.575,.105,.022,.03,.028,sk);
  for(const q of[-1,1]){b.sph(q*.042,1.635,.103,.021,.014,.012,0xffffff);b.sph(q*.042,1.635,.113,.01,.011,.007,0x120a06);b.rbox(q*.042,1.662,.108,.042,.008,.012,0x120a06);b.sph(q*.106,1.61,0,.016,.032,.024,sk)}b.rbox(0,1.535,.106,.055,.011,.012,0x7a3b34);
  if(o.hat==='shash'){b.sph(0,1.63,-.022,.132,.152,.132,o.c2);b.geo(cylG(.12,.27,.34,12),mat4(0,1.37,-.03,0,0,0,1,1,.72),o.c2);b.rbox(.1,1.12,.135,.17,.5,.03,o.c2,0,0,.12);b.rbox(0,1.715,.075,.15,.022,.05,o.c3||0xf0c040)}
  else{b.geo(domeG,mat4(0,1.635,-.012,-.16,0,0,.113,.12,.125),o.gris?0xb9b4ac:0x15100d);if(o.hat==='koufia'){b.cyl(0,1.715,-.01,.108,.116,.085,0xfbf8ee,14);b.cyl(0,1.69,-.01,.119,.119,.018,o.c3||0xd9a02a,14)}
    if(o.hat==='turban'){b.sph(0,1.715,-.01,.145,.075,.145,o.c3||0xd8322f);b.sph(0,1.75,0,.105,.055,.105,0xffffff)}
    if(o.hat==='casquette'){b.geo(domeG,mat4(0,1.655,-.005,0,0,0,.12,.115,.13),o.c3);b.rbox(0,1.66,.15,.16,.015,.11,o.c3)}
    if(o.beard)b.sph(0,1.52,.055,.075,.07,.065,o.gris?0xc9c4bb:o.beard)}
  if(g==='dirac'){b.sph(0,1.34,0,.215,.13,.13,o.c1);b.geo(cylG(.16,.2,.42,14),mat4(0,1.13,0,0,0,0,1,1,.72),o.c1);b.geo(cylG(.2,.34,.86,16),mat4(0,.5,0,0,0,0,1,1,.86),o.c1);
    for(const[y,r]of[[.1,.338],[.2,.325],[.62,.265]])b.geo(cylG(r-.004,r+.006,.035,16),mat4(0,y,0,0,0,0,1.01,1,.875),o.c3||0xf0c040);
    for(let i=0;i<14;i++){const a=i*2.4,y=.3+(i%5)*.13,r=.335-(y-.07)*.155;b.sph(Math.sin(a)*r,y,Math.cos(a)*r*.86,.026,.026,.02,o.c2)}}
  else{b.sph(0,1.35,0,.225,.115,.13,o.c1);b.geo(cylG(.215,.18,.46,12),mat4(0,1.13,0,0,0,0,1,1,.62),o.c1);b.rbox(0,1.38,.125,.09,.09,.02,sk,.1,0,0);if(o.stripe)b.rbox(0,1.15,.0,.43,.09,.28,o.stripe);
    if(g==='macawiis'){b.geo(cylG(.185,.225,.72,14),mat4(0,.6,0,0,0,0,1,1,.8),o.c2);for(let i=0;i<5;i++)b.geo(cylG(.19+.007*(5-i),.194+.007*(5-i),i%2?.02:.045,14),mat4(0,.3+i*.14,0,0,0,0,1.01,1,.81),i%2?0xffffff:o.c3||0x1c3f6e);b.rbox(.02,.6,.182,.09,.7,.02,o.c3||0x1c3f6e);b.geo(cylG(.188,.188,.07,14),mat4(0,.95,0,0,0,0,1,1,.78),0xf3e8d0)}
    else{b.geo(cylG(.182,.185,.17,12),mat4(0,.89,0,0,0,0,1,1,.68),o.c2);b.geo(cylG(.187,.187,.045,12),mat4(0,.95,0,0,0,0,1,1,.69),0x1a1410)}
    if(o.shawl){b.rbox(-.13,1.27,.125,.1,.42,.03,o.shawl,0,0,.06);b.rbox(-.13,1.22,-.125,.1,.5,.03,o.shawl);b.rbox(-.13,1.455,0,.1,.03,.25,o.shawl)}
    if(o.badge){b.rbox(.1,1.27,.13,.05,.06,.02,0xf0c040);for(const q of[-1,1])b.rbox(q*.2,1.43,0,.09,.02,.1,0xf0c040)}}
  const arm=new Builder(),long=g==='dirac'||o.long,cl=o.c1;arm.cyl(0,-.13,0,.058,.05,.3,cl,8);arm.sph(0,0,0,.066,.066,.066,cl);arm.cyl(0,-.39,.012,.045,.034,.27,long?cl:sk,8);arm.sph(0,-.56,.02,.04,.06,.036,sk);
  const leg=new Builder(),pant=g==='pantalon'?o.c2:sk;leg.cyl(0,-.22,0,.085,.066,.46,pant,8);leg.cyl(0,-.6,0,.064,.05,.36,pant,8);leg.rbox(0,-.8,.05,.095,.07,.25,g==='pantalon'?0x1d1a18:0x5a3a22);leg.sph(0,-.755,.02,.045,.045,.05,g==='pantalon'?0x1d1a18:sk);
  return{b:b.build(),a:arm.build(),l:leg.build(),dress:g==='dirac',skirt:g==='macawiis'}}
class Human{constructor(geo){this.g=new THREE.Group();this.body=new THREE.Group();this.g.add(this.body);const mk=(q,x,y)=>{const m=new THREE.Mesh(q,M.plain);m.castShadow=true;m.position.set(x,y,0);this.body.add(m);return m};
    mk(geo.b,0,0);this.aL=mk(geo.a,.245,1.38);this.aR=mk(geo.a,-.245,1.38);this.lL=mk(geo.l,.09,.87);this.lR=mk(geo.l,-.09,.87);this.geo=geo;this.ph=rnd()*6;this.act=0}
  // v = vitesse ; mode : null, 'salut', 'assis', 'frappe', 'nage'
  anim(dt,v,mode){this.ph+=dt*(v>.2?3+v*1.75:1.4);const s=Math.sin(this.ph),k=clamp(v/6,0,1),A=v>.2?.35+k*.75:0,D=this.geo.dress?.35:this.geo.skirt?.6:1;
    this.lL.rotation.x=s*A*D;this.lR.rotation.x=-s*A*D;this.aL.rotation.x=-s*A*.9;this.aR.rotation.x=s*A*.9;const o=.09+k*.1;this.aL.rotation.z=o;this.aR.rotation.z=-o;
    this.body.position.y=v>.2?Math.abs(Math.cos(this.ph))*.045*(1+k):Math.sin(this.ph)*.006;this.body.rotation.x=k*.16;
    if(mode==='salut'){this.aR.rotation.z=-2.7+Math.sin(this.ph*4)*.28;this.aR.rotation.x=0}
    if(mode==='assis'){this.lL.rotation.x=this.lR.rotation.x=-1.45;this.aL.rotation.x=this.aR.rotation.x=-1.05;this.body.rotation.x=0;this.body.position.y=-.45}
    if(mode==='nage'){this.body.rotation.x=1.2;this.body.position.y=-.9;this.aL.rotation.x=-2+s;this.aR.rotation.x=-2-s}
    if(this.act>0){this.act-=dt;const q=Math.sin(clamp(this.act/.32,0,1)*Math.PI);this.aR.rotation.x=-1.6*q;this.body.rotation.y=q*.35}else this.body.rotation.y=0}}
const HEROS=[
 {id:'idriss',name:'Idriss',info:'Ancien docker du port. Costaud, encaisse mieux.',hp:140,run:6.6,drive:1,geo:{skin:0x6b4129,kind:'macawiis',c1:0xfaf6ea,c2:0x2f7fb8,c3:0x123a63,hat:'koufia',beard:0x1a120e,shawl:0xc8322b}},
 {id:'hodan',name:'Hodan',info:'Commerçante aux Caisses. Négocie : gains +20 %.',hp:100,run:6.6,drive:1,pay:1.2,geo:{skin:0x7d4e31,kind:'dirac',c1:0xf0681e,c2:0xe0357f,c3:0xffd24a,hat:'shash'}},
 {id:'daher',name:'Daher',info:'Chauffeur de taxi de Balbala. Véhicules plus vifs.',hp:100,run:7,drive:1.18,geo:{skin:0x57331f,kind:'pantalon',c1:0x12935a,c2:0x33435e,c3:0x5fb0e5,hat:'casquette',stripe:0xffffff}}];
const CIVILS=[];let copGeo;
function buildCivils(){const h=(o)=>CIVILS.push(humanGeo({skin:pick(PEAU),...o}));
  for(const[a,b,c]of[[0x1aa0a0,0xf2b21d,0xffffff],[0x9c2f8a,0x3f8fd0,0xffd24a],[0xd8322f,0x2a1a3a,0xf0c040],[0x3f9e52,0xf6e3b0,0xe0357f],[0xf0c33a,0x8a2f6a,0xffffff],[0x2d5fb0,0xf08a3a,0xbfe6ff],[0xf4a7b9,0x7a2d8f,0xffffff],[0x23232b,0x23232b,0x6a6a7a]])h({kind:'dirac',c1:a,c2:b,c3:c,hat:'shash'});
  for(const[a,b,c,t]of[[0xf6f0e0,0x8a3a2a,0xf0c040,'koufia'],[0x8fc3e0,0x3a6a4a,0xf0e0b0,'koufia'],[0xe9d9b0,0x5a3a8a,0xd0a040,'turban'],[0xffffff,0x2a6a7a,0x8fe0e0,0],[0xd9653b,0x31466a,0xc0d0f0,0]])h({kind:'macawiis',c1:a,c2:b,c3:c,hat:t,beard:rnd()<.6?(rnd()<.4?0xb0481e:0x1a120e):0,gris:rnd()<.25,shawl:rnd()<.5?pick(PEINT):0});
  for(const[a,b,t,c,s]of[[0xd8322f,0x2b3242,0,0,0xffffff],[0x5fb0e5,0x3a3a42,'casquette',0xffffff],[0xf2efe6,0x26365a,0],[0x9ccbea,0x1f3a6a,0],[0xf0b429,0x4a4038,'casquette',0xd8322f]])h({kind:'pantalon',c1:a,c2:b,hat:t,c3:c,stripe:s});
  copGeo=humanGeo({skin:PEAU[1],kind:'pantalon',c1:0x7fb2dc,c2:0x14244a,c3:0x14244a,hat:'casquette',badge:1,long:1})}

/* ---------- Animaux ---------- */
let goatG,camelG;
function buildAnimals(){goatG=[0xf4efe4,0x6a4028,0x2a2320,0xc99763].map(c=>{const b=new Builder();b.sph(0,.62,0,.19,.2,.4,c);b.cyl(0,.82,.38,.07,.11,.34,c,7,.5);b.sph(0,.98,.52,.085,.095,.16,c===0xf4efe4?0x3a2a20:c);for(const q of[-1,1]){b.cyl(q*.05,1.13,.43,.01,.024,.2,0x4a4038,5,-.6);b.rbox(q*.13,.98,.44,.13,.03,.06,c,0,0,q*-.4);for(const z of[-.25,.25])b.cyl(q*.1,.24,z,.035,.028,.5,c,5)}b.cyl(0,.76,-.42,.02,.03,.16,c,5,-.7);b.cyl(0,.85,.58,.012,.03,.13,0x2a2320,5);return b.build()});
  const b=new Builder(),c=0xc4935c;b.sph(0,1.55,0,.44,.48,.95,c);b.sph(0,2.05,-.05,.3,.42,.42,0xb07f4a);b.cyl(0,1.65,1.05,.17,.24,.7,c,8,1.1);b.cyl(0,2.1,1.48,.12,.16,.95,c,8,.25);b.sph(0,2.6,1.72,.14,.15,.32,c);b.sph(0,2.52,1.95,.09,.09,.12,0xa87844);for(const q of[-1,1]){b.sph(q*.11,2.75,1.52,.03,.07,.04,c);for(const z of[-.6,.6]){b.cyl(q*.24,.95,z,.1,.075,.9,c,6);b.cyl(q*.24,.32,z,.06,.055,.6,c,6);b.sph(q*.24,.05,z+.04,.1,.06,.13,0x8a6238)}}b.cyl(0,1.3,-.98,.03,.03,.6,0x8a6238,5,-.15);
  b.rbox(0,2.0,.0,.96,.5,.5,0xc0392b);b.rbox(0,1.75,.0,1.0,.12,.52,0xf0c040);for(const q of[-1,1])b.rbox(q*.5,1.5,0,.16,.5,.7,0xf4f4f0);camelG=b.build()}
const animals=[];
function addAnimal(kind,x,z){const m=new THREE.Mesh(kind==='cabri'?pick(goatG):camelG,M.plain);m.castShadow=true;const s=kind==='cabri'?rr(.85,1.1):rr(.95,1.1);m.scale.setScalar(s);scene.add(m);const a={kind,m,x,z,hx:x,hz:z,h:rnd()*6,t:rnd()*4,v:0,r:kind==='cabri'?.4:1};m.position.set(x,ground(x,z),z);animals.push(a);return a}
function stepAnimals(dt,P){for(const a of animals){const d=hyp(a.x-P.x,a.z-P.z);a.m.visible=d<260;if(d>140&&!a.follow)continue;a.t-=dt;
    if(a.follow){const q=hyp(P.x-a.x,P.z-a.z);a.h+=wrap(Math.atan2(P.x-a.x,P.z-a.z)-a.h)*Math.min(1,dt*5);a.v=q>2.4+a.fi*.9?Math.min(7,q*1.3):0}
    else if(a.t<0){a.t=rr(2,6);a.v=rnd()<.45?0:(a.kind==='cabri'?.8:.9);a.h=hyp(a.x-a.hx,a.z-a.hz)>14?Math.atan2(a.hx-a.x,a.hz-a.z):a.h+rr(-1.4,1.4)}
    if(a.kx){a.x+=a.kx*dt;a.z+=a.kz*dt;a.kx*=1-3*dt;a.kz*=1-3*dt;a.y=Math.max(0,(a.y||0)+a.vy*dt);a.vy-=16*dt;if(!a.y&&hyp(a.kx,a.kz)<.6)a.kx=0}
    a.x+=Math.sin(a.h)*a.v*dt;a.z+=Math.cos(a.h)*a.v*dt;collide(a,a.r);const y=ground(a.x,a.z);if(y<.2&&!a.follow){a.h+=Math.PI;a.x+=Math.sin(a.h);a.z+=Math.cos(a.h)}
    a.m.position.set(a.x,y+(a.y||0)+(a.v?Math.abs(Math.sin(time*9+a.hx))*.04:0),a.z);a.m.rotation.set(0,a.h,a.v?Math.sin(time*9+a.hx)*.03:0)}}

/* ---------- Véhicules ---------- */
const VT={
 taxi:{name:'Taxi',L:4.4,W:1.75,acc:9.5,max:31,turn:2.5,hp:100,wr:.33,shape:'berline'},
 berline:{name:'Berline',L:4.4,W:1.75,acc:10,max:33,turn:2.5,hp:100,wr:.33,shape:'berline'},
 tout:{name:'Tout-terrain',L:4.8,W:1.95,acc:10,max:33,turn:2.3,hp:150,wr:.43,shape:'4x4',off:1},
 police:{name:'Police',L:4.8,W:1.95,acc:12,max:35,turn:2.6,hp:170,wr:.43,shape:'4x4',off:1},
 pickup:{name:'Pick-up',L:5,W:1.85,acc:10,max:32,turn:2.3,hp:130,wr:.4,shape:'pickup',off:1},
 minibus:{name:'Minibus',L:5.2,W:1.95,acc:7.5,max:27,turn:2.1,hp:150,wr:.34,shape:'minibus'},
 bajaj:{name:'Bajaj',L:2.8,W:1.35,acc:7,max:19,turn:3.2,hp:60,wr:.24,shape:'bajaj'},
 camion:{name:'Camion',L:8.6,W:2.5,acc:5,max:24,turn:1.5,hp:320,wr:.52,shape:'camion'}};
const COUL=[0xf2f2ee,0xf2f2ee,0xc9ccce,0xa9232a,0x24508c,0x2a2d32,0xd9c7a0,0x4a7a6a];
function ext(pts,w,b=.06){const s=new THREE.Shape();pts.forEach((p,i)=>s[i?'lineTo':'moveTo'](p[0],p[1]));s.closePath();const g=new THREE.ExtrudeGeometry(s,{depth:w-2*b,bevelEnabled:true,bevelSize:b,bevelThickness:b,bevelSegments:2});g.translate(0,0,-(w-2*b)/2);g.rotateY(-Math.PI/2);return g}
const I4=new THREE.Matrix4();
const wheelG={};function wheel(r){if(!wheelG[r]){const b=new Builder();b.cyl(0,0,0,r,r,.22,0x191919,16,0,Math.PI/2);b.cyl(0,0,0,r*.58,r*.58,.235,0xc3c6c8,10,0,Math.PI/2);b.rbox(0,0,0,.24,r*1.0,.07,0x55585a);b.rbox(0,0,0,.24,.07,r*1.0,0x55585a);wheelG[r]=b.build()}return wheelG[r]}
const carCache={};
function carGeo(t,c){const k=t+c;if(carCache[k])return carCache[k];const V=VT[t],b=new Builder(),W=V.W,G=0x1c2a33,K=0x24262a,w2=W/2,L=V.L/2;let ax;
  const lights=(y,z,zb,yb=y)=>{for(const q of[-1,1]){b.rbox(q*(w2-.27),y,z,.36,.17,.08,0xfffbe6);b.rbox(q*(w2-.2),yb,zb,.24,.2,.08,0xb3201c)}};
  if(V.shape==='berline'){const low=t==='taxi'?0x0c8a4b:c,top=t==='taxi'?0xf7f7f2:c;
    b.geo(ext([[-L+.05,.36],[-L,.8],[-L+.12,.93],[-1.35,.98],[.95,.97],[1.95,.84],[L-.02,.66],[L,.36]],W),I4,low);b.geo(ext([[-1.62,.95],[-1.05,1.42],[.32,1.42],[1.12,.95]],W-.24,.05),I4,G);b.geo(ext([[-1.13,1.38],[-1.0,1.47],[.28,1.47],[.42,1.38]],W-.2,.05),I4,top);
    for(const q of[-1,1]){b.rbox(q*(w2-.13),1.18,-.32,.05,.46,.09,top);b.rbox(q*(w2-.15),1.17,.73,.05,.62,.07,top,-.95);b.rbox(q*(w2-.15),1.17,-1.33,.05,.7,.1,top,.9);b.rbox(q*(w2+.07),1.0,.85,.18,.13,.1,low);b.rbox(q*(w2+.005),.78,-.1,.02,.04,.16,0xdddddd);if(t==='taxi'){b.rbox(q*(w2+.005),.68,-.1,.02,.2,2.6,0xf7f7f2)}}
    if(t==='taxi'){b.rbox(0,1.58,-.35,.62,.17,.2,0xffd23c);b.rbox(0,1.58,-.24,.44,.08,.02,0x17201a)}b.rbox(0,.42,L+.02,W-.1,.17,.1,K);b.rbox(0,.42,-L-.02,W-.1,.17,.1,K);b.rbox(0,.62,L+.01,.85,.13,.06,K);lights(.68,L-.03,-L-.02,.78);ax=1.36}
  if(V.shape==='4x4'){b.geo(ext([[-L+.05,.5],[-L,1.12],[1.0,1.14],[2.25,1.08],[L,1.0],[L,.5]],W),I4,c);b.geo(ext([[-L+.12,1.1],[-L+.22,1.72],[.42,1.72],[.98,1.1]],W-.16,.05),I4,G);b.geo(ext([[-L+.18,1.68],[-L+.24,1.83],[.38,1.83],[.5,1.68]],W-.1,.05),I4,t==='police'?0xf5f7f8:c);
    for(const q of[-1,1]){for(const z of[-.45,-1.55])b.rbox(q*(w2-.08),1.42,z,.05,.62,.12,c);b.rbox(q*(w2-.1),1.4,.74,.05,.72,.08,c,-.7);b.rbox(q*(w2+.09),1.18,.72,.2,.17,.12,K);b.rbox(q*(w2+.03),.56,-.1,.14,.07,1.9,K);if(t==='police'){b.rbox(q*(w2+.008),.85,-.4,.02,.24,3.6,0x1b4fa0);b.rbox(q*(w2+.02),.85,-.1,.02,.13,.9,0xffffff)}}
    if(t==='police'){b.rbox(0,1.93,-.25,1.2,.08,.28,K);b.rbox(.34,2.02,-.25,.5,.15,.26,0x2d6eff);b.rbox(-.34,2.02,-.25,.5,.15,.26,0xe0352f)}else{for(const q of[-1,1])b.rbox(q*.72,1.92,-.8,.05,.06,2.1,K);for(let i=0;i<4;i++)b.rbox(0,1.92,-1.7+i*.6,1.45,.05,.06,K)}
    b.cyl(0,1.12,-L-.13,.36,.36,.2,0x191919,14,Math.PI/2);b.rbox(0,.6,L+.04,W,.22,.14,K);b.rbox(0,.6,-L-.02,W,.2,.1,K);b.rbox(0,.86,L+.02,1,.2,.06,K);lights(.87,L+.02,-L-.01,.95);ax=1.5}
  if(V.shape==='pickup'){b.geo(ext([[-L,.5],[-L,.78],[L-.05,.78],[L,.5]],W),I4,c);b.geo(ext([[-.55,.75],[-.55,1.07],[1.15,1.07],[2.3,1.0],[L,.92],[L,.7]],W),I4,c);b.geo(ext([[-.5,1.05],[-.42,1.62],[.62,1.62],[1.25,1.05]],W-.16,.05),I4,G);b.geo(ext([[-.5,1.58],[-.44,1.72],[.58,1.72],[.7,1.58]],W-.1,.05),I4,c);
    for(const q of[-1,1]){b.rbox(q*(w2-.05),.97,-1.55,.09,.42,1.85,c);b.rbox(q*(w2-.1),1.34,.97,.05,.68,.08,c,-.8);b.rbox(q*(w2-.08),1.33,-.44,.05,.6,.14,c);b.rbox(q*(w2+.08),1.13,.9,.18,.15,.1,K)}b.rbox(0,.97,-L+.04,W-.1,.42,.08,c);for(let i=0;i<5;i++)b.sph(-.45+(i%3)*.45,1.02,-1.9+(i>>1)*.5,.32,.2,.3,i%2?0xe8dcc0:0xd9c79a);b.rbox(0,.55,L+.03,W,.2,.12,K);b.rbox(0,.8,L+.0,.95,.17,.06,K);lights(.82,L+.0,-L-.02,.8);ax=1.52}
  if(V.shape==='minibus'){b.geo(ext([[-L,.4],[-L,1.05],[2.1,1.05],[L-.02,.86],[L,.4]],W),I4,0xf7f6f0);b.geo(ext([[-L+.05,1.0],[-L+.1,1.75],[1.5,1.75],[2.2,1.0]],W-.1,.05),I4,G);b.geo(ext([[-L+.02,1.7],[-L+.1,2.02],[1.32,2.02],[1.62,1.7]],W-.02,.07),I4,0xf7f6f0);
    for(const q of[-1,1]){for(const z of[-2.45,-1.5,-.5,.5])b.rbox(q*(w2-.05),1.38,z,.06,.76,.13,0xf7f6f0);b.rbox(q*(w2-.06),1.38,1.86,.05,.92,.08,0xf7f6f0,-.75);b.rbox(q*(w2+.006),.86,-.2,.02,.16,4.6,c);b.rbox(q*(w2+.006),.68,-.2,.02,.08,4.6,0xf0c040)}b.rbox(0,2.13,-1,1.4,.16,1.7,0x8a5a34);b.rbox(0,2.3,-1.2,1.1,.22,.9,0xc0392b);b.rbox(0,.48,L+.03,W-.05,.2,.1,K);lights(.74,L+.0,-L-.02,.9);ax=1.6}
  if(V.shape==='bajaj'){b.geo(ext([[-1.35,.3],[-1.35,.95],[-.35,.95],[-.25,.42],[.55,.42],[.85,.98],[1.12,.9],[1.3,.3]],W),I4,c);b.geo(ext([[-1.4,1.5],[-1.3,1.68],[.5,1.7],[.85,1.5]],W+.04,.05),I4,0xf0c040);for(const q of[-1,1]){b.rbox(q*.6,1.22,.8,.05,.62,.05,K,-.15);b.rbox(q*.6,1.22,-.45,.05,.6,.05,K);b.rbox(q*.6,1.22,-1.28,.05,.6,.05,K)}b.rbox(0,1.27,.86,1.15,.5,.03,0x4a6a78,-.15);b.rbox(0,.72,-.75,1.1,.16,.5,0x8a2f2a);b.rbox(0,1.2,-1.32,1.15,.5,.04,0x1d1d1d);b.sph(0,.72,1.24,.13,.13,.06,0xfffbe6);ax=.95}
  if(V.shape==='camion'){b.rbox(0,.75,-.4,1.1,.25,7.8,K);b.geo(ext([[2.2,.7],[2.2,2.75],[3.7,2.75],[4.2,1.75],[4.3,.7]],W-.1,.08),I4,c);b.geo(ext([[2.9,1.75],[2.9,2.5],[3.72,2.5],[4.14,1.78]],W-.04,.03),I4,G);b.rbox(0,1.15,-1.15,W,.3,6.2,0x8a5a34);for(const q of[-1,1])for(let i=0;i<3;i++)b.rbox(q*(w2-.06),1.55+i*.42,-1.15,.09,.26,6.2,i%2?0xf0c040:0x1f6fb0);b.rbox(0,1.95,-4.2,W-.1,1.2,.1,0x1f6fb0);b.rbox(0,1.95,1.9,W-.1,1.2,.1,0x1f6fb0);for(let i=0;i<10;i++)b.sph(-.75+(i%3)*.75,2.35,-3.6+Math.floor(i/3)*1.35,.6,.45,.8,i%2?0xd9c79a:0xc9b48a);b.rbox(0,2.95,3,2,.35,.7,0xf0c040);b.rbox(0,.72,4.32,W-.1,.3,.2,K);lights(1.05,4.36,-4.26,1.1);ax=2.7}
  return carCache[k]={g:b.build(),ax}}
const cars=[];
class Car{constructor(type,x,z,h,color){const V=this.V=VT[type];this.type=type;this.color=color??(type==='police'?0xf5f7f8:type==='bajaj'?pick([0x1d5fa0,0xc8322b,0x0a8a4a]):type==='minibus'?pick([0x1d6fc0,0x0a8a4a,0xc8322b]):type==='camion'?pick([0xc8322b,0x1f5f9a,0xe0a020]):type==='tout'?pick([0xf2f2ee,0xf2f2ee,0xd9c7a0,0x4a4e52]):pick(COUL));
    const G=carGeo(type,this.color);this.g=new THREE.Group();const m=this.m=new THREE.Mesh(G.g,M.car);m.castShadow=true;this.g.add(m);this.wh=[];const q=V.W/2-.12;
    for(const[wx,wz]of type==='bajaj'?[[0,G.ax],[-q,-G.ax+.1],[q,-G.ax+.1]]:[[-q,G.ax],[q,G.ax],[-q,-G.ax],[q,-G.ax]]){const w=new THREE.Mesh(wheel(V.wr),M.car);w.position.set(wx,V.wr,wz);w.rotation.order='YXZ';this.g.add(w);this.wh.push(w)}
    this.x=x;this.z=z;this.h=h;this.vx=this.vz=0;this.y=ground(x,z);this.vy=0;this.hp=V.hp;this.st=0;this.spin=0;this.thr=this.in=this.hand=0;this.drv=null;this.pit=this.rol=0;scene.add(this.g);cars.push(this);this.place(0)}
  get spd(){return this.vx*Math.sin(this.h)+this.vz*Math.cos(this.h)}
  remove(){scene.remove(this.g);const i=cars.indexOf(this);if(i>=0)cars.splice(i,1);this.dead=true}
  // thr : -1..1, in : direction -1 (gauche)..1 (droite)
  step(dt,mul=1){const V=this.V,s=Math.sin(this.h),c=Math.cos(this.h);let vf=this.vx*s+this.vz*c,vr=-this.vx*c+this.vz*s;const pav=paved(this.x,this.z),mx=V.max*mul*(pav?1:V.off?.8:.58),br=this.hp<=0;
    let t=br?0:this.thr;if(t>0)vf+=(vf<0?22:V.acc*mul*Math.max(0,1-vf/mx))*t*dt;else if(t<0)vf+=vf>.5?26*t*dt:V.acc*.7*t*dt*Math.max(0,1+vf/9);
    vf-=vf*(.12+(t===0?.35:0)+(vf>mx?.8:0))*dt;if(this.hand)vf-=clamp(vf,-1,1)*9*dt;vr*=Math.exp(-(this.hand?1.3:pav?8:4.5)*dt);
    this.st=lerp(this.st,this.in,Math.min(1,dt*7));this.h-=this.st*V.turn*clamp(vf/7,-1,1)/(1+Math.abs(vf)*.045)*(this.hand?1.45:1)*dt;
    const S=Math.sin(this.h),C=Math.cos(this.h);this.slip=vr;this.vx=vf*S-vr*C;this.vz=vf*C+vr*S;this.x+=this.vx*dt;this.z+=this.vz*dt;
    const lim=HALF-22;this.x=clamp(this.x,-lim,lim);this.z=clamp(this.z,-lim,lim);let imp=0;
    for(const q of[1,-1]){const o=V.L*.29*q,p={x:this.x+S*o,z:this.z+C*o},ox=p.x,oz=p.z,r=collide(p,V.W*.56,this.y);if(r){this.x+=p.x-ox;this.z+=p.z-oz;const vn=this.vx*r.nx+this.vz*r.nz;if(vn<0){imp=Math.max(imp,-vn);this.vx-=vn*1.25*r.nx;this.vz-=vn*1.25*r.nz;this.vx*=.985;this.vz*=.985;const tq=(S*r.nz-C*r.nx)*q;this.h-=tq*Math.min(-vn,8)*.012}}}
    this.spin+=vf*dt/V.wr;this.place(dt);if(imp>4){this.hurt((imp-3)*2.2);if(this===G.car||hyp(this.x-P.x,this.z-P.z)<50)crash(this,imp)}return imp}
  hurt(d){this.hp=Math.max(0,this.hp-d)}
  place(dt){const V=this.V,S=Math.sin(this.h),C=Math.cos(this.h),a=V.L*.33,b=V.W*.42,f=ground(this.x+S*a,this.z+C*a),k=ground(this.x-S*a,this.z-C*a),r=ground(this.x-C*b,this.z+S*b),l=ground(this.x+C*b,this.z-S*b),T=(f+k+l+r)/4;
    if(!dt)this.y=T;else{this.vy-=22*dt;this.y+=this.vy*dt;if(this.y<=T){this.vy=Math.max(0,Math.min((T-this.y)/dt*.35,5));this.y=lerp(this.y,T,Math.min(1,dt*18));if(this.y<T-.3)this.y=T-.3}}
    const u=dt?Math.min(1,dt*10):1;this.pit=lerp(this.pit,-Math.atan2(f-k,2*a),u);this.rol=lerp(this.rol,Math.atan2(l-r,2*b)+clamp((this.slip||0)*.012,-.07,.07),u);
    this.g.position.set(this.x,this.y,this.z);this.g.rotation.set(this.pit,this.h,this.rol,'YXZ');for(let i=0;i<this.wh.length;i++){const w=this.wh[i];w.rotation.x=this.spin;if(i<(this.wh.length===3?1:2))w.rotation.y=-this.st*.45}}}
// Choc entre deux véhicules
function carsCollide(dt){for(let i=0;i<cars.length;i++)for(let j=i+1;j<cars.length;j++){const a=cars[i],b=cars[j];const D=hyp(a.x-b.x,a.z-b.z);if(D>(a.V.L+b.V.L)/2+.5||!D)continue;
    for(const p of[-1,0,1])for(const q of[-1,0,1]){const oa=a.V.L*.31*p,ob=b.V.L*.31*q,ax=a.x+Math.sin(a.h)*oa,az=a.z+Math.cos(a.h)*oa,bx=b.x+Math.sin(b.h)*ob,bz=b.z+Math.cos(b.h)*ob;let nx=ax-bx,nz=az-bz;const d=hyp(nx,nz),R=(a.V.W+b.V.W)*.5;if(d>=R||!d)continue;nx/=d;nz/=d;const e=R-d,ma=a.V.hp,mb=b.V.hp,k=mb/(ma+mb);
      a.x+=nx*e*k;a.z+=nz*e*k;b.x-=nx*e*(1-k);b.z-=nz*e*(1-k);const vn=(a.vx-b.vx)*nx+(a.vz-b.vz)*nz;if(vn<0){const J=-vn*1.2;a.vx+=nx*J*k;a.vz+=nz*J*k;b.vx-=nx*J*(1-k);b.vz-=nz*J*(1-k);b.h+=(nx*Math.cos(b.h)-nz*Math.sin(b.h))*q*J*.02;
        if(-vn>3){a.hurt(-vn*1.6*k);b.hurt(-vn*1.6*(1-k));b.shock=a.shock=1.2;if(a===G.car||b===G.car){const o=a===G.car?b:a;crash(G.car,-vn);G.onRam(o,-vn)}}}}}}
/* Pilotes automatiques */
const lane=2.35;
function nextNode(a,b){const o=b.l.filter(n=>n!==a);if(!o.length)return a;const k=o.filter(n=>{const x1=b.x-a.x,z1=b.z-a.z,x2=n.x-b.x,z2=n.z-b.z;return x1*x2+z1*z2>.8*hyp(x1,z1)*hyp(x2,z2)});return k.length&&rnd()<.55?pick(k):pick(o)}
function drive(c,dt,max){const A=c.a,Bn=c.b;let dx=Bn.x-A.x,dz=Bn.z-A.z,l=hyp(dx,dz)||1;dx/=l;dz/=l;const t=(c.x-A.x)*dx+(c.z-A.z)*dz,ln=Math.min(l,t+5+Math.abs(c.spd)*.45),tx=A.x+dx*ln-dz*lane,tz=A.z+dz*ln+dx*lane;
  if(t>l-6){const n=nextNode(A,Bn);c.a=Bn;c.b=n}
  const e=wrap(Math.atan2(tx-c.x,tz-c.z)-c.h);c.in=clamp(-e*2.4,-1,1);let v=max*(1-Math.min(.62,Math.abs(e)*.9));if(l-t<13&&Bn.l.length>2)v=Math.min(v,max*.62);
  const S=Math.sin(c.h),C=Math.cos(c.h);const see=(x,z,w)=>{const f=(x-c.x)*S+(z-c.z)*C,r=Math.abs(-(x-c.x)*C+(z-c.z)*S);return f>0&&f<c.V.L/2+3+Math.abs(c.spd)*.75&&r<w};let stop=false;
  for(const o of cars)if(o!==c&&see(o.x,o.z,1.9)&&(Math.cos(o.h-c.h)>-.3||Math.abs(o.spd)<1)){stop=true;break}
  if(!stop&&!G.car&&see(P.x,P.z,1.6))stop=true;if(!stop)for(const p of peds)if(!p.down&&see(p.x,p.z,1.3)){stop=true;break}if(!stop)for(const p of animals)if(see(p.x,p.z,1.7)){stop=true;break}
  c.wait=stop?(c.wait||0)+dt:0;if(c.wait>5){stop=false;if(c.wait>6.5)c.wait=0}if(stop&&c.wait>1.5&&c.wait-dt<=1.5&&hyp(c.x-P.x,c.z-P.z)<40)Son.horn(.25,c.type);
  if(stop)v=0;c.thr=c.spd<v?.7:c.spd>v+1.5?-1:0;if(!v&&c.spd<.4)c.thr=0;if(c.shock>0){c.shock-=dt;c.thr=0}}
