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
 bus:{name:'Autobus',L:7,W:2.25,acc:5.5,max:24,turn:1.6,hp:260,wr:.46,shape:'bus'},
 bajaj:{name:'Bajaj',L:2.8,W:1.35,acc:7,max:19,turn:3.2,hp:60,wr:.24,shape:'bajaj'},
 camion:{name:'Camion',L:8.6,W:2.5,acc:5,max:24,turn:1.5,hp:320,wr:.52,shape:'camion'}};
const COUL=[0xf2f2ee,0xf2f2ee,0xe9e7df,0xb9bdc0,0x8f9498,0xa9232a,0x24508c,0x2a2d32,0xd9c7a0,0x4a7a6a];
// Profil latéral extrudé : passages de roue découpés, flancs galbés, arêtes adoucies
function ext(pts,w,b=.06,ar){const s=new THREE.Shape();pts.forEach((p,i)=>s[i?'lineTo':'moveTo'](p[0],p[1]));if(ar){const[ax,r,y]=ar;for(const q of[ax,-ax]){s.lineTo(q+r,y);s.absarc(q,y,r,0,Math.PI,false)}}s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:w-2*b,bevelEnabled:true,bevelSize:b*.7,bevelThickness:b,bevelSegments:3,curveSegments:9});g.translate(0,0,-(w-2*b)/2);const P=g.attributes.position;let x0=1e9,x1=-1e9,y1=-1e9;for(const p of pts){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y1=Math.max(y1,p[1])}
  for(let i=0;i<P.count;i++){const X=P.getX(i),Y=P.getY(i);let k=1-.13*Math.pow(smooth(.95,1.9,Y),1);if(ar){k*=1-.2*Math.pow(smooth(.75,0,x1-X),2)-.12*Math.pow(smooth(.6,0,X-x0),2);k*=1-.05*smooth(.62,.3,Y)}P.setZ(i,P.getZ(i)*k)}g.rotateY(-Math.PI/2);return crease(g,.62)}
// Adoucit un profil anguleux
const doux=(pts,k=.22)=>{const o=[];pts.forEach((p,i)=>{const a=pts[(i+pts.length-1)%pts.length],c=pts[(i+1)%pts.length],f=q=>{const d=hyp(q[0]-p[0],q[1]-p[1]),t=Math.min(.42,k/d);return[lerp(p[0],q[0],t),lerp(p[1],q[1],t)]},A=f(a),C=f(c);for(let e=0;e<=4;e++){const t=e/4;o.push([(1-t)*(1-t)*A[0]+2*t*(1-t)*p[0]+t*t*C[0],(1-t)*(1-t)*A[1]+2*t*(1-t)*p[1]+t*t*C[1]])}});return o};
const I4=new THREE.Matrix4();
const carCache={};
function carGeo(t){if(carCache[t])return carCache[t];if(t!=='bajaj')return carCache[t]=voiture(t);const V=VT[t],b=new Carr(),W=V.W,G=0x1c2a33,K=0x24262a,w2=W/2,L=V.L/2,c=0xfefefe;b.R=.4;let ax=2;
  if(V.shape==='bajaj'){b.geo(ext(doux([[-1.35,.3],[-1.35,.98],[-.35,.98],[-.22,.42],[.55,.42],[.82,1.02],[1.12,.95],[1.32,.3]],.12),W,.09),I4,c);b.geo(ext(doux([[-1.42,1.48],[-1.3,1.72],[.5,1.76],[.92,1.5]],.18),W+.04,.08),I4,0xf0c040);for(const q of[-1,1]){b.rbox(q*.6,1.22,.8,.05,.62,.05,K,-.15);b.rbox(q*.6,1.22,-.45,.05,.6,.05,K);b.rbox(q*.6,1.22,-1.28,.05,.6,.05,K)}b.rbox(0,1.27,.86,1.15,.5,.03,0x4a6a78,-.15);b.rbox(0,.72,-.75,1.1,.16,.5,0x8a2f2a);b.rbox(0,1.2,-1.32,1.15,.5,.04,0x1d1d1d);b.sph(0,.72,1.24,.13,.13,.06,0xfffbe6);ax=.95}
  b.sync();const m=rgb(c);for(let i=0;i<b.p.length;i+=3)if(b.c[i]===m[0]&&b.c[i+2]===m[2]){b.v[i]=.3;b.v[i+1]=1}
  const r=finV(b,null,ax,-ax,V);if(t==='bajaj')r.pos=[[0,ax],[-(w2-.1),-ax+.1],[w2-.1,-ax+.1]];return carCache[t]=r}
