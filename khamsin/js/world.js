// Le monde : Djibouti en miniature. x = est, z = sud, 1 unité = 1 mètre.
const HALF=1000,CELL=8,N=2*HALF/CELL+1,H=new Float32Array(N*N);
const curve=(pts,x)=>{if(x<=pts[0][0])return pts[0][1];for(let i=1;i<pts.length;i++)if(x<=pts[i][0]){const a=pts[i-1],b=pts[i];return lerp(a[1],b[1],smooth(0,1,(x-a[0])/(b[0]-a[0])))}return pts[pts.length-1][1]};
const NORD=[[-400,-60],[-300,-170],[-60,-256],[100,-270],[250,-370],[400,-490],[600,-600],[1000,-760]];
const SUD=[[-400,-60],[-300,40],[-150,115],[0,185],[120,235],[250,245],[330,200],[640,195],[1000,235]];
function landDist(x,z){ // >0 : terre ; <0 : mer
  const sea=x<-400?-hyp(x+400,z+60):Math.min(z-curve(NORD,x),curve(SUD,x)-z);
  const qx=Math.abs(x-437)-150,qz=Math.abs(z-60)-175;
  const pen=-(hyp(Math.max(qx,0),Math.max(qz,0))+Math.min(Math.max(qx,qz),0)-25);
  return Math.max(-sea+(noise(x*.03,z*.03)-.5)*12,pen)}
const LAC={x:-600,z:50,r:75};
// Zones aplaties
const FLAT=[[285,-140,620,310,2.4,18],[620,225,960,335,2.6,20],[90,275,285,450,6,45],[-145,190,-15,310,20,45],[20,640,170,770,14,50],[-420,600,-300,720,12,50],
  [-135,-395,45,-268,2.6,14],[290,-625,450,-500,3.2,16],[455,-625,520,-575,9,30],[-220,480,-60,625,9,50],[-760,640,-600,800,7,60]];
function rawH(x,z){const L=landDist(x,z);let h;
  if(L<0)h=Math.max(L*.14,-14);
  else{h=Math.min(L*.09,2.6);const a=smooth(40,330,L),r=1-Math.abs(2*noise(x*.0075+3,z*.0075+8)-1),q=fbm(x*.02,z*.02);
    const r2=1-Math.abs(2*noise(x*.021+13,z*.021+5)-1);h+=a*(r*r*58+q*20+r2*r2*13*(.4+r))+smooth(8,60,L)*q*4;
    h+=smooth(170,60,hyp(x-95,z-705))*smooth(60,95,hyp(x-95,z-705))*34*r;
    const e=Math.max(Math.abs(x),Math.abs(z));h+=smooth(870,990,e)*70*(.5+q)}
  const d=hyp(x-LAC.x,z-LAC.z);h=lerp(d<LAC.r?-1.2:1.6+Math.max(0,d-105)*.08,h,smooth(105,190,d));
  for(const f of FLAT){const o=hyp(Math.max(f[0]-x,0,x-f[2]),Math.max(f[1]-z,0,z-f[3]));if(o<f[5])h=lerp(f[4],h,smooth(0,f[5],o))}
  return h}
function gy(x,z){const u=clamp((x+HALF)/CELL,0,N-1.001),v=clamp((z+HALF)/CELL,0,N-1.001),i=u|0,j=v|0,f=u-i,g=v-j,a=H[j*N+i],b=H[j*N+i+1],c=H[j*N+N+i],d=H[j*N+N+i+1];
  return f+g<1?a+f*(b-a)+g*(c-a):d+(1-f)*(c-d)+(1-g)*(b-d)}

// Réseau routier
const nodes=[],nodeAt=new Map();
function node(x,z,town){const k=Math.round(x)+','+Math.round(z);let n=nodeAt.get(k);if(!n){n={x,z,l:[],town,id:nodes.length};nodes.push(n);nodeAt.set(k,n)}return n}
function link(a,b){if(a!==b&&!a.l.includes(b)){a.l.push(b);b.l.push(a)}}
const RW=9; // largeur de chaussée
const TOWNS=[
 {id:'dj',name:'Djibouti-ville',xs:[340,400,460,520,580],zs:[-110,-60,-10,40,90,140,190,240,290],y:2.4},
 {id:'bal',name:'Balbala',xs:[120,170,220,270],zs:[300,345,390,435],y:6},
 {id:'arta',name:'Arta',xs:[-125,-80,-35],zs:[205,250,295],y:20},
 {id:'ali',name:'Ali Sabieh',xs:[45,95,145],zs:[660,705,750],y:14},
 {id:'dik',name:'Dikhil',xs:[-405,-360,-315],zs:[615,660,705],y:12},
 {id:'tad',name:'Tadjourah',xs:[-120,-70,-20,30],zs:[-380,-335,-290],y:2.6},
 {id:'obo',name:'Obock',xs:[310,360,410],zs:[-605,-560,-515],y:3.2}];
const HIGHWAYS=[
 [[340,290],[300,318],[270,345]],
 [[120,345],[60,350],[0,348],[-60,350]],
 [[-60,350],[-72,325],[-80,295]],
 [[-60,350],[-90,410],[-115,470],[-140,540],[-135,610]],
 [[-135,610],[-60,640],[-10,672],[45,705]],
 [[-135,610],[-210,640],[-315,660]],
 [[-405,660],[-480,690],[-560,700],[-650,712]],
 [[-60,350],[-140,335],[-230,275],[-320,190],[-410,110],[-470,40],[-490,-40],[-460,-120],[-380,-210],[-280,-290],[-190,-335],[-120,-335]],
 [[30,-335],[100,-345],[190,-420],[250,-500],[310,-560]],
 [[410,-560],[450,-585],[480,-600]],
 [[580,290],[640,282],[720,282]]];

// Fragments de géométrie par matériau et par secteur
const buckets=new Map();
function B(m,x,z){const k=m+'|'+Math.floor(x/160)+'|'+Math.floor(z/160);let b=buckets.get(k);if(!b){b=new Builder();b.m=m;buckets.set(k,b)}return b}
// Collisions
const grid=new Map(),GC=16,mapBoxes=[];
function put(o,x0,z0,x1,z1){for(let i=Math.floor(x0/GC);i<=Math.floor(x1/GC);i++)for(let j=Math.floor(z0/GC);j<=Math.floor(z1/GC);j++){const k=i*10000+j;let a=grid.get(k);if(!a)grid.set(k,a=[]);a.push(o)}}
function solid(x,z,w,d,top,map){const o={x0:x-w/2,x1:x+w/2,z0:z-d/2,z1:z+d/2,top};put(o,o.x0-2,o.z0-2,o.x1+2,o.z1+2);if(map)mapBoxes.push([o,map])}
function post(x,z,r){const o={x,z,r,top:99};put(o,x-r-2,z-r-2,x+r+2,z+r+2)}
const slabs=new Map();
const slabY=(x,z)=>{const a=slabs.get((x>>5)*10000+(z>>5));if(a)for(const s of a)if(x>s[0]&&x<s[2]&&z>s[1]&&z<s[3])return s[4];return 0};
function slab(x0,z0,x1,z1,y,hex,h=.16){B('sol',(x0+x1)/2,(z0+z1)/2).box((x0+x1)/2,y-.6,(z0+z1)/2,x1-x0,.6+h,z1-z0,hex);const s=[x0,z0,x1,z1,h];
  for(let i=x0>>5;i<=x1>>5;i++)for(let j=z0>>5;j<=z1>>5;j++){const k=i*10000+j;if(!slabs.has(k))slabs.set(k,[]);slabs.get(k).push(s)}}
const ground=(x,z)=>gy(x,z)+slabY(x,z);
// Repousse un cercle hors des obstacles ; renvoie la normale ou null
const hit={nx:0,nz:0,d:0};
function collide(p,r,y=0){let any=null;const a=grid.get(Math.floor(p.x/GC)*10000+Math.floor(p.z/GC));if(!a)return null;
  for(const o of a){if(o.top<y+.4)continue;let dx,dz,d;
    if(o.r){dx=p.x-o.x;dz=p.z-o.z;d=hyp(dx,dz);if(d>=r+o.r||!d)continue;const q=r+o.r-d;dx/=d;dz/=d;p.x+=dx*q;p.z+=dz*q;hit.d=q}
    else{const cx=clamp(p.x,o.x0,o.x1),cz=clamp(p.z,o.z0,o.z1);dx=p.x-cx;dz=p.z-cz;d=hyp(dx,dz);
      if(d>=r)continue;
      if(d<1e-4){const l=p.x-o.x0,R=o.x1-p.x,t=p.z-o.z0,b=o.z1-p.z,m=Math.min(l,R,t,b);dx=m===l?-1:m===R?1:0;dz=dx?0:m===t?-1:1;p.x+=dx*(m+r);p.z+=dz*(m+r);hit.d=m+r}
      else{dx/=d;dz/=d;p.x+=dx*(r-d);p.z+=dz*(r-d);hit.d=r-d}}
    hit.nx=dx;hit.nz=dz;any=hit}
  return any}
function blocked(x,y,z){const a=grid.get(Math.floor(x/GC)*10000+Math.floor(z/GC));if(a)for(const o of a)if(!o.r&&o.top>y&&x>o.x0-.3&&x<o.x1+.3&&z>o.z0-.3&&z<o.z1+.3)return true;return false}

/* ---------- Architecture ---------- */
const PEINT=[0x5fa39c,0x5d93bd,0xd9b266,0xd19a94,0x76a078,0xeadbb8,0xc07c5a,0x9cc2d0,0xe6dfcc,0xe0cfa8,0xdba56e,0x79ada0,0xd8d0bd];
const BOIS=[0x2f6f62,0x3f8fc4,0x6e4630,0x3a7a52,0x86402f,0x3a78b4,0x4f9fd0];
const COLON=[0xf4ecdc,0xeadbb6,0xe6cc98,0xf6f1e6,0xdcbf90,0xead4bf,0xe3e4dc];
const OCRE=[0xc99763,0xd8ad78,0xb77f52,0xe3c79b,0xcf8c5e,0xead9b8];
const vine=[0xd62f7f,0xe2498f,0xc22a9a];
function sign(x,y,z,s,w,h,k){const u0=k%2*.5+.004,u1=u0+.492,v1=1-(k>>1)*.125-.004,v0=v1-.117;const b=B('sign',x,z),l=[1,1,1];
  if(s>0)b.quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],[0,0,1],l,l,[u0,v0,u1,v0,u1,v1,u0,v1]);
  else b.quad([x+w/2,y,z],[x-w/2,y,z],[x-w/2,y+h,z],[x+w/2,y+h,z],[0,0,-1],l,l,[u0,v0,u1,v0,u1,v1,u0,v1])}
