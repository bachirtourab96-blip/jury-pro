// Son entièrement synthétisé ; la musique est composée au hasard sur des gammes pentatoniques.
const Son={ctx:null,muted:false,station:0,
  names:['Radio Khamsin','Balbala Vibration','Golfe FM','Radio éteinte'],
  init(){if(this.ctx)return;try{const A=window.AudioContext||window.webkitAudioContext,c=this.ctx=new A();this.out=c.createGain();this.out.gain.value=this.muted?0:.7;this.out.connect(c.destination);
    const n=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=n.getChannelData(0);for(let i=0;i<d.length;i++)d[i]=Math.random()*2-1;this.nb=n;
    this.eng=c.createOscillator();this.eng.type='sawtooth';this.eng2=c.createOscillator();this.eng2.type='square';this.ef=c.createBiquadFilter();this.ef.frequency.value=300;this.eg=c.createGain();this.eg.gain.value=0;this.eng.connect(this.ef);this.eng2.connect(this.ef);this.ef.connect(this.eg);this.eg.connect(this.out);this.eng.start();this.eng2.start();
    const loop=(f,type)=>{const s=c.createBufferSource();s.buffer=n;s.loop=true;const q=c.createBiquadFilter();q.type=type;q.frequency.value=f;const g=c.createGain();g.gain.value=0;s.connect(q);q.connect(g);g.connect(this.out);s.start();return{q,g}};
    this.wind=loop(420,'lowpass');this.skid=loop(1500,'bandpass');
    this.sir=c.createOscillator();this.sir.type='triangle';this.sg=c.createGain();this.sg.gain.value=0;this.sir.connect(this.sg);this.sg.connect(this.out);this.sir.start();
    this.mus=c.createGain();this.mus.gain.value=0;this.mus.connect(this.out);this.next=c.currentTime+.1;this.beat=0}catch(e){this.ctx=null}},
  tone(f,t,l,v,type='triangle',to=this.out,slide){const c=this.ctx,o=c.createOscillator(),g=c.createGain();o.type=type;o.frequency.setValueAtTime(f,t);if(slide)o.frequency.exponentialRampToValueAtTime(slide,t+l);g.gain.setValueAtTime(0,t);g.gain.linearRampToValueAtTime(v,t+.006);g.gain.exponentialRampToValueAtTime(.0004,t+l);o.connect(g);g.connect(to);o.start(t);o.stop(t+l+.02)},
  burst(t,l,v,f,to=this.out,type='bandpass'){const c=this.ctx,s=c.createBufferSource();s.buffer=this.nb;const q=c.createBiquadFilter(),g=c.createGain();q.type=type;q.frequency.value=f;g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0004,t+l);s.connect(q);q.connect(g);g.connect(to);s.start(t,Math.random());s.stop(t+l)},
  fx(n,v=1){if(!this.ctx)return;const t=this.ctx.currentTime;({choc:()=>{this.burst(t,.35,.6*v,500,this.out,'lowpass');this.burst(t,.14,.35*v,2600)},coup:()=>this.burst(t,.1,.5,700),porte:()=>{this.burst(t,.08,.4,300,this.out,'lowpass');this.burst(t+.05,.05,.3,1300)},
    gain:()=>[523,659,784,1047].forEach((f,i)=>this.tone(f,t+i*.07,.3,.16)),point:()=>{this.tone(880,t,.12,.14);this.tone(1320,t+.07,.2,.14)},rate:()=>[330,277,220].forEach((f,i)=>this.tone(f,t+i*.16,.4,.2)),texte:()=>this.tone(640,t,.05,.05),bele:()=>{for(let i=0;i<5;i++)this.tone(430-i*9,t+i*.07,.08,.09,'sawtooth')},feu:()=>{this.tone(300,t,.5,.06,'sine',this.out,1500);this.burst(t+.5,.9,.4,1200)}}[n]||(()=>{}))()},
  horn(v=.3,type){if(!this.ctx)return;const t=this.ctx.currentTime,f=type==='camion'?190:type==='bajaj'?620:390;for(const q of[f,f*1.26])this.tone(q,t,.38,.17*v/.3,'square')},
  frame(car,storm,siren){if(!this.ctx)return;const t=this.ctx.currentTime,S=(p,v,k=.08)=>p.setTargetAtTime(v,t,k);
    if(car){const r=Math.abs(car.spd),g=(r%9)/9,f=(car.type==='camion'?34:car.type==='bajaj'?72:48)+g*46+r*1.1;S(this.eng.frequency,f);S(this.eng2.frequency,f/2);S(this.ef.frequency,220+r*22+Math.abs(car.thr)*260);S(this.eg.gain,car.hp>0?.075+Math.abs(car.thr)*.05:0);S(this.skid.g.gain,clamp(Math.abs(car.slip)*.03-.06,0,.18))}else{S(this.eg.gain,0);S(this.skid.g.gain,0)}
    S(this.wind.g.gain,.025+storm*.22,.5);S(this.sg.gain,siren*.07);S(this.sir.frequency,Math.floor(t*1.8)%2?640:480,.02);
    S(this.mus.gain,car&&this.station<3?.5:0,.2);this.music(t)},
  music(t){if(this.next<t)this.next=t+.05;const st=this.station;if(st>2)return;
    const Q=[{bpm:98,sc:[0,2,4,7,9],r:196},{bpm:118,sc:[0,3,5,7,10],r:174.6},{bpm:84,sc:[0,2,5,7,10],r:220}][st],d=60/Q.bpm/4;
    while(this.next<t+.25){const b=this.beat++%16,T=this.next,m=this.mus,bar=Math.floor(this.beat/16)%4;
      // percussions en cycle 3+3+2 joué deux fois
      if([0,3,6,8,11,14].includes(b))this.tone(b%8?190:120,T,.16,b%8?.3:.5,'sine',m,b%8?140:52);if(b%4===2)this.burst(T,.07,.16,3800,m);if(st===1&&b%8===4)this.burst(T,.14,.3,1700,m);
      if(b%8===0)this.tone(Q.r/2*Math.pow(2,Q.sc[[0,3,2,3][bar]]/12),T,d*6,.26,'triangle',m);
      if(b===0||this.mel===undefined)this.mel=2+Math.floor(Math.random()*4);if(Math.random()<(b%2?.38:.66)){this.mel=clamp(this.mel+Math.floor(Math.random()*5)-2,0,9);const n=Q.sc[this.mel%5]+12*Math.floor(this.mel/5),f=Q.r*Math.pow(2,n/12);this.tone(f,T,.34,.2,st===2?'sine':'sawtooth',m);this.tone(f*2,T,.13,.06,'triangle',m);if(st!==1&&Math.random()<.25)this.tone(f*1.02,T+d*.5,.2,.1,'sawtooth',m)}
      this.next+=d}}};
