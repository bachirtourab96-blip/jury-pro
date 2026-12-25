// Troupeaux, véhicules et pilotes automatiques
const animals=[];
function addAnimal(kind,x,z){const m=new THREE.Mesh(kind==='cabri'?pick(goatG):camelG,M.mat);m.castShadow=true;const s=kind==='cabri'?rr(.85,1.1):rr(.95,1.1);m.scale.setScalar(s);scene.add(m);const a={kind,m,x,z,hx:x,hz:z,h:rnd()*6,t:rnd()*4,v:0,r:kind==='cabri'?.4:1};m.position.set(x,ground(x,z),z);animals.push(a);return a}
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
// Profil latéral extrudé : passages de roue découpés, flancs galbés, arêtes adoucies
function ext(pts,w,b=.06,ar){const s=new THREE.Shape();pts.forEach((p,i)=>s[i?'lineTo':'moveTo'](p[0],p[1]));if(ar){const[ax,r,y]=ar;for(const q of[ax,-ax]){s.lineTo(q+r,y);s.absarc(q,y,r,0,Math.PI,false)}}s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:w-2*b,bevelEnabled:true,bevelSize:b*.7,bevelThickness:b,bevelSegments:3,curveSegments:9});g.translate(0,0,-(w-2*b)/2);const P=g.attributes.position;let x0=1e9,x1=-1e9,y1=-1e9;for(const p of pts){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y1=Math.max(y1,p[1])}
  for(let i=0;i<P.count;i++){const X=P.getX(i),Y=P.getY(i);let k=1-.13*Math.pow(smooth(.95,1.9,Y),1);if(ar){k*=1-.2*Math.pow(smooth(.75,0,x1-X),2)-.12*Math.pow(smooth(.6,0,X-x0),2);k*=1-.05*smooth(.62,.3,Y)}P.setZ(i,P.getZ(i)*k)}g.rotateY(-Math.PI/2);return crease(g,.62)}