// Façade : (u = décalage le long de la rue, off = avancée vers la rue)
function facade(cx,zf,s){return{b:(m,u,y,off,w,h,d,c,o)=>B(m,cx,zf).box(cx+u,y,zf+s*(off-d/2),w,h,d,c,o),
  win(u,y,w,h,c,shut=true){B(rnd()<.6?'lit':'glass',cx,zf).box(cx+u,y,zf,w,h,.1,0x27343c);this.b('plain',u,y-.12,.16,w+.3,.12,.22,c);this.b('plain',u,y+h,.1,w+.3,.12,.16,c);
    if(shut){this.b('bois',u-w*.72,y,.12,w*.42,h,.08,c);this.b('bois',u+w*.72,y,.12,w*.42,h,.08,c)}else this.b('plain',u,y,.09,.07,h,.05,c)},
  door(u,y,w,h,c){this.b('plain',u,y,.08,w+.24,h+.12,.1,0xf4ead6);for(const q of[-1,1]){this.b('plain',u+q*w*.25,y,.13,w*.48,h,.1,c);for(const[a,k]of[[.08,.36],[.52,.4]])this.b('bois',u+q*w*.25,y+h*a,.15,w*.32,h*k,.04,c)}this.b('plain',u+w*.07,y+h*.48,.19,.05,.12,.05,0x8a7a50)}}}
function sides(cx,cz,w,d,y,floors,c,fh=3.3){for(const q of[-1,1])for(let f=0;f<floors;f++)for(let k=-1;k<=1;k+=2){const b=B(rnd()<.5?'lit':'glass',cx,cz);b.box(cx+q*w/2,y+f*fh+1.2,cz+k*d*.24,.1,1.3,1,0x27343c);B('plain',cx,cz).box(cx+q*w/2,y+f*fh+2.5,cz+k*d*.24,.22,.12,1.25,c)}}
function tank(x,y,z){const b=B('plain',x,z);if(rnd()<.6)b.cyl(x,y+.75,z,.62,.62,1.3,rnd()<.5?0x1f2a30:0x2f6fae,10);else{b.cyl(x,y+.5,z,.45,.45,.9,0xd9d9d4,9);b.cyl(x+.9,y+1.1,z,.5,.5,.05,0xe6e6e6,10,.7)}}
function ac(x,y,z){B('plain',x,z).box(x,y,z,.8,.55,.35,0xdadad2)}

function colonial(cx,zf,s,w,d,y,floors=rnd()<.6?2:3){const c=pick(COLON),t=pick(BOIS),fh=3.9,h=floors*fh,cz=zf-s*d/2,F=facade(cx,zf,s);
  // rez-de-chaussée en retrait derrière les arcades
  B('plaster',cx,cz).box(cx,y,cz-s*1.3,w,fh,d-2.6,c,{dust:1});B('plaster',cx,cz).box(cx,y+fh,cz,w,h-fh,d,c,{under:1});
  const n=Math.max(2,Math.round(w/3.2)),aw=w/n;
  for(let i=0;i<n;i++){const u=-w/2+aw*(i+.5);B('plaster',cx,cz).geo(archG,mat4(cx+u,y,zf-s*.18,0,0,0,aw/3,fh/3.6,1),c);
    F.b('plain',u,y+.0,-2.5,aw*.62,2.6,.12,i%2?t:0x3a2a20);
    for(let f=1;f<floors;f++)F.win(u,y+f*fh+.75,1.05,2,t)}
  for(let f=1;f<floors;f++){F.b('plaster',0,y+f*fh-.12,.18,w+.2,.24,.3,0xfffaf0)}
  if(rnd()<.6){const bw=aw*(n>3?2.6:1.8),by=y+fh;F.b('plain',0,by,1.25,bw,.16,1.25,t,{under:1});F.b('plain',0,by+.95,1.25,bw,.1,.1,t);for(let k=0;k<=10;k++)F.b('plain',-bw/2+k*bw/10,by,1.22,.06,1,.06,t);F.b('plain',0,by+2.9,1.35,bw+.3,.12,1.45,t,{under:1});for(const q of[-1,1])F.b('plain',q*bw/2,by,1.22,.12,2.9,.12,t)}
  F.b('plaster',0,y+h,.22,w+.3,.35,.5,0xfffaf0);const p=B('plaster',cx,cz);p.box(cx,y+h,zf-s*.15,w,1,.3,c);p.box(cx,y+h,zf-s*(d-.15),w,1,.3,c);p.box(cx-w/2+.15,y+h,cz,.3,1,d,c);p.box(cx+w/2-.15,y+h,cz,.3,1,d,c);
  for(let k=0;k<n;k++)F.b('plaster',-w/2+aw*(k+.5),y+h+1,0,aw*.5,.35,.3,c);
  if(rnd()<.8)sign(cx,y+fh-.55,zf+s*.4,s,Math.min(w*.7,6),1.1,Math.floor(rnd()*16));
  sides(cx,cz,w,d,y+fh,floors-1,t,fh);tank(cx+rr(-w/4,w/4),y+h,cz);solid(cx,cz,w,d,y+h,0xe9d9b0)}

function quartier(cx,zf,s,w,d,y){const two=rnd()<.28,h=two?6:rr(3,3.6),c=pick(PEINT),t=pick(BOIS),m=rnd()<.55?'tole':'plaster',cz=zf-s*d/2,F=facade(cx,zf,s);
  B(m,cx,cz).box(cx,y,cz,w,h,d,c,{dust:1});
  if(m==='plaster')F.b('plaster',0,y,.05,w+.06,.8,.1,t); // soubassement peint
  // toit de tôle débordant
  B('tole',cx,cz).geo(cubeG,mat4(cx,y+h+.15,cz+s*.25,s*.045,0,0,w+.5,.12,d+1.1),pick([0xa9a59c,0x9a6a48,0xb8b4ab,0x8a8f90]));
  const k=rnd()<.5?1:-1;F.door(k*w*.25,y+.02,1.05,2.2,t);F.win(-k*w*.2,y+1.05,1,1.1,t);
  if(two){F.b('plain',0,y+3,1.1,w,.14,1.1,t,{under:1});for(let i=0;i<=6;i++)F.b('plain',-w/2+.05+i*(w-.1)/6,y+3.1,1.08,.06,.9,.06,t);F.b('plain',0,y+3.95,1.1,w,.08,.08,t);F.win(-w*.24,y+3.9,1,1.3,t);F.win(w*.24,y+3.9,1,1.3,t)}
  else if(rnd()<.45){const a=pick([0xd8322f,0x1d6fc0,0x0a8a4a,0xf0b429]);B('tole',cx,cz).geo(cubeG,mat4(cx,y+2.75,zf+s*.8,s*.25,0,0,w*.9,.06,1.8),a);for(const q of[-1,1])B('plain',cx,cz).box(cx+q*w*.42,y,zf+s*1.55,.07,2.55,.07,0x6b4a30);
    sign(cx,y+2.95,zf+s*.35,s,Math.min(w*.85,4.6),.75,Math.floor(rnd()*16));
    for(let i=0;i<3;i++)B('plain',cx,cz).box(cx+rr(-w*.35,w*.35),y,zf+s*.55,.5,.45,.45,pick([0xe5392f,0x2f7fd0,0xf0c040,0x8a5a34]))}
  if(rnd()<.5)tank(cx+rr(-w*.2,w*.2),y+h+.2,cz);
  if(rnd()<.3){const b=B('plain',cx,cz);b.box(cx,y+h-.4,zf+s*.6,w*.9,.03,.03,0x333333);for(let i=0;i<4;i++)b.box(cx-w*.35+i*w*.22,y+h-1.15,zf+s*.6,w*.15,.75,.04,pick(PEINT))}
  solid(cx,cz,w,d,y+h,c)}
function tolerie(cx,zf,s,w,d,y){const h=rr(2.4,3),cz=zf-s*d/2,c=pick([0xb7afa2,0x8fa6ad,0xa87b55,0x6fa7b8,0xc9b48c,0x7fb08c,0xd0a050,0x5f94c4]),F=facade(cx,zf,s);
  B(rnd()<.7?'tole':'plaster',cx,cz).box(cx,y,cz,w,h,d,c,{dust:1});F.b('tole',rr(-w*.3,w*.3),y+.4,.05,w*.35,h*.6,.06,pick(PEINT));
  F.door(w*.22,y,.95,2,pick(BOIS));F.win(-w*.22,y+1,.7,.7,pick(BOIS),false);
  B('tole',cx,cz).geo(cubeG,mat4(cx,y+h+.12,cz,s*.05,0,rr(-.03,.03),w+.6,.1,d+.8),pick([0x9c7a5c,0xa9a59c,0x86888a]));for(let i=0;i<4;i++)B('plain',cx,cz).box(cx+rr(-w*.4,w*.4),y+h+.2,cz+rr(-d*.35,d*.35),.45,.25,.35,0x77675a);
  if(rnd()<.4)tank(cx,y+h+.15,cz);solid(cx,cz,w,d,y+h,c)}
