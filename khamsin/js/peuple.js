// Personnages à squelette (un seul maillage souple chacun), tissus et visages peints ; animaux loftés.
const PEAU=[0x6b4129,0x7d4e31,0x57331f,0x8c5a3a];
const atlasT=tex(2048,2048,(g)=>{const cell=(i,f)=>{g.save();g.translate(i%4*512,(i>>2)*512);g.beginPath();g.rect(0,0,512,512);g.clip();f();g.restore()};
  const fleur=(x,y,r,c,d,k=6)=>{g.fillStyle=c;for(let i=0;i<k;i++){const a=i*TAU/k;g.beginPath();g.ellipse(x+Math.cos(a)*r*.55,y+Math.sin(a)*r*.55,r*.52,r*.34,a,0,TAU);g.fill()}g.fillStyle=d;g.beginPath();g.arc(x,y,r*.27,0,TAU);g.fill()};
  const wrapF=(n,rmin,rmax,cs,d)=>{for(let i=0;i<n;i++){const x=rnd()*512,y=rnd()*512,r=rr(rmin,rmax),c=pick(cs);for(const a of[-512,0,512])fleur(x+a,y,r,c,d)}};
  const trame=()=>{for(let i=0;i<512;i+=4){g.fillStyle='rgba(0,0,0,.05)';g.fillRect(i,0,2,512);g.fillRect(0,i,512,2)}};
  cell(0,()=>{g.fillStyle='#fff';g.fillRect(0,0,512,512);trame();for(let i=0;i<40;i++){g.fillStyle=`rgba(90,70,60,${rnd()*.05})`;g.fillRect(rnd()*512,0,rr(5,30),512)}});
  cell(1,()=>{g.fillStyle='#14161c';g.fillRect(0,0,512,512);wrapF(17,40,62,['#2fb4cf','#4cc6da','#239bbb'],'#0d1118');wrapF(26,8,15,['#d9eef0'],'#2fb4cf');trame()});
  cell(2,()=>{g.fillStyle='#d8a828';g.fillRect(0,0,512,512);wrapF(20,30,54,['#4d2a22','#6b3426'],'#e8c55a');wrapF(40,8,16,['#8a4a26','#f0d890'],'#4d2a22');trame()});
  cell(3,()=>{g.fillStyle='#f4f1e8';g.fillRect(0,0,512,512);for(let i=0;i<8;i++){g.fillStyle='rgba(38,82,138,.62)';g.fillRect(i*64,0,26,512);g.fillRect(0,i*64,512,26);g.fillStyle='rgba(18,42,84,.8)';g.fillRect(i*64+36,0,5,512);g.fillRect(0,i*64+36,512,5)}trame()});
  cell(4,()=>{g.fillStyle='#23362c';g.fillRect(0,0,512,512);for(let i=0;i<10;i++){g.fillStyle=i%2?'#8c6f3a':'#4a6b4c';g.fillRect(0,i*52,512,12);g.fillStyle='#c9b27c';for(let k=0;k<16;k++){g.beginPath();g.moveTo(k*32+16,i*52+18);g.lineTo(k*32+26,i*52+30);g.lineTo(k*32+16,i*52+42);g.lineTo(k*32+6,i*52+30);g.fill()}}trame()});
  cell(5,()=>{g.fillStyle='#fff';g.fillRect(0,0,512,512);wrapF(18,28,50,['#8f8a86','#a9a39c'],'#fff');wrapF(50,6,12,['#6f6a68','#c9c2ba'],'#fff');trame()});
  cell(6,()=>{g.fillStyle='#fff';g.fillRect(0,0,512,512);for(let i=0;i<16;i++){g.fillStyle=i%2?'#8d8781':'#d5cfc8';g.fillRect(0,i*32,512,i%2?6:12)}g.fillStyle='#77716c';for(let i=0;i<16;i++)for(let k=0;k<16;k++)if((i+k)%2){g.beginPath();g.arc(k*32+16,i*32+22,3.6,0,TAU);g.fill()}trame()});
  cell(7,()=>{g.fillStyle='#d0ccc8';g.fillRect(0,0,512,512);for(let i=0;i<5200;i++){g.strokeStyle=`rgba(${rnd()<.5?'0,0,0':'255,255,255'},.35)`;g.lineWidth=1.6;g.beginPath();g.arc(rnd()*512,rnd()*512,rr(2,5),rnd()*TAU,rnd()*TAU+2.5);g.stroke()}});
  // visages : 4 carnations x (rasé, barbe noire, barbe au henné, barbe blanche, femme, femme khôl)
  PEAU.forEach((hex,r)=>{for(let c=0;c<8;c++){const b='#'+hex.toString(16).padStart(6,'0'),x0=c*256,y0=1024+r*256;g.save();g.translate(x0,y0);g.beginPath();g.rect(0,0,256,256);g.clip();g.fillStyle=b;g.fillRect(0,0,256,256);
    for(let i=0;i<500;i++){g.fillStyle=`rgba(${rnd()<.5?'255,190,140':'30,10,0'},.05)`;g.fillRect(rnd()*256,rnd()*256,3,3)}if(c>5){g.restore();continue}
    const blur=(x,y,rx,ry,col)=>{g.save();g.translate(x,y);g.scale(rx,ry);const q=g.createRadialGradient(0,0,0,0,0,1);q.addColorStop(0,col);q.addColorStop(1,col.replace(/[\d.]+\)$/,'0)'));g.fillStyle=q;g.beginPath();g.arc(0,0,1,0,TAU);g.fill();g.restore()};
    blur(128,92,46,22,'rgba(255,190,140,.2)');blur(128,146,9,24,'rgba(255,200,150,.25)');for(const q of[-1,1]){blur(128+q*36,122,24,14,'rgba(25,8,0,.42)');blur(128+q*48,150,22,14,'rgba(255,170,120,.2)');blur(128+q*12,157,7,5,'rgba(20,5,0,.5)')}blur(128,190,34,7,'rgba(20,6,0,.3)');
    if(c>0&&c<4){const k=['','20,14,12','150,66,26','214,208,200'][c];for(let i=0;i<1500;i++){const a=rnd()*Math.PI,R=rr(.72,1.25),x=128+Math.cos(a)*62*R,y=168+Math.sin(a)*38*R;if(y<174&&Math.abs(x-128)<42||hyp((x-128)/22,(y-178)/9)<1)continue;g.strokeStyle=`rgba(${k},.65)`;g.lineWidth=1.5;g.beginPath();g.moveTo(x,y);g.lineTo(x+rr(-3,3),y+rr(2,7));g.stroke()}g.fillStyle=`rgba(${k},.7)`;g.fillRect(108,164,40,4)}
    for(const q of[-1,1]){const x=128+q*36;g.fillStyle='#efe6da';g.beginPath();g.moveTo(x-15,123);g.quadraticCurveTo(x,111,x+15,122);g.quadraticCurveTo(x,133,x-15,123);g.fill();g.fillStyle='#2a140a';g.beginPath();g.arc(x,122,6.8,0,TAU);g.fill();g.fillStyle='#000';g.beginPath();g.arc(x,122,3.4,0,TAU);g.fill();g.fillStyle='#fff';g.fillRect(x+1.5,118,2.6,2.6);
      g.strokeStyle='rgba(16,6,2,.95)';g.lineWidth=c>3?4:2.6;g.beginPath();g.moveTo(x-16,123);g.quadraticCurveTo(x,109,x+16,121);g.stroke();if(c===5){g.lineWidth=2.4;g.beginPath();g.moveTo(x-15,124);g.quadraticCurveTo(x,135,x+15,123);g.stroke()}
      g.strokeStyle=c===3?'rgba(200,194,186,.9)':'rgba(16,8,4,.85)';g.lineWidth=c>3?4:6.5;g.lineCap='round';g.beginPath();g.moveTo(x-q*15,106);g.quadraticCurveTo(x+q*2,99,x+q*17,106);g.stroke()}
    const L=c>3?'#8a3a34':'#5e2c22';g.fillStyle=L;g.beginPath();g.moveTo(107,178);g.quadraticCurveTo(120,170,128,173);g.quadraticCurveTo(136,170,149,178);g.quadraticCurveTo(128,193,107,178);g.fill();g.strokeStyle='rgba(20,4,0,.8)';g.lineWidth=2;g.beginPath();g.moveTo(108,178);g.quadraticCurveTo(128,181,148,178);g.stroke();blur(128,184,10,3,'rgba(255,190,170,.35)');g.restore()}})},false);