// Adoucit un profil anguleux
const doux=(pts,k=.22)=>{const o=[];pts.forEach((p,i)=>{const a=pts[(i+pts.length-1)%pts.length],c=pts[(i+1)%pts.length],f=q=>{const d=hyp(q[0]-p[0],q[1]-p[1]),t=Math.min(.42,k/d);return[lerp(p[0],q[0],t),lerp(p[1],q[1],t)]},A=f(a),C=f(c);for(let e=0;e<=4;e++){const t=e/4;o.push([(1-t)*(1-t)*A[0]+2*t*(1-t)*p[0]+t*t*C[0],(1-t)*(1-t)*A[1]+2*t*(1-t)*p[1]+t*t*C[1]])}});return o};
const I4=new THREE.Matrix4();
const wheelG={};function wheel(r){if(!wheelG[r]){const b=new Builder();b.geo(crease(new THREE.LatheGeometry([[r*.6,-.1],[r*.9,-.11],[r,-.075],[r,.075],[r*.9,.11],[r*.6,.1]].map(p=>new THREE.Vector2(p[0],p[1])),26),.6),mat4(0,0,0,0,0,Math.PI/2),0x1b1a19);b.cyl(0,0,0,r*.62,r*.62,.1,0x3a3b3d,20,0,Math.PI/2);for(let i=0;i<5;i++)b.rbox(0,0,0,.19,r*1.12,r*.17,0xa9acae,i*Math.PI/5);b.cyl(0,0,0,r*.16,r*.16,.215,0xc3c6c8,12,0,Math.PI/2);wheelG[r]=b.build()}return wheelG[r]}
const carCache={};
function carGeo(t,c){const k=t+c;if(carCache[k])return carCache[k];const V=VT[t],b=new Builder(),W=V.W,G=0x1c2a33,K=0x24262a,w2=W/2,L=V.L/2;let ax;
  const lights=(y,z,zb,yb=y)=>{for(const q of[-1,1]){b.sph(q*(w2-.31),y,z-.03,.17,.095,.075,0xf4f2e4);b.sph(q*(w2-.31),y,z,.07,.07,.06,0xffffff);b.sph(q*(w2-.14),y-.01,z-.1,.07,.07,.09,0xe59a3a);b.sph(q*(w2-.24),yb,zb+.03,.13,.11,.06,0xa31f1b);b.sph(q*(w2-.24),yb-.13,zb+.035,.1,.05,.05,0xd98a3a)}};
  if(V.shape==='berline'){const low=t==='taxi'?0x0c8a4b:c,top=t==='taxi'?0xf7f7f2:c;
    b.geo(ext([[-L+.05,.36],[-L,.8],[-L+.12,.93],[-1.35,.98],[.95,.97],[1.95,.86],[L-.02,.7],[L,.3],[-L+.05,.3]].filter((p,i)=>i),W,.09,[1.36,.4,.33]),I4,low);b.geo(ext(doux([[-1.62,.93],[-1.05,1.42],[.3,1.43],[1.16,.93]],.18),W-.2,.05),I4,G);b.geo(ext(doux([[-1.14,1.39],[-.96,1.475],[.22,1.485],[.42,1.39]],.12),W-.18,.06),I4,top);
    for(const q of[-1,1]){b.rbox(q*(w2-.13),1.18,-.32,.05,.46,.09,top);b.rbox(q*(w2-.15),1.17,.73,.05,.62,.07,top,-.95);b.rbox(q*(w2-.15),1.17,-1.33,.05,.7,.1,top,.9);b.rbox(q*(w2+.07),1.0,.85,.18,.13,.1,low);b.rbox(q*(w2+.005),.78,-.1,.02,.04,.16,0xdddddd);if(t==='taxi'){b.rbox(q*(w2-.008),.68,-.1,.02,.16,1.9,0xf1f0ea)}}
    if(t==='taxi'){b.rbox(0,1.58,-.35,.62,.17,.2,0xffd23c);b.rbox(0,1.58,-.24,.44,.08,.02,0x17201a)}for(const e of[1,-1]){b.sph(0,.45,e*(L-.1),W/2-.24,.11,.17,K)};b.rbox(0,.62,L+.01,.85,.13,.06,K);lights(.68,L-.03,-L-.02,.78);ax=1.36}
  const joints=(zs,y0,y1)=>{for(const q of[-1,1])for(const z of zs){b.rbox(q*(w2-.012),(y0+y1)/2,z,.03,y1-y0,.012,0x1a1a1c);b.rbox(q*(w2+.004),y1-.1,z+.16,.03,.03,.16,0x2a2b2d)}};
  const plaque=(y,z)=>{b.rbox(0,y,z,.46,.11,.02,0xf4f1e6);b.rbox(0,y,z+Math.sign(z)*.008,.34,.05,.012,0x2a2a2e)};
  if(V.shape==='berline'){joints([-1.0,-.08,.9],.42,.95);b.rbox(0,.45,0,W-.36,.28,3.9,0x141312);plaque(.6,-L-.07);plaque(.45,L+.075);for(let i=0;i<4;i++)b.rbox(0,.57+i*.035,L+.03,.86,.012,.04,0xb9bcbe);for(const q of[-1,1])b.rbox(q*.3,1.0,1.1,.5,.012,.02,0x111111,.4,q*.1)}
  if(V.shape==='4x4'){joints([-1.45,-.45,.62],.62,1.14);b.rbox(0,.62,0,W-.5,.3,4.4,0x141312);plaque(.62,L+.12);plaque(.7,-L-.09);for(let i=0;i<5;i++)b.rbox(0,.79+i*.035,L+.055,.98,.012,.03,0xb9bcbe)}
  if(V.shape==='pickup'){joints([-.5,.72],.55,1.06);b.rbox(0,.6,0,W-.5,.26,4.6,0x141312);plaque(.56,L+.1);plaque(.62,-L-.06)}
  if(V.shape==='minibus'){joints([-.5,.62,1.5],.45,1.02);b.rbox(0,.5,0,W-.4,.28,4.8,0x141312);plaque(.5,L+.09);plaque(.6,-L-.09)}
  if(V.shape==='4x4'){b.geo(ext([[-L,.62],[-L,1.1],[-L+.06,1.15],[1.0,1.17],[2.1,1.11],[L-.08,1.04],[L,.94],[L,.46],[-L+.05,.46]],W,.08,[1.5,.53,.47]),I4,c);b.geo(ext(doux([[-L+.1,1.1],[-L+.2,1.74],[.42,1.74],[1.0,1.1]],.14),W-.14,.05),I4,G);b.geo(ext(doux([[-L+.17,1.69],[-L+.24,1.84],[.3,1.85],[.5,1.69]],.1),W-.1,.06),I4,t==='police'?0xf5f7f8:c);
    for(const q of[-1,1]){for(const z of[-.45,-1.55])b.rbox(q*(w2-.08),1.42,z,.05,.62,.12,c);b.rbox(q*(w2-.1),1.4,.74,.05,.72,.08,c,-.7);b.rbox(q*(w2+.09),1.18,.72,.2,.17,.12,K);b.rbox(q*(w2+.03),.56,-.1,.14,.07,1.9,K);if(t==='police'){b.rbox(q*(w2+.008),.85,-.4,.02,.24,3.6,0x1b4fa0);b.rbox(q*(w2+.02),.85,-.1,.02,.13,.9,0xffffff)}}
    if(t==='police'){b.rbox(0,1.93,-.25,1.2,.08,.28,K);b.rbox(.34,2.02,-.25,.5,.15,.26,0x2d6eff);b.rbox(-.34,2.02,-.25,.5,.15,.26,0xe0352f)}else{for(const q of[-1,1])b.rbox(q*.72,1.92,-.8,.05,.06,2.1,K);for(let i=0;i<4;i++)b.rbox(0,1.92,-1.7+i*.6,1.45,.05,.06,K)}
    b.cyl(0,1.12,-L-.13,.36,.36,.2,0x191919,14,Math.PI/2);b.rbox(0,.6,L+.04,W,.22,.14,K);b.rbox(0,.6,-L-.02,W,.2,.1,K);b.rbox(0,.86,L+.02,1,.2,.06,K);lights(.87,L+.02,-L-.01,.95);ax=1.5}
  if(V.shape==='pickup'){b.geo(ext([[-L,.78],[L-.05,.8],[L,.46],[-L,.46]],W,.07,[1.52,.5,.44]),I4,c);b.geo(ext([[-.55,.72],[-.55,1.09],[1.15,1.1],[2.2,1.04],[L-.06,.94],[L,.72]],W,.08),I4,c);b.geo(ext(doux([[-.5,1.05],[-.42,1.64],[.6,1.64],[1.28,1.05]],.13),W-.14,.05),I4,G);b.geo(ext([[-.5,1.58],[-.44,1.72],[.58,1.72],[.7,1.58]],W-.1,.05),I4,c);
    for(const q of[-1,1]){b.rbox(q*(w2-.05),.97,-1.55,.09,.42,1.85,c);b.rbox(q*(w2-.1),1.34,.97,.05,.68,.08,c,-.8);b.rbox(q*(w2-.08),1.33,-.44,.05,.6,.14,c);b.rbox(q*(w2+.08),1.13,.9,.18,.15,.1,K)}b.rbox(0,.97,-L+.04,W-.1,.42,.08,c);for(let i=0;i<5;i++)b.sph(-.45+(i%3)*.45,1.02,-1.9+(i>>1)*.5,.32,.2,.3,i%2?0xe8dcc0:0xd9c79a);b.rbox(0,.55,L+.03,W,.2,.12,K);b.rbox(0,.8,L+.0,.95,.17,.06,K);lights(.82,L+.0,-L-.02,.8);ax=1.52}
  if(V.shape==='minibus'){b.geo(ext([[-L,1.08],[2.1,1.08],[2.45,.98],[L,.8],[L,.34],[-L,.34]],W,.09,[1.6,.42,.35]),I4,0xf1efe6);b.geo(ext(doux([[-L+.05,1.0],[-L+.1,1.75],[1.5,1.75],[2.22,1.0]],.14),W-.08,.05),I4,G);b.geo(ext(doux([[-L+.03,1.68],[-L+.1,2.03],[1.25,2.05],[1.62,1.68]],.16),W-.01,.08),I4,0xf7f6f0);
    for(const q of[-1,1]){for(const z of[-2.45,-1.5,-.5,.5])b.rbox(q*(w2-.05),1.38,z,.06,.76,.13,0xf7f6f0);b.rbox(q*(w2-.06),1.38,1.86,.05,.92,.08,0xf7f6f0,-.75);b.rbox(q*(w2+.006),.86,-.2,.02,.16,4.6,c);b.rbox(q*(w2+.006),.68,-.2,.02,.08,4.6,0xf0c040)}for(const z of[-2.1,-1.2,-.3,.6])b.rbox(0,2.14,z,1.7,.04,.05,K);for(const q of[-1,1])b.rbox(q*.82,2.2,-.75,.04,.05,2.9,K);for(const[x,z,a,e,f,h]of[[-.3,-1.5,.7,.32,.6,0xa8442f],[.4,-1.4,.6,.26,.8,0x3f6f9f],[-.2,-.6,.9,.24,.55,0x8a6a44],[.35,-.4,.5,.38,.5,0xd8c48a]])b.sph(x,2.2+e*.4,z,a*.55,e*.62,f*.6,h);b.rbox(0,.48,L+.03,W-.05,.2,.1,K);lights(.74,L+.0,-L-.02,.9);ax=1.6}
  if(V.shape==='bajaj'){b.geo(ext(doux([[-1.35,.3],[-1.35,.98],[-.35,.98],[-.22,.42],[.55,.42],[.82,1.02],[1.12,.95],[1.32,.3]],.12),W,.09),I4,c);b.geo(ext(doux([[-1.42,1.48],[-1.3,1.72],[.5,1.76],[.92,1.5]],.18),W+.04,.08),I4,0xf0c040);for(const q of[-1,1]){b.rbox(q*.6,1.22,.8,.05,.62,.05,K,-.15);b.rbox(q*.6,1.22,-.45,.05,.6,.05,K);b.rbox(q*.6,1.22,-1.28,.05,.6,.05,K)}b.rbox(0,1.27,.86,1.15,.5,.03,0x4a6a78,-.15);b.rbox(0,.72,-.75,1.1,.16,.5,0x8a2f2a);b.rbox(0,1.2,-1.32,1.15,.5,.04,0x1d1d1d);b.sph(0,.72,1.24,.13,.13,.06,0xfffbe6);ax=.95}
  if(V.shape==='camion'){b.rbox(0,.75,-.4,1.1,.25,7.8,K);b.geo(ext(doux([[2.2,.7],[2.2,2.75],[3.75,2.75],[4.22,1.75],[4.3,.7]],.2),W-.1,.1),I4,c);b.geo(ext([[2.9,1.75],[2.9,2.5],[3.72,2.5],[4.14,1.78]],W-.04,.03),I4,G);b.rbox(0,1.15,-1.15,W,.3,6.2,0x8a5a34);for(const q of[-1,1])for(let i=0;i<3;i++)b.rbox(q*(w2-.06),1.55+i*.42,-1.15,.09,.26,6.2,i%2?0xf0c040:0x1f6fb0);b.rbox(0,1.95,-4.2,W-.1,1.2,.1,0x1f6fb0);b.rbox(0,1.95,1.9,W-.1,1.2,.1,0x1f6fb0);for(let i=0;i<10;i++)b.sph(-.75+(i%3)*.75,2.35,-3.6+Math.floor(i/3)*1.35,.6,.45,.8,i%2?0xd9c79a:0xc9b48a);b.rbox(0,2.95,3,2,.35,.7,0xf0c040);b.rbox(0,.72,4.32,W-.1,.3,.2,K);lights(1.05,4.36,-4.26,1.1);ax=2.7}
  for(let i=0;i<b.p.length;i+=3){const y=b.p[i+1],z=b.p[i+2],t=(.42*smooth(.75,.3,y)+.1)*(.55+.45*noise(z*3+9,y*5+b.p[i]*3+9));for(let q=0;q<3;q++)b.c[i+q]=lerp(b.c[i+q],DUST[q]*.8,t)}return carCache[k]={g:b.build(),ax}}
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