function villa(cx,zf,s,w,d,y){const c=pick([0xfdfbf4,0xf7eedb,0xf3e3cf,0xeef4f4]),t=pick(BOIS),z2=zf-s*4,D=d-6,cz=z2-s*D/2,W=w-3.5,F=facade(cx,z2,s),G=facade(cx,zf,s),wl=0xf3e8d2;
  B('plaster',cx,cz).box(cx,y,cz,W,6.8,D,c,{dust:1});B('plaster',cx,cz).box(cx,y+6.8,cz,W+.7,.4,D+.7,0xffffff,{under:1});
  const n=Math.max(2,Math.round(W/3.4)),aw=W/n;for(let i=0;i<n;i++){const u=-W/2+aw*(i+.5);B('plaster',cx,cz).geo(archG,mat4(cx+u,y,z2+s*1.8,0,0,0,aw/3,.95,1),c);F.win(u,y+4.2,1.2,1.5,t);F.win(u,y+.6,1.1,1.8,t,false)}
  F.b('plaster',0,y+3.42,2,W,.25,2.05,0xffffff,{under:1});for(let i=0;i<=n*3;i++)F.b('plaster',-W/2+.1+i*(W-.2)/(n*3),y+3.65,1.9,.12,.8,.12,0xffffff);F.b('plaster',0,y+4.4,1.9,W,.12,.18,0xffffff);
  // mur de clôture, portail, bougainvillier
  for(const q of[-1,1]){G.b('plaster',q*(w/4+.9),y,0,w/2-1.8,1.7,.25,wl,{dust:1});solid(cx+q*(w/4+.9),zf-s*.12,w/2-1.8,.3,y+1.7);B('plain',cx,cz).box(cx+q*1.75,y,zf-s*.12,.35,2.2,.35,0xffffff)}
  const v=pick(vine);for(let i=0;i<7;i++)B('plain',cx,cz).sph(cx-w/2+1+i*.65,y+1.5+rr(-.2,.3),zf+rr(-.2,.3),.6,.5,.45,i%3?v:0x3f7a34);
  sides(cx,cz,W,D,y,2,t);tank(cx,y+7.2,cz);ac(cx+W/2+.2,y+4.4,cz);solid(cx,cz,W,D,y+7,0xf3ecd8);if(rnd()<.8)palms.push([cx+rr(-w*.35,w*.35),y,zf-s*1.8,rr(.7,1)])}
function tour(cx,zf,s,w,d,y,f=Math.floor(rr(6,10))){const cz=zf-s*d/2,h=f*3.4+1,c=pick([0xf2efe6,0xe8dcc6,0xd8e2e6]),F=facade(cx,zf,s);B('plaster',cx,cz).box(cx,y,cz,w,h,d,c);
  for(let i=1;i<f;i++)for(const q of[0,1]){const z=q?zf:zf-s*d;for(let k=0;k<4;k++)B(rnd()<.5?'lit':'glass',cx,cz).box(cx-w/2+w*(k+.5)/4,y+i*3.4+.8,z,w/4-.5,1.9,.12,0x2f6e8c);B('plain',cx,cz).box(cx,y+i*3.4+.55,z,w+.1,.14,.4,0xffffff)}
  for(let i=1;i<f;i++)for(const q of[-1,1])B('plain',cx,cz).box(cx+q*w/2,y+i*3.4+.8,cz,.12,1.9,d*.7,0x2f6e8c);
  for(let k=0;k<4;k++)B('plaster',cx,cz).geo(archG,mat4(cx-w/2+w*(k+.5)/4,y,zf+s*.1,0,0,0,w/12,1,1),0xffffff);F.b('plain',0,y+h,.1,w*.5,1.6,.3,0x5fb0e5);solid(cx,cz,w,d,y+h,0xb9cdd6)}
// Immeuble d'habitation : balcons filants, claustras, climatiseurs, linge
function immeuble(cx,zf,s,w,d,y){const f=Math.floor(rr(3,5.4)),fh=3.25,h=f*fh,c=pick(COLON),t=pick(BOIS),cz=zf-s*d/2,F=facade(cx,zf,s),n=Math.max(3,Math.round(w/4)),aw=w/n,dk=0xcdbf9f;
  B('plaster',cx,cz).box(cx,y,cz,w,h,d,c,{dust:1});B('plaster',cx,cz).box(cx,y+h,cz,w+.3,.7,d+.3,c);
  for(let k=0;k<n;k++){const u=-w/2+aw*(k+.5);if(k%3===1){F.b('claustra',u,y+fh,.12,aw*.62,h-fh-.3,.16,0xffffff)}
    if(rnd()<.6){F.b('tole',u,y+.1,.06,aw*.7,2.6,.1,pick([0x5d93bd,0x7a8a86,0x4f7f68,0xa08a6a]));if(rnd()<.7)sign(cx+u*s*s,y+2.75,zf+s*.16,s,Math.min(aw*.9,4.4),.62,Math.floor(rnd()*16))}else F.door(u,y,1.1,2.3,t)}
  for(let i=1;i<f;i++){const Y=y+i*fh;F.b('plaster',0,Y-.12,1.15,w,.16,1.2,dk,{under:1});for(let k=0;k<n;k++){if(k%3===1)continue;const u=-w/2+aw*(k+.5);if(rnd()<.5)F.b('plaster',u,Y,1.13,aw*.94,.95,.1,c);else{for(let q=0;q<8;q++)F.b('plain',u-aw*.44+q*aw*.126,Y,1.1,.04,.92,.04,t);F.b('plain',u,Y+.9,1.11,aw*.94,.06,.06,t)}
      F.door(u-aw*.18,Y+.04,.95,2.15,t);F.win(u+aw*.24,Y+1,.8,1.1,t,false);if(rnd()<.45)ac(cx+u+aw*.1,Y+2.45,zf+s*.2);if(rnd()<.3)for(let q=0;q<3;q++)F.b('plain',u-aw*.3+q*.62,Y+.12,1.19,.5,.8,.03,pick(PEINT))}}
  sides(cx,cz,w,d,y,f,dk,fh);for(let k=0;k<3;k++)tank(cx+rr(-w*.4,w*.4),y+h+.6,cz+rr(-d*.3,d*.3));B('plaster',cx,cz).box(cx+w*.2,y+h+.6,cz,3.2,2.2,3.4,c);solid(cx,cz,w,d,y+h,c)}
// Vieilles maisons de Tadjourah : chaux écaillée, arcades, portes bleues, bandes peintes, pergola de perches
const BLEU=[0x4d9fd2,0x3f8ec6,0x66b0d8,0x5fb3bd];
function pergola(cx,zf,s,w,y){const c=0x8d7355,b=B('mat',cx,zf),n=Math.max(2,Math.round(w/2.6));for(let k=0;k<=n;k++){const x=cx-w/2+k*w/n;b.cyl(x,y+1.32,zf+s*2.1,.045,.06,2.65,c,6,rr(-.05,.05),rr(-.05,.05));b.cyl(x,y+2.72,zf+s*1.15,.035,.04,2.5,c,5,Math.PI/2+rr(-.03,.03))}for(let k=0;k<4;k++)b.cyl(cx,y+2.8,zf+s*(.35+k*.58),.03,.035,w+.5,c,5,0,Math.PI/2+rr(-.015,.015));if(rnd()<.6)B('tole',cx,zf).box(cx+rr(-w*.2,w*.2),y+2.86,zf+s*1.2,w*.5,.04,1.7,0xb8a98c,{under:1})}
function tadj(cx,zf,s,w,d,y){const h=rr(3.7,4.3),c=pick([0xf4eee2,0xefe6d4,0xf8f4ea]),t=pick(BLEU),cz=zf-s*d/2,F=facade(cx,zf,s),n=Math.max(3,Math.round(w/2.7)),aw=w/n;
  B('plaster',cx,cz).box(cx,y,cz-s*.5,w,h,d-1,c,{dust:1});for(let k=0;k<n;k++){const u=-w/2+aw*(k+.5);B('plaster',cx,cz).geo(archG,mat4(cx+u,y,zf-s*.2,0,0,0,aw/3,h/3.6,1.1),c);
    if(k%3===1||rnd()<.35){F.b('plain',u,y,-.42,aw*.62,2.5,.1,t);for(const q of[-1,1])for(const[a,l]of[[.15,1],[1.35,.95]])F.b('bois',u+q*aw*.15,y+a,-.39,aw*.23,l,.05,t)}else F.b('bois',u,y+.95,-.4,aw*.58,1.5,.1,t);F.b('claustra',u,y+2.55,-.4,aw*.5,.55,.1,0xffffff)}
  F.b('plaster',0,y+h,.08,w+.1,.28,d,c);for(let k=0;k<n*2;k++)F.b('plaster',-w/2+(k+.5)*w/n/2,y+h+.28,.05,w/n/3.4,.26,.3,c);if(rnd()<.55)pergola(cx,zf,s,w*.8,y);solid(cx,cz,w,d,y+h,0xf2ecdc)}
function magasin(cx,zf,s,w,d,y){const h=rr(3.3,3.8),c=pick([0xf0e7d6,0xe9dcc4,0xf6f1e6]),t=pick(BLEU),cz=zf-s*d/2,F=facade(cx,zf,s);B('plaster',cx,cz).box(cx,y,cz,w,h,d,c,{dust:1});
  for(const[a,k]of[[h-.62,.42],[1.75,.3],[1.05,.14],[.82,.08]])B('plaster',cx,cz).box(cx,y+a,cz,w+.04,k,d+.04,t);F.b('plaster',0,y+h,.1,w+.2,.16,d+.2,c);
  const n=Math.max(2,Math.round(w/3.6));for(let k=0;k<n;k++){const u=-w/2+w*(k+.5)/n;F.door(u-.55,y,1.15,2.35,t);F.b('plain',u+.95,y+1.12,.1,1,1.15,.14,0xe9e0cf);F.b('bois',u+.95,y+1.18,.13,.88,1.02,.08,t)}
  sign(cx-w*.12,y+h-.66,zf+s*.06,s,Math.min(w*.5,4),.5,Math.floor(rnd()*16));if(rnd()<.45)pergola(cx,zf,s,w*.85,y);if(rnd()<.4)tank(cx,y+h+.1,cz);solid(cx,cz,w,d,y+h,c)}
