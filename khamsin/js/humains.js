// Foule : tous les humains d'un même modèle partent en un seul appel de dessin ; les os de chacun sont une ligne de texture.
const OSP=[-1,0,1,1,3,1,5,0,7,0,9,8,10,4,6],NO=15,HMAX=320;
const HUMS=new Set(),LOTS={},boneData=new Float32Array(NO*3*4*HMAX);let boneTex,M_H,M_HD,atlasT;
const SKIN=`attribute vec4 aJ;attribute vec4 aW;attribute vec2 aZ;attribute float iS;attribute vec3 iA;attribute vec3 iB;attribute vec3 iC;attribute vec3 iP;uniform highp sampler2D bT;varying vec3 vT;
 mat4 os(float j){int s=int(iS+.5),x=int(j+.5)*3;vec4 a=texelFetch(bT,ivec2(x,s),0),b=texelFetch(bT,ivec2(x+1,s),0),c=texelFetch(bT,ivec2(x+2,s),0);return mat4(a.x,b.x,c.x,0.,a.y,b.y,c.y,0.,a.z,b.z,c.z,0.,a.w,b.w,c.w,1.);}
 mat4 peauM(){vec4 w=aW/(aW.x+aW.y+aW.z+aW.w);return os(aJ.x)*w.x+os(aJ.y)*w.y+os(aJ.z)*w.z+os(aJ.w)*w.w;}`;
