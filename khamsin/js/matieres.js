// Matières : textures peintes par programme, reliefs, reflets du ciel et végétation à feuilles découpées.
const noiseT=(()=>{const S=256,d=new Uint8Array(S*S*4);const vn=(x,y,p)=>{const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g),h=(a,b)=>hash2(((a%p)+p)%p+p*7,((b%p)+p)%p);return lerp(lerp(h(i,j),h(i+1,j),u),lerp(h(i,j+1),h(i+1,j+1),u),v)};
  const F=(x,y,p,o)=>{let s=0,a=.5,t=0;for(let k=0;k<o;k++){s+=a*vn(x*p,y*p,p);t+=a;a*=.55;p*=2}return s/t};
  for(let j=0;j<S;j++)for(let i=0;i<S;i++){const x=i/S,y=j/S,k=(j*S+i)*4;d[k]=clamp((F(x,y,4,6)-.5)*1.9+.5,0,1)*255;d[k+1]=clamp((F(x,y,16,4)-.5)*1.8+.5,0,1)*255;d[k+2]=clamp((F(x,y,64,2)-.5)*1.5+.5,0,1)*255;d[k+3]=255}
  const t=new THREE.DataTexture(d,S,S);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t})();
const gris=(w,h,draw)=>{const t=tex(w,h,draw);t.colorSpace=THREE.NoColorSpace;t.anisotropy=8;return t};
// Enduit à la chaux : taches, coulures, fissures, plaques écaillées (couleur et relief dessinés ensemble)
const enduit=(()=>{const S=1024,ops=[];for(let i=0;i<11;i++){const x=rnd()*S,y=rnd()*S,r=i<3?rr(46,80):rr(6,24),p=[];for(let k=0;k<26;k++)p.push(r*(.55+.6*noise(i*7+Math.cos(k/26*TAU)*2.2+9,Math.sin(k/26*TAU)*2.2+9)));ops.push([x,y,p])}
  const crk=[];for(let i=0;i<15;i++){let x=rnd()*S,y=rnd()*S,a=rnd()*TAU;const l=[[x,y]];for(let k=0;k<rr(6,20);k++){a+=rr(-.7,.7);x+=Math.cos(a)*14;y+=Math.sin(a)*14;l.push([x,y])}crk.push(l)}
  const blob=(g,[x,y,p],k)=>{g.beginPath();p.forEach((r,i)=>{const a=i/p.length*TAU;g.lineTo(x+Math.cos(a)*r*k,y+Math.sin(a)*r*k*.8)});g.closePath();g.fill()};
  const cracks=(g,c)=>{g.strokeStyle=c;g.lineWidth=1.4;for(const l of crk){g.beginPath();l.forEach(p=>g.lineTo(...p));g.stroke()}};
  const c=tex(S,S,g=>{g.fillStyle='#f6f3ee';g.fillRect(0,0,S,S);for(let i=0;i<1500;i++){g.fillStyle=`rgba(${rnd()<.5?'126,98,66':'255,255,252'},${rnd()*.07})`;g.beginPath();g.ellipse(rnd()*S,rnd()*S,rr(4,46),rr(3,26),rnd()*3,0,TAU);g.fill()}
    for(let i=0;i<60;i++){const x=rnd()*S,y=rnd()*S,h=rr(60,300),q=g.createLinearGradient(0,y,0,y+h);q.addColorStop(0,'rgba(92,66,42,.2)');q.addColorStop(1,'rgba(92,66,42,0)');g.fillStyle=q;g.fillRect(x,y,rr(2,12),h)}
    g.fillStyle='rgba(255,255,255,.6)';ops.forEach(o=>blob(g,o,1.12));ops.forEach((o,i)=>{g.fillStyle=['#d6c8b0','#cdbda4','#dccfb8'][i%3];blob(g,o,1)});cracks(g,'rgba(70,52,38,.5)')});
  const b=gris(S,S,g=>{g.fillStyle='#999';g.fillRect(0,0,S,S);for(let i=0;i<5200;i++){const v=110+rnd()*90|0;g.fillStyle=`rgba(${v},${v},${v},.35)`;g.fillRect(rnd()*S,rnd()*S,rr(1,8),rr(1,5))}g.fillStyle='#6e6e6e';ops.forEach(o=>blob(g,o,1));cracks(g,'#111')});c.anisotropy=8;return[c,b]})();