atlasT.anisotropy=8;
const tissu=i=>[i%4*.25+.004,1-((i>>2)+1)*.25+.004,.242,.242],visage=(s,c)=>[c*.125+.003,.5-(s+1)*.125+.003,.119,.119];
const M_H=new THREE.MeshStandardMaterial({map:atlasT,vertexColors:true,roughness:.82,envMapIntensity:.4,side:THREE.DoubleSide});
// Os : 0 bassin 1 buste 2 tête 3-4 bras g. 5-6 bras d. 7-8 jambe g. 9-10 jambe d.
const OS=[[-1,0,.95,0],[0,0,1.06,0],[1,0,1.5,0],[1,.17,1.4,0],[3,.232,1.13,0],[1,-.17,1.4,0],[5,-.232,1.13,0],[0,.085,.92,0],[7,.09,.5,0],[0,-.085,.92,0],[9,-.09,.5,0]];
class Peau{constructor(){this.p=[];this.c=[];this.u=[];this.si=[];this.sw=[];this.i=[];this.seam=[]}
  v(x,y,z,c,u,w){this.p.push(x,y,z);this.c.push(...c);this.u.push(...u);const a=w.slice(0,4);while(a.length<4)a.push([0,0]);let s=0;a.forEach(q=>s+=q[1]);a.forEach(q=>{this.si.push(q[0]);this.sw.push(q[1]/(s||1))})}
  // grille : f(a,b) -> [x,y,z] ; a en 0..1 autour, b le long
  grid(na,nb,f,hex,cell,w,o={}){const s=this.p.length/3,c=rgb(hex);for(let j=0;j<=nb;j++)for(let i=0;i<=na;i++){const a=i/na,b=j/nb,q=f(a,b),k=o.uv?o.uv(a,b):[a,1-b];this.v(...q,c,[cell[0]+k[0]*cell[2],cell[1]+k[1]*cell[3]],w(q,a,b))}
    for(let j=0;j<nb;j++)for(let i=0;i<na;i++){const A=s+j*(na+1)+i,B=A+na+1;o.flip?this.i.push(A,B,A+1,A+1,B,B+1):this.i.push(A,A+1,B,A+1,B+1,B)}if(!o.open)for(let j=0;j<=nb;j++)this.seam.push([s+j*(na+1),s+j*(na+1)+na]);return this}
  // anneaux horizontaux [x,y,z,rx,rz], interpolés
  rings(R,hex,cell,w,o={}){const n=o.seg||16,m=(R.length-1)*(o.sub||2),at=t=>{const k=Math.min(R.length-2,Math.floor(t)),f=t-k,P=j=>R[clamp(j,0,R.length-1)];return[0,1,2,3,4].map(q=>{const a=P(k-1)[q],b=P(k)[q],c=P(k+1)[q],d=P(k+2)[q];return .5*(2*b+(c-a)*f+(2*a-5*b+4*c-d)*f*f+(3*b-a-3*c+d)*f*f*f)})};
    return this.grid(n,m,(a,b)=>{const r=at(b*(R.length-1)*.99999),q=-a*TAU+Math.PI,F=o.pli?1+o.pli(b)*(Math.sin(q*9+b*3)*.6+Math.sin(q*5+1.3)*.4):1;return[r[0]+Math.sin(q)*Math.max(r[3],.004)*F,r[1],r[2]+Math.cos(q)*Math.max(r[4],.004)*F]},hex,cell,w,{...o,flip:1})}
  build(){const g=new THREE.BufferGeometry(),F=THREE.Float32BufferAttribute;g.setAttribute('position',new F(this.p,3));g.setAttribute('color',new F(this.c,3));g.setAttribute('uv',new F(this.u,2));g.setAttribute('skinIndex',new THREE.Uint16BufferAttribute(this.si,4));g.setAttribute('skinWeight',new F(this.sw,4));g.setIndex(this.i);g.computeVertexNormals();const N=g.attributes.normal;for(const[a,b]of this.seam){const x=N.getX(a)+N.getX(b),y=N.getY(a)+N.getY(b),z=N.getZ(a)+N.getZ(b),l=hyp(x,y,z)||1;N.setXYZ(a,x/l,y/l,z/l);N.setXYZ(b,x/l,y/l,z/l)}return g}}