// Objets de rue
function bazar(x,y,z){const b=B('mat',x,z),k=rnd();if(k<.34){const n=2+Math.floor(rnd()*4);for(let i=0;i<n;i++){const X=x+i*.33,Z=z+rr(-.12,.12),c=rnd()<.8?0xe8b41e:0x3f7fb8;b.rbox(X,y+.2,Z,.24,.38,.17,c,0,rr(-.4,.4));b.rbox(X,y+.42,Z,.12,.05,.05,c);b.cyl(X+.07,y+.42,Z,.025,.025,.07,0x222222,6)}}
  else if(k<.52){const c=pick([0x3f6f9f,0x7a4a30,0x54705a]);b.cyl(x,y+.44,z,.29,.29,.88,c,16);for(const h of[.02,.3,.58,.86])b.cyl(x,y+h,z,.305,.305,.035,c,16);post(x,z,.3)}
  else if(k<.66){for(let i=0;i<1+rnd()*3;i++)b.geo(new THREE.TorusGeometry(.25,.1,8,16),mat4(x+rr(-.04,.04),y+.1+i*.19,z,Math.PI/2),0x1f1d1c)}
  else if(k<.84){for(let i=0;i<2;i++){const X=x+i*.8,c=pick([0xf2f0ea,0x4f86b4,0xb4433a]),a=rr(-.5,.5);b.rbox(X,y+.42,z,.42,.035,.42,c,0,a);b.rbox(X-Math.sin(a)*.2,y+.66,z-Math.cos(a)*.2,.42,.46,.03,c,-.15,a);for(const q of[-1,1])for(const e of[-1,1])b.rbox(X+q*.17,y+.21,z+e*.17,.035,.42,.035,c)}}
  else{for(let i=0;i<4;i++)tube(b,[[x-.34+(i%2)*.1,y+.1+(i>>1)*.18,z+(i%2)*.36-.18,.05,.05],[x-.22,y+.12+(i>>1)*.18,z+(i%2)*.36-.18,.19,.11],[x+.24,y+.12+(i>>1)*.18,z+(i%2)*.36-.18,.19,.11],[x+.36,y+.1+(i>>1)*.18,z+(i%2)*.36-.18,.04,.05]],i%2?0xe0d3b4:0xcdbb92,9)}}
function poteaux(T,x0,x1,z0,z1,y,j){for(const x of[x0+.5,x1-.5]){const b=B('mat',x,z0);b.cyl(x,y+4,z0+.5,.09,.15,8,0x6b5644,8,rr(-.02,.02),rr(-.02,.02));b.box(x,y+7.3,z0+.5,.1,.1,1.5,0x5a4838);for(const q of[-.6,0,.6])b.cyl(x,y+7.46,z0+.5+q,.035,.045,.13,0xe6e2d8,6);post(x,z0+.5,.2)}
  const W=(a,b,s)=>{for(let k=0;k<8;k++)for(const e of[k,k+1]){const t=e/8;fils.push(lerp(a[0],b[0],t),lerp(a[1],b[1],t)-Math.sin(t*Math.PI)*s,lerp(a[2],b[2],t))}};
  for(const q of[-.6,0,.6]){W([x0+.5,y+7.5,z0+.5+q],[x1-.5,y+7.5,z0+.5+q],.8);if(x1+RW<T.xs[T.xs.length-1])W([x1-.5,y+7.5,z0+.5+q],[x1+RW+.5,y+7.5,z0+.5+q],.2)}for(let k=0;k<3;k++){const x=rr(x0+6,x1-6);W([lerp(x0,x1,.5),y+6.8,z0+.5],[x,y+3.6,z0+2.4],.5)}}
function barque(x,z,r,sink){const y=sink!==undefined?sink:Math.max(gy(x,z),0)+.05,c=Math.cos(r),s=Math.sin(r),b=B('mat',x,z),w=pick([0xf2f4ee,0xeef3f0]),t=pick([0x3fb3ad,0x3f8fc0,0x57b89a]),L=3.6,S=[];for(let k=0;k<=9;k++){const u=k/9*2-1,hw=.78*Math.pow(1-Math.pow(Math.max(0,u),2.6),.6)*(u<0?.93+.07*(1+u):1)+.02,sh=.95+.45*Math.pow(Math.max(0,u),2);S.push([u*L+(u>0?u*.3:0),hw,sh])}
  const P=(a,k,h)=>{const[l,hw,sh]=S[a],n=[0,.55,.86,.93,1][h],yy=[.02,.32,.6,.78,1][h];return[x+s*l+c*k*hw*n,y+yy*sh+(h?0:Math.pow(Math.max(0,a/9*2-1),3)*.3),z+c*l-s*k*hw*n]};
  const cw=rgb(w),ct=rgb(t),ci=rgb(0xd5d9cc);for(let a=0;a<9;a++)for(const k of[-1,1])for(let h=0;h<4;h++){const A=P(a,k,h),Bb=P(a+1,k,h),C=P(a+1,k,h+1),D=P(a,k,h+1),n=[c*k*.85,h?.1:-.5,-s*k*.85],q=h===1||h===3?ct:cw;const f=k>0?[Bb,A,D,C]:[A,Bb,C,D];b.quad(...f,n,q,q,[0,0,1,0,1,1,0,1]);if(h)b.quad(f[1],f[0],f[3],f[2],[-n[0],.3,-n[2]],ci,ci,[0,0,1,0,1,1,0,1])}
  for(let a=0;a<9;a++)b.quad(P(a,-1,1),P(a,1,1),P(a+1,1,1),P(a+1,-1,1),[0,1,0],ci,ci,[0,0,1,0,1,1,0,1]);b.quad(P(0,1,0),P(0,-1,0),P(0,-1,4),P(0,1,4),[-s,0,-c],cw,cw,[0,0,1,0,1,1,0,1]);for(const l of[-2,-.6,.9])b.rbox(x+s*l,y+.72,z+c*l,1.35,.05,.28,t,0,r);b.rbox(x-s*3.75,y+.9,z-c*3.75,.3,.55,.34,0x23272b,0,r);b.rbox(x-s*3.8,y+.35,z-c*3.8,.1,.7,.14,0x23272b,0,r);post(x+s*1.8,z+c*1.8,.8);post(x-s*1.8,z-c*1.8,.8);post(x,z,.8)}
// Monument imaginé pour le jeu : dromadaire de bronze sur socle de granit rose
function monumentChameau(x,y,z){const p=B('sol',x,z);p.box(x,y,z,5.2,.45,3.6,0xa88578);p.box(x,y+.45,z,4.4,2.5,2.6,0xb08a7c);p.box(x,y+2.95,z,4.8,.28,3,0xa88578);const b=new Builder();chameau(b,0,0,0,1.35,0x5a4c36);const g=b.build();g.rotateY(Math.PI/2);const q=B('car',x,z);q.geo(g,mat4(x,y+3.2,z),0x5a4c36)}
function ocre(cx,zf,s,w,d,y,pal=OCRE){const h=rr(3,3.8),c=pick(pal),t=pick(BOIS),cz=zf-s*d/2,F=facade(cx,zf,s),two=rnd()<.2;
  B('plaster',cx,cz).box(cx,y,cz,w,two?h+3:h,d,c,{dust:1});const H1=y+(two?h+3:h);for(const q of[-1,1])B('plaster',cx,cz).box(cx+q*(w/2-.15),H1,cz,.3,.5,d,c);B('plaster',cx,cz).box(cx,H1,zf-s*.15,w,.5,.3,c);
  F.b('plaster',0,H1+.35,.06,w+.1,.18,.14,pal===OCRE?0xfff3d8:0x3f8fd0);F.door(-w*.2,y,1.1,2.2,t);F.win(w*.22,y+1.1,.9,1.1,t);if(two)F.win(0,y+h+.8,1,1.3,t);
  for(let i=0;i<3;i++)B('plain',cx,cz).cyl(cx-w*.3+i*w*.3,H1-.3,zf+s*.2,.08,.08,.6,0x6b4a30,6,Math.PI/2);
  if(rnd()<.35)sign(cx,y+2.6,zf+s*.14,s,Math.min(w*.7,4),.65,Math.floor(rnd()*16));if(rnd()<.5)tank(cx,H1,cz);solid(cx,cz,w,d,H1,c)}
function mosque(x,z,y,k=1,green=0x0a8a4a){const b=B('plaster',x,z),W=0xfdfcf6,w=20*k,d=16*k;b.box(x,y,z,w,6*k,d,W,{dust:1});b.box(x,y+6*k,z,w+.8,.5,d+.8,W,{under:1});
  const n=5;for(let i=0;i<n;i++)for(const q of[-1,1]){b.geo(archG,mat4(x-w/2+w*(i+.5)/n,y,z+q*(d/2+1.2),0,0,0,w/n/3,1.45*k,1),W);B('lit',x,z).box(x-w/2+w*(i+.5)/n,y+1,z+q*d/2,1.4*k,2.8*k,.12,green)}
  for(const q of[-1,1])b.box(x,y+5.1*k,z+q*(d/2+.6),w,.3,1.6,W,{under:1});
  for(let i=0;i<=12;i++)for(const q of[-1,1])b.geo(cylG(0,.5*k,1.1*k,4),mat4(x-w/2+i*w/12,y+7*k,z+q*d/2,0,Math.PI/4),W);
  b.cyl(x,y+7.3*k,z,4.4*k,4.4*k,2*k,W,16);B('plain',x,z).sph(x,y+8.2*k,z,4.5*k,4.3*k,4.5*k,green,true);B('plain',x,z).cyl(x,y+13*k,z,.05,.12,1.6*k,0xf0c040,6);
  // minaret trapu à étages, à la manière de la mosquée Hamoudi
  const mx=x-w/2+2*k,mz=z+d/2-1*k;b.box(mx,y,mz,4.6*k,9*k,4.6*k,W);b.box(mx,y+9*k,mz,5.6*k,.5*k,5.6*k,W,{under:1});b.cyl(mx,y+13*k,mz,1.7*k,2*k,7*k,W,8);b.cyl(mx,y+16.7*k,mz,2.5*k,2.1*k,.5*k,W,12);b.cyl(mx,y+18.6*k,mz,1.1*k,1.2*k,3.6*k,W,8);
  for(let i=0;i<4;i++){const a=i*TAU/4;B('lit',x,z).box(mx+Math.sin(a)*2.3*k,y+5.5*k,mz+Math.cos(a)*2.3*k,i%2?.12:1.2*k,2*k,i%2?1.2*k:.12,green)}
  B('plain',x,z).sph(mx,y+20.3*k,mz,1.3*k,1.5*k,1.3*k,green,true);B('plain',x,z).cyl(mx,y+22.4*k,mz,.04,.08,1.4*k,0xf0c040,6);solid(x,z,w,d,y+7*k,0x0a8a4a);solid(mx,mz,4.6*k,4.6*k,y+20*k)}