const tole=(()=>{const S=512,n=26,rouille=[];for(let i=0;i<70;i++)rouille.push([rnd()*S,rnd()*S,rr(3,26),rr(14,90),rnd()*.36]);
  const c=tex(S,S,g=>{for(let k=0;k<n;k++){const x=k*S/n,q=g.createLinearGradient(x,0,x+S/n,0);q.addColorStop(0,'#cfcac2');q.addColorStop(.3,'#fff');q.addColorStop(.75,'#b7b0a6');q.addColorStop(1,'#cfcac2');g.fillStyle=q;g.fillRect(x,0,S/n+1,S)}
    for(const[x,y,w,h,a]of rouille){const q=g.createLinearGradient(0,y,0,y+h);q.addColorStop(0,`rgba(124,58,22,${a})`);q.addColorStop(1,'rgba(124,58,22,0)');g.fillStyle=q;g.fillRect(x,y,w,h)}g.fillStyle='rgba(50,34,24,.55)';g.fillRect(0,S/2-2,S,3);g.fillRect(0,S-3,S,3);for(let k=0;k<n;k+=3)for(const y of[S/2-12,S-14]){g.fillStyle='rgba(60,40,30,.8)';g.fillRect(k*S/n+5,y,3,3)}});
  const b=gris(S,S,g=>{for(let k=0;k<n;k++){const x=k*S/n,q=g.createLinearGradient(x,0,x+S/n,0);q.addColorStop(0,'#000');q.addColorStop(.5,'#fff');q.addColorStop(1,'#000');g.fillStyle=q;g.fillRect(x,0,S/n+1,S)}});c.anisotropy=8;return[c,b]})();
const bois=(()=>{const S=512,n=40;const c=tex(S,S,g=>{g.fillStyle='#fff';g.fillRect(0,0,S,S);for(let k=0;k<n;k++){const y=k*S/n,q=g.createLinearGradient(0,y,0,y+S/n);q.addColorStop(0,'#fff');q.addColorStop(.7,'#d8d2c8');q.addColorStop(.86,'#6a6058');q.addColorStop(1,'#8f867c');g.fillStyle=q;g.fillRect(0,y,S,S/n+1)}for(let i=0;i<240;i++){g.fillStyle=`rgba(${rnd()<.5?'190,170,140':'70,50,36'},${rnd()*.28})`;g.fillRect(rnd()*S,rnd()*S,rr(4,60),rr(1,4))}});
  const b=gris(S,S,g=>{for(let k=0;k<n;k++){const y=k*S/n,q=g.createLinearGradient(0,y,0,y+S/n);q.addColorStop(0,'#eee');q.addColorStop(.8,'#777');q.addColorStop(1,'#000');g.fillStyle=q;g.fillRect(0,y,S,S/n+1)}});return[c,b]})();
