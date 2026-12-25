// Outils de base : hasard, bruit, matériaux, fabrique de géométrie fusionnée.
const clamp=(v,a,b)=>v<a?a:v>b?b:v, lerp=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,v)=>{const t=clamp((v-a)/(b-a),0,1);return t*t*(3-2*t)};
const hyp=Math.hypot, TAU=Math.PI*2;
const wrap=a=>{a=(a+Math.PI)%TAU;if(a<0)a+=TAU;return a-Math.PI};
let seed=1977;
const rnd=()=>{seed=(seed+0x6D2B79F5)|0;let t=Math.imul(seed^seed>>>15,1|seed);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const rr=(a,b)=>a+(b-a)*rnd(), pick=a=>a[Math.floor(rnd()*a.length)];

const hash2=(x,y)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0;h=Math.imul(h^h>>>13,1274126177);return((h^h>>>16)>>>0)/4294967296};
function noise(x,y){const i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j,u=f*f*(3-2*f),v=g*g*(3-2*g);
  return lerp(lerp(hash2(i,j),hash2(i+1,j),u),lerp(hash2(i,j+1),hash2(i+1,j+1),u),v)}
const fbm=(x,y)=>noise(x,y)*.55+noise(x*2.1+7,y*2.1+3)*.28+noise(x*4.3+1,y*4.3+9)*.17;

// Couleurs : hexadécimal sRGB vers linéaire, avec cache
const colCache=new Map();
function rgb(hex){let c=colCache.get(hex);if(!c){const k=new THREE.Color(hex);c=[k.r,k.g,k.b];colCache.set(hex,c)}return c}
const DUST=rgb(0xb8946a);