const _pv=new THREE.Vector3(),SIEGE={berline:[.39,.44,.1],'4x4':[.44,.7,.22],pickup:[.42,.63,.4],minibus:[.43,.63,.98],bus:[.5,.88,2.2],bajaj:[0,.62,.05]};
const cars=[];
class Car{constructor(type,x,z,h,color){const V=this.V=VT[type];this.type=type;this.color=color??(type==='police'?0xf5f7f8:type==='bajaj'?pick([0x1d5fa0,0xc8322b,0x0a8a4a]):type==='minibus'||type==='bus'?pick([0x1d6fc0,0x0a8a4a,0xc8322b]):type==='camion'?pick([0xc8322b,0x1f5f9a,0xe0a020]):type==='tout'?pick([0xf2f2ee,0xf2f2ee,0xd9c7a0,0x4a4e52]):pick(COUL));
    const G=this.G=carGeo(type),mt=peinture(this.color);this.g=new THREE.Group();const m=this.m=new THREE.Mesh(G.g,mt);m.castShadow=m.receiveShadow=true;this.g.add(m);this.wh=[];
    const f=this.f=new THREE.Mesh(G.far,mt);f.visible=false;f.castShadow=true;this.g.add(f);if(G.v){const q=this.gl=new THREE.Mesh(G.v,VGLACE);q.renderOrder=2;this.g.add(q)}
    for(const[wx,wz]of G.pos){const w=new THREE.Mesh(roueG(V.wr),mt);w.position.set(wx,V.wr,wz);w.rotation.order='YXZ';w.sgn=wx>0?0:Math.PI;w.castShadow=true;this.g.add(w);this.wh.push(w)}
    this.x=x;this.z=z;this.h=h;this.vx=this.vz=0;this.y=ground(x,z);this.vy=0;this.hp=V.hp;this.st=0;this.spin=0;this.thr=this.in=this.hand=0;this.drv=null;this.pit=this.rol=0;scene.add(this.g);cars.push(this);this.place(0)}
  get spd(){return this.vx*Math.sin(this.h)+this.vz*Math.cos(this.h)}
  remove(){scene.remove(this.g);if(this.pil)scene.remove(this.pil.g);const i=cars.indexOf(this);if(i>=0)cars.splice(i,1);this.dead=true}
  teinte(c){this.color=c;this.m.material=this.f.material=peinture(c)}
  // détail selon la distance, et conducteur visible derrière les vitres
  vue(d,dt){const pr=d<58*HQ;if(this.pr!==pr){this.pr=pr;this.m.visible=pr;if(this.gl)this.gl.visible=pr;for(const w of this.wh)w.visible=pr;this.f.visible=!pr}
    const D=SIEGE[this.V.shape],w=this.drv&&d<48*HQ&&D;if(w&&!this.pil){this.pil=new Human(this.drv==='moi'?G.hero.geo:this.drv==='cop'?AGENT:civil(rnd()<.8?'h':'f'));if(this.pil.lots.length>1)this.pil.lots=[this.pil.lots[1]];scene.add(this.pil.g)}else if(!w&&this.pil){scene.remove(this.pil.g);this.pil=null}
    if(this.pil){const p=this.pil;p.anim(dt||.016,0,'volant');_pv.set(D[0],D[1]+.08,D[2]).applyMatrix4(this.g.matrixWorld);p.g.position.copy(_pv);p.g.rotation.copy(this.g.rotation);p.g.scale.setScalar(.94)}}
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
    this.g.position.set(this.x,this.y,this.z);this.g.rotation.set(this.pit,this.h,this.rol,'YXZ');for(let i=0;i<this.wh.length;i++){const w=this.wh[i];w.rotation.x=w.sgn?-this.spin:this.spin;w.rotation.y=w.sgn+(i<(this.wh.length===3?1:2)?-this.st*.45:0)}}}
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