const ga=(x,s)=>Math.exp(-x*x/(2*s*s)),DG=180/Math.PI;
function tetePt(ph,th,off=0,f=0){const d=Math.abs(ph)*DG,t=th*DG,jaw=smooth(98,165,t),fr=smooth(100,30,d);let r=1+off/.095;const w=.077*(1-.3*jaw*fr-.1*jaw),nose=ga(d,9)*(ga(t-108,9)*.026+ga(t-96,10)*.012),lip=ga(d,15)*(ga(t-123,4)+ga(t-131,4.5))*.0065,sock=ga(d-23,9)*ga(t-92,7)*-.007,brow=smooth(50,25,d)*ga(t-80,6)*.004,chin=ga(d,16)*ga(t-148,10)*.009,joue=ga(d-42,14)*ga(t-108,12)*.005,e=off?0:nose+lip+sock+brow+chin+joue;
  const R=Math.sin(th);return[Math.sin(ph)*(w*r*R+e*.5*Math.sin(Math.abs(ph))),1.622+Math.cos(th)*(.124+off),.004+Math.cos(ph)*((Math.cos(ph)<0?.098:.09)*r*R)+e*(Math.cos(ph)>0?1:0)]}
const UF=ph=>.5+.5*Math.sign(ph)*Math.pow(Math.abs(ph)/Math.PI,.6);
function humanGeo(o){const b=new Peau(),si=Math.max(0,PEAU.indexOf(o.skin)),fem=o.kind==='dirac',mac=o.kind==='macawiis',c1=tissu(o.f1||0),c2=tissu(o.f2??(mac?3:0)),plain=visage(si,7),W=0xffffff;
  const fc=fem?(rnd()<.5?4:5):o.beard?(o.gris?3:o.beard===0xb0481e?2:1):0,T=()=>[[2,1]];
  b.grid(34,30,(a,q)=>tetePt((a-.5)*TAU,.03+q*(Math.PI-.06)),W,visage(si,fc),T,{uv:(a,q)=>[UF((a-.5)*TAU),1-(.03+q*(Math.PI-.06))/Math.PI],flip:1});
  for(const q of[-1,1])b.grid(8,6,(a,k)=>{const t=k*Math.PI,s=Math.sin(t);return[q*(.076+.008*Math.abs(Math.sin(a*TAU)*s)),1.612+Math.cos(t)*.031,-.004+Math.cos(a*TAU)*s*.017]},W,plain,T);
  const cou=q=>q[1]>1.5?[[2,1]]:[[2,smooth(1.42,1.5,q[1])],[1,1-smooth(1.42,1.5,q[1])]],bas=q=>{const t=smooth(.93,1.16,q[1]);return[[0,1-t],[1,t]]};
  b.rings([[0,1.555,-.008,.05,.052],[0,1.5,-.01,.05,.05],[0,1.45,-.008,.062,.058],[0,1.42,0,.1,.07]],W,plain,cou,{seg:14});
  // buste
  const pan=b1=>.012*b1;
  if(fem)b.rings([[0,1.465,-.004,.07,.062],[0,1.435,0,.13,.082],[0,1.38,.005,.178,.1],[0,1.28,.02,.176,.127],[0,1.16,.012,.172,.122],[0,1.02,0,.182,.128],[0,.9,0,.196,.146]],o.c1,c1,bas,{seg:24,pli:pan});
  else b.rings([[0,1.472,-.004,.068,.062],[0,1.445,-.002,.125,.078],[0,1.395,0,.182,.1],[0,1.28,.008,.186,.121],[0,1.12,.006,.168,.113],[0,.98,.004,.168,.112],[0,.945,.004,.166,.11]],o.c1,c1,bas,{seg:22,pli:q=>.02*q});
  if(!fem){b.rings([[0,1.482,.004,.056,.056],[0,1.478,.006,.074,.07],[0,1.452,.01,.086,.077]],o.badge?0x5f94c4:o.c1,c1,cou,{seg:16});for(let i=0;i<4;i++)b.grid(6,3,(a,k)=>{const t=k*Math.PI;return[Math.cos(a*TAU)*Math.sin(t)*.007,1.36-i*.09+Math.sin(a*TAU)*Math.sin(t)*.007,.115+(i<2?.012:.006)+Math.cos(t)*.004]},0xe8e0d0,tissu(0),bas)}
  // jambes ou jupe
  const jambe=q=>{const L=q[0]>0?7:9,k=smooth(.58,.42,q[1]),h=smooth(.84,.96,q[1]);return[[0,h],[L,(1-h)*(1-k)],[L+1,(1-h)*k]]};
  const jupe=(fort)=>q=>{const t=smooth(.95,.3,q[1])*fort,s=clamp(.5+q[0]/.2,0,1),k=smooth(.6,.15,q[1])*.42;return[[0,1-t],[7,t*s*(1-k)],[9,t*(1-s)*(1-k)],[s>.5?8:10,t*k]]};
  if(fem){b.rings([[0,.98,0,.184,.13],[0,.86,0,.202,.152],[0,.6,.004,.225,.178],[0,.32,.01,.25,.205],[0,.045,.018,.285,.24]],o.c1,c1,jupe(.72),{seg:44,sub:4,pli:q=>.01+q*.075});b.rings([[0,.085,.017,.283,.238],[0,.043,.018,.29,.245]],o.c3||0xe8c25a,tissu(0),jupe(.72),{seg:44,pli:()=>.082})}
  else if(mac){b.rings([[0,1.0,.004,.176,.12],[0,.94,.004,.18,.124],[0,.75,.004,.194,.142],[0,.5,.008,.2,.155],[0,.24,.014,.212,.17]],o.c2,c2,jupe(.86),{seg:36,sub:4,pli:q=>.008+q*.055});b.rings([[0,1.012,.004,.178,.122],[0,.985,.006,.19,.134],[0,.95,.004,.182,.126]],o.c2,c2,bas,{seg:22,pli:()=>.03})}
  else b.rings([[0,1.0,.004,.17,.114],[0,.965,.004,.172,.118],[0,.955,.004,.17,.116]],0x2a1d14,tissu(0),bas,{seg:20});
  for(const q of[-1,1]){const pant=o.kind==='pantalon';if(pant)b.rings([[q*.075,.97,0,.094,.108],[q*.085,.85,-.002,.093,.105],[q*.09,.66,0,.077,.086],[q*.092,.5,.004,.066,.071],[q*.094,.3,0,.062,.07],[q*.096,.085,0,.063,.075]],o.c2,c2,jambe,{seg:14,pli:t=>.01+.03*t});
    else b.rings([[q*.08,.8,0,.075,.08],[q*.09,.5,.003,.05,.053],[q*.092,.36,-.012,.05,.054],[q*.094,.1,-.004,.031,.035]],W,plain,jambe,{seg:10});
    const F=pant?0x241c17:0x5b3c25,fw=()=>[[q>0?8:10,1]];b.grid(12,8,(a,k)=>{const z=-.075+k*.25,w=.044*Math.pow(Math.sin(clamp(k*.94+.05,0,1)*Math.PI),.45),h=pant?.052-.03*k:.03-.012*k,A=a*TAU;return[q*(.096+.012*k)+Math.cos(A)*w,.012+h*(1+Math.sin(A))*.98,z]},pant?F:W,pant?tissu(0):plain,fw);if(!pant)b.grid(12,2,(a,k)=>{const A=a*TAU,r=k===1?.02:1;return[q*.102+Math.cos(A)*.05*r,k?.016:.004,.05+Math.sin(A)*.135*r]},F,tissu(0),fw);
    // bras
    const L=q>0?3:5,bw=p=>{const e=smooth(1.19,1.07,p[1]),s=smooth(.115,.17,Math.abs(p[0]))*(p[1]>1.3?1:1);return[[1,1-s],[L,s*(1-e)],[L+1,s*e]]};
    b.rings([[q*.17,1.36,0,.03,.03],[q*.198,1.33,0,.038,.04],[q*.218,1.24,0,.042,.045],[q*.234,1.13,0,.037,.04],[q*.246,1.04,.004,.037,.04],[q*.264,.885,.012,.024,.028]],W,plain,bw,{seg:10});
    b.rings([[q*.264,.9,.012,.024,.028],[q*.268,.86,.016,.02,.038],[q*.268,.82,.02,.017,.042],[q*.264,.77,.026,.014,.034],[q*.258,.722,.032,.008,.018]],W,plain,bw,{seg:10});b.rings([[q*.262,.862,.042,.01,.011],[q*.256,.83,.062,.01,.01],[q*.25,.795,.068,.006,.007]],W,plain,bw,{seg:6,sub:1});
    const M=fem?[[q*.12,1.432,0,.03,.05],[q*.19,1.375,0,.07,.075],[q*.224,1.24,.002,.074,.085],[q*.248,1.08,.004,.088,.105],[q*.266,.95,.006,.1,.125]]:o.long?[[q*.12,1.425,0,.03,.05],[q*.186,1.375,0,.066,.069],[q*.218,1.24,0,.059,.062],[q*.236,1.12,.002,.052,.055],[q*.264,.9,.012,.036,.041]]:[[q*.12,1.425,0,.03,.05],[q*.186,1.375,0,.067,.07],[q*.214,1.27,0,.063,.067],[q*.23,1.16,.002,.064,.069]];
    b.rings(M,o.stripe||o.c1,o.stripe?tissu(0):c1,bw,{seg:16,pli:t=>.015+.03*t})}
  // coiffures
  if(o.hat==='shash'){const c=tissu(o.f3||0),op=t=>{const y=t[0];return y};void op;const N=22,X=.052;
    b.grid(30,14,(a,k)=>{const th=.06+k*2.5,ouv=smooth(.86,1.28,th)*1.02,ph=ouv+a*(TAU-2*ouv),q=tetePt(ph>Math.PI?ph-TAU:ph,th,.017+.012*smooth(1.2,2.4,th)*(ph>1.6&&ph<4.7?1:0));return q},o.c2,c,T,{open:1,flip:1});
    b.rings([[0,1.535,-.018,.083,.09],[0,1.495,-.012,.094,.097],[0,1.45,-.004,.15,.11],[0,1.39,.004,.214,.135],[0,1.28,.012,.24,.163],[0,1.13,.012,.248,.172],[0,1.0,.008,.25,.176]],o.c2,c,q=>{const h=smooth(1.44,1.52,q[1]),s=smooth(.12,.25,Math.abs(q[0]))*(1-h)*.45,L=q[0]>0?3:5;return[[2,h],[1,(1-h)*(1-s)],[L,(1-h)*s]]},{seg:34,sub:3,pli:t=>.01+.05*t});
    b.grid(8,14,(a,k)=>{const y=1.45-k*.75,x=-.13-.05*Math.sin(k*3)+(a-.5)*.2;return[x,y,.13+.075*Math.sin(Math.min(1,k*1.7)*1.5)+.012*Math.sin(a*14+k*4)-.02*k]},o.c2,c,q=>[[1,smooth(.8,1.1,q[1])],[0,1-smooth(.8,1.1,q[1])]],{open:1})}
  else{const hc=o.gris?0xb8b2a8:0x17110d;b.grid(28,9,(a,k)=>{const ph=(a-.5)*TAU,d=Math.abs(ph)*DG,m=(52+smooth(48,72,d)*34+smooth(100,150,d)*34)/DG;return tetePt(ph,.02+k*m,.009*Math.min(1,(1-k)*5+.12))},hc,tissu(7),T,{flip:1});
    if(o.hat==='koufia')b.rings([[0,1.662,-.004,.0835,.101],[0,1.7,-.006,.083,.101],[0,1.742,-.008,.079,.096],[0,1.757,-.008,.07,.087],[0,1.76,-.008,.004,.004]],0xfbf7ec,tissu(6),T,{seg:26,sub:2});
    if(o.hat==='turban'){for(let i=0;i<4;i++)b.grid(26,8,(a,k)=>{const A=a*TAU,B=k*TAU,R=.09-.012*i,r=.024;return[Math.sin(A)*(R+Math.cos(B)*r)*.95,1.675+i*.026+Math.sin(B)*r+Math.sin(A+i*1.7)*.012,-.004+Math.cos(A)*(R*1.13+Math.cos(B)*r)]},i%2?0xf4efe2:o.c3||0xc23a34,tissu(5),T)}
    if(o.hat==='casquette'){b.grid(26,8,(a,k)=>tetePt((a-.5)*TAU,.02+k*1.18,.014),o.c3,tissu(0),T,{flip:1});b.grid(12,4,(a,k)=>{const A=(a-.5)*2.1;return[Math.sin(A)*(.088+.012*k),1.674-.012*k-.03*Math.abs(Math.sin(A))*k,Math.cos(A)*(.1+.075*k)]},o.c3,tissu(0),T,{open:1})}}
  if(o.shawl){for(const[X,q]of[[.075,1],[-.075,-1]])b.grid(6,16,(a,k)=>{const t=k,y=t<.18?1.475-.02*Math.cos(t*8):1.49-(t-.18)*.62,z=t<.18?-.075+t*.75:.062+.075*Math.min(1,(t-.18)*3);return[X*(.75+t*.35)+(a-.5)*.075,y+Math.abs(a-.5)*-.012,z+.012+.006*Math.sin(a*9)]},o.shawl,tissu(5),bas,{open:1})}
  if(o.badge){for(const q of[-1,1])b.grid(4,2,(a,k)=>[q*(.1+.07*k),1.468-.03*k,-.03+a*.06],0x14244a,tissu(0),bas,{open:1});b.grid(8,2,(a,k)=>[.085+Math.cos(a*TAU)*.02*k,1.3+Math.sin(a*TAU)*.024*k,.129],0xe0b840,tissu(0),bas)}
  return{b:b.build(),dress:fem,skirt:mac,o}}