const lamps=[],neems=[],fils=[],palms=[],acacias=[],rocks=[],stalls=[];
const petitG=new THREE.SphereGeometry(1,7,5);
function etal(x,z,y){const b=B('plain',x,z),c=pick([0xd8322f,0x1d6fc0,0xf0b429,0x0a8a4a,0xe0428c]);b.box(x,y+.05,z,2.2,.85,1.1,0x7a5232);for(let q=0;q<4;q++){const f=pick([0xc4412f,0xe0942c,0x5f8f3c,0xe0c24a,0x7a3a5a,0xb87a3a]);b.box(x-.8+q*.53,y+.9,z,.5,.1,.95,0x8a6a48);for(let i=0;i<11;i++)b.geo(petitG,mat4(x-.96+q*.53+(i%3)*.16,y+1.03+(i>8?.1:0),z-.32+Math.floor(i/3)*.2+(i%2)*.03,0,0,0,.085,.08,.085),f)}
  b.cyl(x,y+1.4,z-.5,.04,.04,2.8,0x5a4030,5);b.geo(cylG(.05,1.9,.7,8),mat4(x,y+2.85,z-.3,.08),c);post(x,z,.9)}
function daboyta(x,z,r=2){const y=gy(x,z),b=B('plaster',x,z);b.sph(x,y-.1,z,r,r*.85,r*1.25,0xb08a5a,true);for(const k of[-.5,0,.5])b.geo(new THREE.TorusGeometry(r*1.01,.05,4,14,Math.PI),mat4(x,y-.1,z+k*r,0,0,0,Math.sqrt(1-k*k*.6),.86*Math.sqrt(1-k*k*.6),1),0x6b4a2c);B('plain',x,z).sph(x,y,z+r*1.05,.55,1.05,.35,0x33241a);B('plain',x,z).sph(x-.3,y+r*.35,z,r*.8,r*.56,r*1.0,pick([0xc0392b,0x2d6ea8,0x3f8a5a]),true);post(x,z,r)}
function container(x,y,z,c,alongX){B('tole',x,z).box(x,y,z,alongX?6:2.4,2.5,alongX?2.4:6,c)}

function lots(x0,x1,z0,z1,y,fn,wmin,wmax,d,gap=.5){for(const s of[-1,1]){let x=x0;while(x1-x>wmin*.8){let w=rr(wmin,wmax);if(x1-x-w<wmin)w=x1-x;fn(x+w/2,s<0?z0:z1,s,w-gap,d,y);x+=w}}}
function block(T,i,j){const m=RW/2,x0=T.xs[i]+m,x1=T.xs[i+1]-m,z0=T.zs[j]+m,z1=T.zs[j+1]-m,y=T.y,a=2.4,X0=x0+a,X1=x1-a,Z0=z0+a,Z1=z1-a,D=(Z1-Z0)/2,cx=(x0+x1)/2,cz=(z0+z1)/2,Y=y+.16;
  const dirt=!['dj'].includes(T.id)||j>4;slab(x0,z0,x1,z1,y,dirt?0xcdb08a:0xcfc4b2);
  const L=(f,w,W,d,g)=>lots(X0,X1,Z0,Z1,Y,f,w,W,d,g);
  if(T.id==='dj'){
    if(j<2)L(villa,15,24,D-.5,.8);
    else if(i===2&&j===3)place(cx,cz,Y);
    else if(i===1&&j===4){mosque(cx+1,cz-1,Y,1.15);for(const q of[-1,1])for(let k=0;k<4;k++)palms.push([cx-20+k*13,Y,cz+q*16.5,.85])}
    else if(i===2&&j===4){for(let r=0;r<4;r++)for(let k=0;k<7;k++)if(rnd()<.92)etal(X0+3+k*6,Z0+4+r*8.3,Y)}
    else if(j<5){if((i+j)%2===0)lots(X0,X1,Z0,Z1,Y,(...q)=>(rnd()<.18?tour:immeuble)(...q),15,22,14.5,1.2);else L(colonial,10,17,D-1.5,.2)}
    else L(quartier,6,9.5,rr(10,12.5),.7)}
  else if(T.id==='bal'){if(i===1&&j===1)terrainFoot(cx,cz,Y,x1-x0,z1-z0);else if(i===0&&j===0){mosque(cx,cz,Y,.8)}else L((...q)=>(rnd()<.4?quartier:tolerie)(...q),5,8,D*.72,.8)}
  else if(T.id==='arta'){if(i===1&&j===0)mosque(cx,cz,Y,.75);else L(villa,13,20,D-.5,.8)}
  else if(T.id==='tad'){if((i+j)%2===0&&i<3)mosque(cx+2,cz,Y,i?.7:.85,i?0x2d86c0:0x0a8a4a);else L((...q)=>(rnd()<.6?tadj:magasin)(...q),9,15,D-3,.15)}
  else{if(i===1&&j===0)mosque(cx,cz,Y,.75);else L((...q)=>(rnd()<.3?magasin:ocre)(...q),8,13,D-3,.7)}
  for(const[lx,lz]of[[x0+.8,z0+.8],[x1-.8,z1-.8]]){const b=B('plain',lx,lz);b.cyl(lx,Y+2.7,lz,.06,.1,5.4,0x4c5a5e,6);b.box(lx,Y+5.3,lz,.9,.1,.16,0x4c5a5e);B('lit',lx,lz).box(lx+(lx<cx?-.45:.45),Y+5.15,lz,.5,.14,.26,0xf6ecd0);post(lx,lz,.15);lamps.push([lx,Y+4.6,lz])}
  for(const zz of[Z0-1,Z1+1])for(let k=0;k<4;k++)if(rnd()<(dirt?.55:.2))bazar(rr(X0+2,X1-2),Y,zz+rr(-.2,.2));if(T.id!=='arta')poteaux(T,x0,x1,z0,z1,Y,j);
  if(T.id==='dj'&&j<5&&rnd()<.8)neems.push([x1-1.1,Y,cz+rr(-7,7),rr(.9,1.35)]);if(T.id!=='bal'&&rnd()<.6)palms.push([x0+1.1,Y,cz+rr(-5,5),rr(.8,1.15)]);if(dirt&&rnd()<.6)acacias.push([x1-1,cz+rr(-6,6),.55])}
function terrainFoot(x,z,y,w,d){const b=B('plaster',x,z);b.box(x,y,z,w-5,.03,d-5,0xc9a06c);for(const q of[-1,1]){const p=B('plain',x,z);p.box(x+q*(w/2-4.5),y,z-2,.12,2,.12,0xffffff);p.box(x+q*(w/2-4.5),y,z+2,.12,2,.12,0xffffff);p.box(x+q*(w/2-4.5),y+2,z,.12,.12,4.12,0xffffff);p.box(x,y+.04,z+q*(d/2-4),w-9,.02,.12,0xffffff);p.box(x+q*(w/2-4.5),y+.04,z,.12,.02,d-8,0xffffff)}B('plain',x,z).box(x,y+.04,z,.12,.02,d-8,0xffffff);B('plain',x,z).sph(x+2,y+.2,z+1,.18,.18,.18,0xffffff)}
let monument=null;
function place(x,z,y){B('plaster',x,z).box(x,y,z,34,.06,24,0xe8d3a4);const b=B('plaster',x,z);b.cyl(x,y+.3,z,5,5.4,.6,0xf6efdf,20);b.cyl(x,y+1,z,3.4,3.8,.8,0x5fb0e5,20);monumentChameau(x,y+1.4,z);b.cyl(x+7.5,y+5.5,z,.06,.1,11,0xffffff,8);post(x,z,5);monument={x:x+7.5,y:y+11,z};
  for(let k=0;k<6;k++)for(const q of[-1,1])if(k!==2&&k!==3)palms.push([x-19+k*7.6,y,z+q*13.5,1.1]);
  for(let k=0;k<5;k++)for(const q of[-1,1]){const px=x+q*(13+(k%2)*3.5),pz=z-7+k*3.3,p=B('plain',px,pz);p.cyl(px,y+.72,pz,.5,.5,.06,0x2d6ea8,10);p.cyl(px,y+.36,pz,.05,.05,.7,0x444444,5);p.cyl(px,y+2.3,pz,.03,.03,1.6,0xffffff,5);p.geo(cylG(.04,1.35,.5,8),mat4(px,y+2.7,pz),k%2?0xd8322f:0xfdf6e3);for(const e of[-.9,.9])p.box(px+e,y,pz,.42,.45,.42,0xf2efe6)}}

function strip(x0,z0,x1,z1,y,alongX){B('road',(x0+x1)/2,(z0+z1)/2).box((x0+x1)/2,y-.5,(z0+z1)/2,x1-x0,.5+(alongX?.035:.045),z1-z0,0xa3988a)}
function buildTown(T){const m=RW/2,xs=T.xs,zs=T.zs,xa=xs[0]-m,xb=xs[xs.length-1]+m,za=zs[0]-m,zb=zs[zs.length-1]+m;
  xs.forEach((x,i)=>zs.forEach((z,j)=>{const n=node(x,z,T);if(i)link(n,node(xs[i-1],z,T));if(j)link(n,node(x,zs[j-1],T))}));
  for(let j=0;j<zs.length;j++)for(let i=0;i<xs.length-1;i++){strip(i?xs[i]:xa,zs[j]-m,i===xs.length-2?xb:xs[i+1],zs[j]+m,T.y,true);
    for(let x=xs[i]+8;x<xs[i+1]-7;x+=5)B('mark',x,zs[j]).box(x,T.y,zs[j],2.2,.055,.16,0xf3ead2);
    if(T.id==='dj')for(let k=-3.6;k<4;k+=1.2)for(const e of[xs[i]+6,xs[i+1]-6])B('mark',e,zs[j]).box(e,T.y,zs[j]+k,1.8,.055,.6,0xf6f0e0)}
  for(let i=0;i<xs.length;i++)for(let j=0;j<zs.length-1;j++){strip(xs[i]-m,j?zs[j]:za,xs[i]+m,j===zs.length-2?zb:zs[j+1],T.y,false);
    for(let z=zs[j]+8;z<zs[j+1]-7;z+=5)B('mark',xs[i],z).box(xs[i],T.y,z,.16,.06,2.2,0xf3ead2)}
  for(let i=0;i<xs.length-1;i++)for(let j=0;j<zs.length-1;j++)block(T,i,j)}