const claustraT=tex(256,256,g=>{g.fillStyle='#e9dfcb';g.fillRect(0,0,256,256);for(let i=0;i<8;i++)for(let j=0;j<8;j++){g.fillStyle='#3a2f27';g.save();g.translate(i*32+16,j*32+16);g.rotate(Math.PI/4);g.fillRect(-8,-8,16,16);g.restore()}});
const bitume=tex(512,512,(g,w,h)=>{g.fillStyle='#e8e4de';g.fillRect(0,0,w,h);for(let i=0;i<15000;i++){const v=rnd();g.fillStyle=`rgba(${v<.33?'255,248,236':v<.7?'40,36,34':'190,150,104'},${rnd()*.3})`;g.fillRect(rnd()*w,rnd()*h,1+rnd()*2.4,1+rnd()*2.4)}g.strokeStyle='rgba(30,26,24,.6)';for(let i=0;i<7;i++){let x=rnd()*w,y=rnd()*h;g.beginPath();g.moveTo(x,y);for(let k=0;k<14;k++){x+=rr(-16,16);y+=rr(4,18);g.lineTo(x,y)}g.stroke()}});bitume.anisotropy=8;
const solT=tex(512,512,(g,w,h)=>{g.fillStyle='#ece6db';g.fillRect(0,0,w,h);for(let i=0;i<7000;i++){const v=rnd();g.fillStyle=`rgba(${v<.4?'255,250,240':v<.8?'112,86,62':'60,50,44'},${rnd()*.26})`;const r=rnd()<.03?rr(3,7):rr(.6,2.2);g.beginPath();g.ellipse(rnd()*w,rnd()*h,r,r*.7,rnd()*3,0,TAU);g.fill()}});solT.anisotropy=8;
// Feuillage : palme (moitié gauche), écorce (bas droite), bouquet de feuilles (haut droite)
const feuT=tex(1024,1024,(g)=>{g.clearRect(0,0,1024,1024);g.lineCap='round';
  for(let k=0;k<120;k++){const y=1000-k*8,t=k/120,l=Math.sin(Math.min(1,t*1.25+.16)*Math.PI*.82)*236+14;for(const q of[-1,1]){const c=['#6f8b3c','#8aa04a','#5a7a34','#a7a55a'][k*7%4];g.strokeStyle=c;g.lineWidth=rr(5,8);g.beginPath();g.moveTo(256,y);g.quadraticCurveTo(256+q*l*.55,y-38,256+q*l,y-rr(2,40));g.stroke()}}g.strokeStyle='#b99c5c';g.lineWidth=11;g.beginPath();g.moveTo(256,1024);g.lineTo(256,40);g.stroke();
  g.fillStyle='#8f7455';g.fillRect(512,512,512,512);for(let j=0;j<16;j++)for(let i=0;i<9;i++){g.fillStyle=['#a58a68','#7a6046','#94785a'][(i+j*2)%3];g.beginPath();const x=512+i*64+(j%2)*32,y=528+j*32;g.moveTo(x-32,y);g.lineTo(x,y+32);g.lineTo(x+32,y);g.lineTo(x,y-16);g.fill();g.strokeStyle='rgba(50,34,22,.65)';g.lineWidth=3;g.stroke()}
  for(let i=0;i<620;i++){const a=rnd()*TAU,r=Math.sqrt(rnd())*225,x=768+Math.cos(a)*r,y=256+Math.sin(a)*r;g.fillStyle=['#fff','#d9e0c4','#b9c69c','#e9e6c8'][i%4];g.save();g.translate(x,y);g.rotate(rnd()*TAU);g.beginPath();g.ellipse(0,0,rr(9,17),rr(3.5,6.5),0,0,TAU);g.fill();g.restore()}},false);feuT.anisotropy=8;

