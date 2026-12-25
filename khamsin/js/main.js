const $=id=>document.getElementById(id);
const touch=matchMedia('(pointer:coarse)').matches;
let pmrem,envRT,envH=-9,envS,renderer,scene,camera,sun,hemi,sky,time=0;
// Écran : sur téléphone tenu droit, la page est tournée d'un quart de tour (voir .tourne) ; VW, VH sont les dimensions vues par le jeu
let VW=innerWidth,VH=innerHeight,tourne=false;
const ptX=e=>tourne?e.clientY:e.clientX,ptY=e=>tourne?innerWidth-e.clientX:e.clientY;
function ecran(){tourne=touch&&innerHeight>innerWidth;VW=tourne?innerHeight:innerWidth;VH=tourne?innerWidth:innerHeight;const R=document.documentElement,c=R.classList;R.style.setProperty('--vw',VW/100+'px');R.style.setProperty('--vh',VH/100+'px');c.toggle('tourne',tourne);c.toggle('bas',touch&&VH<=560);c.toggle('etroit',VW<=820&&!(touch&&VH<=560))}
function pleinEcran(){if(!touch)return;try{const r=document.documentElement.requestFullscreen&&document.documentElement.requestFullscreen({navigationUI:'hide'});if(r&&r.then)r.then(()=>screen.orientation&&screen.orientation.lock&&screen.orientation.lock('landscape')).catch(()=>{})}catch(e){}}
const G={state:'load',car:null,onRam(){},m:null,step:0,pl:[],storm:0,stormT:140,heat:0,heatT:0,arrest:0,money:1500,done:0,flags:[],hour:16.6,taxi:null,hero:HEROS[0],hp:100};
const P={x:490,z:46,y:3,h:0,v:0,vy:0,hum:null},peds=[],cops=[],keys={},joy={x:0,y:0},cam={yaw:0,pitch:.24,d:6,x:0,y:0,z:0,idle:9};
const KEY='khamsin-1';
const fmt=n=>Math.round(n).toString().replace(/\B(?=(\d{3})+$)/g,' ')+' FDJ';

/* ---------- Interface ---------- */
let toastT=0;function toast(t,big){const e=$('toast');e.textContent=t;e.className=big?'big on':'on';toastT=big?3.6:2.8}
let talkQ=[],talkCb=null,talkT=0;
function talk(list,cb){talkQ=list.slice();talkCb=cb||null;nextTalk()}
function nextTalk(){const l=talkQ.shift();if(!l){$('talk').hidden=true;const c=talkCb;talkCb=null;talkT=0;if(c)c();return}$('talk').hidden=false;$('who').textContent=l[0];$('say').textContent=l[1];talkT=2.2+l[1].length*.052;Son.fx('texte')}
function pay(n,silent){if(n>0)n*=G.hero.pay||1;G.money=Math.max(0,G.money+n);$('money').textContent=fmt(G.money);if(!silent){const e=$('gain');e.textContent=(n>0?'+ ':'− ')+fmt(Math.abs(n));e.className='';void e.offsetWidth;e.className='on'}}
function save(){try{localStorage.setItem(KEY,JSON.stringify(data()))}catch(e){}}
const data=()=>({money:G.money,done:G.done,flags:G.flags,hero:G.hero.id,x:Math.round(P.x),z:Math.round(P.z),hour:G.hour});
function load(){try{const d=JSON.parse(localStorage.getItem(KEY));if(d&&HEROS.some(h=>h.id===d.hero))return d}catch(e){}return null}