function port(){const y=2.4;slab(288,-100,330,130,y,0xbdb6aa,.1);const C=[0xc23b2b,0x1f6fb0,0x2f8a55,0xe08a1e,0x8a8f94,0x6d3a8a];
  for(let k=0;k<11;k++){const z=-88+k*12;if(k===5||k===6)continue;for(let q=0;q<2;q++){const x=311+q*8,n=1+Math.floor(rnd()*3);for(let l=0;l<n;l++)container(x,y+.1+l*2.5,z,pick(C),true);solid(x,z,6,2.4,y+n*2.5,0xb0563f)}}
  for(const z of[-70,-25,45]){const b=B('plain',295,z),c=0x2f78b8;for(const q of[-1,1])for(const p of[-1,1]){b.box(294+q*4,y,z+p*5,.8,20,.8,c);post(294+q*4,z+p*5,.6)}
    b.box(294,y+19,z-5,9,1,.8,c,{under:1});b.box(294,y+19,z+5,9,1,.8,c,{under:1});b.box(284,y+21,z,38,1.2,1.6,c,{under:1});for(const q of[-1,1])for(const p of[-1,1])b.box(294+q*4,y+16.6,z+p*5,.9,3.2,.9,0xe08a3a);b.box(294,y+32,z,4,.8,4,0xe08a3a);for(let k=0;k<9;k++)b.rbox(268+k*4,y+22.6,z,.18,2.6,.18,c,0,0,k%2?.6:-.6);b.box(284,y+23.8,z,38,.25,.25,c);b.box(294,y+20,z,3,12,3,c);b.rbox(279,y+27,z,.2,23,.2,0xdddddd,0,0,1.15);b.box(281,y+18.5,z,2.4,2.4,2.4,0xf3efe3,{under:1})}
  // cargo
  const s=B('plain',262,-30);s.box(263,-1,-28,17,5.5,92,0x8c2f2a);s.box(263,4.5,-28,17.4,.8,92.4,0x20303a);s.box(263,5,8,14,13,10,0xf3efe3);s.box(263,16,8,20,2.4,7,0xf3efe3);s.cyl(263,20,12,1.5,1.8,5,0x5fb0e5,10);for(let k=0;k<8;k++)for(let q=0;q<5;q++)for(let l=0;l<1+rnd()*3;l++)container(256.5+q*3.2,5.3+l*2.5,-68+k*7.6,pick(C),false);solid(263,-28,17,92,20);
  // Pêcherie
  B('plaster',310,95).box(312,y+.1,96,22,4,11,0x2aa6c0,{dust:1});sign(312,y+2.6,101.7,1,7,1.5,10);solid(312,96,22,11,y+4,0x2aa6c0);for(let k=0;k<4;k++)etal(303+k*6,112,y+.1)}
const boats=[];
function boutre(){const b=new Builder(),s=new THREE.Shape();s.moveTo(-7,2.6);s.quadraticCurveTo(-5,-.8,0,-.8);s.quadraticCurveTo(5,-.6,8.5,3.4);s.quadraticCurveTo(3,1.5,-3,1.6);s.lineTo(-7,2.6);
  const g=new THREE.ExtrudeGeometry(s,{depth:2.6,bevelEnabled:true,bevelSize:.5,bevelThickness:.7,bevelSegments:2,curveSegments:8});g.translate(0,0,-1.3);b.geo(g,mat4(0,0,0,0,-Math.PI/2),0x7a4a28);b.box(0,1.1,.5,3,.2,11,0xa06a3a);b.box(0,1.3,-4.6,2.8,1.7,2.6,0x2aa6a0);b.box(0,3,-4.6,3.2,.15,3,0xf0dcb0);b.cyl(0,5.5,1.5,.1,.16,9,0x5a3820,6,-.08);b.cyl(0,8.4,1.2,.07,.07,11,0x5a3820,5,1.0);
  const sail=new THREE.BufferGeometry();sail.setAttribute('position',new THREE.Float32BufferAttribute([0,11.4,-3.4,0,5.6,5.6,.6,3,-3.2,0,11.4,-3.4,.6,3,-3.2,0,5.6,5.6],3));sail.computeVertexNormals();b.geo(sail,mat4(0,0,0),0xf6ead0);return b.build()}
function airport(){const y=2.6;B('road',800,300).box(800,y-.3,316,300,.36,26,0x4a4846);for(let x=665;x<940;x+=14)B('mark',x,316).box(x,y,316,7,.1,.6,0xffffff);B('plaster',740,262).box(745,y,250,60,8,14,0xf5f0e4);B('plain',745,262).box(745,y+2,257.1,56,3.6,.2,0x2f6e8c);solid(745,250,60,14,y+8,0xd8d2c4);
  B('plaster',790,250).cyl(790,y+9,250,2,2.6,18,0xffffff,10);B('plain',790,250).cyl(790,y+19.5,250,4,3,3,0x2f6e8c,10);B('plaster',790,250).cyl(790,y+21.3,250,4.4,4.4,.5,0xffffff,10);post(790,250,2.6);slab(700,257,800,303,y,0xa9a49a,.05);
  const b=B('plain',770,285),w=0xfbfbf8;b.cyl(765,y+3.4,287,1.9,1.9,24,w,14,0,Math.PI/2);b.sph(777,y+3.4,287,3.4,1.9,1.9,w);b.geo(cylG(.4,1.9,7,12),mat4(749.6,y+3.9,287,0,0,Math.PI/2),w);b.rbox(764,y+2.9,287,4.4,.3,28,0xdfe6ea);b.rbox(748,y+7,287,3.6,6,.3,0x5fb0e5,0,0,.35);b.rbox(748.5,y+4.4,287,2.4,.2,10,0xdfe6ea);for(const q of[-5,5])b.cyl(766,y+1.9,287+q,.95,.8,3.4,0x5fb0e5,10,0,Math.PI/2);for(const q of[-2.2,2.2])b.cyl(763,y+.7,287+q,.7,.7,.5,0x222222,10,Math.PI/2);b.cyl(774,y+.6,287,.6,.6,.4,0x222222,10,Math.PI/2);solid(764,287,28,4,y+6)}
function landmarks(){port();airport();
  // gare d'Ali Sabieh et vieux train
  let y=14;B('plaster',120,775).box(110,y,778,26,5.5,8,0xf0d49a,{dust:1});for(let k=0;k<7;k++)B('plaster',120,775).geo(archG,mat4(99+k*3.7,y,773,0,0,0,1.2,1.1,1),0xf6e6c0);B('tole',110,775).box(110,y+5.5,777,28,.3,12,0x9c4a30,{under:1});solid(110,778,26,8,y+5,0xf0d49a);
  for(const q of[-.7,.7])B('plain',95,767).box(95,y,767+q,120,.2,.12,0x5c4538);for(let x=36;x<154;x+=1.6)B('plain',x,767).box(x,y,767,.4,.1,2.4,0x59432f);
  const tr=B('plain',90,767);tr.box(78,y+1,767,9,2.6,2.4,0x0a8a4a);tr.box(76,y+3.6,767,4,1.2,2.4,0x0a8a4a);tr.box(78,y+2,767,9.1,.5,2.5,0xfff3d0);for(let w=0;w<2;w++){tr.box(89+w*11,y+1,767,10,2.8,2.4,w?0xb5472f:0xe9d9b0);for(let k=0;k<4;k++)tr.box(86+w*11+k*2.2,y+2.2,767,1.1,.9,2.46,0x27343c);tr.box(89+w*11,y+3.8,767,10.2,.25,2.6,0x6b4a3a)}solid(89,767,32,2.6,y+4);for(let k=0;k<12;k++)tr.cyl(75+k*2.9,y+.55,767,.45,.45,2,0x222222,10,Math.PI/2);
  // phare de Ras Bir
  y=9;const f=B('plaster',500,-600);f.cyl(500,y+13,-600,2,3.2,26,0xfdfaf0,14);f.cyl(500,y+9,-600,2.62,2.82,4,0xc8322b,14);f.cyl(500,y+19,-600,2.25,2.5,4,0xc8322b,14);f.cyl(500,y+26.3,-600,3,3,.5,0xffffff,14);B('lit',500,-600).cyl(500,y+27.8,-600,1.4,1.4,2.6,0xfff1b8,10);B('plain',500,-600).sph(500,y+29,-600,1.7,1.5,1.7,0xc8322b,true);post(500,-600,3.2);ocreHouse(488,-588);
  // lac Abbé : cheminées de travertin
  for(let k=0;k<46;k++){const a=rnd()*TAU,d=rr(18,75),x=-690+Math.cos(a)*d,z=745+Math.sin(a)*d*.75;if(z<722&&z>700&&x>-665)continue;const h=rr(4,19),r=h*rr(.16,.26)+.8,b=B('plaster',x,z),g0=gy(x,z);for(let q=0;q<3;q++){const hh=q?h*rr(.35,.75):h,rq=q?r*.6:r,ox=q?rr(-r,r)*.8:0,oz=q?rr(-r,r)*.8:0,p=[],s0=b.p.length/3;for(let l=0;l<=14;l++){const t=l/14,R=rq*(.82*Math.pow(1-t,1.05)+.07)*(.72+.6*noise(k*9+l*.9,q*5+3));p.push([x+ox+noise(l*.5,k+7)*rq*.5,g0-.4+hh*t,z+oz+noise(k+3,l*.5)*rq*.5,R,R*rr(.8,1.15)])}tube(b,p,pick([0xc9b79a,0xb9a486,0xd6c7ab]),13);for(let v=s0;v<b.p.length/3;v++){const n=.82+.36*noise(b.p[v*3]*1.9+500,b.p[v*3+2]*1.9+b.p[v*3+1]*.8+900);const cx=x+ox,cz=z+oz;b.p[v*3]=cx+(b.p[v*3]-cx)*n;b.p[v*3+2]=cz+(b.p[v*3+2]-cz)*n;b.u[v*2]*=2;b.u[v*2+1]*=hh/4}}post(x,z,r)}
  // lac Assal : monticules de sel
  for(let k=0;k<42;k++){const a=rnd()*TAU,d=rr(66,104),x=LAC.x+Math.cos(a)*d,z=LAC.z+Math.sin(a)*d,s=rr(.6,2);B('plain',x,z).geo(cylG(.1,1.4,1,7),mat4(x,gy(x,z)+s*.45,z,0,0,0,s,s,s),0xffffff)}
  for(const[x,z]of[[-30,480],[-22,492],[-40,496],[-250,560],[-262,548],[-520,120],[-532,128],[-525,-30],[-200,-300],[160,-500],[-440,760],[-452,748],[-430,744],[200,720]])daboyta(x,z,rr(1.7,2.4));
  // Dikhil, Tadjourah, plage : palmeraies
  const grove=(x,z,w,d,n)=>{for(let k=0;k<n;k++){const px=x+rr(-w,w),pz=z+rr(-d,d);if(!blocked(px,0,pz)&&landDist(px,pz)>3)palms.push([px,gy(px,pz),pz,rr(.75,1.25)])}};grove(-425,690,10,35,20);grove(-360,728,55,8,26);grove(-60,-272,85,5,26);grove(604,150,6,55,18);grove(10,-272,40,4,8);
  for(let k=0;k<7;k++)barque(-128+k*13+rr(-2,2),-262+rr(-3,3),rr(-.3,.3)+Math.PI/2*(k%3?1:.8));for(let k=0;k<5;k++)barque(396+k*9,-493-k*3,1.1+rr(-.3,.3));for(const[x,z,r]of[[290,109,.4],[283,88,2.2],[279,72,1],[288,150,2]])barque(x,z,r,-.25);for(let k=0;k<4;k++)barque(-92+k*8,154,1.6+rr(-.3,.3));for(let k=0;k<26;k++)bazar(rr(-120,35),2.6,-272+rr(-2,2));
  // jetées et boutres
  for(const[x,z,l]of[[-45,-250,40],[430,-478,34]]){B('plain',x,z).box(x,.7,z,4,.3,l,0x8a6238,{under:1});for(let k=-l/2;k<l/2;k+=5)for(const q of[-1.7,1.7])B('plain',x,z+k).cyl(x+q,-.6,z+k,.16,.16,4,0x5a3820,6)}
  // Arta plage, cases de pêcheurs
  for(let k=0;k<5;k++)daboyta(-95+k*9,163+k*2,1.6)}