function initHumains(img){atlasT=new THREE.Texture(img);atlasT.colorSpace=THREE.SRGBColorSpace;atlasT.anisotropy=8;atlasT.needsUpdate=true;
  boneTex=new THREE.DataTexture(boneData,NO*3,HMAX,THREE.RGBAFormat,THREE.FloatType);boneTex.needsUpdate=true;
  const patch=(m,col)=>{m.onBeforeCompile=s=>{s.uniforms.bT={value:boneTex};s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\n'+SKIN)
      .replace('#include <beginnormal_vertex>','mat4 SK=peauM();vec3 objectNormal=normalize(mat3(SK)*(normal/127.));')
      .replace('#include <begin_vertex>',(col?'':'mat4 SK=peauM();')+'vec3 transformed=(SK*vec4(position/12000.,1.)).xyz;float zo=floor(aZ.x+.5);vT=(zo<.5?iP:zo<1.5?iA:zo<2.5?iB:zo>3.5?iC:vec3(1.))*aZ.y/200.;');
      if(col)s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vT;').replace('#include <map_fragment>','#include <map_fragment>\ndiffuseColor.rgb*=vT;')};return m};
  M_H=patch(new THREE.MeshStandardMaterial({map:atlasT,roughness:.78,envMapIntensity:.45,side:THREE.DoubleSide}),1);M_HD=patch(new THREE.MeshDepthMaterial({depthPacking:THREE.RGBADepthPacking,side:THREE.DoubleSide}),0);
  const s=atob(HUM_BIN),u=new Uint8Array(s.length);for(let i=0;i<s.length;i++)u[i]=s.charCodeAt(i);let o=0;const take=(T,n)=>{const a=new T(u.buffer,o,n);o+=Math.ceil(a.byteLength/4)*4;return a};
  for(const[n,m]of Object.entries(HUM_META)){LOTS[n]=m.l.map(([nv,ni])=>{const g=new THREE.InstancedBufferGeometry(),A=(k,a,z)=>g.setAttribute(k,new THREE.BufferAttribute(a,z));A('position',take(Int16Array,nv*3),3);const N=take(Int8Array,nv*4);A('normal',N,4);
      const uv=new THREE.BufferAttribute(take(Uint16Array,nv*2),2,true);g.setAttribute('uv',uv);A('aJ',take(Uint8Array,nv*4),4);g.setAttribute('aW',new THREE.BufferAttribute(take(Uint8Array,nv*4),4,true));A('aZ',take(Uint8Array,nv*4),4);g.setIndex(new THREE.BufferAttribute(take(Uint16Array,ni),1));
      const L={n:0,g,max:0},I=(k,z)=>{L[k]=new Float32Array(z*HMAX);const a=new THREE.InstancedBufferAttribute(L[k],z);a.setUsage(THREE.DynamicDrawUsage);g.setAttribute(k,a);L['_'+k]=a};I('iS',1);I('iA',3);I('iB',3);I('iC',3);I('iP',3);g.instanceCount=0;
      const M=L.m=new THREE.Mesh(g,M_H);M.customDepthMaterial=M_HD;M.frustumCulled=false;M.castShadow=M.receiveShadow=true;M.visible=false;return L})}}
function addLots(sc){for(const k in LOTS)LOTS[k].forEach(L=>sc.add(L.m))}

/* Courbes articulaires sur un cycle, en degrés (hanche, genou, cheville), marche puis course */
const GA={h:[30,29,25,18,10,3,-4,-9,-11,-6,4,16,26,32,34,32],k:[5,12,17,15,9,5,4,6,13,30,48,60,58,42,20,6],c:[0,-5,-1,4,7,9,11,12,6,-10,-17,-10,-2,2,2,1]},GR={h:[35,33,27,17,6,-4,-10,-8,0,14,30,43,50,50,45,39],k:[20,32,40,38,30,22,20,35,60,85,100,100,85,60,32,18],c:[5,12,20,22,12,-8,-20,-15,-5,0,2,4,5,5,5,5]};
const gait=(T,p)=>{p=((p%1)+1)%1*16;const i=Math.floor(p),f=p-i;return(T[i]*(1-f)+T[(i+1)%16]*f)/57.2958};
const _r=new Float32Array(NO*3),_W=new Float32Array(NO*12);
class Human{constructor(spec){const s=this.s=spec||civil();this.m=s.m;const M=HUM_META[s.m];this.os=M.os;this.H=M.H;this.g=new THREE.Object3D();this.lots=LOTS[s.m];this.dress=s.m[0]==='f'||s.m==='hodan'?.6:s.jupe||/^(h3|h4|idriss)$/.test(s.m)?.72:1;
    const C=h=>{const c=new THREE.Color(h);return[c.r,c.g,c.b]};this.cA=C(s.a??0xffffff);this.cB=C(s.b??0xffffff);this.cC=C(s.c??0xffffff);const q=s.p??1;this.cP=[q,q*(s.p2??1),q*(s.p2??1)*.99];
    this.ph=rnd();this.r=new Float32Array(NO*3);this.act=0;this.v=0;this.bob=0;this.style=Math.floor(rnd()*5);this.sd=rnd()*9;this.slot=-1;this.vu=0;this.L1=M.os[7][1]-M.os[8][1];this.L2=M.os[8][1]-M.os[11][1];HUMS.add(this)}
  anim(dt,v,mode){const R=(i,x,y=0,z=0)=>{const o=i*3;this.r[o]=x;this.r[o+1]=y;this.r[o+2]=z};this.v=lerp(this.v,v,Math.min(1,dt*8));v=this.v;const on=smooth(.12,.7,v),k=smooth(2.2,4.4,v),D=this.dress;
    this.ph+=dt*(v>.1?v/(.78+.5*v)*(D<1?1.12:1):0);this.t=(this.t||0)+dt;const t=this.t+this.sd,p=this.ph,am=clamp(.45+v*.42,.5,1.05)*on*D;let py=0;const leg=(H,K,F,q,o)=>{const a=p+q,h=lerp(gait(GA.h,a),gait(GR.h,a),k)*am,n=lerp(gait(GA.k,a),gait(GR.k,a),k)*Math.min(1,am*1.1),c=lerp(gait(GA.c,a),gait(GR.c,a),k)*am;R(H,-h,0,o*.012);R(K,n+.02);R(F,-c);return this.L1*Math.cos(h)+this.L2*Math.cos(h-n)};
    const y1=leg(7,8,11,0,1),y2=leg(9,10,12,.5,-1);py=Math.max(y1,y2)-this.L1-this.L2+k*.035*Math.abs(Math.sin(p*TAU*2+.6));
    const s=Math.sin(p*TAU+.35),A=on*lerp(.36,.72,k),el=.13+on*lerp(.16,1.35,k);R(3,s*A,0,.03);R(5,-s*A,0,-.03);R(4,-el-Math.max(0,-s)*A*.5);R(6,-el-Math.max(0,s)*A*.5);R(13,0);R(14,0);
    const br=Math.sin(t*1.5)*.012,sw=(1-on)*Math.sin(t*.33);R(0,.02+k*.08,-s*on*.07,on*Math.sin(p*TAU*1)*.03+sw*.03);R(1,.02+k*.1+br,s*on*.13,-on*Math.sin(p*TAU)*.03-sw*.03);R(2,-.03-k*.12,-s*on*.06+(1-on)*(Math.sin(t*.29)*.32+Math.sin(t*.83)*.12),sw*.03);
    if(!mode&&on<.3){const u=1-on/.3,S=this.style;if(S===1){R(5,.35*u,0,-.62*u);R(6,-1.75*u,0,.0);this.r[17]=.9*u}else if(S===2){R(3,-1.0*u,0,.35*u);R(4,-2.25*u,0,-.35*u);this.r[8]=.12*u}else if(S===3){const g=Math.sin(t*2.1),g2=Math.sin(t*3.3+1);R(5,(-.35-.22*g)*u,0,-.12);R(6,(-1.25+.35*g2)*u);R(3,(-.2-.15*g2)*u,0,.1);R(4,(-.9+.3*g)*u)}}
    if(mode==='salut'){R(5,-.25,0,-2.35);R(6,-.25,0,-.45+Math.sin(t*7)*.32);R(2,-.05)}
    if(mode==='parle'){const g=Math.sin(t*2.3),g2=Math.sin(t*3.7+1);R(5,-.45-.3*g,0,-.15);R(6,-1.2+.4*g2);R(3,-.25-.2*g2,0,.12);R(4,-1+.3*g);R(2,.05*g,.1*g2)}
    if(mode==='assis'||mode==='volant'){R(7,-1.52,-.1,.1);R(9,-1.52,.1,-.1);R(8,1.5);R(10,1.5);R(11,0);R(12,0);py=-this.os[7][1]+(mode==='volant'?.0:.47);if(mode==='volant'){R(3,-.95,0,.05);R(5,-.95,0,-.05);R(4,-.62);R(6,-.62);R(0,-.12);R(1,.02)}else{R(3,-.55,0,.08);R(5,-.55,0,-.08);R(4,-.75);R(6,-.75);R(1,.1)}}
    if(mode==='nage'){R(0,1.25);py=-.82;R(3,-2.2+Math.sin(t*4)*.9);R(5,-2.2-Math.sin(t*4)*.9);R(2,-.9);R(7,Math.sin(t*7)*.35);R(9,-Math.sin(t*7)*.35);R(8,.3);R(10,.3)}
    if(mode==='sol'){R(3,-.6,0,1.2);R(5,.2,0,-1.3);R(7,-.3,0,.2);R(8,.5);R(9,.1,0,-.2)}
    if(this.act>0){this.act-=dt;const q=Math.sin(clamp(this.act/.32,0,1)*Math.PI);R(5,-1.5*q-.2,0,-.12);R(6,-1.6*(1-q)-.1);R(3,-.7,0,.2);R(4,-1.7);R(1,.1,.5*q)}
    this.bob=py}
  // os -> lignes de texture (matrices monde)
  ecrire(slot){const g=this.g;g.updateMatrix();const e=g.matrix.elements,r=this.r,O=this.os,W=_W;for(let i=0;i<NO;i++){const a=r[i*3],b=r[i*3+1],c=r[i*3+2],ca=Math.cos(a),sa=Math.sin(a),cb=Math.cos(b),sb=Math.sin(b),cc=Math.cos(c),sc=Math.sin(c);
      const m0=cb*cc,m1=-cb*sc,m2=sb,m3=ca*sc+sa*cc*sb,m4=ca*cc-sa*sc*sb,m5=-sa*cb,m6=sa*sc-ca*cc*sb,m7=sa*cc+ca*sc*sb,m8=ca*cb,p=OSP[i],o=i*12;let R0,R1,R2,R3,R4,R5,R6,R7,R8,X,Y,Z,dx=O[i][0],dy=O[i][1],dz=O[i][2];
      if(p<0){R0=e[0];R1=e[4];R2=e[8];R3=e[1];R4=e[5];R5=e[9];R6=e[2];R7=e[6];R8=e[10];X=e[12];Y=e[13];Z=e[14];dy+=this.bob}else{const q=p*12;R0=W[q];R1=W[q+1];R2=W[q+2];X=W[q+3];R3=W[q+4];R4=W[q+5];R5=W[q+6];Y=W[q+7];R6=W[q+8];R7=W[q+9];R8=W[q+10];Z=W[q+11];dx-=O[p][0];dy-=O[p][1];dz-=O[p][2]}
      W[o+3]=X+R0*dx+R1*dy+R2*dz;W[o+7]=Y+R3*dx+R4*dy+R5*dz;W[o+11]=Z+R6*dx+R7*dy+R8*dz;
      W[o]=R0*m0+R1*m3+R2*m6;W[o+1]=R0*m1+R1*m4+R2*m7;W[o+2]=R0*m2+R1*m5+R2*m8;W[o+4]=R3*m0+R4*m3+R5*m6;W[o+5]=R3*m1+R4*m4+R5*m7;W[o+6]=R3*m2+R4*m5+R5*m8;W[o+8]=R6*m0+R7*m3+R8*m6;W[o+9]=R6*m1+R7*m4+R8*m7;W[o+10]=R6*m2+R7*m5+R8*m8}
    const d=boneData,b=slot*NO*12;for(let i=0;i<NO;i++){const o=i*12,x=O[i][0],y=O[i][1],z=O[i][2];for(let k=0;k<12;k+=4){d[b+o+k]=W[o+k];d[b+o+k+1]=W[o+k+1];d[b+o+k+2]=W[o+k+2];d[b+o+k+3]=W[o+k+3]-W[o+k]*x-W[o+k+1]*y-W[o+k+2]*z}}}}
const _fr=new THREE.Frustum(),_pm4=new THREE.Matrix4(),_sp=new THREE.Sphere(new THREE.Vector3(),1.3);let HQ=1;
function dessinerFoule(cam){_fr.setFromProjectionMatrix(_pm4.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse));for(const k in LOTS)for(const L of LOTS[k])L.n=0;let slot=0,near=0;const c=cam.position,li=[];
  for(const h of HUMS){if(!h.g.parent){if(h.vu)HUMS.delete(h);continue}h.vu=1;if(!h.g.visible)continue;const p=h.g.position,d=hyp(p.x-c.x,p.z-c.z);if(d>170)continue;_sp.center.set(p.x,p.y+.9,p.z);if(d>16&&!_fr.intersectsSphere(_sp))continue;h.d=d;li.push(h)}
  li.sort((a,b)=>a.d-b.d);for(const h of li){if(slot>=HMAX)break;const L=h.lots[h.lots.length>1&&(h.d>17*HQ||near>22*HQ)?1:0];if(h.lots.length>1&&L===h.lots[0])near++;h.ecrire(slot);const n=L.n++;L.iS[n]=slot++;for(let q=0;q<3;q++){L.iA[n*3+q]=h.cA[q];L.iB[n*3+q]=h.cB[q];L.iC[n*3+q]=h.cC[q];L.iP[n*3+q]=h.cP[q]}}
  for(const k in LOTS)for(const L of LOTS[k]){L.g.instanceCount=L.n;L.m.visible=L.n>0;if(L.n)for(const a of['iS','iA','iB','iC','iP'])L['_'+a].needsUpdate=true}boneTex.needsUpdate=true;return slot}

/* ---------- Tenues ---------- */
const TT={haut:[0xf4f0e6,0xe8e0cc,0x9fc2d6,0x2f6a8a,0xb5482a,0x3c7a5a,0xd9a93a,0x7a2f3a,0x2a3448,0xc8d0d4,0x6a7a4a,0xffffff,0xffffff,0x8a9ab4],pant:[0xffffff,0xffffff,0x6a6f7a,0x4a4038,0xd8c8a0,0xb0a088,0x3a4050],mac:[0xffffff,0xffffff,0xc8e6b8,0xffd0b0,0xe0c0e8,0xffe8a8,0xb8d8ff],tete:[0xffffff,0xf2ead8,0x2a3a5a,0x7a1f2a,0xc8a060],
  dirac:[0xd8486a,0x2f8f9a,0xe6a03a,0x8a4ab0,0x3a9a5a,0xc83a2a,0x3a5ab8,0xe88ab0,0xf0d878,0x6ac0c8],clair:[0xffffff,0xffffff,0xffd8c0,0xd8e8ff,0xf0ffd0],voile:[0xe8682a,0x1f4f8a,0x202228,0xf4efe4,0xc89a50,0x8a1f3a,0x2f8f6a,0xe8b83a,0x7a4a9a,0xd86a8a,0x5ab0c0,0x3a2a20]};
const HM=['h1','h1','h2','h2','h3','h3','h4','h5','h5'],HF=['f1','f1','f2','f3','f4'];
function civil(k){const f=k===undefined?rnd()<.46:k==='f',m=pick(f?HF:HM),p=rr(.86,1.22),p2=rr(.95,1.03);if(f)return{m,p,p2,a:pick(m==='f1'||m==='f3'?TT.dirac:TT.clair),b:0xffffff,c:pick(TT.voile)};const jupe=m==='h3'||m==='h4';return{m,p,p2,a:pick(TT.haut),b:pick(jupe?TT.mac:TT.pant),c:pick(TT.tete)}}
const AGENT={m:'agent',a:0x8fb8dc,b:0x39435c,c:0x1c2a48,p:1.05};
const HEROS=[
 {id:'idriss',name:'Idriss',info:'Ancien docker du port. Costaud, encaisse mieux.',hp:140,run:6.6,drive:1,geo:{m:'idriss',a:0xf6f2e8,b:0xffffff,c:0xffffff}},
 {id:'hodan',name:'Hodan',info:'Commerçante aux Caisses. Négocie : gains +20 %.',hp:100,run:6.6,drive:1,pay:1.2,geo:{m:'hodan',a:0xffffff,c:0xe8641e,p:1.12}},
 {id:'daher',name:'Daher',info:'Chauffeur de taxi de Balbala. Véhicules plus vifs.',hp:100,run:7,drive:1.18,geo:{m:'daher',a:0x2f8a5c,b:0x8a94ac,c:0x2f6ea8}}];