/* ---------- Scène ---------- */
function setup(){renderer=new THREE.WebGLRenderer({canvas:$('c'),antialias:!touch,powerPreference:'high-performance'});renderer.setPixelRatio(Math.min(devicePixelRatio,touch?1.4:1.75));renderer.shadowMap.enabled=true;renderer.shadowMap.type=THREE.PCFSoftShadowMap;renderer.toneMapping=THREE.ACESFilmicToneMapping;pmrem=new THREE.PMREMGenerator(renderer);
  scene=new THREE.Scene();scene.fog=new THREE.FogExp2(0xf0d0a0,.0012);camera=new THREE.PerspectiveCamera(62,1,.25,3200);
  hemi=new THREE.HemisphereLight(0xbfe0ff,0xb08a5c,1.6);scene.add(hemi);sun=new THREE.DirectionalLight(0xffe0b0,3);sun.castShadow=true;sun.shadow.mapSize.set(touch?1024:2048,touch?1024:2048);const s=sun.shadow.camera;s.left=s.bottom=-62;s.right=s.top=62;s.near=1;s.far=420;sun.shadow.bias=-.0006;sun.shadow.normalBias=.06;scene.add(sun,sun.target);
  sky=new THREE.Mesh(new THREE.SphereGeometry(2600,24,14),new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,fog:false,uniforms:{top:{value:new THREE.Color()},hor:{value:new THREE.Color()},sun:{value:new THREE.Vector3()},sc:{value:new THREE.Color()},tm:{value:0},night:{value:0},storm:{value:0}},
    vertexShader:'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader:`uniform vec3 top,hor,sun,sc;uniform float night,storm;varying vec3 d;float h(vec3 p){return fract(sin(dot(p,vec3(12.98,78.23,37.72)))*43758.5);}uniform float tm;float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i.xyy),h((i+vec2(1,0)).xyy),f.x),mix(h((i+vec2(0,1)).xyy),h((i+vec2(1,1)).xyy),f.x),f.y);}float fb(vec2 p){float s=0.,a=.5;for(int i=0;i<5;i++){s+=a*vn(p);p=p*2.07+3.1;a*=.52;}return s;}
    void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(hor,top,pow(smoothstep(0.,.62,y),.62));float s=max(dot(v,sun),0.);c+=sc*(pow(s,900.)*7.+pow(s,24.)*.32+pow(s,5.)*.13)*(1.-storm*.8);
    if(v.y>.02){vec2 p=v.xz/(v.y+.12)*.9;float n=fb(p+vec2(tm*.004,0.)),k=smoothstep(.5,.78,n)*smoothstep(.02,.22,v.y);vec3 cl=mix(mix(hor,vec3(1.),.35),hor*.72,smoothstep(.62,.95,n))+sc*.05*pow(s,3.);c=mix(c,cl,k*.72*(1.-night*.75));}
    vec3 q=floor(v*170.);c+=vec3(.9,.95,1.)*step(.9965,h(q))*night*smoothstep(.04,.3,v.y);c=mix(c,hor,storm*.85);gl_FragColor=vec4(c,1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    }`}));sky.frustumCulled=false;scene.add(sky);
  envS=new THREE.Scene();const s2=new THREE.Mesh(sky.geometry,sky.material);envS.add(s2);const sg=new THREE.Mesh(new THREE.CircleGeometry(2400,24),new THREE.MeshBasicMaterial({color:0x8a7355}));sg.rotation.x=-Math.PI/2;sg.position.y=-60;envS.add(sg);envS.g=sg;scene.add(world);addEventListener('resize',size);size()}
function size(){ecran();const w=VW,h=VH;renderer.setSize(w,h,false);camera.aspect=w/h;camera.fov=w<h?72:60;camera.updateProjectionMatrix();const r=Math.min(devicePixelRatio||1,2);const m=$('mini');m.width=m.clientWidth*r;m.height=m.clientHeight*r}
// Cycle du jour : hauteur du soleil -> teintes
const SK=[[-.3,0x070d22,0x15203c,0x7d95d8,.55,0x5a70b0,0x3a3448,1.9],[-.02,0x26315e,0xc56a4c,0xff8a52,.9,0x7a80b0,0x6a5048,1.6],[.14,0x3f7fb8,0xffbf80,0xffae62,2.8,0xa8bfdc,0xa87a4e,1.35],[.42,0x2f86cf,0xdfe6dc,0xffe6bd,3.5,0xbfe0ff,0xc09a68,1.65],[1,0x1f78c8,0xcfe6ee,0xfff2d8,3.8,0xc8e6ff,0xc8a878,1.7]].map(a=>[a[0],...[1,2,3,5,6].map(i=>new THREE.Color(a[i])),a[4],a[7]]);
const sand=new THREE.Color(0xd9985a),tc=new THREE.Color();
function daylight(F){const a=(G.hour-6)/12*Math.PI,el=Math.sin(a),dir=new THREE.Vector3(Math.cos(a)*.85,Math.max(el,-.4),.42).normalize();let i=0;while(i<SK.length-2&&el>SK[i+1][0])i++;const A=SK[i],Z=SK[i+1],t=clamp((el-A[0])/(Z[0]-A[0]),0,1),mx=(k)=>tc.copy(A[k]).lerp(Z[k],t).clone(),st=G.storm,day=smooth(-.1,.3,el),night=1-smooth(-.06,.14,el);
  const top=mx(1),hor=mx(2),sc=mx(3),sd=sand.clone().multiplyScalar(.12+.88*day);hor.lerp(sd,st*.9);sky.material.uniforms.top.value.copy(top);sky.material.uniforms.hor.value.copy(hor);sky.material.uniforms.sc.value.copy(sc);sky.material.uniforms.night.value=night;sky.material.uniforms.storm.value=st;
  sky.material.uniforms.tm.value=time;if(Math.abs(G.hour-envH)>(touch?1:.4)||!envRT){envH=G.hour;envS.g.material.color.set(0x8a7355).multiplyScalar(.1+.9*day);const o=envRT;envRT=pmrem.fromScene(envS,.03,1,4000);scene.environment=envRT.texture;if(o)o.dispose()}
  const L=el>-.03?dir:new THREE.Vector3(-.4,.75,.45).normalize();sky.material.uniforms.sun.value.copy(dir);sun.color.copy(sc);sun.intensity=lerp(A[6],Z[6],t)*(1-st*.6);hemi.color.copy(mx(4)).lerp(sd,st*.5);hemi.groundColor.copy(mx(5));hemi.intensity=lerp(A[7],Z[7],t)*1.0;
  const q=124/2048;const fx=Math.round(F.x/q)*q,fz=Math.round(F.z/q)*q;sun.target.position.set(fx,F.y,fz);sun.position.set(fx,F.y,fz).addScaledVector(L,190);
  scene.fog.color.copy(hor);scene.fog.density=.00105+st*.017;M.lit.emissiveIntensity=night*1.5;M.sign.emissiveIntensity=.08+night*.5;renderer.toneMappingExposure=lerp(.95,1.1,night);
  const U=water.material.uniforms;U.t.value=time;U.sky.value.copy(hor).lerp(top,.4);U.fogC.value.copy(hor);U.fogD.value=scene.fog.density;U.sun.value.copy(L);U.sunC.value.copy(sc).multiplyScalar(el>0?1:.2);U.day.value=clamp(day+.1,0,1);sky.position.copy(camera.position);head.intensity=G.car&&night>.35?60:0;if(night>.05&&(G.lt=(G.lt||0)-1)<0){G.lt=20;const b=lamps.map(a=>[hyp(a[0]-F.x,a[2]-F.z),a]).sort((p,q)=>p[0]-q[0]);G.pl.forEach((l,i)=>l.position.set(...b[i][1]))}G.pl.forEach(l=>l.intensity=night*26);return night}

/* ---------- Effets ---------- */
const parts=[];let sandP,head,flagM,beam,arrow,partM;
function setupFx(){const g=new THREE.BufferGeometry(),n=500,a=new Float32Array(n*3);for(let i=0;i<n*3;i++)a[i]=Math.random()*50-25;g.setAttribute('position',new THREE.BufferAttribute(a,3));sandP=new THREE.Points(g,new THREE.PointsMaterial({color:0xf2c58a,size:.09,transparent:true,opacity:0,fog:false,depthWrite:false}));sandP.frustumCulled=false;scene.add(sandP);
  partM=new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1,0),new THREE.MeshLambertMaterial({transparent:true,opacity:.62}),160);partM.frustumCulled=false;partM.count=0;partM.setColorAt(0,tc);scene.add(partM);
  head=new THREE.SpotLight(0xffeccc,0,60,.55,.6,1.4);scene.add(head,head.target);for(let i=0;i<4;i++){const l=new THREE.PointLight(0xffc27a,0,24,1.3);scene.add(l);G.pl.push(l)}
  beam=new THREE.Group();const m=new THREE.Mesh(new THREE.CylinderGeometry(1,1,1,28,1,true),new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.DoubleSide,uniforms:{c:{value:new THREE.Color(0x5fc0ff)},t:{value:0}},vertexShader:'varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',fragmentShader:'uniform vec3 c;uniform float t;varying vec2 u;void main(){gl_FragColor=vec4(c,pow(1.-u.y,1.6)*(.42+.12*sin(u.y*24.-t*5.)));\n#include <colorspace_fragment>\n}'}));m.position.y=.5;beam.add(m);beam.visible=false;scene.add(beam);beam.m=m;
  const s=new THREE.Shape();for(let i=0;i<10;i++){const r=i%2?.38:1,q=i*Math.PI/5;s[i?'lineTo':'moveTo'](Math.sin(q)*r,Math.cos(q)*r)}const eg=new THREE.ExtrudeGeometry(s,{depth:.22,bevelEnabled:true,bevelSize:.05,bevelThickness:.05,bevelSegments:1});eg.translate(0,0,-.11);arrow=new THREE.Mesh(eg,new THREE.MeshLambertMaterial({color:0xe3202b,emissive:0x8a0f16}));arrow.visible=false;scene.add(arrow);
  // drapeau : bleu clair, vert, triangle blanc, étoile rouge
  const ft=tex(192,128,(c)=>{c.fillStyle='#6ab2e7';c.fillRect(0,0,192,64);c.fillStyle='#12ad2b';c.fillRect(0,64,192,64);c.fillStyle='#fff';c.beginPath();c.moveTo(0,0);c.lineTo(111,64);c.lineTo(0,128);c.fill();c.fillStyle='#d7141a';c.beginPath();for(let i=0;i<10;i++){const r=i%2?7:18,q=i*Math.PI/5;c.lineTo(37+Math.sin(q)*r,64-Math.cos(q)*r)}c.fill()},false);
  flagM=new THREE.MeshLambertMaterial({map:ft,side:THREE.DoubleSide,emissive:0xffffff,emissiveMap:ft,emissiveIntensity:.18});const fg=new THREE.PlaneGeometry(1.5,1,8,1);fg.translate(.75,0,0);G.fg=fg;const pole=new Builder();pole.cyl(0,1.3,0,.03,.04,2.6,0xffffff,6);const pg=pole.build();
  G.fl=FLAGS.map(([x,z],i)=>{const o=new THREE.Group();o.add(new THREE.Mesh(pg,M.mat));const f=new THREE.Mesh(fg,flagM);f.position.y=2.1;o.add(f);o.position.set(x,Math.max(ground(x,z),0),z);o.visible=!G.flags.includes(i);scene.add(o);return o});
  const big=new THREE.Mesh(fg,flagM);big.scale.set(4,4,4);big.position.set(monument.x,monument.y-2,monument.z);scene.add(big)}
function puff(x,y,z,o={}){if(parts.length>150)parts.shift();parts.push({x,y,z,vx:(o.vx||0)+(Math.random()-.5)*(o.sp??1.4),vy:o.vy??1.2,vz:(o.vz||0)+(Math.random()-.5)*(o.sp??1.4),l:o.l||.9,T:o.l||.9,s:o.s||.35,g:o.g||0,c:new THREE.Color(o.c??0xc9a877),grow:o.grow??1})}
const pm=new THREE.Matrix4();function stepFx(dt){let n=0;for(let i=parts.length-1;i>=0;i--){const p=parts[i];p.l-=dt;if(p.l<=0){parts.splice(i,1);continue}p.vy-=p.g*dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.z+=p.vz*dt;const k=p.l/p.T,s=p.s*(1+(1-k)*1.6*p.grow)*Math.min(1,k*2.5);pm.makeScale(s,s,s).setPosition(p.x,p.y,p.z);partM.setMatrixAt(n,pm);partM.setColorAt(n,p.c);n++}partM.count=n;partM.instanceMatrix.needsUpdate=true;if(partM.instanceColor)partM.instanceColor.needsUpdate=true;
  sandP.material.opacity=G.storm*.8;sandP.visible=G.storm>.03;if(sandP.visible){const a=sandP.geometry.attributes.position.array;for(let i=0;i<a.length;i+=3){a[i]+=dt*(17+i%7);a[i+1]+=Math.sin(time*3+i)*dt;if(a[i]>25)a[i]-=50}sandP.geometry.attributes.position.needsUpdate=true;sandP.position.copy(camera.position)}
  const fp=G.fg.attributes.position;for(let i=0;i<fp.count;i++){const x=fp.getX(i);fp.setZ(i,Math.sin(x*4-time*5)*.1*x)}fp.needsUpdate=true}
function firework(){const x=P.x+rr(-30,30),z=P.z+rr(10,50),y=ground(P.x,P.z)+rr(22,34),c=[0x6ab2e7,0x12ad2b,0xffffff,0xd7141a][Math.floor(Math.random()*4)];Son.fx('feu');for(let i=0;i<36;i++){const a=Math.random()*TAU,b=Math.acos(Math.random()*2-1),s=11;puff(x,y,z,{vx:Math.sin(b)*Math.cos(a)*s,vy:Math.cos(b)*s,vz:Math.sin(b)*Math.sin(a)*s,sp:0,l:1.5,s:.3,g:7,c,grow:-.3})}}
function crash(c,v){Son.fx('choc',clamp(v/14,.2,1));if(c===G.car)G.shake=clamp(v/16,.1,.8);for(let i=0;i<Math.min(9,v);i++)puff(c.x+Math.sin(c.h)*c.V.L*.45,c.y+.8,c.z+Math.cos(c.h)*c.V.L*.45,{c:i%2?0xffd27a:0x555555,s:.1,vy:3,sp:6,g:10,l:.6});if(c===G.car&&v>9)hurt((v-8)*1.6)}

/* ---------- Population ---------- */
function townNode(x,z,r0,r1){for(let i=0;i<14;i++){const n=nodes[Math.floor(Math.random()*nodes.length)],d=hyp(n.x-x,n.z-z);if(d>r0&&d<r1)return n}return null}
const MARCHE=[[491,145],[312,108]];
function poserPed(o){const h=new Human(o.spec);h.g.scale.setScalar(rr(.94,1.05));h.g.position.set(o.x,ground(o.x,o.z),o.z);h.g.rotation.y=o.h;scene.add(h.g);const p={hum:h,v:rr(1.05,1.6),t:0,side:1,...o};peds.push(p);return p}
// vrai si le joueur verrait la personne apparaître
const vu=(x,z,loin,pres)=>{const dx=x-camera.position.x,dz=z-camera.position.z,d=hyp(dx,dz);if(d<pres)return true;if(d>loin||G.state!=='play')return false;camera.getWorldDirection(pv);return (dx*pv.x+dz*pv.z)/(d*(hyp(pv.x,pv.z)||1))>.35},pv=new THREE.Vector3();
const libre=(x,z,r=.45)=>!blocked(x,ground(x,z)+.9,z)&&!cars.some(c=>hyp(c.x-x,c.z-z)<c.V.L*.55+r)&&!peds.some(p=>hyp(p.x-x,p.z-z)<r);
// passants, groupes en conversation, gens assis, vendeuses et clients aux étals
function spawnPed(){const R=Math.random,fx=peds.filter(p=>p.et).length>peds.length*.3+4,et=stalls.filter(s=>{const d=hyp(s[0]-P.x,s[1]-P.z);return d<90&&!s.p&&!vu(s[0],s[1],38,8)});
  const po=postes.filter(s=>{const d=hyp(s[0]-P.x,s[1]-P.z);return d<90&&!s.p&&!vu(s[0],s[1],38,6)});
  if(!fx&&po.length&&R()<.4){const s=po[Math.floor(R()*po.length)],n=townNode(P.x,P.z,0,400);if(n&&!peds.some(p=>hyp(p.x-s[0],p.z-s[1])<.5)){s.p=1;poserPed({spec:s[3]==='vend'?civil(R()<.5?'f':'h'):civil(R()<.75?'h':'f'),x:s[0],z:s[1],h:s[2],a:n,b:n,idle:1,fixe:1,et:s,assis:s[3]==='assis'||s[3]==='tabouret'?1:0,nu:s[3]==='tabouret',parle:R()<.4});return}}
  if(!fx&&et.length&&R()<.5){const s=et[Math.floor(R()*et.length)],n=townNode(P.x,P.z,0,160);if(n){s.p=1;const v=poserPed({spec:civil(R()<.75?'f':'h'),x:s[0]+rr(-.4,.4),z:s[1]-1.05,h:0,a:n,b:n,idle:1,fixe:1,et:s});v.hum.style=3;for(let k=0,q=Math.floor(R()*2.6);k<q;k++){const x=s[0]-.7+k*1.0,z=s[1]+1.35+R()*.3;if(libre(x,z))poserPed({x,z,h:Math.PI+rr(-.4,.4),a:n,b:n,idle:1,parle:R()<.5})}return}}
  const n=townNode(P.x,P.z,0,R()<.45?55:120);if(!n||!n.town)return;const o=n.l.filter(q=>q.town===n.town);if(!o.length)return;const b=o[Math.floor(R()*o.length)],side=R()<.5?1:-1,t=.12+R()*.76,dx=b.x-n.x,dz=b.z-n.z,l=hyp(dx,dz),of=5.35+R()*.7,x=n.x+dx*t-dz/l*side*of,z=n.z+dz*t+dx/l*side*of,mur=Math.atan2(dz*side,-dx*side)+Math.PI;
  const dP=hyp(x-P.x,z-P.z);if(vu(x,z,42,9)||dP>125||dP>58&&G.state==='play'&&!vu(x,z,200,0)||!libre(x,z,.8))return;const c=R();
  if(c<.2){const k=2+Math.floor(R()*2.6),a0=R()*6.28;for(let i=0;i<k;i++){const a=a0+i/k*TAU,px=x+Math.sin(a)*.62,pz=z+Math.cos(a)*.62;poserPed({x:px,z:pz,h:a+Math.PI,a:n,b,side,idle:1,parle:i%2===0||R()<.4})}}
  else if(c<.31){const px=x+dz/l*side*-.55,pz=z-dx/l*side*-.55;if(libre(px,pz))poserPed({x:px,z:pz,h:mur+rr(-.3,.3),a:n,b,side,idle:1,assis:1})}
  else if(c<.44)poserPed({x,z,h:mur+rr(-1,1),a:n,b,side,idle:1});
  else{const p=poserPed({x,z,h:Math.atan2(dx,dz),a:n,b,side,of});if(R()<.3){const x2=x+dx/l*.2+dz/l*side*-.7,z2=z+dz/l*.2-dx/l*side*-.7;const q=poserPed({x:x2,z:z2,h:p.h,a:n,b,side,of:of+.7});q.v=p.v}}}
let chaiseM;function chaises(){if(!chaiseM){const b=new Builder(),c=0xffffff;b.rbox(0,.42,0,.44,.035,.42,c);b.rbox(0,.68,-.2,.42,.42,.03,c,-.14);for(const q of[-1,1])for(const k of[-1,1])b.rbox(q*.19,.21,k*.17,.035,.43,.035,c,k*-.05,0,q*.05);for(const q of[-1,1]){b.rbox(q*.22,.62,-.02,.03,.03,.38,c);b.rbox(q*.22,.52,.15,.03,.2,.03,c)}chaiseM=new THREE.InstancedMesh(b.build(),new THREE.MeshStandardMaterial({vertexColors:true,roughness:.45}),48);chaiseM.frustumCulled=false;chaiseM.castShadow=true;scene.add(chaiseM)}
  let n=0;for(const p of peds)if(p.assis&&!p.nu&&p.idle&&!p.down&&n<48){pm.makeRotationY(p.h).setPosition(p.x-Math.sin(p.h)*.08,ground(p.x,p.z),p.z-Math.cos(p.h)*.08);chaiseM.setMatrixAt(n,pm);chaiseM.setColorAt(n,tc.set([0x2f6fb5,0xb8322b,0xe9e6dc,0x2f8f5a][Math.floor(Math.abs(p.x*7))%4]));n++}chaiseM.count=n;chaiseM.instanceMatrix.needsUpdate=true;if(chaiseM.instanceColor)chaiseM.instanceColor.needsUpdate=true}
function stepPeds(dt){for(let i=peds.length-1;i>=0;i--){const p=peds[i],d=hyp(p.x-P.x,p.z-P.z);if(d>132||d>58&&(p.cl=(p.cl||rnd())-dt*.7)<0&&(p.cl=1,!vu(p.x,p.z,200,0))&&G.state==='play'){scene.remove(p.hum.g);if(p.et)p.et.p=0;peds.splice(i,1);continue}
    let v=0;if(p.down){p.down-=dt;p.x+=p.kx*dt;p.z+=p.kz*dt;p.kx*=1-2.2*dt;p.kz*=1-2.2*dt;p.yy=Math.max(0,p.yy+p.vy*dt);p.vy-=18*dt;collide(p,.3);const k=clamp(p.down*1.6,0,1);p.hum.g.position.set(p.x,ground(p.x,p.z)+p.yy+.14*k,p.z);p.hum.g.rotation.set(-1.45*k,p.h,0,'YXZ');p.hum.anim(dt,0,'sol');if(p.down<=0){p.down=0;p.flee=7;p.idle=0}continue}
    if(p.flee>0){p.flee-=dt;p.h+=wrap(Math.atan2(p.x-P.x,p.z-P.z)-p.h)*Math.min(1,dt*6);v=4.6;p.x+=Math.sin(p.h)*v*dt;p.z+=Math.cos(p.h)*v*dt;collide(p,.35)}
    else if(p.greet>0){p.greet-=dt;p.h+=wrap(Math.atan2(P.x-p.x,P.z-p.z)-p.h)*Math.min(1,dt*6)}
    else if(!p.idle){v=p.v;const dx=p.b.x-p.a.x,dz=p.b.z-p.a.z,l=hyp(dx,dz),of=p.of||5.6,tx=p.b.x-dz/l*p.side*of,tz=p.b.z+dx/l*p.side*of;if(hyp(tx-p.x,tz-p.z)<5.8||p.t>60){const o=p.b.l.filter(q=>q.town===p.b.town&&q!==p.a);const n=o.length?o[Math.floor(Math.random()*o.length)]:p.a;p.a=p.b;p.b=n;p.t=0}
      p.t+=dt;p.h+=wrap(Math.atan2(tx-p.x,tz-p.z)-p.h)*Math.min(1,dt*4);p.x+=Math.sin(p.h)*v*dt;p.z+=Math.cos(p.h)*v*dt;collide(p,.3);
      for(const c of cars){if(Math.abs(c.spd)>7&&hyp(c.x-p.x,c.z-p.z)<9&&c.drv==='moi'){p.flee=2.5;break}}}
    for(const c of cars){const q=hyp(c.x-p.x,c.z-p.z);if(q>4.8)continue;const S=Math.sin(c.h),C=Math.cos(c.h),f=(p.x-c.x)*S+(p.z-c.z)*C,r=-(p.x-c.x)*C+(p.z-c.z)*S;if(Math.abs(f)<c.V.L/2+.3&&Math.abs(r)<c.V.W/2+.3){const s=hyp(c.vx,c.vz);if(s>3.5){knock(p,c.vx*.75,c.vz*.75,2+s*.16);if(c.drv==='moi'){addHeat(1);Son.fx('coup');bubble(p,CRIS)}}else{p.x+=-C*Math.sign(r)*dt*3;p.z+=S*Math.sign(r)*dt*3}}}
    const y=ground(p.x,p.z);if(y<-.3)p.h+=Math.PI;p.hum.g.position.set(p.x,y,p.z);p.hum.g.rotation.set(0,p.h,0);p.sk=((p.sk||0)+1)%4;p.ac=(p.ac||0)+dt;if(d<38||!p.sk){const w=p.ac;p.ac=0;p.hum.anim(w,v,p.greet>0?'salut':p.idle?p.assis?'assis':p.parle?'parle':null:null)}}chaises()}
function knock(p,kx,kz,vy){p.down=2.6;p.kx=kx;p.kz=kz;p.vy=vy;p.yy=.05;p.greet=0}
let bub=null;function bubble(p,list){bub={p,t:2.4};$('bub').textContent=list[Math.floor(Math.random()*list.length)];$('bub').hidden=false}
const TYPES=['taxi','taxi','taxi','taxi','berline','berline','tout','tout','pickup','minibus','minibus','minibus','bajaj','bajaj','bus','camion','berline','pickup'];
function spawnCar(cop){const n=townNode(P.x,P.z,cop?55:40,cop?110:150);if(!n||!n.l.length)return null;const b=n.l[Math.floor(Math.random()*n.l.length)],dx=b.x-n.x,dz=b.z-n.z,l=hyp(dx,dz)||1,x=n.x+dx/l*7-dz/l*lane,z=n.z+dz/l*7+dx/l*lane;for(const c of cars)if(hyp(c.x-x,c.z-z)<11)return null;
  // éviter d'apparaître devant la caméra
  if(hyp(x-P.x,z-P.z)<95&&(x-camera.position.x)*-Math.sin(cam.yaw)+(z-camera.position.z)*-Math.cos(cam.yaw)<0&&!cop)return null;
  const c=new Car(cop?'police':TYPES[Math.floor(Math.random()*TYPES.length)],x,z,Math.atan2(dx,dz));c.drv=cop?'cop':'ia';c.a=n;c.b=b;c.sp=rr(8,12);return c}
// voitures garées au bord des rues
function garer(){const n=townNode(P.x,P.z,12,120);if(!n||!n.town)return;const o=n.l.filter(q=>q.town===n.town);if(!o.length)return;const b=o[Math.floor(Math.random()*o.length)],dx=b.x-n.x,dz=b.z-n.z,l=hyp(dx,dz);if(l<26)return;const t=rr(11,l-11),x=n.x+dx/l*t-dz/l*4.35,z=n.z+dz/l*t+dx/l*4.35;if(vu(x,z,55,16)||blocked(x,ground(x,z)+.8,z)||!libre(x,z,2.4))return;const c=new Car(['taxi','berline','berline','tout','pickup','minibus','bajaj'][Math.floor(Math.random()*7)],x,z,Math.atan2(dx,dz)+rr(-.03,.03));c.gare=1}
let popT=0,DENS=1;
function populate(dt){popT-=dt;if(popT>0)return;popT=.2;const ia=cars.filter(c=>c.drv==='ia').length;for(let k=0;k<2;k++)if(ia+k<(touch?20:30)*DENS)spawnCar();if(cars.filter(c=>c.gare&&!c.drv).length<(touch?9:15)*DENS)garer();for(let k=0;k<6;k++)if(peds.length<(touch?80:140)*DENS)spawnPed();
  for(const c of cars.slice()){const d=hyp(c.x-P.x,c.z-P.z);if(c===G.car||c.keep)continue;if(d>(c.drv==='ia'?185:200)||c.drv==='ia'&&d>85&&!vu(c.x,c.z,300,0)&&Math.random()<.12||c.gare&&!c.drv&&d>80&&!vu(c.x,c.z,300,0)||c.drv==='cop'&&!G.heat&&d>70)c.remove()}
  const cc=cars.filter(c=>c.drv==='cop').length;if(G.heat>=1&&cc<Math.min(5,Math.ceil(G.heat)))spawnCar(true)}

/* ---------- Police et « chaleur » ---------- */
function addHeat(n){if(G.state!=='play')return;const o=Math.ceil(G.heat);G.heat=Math.min(5,G.heat+n);G.heatT=0;if(Math.ceil(G.heat)>o&&o===0)toast('La police vous cherche')}
function stepPolice(dt){let near=1e9;for(const c of cars){if(c.drv!=='cop')continue;const d=hyp(c.x-P.x,c.z-P.z);near=Math.min(near,d);
    if(!G.heat){drive(c,dt,9);c.step(dt);continue}
    if(d>48){// rejoint par le réseau : nœud voisin le plus proche du joueur
      const l=hyp(c.x-c.b.x,c.z-c.b.z);if(l<9){let bn=null,bd=1e9;for(const n of c.b.l){const q=hyp(n.x-P.x,n.z-P.z)+(n===c.a?40:0);if(q<bd){bd=q;bn=n}}c.a=c.b;c.b=bn}aim(c,c.b.x,c.b.z,20)}
    else aim(c,P.x+(G.car?G.car.vx*.35:0),P.z+(G.car?G.car.vz*.35:0),G.car?25:14,!G.car);
    if(Math.abs(c.spd)<1&&d>9){c.stuck=(c.stuck||0)+dt;if(c.stuck>1.3){c.rev=1;c.stuck=0}}else if(!c.rev)c.stuck=0;if(c.rev>0){c.rev-=dt;c.thr=-1;c.in=.8}c.step(dt,.9+G.heat*.04);if(c.hp<=0&&d>40)c.remove();
    if(!G.car&&d<20&&!c.out&&cops.length<3){c.out=1;const h=new Human(AGENT);scene.add(h.g);cops.push({hum:h,x:c.x-Math.cos(c.h)*1.8,z:c.z+Math.sin(c.h)*1.8,h:c.h,c})}}
  for(let i=cops.length-1;i>=0;i--){const p=cops[i],d=hyp(p.x-P.x,p.z-P.z);if(d>70||!G.heat||G.car&&d>14){scene.remove(p.hum.g);p.c.out=0;cops.splice(i,1);continue}near=Math.min(near,d);if(p.down>0){p.down-=dt;p.x+=p.kx*dt;p.z+=p.kz*dt;p.kx*=.95;p.kz*=.95;p.hum.g.rotation.set(-1.45*clamp(p.down*2,0,1),p.h,0,'YXZ');collide(p,.35);p.hum.g.position.set(p.x,ground(p.x,p.z)+.1,p.z);continue}p.h=Math.atan2(P.x-p.x,P.z-p.z);const v=d>1.3?5.7:0;p.x+=Math.sin(p.h)*v*dt;p.z+=Math.cos(p.h)*v*dt;collide(p,.35);p.hum.g.position.set(p.x,ground(p.x,p.z),p.z);p.hum.g.rotation.set(0,p.h,0);p.hum.anim(dt,v)}
  if(G.heat){const slow=G.car?Math.abs(G.car.spd)<2:true,grab=G.car?near<6:cops.some(p=>!p.down&&hyp(p.x-P.x,p.z-P.z)<1.7);G.arrest=slow&&grab?G.arrest+dt:Math.max(0,G.arrest-dt*2);if(G.arrest>(G.car?2.6:1.1)){caught();return}
    G.heatT=near>85?G.heatT+dt:0;if(G.heatT>7||near>140&&G.heatT>5){G.heat=Math.max(0,Math.ceil(G.heat)-1);G.heatT=0;if(!G.heat)toast('Vous avez semé la police')}}
  G.near=near}
function aim(c,x,z,max,stopNear){const d=hyp(x-c.x,z-c.z),e=wrap(Math.atan2(x-c.x,z-c.z)-c.h);c.in=clamp(-e*2.2,-1,1);const v=stopNear&&d<13?0:max*(1-Math.min(.6,Math.abs(e)*.6));c.thr=c.spd<v?1:c.spd>v+2?-1:0;if(!v&&c.spd<.5)c.thr=0}
function fade(t,s,cb){G.state='fade';$('fade').className='on';$('ft').textContent=t;$('fs').textContent=s;Son.fx('rate');setTimeout(()=>{cb();G.state='play';$('fade').className=''},2100)}
function reset(x,z){if(G.car){G.car.drv=null;G.car=null}G.heat=0;G.arrest=0;for(const c of cars.slice())if(c.drv==='cop')c.remove();cops.forEach(p=>scene.remove(p.hum.g));cops.length=0;P.x=x;P.z=z;P.y=ground(x,z);P.vy=0;G.hp=G.hero.hp;P.hum.g.visible=true;cam.idle=9;cam.yaw=Math.PI;save()}
function caught(){const f=Math.round(G.money*.1);fade('Arrêté','Amende : '+fmt(f),()=>{if(G.m)fail(null);pay(-f,true);reset(455,-5)})}
function hurt(n){if(G.state!=='play')return;G.hp-=n;$('hurt').className='';void $('hurt').offsetWidth;$('hurt').className='on';if(G.hp<=0){const f=Math.round(G.money*.08);fade('À l’hôpital','Soins : '+fmt(f),()=>{if(G.m)fail(null);pay(-f,true);reset(535,85)})}}

/* ---------- Missions ---------- */
let target=null,route=[],routeT=0;
function setTarget(p,r=5){target=p?{x:p[0],z:p[1],r}:null;routeT=0}
function start(i){const m=MISSIONS[i];G.m=m;G.mi=i;G.step=-1;G.taxi=null;setTarget(null);if(m.car){const[t,x,z,h]=m.car;for(const c of cars.slice())if(c!==G.car&&hyp(c.x-x,c.z-z)<6)c.remove();const c=new Car(t,x,z,h);c.keep=1;G.mcar=c}toast(m.name,true);talk(m.intro,()=>advance())}
function advance(){const m=G.m;if(!m)return;const old=m.steps[G.step];if(old&&old.say)talk([old.say]);if(old&&old.storm)G.stormT=2;G.step++;const s=m.steps[G.step];G.time=s&&s.time||0;if(!s)return win();$('goal').textContent=s.txt;$('mission').hidden=false;Son.fx('point');
  if(s.t==='go')setTarget(s.p,s.stop?6:5);if(s.t==='car')setTarget(null);if(s.t==='race'){G.gate=0;setTarget(s.pts[0],9)}if(s.t==='heat'){G.heat=0;addHeat(s.n);setTarget(null)}
  if(s.t==='goats'){G.goats=s.pts.map(([x,z])=>addAnimal('cabri',x,z))}
  if(s.t==='chase'){const a=node(...s.at),b=node(...s.to);const c=G.thief=new Car('berline',a.x-2.3,a.z,Math.atan2(b.x-a.x,b.z-a.z),0xb3151c);c.a=a;c.b=b;c.drv='voleur';c.keep=1;c.hp=100}}
function clearMission(){if(G.goats)G.goats.forEach(a=>{a.follow=0;a.hx=a.x;a.hz=a.z;a.v=0});G.goats=null;if(G.thief&&!G.thief.dead){G.thief.keep=0;G.thief.drv=null}G.thief=null;if(G.mcar)G.mcar.keep=0;G.mcar=null;G.m=null;G.time=0;setTarget(null);$('mission').hidden=true}
function fail(t){clearMission();talkQ=[];talkCb=null;$('talk').hidden=true;if(t){toast('Mission échouée : '+t,true);Son.fx('rate')}}
function win(){const m=G.m;G.done=Math.max(G.done,G.mi+1);clearMission();toast('Mission réussie',true);Son.fx('gain');pay(m.reward);talk([m.end]);if(m.final)G.fw=16;save()}
function stepMission(dt){const s=G.m&&G.m.steps[G.step];
  if(G.time>0&&$('talk').hidden){G.time-=dt;if(G.time<=0){if(G.taxi){G.taxi=null;setTarget(null);$('mission').hidden=true;toast('Le client est parti sans payer')}else fail('trop tard')}}
  $('clock2').textContent=G.time>0?Math.floor(G.time/60)+':'+String(Math.floor(G.time%60)).padStart(2,'0'):'';
  if(s){if(G.mcar&&G.mcar.hp<=0&&!G.m.steps[G.step].t.match(/chase/))return fail('véhicule détruit');
    if(s.t==='car'){if(G.car&&(!s.type||G.car.type===s.type))return advance();if(G.mcar)setTarget([G.mcar.x,G.mcar.z],1)}
    if(s.t==='go'&&at(target,s.stop))return advance();
    if(s.t==='race'&&target&&hyp(P.x-target.x,P.z-target.z)<9){G.gate++;Son.fx('point');if(G.gate>=s.pts.length)return advance();setTarget(s.pts[G.gate],9)}
    if(s.t==='race')$('goal').textContent=s.txt+' ('+G.gate+' sur '+s.pts.length+')';
    if(s.t==='heat'&&!G.heat)return advance();
    if(s.t==='goats'){let n=0;for(const a of G.goats){if(!a.follow&&!G.car&&hyp(a.x-P.x,a.z-P.z)<3.4){a.follow=1;a.fi=G.goats.filter(q=>q.follow).length-1;Son.fx('bele')}if(a.follow)n++}$('goal').textContent=n<4?s.txt+' ('+n+' sur 4)':'Ramenez les cabris à Ayeeyo Khadra';if(n<4){const a=G.goats.filter(q=>!q.follow).sort((p,q)=>hyp(p.x-P.x,p.z-P.z)-hyp(q.x-P.x,q.z-P.z))[0];setTarget([a.x,a.z],2.5)}else{setTarget(s.home,5);if(at(target)){const g=G.goats;advance();return g}}}
    if(s.t==='chase'&&G.thief){const c=G.thief,d=hyp(c.x-P.x,c.z-P.z);setTarget([c.x,c.z],2);target.live=1;$('goal').textContent=s.txt+' ('+Math.round(Math.max(0,c.hp))+' %)';if(c.hp<=0){c.drv=null;return advance()}if(d>260)return fail('le voleur s’est échappé')}
  }else if(!G.m){
    if(G.taxi)stepTaxi();else{const m=MISSIONS[G.done];if(m){setTarget(m.at,3);$('mission').hidden=false;$('goal').textContent='Rejoindre '+m.giver+' ('+m.name+')';if(at(target)&&!G.heat&&(!G.car||Math.abs(G.car.spd)<3))start(G.done)}else{setTarget(null);$('mission').hidden=true}}}}
const at=(t,stop)=>t&&hyp(P.x-t.x,P.z-t.z)<t.r&&(!stop||!G.car||Math.abs(G.car.spd)<2.5);
G.onRam=(o,v)=>{if(o===G.thief){o.hp-=v*3.2;puff(o.x,o.y+1,o.z,{c:0x444444})}if(o.drv==='cop')addHeat(.5);else if(o.drv==='ia'&&v>6){addHeat(.34);if(v>9)toast('Accrochage signalé')}};
// Courses de taxi
function hail(){if(!G.car||G.car.type!=='taxi'||G.m||G.taxi)return;const n=townNode(P.x,P.z,35,150);if(!n||!n.town){toast('Personne n’attend de taxi par ici');return}G.taxi={ph:0};setTarget([n.x,n.z],7);$('goal').textContent='Un client attend, arrêtez-vous à sa hauteur';$('mission').hidden=false;Son.fx('point')}
function stepTaxi(){const x=G.taxi;if(!G.car||G.car.type!=='taxi'){G.taxi=null;setTarget(null);G.time=0;$('mission').hidden=true;toast('Course abandonnée');return}
  if(at(target,1)){if(!x.ph){const L=Object.entries(LIEUX).filter(([,p])=>hyp(p[0]-P.x,p[1]-P.z)>110),[n,p]=L[Math.floor(Math.random()*L.length)],d=hyp(p[0]-P.x,p[1]-P.z);x.ph=1;x.pay=400+Math.round(d*3.2/50)*50;setTarget(p,7);G.time=18+d/7;$('goal').textContent='Conduisez le client : '+n;Son.fx('porte');talk([['Client',pick(['Nabad ! ','Salam ! ','Bonjour ! '])+'Direction '+n+', s’il te plaît.']])}
    else{const tip=Math.round(G.time*8/50)*50;pay(x.pay+tip);toast('Course terminée, pourboire '+fmt(tip));Son.fx('gain');G.taxi=null;G.time=0;setTarget(null);save()}}}
// Itinéraire sur le réseau (Dijkstra)
function nearNode(x,z){let b=null,d=1e9;for(const n of nodes){const q=hyp(n.x-x,n.z-z);if(q<d){d=q;b=n}}return b}
function path(x0,z0,x1,z1){const s=nearNode(x0,z0),e=nearNode(x1,z1),D=new Map([[s,0]]),pr=new Map(),Q=new Set([s]);while(Q.size){let u=null,m=1e9;for(const n of Q)if(D.get(n)<m){m=D.get(n);u=n}Q.delete(u);if(u===e)break;for(const v of u.l){const d=m+hyp(u.x-v.x,u.z-v.z);if(d<(D.get(v)??1e9)){D.set(v,d);pr.set(v,u);Q.add(v)}}}const r=[];let n=e;while(n){r.unshift(n);n=pr.get(n)}return r}

/* ---------- Joueur ---------- */
let prompt=null;
function nearCar(){let b=null,d=4.2;for(const c of cars){const q=hyp(c.x-P.x,c.z-P.z)-c.V.W*.4;if(q<d&&c.hp>0&&Math.abs(c.spd)<9){d=q;b=c}}return b}
function shopHere(){return SHOPS.find(s=>hyp(s.p[0]-P.x,s.p[1]-P.z)<(s.k==='fix'?7:4.5)&&(s.k==='fix'?!!G.car:!G.car))}
function action(){if(G.state!=='play')return;if(!$('talk').hidden){nextTalk();return}const s=shopHere();if(s&&!(G.car&&Math.abs(G.car.spd)>3)){if(G.money<s.c){toast('Il vous manque de l’argent');return}if(s.k==='eat'){if(G.hp>=G.hero.hp){toast('Vous n’avez plus faim');return}pay(-s.c);G.hp=G.hero.hp;toast('Vous êtes en pleine forme');Son.fx('gain')}else{const c=G.car;if(c.done===time)return;pay(-s.c);const col=c.type==='taxi'||c.type==='police'?c.color:COUL[(COUL.indexOf(c.color)+1+Math.floor(Math.random()*5))%COUL.length];c.teinte(col);c.hp=c.V.hp;if(G.heat){G.heat=0;toast('Repeint : la police a perdu votre trace')}else toast('Véhicule remis à neuf');Son.fx('gain')}return}
  if(!G.car){for(const p of peds)if(!p.down&&!p.flee&&hyp(p.x-P.x,p.z-P.z)<2.4&&!nearCar()){p.greet=2.4;bubble(p,BARKS);return}}}
function enter(){if(G.state!=='play')return;if(G.car){const c=G.car;if(Math.abs(c.spd)>9)return toast('Ralentissez pour descendre');c.drv=null;c.thr=c.in=c.hand=0;c.vx*=.3;c.vz*=.3;let ok=false;for(const q of[1,-1]){const p={x:c.x+Math.cos(c.h)*q*(c.V.W/2+.7),z:c.z-Math.sin(c.h)*q*(c.V.W/2+.7)},x=p.x,z=p.z;collide(p,.35);if(hyp(p.x-x,p.z-z)<.5||q<0){P.x=p.x;P.z=p.z;ok=true;break}}P.y=ground(P.x,P.z);P.h=c.h;G.car=null;P.hum.g.visible=true;Son.fx('porte');return}
  const c=nearCar();if(!c)return;if(c.drv==='ia'||c.drv==='cop'){const h=new Human(c.drv==='cop'?AGENT:civil('h'));scene.add(h.g);const p={hum:h,a:c.a,b:c.b,side:1,v:1.4,x:c.x+Math.cos(c.h)*1.9,z:c.z-Math.sin(c.h)*1.9,h:c.h,t:0};knock(p,Math.cos(c.h)*3,-Math.sin(c.h)*3,2);peds.push(p);bubble(p,CRIS);addHeat(c.drv==='cop'?2:1)}
  c.drv='moi';G.car=c;P.hum.g.visible=false;cam.idle=9;Son.fx('porte');toast(c.V.name+(c.type==='taxi'&&!G.m?' : prenez un client avec '+(touch?'le bouton Client':'T'):''));if(Son.station<3)radio(0)}
function radio(n=1){Son.station=(Son.station+n)%4;const e=$('radio');e.textContent=Son.names[Son.station];e.className='';void e.offsetWidth;e.className='on'}
function punch(){if(G.car||P.hum.act>0||G.state!=='play')return;P.hum.act=.32;const x=P.x+Math.sin(P.h)*.9,z=P.z+Math.cos(P.h)*.9;for(const p of[...peds,...cops])if(!p.down&&hyp(p.x-x,p.z-z)<1.15){Son.fx('coup');knock(p,Math.sin(P.h)*3.4,Math.cos(P.h)*3.4,2.4);if(cops.includes(p)){p.down=3;addHeat(1)}else{bubble(p,CRIS);addHeat(.5)}break}}
function input(){let x=joy.x,y=joy.y;if(keys.KeyW||keys.ArrowUp)y+=1;if(keys.KeyS||keys.ArrowDown)y-=1;if(keys.KeyA||keys.ArrowLeft)x-=1;if(keys.KeyD||keys.ArrowRight)x+=1;return[clamp(x,-1,1),clamp(y,-1,1)]}
function stepPlayer(dt){const[ix,iy]=$('talk').hidden||!G.m||G.step>=0?input():[0,0];
  if(G.car){const c=G.car;c.thr=iy;c.in=ix;c.hand=!!keys.Space;c.step(dt,G.hero.drive);P.x=c.x;P.z=c.z;P.y=c.y;P.h=c.h;const v=Math.abs(c.spd);if(!paved(c.x,c.z)&&v>6&&Math.random()<dt*30)puff(c.x-Math.sin(c.h)*c.V.L*.45,c.y+.2,c.z-Math.cos(c.h)*c.V.L*.45,{l:1.3,s:.5});if(Math.abs(c.slip)>4&&paved(c.x,c.z)&&Math.random()<dt*30)puff(c.x-Math.sin(c.h)*1.6,c.y+.2,c.z-Math.cos(c.h)*1.6,{c:0xdddddd,l:.7});
    if(gy(c.x,c.z)<-1.1&&hyp(c.x-LAC.x,c.z-LAC.z)>LAC.r||c.y<-1.5){toast('À l’eau !');c.vx*=.3;c.vz*=.3;c.hp=0;c.drv=null;G.car=null;P.hum.g.visible=true;P.y=0}else if(c.hp<=0&&!c.told){c.told=1;toast('Moteur mort, descendez')}}
  else{const m=Math.min(1,hyp(ix,iy)),run=keys.ShiftLeft||keys.ShiftRight||hyp(joy.x,joy.y)>.93,deep=gy(P.x,P.z)<-1.1,sp=m>.1?(deep?2.4:run?G.hero.run:3.1)*Math.max(m,.5):0;P.v=lerp(P.v,sp,Math.min(1,dt*9));if(m>.1){const a=Math.atan2(-ix,iy)+cam.yaw+Math.PI;P.h+=wrap(a-P.h)*Math.min(1,dt*11)}
    const ox=P.x,oz=P.z;P.x+=Math.sin(P.h)*P.v*dt;P.z+=Math.cos(P.h)*P.v*dt;P.x=clamp(P.x,-HALF+25,HALF-25);P.z=clamp(P.z,-HALF+25,HALF-25);collide(P,.34,P.y);if(gy(P.x,P.z)-gy(ox,oz)>dt*P.v*1.7){P.x=ox;P.z=oz}
    for(const c of cars){const S=Math.sin(c.h),C=Math.cos(c.h),dx=P.x-c.x,dz=P.z-c.z,f=dx*S+dz*C,r=-dx*C+dz*S,L=c.V.L/2+.3,W=c.V.W/2+.3;if(Math.abs(f)<L&&Math.abs(r)<W&&P.y<c.y+1.2){const s=hyp(c.vx,c.vz);if(s>5&&!P.inv){hurt(s*2.6);P.inv=1.2;Son.fx('coup')}if(W-Math.abs(r)<L-Math.abs(f)){const q=(W-Math.abs(r))*Math.sign(r||1);P.x-=C*q;P.z+=S*q}else{const q=(L-Math.abs(f))*Math.sign(f);P.x+=S*q;P.z+=C*q}}}P.inv=Math.max(0,(P.inv||0)-dt);
    const g=Math.max(ground(P.x,P.z),deep?-.1:-9);if(keys.Space&&P.y<=g+.05&&!deep){P.vy=5.6}P.vy-=17*dt;P.y+=P.vy*dt;if(P.y<=g){P.y=P.y<g-.3?g:lerp(P.y,g,.5);P.vy=0}P.hum.g.position.set(P.x,P.y,P.z);P.hum.g.rotation.set(0,P.h,0);P.hum.anim(dt,P.v,deep?'nage':null)}
  for(const a of animals){if(!G.car||a.kx)continue;const c=G.car;if(hyp(a.x-c.x,a.z-c.z)<c.V.L*.5+.2&&Math.abs(c.spd)>4){if(a.kind==='cabri'){a.kx=c.vx*.8;a.kz=c.vz*.8;a.vy=4;Son.fx('bele')}else{c.vx*=-.25;c.vz*=-.25;crash(c,8);a.v=3;a.t=2}}}
  FLAGS.forEach(([x,z],i)=>{const o=G.fl[i];if(!o.visible)return;if(hyp(x-P.x,z-P.z)<2.6){o.visible=false;G.flags.push(i);Son.fx('gain');toast(G.flags.length<27?'Drapeau trouvé : '+G.flags.length+' sur 27':'Les 27 drapeaux ! Prime de l’indépendance',G.flags.length===27);pay(G.flags.length===27?50000:500);save()}})}
function stepCam(dt){const c=G.car,R=cam;R.idle+=dt;const v=c?c.spd:P.v;if(c&&R.idle>1.1&&Math.abs(v)>1.5)R.yaw+=wrap((v<-2?P.h:P.h+Math.PI)-R.yaw)*Math.min(1,dt*2.6);else if(!c&&R.idle>2.5&&P.v>1.5&&touch)R.yaw+=wrap(P.h+Math.PI-R.yaw)*Math.min(1,dt*.9);
  const D=(c?c.V.L*1.05+3+Math.abs(v)*.06:4.4)*(R.zoom||1),ty=P.y+(c?1.75:1.55),cp=Math.cos(R.pitch),dx=Math.sin(R.yaw)*cp,dz=Math.cos(R.yaw)*cp,dy=Math.sin(R.pitch);const sx=c?0:-Math.cos(R.yaw)*-.35,sz=c?0:-Math.sin(R.yaw)*.35;let d=D;for(let s=.6;s<=D;s+=.3){const x=P.x+sx+dx*s,y=ty+dy*s,z=P.z+sz+dz*s;if(blocked(x,y,z)||gy(x,z)+.35>y){d=Math.max(.7,s-.4);break}}
  R.d=d<R.d?lerp(R.d,d,Math.min(1,dt*20)):lerp(R.d,d,Math.min(1,dt*4));G.shake=Math.max(0,(G.shake||0)-dt*1.6);const q=G.shake*.25;camera.position.set(P.x+sx+dx*R.d+(Math.random()-.5)*q,Math.max(ty+dy*R.d+(Math.random()-.5)*q,.35),P.z+sz+dz*R.d);camera.lookAt(P.x+sx,ty+(c?.25:.1),P.z+sz);const f=(VW<VH?72:60)+(c?clamp(Math.abs(v)*.35,0,11):0);if(Math.abs(camera.fov-f)>.1){camera.fov=lerp(camera.fov,f,.1);camera.updateProjectionMatrix()}
  if(c){const S=Math.sin(c.h),C=Math.cos(c.h);head.position.set(c.x+S*c.V.L*.5,c.y+1,c.z+C*c.V.L*.5);head.target.position.set(c.x+S*16,c.y-.4,c.z+C*16)}}

/* ---------- Carte ---------- */
const X2=v=>(v+HALF)/2;
function star(g,x,y,r,c){g.fillStyle=c;g.strokeStyle='#fff';g.lineWidth=r*.28;g.beginPath();for(let i=0;i<10;i++){const q=i*Math.PI/5,s=i%2?r*.42:r;g.lineTo(x+Math.sin(q)*s,y-Math.cos(q)*s)}g.closePath();g.stroke();g.fill()}
function mini(){const c=$('mini'),g=c.getContext('2d'),w=c.width,h=c.height,r=w/150,z=(G.car?1.05:1.6)*r*1.6,ry=h*.62;g.setTransform(1,0,0,1,0,0);g.fillStyle='#3e96c4';g.fillRect(0,0,w,h);g.translate(w/2,ry);g.rotate(cam.yaw);g.scale(z,z);g.translate(-X2(P.x),-X2(P.z));g.drawImage(mapCanvas,0,0);
  if(target&&route.length&&!target.live){g.strokeStyle='#e3202b';g.lineWidth=2.6;g.lineJoin=g.lineCap='round';g.beginPath();g.moveTo(X2(P.x),X2(P.z));route.forEach(n=>g.lineTo(X2(n.x),X2(n.z)));g.lineTo(X2(target.x),X2(target.z));g.stroke()}
  const dot=(x,y,R,col)=>{g.fillStyle=col;g.strokeStyle='#fff';g.lineWidth=.6;g.beginPath();g.arc(X2(x),X2(y),R/z*r,0,TAU);g.fill();g.stroke()};SHOPS.forEach(s=>dot(s.p[0],s.p[1],3.6,s.k==='eat'?'#f08a1e':'#22252b'));cars.forEach(q=>q.drv==='cop'&&dot(q.x,q.z,4,Math.floor(time*4)%2?'#1c4fd0':'#e0202b'));
  const pt=(x,y)=>{const a=Math.cos(cam.yaw),b=Math.sin(cam.yaw),u=(X2(x)-X2(P.x))*z,v=(X2(y)-X2(P.z))*z;return[u*a-v*b+w/2,u*b+v*a+ry]};g.setTransform(1,0,0,1,0,0);
  if(target){let[x,y]=pt(target.x,target.z);const e=10*r;x=clamp(x,e,w-e);y=clamp(y,e,h-e);star(g,x,y,7*r,'#e3202b')}
  g.translate(w/2,ry);g.rotate(cam.yaw+Math.PI-P.h);g.fillStyle='#0d8f4f';g.strokeStyle='#fff';g.lineWidth=1.6*r;g.beginPath();g.moveTo(0,-7*r);g.lineTo(5*r,6*r);g.lineTo(0,3*r);g.lineTo(-5*r,6*r);g.closePath();g.stroke();g.fill()}
function bigMap(){const c=$('map'),g=c.getContext('2d');c.width=c.height=1000;g.drawImage(mapCanvas,0,0);if(target){g.strokeStyle='#e3202b';g.lineWidth=5;g.lineJoin='round';g.beginPath();g.moveTo(X2(P.x),X2(P.z));route.forEach(n=>g.lineTo(X2(n.x),X2(n.z)));g.lineTo(X2(target.x),X2(target.z));g.stroke()}
  g.textAlign='center';g.lineJoin='round';const lab=(t,x,y,s,c='#fff',o='#3a2413')=>{g.font=`${s}px Lalezar, Impact, sans-serif`;g.strokeStyle=o;g.lineWidth=s*.24;g.strokeText(t,X2(x),X2(y));g.fillStyle=c;g.fillText(t,X2(x),X2(y))};for(const[t,x,z]of[['Djibouti-ville',462,-150],['Balbala',190,480],['Arta',-80,180],['Ali Sabieh',95,820],['Dikhil',-360,580],['Tadjourah',-45,-405],['Obock',350,-645]])lab(t,x,z,38);for(const[t,x,z]of[['Lac Assal',-600,-60],['Lac Abbé',-690,640],['Grand Bara',-140,500],['Ghoubbet',-440,-165],['Aéroport',800,370],['Ras Bir',590,-560]])lab(t,x,z,25,'#ffe9b8');lab('Golfe de Tadjourah',60,-60,30,'#fff','#1c6f9c');
  SHOPS.forEach(s=>{g.fillStyle=s.k==='eat'?'#f08a1e':'#22252b';g.strokeStyle='#fff';g.lineWidth=2;g.beginPath();g.arc(X2(s.p[0]),X2(s.p[1]),7,0,TAU);g.fill();g.stroke()});if(target)star(g,X2(target.x),X2(target.z),15,'#e3202b');g.fillStyle='#0d8f4f';g.strokeStyle='#fff';g.lineWidth=4;g.beginPath();g.arc(X2(P.x),X2(P.z),10,0,TAU);g.stroke();g.fill();
  $('stat').textContent=`${G.done} missions sur ${MISSIONS.length}, ${G.flags.length} drapeaux sur 27`}
function menu(on){if(G.state==='play'&&on!==false){G.state='pause';if(document.exitPointerLock)document.exitPointerLock();$('pause').hidden=false;bigMap();$('resume').focus()}else if(G.state==='pause'){G.state='play';$('pause').hidden=true;$('c').focus()}}

/* ---------- Affichage ---------- */
let hudT=0,zone='';
function hud(dt){if(toastT>0){toastT-=dt;if(toastT<=0)$('toast').className=''}if(talkT>0&&!$('talk').hidden){talkT-=dt;if(talkT<=0)nextTalk()}
  if(bub){bub.t-=dt;const p=bub.p.hum.g.position,v=new THREE.Vector3(p.x,p.y+2.15,p.z).project(camera),e=$('bub');if(bub.t<=0){e.hidden=true;bub=null}else{e.style.opacity=v.z<1?1:0;e.style.transform=`translate(-50%,-100%) translate(${(v.x+1)/2*VW}px,${(1-v.y)/2*VH}px)`}}
  mini();hudT-=dt;if(hudT>0)return;hudT=.12;const h=Math.floor(G.hour),m=Math.floor(G.hour%1*60),tp=Math.round(29+13*Math.max(0,Math.sin((G.hour-7)/13*Math.PI))+G.storm*4);$('time').textContent=`${String(h).padStart(2,'0')}:${String(m).padStart(2,'0')}, ${tp} °C`;
  $('hp').style.width=clamp(G.hp/G.hero.hp*100,0,100)+'%';const lv=Math.ceil(G.heat);$('heat').hidden=!lv;[...$('heat').querySelectorAll('i')].forEach((e,i)=>e.className=i<lv?(G.heatT>0?'on out':'on'):'');
  const c=G.car;$('speed').hidden=!c;if(c){$('kmh').textContent=Math.round(Math.abs(c.spd)*3.6);$('dmg').style.width=c.hp/c.V.hp*100+'%'}
  const s=shopHere(),n=!c&&nearCar(),pd=!c&&!n&&peds.some(p=>!p.down&&!p.flee&&hyp(p.x-P.x,p.z-P.z)<2.4);let t='';if(s)t=`${touch?'Action':'F'} : ${s.l}, ${fmt(s.c)}`;else if(n)t=`${touch?'Monter':'E'} : monter (${n.V.name})`;else if(pd)t=`${touch?'Action':'F'} : saluer`;$('hint').textContent=t;$('hint').hidden=!t;
  $('bE').textContent=c?'Descendre':'Monter';$('bE').classList.toggle('dim',!c&&!n);$('bF').hidden=!(s||pd||!$('talk').hidden);$('bT').hidden=!(c&&c.type==='taxi'&&!G.m&&!G.taxi);$('bA').textContent=c?'Klaxon':'Frapper';$('bS').textContent=c?'Frein':'Sauter';
  const z=zoneAt(P.x,P.z);if(z!==zone){zone=z;$('zone').textContent=z;$('zone').className='';void $('zone').offsetWidth;$('zone').className='on'}}

/* ---------- Boucle ---------- */
let last=0,slowN=0,frames=0;
function sim(dt){time+=dt;G.hour=(G.hour+dt/38)%24;
  G.stormT-=dt;if(G.stormT<0){if(!G.st2){G.st2=42;toast('Le khamsin se lève !')}G.st2-=dt;if(G.st2<=0){G.st2=0;G.stormT=rr(200,320)}}G.storm=lerp(G.storm,G.st2>6?1:0,Math.min(1,dt*.35));
  stepPlayer(dt);if(G.state!=='play')return;
  for(const c of cars.slice()){const d=hyp(c.x-P.x,c.z-P.z);if(c.drv==='ia'){drive(c,dt,c.sp*(paved(c.x,c.z)?1:.8));c.step(dt)}else if(c.drv==='voleur'){drive(c,dt,d<60?17:11);c.thr=c.shock>0?.2:c.thr;c.step(dt)}else if(!c.drv){c.thr=c.in=0;c.hand=1;if(hyp(c.vx,c.vz)>.05||c.vy)c.step(dt)}
    if(c.hp<c.V.hp*.35&&d<80&&Math.random()<dt*9)puff(c.x+Math.sin(c.h)*c.V.L*.36,c.y+1.1,c.z+Math.cos(c.h)*c.V.L*.36,{c:c.hp<=0?0x222222:0x8a8a8a,s:.35,l:1.4,vy:2})}
  carsCollide(dt);stepPeds(dt);stepPolice(dt);if(G.state!=='play')return;stepAnimals(dt,P);populate(dt);stepMission(dt);
  if(G.fw>0){const o=G.fw;G.fw-=dt;if(Math.floor(o*1.6)!==Math.floor(G.fw*1.6))firework()}
  routeT-=dt;if(target&&routeT<0){route=path(P.x,P.z,target.x,target.z);if(route.length>1&&hyp(route[1].x-P.x,route[1].z-P.z)<hyp(route[1].x-route[0].x,route[1].z-route[0].z))route.shift();routeT=1.2}
  if(Math.floor(time/15)!==Math.floor((time-dt)/15)&&!G.m)save()}
function titleCam(){const t=time*.12,w=VW>820;camera.position.set((w?441.2:439.4)+Math.sin(t)*.25,(w?3.95:4.1)+Math.sin(t*1.3)*.05,w?85.6:84.3);camera.lookAt(w?441.4:438.8,w?4.45:1.9,98)}
function frame(now){requestAnimationFrame(frame);const raw=(now-last)/1000||.016,dt=Math.min(.05,raw);last=now;if(G.state==='pause')return;
  if(G.state==='title'){time+=dt;G.trio.forEach((h,i)=>h.anim(dt,0,HEROS[i]===G.hero?'salut':null));stepAnimals(dt,P);stepPeds(dt);titleCam()}
  else{if(G.state==='play')sim(dt);stepCam(dt);hud(dt)}
  boats.forEach((b,i)=>{b.position.y=Math.sin(time*.9+i)*.14;b.rotation.z=Math.sin(time*.7+i*2)*.035});stepFx(dt);
  const s=G.state==='play'?target:null;beam.visible=arrow.visible=!!s;if(s){const y=Math.max(ground(s.x,s.z),0),big=G.m&&G.m.steps[G.step]?.t==='race';beam.position.set(s.x,y,s.z);const r=Math.max(1.2,s.r*.75);beam.scale.set(r,big?9:6,r);beam.m.material.uniforms.t.value=time;arrow.position.set(s.x,y+(s.live||s.r<3?3.4:big?6:3.6)+Math.sin(time*3)*.2,s.z);arrow.rotation.y=time*1.8;arrow.scale.setScalar(big?1.6:.8)}
  G.fl.forEach((o,i)=>{o.rotation.y=time*.5+i});daylight(G.state==='title'?{x:439,y:3,z:92}:P);Son.frame(G.state==='play'?G.car:null,G.storm,G.heat&&G.near<120?1-G.near/140:0);VU.nuit.value=clamp(M.lit.emissiveIntensity/1.5,0,1);for(const c of cars){c.g.updateMatrixWorld();c.vue(hyp(c.x-camera.position.x,c.z-camera.position.z),dt)}camera.updateMatrixWorld();dessinerFoule(camera);renderer.render(scene,camera);
  // qualité adaptative
  if(++frames>90&&raw<.5){if(raw>.034)slowN++;else slowN=Math.max(0,slowN-1);if(slowN>70){slowN=0;if(DENS>.75){DENS=.7;HQ*=.8}else if(DENS>.5){DENS=.5;HQ*=.75}const r=renderer.getPixelRatio();if(r>.8){renderer.setPixelRatio(Math.max(.75,r*.8));size()}else if(sun.castShadow)sun.castShadow=false}}}

/* ---------- Commandes ---------- */
function controls(){const cv=$('c');addEventListener('keydown',e=>{if(e.target.closest&&e.target.closest('button')&&(e.code==='Space'||e.code==='Enter'))return;if(G.state==='play'&&/Arrow|Space|Tab/.test(e.code))e.preventDefault();if(e.repeat){return}keys[e.code]=1;
    if(e.code==='Escape'||e.code==='KeyP'||e.code==='Tab')return menu();if(G.state!=='play')return;({KeyE:enter,Enter:action,KeyF:action,KeyG:punch,KeyH:()=>G.car&&Son.horn(.3,G.car.type),KeyR:()=>G.car&&radio(),KeyT:hail,KeyC:()=>cam.zoom=cam.zoom===1.7?.8:cam.zoom===.8?1:1.7}[e.code]||(()=>{}))()});
  addEventListener('keyup',e=>{keys[e.code]=0});addEventListener('blur',()=>{for(const k in keys)keys[k]=0;joy.x=joy.y=0});
  const look=(dx,dy,k)=>{cam.yaw-=dx*k;cam.pitch=clamp(cam.pitch+dy*k,-.12,1.15);cam.idle=0};let drag=null;
  cv.addEventListener('pointerdown',e=>{if(G.state!=='play')return;if(e.pointerType==='mouse'){if(document.pointerLockElement===cv){punch();return}try{const r=cv.requestPointerLock();if(r&&r.catch)r.catch(()=>{})}catch(x){}}drag=e.pointerId;drag={id:e.pointerId,x:ptX(e),y:ptY(e)}});
  addEventListener('pointermove',e=>{if(G.state!=='play')return;if(document.pointerLockElement===cv)look(e.movementX,e.movementY,.0024);else if(drag&&drag.id===e.pointerId){look(ptX(e)-drag.x,ptY(e)-drag.y,.006);drag.x=ptX(e);drag.y=ptY(e)}});
  const up=e=>{if(drag&&drag.id===e.pointerId)drag=null};addEventListener('pointerup',up);addEventListener('pointercancel',up);cv.addEventListener('wheel',e=>{cam.zoom=clamp((cam.zoom||1)+Math.sign(e.deltaY)*.12,.7,2)},{passive:true});
  const J=$('joy'),K=$('knob');let id=null;const mv=e=>{const r=J.getBoundingClientRect(),R=r.width/2;let x=(e.clientX-r.left-R)/(R*.75),y=(e.clientY-r.top-R)/(R*.75);if(tourne)[x,y]=[y,-x];const l=hyp(x,y);if(l>1){x/=l;y/=l}joy.x=Math.abs(x)<.12?0:x;joy.y=Math.abs(y)<.12?0:-y;K.style.transform=`translate(${x*R*.6}px,${y*R*.6}px)`};
  J.addEventListener('pointerdown',e=>{id=e.pointerId;J.setPointerCapture(id);mv(e)});J.addEventListener('pointermove',e=>e.pointerId===id&&mv(e));const end=e=>{if(e.pointerId===id){id=null;joy.x=joy.y=0;K.style.transform=''}};J.addEventListener('pointerup',end);J.addEventListener('pointercancel',end);
  const tap=(i,f)=>$(i).addEventListener('pointerdown',e=>{e.preventDefault();f()});tap('bE',enter);tap('bF',action);tap('bA',()=>G.car?Son.horn(.3,G.car.type):punch());tap('bT',hail);tap('bR',()=>G.car&&radio());$('bS').addEventListener('pointerdown',e=>{e.preventDefault();keys.Space=1});for(const n of['pointerup','pointercancel','pointerleave'])$('bS').addEventListener(n,()=>keys.Space=0);
  $('bM').onclick=()=>menu();$('resume').onclick=()=>menu(false);$('talk').onclick=nextTalk;$('mute').onclick=()=>{Son.muted=!Son.muted;if(Son.out)Son.out.gain.value=Son.muted?0:.7;$('mute').textContent=Son.muted?'Remettre le son':'Couper le son'};
  $('retry').onclick=()=>{menu(false);if(G.m)fail('abandonnée')};document.addEventListener('visibilitychange',()=>{if(document.hidden&&G.state==='play')menu()})}
function choose(h){G.hero=h;document.querySelectorAll('#heros button').forEach((b,i)=>b.setAttribute('aria-pressed',HEROS[i]===h));$('info').textContent=h.info}
function play(d){pleinEcran();Son.init();if(Son.ctx&&Son.ctx.state==='suspended')Son.ctx.resume();G.hp=G.hero.hp;P.hum=G.trio[HEROS.indexOf(G.hero)];G.trio.forEach(h=>{if(h!==P.hum)scene.remove(h.g)});
  if(d){G.money=d.money;G.done=d.done;G.flags=d.flags||[];G.hour=d.hour||9;P.x=d.x;P.z=d.z;const p={x:P.x,z:P.z};collide(p,.5);if(gy(p.x,p.z)<0)p.x=490,p.z=46;P.x=p.x;P.z=p.z;G.fl.forEach((o,i)=>o.visible=!G.flags.includes(i))}else{P.x=486;P.z=74;G.done=0;G.money=1500;G.flags=[]}
  P.y=ground(P.x,P.z);P.h=0;cam.yaw=Math.PI;for(const c of cars.slice())if(c.title)c.remove();for(let i=0;i<40;i++){popT=0;populate(1)}$('title').hidden=true;$('hud').hidden=false;document.body.classList.add('playing');G.state='play';size();pay(0,true);$('c').focus();if(!d)toast(touch?'Suivez l’étoile rouge':'Suivez l’étoile rouge',true)}
async function boot(){const bar=(t,p)=>{$('load').textContent=t;$('bar').style.width=p+'%';return new Promise(r=>setTimeout(r,20))};
  try{await bar('On trace les routes…',12);try{await Promise.race([document.fonts.load('40px Lalezar'),new Promise(r=>setTimeout(r,1500))])}catch(e){}setup();const im=new Image();im.src='donnees/humains.jpg';await im.decode();initHumains(im);addLots(scene);try{await photos()}catch(e){console.warn('photos',e)}buildTerrain();await bar('On peint les maisons…',38);TOWNS.forEach(buildTown);landmarks();
    // les enseignes utilisent la police chargée
    const g=signT.image.getContext('2d');SIGNS.forEach(([t,b,f],i)=>{const x=i%2*512,y=(i>>1)*128;g.fillStyle=b;g.fillRect(x+12,y+12,488,104);g.fillStyle=f;let s=62;do{g.font=`${s}px Lalezar, Impact, sans-serif`;s-=3}while(g.measureText(t).width>455);g.fillText(t,x+256,y+68)});signT.needsUpdate=true;
    await bar('On plante les palmiers…',62);vegetation();buildWater();buildMap();finishWorld();await bar('Tout le monde se réveille…',84);buildAnimals();setupFx();
    for(const[x,z,n]of[[200,365,4],[240,410,4],[372,212,3],[490,215,3],[430,265,3],[-90,275,2],[110,730,3],[-340,640,3]])for(let i=0;i<n;i++)addAnimal('cabri',x+rr(-7,7),z+rr(-3,3));for(const[x,z,n]of[[-478,75,4],[-150,500,3],[-20,445,3],[-520,672,3],[200,-455,2],[30,390,2]])for(let i=0;i<n;i++)addAnimal('chameau',x+rr(-12,12),z+rr(-8,8));
    G.trio=HEROS.map((h,i)=>{const o=new Human(h.geo);o.g.position.set(439.9-i*1.0,ground(439,91),90.4+(i===1?-.45:0));o.g.rotation.y=2.95+i*.16;scene.add(o.g);return o});P.x=439;P.z=88;const tx=new Car('taxi',434.2,93.4,2.0);tx.title=1;new Car('bajaj',446.5,93.6,-1.9,0x1d5fa0).title=1;
    controls();$('heros').innerHTML='';HEROS.forEach(h=>{const b=document.createElement('button');b.textContent=h.name;b.onclick=()=>choose(h);$('heros').append(b)});const d=load();choose(d?HEROS.find(h=>h.id===d.hero):HEROS[0]);
    $('go').onclick=()=>play(null);$('cont').hidden=!d;if(d)$('cont').onclick=()=>{choose(HEROS.find(h=>h.id===d.hero));play(d)};G.state='title';HQ=touch?.6:1;ecran();for(let i=0;i<200;i++)if(peds.length<(touch?70:110))spawnPed();$('loading').hidden=true;$('menu').hidden=false;window.K={G,P,cars,peds,cam,start,advance,enter,keys,renderer,cops,animals};
    window.claude?.hot?.snapshot?.(()=>{if(G.state==='play'||G.state==='pause')save();return{}});requestAnimationFrame(frame)}
  catch(e){console.error(e);$('load').textContent='Le jeu n’a pas pu démarrer : votre navigateur doit accepter la 3D (WebGL).'}}
boot();