const BSPH=new THREE.Sphere(new THREE.Vector3(0,.9,0),1.6);
class Human{constructor(geo){this.g=new THREE.Group();const B=this.B=OS.map(([p,x,y,z])=>{const k=new THREE.Bone();if(p<0)k.position.set(x,y,z);else k.position.set(x-OS[p][1],y-OS[p][2],z-OS[p][3]);return k});OS.forEach(([p],i)=>p>=0&&B[p].add(B[i]));
    const m=this.m=new THREE.SkinnedMesh(geo.b,M_H);m.add(B[0]);m.updateMatrixWorld(true);m.bind(new THREE.Skeleton(B));m.boundingSphere=BSPH;m.castShadow=true;m.receiveShadow=true;this.g.add(m);this.geo=geo;this.ph=rnd()*6;this.act=0;this.lk=0}
  anim(dt,v,mode){const B=this.B;this.ph+=dt*(v>.2?2.6+v*1.55:1.3);const p=this.ph,s=Math.sin(p),c=Math.cos(p),k=clamp(v/6,0,1),on=v>.2?1:0,A=on*(.36+k*.62),D=this.geo.dress?.62:this.geo.skirt?.8:1,R=(i,x,y=0,z=0)=>B[i].rotation.set(x,y,z);
    R(7,-s*A*D);R(9,s*A*D);R(8,on*(.12+Math.max(0,c)*(.7+k*.9))*D);R(10,on*(.12+Math.max(0,-c)*(.7+k*.9))*D);const eb=.16+on*(.22+k*1.05);R(3,s*A*.8,0,.05);R(5,-s*A*.8,0,-.05);R(4,-eb);R(6,-eb);
    R(0,0,on*s*.07);R(1,k*.2+(on?0:Math.sin(p)*.012),-on*s*.12,on?0:Math.sin(p*.37)*.02);R(2,-k*.12,on?s*.05:Math.sin(p*.41)*.28);B[0].position.y=.95-(on?(.012+k*.035)*(1+Math.cos(p*2)):0);B[0].position.z=0;
    if(mode==='salut'){R(5,0,0,-2.55);R(6,0,0,-.35+Math.sin(p*5)*.35);R(2,0,0)}
    if(mode==='assis'){R(7,-1.5);R(9,-1.5);R(8,1.45);R(10,1.45);R(3,-.8);R(5,-.8);B[0].position.y=.5}
    if(mode==='nage'){R(0,1.25);B[0].position.y=.12;R(3,-2.2+s*.9);R(5,-2.2-s*.9);R(2,-.9)}
    if(this.act>0){this.act-=dt;const q=Math.sin(clamp(this.act/.32,0,1)*Math.PI);R(5,-1.55*q,0,-.1);R(6,-.9*(1-q));R(1,.1,.45*q)}}}
