// All sound: recorded samples (assets/audio), looping music with crossfade, and synthesised ambience/UI tones.
import {clamp,rand,pick} from './util.js';
const N='rifle rifle2 marble shotgun star reload pump boom roar_big roar_mid roar_mid2 raptor raptor2 herb herb2 bronto bite hurt die stomp bark toy kid ouch eat munch drink burp snore grunt bram wood stone pick craft chest click quest swing step1 step2 step3 stepr1 stepr2 stepr3 spit splash block tree zip gear fire happy w_click w_sub w_tail w_rifle w_thump w_marble w_star w_twang w_bow w_draw w_ready w_stone w_zap w_arc w_ember w_emberhit w_drum w_breech w_marbles w_crank w_vent t_pop t_foomp t_plink t_pew t_boing t_zip t_sparkle t_poof t_tock t_wind t_ding'.split(' ');
export class Sound{
 constructor(){this.buf={};this.raw={};this.vol={sfx:.9,music:.45,voice:1};this.music={};this.cur=null;this.L={x:0,y:0,z:0,yaw:0};this.last={}}
 load(tick){return Promise.all(N.map(async n=>{try{this.raw[n]=await(await fetch('assets/audio/'+n+'.mp3')).arrayBuffer()}catch(e){}tick?.()}))}
 async start(){if(this.ctx){this.ctx.resume();return}
  const C=window.AudioContext||window.webkitAudioContext;if(!C)return;const c=this.ctx=new C();
  this.out=c.createDynamicsCompressor();this.out.threshold.value=-14;this.out.ratio.value=5;this.out.connect(c.destination);
  this.sfx=c.createGain();this.sfx.gain.value=this.vol.sfx;this.sfx.connect(this.out);this.mus=c.createGain();this.mus.gain.value=this.vol.music;this.mus.connect(this.out);this.vox=c.createGain();this.vox.gain.value=this.vol.voice*1.25;this.voxA=c.createAnalyser();this.voxA.fftSize=512;this.vox.connect(this.voxA);this.voxA.connect(this.out);
  const b=this.nb=c.createBuffer(1,c.sampleRate*2,c.sampleRate),d=b.getChannelData(0);let br=0;for(let i=0;i<d.length;i++){br=(br+.02*(Math.random()*2-1))/1.02;d[i]=br*3.5}
  const w=this.wb=c.createBuffer(1,c.sampleRate*2,c.sampleRate),e=w.getChannelData(0);for(let i=0;i<e.length;i++)e[i]=Math.random()*2-1;
  this.amb={wind:this.loop(this.nb,'lowpass',420,.0),sea:this.loop(this.wb,'lowpass',700,0),bugs:this.loop(this.wb,'bandpass',5200,0,14),fire:this.loop(this.wb,'bandpass',900,0,.8),rush:this.loop(this.wb,'bandpass',600,0,.6)};
  for(const n in this.raw)c.decodeAudioData(this.raw[n].slice(0),b=>this.buf[n]=b,()=>{});this.raw={};
  if(this.want){const w=this.want;this.want=null;this.play_music(w)}}
 loop(b,type,f,g,q=1){const c=this.ctx,s=c.createBufferSource();s.buffer=b;s.loop=true;const l=c.createBiquadFilter();l.type=type;l.frequency.value=f;l.Q.value=q;const a=c.createGain();a.gain.value=g;s.connect(l).connect(a).connect(this.sfx);s.start();return a}
 setAmb(o){if(!this.ctx)return;for(const k in o)this.amb[k].gain.setTargetAtTime(o[k],this.ctx.currentTime,.4)}
 play(n,{at,v=1,r=1,range=70,gap=0}={}){const c=this.ctx;if(!c)return;if(Array.isArray(n))n=pick(n);const b=this.buf[n];if(!b)return;
  const now=c.currentTime;if(gap&&now-(this.last[n]||-9)<gap)return;this.last[n]=now;
  const s=c.createBufferSource();s.buffer=b;s.playbackRate.value=r*rand(.95,1.05);const g=c.createGain();let tail=g;
  if(at){const dx=at.x-this.L.x,dz=at.z-this.L.z,d=Math.hypot(dx,dz,(at.y||0)-this.L.y);if(d>range*4)return;v*=1/(1+(d/range*3)**2);
   if(c.createStereoPanner){const p=c.createStereoPanner();const a=Math.atan2(dx,dz)-this.L.yaw;p.pan.value=clamp(-Math.sin(a)*Math.min(1,d/8)*.8,-1,1);const f=c.createBiquadFilter();f.type='lowpass';f.frequency.value=Math.max(900,19000/(1+d/range*2));g.connect(f).connect(p);tail=p}}
  g.gain.value=v;s.connect(g);tail.connect(this.sfx);s.start();return s}
 tone(f,d=.12,v=.2,type='sine',f2){const c=this.ctx;if(!c)return;const o=c.createOscillator(),g=c.createGain(),t=c.currentTime;o.type=type;o.frequency.setValueAtTime(f,t);if(f2)o.frequency.exponentialRampToValueAtTime(f2,t+d);g.gain.setValueAtTime(v,t);g.gain.exponentialRampToValueAtTime(.0008,t+d);o.connect(g).connect(this.sfx);o.start();o.stop(t+d)}
 chime(a=[523,659,784,1047],v=.12,gap=90){a.forEach((f,i)=>setTimeout(()=>{this.tone(f,.7,v,'triangle');this.tone(f*2,.5,v*.3)},i*gap))}
 bird(){const f=rand(2100,4200),n=2+Math.random()*5|0;for(let i=0;i<n;i++)setTimeout(()=>this.tone(f*rand(.9,1.1),.09,rand(.008,.025),'sine',f*rand(.75,1.35)),i*rand(90,130))}
 babble(kind,text){const cfg={kid:['kid',1.25],bram:['bram',.75],pup:['bark',1.15],oldpup:['bark',.8],knight:['gear',1.5],toy:['toy',1.1],mom:['kid',.85]}[kind]||['kid',1];const n=Math.min(4,1+text.length/40|0);for(let i=0;i<n;i++)setTimeout(()=>this.play(cfg[0],{v:.45,r:cfg[1]*rand(.88,1.15)}),i*210)}
 play_music(n){if(!this.ctx){this.want=n;return}if(this.cur===n)return;this.cur=n;for(const k in this.music){const m=this.music[k];m.t=k===n?1:0}
  if(!this.music[n]){const a=new Audio('assets/audio/m_'+n+'.mp3');a.loop=true;const g=this.ctx.createGain();g.gain.value=0;try{this.ctx.createMediaElementSource(a).connect(g).connect(this.mus)}catch(e){}this.music[n]={a,g,t:1}}
  for(const k in this.music){const m=this.music[k];clearTimeout(m.off);m.g.gain.setTargetAtTime(m.t,this.ctx.currentTime,1.1);if(m.t)m.a.play().catch(()=>{});else m.off=setTimeout(()=>m.a.pause(),5000)}}
 volume(k,v){this.vol[k]=v;const g=k==='music'?this.mus:k==='voice'?this.vox:this.sfx;if(g){g.gain.cancelScheduledValues(0);g.gain.value=k==='voice'?v*1.25:v}}
 /** music and world step back while someone speaks */
 duck(d){const c=this.ctx;if(!c)return;for(const[g,v,q]of[[this.mus.gain,this.vol.music,.38],[this.sfx.gain,this.vol.sfx,.6]]){g.cancelScheduledValues(0);if(d>0){g.setTargetAtTime(v*q,c.currentTime,.12);g.setTargetAtTime(v,c.currentTime+d+.25,.35)}else g.setTargetAtTime(v,c.currentTime,.3)}}
 pause(p){if(this.ctx)p?this.ctx.suspend():this.ctx.resume()}
}