// Salissures à grande échelle en coordonnées du monde, communes à toutes les matières
const PH={on:0},PHU={cT:{value:noiseT},sT:{value:noiseT},snT:{value:noiseT},rT:{value:noiseT},fT:{value:noiseT}};
function patine(m,mode='mur'){m.onBeforeCompile=s=>{s.uniforms.nT={value:noiseT};Object.assign(s.uniforms,PHU);if(PH.on)s.fragmentShader='#define PHOTO\n#define CORAIL '+(mode==='mur'?1:0)+'\n'+s.fragmentShader;
  s.vertexShader=s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;varying vec3 vNW;').replace('#include <project_vertex>','#include <project_vertex>\nvec4 wq=vec4(transformed,1.);vec3 nq=objectNormal;\n#ifdef USE_INSTANCING\nwq=instanceMatrix*wq;nq=mat3(instanceMatrix)*nq;\n#endif\nvW=(modelMatrix*wq).xyz;vNW=mat3(modelMatrix)*nq;');
  s.fragmentShader=s.fragmentShader.replace('#include <common>','#include <common>\nuniform sampler2D nT,cT,sT,snT,rT,fT;varying vec3 vW;varying vec3 vNW;').replace('#include <color_fragment>','#include <color_fragment>\n'+({
   mur:`vec2 q=abs(vNW.y)>.6?vW.xz:vec2(vW.x+vW.z,vW.y);float a=texture2D(nT,q*.037).r,b=texture2D(nT,q*.19).g;diffuseColor.rgb*=mix(vec3(.80,.74,.66),vec3(1.08,1.07,1.05),smoothstep(.2,.75,a*.65+b*.35));
#ifdef PHOTO
// l'enduit tombe par plaques et laisse voir la pierre de corail ; salissures qui montent du sol et coulures
if(abs(vNW.y)<.6&&CORAIL>0){float d=texture2D(nT,q*.011+.37).r,g=texture2D(nT,q*.31).g,k=d*.5+a*.32+g*.18,m=smoothstep(.655,.672,k);vec3 co=texture2D(cT,q*.55).rgb*2.*vec3(.52,.47,.40);float bord=smoothstep(.63,.655,k)*(1.-m);diffuseColor.rgb*=1.+bord*.22;diffuseColor.rgb=mix(diffuseColor.rgb,co,m);} if(abs(vNW.y)<.6){float cl=texture2D(nT,vec2(q.x*.42,q.y*.018)).g;diffuseColor.rgb*=mix(vec3(1.),vec3(.70,.64,.56),smoothstep(.55,.85,cl)*.55);}
#endif
`,
   sol:'vec4 a=texture2D(nT,vW.xz*.021),b=texture2D(nT,vW.xz*.16),c=texture2D(nT,vW.xz*.9);diffuseColor.rgb*=mix(.72,1.16,a.r*.5+b.g*.3+c.b*.2);',
   route:`vec4 a=texture2D(nT,vW.xz*.021),b=texture2D(nT,vW.xz*.16);diffuseColor.rgb*=mix(.68,1.2,a.r*.6+b.g*.4);
#ifdef PHOTO
float ck=smoothstep(.5,.72,texture2D(nT,vW.xz*.008+.2).r*.7+b.r*.3);diffuseColor.rgb*=mix(vec3(1.),min(vec3(1.25),texture2D(fT,vW.xz*.19).rgb*2.),ck);float sb=smoothstep(.56,.74,texture2D(nT,vW.xz*.05+.6).r*.6+b.g*.4);diffuseColor.rgb=mix(diffuseColor.rgb,texture2D(sT,vW.xz*.3).rgb*vec3(1.0,.74,.46),sb*.42);
#endif
`,
   terre:`vec4 a=texture2D(nT,vW.xz*.013),b=texture2D(nT,vW.xz*.11),c=texture2D(nT,vW.xz*1.7);float up=normalize(vNW).y,st=1.-smoothstep(.72,.93,up);
     float strat=texture2D(nT,vec2((vW.x+vW.z)*.008,vW.y*.09+a.r*.25)).g;vec3 roc=diffuseColor.rgb*mix(vec3(.5,.45,.43),vec3(1.12,1.02,.92),strat*.6+b.r*.4);
     vec3 sab=diffuseColor.rgb*mix(.76,1.18,a.r*.4+b.g*.35+c.b*.25);float cail=smoothstep(.70,.78,c.g)*(1.-st);sab=mix(sab,sab*vec3(.6,.56,.54),cail*.45);
#ifdef PHOTO
vec3 s1=texture2D(sT,vW.xz*.31).rgb,s2=texture2D(sT,vW.zx*.043+.3).rgb;vec3 ph=mix(s1,s2,.4)*2.;sab*=mix(vec3(1.),ph,.9);vec3 an=abs(normalize(vNW));vec2 rq=an.x>an.z?vW.zy:vW.xy;vec3 r1=texture2D(rT,rq*.07).rgb*texture2D(rT,rq*.013+.4).rgb*4.;roc*=mix(vec3(1.),r1,.85);
#endif
diffuseColor.rgb=mix(sab,roc,st);`}[mode==='lisse'?'mur':mode]));
  if(mode==='terre')s.fragmentShader=s.fragmentShader.replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
#ifdef PHOTO
{vec3 nn=texture2D(snT,vW.xz*.31).xyz*2.-1.;normal=normalize(normal+mat3(viewMatrix)*vec3(nn.x,0.,-nn.y)*.7);}
#endif`)};m.customProgramCacheKey=()=>mode+PH.on;return m}
// Photographies de matières (Poly Haven, licence CC0). Moyenne ramenée à 0,5 : la teinte vient des couleurs du jeu.
async function photos(){const L=async(n,c)=>{const im=new Image();im.src='donnees/mat/'+n+'.jpg';await im.decode();const t=new THREE.Texture(im);t.colorSpace=c?THREE.SRGBColorSpace:THREE.NoColorSpace;t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=8;t.needsUpdate=true;return t};
  const N=['enduit','corail','tole','rideau','bord','route','fissure','dalle','sable','roche'],Q=['enduit','tole','rideau','bord','route','dalle','sable'],[A,B]=await Promise.all([Promise.all(N.map(n=>L(n,1))),Promise.all(Q.map(n=>L(n+'_n',0)))]),T={},R={};N.forEach((n,i)=>T[n]=A[i]);Q.forEach((n,i)=>R[n]=B[i]);
  PHU.cT.value=T.corail;PHU.sT.value=T.sable;PHU.snT.value=R.sable;PHU.rT.value=T.roche;PHU.fT.value=T.fissure;PH.on=1;
  for(const[m,n,k,ns,rot]of[['plaster','enduit',1.3,1.1],['tole','tole',2,1.2],['rideau','rideau',2,1.1],['bord','bord',2.3,.8],['road','route',1,.8],['mark','route',1,.5],['sol','dalle',2.2,.9],['piste','sable',1.6,1]]){const M0=M[m],a=T[n].clone(),b=R[n].clone();for(const t of[a,b]){t.repeat.set(k,k);t.needsUpdate=true}M0.map=a;M0.normalMap=b;M0.bumpMap=null;M0.normalScale.set(ns,ns);M0.color.setScalar(2);M0.needsUpdate=true}
  M.terrain.needsUpdate=M.plain.needsUpdate=true}
const std=o=>new THREE.MeshStandardMaterial({vertexColors:true,roughness:.92,envMapIntensity:.35,...o});
const M={plaster:patine(std({map:enduit[0],bumpMap:enduit[1],bumpScale:2.2})),tole:patine(std({map:tole[0],bumpMap:tole[1],bumpScale:5,roughness:.6,metalness:.25,envMapIntensity:.6}),'lisse'),
  bois:patine(std({map:bois[0],bumpMap:bois[1],bumpScale:3,roughness:.75}),'lisse'),claustra:std({map:claustraT}),plain:patine(std({roughness:.8}),'lisse'),
  voile:std({side:THREE.DoubleSide,roughness:.7}),glass:std({roughness:.12,metalness:.35,envMapIntensity:1.1}),lit:std({roughness:.25,envMapIntensity:.8,emissive:0xffb050,emissiveIntensity:0}),
  rideau:patine(std({map:bois[0],bumpMap:bois[1],bumpScale:3,roughness:.6,metalness:.2,envMapIntensity:.5}),'lisse'),bord:std({map:bois[0],roughness:.62,envMapIntensity:.5}),piste:patine(std({map:solT,roughness:1}),'sol'),
  sol:patine(std({map:solT,roughness:1}),'sol'),road:patine(std({map:bitume,roughness:.88,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}),'route'),mark:patine(std({map:bitume,polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8}),'route'),
  sign:new THREE.MeshStandardMaterial({map:signT,roughness:.6,envMapIntensity:.4,emissive:0xffffff,emissiveMap:signT,emissiveIntensity:.05}),
  leaf:std({map:feuT,alphaTest:.45,side:THREE.DoubleSide,roughness:.8}),car:std({roughness:.3,metalness:.2,envMapIntensity:1.15}),mat:std({roughness:.85,envMapIntensity:.4}),
  terrain:patine(std({roughness:1,envMapIntensity:.25}),'terre')};
delete M.sign.vertexColors;

// Tube lofté le long d'un tracé : pts = [x,y,z,rx,ry]
function tube(b,pts,hex,seg=10){const V=THREE.Vector3,n=pts.length,A=new V(...pts[0]),Z=new V(pts[n-1][0],pts[n-1][1],pts[n-1][2]),D=Z.clone().sub(A).normalize(),ref=Math.abs(D.y)>.75?new V(0,0,1):new V(0,1,0),c=rgb(hex),s0=b.p.length/3;
  for(let i=0;i<n;i++){const p=pts[i],a=pts[Math.max(0,i-1)],e=pts[Math.min(n-1,i+1)],t=new V(e[0]-a[0],e[1]-a[1],e[2]-a[2]).normalize(),r=ref.clone().cross(t).normalize(),u=t.clone().cross(r);
    const sl=(a[3]+a[4]-e[3]-e[4])/2/(hyp(e[0]-a[0],e[1]-a[1],e[2]-a[2])||1);
    for(let k=0;k<=seg;k++){const q=k/seg*TAU,C=Math.cos(q),S=Math.sin(q);b.p.push(p[0]+r.x*C*p[3]+u.x*S*p[4],p[1]+r.y*C*p[3]+u.y*S*p[4],p[2]+r.z*C*p[3]+u.z*S*p[4]);
      const N=r.clone().multiplyScalar(C/Math.max(p[3],.001)).addScaledVector(u,S/Math.max(p[4],.001)).normalize().addScaledVector(t,sl).normalize();b.n.push(N.x,N.y,N.z);b.c.push(...c);b.u.push(k/seg,i/(n-1))}
    if(i)for(let k=0;k<seg;k++){const w=s0+(i-1)*(seg+1)+k,h=w+seg+1;b.i.push(w,w+1,h,w+1,h+1,h)}}return b}
const reUV=(b,s,f)=>{for(let k=s;k<b.u.length/2;k++){const[u,v]=f(b.u[k*2],b.u[k*2+1]);b.u[k*2]=u;b.u[k*2+1]=v}};
// Normales lissées sauf sur les arêtes vives
function crease(g,ang=.75){g=g.index?g.toNonIndexed():g;const P=g.attributes.position,n=P.count,fn=[],map=new Map(),a=new THREE.Vector3(),b=new THREE.Vector3(),c=new THREE.Vector3(),key=i=>Math.round(P.getX(i)*500)+','+Math.round(P.getY(i)*500)+','+Math.round(P.getZ(i)*500);
  for(let i=0;i<n;i+=3){a.fromBufferAttribute(P,i);b.fromBufferAttribute(P,i+1).sub(a);c.fromBufferAttribute(P,i+2).sub(a);const N=b.clone().cross(c);fn.push(N);for(let k=0;k<3;k++){const q=key(i+k);if(!map.has(q))map.set(q,[]);map.get(q).push(N)}}
  const o=new Float32Array(n*3),L=Math.cos(ang);for(let i=0;i<n;i++){const N=fn[i/3|0],nl=N.length()||1,s=new THREE.Vector3();for(const q of map.get(key(i)))if(q.dot(N)>=L*nl*(q.length()||1))s.add(q);if(s.lengthSq()<1e-16)s.set(0,1,0);s.normalize();o.set([s.x,s.y,s.z],i*3)}g.setAttribute('normal',new THREE.BufferAttribute(o,3));return g}

function palmGeo(){const p=new Builder(),pts=[];for(let i=0;i<=8;i++){const t=i/8;pts.push([Math.sin(t*1.5)*.85,t*7.6,0,.24-.09*t+(i===0?.09:0),.24-.09*t+(i===0?.09:0)])}tube(p,pts,0xf0e6d8,10);reUV(p,0,(u,v)=>[.505+u*.49,.01+(v*3%1)*.48]);
  const cx=pts[8][0],cy=7.5;for(let i=0;i<22;i++){const a=i*2.399,up=i<8?1:i<16?.55:-.05,len=rr(2.7,3.5),w=.62,dead=i>19,col=dead?rgb(0xb99a62):rgb([0xffffff,0xe6ecc8,0xf6f0c0][i%3]),sa=Math.sin(a),ca=Math.cos(a);let r=0,y=0,an=up*1.05+.1;const row=[];for(let s=0;s<=5;s++){row.push([r,y]);r+=Math.cos(an)*len/5;y+=Math.sin(an)*len/5;an-=dead?.55:.36}
    for(const q of[-1,1])for(let s=0;s<5;s++){const P=(k,o)=>{const[R,Y]=row[k];return[cx+sa*R+ca*q*w*o,cy+Y-o*.2,ca*R-sa*q*w*o]};const n=[sa*.3,.9,ca*.3],v0=s/5,v1=(s+1)/5;p.quad(P(s,0),P(s,1),P(s+1,1),P(s+1,0),n,col,col,[.25,v0,.25+q*.245,v0,.25+q*.245,v1,.25,v1])}}
  for(let i=0;i<14;i++){const s=p.u.length/2;p.sph(cx+Math.cos(i*1.3)*.3,7.1-(i%3)*.12,Math.sin(i*1.3)*.3,.1,.12,.1,0xc07a2c);reUV(p,s,()=>[.75,.25])}return p.build()}
// Cartes de feuilles ; plat : acacia en parasol, sinon houppier rond (neem)
function arbreGeo(plat){const p=new Builder(),br=(pts)=>{const s=p.u.length/2;tube(p,pts,0xb5a08a,7);reUV(p,s,(u,v)=>[.51+u*.48,.02+v*.45])},H0=plat?1.5:1.9;br([[0,-.2,0,.2,.2],[.05,.7,.03,.14,.14],[.02,H0,0,.12,.12]]);
  for(let i=0;i<5;i++){const a=i*TAU/5+.4,R=plat?1.5:1.1,h=plat?3.3:3.6;br([[0,H0-.1,0,.09,.09],[Math.cos(a)*R*.45,H0+(h-H0)*.6,Math.sin(a)*R*.45,.055,.055],[Math.cos(a)*R,h,Math.sin(a)*R,.02,.02]])}
  const N=plat?34:46;for(let i=0;i<N;i++){const a=i*2.399,t=Math.sqrt((i+.5)/N);let x,y,z,n;if(plat){const R=t*2.5;x=Math.cos(a)*R;z=Math.sin(a)*R;y=3.6-t*t*.5+(i%4)*.13;n=new THREE.Vector3(x*.12,1,z*.12)}else{const v=1-2*(i+.5)/N,R=Math.sqrt(1-v*v);n=new THREE.Vector3(Math.cos(a)*R,v,Math.sin(a)*R);x=n.x*1.65;y=4+v*1.35;z=n.z*1.65;n.y+=.45}
    n.normalize();const tx=new THREE.Vector3(rr(-1,1),rr(-.2,.2),rr(-1,1)).cross(n).normalize(),s=plat?rr(.8,1.2):rr(.75,1.05);const f=n.clone();if(plat)f.add(new THREE.Vector3(rr(-.4,.4),0,rr(-.4,.4)));else f.add(new THREE.Vector3(rr(-.8,.8),rr(-.4,.4),rr(-.8,.8)));f.normalize();const bx=tx.addScaledVector(f,-tx.dot(f)).normalize(),by=f.clone().cross(bx),q=(u,v)=>[x+(bx.x*u+by.x*v)*s,y+(bx.y*u+by.y*v)*s,z+(bx.z*u+by.z*v)*s],c=rgb(plat?[0x8f9a58,0xa3a868,0x7a8a4a][i%3]:[0x5f8440,0x76984c,0x4d7236][i%3]);
    p.quad(q(-1,-1),q(1,-1),q(1,1),q(-1,1),[n.x,n.y,n.z],c,c,[.5,.5,1,.5,1,1,.5,1])}return p.build()}