const HEROS=[
 {id:'idriss',name:'Idriss',info:'Ancien docker du port. Costaud, encaisse mieux.',hp:140,run:6.6,drive:1,geo:{skin:0x6b4129,kind:'macawiis',c1:0xf6f2e8,c2:0xffffff,f2:3,hat:'koufia',beard:0x1a120e,shawl:0xc4483a}},
 {id:'hodan',name:'Hodan',info:'Commerçante aux Caisses. Négocie : gains +20 %.',hp:100,run:6.6,drive:1,pay:1.2,geo:{skin:0x7d4e31,kind:'dirac',c1:0xffffff,f1:1,c2:0xe8641e,f3:0,c3:0x2fb4cf,hat:'shash'}},
 {id:'daher',name:'Daher',info:'Chauffeur de taxi de Balbala. Véhicules plus vifs.',hp:100,run:7,drive:1.18,geo:{skin:0x57331f,kind:'pantalon',c1:0x2f8a5c,c2:0x3a4860,c3:0x2f6ea8,hat:'casquette',stripe:0xe9e6dc}}];
const CIVILS=[];let copGeo;
function buildCivils(){const h=(o)=>CIVILS.push(humanGeo({skin:pick(PEAU),...o}));
  for(const[f1,a,b,f3,c]of[[1,0xffffff,0xe8842e,0,0x2fb4cf],[2,0xffffff,0xb5361f,5,0x6b3426],[5,0xc23f7c,0x2f5f8e,0,0xe8c25a],[5,0x2f8f8a,0xe6b43a,5,0xf0e0b0],[6,0xb5342c,0x3a2440,0,0xe0b050],[5,0xe08a3a,0x8a2f5a,6,0xffffff],[2,0xffffff,0x3f7a4a,0,0xd9a828],[0,0x26262c,0x26262c,0,0x55555e]])h({kind:'dirac',f1,c1:a,c2:b,f3,c3:c,hat:'shash'});
  for(const[a,f1,f2,b,t]of[[0xf4eee0,0,4,0xffffff,'koufia'],[0x9fc2d6,0,3,0xffffff,'koufia'],[0xe6dabc,6,5,0xb5563a,'turban'],[0xf4f0e8,0,4,0xffe0c0,0],[0xe8ccc4,6,3,0xe0ffd8,0]])h({kind:'macawiis',c1:a,f1,c2:b,f2,hat:t,beard:rnd()<.7?(rnd()<.4?0xb0481e:0x1a120e):0,gris:rnd()<.3,shawl:rnd()<.5?pick([0xc4483a,0xe6dcc6,0x3f6f9f]):0});
  for(const[a,f1,b,t,c,s]of[[0xb53a30,0,0x343c4c,0,0,0xe8e4da],[0x6fa6cc,6,0x45454c,'casquette',0xe8e4da],[0xeeeae0,6,0x2f3c58,0],[0xa9c6da,0,0x2a3f66,0],[0xdca63a,0,0x54493e,'casquette',0xa83a30]])h({kind:'pantalon',c1:a,f1,c2:b,hat:t,c3:c,stripe:s,long:rnd()<.3});
  copGeo=humanGeo({skin:PEAU[1],kind:'pantalon',c1:0x7fa9cc,c2:0x1c2a48,c3:0x1c2a48,hat:'casquette',badge:1,long:1})}