class Builder{
  constructor(){this.p=[];this.n=[];this.c=[];this.u=[];this.i=[]}
  quad(a,b,c,d,n,cb,ct,uv){const s=this.p.length/3;
    this.p.push(...a,...b,...c,...d);for(let k=0;k<4;k++)this.n.push(...n);
    this.c.push(...cb,...cb,...ct,...ct);this.u.push(...uv);this.i.push(s,s+1,s+2,s,s+2,s+3)}
  // boîte : centre x,z ; y = base
  box(x,y,z,w,h,d,hex,o={}){
    const x0=x-w/2,x1=x+w/2,z0=z-d/2,z1=z+d/2,y1=y+h,c=rgb(hex);
    const t=o.dust?.32:0,b=t?[lerp(c[0],DUST[0],t)*.8,lerp(c[1],DUST[1],t)*.8,lerp(c[2],DUST[2],t)*.8]:c;
    const U=(a,e)=>[a/4,y/4,e/4,y/4,e/4,y1/4,a/4,y1/4];
    this.quad([x0,y,z1],[x1,y,z1],[x1,y1,z1],[x0,y1,z1],[0,0,1],b,c,U(x0,x1));
    this.quad([x1,y,z0],[x0,y,z0],[x0,y1,z0],[x1,y1,z0],[0,0,-1],b,c,U(x0,x1));
    this.quad([x1,y,z1],[x1,y,z0],[x1,y1,z0],[x1,y1,z1],[1,0,0],b,c,U(z0,z1));
    this.quad([x0,y,z0],[x0,y,z1],[x0,y1,z1],[x0,y1,z0],[-1,0,0],b,c,U(z0,z1));
    this.quad([x0,y1,z1],[x1,y1,z1],[x1,y1,z0],[x0,y1,z0],[0,1,0],c,c,[x0/4,z1/4,x1/4,z1/4,x1/4,z0/4,x0/4,z0/4]);
    if(o.under)this.quad([x0,y,z0],[x1,y,z0],[x1,y,z1],[x0,y,z1],[0,-1,0],c,c,[0,0,1,0,1,1,0,1]);
  }
  geo(g,m,hex){const s=this.p.length/3,P=g.attributes.position,N=g.attributes.normal,v=new THREE.Vector3(),nm=new THREE.Matrix3().getNormalMatrix(m),c=rgb(hex);
    for(let k=0;k<P.count;k++){v.fromBufferAttribute(P,k).applyMatrix4(m);this.p.push(v.x,v.y,v.z);const px=v.x+v.z,py=v.y;
      v.fromBufferAttribute(N,k).applyMatrix3(nm).normalize();this.n.push(v.x,v.y,v.z);this.c.push(...c);this.u.push(px/4,py/4)}
    if(g.index)for(let k=0;k<g.index.count;k++)this.i.push(s+g.index.getX(k));else for(let k=0;k<P.count;k++)this.i.push(s+k);
    return this}
  cyl(x,y,z,r0,r1,h,hex,seg=8,rx=0,rz=0,ry=0){return this.geo(cylG(r0,r1,h,seg),mat4(x,y,z,rx,ry,rz),hex)}
  sph(x,y,z,sx,sy,sz,hex,half){return this.geo(half?domeG:sphG,mat4(x,y,z,0,0,0,sx,sy,sz),hex)}
  rbox(x,y,z,w,h,d,hex,rx=0,ry=0,rz=0){return this.geo(cubeG,mat4(x,y,z,rx,ry,rz,w,h,d),hex)}
  build(){const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(this.p,3));g.setAttribute('normal',new THREE.Float32BufferAttribute(this.n,3));
    g.setAttribute('color',new THREE.Float32BufferAttribute(this.c,3));g.setAttribute('uv',new THREE.Float32BufferAttribute(this.u,2));
    g.setIndex(this.p.length/3>65535?new THREE.Uint32BufferAttribute(this.i,1):new THREE.Uint16BufferAttribute(this.i,1));return g}
}
const _e=new THREE.Euler(),_q=new THREE.Quaternion();
function mat4(x,y,z,rx=0,ry=0,rz=0,sx=1,sy=1,sz=1){return new THREE.Matrix4().compose(new THREE.Vector3(x,y,z),_q.setFromEuler(_e.set(rx,ry,rz)),new THREE.Vector3(sx,sy,sz))}
const sphG=new THREE.SphereGeometry(1,12,9),domeG=new THREE.SphereGeometry(1,16,7,0,TAU,0,Math.PI/2),cubeG=new THREE.BoxGeometry(1,1,1);
const cylCache={};function cylG(a,b,h,s){const k=[a,b,h,s].join();return cylCache[k]||(cylCache[k]=new THREE.CylinderGeometry(a,b,h,s))}
// Arc mauresque : panneau 3 x 3.6 m percé
const archG=(()=>{const s=new THREE.Shape();s.moveTo(-1.5,0);s.lineTo(-1.12,0);s.lineTo(-1.12,1.9);
  s.bezierCurveTo(-1.3,2.6,-.6,3.05,0,3.25);s.bezierCurveTo(.6,3.05,1.3,2.6,1.12,1.9);s.lineTo(1.12,0);s.lineTo(1.5,0);s.lineTo(1.5,3.6);s.lineTo(-1.5,3.6);s.closePath();
  const g=new THREE.ExtrudeGeometry(s,{depth:.35,bevelEnabled:false,curveSegments:6});g.translate(0,0,-.175);return g})();

// Textures dessinées au canvas
function tex(w,h,draw,rep=true){const c=document.createElement('canvas');c.width=w;c.height=h;draw(c.getContext('2d'),w,h);
  const t=new THREE.CanvasTexture(c);t.colorSpace=THREE.SRGBColorSpace;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=4;return t}
const plasterT=tex(256,256,(g,w,h)=>{g.fillStyle='#fff';g.fillRect(0,0,w,h);
  for(let i=0;i<900;i++){g.fillStyle=`rgba(${rnd()<.5?'120,90,60':'255,255,255'},${rnd()*.08})`;g.beginPath();g.arc(rnd()*w,rnd()*h,rnd()*9,0,TAU);g.fill()}
  for(let i=0;i<14;i++){g.fillStyle='rgba(110,80,50,.07)';g.fillRect(rnd()*w,rnd()*h*.6,2+rnd()*4,40+rnd()*90)}});