function ocreHouse(x,z){ocre(x,z,1,8,7,gy(x,z)-.1)}

/* ---------- Terrain ---------- */
const mix3=(a,b,t)=>[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)];
const TC={sable:rgb(0xd9b67e),plage:rgb(0xf0dcae),roche:rgb(0x8f6446),brun:rgb(0xb38558),basalte:rgb(0x3f3833),rouge:rgb(0xa54f2f),sel:rgb(0xf7f8f6),bara:rgb(0xeadcbc),fond:rgb(0xb9b890),vert:rgb(0x6f8248)};
function terrainColor(x,z,h){const n=fbm(x*.035,z*.035),L=landDist(x,z);if(h<.15&&L<8)return TC.fond;
  let c=mix3(TC.sable,TC.brun,smooth(.35,.7,n));c=mix3(c,TC.roche,smooth(12,45,h+n*14));
  c=mix3(c,TC.rouge,smooth(230,110,hyp(x-95,z-705))*smooth(15,30,h)*.9);
  c=mix3(c,TC.vert,smooth(70,130,h)*smooth(-300,-450,z)*.7);
  c=mix3(c,TC.basalte,smooth(250,120,hyp((x+490)*.9,z+30))*smooth(.38,.55,n)*.9);
  c=mix3(c,TC.plage,smooth(26,4,L));
  c=mix3(c,TC.bara,smooth(95,55,hyp(x+140,(z-552)*1.15)));
  c=mix3(c,TC.bara,smooth(110,60,hyp(x+680,z-725))*.7);
  c=mix3(c,TC.sel,smooth(122,96,hyp(x-LAC.x,z-LAC.z)+n*14));return c}
const world=new THREE.Group();let water,lakeM;
const lines=[];
function buildTerrain(){for(let j=0;j<N;j++)for(let i=0;i<N;i++)H[j*N+i]=rawH(i*CELL-HALF,j*CELL-HALF);
  // routes nationales : courbe lissée, profil adouci, terrain nivelé dessous
  const best=new Float32Array(N*N).fill(1e9),val=new Float32Array(N*N);
  for(const P of HIGHWAYS){const cv=new THREE.CatmullRomCurve3(P.map(p=>new THREE.Vector3(p[0],0,p[1])),false,'centripetal'),n=Math.max(8,Math.round(cv.getLength()/3)),pts=cv.getSpacedPoints(n);
    let ys=pts.map(p=>Math.max(1.9,gy(p.x,p.z)));const y0=ys[0],y1=ys[n];for(let k=0;k<60;k++){const o=ys.slice();for(let q=1;q<n;q++)o[q]=(ys[q-1]+ys[q]*2+ys[q+1])/4;for(let q=1;q<n;q++)ys[q]=o[q];ys=ys.map((v,q)=>{let s=0,c=0;for(let e=-4;e<=4;e++){const w=clamp(q+e,0,n);s+=ys[w];c++}return s/c});ys[0]=y0;ys[n]=y1}
    lines.push(pts);pts.forEach((p,q)=>{const I=Math.round((p.x+HALF)/CELL),J=Math.round((p.z+HALF)/CELL);for(let j=J-5;j<=J+5;j++)for(let i=I-5;i<=I+5;i++){if(i<0||j<0||i>=N||j>=N)continue;const d=hyp(i*CELL-HALF-p.x,j*CELL-HALF-p.z),k=j*N+i;if(d<best[k]){best[k]=d;val[k]=ys[q]}}});
    // nœuds du réseau
    let prev=node(P[0][0],P[0][1]);const st=Math.max(1,Math.round(n/Math.max(1,Math.round(n/14))));for(let q=st;q<n-4;q+=st){const m=node(pts[q].x,pts[q].z);m.hw=1;link(prev,m);prev=m}link(prev,node(...P[P.length-1]))}
  for(let k=0;k<N*N;k++)if(best[k]<34){const x=(k%N)*CELL-HALF,z=Math.floor(k/N)*CELL-HALF;if(FLAT.slice(0,8).some(f=>x>f[0]&&x<f[2]&&z>f[1]&&z<f[3]))continue;H[k]=lerp(val[k],H[k],smooth(11,34,best[k]))}
  const T=50;for(let a=0;a<(N-1)/T;a++)for(let b=0;b<(N-1)/T;b++){const p=[],c=[],ix=[],nn=[];for(let j=0;j<=T;j++)for(let i=0;i<=T;i++){const I=a*T+i,J=b*T+j,x=I*CELL-HALF,z=J*CELL-HALF,h=H[J*N+I];p.push(x,h,z);{const e=(a,b)=>H[clamp(b,0,N-1)*N+clamp(a,0,N-1)],dx=(e(I+1,J)-e(I-1,J))/(2*CELL),dz=(e(I,J+1)-e(I,J-1))/(2*CELL),l=hyp(dx,1,dz);nn.push(-dx/l,1/l,-dz/l)}const k=terrainColor(x,z,h),v=.93+hash2(I,J)*.12;c.push(k[0]*v,k[1]*v,k[2]*v);if(i<T&&j<T){const s=j*(T+1)+i;ix.push(s,s+T+1,s+1,s+1,s+T+1,s+T+2)}}
    const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(p,3));g.setAttribute('color',new THREE.Float32BufferAttribute(c,3));g.setIndex(ix);g.setAttribute('normal',new THREE.Float32BufferAttribute(nn,3));const m=new THREE.Mesh(g,M.terrain);m.receiveShadow=true;world.add(m)}
  // rubans d'asphalte
  const as=rgb(0xa3988a),ym=rgb(0xf3ead2),bord=rgb(0xb49a72);
  for(const pts of lines){for(let q=0;q<pts.length-1;q++){const p=pts[q],r=pts[q+1],o=pts[Math.max(0,q-1)],e=pts[Math.min(pts.length-1,q+2)];const side=(u,v)=>{const dx=v.x-u.x,dz=v.z-u.z,l=hyp(dx,dz)||1;return[-dz/l,dx/l]};const s0=side(o,r),s1=side(p,e);
      const V=(P,s,w,k)=>[P.x+s[0]*w,gy(P.x+s[0]*w,P.z+s[1]*w)+k,P.z+s[1]*w];
      const strip=(m,a,b,k,c)=>B(m,p.x,p.z).quad(V(p,s0,b,k),V(r,s1,b,k),V(r,s1,a,k),V(p,s0,a,k),[0,1,0],c,c,[p.x/4,p.z/4,r.x/4,r.z/4,r.x/4+1,r.z/4,p.x/4+1,p.z/4]);
      for(const[a,b]of[[-4.6,-2.3],[-2.3,0],[0,2.3],[2.3,4.6]])strip('road',a,b,.14,as);strip('mark',-4.4,-4.2,.17,ym);strip('mark',4.2,4.4,.17,ym);if(q%4<2)strip('mark',-.09,.09,.17,ym)}}}