/* ---------- Animaux ---------- */
let goatG,camelG;
function chameau(b,X=0,Y=0,Z=0,k=1,un){const c=un||0xb98f60,d=un||0x9c7446,T=(p,h,s)=>tube(b,p.map(q=>[X+q[0]*k,Y+q[1]*k,Z+q[2]*k,q[3]*k,q[4]*k]),h,s);
  T([[0,1.5,-1.08,.05,.08],[0,1.52,-.95,.27,.3],[0,1.55,-.55,.36,.42],[0,1.53,0,.4,.45],[0,1.55,.5,.36,.43],[0,1.62,.85,.24,.32],[0,1.66,1,.12,.2]],c,16);T([[0,1.75,-.05,.32,.55],[0,2.0,-.05,.27,.42],[0,2.22,-.07,.16,.24],[0,2.34,-.08,.03,.05]],d,14);
  T([[0,1.62,.72,.17,.27],[0,1.5,1.05,.14,.2],[0,1.62,1.35,.115,.155],[0,1.95,1.5,.1,.125],[0,2.3,1.52,.09,.11],[0,2.48,1.52,.085,.1]],c,12);T([[0,2.54,1.4,.05,.05],[0,2.56,1.5,.105,.12],[0,2.53,1.66,.095,.105],[0,2.47,1.84,.07,.08],[0,2.44,1.97,.062,.07],[0,2.43,2.02,.02,.03]],c,12);
  for(const q of[-1,1]){b.sph(X+q*.1*k,Y+2.68*k,Z+1.46*k,.022*k,.055*k,.03*k,d);b.sph(X+q*.09*k,Y+2.58*k,Z+1.63*k,.02*k,.02*k,.02*k,un||0x120c08);
    T([[q*.2,1.45,.62,.12,.17],[q*.22,1.05,.64,.085,.1],[q*.22,.78,.62,.075,.08],[q*.22,.4,.63,.042,.045],[q*.22,.12,.63,.045,.05],[q*.22,.03,.68,.09,.12]],c,9);T([[q*.2,1.5,-.65,.14,.26],[q*.22,1.12,-.6,.1,.15],[q*.22,.82,-.76,.06,.075],[q*.22,.42,-.72,.042,.045],[q*.22,.12,-.72,.045,.05],[q*.22,.03,-.67,.09,.12]],c,9)}
  T([[0,1.6,-1.02,.03,.03],[0,1.3,-1.14,.024,.024],[0,1.0,-1.14,.04,.03]],d,6)}