const toleT=tex(256,256,(g,w,h)=>{for(let x=0;x<w;x+=16){const a=g.createLinearGradient(x,0,x+16,0);a.addColorStop(0,'#fff');a.addColorStop(.5,'#c4c4c4');a.addColorStop(1,'#fff');g.fillStyle=a;g.fillRect(x,0,16,h)}
  for(let i=0;i<60;i++){g.fillStyle=`rgba(130,65,25,${rnd()*.16})`;g.fillRect(rnd()*w,rnd()*h,4+rnd()*20,10+rnd()*50)}g.fillStyle='rgba(70,45,30,.35)';g.fillRect(0,126,w,2);g.fillRect(0,254,w,2)});
const asphT=tex(256,256,(g,w,h)=>{g.fillStyle='#fff';g.fillRect(0,0,w,h);for(let i=0;i<2600;i++){g.fillStyle=`rgba(${rnd()<.4?'190,150,100':'60,55,50'},${rnd()*.2})`;g.fillRect(rnd()*w,rnd()*h,1+rnd()*4,1+rnd()*4)}});
const SIGNS=[['Épicerie Chez Fatouma','#0d8f4f','#fff'],['Restaurant yéménite','#c8202c','#ffe27a'],['Boutique Hodan','#e0428c','#fff'],['Boulangerie du Quartier 2','#f2b21d','#5a2408'],
 ['Coiffeur Moussa','#1c5fb8','#fff'],['Skoudehkaris Maman Khadra','#fff3d0','#b01e1e'],['Garage Warsame','#22252b','#ffcf33'],['Pharmacie de l’Indépendance','#fff','#0a8a4a'],
 ['Thé shaah et samboussa','#8b3a1c','#ffe9b8'],['Couture Aïcha','#7a2d8f','#ffd7f0'],['Poisson du Golfe','#1aa0b8','#fff'],['Cyber Balbala','#123c63','#8fe3ff'],
 ['Tissus et diracs Saada','#ff7a1f','#fff'],['Quincaillerie Robleh','#2f6b3a','#fff2a8'],['Café de la Place','#5b2a17','#ffe3b0'],['Librairie du 27 Juin','#5fb0e5','#0b3a5c']];
const signT=tex(1024,1024,(g)=>{SIGNS.forEach(([t,b,f],i)=>{const x=i%2*512,y=(i>>1)*128;g.fillStyle=b;g.fillRect(x,y,512,128);g.strokeStyle=f;g.lineWidth=5;g.strokeRect(x+9,y+9,494,110);
  g.fillStyle=f;g.textAlign='center';g.textBaseline='middle';let s=62;do{g.font=`${s}px Lalezar, Impact, sans-serif`;s-=3}while(g.measureText(t).width>455);g.fillText(t,x+256,y+68)})},false);

const lam=(o)=>new THREE.MeshLambertMaterial({vertexColors:true,...o});
const M={plaster:lam({map:plasterT}),tole:lam({map:toleT}),plain:lam({}),
  lit:lam({emissive:0xffc060,emissiveIntensity:0}),
  road:lam({map:asphT,polygonOffset:true,polygonOffsetFactor:-2,polygonOffsetUnits:-4}),
  mark:lam({polygonOffset:true,polygonOffsetFactor:-4,polygonOffsetUnits:-8}),
  sign:new THREE.MeshLambertMaterial({map:signT,emissive:0xffffff,emissiveMap:signT,emissiveIntensity:.08}),
  leaf:lam({side:THREE.DoubleSide}),
  car:new THREE.MeshPhongMaterial({vertexColors:true,shininess:70,specular:0x555555}),
  terrain:lam({flatShading:true})};