function buildWater(){const g=new THREE.PlaneGeometry(5000,5000,1,1);g.rotateX(-Math.PI/2);
  water=new THREE.Mesh(g,new THREE.ShaderMaterial({transparent:true,fog:false,uniforms:{t:{value:0},deep:{value:new THREE.Color(0x0b6a94)},shal:{value:new THREE.Color(0x35c3c4)},sky:{value:new THREE.Color()},fogC:{value:new THREE.Color()},fogD:{value:.001},sun:{value:new THREE.Vector3(0,1,0)},sunC:{value:new THREE.Color()},day:{value:1},map:{value:null}},
   vertexShader:'varying vec3 w;varying float d;void main(){vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;vec4 v=viewMatrix*p;d=-v.z;gl_Position=projectionMatrix*v;}',
   fragmentShader:`uniform float t,fogD,day;uniform vec3 deep,shal,sky,fogC,sun,sunC;uniform sampler2D map;varying vec3 w;varying float d;
    void main(){vec2 p=w.xz;vec2 u=(p+1000.)/2000.;float dep=(u.x>0.&&u.x<1.&&u.y>0.&&u.y<1.)?texture2D(map,u).r:1.;
    float k=clamp(1.-d/500.,.12,1.);vec3 n=normalize(vec3((sin(p.x*.45+t*1.3+p.y*.2)+sin(p.y*.9-t*1.7+p.x*.33)*.7)*.07*k,1.,(cos(p.y*.5+t*1.1)+sin(p.x*.8+t*1.9+p.y*.5)*.7)*.07*k));
    vec3 v=normalize(cameraPosition-w);float f=pow(1.-max(dot(n,v),0.),4.);
    vec3 c=mix(shal,deep,smoothstep(.02,.55,dep))*mix(.12,1.,day);c=mix(c,sky,f*.7);
    float foam=smoothstep(.09,.0,dep+sin(t*1.2+p.x*.15+p.y*.13)*.025);c=mix(c,vec3(1.)*mix(.2,1.,day),foam*.75);
    c+=sunC*pow(max(dot(reflect(-sun,n),v),0.),120.)*.9;c=mix(c,fogC,1.-exp(-fogD*fogD*d*d));
    gl_FragColor=vec4(c,mix(.72,.97,smoothstep(0.,.35,dep)));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`}));
  const S=250,data=new Uint8Array(S*S*4);for(let j=0;j<S;j++)for(let i=0;i<S;i++){const h=H[j*N+i],k=(j*S+i)*4;data[k]=clamp(-h/14,0,1)*255;data[k+3]=255}const t=new THREE.DataTexture(data,S,S);t.magFilter=t.minFilter=THREE.LinearFilter;t.needsUpdate=true;water.material.uniforms.map.value=t;world.add(water);
  const l=new THREE.CircleGeometry(LAC.r+14,40);l.rotateX(-Math.PI/2);lakeM=new THREE.Mesh(l,new THREE.MeshPhongMaterial({color:0x2fd0cf,shininess:140,specular:0xffffff,transparent:true,opacity:.86}));lakeM.position.set(LAC.x,.95,LAC.z);world.add(lakeM)}

function instanced(g,mat,list,shadow=true){const m=new THREE.InstancedMesh(g,mat,list.length);list.forEach((a,i)=>m.setMatrixAt(i,a));m.castShadow=shadow;m.receiveShadow=true;m.computeBoundingSphere();world.add(m);return m}
function split(list,f){const g=new Map();for(const a of list){const k=Math.floor(a[0]/400)+','+Math.floor(a[f]/400);if(!g.has(k))g.set(k,[]);g.get(k).push(a)}return[...g.values()]}
function vegetation(){
  const pg=palmGeo();for(const g of split(palms,2))instanced(pg,M.leaf,g.map(a=>mat4(a[0],a[1]-.1,a[2],0,rnd()*TAU,0,a[3],a[3],a[3])));palms.forEach(a=>post(a[0],a[2],.25));
  const ng=arbreGeo(false);for(const g of split(neems,2))instanced(ng,M.leaf,g.map(a=>mat4(a[0],a[1]-.05,a[2],0,rnd()*TAU,0,a[3],a[3],a[3])));neems.forEach(a=>post(a[0],a[2],.25));
  let guard=0;while(acacias.length<330&&guard++<9000){const x=rr(-880,880),z=rr(-800,880),h=gy(x,z);if(h<2.5||h>48||blocked(x,0,z)||FLAT.some((f,i)=>x>f[0]-6&&x<f[2]+6&&z>f[1]-6&&z<f[3]+6)||onRoad(x,z,9)||hyp(x-LAC.x,z-LAC.z)<130)continue;acacias.push([x,z,rr(.7,1.4)])}
  const ag=arbreGeo(true);
  for(const g of split(acacias,1))instanced(ag,M.leaf,g.map(a=>mat4(a[0],ground(a[0],a[1])-.1,a[1],0,rnd()*TAU,0,a[2],a[2],a[2])));acacias.forEach(a=>post(a[0],a[1],.3));
  guard=0;while(rocks.length<1500&&guard++<9000){const x=rr(-900,900),z=rr(-900,900),h=gy(x,z);if(h<1.5||FLAT.some(f=>x>f[0]-4&&x<f[2]+4&&z>f[1]-4&&z<f[3]+4)||onRoad(x,z,8)||hyp(x-LAC.x,z-LAC.z)<112)continue;const s=rr(.2,1)*rr(.3,1)*rr(.5,2.6);rocks.push([x,z,s]);if(s>.9)post(x,z,s*.8)}
  let rk=new THREE.IcosahedronGeometry(1,2);{const q=rk.attributes.position;for(let i=0;i<q.count;i++){const x=q.getX(i),y=q.getY(i),z=q.getZ(i),k=.72+.55*noise(x*1.7+9,y*1.7+z*2.3+9);q.setXYZ(i,x*k,y*k,z*k)}rk=crease(rk,.6)}const rb=new Builder();rb.geo(rk,mat4(0,0,0,0,0,0,1,.7,.85),0x8a6a50);const rg=rb.build();for(const g of split(rocks,1))instanced(rg,M.plain,g.map(a=>mat4(a[0],gy(a[0],a[1])+a[2]*.15,a[1],rnd(),rnd()*6,rnd(),a[2],a[2],a[2])))}
let roadPts;function onRoad(x,z,r){if(!roadPts){roadPts=new Map();for(const l of lines)for(const p of l){const k=Math.floor(p.x/20)*1e4+Math.floor(p.z/20);if(!roadPts.has(k))roadPts.set(k,[]);roadPts.get(k).push(p)}}
  const i=Math.floor(x/20),j=Math.floor(z/20);for(let a=i-1;a<=i+1;a++)for(let b=j-1;b<=j+1;b++){const g=roadPts.get(a*1e4+b);if(g)for(const p of g)if(hyp(p.x-x,p.z-z)<r)return true}return false}
function paved(x,z){for(const T of TOWNS)if(x>T.xs[0]-5&&x<T.xs[T.xs.length-1]+5&&z>T.zs[0]-5&&z<T.zs[T.zs.length-1]+5)return true;return z>300&&z<332&&x>640||onRoad(x,z,5.5)}

let mapCanvas;const MS=1000; // carte : 1 px = 2 m
function buildMap(){mapCanvas=document.createElement('canvas');mapCanvas.width=mapCanvas.height=MS;const g=mapCanvas.getContext('2d'),im=g.createImageData(MS,MS);
  const col=(r)=>Math.pow(clamp(r,0,1),1/2.2)*255;for(let j=0;j<MS;j++)for(let i=0;i<MS;i++){const x=i*2-HALF,z=j*2-HALF,h=gy(x,z),k=(j*MS+i)*4;let c;if(h<0||hyp(x-LAC.x,z-LAC.z)<LAC.r)c=h<-6?[62,150,196]:[112,196,214];else{const t=terrainColor(x,z,Math.max(h,.2)),s=clamp(1+(gy(x+5,z+5)-h)*-.06,.72,1.2);c=[col(t[0]*s),col(t[1]*s),col(t[2]*s)]}im.data[k]=c[0];im.data[k+1]=c[1];im.data[k+2]=c[2];im.data[k+3]=255}
  g.putImageData(im,0,0);const X=v=>(v+HALF)/2;g.lineJoin=g.lineCap='round';
  for(const[w,c]of[[7,'#5b4630'],[4.4,'#fff6e0']]){g.strokeStyle=c;g.lineWidth=w;for(const l of lines){g.beginPath();l.forEach((p,i)=>g[i?'lineTo':'moveTo'](X(p.x),X(p.z)));g.stroke()}
    for(const T of TOWNS){g.beginPath();for(const x of T.xs){g.moveTo(X(x),X(T.zs[0]));g.lineTo(X(x),X(T.zs[T.zs.length-1]))}for(const z of T.zs){g.moveTo(X(T.xs[0]),X(z));g.lineTo(X(T.xs[T.xs.length-1]),X(z))}g.stroke()}}
  for(const[o,c]of mapBoxes){g.fillStyle='#'+c.toString(16).padStart(6,'0');g.fillRect(X(o.x0),X(o.z0),(o.x1-o.x0)/2,(o.z1-o.z0)/2)}}

function finishWorld(){{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(fils,3));world.add(new THREE.LineSegments(g,new THREE.LineBasicMaterial({color:0x1d1a18})))}
  for(const b of buckets.values()){const m=new THREE.Mesh(b.build(),M[b.m]);m.receiveShadow=true;m.castShadow=!['road','mark','sign','sol'].includes(b.m);world.add(m)}buckets.clear();
  const bg=boutre();for(const[x,z,r]of[[282,118,.4],[276,140,2],[-60,-236,1],[-30,-226,2.4],[448,-470,.6],[640,60,1.2],[180,150,2.8],[60,60,.9],[-200,-60,2],[560,-250,1.7]]){const m=new THREE.Mesh(bg,M.voile);m.position.set(x,0,z);m.rotation.y=r;m.castShadow=true;world.add(m);boats.push(m);post(x,z,3)}}
// Lieux nommés : zones pour le bandeau et destinations
const ZONES=[['Héron et Plateau du Serpent',335,-115,585,-10],['Quartier européen',335,-10,585,90],['Place Mahmoud Harbi',335,90,585,140],['Quartiers 1 à 7',335,140,585,295],['Port de Djibouti',280,-105,335,135],['Aéroport d’Ambouli',630,225,960,340],['Balbala',110,280,290,450],['Arta',-150,190,-10,320],['Arta plage',-150,110,0,190],['Ali Sabieh',20,640,190,790],['Dikhil',-440,595,-290,745],['Grand Bara',-230,480,-50,620],['Lac Assal',-725,-75,-480,175],['Lac Abbé',-780,630,-590,830],['Ghoubbet',-480,-130,-320,40],['Tadjourah',-150,-400,60,-240],['Obock',280,-630,440,-480],['Ras Bir',440,-640,540,-560]];
const zoneAt=(x,z)=>{for(const q of ZONES)if(x>q[1]&&x<q[3]&&z>q[2]&&z<q[4])return q[0];return gy(x,z)<0?'Golfe de Tadjourah':'La brousse'};
const LIEUX={'la place du 27 Juin':[490,40],'la mosquée de la place Harbi':[430,140],'le Héron':[520,-60],'le port':[340,20],'l’aéroport':[720,282],'Balbala':[220,390],'Arta':[-80,250],'le Quartier 5':[460,240],'le marché':[490,140],'la plage':[580,140],'Tadjourah':[-70,-290],'Ali Sabieh':[95,705]};