function buildAnimals(){goatG=[[0xf1ece0,0xf1ece0],[0x7a5236,0x4a2e1c],[0x35302c,0xe8e0d0],[0xd9c3a0,0xb08a5c],[0xf4f0e6,0x8a5a3a]].map(([c,c2])=>{const b=new Builder(),T=(p,h=c,s=9)=>tube(b,p,h,s);
    T([[0,.62,-.42,.04,.05],[0,.63,-.35,.13,.15],[0,.61,-.12,.165,.19],[0,.6,.12,.155,.18],[0,.64,.32,.12,.15],[0,.68,.42,.06,.09]],c,14);T([[0,.68,.3,.085,.13],[0,.82,.42,.062,.085],[0,.95,.5,.052,.065]],c2,10);T([[0,.99,.44,.03,.03],[0,1.0,.5,.066,.07],[0,.96,.6,.055,.06],[0,.89,.71,.035,.042],[0,.875,.735,.01,.015]],c2,10);
    for(const q of[-1,1]){T([[q*.035,1.04,.48,.018,.02],[q*.05,1.14,.42,.014,.016],[q*.07,1.2,.33,.009,.01],[q*.085,1.2,.25,.003,.003]],0x5c5044,6);b.rbox(q*.11,.97,.49,.12,.018,.055,c2,.3,q*.3,q*-.55);b.sph(q*.05,.99,.585,.012,.012,.012,0x1a120a);
      T([[q*.09,.55,.26,.05,.065],[q*.095,.34,.28,.028,.032],[q*.095,.08,.27,.02,.022],[q*.095,0,.285,.026,.034]],c,7);T([[q*.09,.6,-.27,.065,.1],[q*.1,.38,-.24,.036,.05],[q*.1,.28,-.32,.024,.028],[q*.1,.08,-.29,.02,.022],[q*.1,0,-.275,.026,.034]],c,7)}
    T([[0,.7,-.4,.03,.02],[0,.78,-.46,.025,.015],[0,.8,-.52,.008,.006]],c2,6);T([[0,.86,.68,.018,.012],[0,.77,.67,.004,.004]],c2,5);return b.build()});
  const b=new Builder();chameau(b);const w=0x7a5a38;b.rbox(0,1.98,-.02,.84,.06,.86,0x8f3a2e);b.rbox(0,1.93,-.02,.88,.05,.94,0xd8c8a4);for(const q of[-1,1]){b.rbox(q*.45,1.66,0,.06,.62,.8,0xcbb68e,0,0,q*.1);b.rbox(q*.49,1.62,0,.03,.12,.82,0x8f3a2e,0,0,q*.1);for(const z of[-.32,.32])b.rbox(q*.18,2.3,z,.045,.95,.045,w,0,0,q*.42);b.rbox(q*.3,2.12,0,.04,.04,.95,w);b.sph(q*.52,1.45,.1,.15,.2,.26,0xd9ccb0)}camelG=b.build()}
