// Seven great beasts. One shared fight engine (telegraph -> strike -> recovery, read from pattern tables) and seven rule sets built on top.
// Colour language, the same in every arena: striped red-orange = danger, gold = your chance, teal = safe light.
import * as T from 'three';
import {V,clamp,lerp,smooth,damp,angDiff,rand,pick,G,haze,TAU} from './util.js';
import {POI} from './world.js';
const hyp=Math.hypot,yawTo=(a,b)=>Math.atan2(b.x-a.x,b.z-a.z),val=v=>Array.isArray(v)?pick(v):v,_a=V(),_b=V(),_c=V(),_o=V(),_d=V();
const RED=0xff5a24,GOLD=0xffcf4a,TEAL=0x59f0d0,HGT=`uniform highp sampler2D uH;float ht(vec2 p){vec2 u=clamp((p+700.)/2.734375,0.,511.);ivec2 i=ivec2(u);vec2 f=u-vec2(i);float a=texelFetch(uH,i,0).r,b=texelFetch(uH,i+ivec2(1,0),0).r,c=texelFetch(uH,i+ivec2(0,1),0).r,d=texelFetch(uH,i+1,0).r;return f.x+f.y<1.?a+(b-a)*f.x+(c-a)*f.y:d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}
float hs(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float vn(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(hs(i),hs(i+vec2(1,0)),f.x),mix(hs(i+vec2(0,1)),hs(i+1.),f.x),f.y);}`;

// --- ground markings: a pooled patch of ground that follows the terrain and draws one shape ---------------------------------
const KIND={disc:0,cone:1,lane:2,wave:3,zone:4,light:5,shade:6};
class Decals{
 constructor(sc,w,n=34){this.l=[];const g=new T.PlaneGeometry(2,2,26,26).rotateX(-Math.PI/2),hU=w.hU?.uH||{value:null};
  for(let i=0;i<n;i++){const m=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:{uH:hU,uTime:G.uTime,uC:{value:new T.Vector3()},uS:{value:new T.Vector4()},uK:{value:0},uO:{value:0},uF:{value:0},uCol:{value:new T.Color()}},
   vertexShader:HGT+`uniform vec3 uC;uniform vec4 uS;varying vec2 q;void main(){q=uS.x==2.?vec2(position.x*uS.z,(position.z*.5+.5)*uS.y):position.xz*uS.y*1.05;float s=sin(uC.z),c=cos(uC.z);vec2 w=uC.xy+vec2(c,-s)*q.x+vec2(s,c)*q.y;
vec4 v=viewMatrix*vec4(w.x,ht(w)+.1,w.y,1.);gl_Position=projectionMatrix*v;float l=length(v.xyz);vec4 z=projectionMatrix*vec4(v.xyz*(1.-min(.45,.62/l)),1.);gl_Position.z=z.z/z.w*gl_Position.w;}`,
   fragmentShader:HGT+`uniform vec4 uS;uniform float uK,uO,uF,uTime;uniform vec3 uCol;varying vec2 q;void main(){float r=uS.y,w=uS.z,d=length(q),a=0.,e=0.,k=uK;vec3 c=uCol;float px=fwidth(d)*1.5+.05;
if(uS.x==3.){float t=abs(d-w);a=smoothstep(uS.w,uS.w*.35,t);a=a*.75+smoothstep(px*2.,0.,abs(t-uS.w*.5))*.3;c=mix(c,vec3(1.,.95,.8),a*.45);}
else if(uS.x==4.){float n=vn(q*.7+uTime*.35)*.6+vn(q*1.9-uTime*.6)*.4;a=smoothstep(w-.1,w+1.,d)*smoothstep(r,r-1.5,d)*(.4+.5*smoothstep(.35,.75,n));c=mix(c*.55,vec3(1.,.8,.35),smoothstep(.62,.8,n));e=smoothstep(.35,0.,abs(d-w));a=max(a,e);}
else if(uS.x==5.){float u=d/r;a=pow(max(0.,1.-u*u),1.4)*.55+smoothstep(px+.12,0.,abs(d-r*.97))*.7;}
else if(uS.x==6.){a=smoothstep(r,r*.9,d)*(.3+.45*k)*(.8+.3*vn(q*.35+uTime*.4));}
else{float ed,f;if(uS.x==0.){ed=r-d;f=step(d,r*k);}else if(uS.x==1.){float an=abs(atan(q.x,q.y));ed=min(r-d,(w-an)*max(d,.01));f=step(d,r*k);}else{ed=min(w-abs(q.x),min(q.y,r-q.y));f=step(q.y,r*k);}
if(ed<0.)discard;float st=smoothstep(.42,.58,abs(fract((q.x+(uS.x==2.?-abs(q.x)*2.+q.x:0.)+q.y)*.42-uTime*.5)-.5)*2.);e=smoothstep(.17+px,.05,ed);a=.12+.1*st+f*(.26+.12*st)+e*.85+.55*smoothstep(1.,0.,ed)*.35;c=mix(c,vec3(1.,.93,.7),e*.35);}
c=mix(c,vec3(1.,.97,.85),uF*.7);a=clamp(a+uF*.35*step(.01,a),0.,1.)*uO;if(a<.004)discard;gl_FragColor=vec4(c*1.25,a);}`});
   const o={m:new T.Mesh(g,m),on:false};o.m.frustumCulled=false;o.m.visible=false;o.m.renderOrder=3;sc.add(o.m);this.l.push(o)}}
 // o:{x,z,a,r,w,time(s until it strikes),keep(stays until stop()),col,danger}
 add(kind,o){let d=this.l.find(d=>!d.on)||this.l.find(d=>!d.danger)||this.l[0];d.gen=(d.gen||0)+1;Object.assign(d,{on:true,kind,x:0,z:0,a:0,r:3,w:1,in:.8,time:1,keep:false,danger:true,col:RED,man:false,k:0,late:0,out:0,age:0,blind:false,jump:false},o);
  const u=d.m.material.uniforms;u.uCol.value.setHex(d.col);u.uS.value.x=KIND[kind];d.m.visible=true;this.put(d);return d}
 put(d){const u=d.m.material.uniforms;u.uC.value.set(d.x,d.z,d.a);u.uS.value.y=d.r;u.uS.value.z=d.w;u.uS.value.w=d.in;u.uK.value=clamp(d.k);const f=d.out>0?1-d.out/.22:1;u.uO.value=smooth(0,.12,d.age)*f;u.uF.value=d.out>0&&d.hot?f:0}
 stop(d,hot=false){if(d&&d.on&&!d.out){d.out=.001;d.hot=hot;d.danger=false}}
 left(d){return Math.max(0,d.time-d.age)}
 tick(dt){for(const d of this.l){if(!d.on)continue;d.age+=dt;if(!d.man)d.k=d.keep?1:d.age/d.time;if(!d.keep&&!d.man&&!d.out&&d.age>=d.time)this.stop(d,true);if(d.out>0){d.out+=dt;if(d.out>.22){d.on=false;d.m.visible=false;continue}}this.put(d)}}
 clear(){for(const d of this.l){d.on=false;d.danger=false;d.m.visible=false}}}

// --- the mist that closes an arena ------------------------------------------------------------------------------------------
class Mist{constructor(sc,w){const g=new T.CylinderGeometry(1,1,1,72,4,true).translate(0,.5,0);this.u={uH:w.hU?.uH||{value:null},uTime:G.uTime,uC:{value:V()},uCol:{value:new T.Color()},uA:{value:0},uT:{value:9}};
  this.m=new T.Mesh(g,new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,uniforms:this.u,vertexShader:HGT+'uniform vec3 uC;uniform float uT;varying vec3 v;varying float l;void main(){vec2 p=uC.xy+position.xz*(uC.z+position.y*2.);v=vec3(atan(position.x,position.z)*uC.z,position.y*uT,position.y);vec4 q=viewMatrix*vec4(p.x,ht(p)-.6+v.y,p.y,1.);l=length(q.xyz);gl_Position=projectionMatrix*q;}',
   fragmentShader:HGT+'uniform vec3 uCol;uniform float uA,uTime;varying vec3 v;varying float l;void main(){float n=vn(vec2(v.x*.16+uTime*.25,v.y*.3-uTime*.35))*.6+vn(vec2(v.x*.42-uTime*.4,v.y*.7-uTime*.8))*.4;float a=smoothstep(.15,.75,n+.35*(1.-v.z))*pow(1.-v.z,1.3);a=a*.8+smoothstep(.09,0.,v.z)*.35;gl_FragColor=vec4(uCol*(.55+.8*n),a*uA*mix(.35,1.,smoothstep(1.,9.,l)));}'}));this.m.frustumCulled=false;this.m.renderOrder=4;this.m.visible=false;sc.add(this.m);this.t=0}
 show(c,r,col){this.u.uC.value.set(c.x,c.z,r+1);this.u.uCol.value.setHex(col);this.t=1}
 tick(dt){const a=this.u.uA;a.value=damp(a.value,this.t,2.5,dt);this.m.visible=a.value>.01}}

// --- lightning and lobbed things --------------------------------------------------------------------------------------------
class Zaps{constructor(sc,n=9){this.l=[];this.i=0;for(let i=0;i<n;i++){const g=new T.BufferGeometry(),a=new Float32Array(16*4*3),ix=[];for(let r=0;r<2;r++)for(let s=0;s<15;s++){const k=r*32+s*2;ix.push(k,k+1,k+2,k+1,k+3,k+2)}g.setAttribute('position',new T.BufferAttribute(a,3).setUsage(T.DynamicDrawUsage));g.setIndex(ix);const m=new T.Mesh(g,new T.MeshBasicMaterial({color:0xffffff,transparent:true,blending:T.AdditiveBlending,depthWrite:false,side:T.DoubleSide,fog:false}));m.frustumCulled=false;m.visible=false;sc.add(m);this.l.push({m,a,t:0,d:1})}}
 hit(a,b,col=0x9fd4ff,w=.12,d=.22){const o=this.l[this.i=(this.i+1)%this.l.length],l=a.distanceTo(b);for(let s=0;s<16;s++){const t=s/15,j=Math.sin(t*Math.PI)*l*.05;_a.lerpVectors(a,b,t);_a.x+=rand(-j,j);_a.y+=rand(-j,j);_a.z+=rand(-j,j);const k=w*(1-.5*Math.abs(t-.5));for(let r=0;r<2;r++)for(let q=0;q<2;q++){const e=(r*32+s*2+q)*3,g=q?k:-k;o.a[e]=_a.x+(r?0:g);o.a[e+1]=_a.y+(r?g*.3:g*.3);o.a[e+2]=_a.z+(r?g:0)}}
  o.m.geometry.attributes.position.needsUpdate=true;o.m.material.color.setHex(col).multiplyScalar(2.2);o.m.visible=true;o.t=o.d=d}
 tick(dt){for(const o of this.l)if(o.t>0){o.t-=dt;o.m.material.opacity=Math.max(0,o.t/o.d)*(Math.random()<.25?.4:1);if(o.t<=0)o.m.visible=false}}
 clear(){for(const o of this.l){o.t=0;o.m.visible=false}}}
class Lobs{constructor(sc,B){this.l=[];const g=new T.IcosahedronGeometry(1,1);this.gm=new T.MeshBasicMaterial({color:0xffffff});for(let i=0;i<16;i++){const m=new T.Mesh(g,new T.MeshBasicMaterial());m.visible=false;sc.add(m);this.l.push({m,on:false,v:V()})}this.rg=g}
 throw(from,to,time,o={}){const b=this.l.find(b=>!b.on);if(!b)return null;const gr=o.g||16;b.on=true;b.t=time;b.g=gr;b.o=o;b.m.position.copy(from);b.m.scale.setScalar(o.s||.35);b.m.material.color.setHex(o.col||0xff8a30).multiplyScalar(o.lum??1.6);b.v.set((to.x-from.x)/time,(to.y-from.y)/time+gr*time*.5,(to.z-from.z)/time);b.m.visible=true;return b}
 tick(dt,F){for(const b of this.l)if(b.on){b.t-=dt;b.v.y-=b.g*dt;b.m.position.addScaledVector(b.v,dt);b.m.rotation.x+=dt*5;if(b.o.trail&&Math.random()<dt*30)F.g.fx.burst(b.m.position,1,{c:b.o.trail,sp:.4,size:.3,life:.5,g:-.5});if(b.t<=0){b.on=false;b.m.visible=false;b.o.land?.(b.m.position)}}}
 clear(){for(const b of this.l){b.on=false;b.m.visible=false}}}

// --- one creature under direct control of a fight ----------------------------------------------------------------------------
class Actor{
 constructor(F,kind,o){const g=F.g;this.F=F;this.o=o;const d=this.d=g.dinos.spawn(kind,{x:o.x,z:o.z,scale:o.scale||1,boss:true,wild:true,ai:false,name:o.name,tint:o.tint});this.pos=d.pos;this.name=o.name;this.hp=this.max=o.hp||1;
  Object.assign(d,{boss:true,wild:true,freeze:true,trust:0,hp:this.hp,maxHp:this.hp});d.yaw=this.yaw=o.yaw||0;this.s=o.scale||1;this.L=(d.sp?.baseLen||5)*this.s;this.cur=null;this.gap=o.gap??1;this.vul=1;this.speed=0;this.recent=[];this.cd={};this.out=false;this.shake=0;this.tip=0;this.tipT=0;this.rear=0;this.rearT=0;this.spin=0;this.glowT=0;this.glowV=0;
  d.root.rotation.order='YXZ';d.hurt=(n,i)=>F.onHurt(this,n,i||{});this.state('alert');this.apply(0)}
 state(s){const d=this.d;if(d.state===s)return;d.state=s;d.st=0;d.stT=1e9}
 // one body motion, timed so that its strike lands exactly when the ground marking fills
 play(n,tell,act,rec,o){const t=Math.max(.2,tell+act+rec);this.d.play?.(n,t,{wind:tell/t,end:(tell+act)/t,move:0,...o})}
 face(y,rate,dt){const e=angDiff(this.yaw,y),m=rate*dt;this.yaw+=clamp(e,-m,m);return e}
 walk(yaw,sp,dt){this.pos.x+=Math.sin(yaw)*sp*dt;this.pos.z+=Math.cos(yaw)*sp*dt;return this.keepIn()}
 keepIn(m=0){const F=this.F,c=F.c,r=F.r-1.2-(this.o.pad??this.L*.12)-m,dx=this.pos.x-c.x,dz=this.pos.z-c.z,l=hyp(dx,dz);if(l>r&&!this.free){this.pos.x=c.x+dx/l*r;this.pos.z=c.z+dz/l*r;return true}return false}
 // the creature's own bones do not know when the whole body rears up, so tilt the point with it
 tilt(o){if(this.rear>.01){const s=Math.sin(this.yaw),c=Math.cos(this.yaw),x=o.x-this.pos.x,y=o.y-this.pos.y,z=o.z-this.pos.z,f=x*s+z*c,r=x*c-z*s,k=Math.cos(this.rear),n=Math.sin(this.rear),F2=f*k-y*n;o.set(this.pos.x+s*F2+c*r,this.pos.y+y*k+f*n,this.pos.z+c*F2-s*r)}return o}
 head(o=_b){const d=this.d;d.head?d.head(o):o.copy(this.pos).setY(this.pos.y+2);return this.tilt(o)}
 mouth(o=_b){const d=this.d;d.mouth?d.mouth(o):this.head(o);return this.tilt(o)}
 glow(c,v){if(this.gc!==c){this.gc=c;this.d.setGlow?.(c,this.glowV)}this.glowT=v}
 apply(dt){const d=this.d,w=this.F.g.world,R=d.root,s=this.s;this.pos.y=w.h(this.pos.x,this.pos.z);d.yaw=this.yaw;d.hp=this.hp;this.shake=Math.max(0,this.shake-dt*2.4);this.tip=damp(this.tip,this.tipT,6,dt);this.rear=damp(this.rear,this.rearT,this.rearT?1.7:9,dt);this.glowV=damp(this.glowV,this.glowT,9,dt);d.phaseGlow=this.glowV;
  const j=this.shake*.07*s,y=this.pos.y+(d.air||0);R.position.set(this.pos.x+rand(-j,j),y,this.pos.z+rand(-j,j));R.rotation.set(-this.rear,this.yaw,0);
  if(this.tip>.01){R.rotation.z=this.tip*Math.PI*.94;R.position.y+=Math.sin(this.tip*Math.PI/2)*2.35*s}// flat on his back
  if(this.balled){const c=1.45*s,k=this.spin;R.rotation.x=k;R.position.y+=c-Math.cos(k)*c;R.position.x-=Math.sin(this.yaw)*Math.sin(k)*c;R.position.z-=Math.cos(this.yaw)*Math.sin(k)*c}
  if(this.ghost||this.hidden)R.visible=false}
 // during a cutscene the world is paused; the beast still breathes
 still(dt){this.d.pose?.(dt,0);this.d.place?.();this.apply(dt)}
 release(){const d=this.d;d.root.rotation.set(0,this.yaw,0);d.act=null;d.air=0;d.look?.(null);d.phaseGlow=0}
}

const PLAY=A=>A.dash?'charge':A.land?'leap':A.shape?.cone?'bite':A.shape?.around?'tailswipe':A.voice?'roar':null;
// --- the fight engine -------------------------------------------------------------------------------------------------------
class Fight{
 constructor(B,def){const g=this.g=B.g;this.B=B;this.def=def;this.id=def.id;this.c=V(def.x,g.world.h(def.x,def.z),def.z);this.r=def.r;this.t=0;this.phase=1;this.act=[];this.haz=[];this.timers=[];this.stop=false;this.seq=0;this.mercy=0;this.hints={};this.dec=B.dec;this.zap=B.zap;this.lob=B.lob;this.tg=[];this.solid=[];this.int=[];this.mesh=[];this.armor=undefined;this.beat=0;this.beatT=0;
  this.log={hits:{},attacks:{},phases:[1],dealt:0,taken:0,opens:0};this.p=g.player}
 get P(){const p=this.p;return p.riding?p.riding.pos:p.pos}
 get pv(){return this.p.riding?.vel||this.p.vel}
 rnd(){return Math.random()}
 after(t,f){this.timers.push({t,f})}
 say(s,ic='star'){this.g.toast?.(s,ic)}
 hint(id,s){if(!this.hints[id]){this.hints[id]=1;this.say(s)}}
 snd(n,at,v=1,r=1){this.g.sound.play(n,{at,v,r,range:110})}
 flash(p,col=[1,.8,.4],i=90){const f=this.g.fx.flash;if(!f)return;f.position.copy(p);f.color.setRGB(...col);f.intensity=i}
 shake(v){this.g.fx.shake=Math.max(this.g.fx.shake||0,v)}
 y(x,z){return this.g.world.h(x,z)}
 at(x,z,h=0,o=V()){return o.set(x,this.y(x,z)+h,z)}
 dist(a){return hyp(a.pos.x-this.P.x,a.pos.z-this.P.z)}
 inside(x,z,m=1){const dx=x-this.c.x,dz=z-this.c.z,l=hyp(dx,dz),r=this.r-m;return l>r?[this.c.x+dx/l*r,this.c.z+dz/l*r]:[x,z]}
 toWall(x,z,yaw,m=2){const dx=Math.sin(yaw),dz=Math.cos(yaw),ox=x-this.c.x,oz=z-this.c.z,b=ox*dx+oz*dz,c=ox*ox+oz*oz-(this.r-m)**2,q=b*b-c;return q<=0?0:Math.max(0,-b+Math.sqrt(q))}
 // height of the player's feet over whatever is under them
 airOf(){const p=this.p;if(p.riding)return p.riding.air||0;return p.grounded===false?p.pos.y-this.g.world.floor(p.pos.x,p.pos.z,p.pos.y):0}
 hit(dmg,from,kb=5,src='?'){if(this.mercy>0||this.stop||this.p.down)return false;const r=this.p.hurt(Math.round(dmg),from,kb);if(r===false)return false;this.mercy=.85;this.log.hits[src]=(this.log.hits[src]||0)+1;this.log.taken+=dmg;return true}
 // solid cover between two points: built blocks (or boulders) soak up breath and bolts
 cover(a,b){const w=this.g.world,n=Math.ceil(hyp(b.x-a.x,b.z-a.z)*2);for(let i=2;i<n;i++){const t=i/n,x=lerp(a.x,b.x,t),z=lerp(a.z,b.z,t);if(w.blocks?.size&&w.blocked(x,z,w.h(x,z),.9))return true;for(const s of this.solid)if(!s.dead&&hyp(s.x-x,s.z-z)<s.r*.9&&i<n-1)return true}return false}
 roofed(){const p=this.p.pos,w=this.g.world;return!!w.blocks?.size&&w.floor(p.x,p.z,p.y+5)>p.y+1.2}
 // --- hazards
 blast(o){const F=this;o={r:2.4,tell:1.1,dmg:16,kb:6,src:'blast',...o};const d=this.dec.add('disc',{x:o.x,z:o.z,r:o.r,time:o.tell,col:o.col||RED,src:o.src});const h={t:0,tick(dt){h.t+=dt;if(o.follow&&h.t<o.tell*(o.lock||.6)){const k=1-Math.exp(-6*dt);d.x=o.x=lerp(o.x,F.P.x,k);d.z=o.z=lerp(o.z,F.P.z,k)}if(h.t<o.tell)return;F.at(o.x,o.z,0,_a);o.fx?o.fx(_a):(F.g.fx.puff(_a,6,1.3),F.g.fx.burst(_a,10,{c:o.pc||[1,.6,.25],sp:6,size:.16}));if(o.snd!==0)F.snd(o.snd||'stomp',_a,.8,rand(.9,1.2));if(hyp(o.x-F.P.x,o.z-F.P.z)<o.r+.2&&!(o.roof&&F.roofed()))F.hit(o.dmg,_a,o.kb,o.src);o.on?.(_a);return 1},end(){F.dec.stop(d)}};this.haz.push(h);return h}
 wave(o){const F=this;o={r0:1,r1:this.r+4,v:9,dmg:15,kb:5,in:.55,src:'wave',...o};const d=this.dec.add('wave',{x:o.x,z:o.z,r:o.r1+2,w:o.r0,in:o.in,keep:true,col:o.col||RED,jump:true,v:o.v,src:o.src});const h={done:0,tick(dt){d.w+=o.v*dt;const l=hyp(F.P.x-o.x,F.P.z-o.z);if(!h.done&&Math.abs(l-d.w)<o.in*.5+.2){if(F.airOf()<.32){h.done=1;F.hit(o.dmg,F.at(o.x,o.z,0,_a),o.kb,o.src)}}return d.w>o.r1},end(){F.dec.stop(d)}};this.haz.push(h);return h}
 lane(o){const F=this;o={w:1,len:20,tell:1.2,act:.3,dmg:16,kb:5,src:'lane',...o};const d=this.dec.add('lane',{x:o.x,z:o.z,a:o.a,r:o.len,w:o.w,man:true,time:o.tell,col:o.col||RED,src:o.src,jump:!!o.jump});const h={d,t:0,tick(dt){h.t+=dt;d.k=h.t/o.tell;if(o.move)o.move(d,h.t-o.tell,dt);if(h.t<o.tell)return;if(!h.on){h.on=1;o.fire?.(d)}o.live?.(d,dt);const s=Math.sin(d.a),c=Math.cos(d.a),x=F.P.x-d.x,z=F.P.z-d.z,al=x*s+z*c,la=x*c-z*s;if(al>(o.min||0)&&al<d.r&&Math.abs(la)<o.w+.15&&!(o.jump&&F.airOf()>.32))F.hit(o.dmg,_a.set(F.P.x+(la>0?-1:1)*c,F.P.y,F.P.z-(la>0?-1:1)*s),o.kb,o.src);return h.t>o.tell+o.act},end(){F.dec.stop(d,true)}};this.haz.push(h);return h}
 lobAt(from,x,z,time,o={}){this.lob.throw(from,this.at(x,z,.2),time,{...o,land:p=>o.landed?.(p)});return this.blast({x,z,tell:time,...o.b})}
 // --- props that live only for this fight
 prop(m){this.g.scene.add(m);this.mesh.push(m);return m}
 addSolid(o){o={t:'prop',top:3,hp:99,im:NOIM,i:0,s:1,y:this.y(o.x,o.z),...o};this.solid.push(o);this.g.world.addSolid?.(o);return o}
 dropSolid(o){o.dead=true;this.g.world.delSolid?.(o);const i=this.solid.indexOf(o);if(i>=0)this.solid.splice(i,1)}
 interact(o){const i=this.g.addInteract?.({y:this.y(o.x,o.z),r:2.6,hold:.5,...o});if(i)this.int.push(i);return i}
 // things that are not the beast but can be shot, bombed or chopped: {pos,r,hit(dmg,info),on}
 target(o){o={r:.8,on:true,crit:true,...o};o.d={kind:'target',sp:{name:o.name||'',baseLen:o.r},scale:1,pos:o.pos,boss:true,wild:true,dead:false,state:'idle',hurt:(n,i)=>{if(!this.stop)o.hit(n,i||{})},head:v=>v.copy(o.pos)};this.tg.push(o);return o}
 // --- damage
 onHurt(a,n,i){if(this.stop||a.out||a.hidden||this.freeze)return 0;const w=i.weapon||i.by||'';this.info=i;let m=this.def.hurt?this.def.hurt(this,a,n,w,i):n*a.vul;m=Math.max(0,m||0);if(a.d.netted>0&&!this.def.noNet)m*=1.25;if(!(m>0))return 0;a.hp=Math.max(0,a.hp-m);this.log.dealt+=m;a.shake=Math.max(a.shake,Math.min(.6,m/120));this.after(0,()=>{});if(a.hp<=0&&!a.out)this.def.down?this.def.down(this,a):this.win();return m}
 ping(a,p){this.g.sound.tone?.(2400*rand(.9,1.1),.06,.1,'square');if(p)this.g.fx.burst(p,3,{c:[1,.95,.7],sp:4,size:.06,life:.2});this.pings=(this.pings||0)+1}
 get frac(){let h=0,m=0;for(const a of this.act)if(!a.decoy){h+=a.hp;m+=a.max}return m?h/m:0}
 // --- pattern engine
 has(a,A,id,d){return(!A.ph||A.ph.includes(this.phase))&&(!A.d||(d>=A.d[0]&&d<=A.d[1]))&&!(a.cd[id]>this.t)&&(!A.if||A.if(this,a))&&A.w}
 choose(a){const T_=this.def.tbl,d=this.dist(a);let s=0;const l=[];for(const id in T_){const A=T_[id];if(!this.has(a,A,id,d))continue;if(a.recent[0]===id)continue;let w=typeof A.w==='function'?A.w(this,a):A.w;const k=a.recent.indexOf(id);if(k>0)w*=.25*k;s+=w;l.push(id,w)}let r=Math.random()*s;for(let i=0;i<l.length;i+=2)if((r-=l[i+1])<=0)return l[i];return l[l.length-2]}
 begin(a,id,o={}){const A=this.def.tbl[id];this.drop(a);const c=a.cur={id,A,st:'tell',t:0,tell:o.tell??val(A.tell??1),act:o.act??val(A.act??.3),rec:o.rec??val(A.rec??.8),x:this.P.x,z:this.P.z,o,decs:[]};c.yaw=yawTo(a.pos,this.P);a.recent.unshift(id);a.recent.length=Math.min(4,a.recent.length);a.cd[id]=this.t+(A.cd||0);this.log.attacks[id]=(this.log.attacks[id]||0)+1;a.vul=A.tvul??1;if(A.hint)this.hint(id,A.hint);
  a.state(A.state||(A.dash||A.land?'stalk':'alert'));const pl=A.play??PLAY(A);if(pl)a.play(pl,c.tell,c.act,c.rec,{height:A.high,hold:A.hold2});if(A.voice)this.snd(A.voice,a.pos,A.vv??.9,A.vr??1);A.start?.(this,a,c);if(A.shape){c.auto=1;c.dec=this.mark(a,c)}return c}
 mark(a,c){const A=c.A,s=A.shape,time=c.tell+(A.land?c.act:0),b={time,col:A.col||RED,src:c.id,man:!!A.cue,blind:!!A.cue};let d;if(s.cone)d=this.dec.add('cone',{...b,x:a.pos.x,z:a.pos.z,a:a.yaw,r:s.cone[0],w:s.cone[1]});else if(s.around)d=this.dec.add('disc',{...b,x:a.pos.x,z:a.pos.z,r:s.around});else if(s.disc)d=this.dec.add('disc',{...b,x:c.x,z:c.z,r:s.disc});else if(s.lane)d=this.dec.add('lane',{...b,x:a.pos.x,z:a.pos.z,a:c.yaw,r:s.lane[0],w:s.lane[1]});c.decs.push(d);return d}
 aim(a,c,dt){const A=c.A,s=A.shape||{},P=this.P,lead=A.lead||0;const tx=P.x+(this.pv?.x||0)*lead,tz=P.z+(this.pv?.z||0)*lead;
  if(c.auto&&s.disc){let dx=tx-a.pos.x,dz=tz-a.pos.z,l=hyp(dx,dz)||1,m=Math.min(l,A.reach||99);[c.x,c.z]=this.inside(a.pos.x+dx/l*m,a.pos.z+dz/l*m,.5);if(c.dec){c.dec.x=damp(c.dec.x,c.x,14,dt);c.dec.z=damp(c.dec.z,c.z,14,dt);c.x=c.dec.x;c.z=c.dec.z}a.face(yawTo(a.pos,c)+(A.back?Math.PI:0),A.turn||4,dt);c.yaw=a.yaw}
  else{a.face(Math.atan2(tx-a.pos.x,tz-a.pos.z),A.turn??3,dt);c.yaw=a.yaw;if(c.auto&&c.dec){c.dec.x=a.pos.x;c.dec.z=a.pos.z;c.dec.a=c.yaw;if(s.lane&&A.dash)c.dec.r=c.len=Math.min(s.lane[0],this.toWall(a.pos.x,a.pos.z,c.yaw)+(a.o.over||0))}}}
 strike(a,c){const A=c.A,s=A.shape;if(!s||A.dash||!A.dmg)return;const P=this.P,dx=P.x-a.pos.x,dz=P.z-a.pos.z,l=hyp(dx,dz);let ok=false;if(s.cone)ok=l<s.cone[0]+.2&&Math.abs(angDiff(c.yaw,Math.atan2(dx,dz)))<s.cone[1]+.12/Math.max(.5,l);else if(s.around)ok=l<s.around+.2;else if(s.disc)ok=hyp(P.x-c.x,P.z-c.z)<s.disc+.2;if(A.jump&&this.airOf()>.32)ok=false;if(ok){const h=this.hit(A.dmg*(a.mul||1),a.pos,A.kb??6,c.id);if(h)A.hitp?.(this,a,c)}}
 run(a,dt){const c=a.cur,A=c.A;c.t+=dt;
  if(c.st==='tell'){const cu=A.cue||0;if(c.dec&&cu){const z=c.tell-cu;c.dec.k=c.t<z?.68*Math.sqrt(c.t/z):lerp(.68,1,(c.t-z)/cu);if(c.t>=z&&!c.cued){c.cued=1;c.dec.blind=false;a.head(_b);this.flash(_b,[1,.85,.4],70);this.g.fx.burst(_b,10,{c:[1.4,1,.4],sp:3,size:.2,life:.35});this.snd(A.csnd||'grunt',a.pos,1.1,.8);this.g.sound.tone?.(620,.09,.14,'triangle')}}
   if(c.t<c.tell*(A.lock??.75))this.aim(a,c,dt);A.wind?.(this,a,c,dt);
   if(c.t>=c.tell&&a.cur===c){c.st='act';c.t=0;a.state(A.dash?'charge':'attack');if(A.snd)this.snd(A.snd,a.pos,A.v||.9,A.sr||1);c.from=V().copy(a.pos);if(!A.land)this.strike(a,c);A.go?.(this,a,c);if(c.auto&&c.dec&&!A.land&&!A.dash&&!A.keep)this.dec.stop(c.dec,true)}}
  else if(c.st==='act'){
   if(A.dash){const v=A.dash*(c.o.v||1),q=c.len??A.shape?.lane?.[0]??12;c.run=(c.run||0)+v*dt;a.free=!!a.o.over;a.yaw=c.yaw=c.yaw+(A.curve?A.curve(this,a,c)*dt:0);a.walk(c.yaw,v,dt);a.free=false;const s=Math.sin(c.yaw),k=Math.cos(c.yaw),x=this.P.x-a.pos.x,z=this.P.z-a.pos.z,al=x*s+z*k,la=x*k-z*s;if(!c.hitOnce&&al>-a.L*.3&&al<a.L*.42+.3&&Math.abs(la)<(A.shape.lane[1])+.1&&!(A.jump&&this.airOf()>.32)){c.hitOnce=1;if(this.hit(A.dmg*(a.mul||1),_a.set(this.P.x-(la>0?1:-1)*k-s*.5,this.P.y,this.P.z+(la>0?1:-1)*s-k*.5),A.kb??8,c.id))A.hitp?.(this,a,c)}c.over=c.run>=q}
   else if(A.land){const k=clamp(c.t/c.act);a.pos.x=lerp(c.from.x,c.x,k);a.pos.z=lerp(c.from.z,c.z,k)}
   else if(A.step)a.walk(c.yaw,A.step/c.act*(c.t<c.act?1:0),dt);
   if(A.beats){const B=typeof A.beats==='function'?A.beats(this):A.beats;c.n=c.n||0;while(c.n<B.length&&c.t>=B[c.n]){const i=c.n++,nx=B[c.n];A.beat(this,a,c,i);if(nx!=null&&A.beatPlay){const w=Math.min(.55,(nx-B[i])*.7);this.after(nx-B[i]-w,()=>a.cur===c&&a.play(A.beatPlay,w,.12,.25))}}}
   A.tick?.(this,a,c,dt);
   if(a.cur===c&&(A.dash?c.over||c.t>6:c.t>=c.act)){if(A.land){this.strike(a,c);this.dec.stop(c.dec,true);this.g.fx.puff(a.pos,7,1.4);this.shake(.18)}else if(A.dash||A.keep)this.dec.stop(c.dec);c.st='rec';c.t=0;a.vul=A.vul??1.3;a.state('stalk');A.end?.(this,a,c)}}
  else if(c.st==='rec'||c.st==='stun'){A.after?.(this,a,c,dt);if(c.t>=c.rec&&a.cur===c){a.cur=null;a.vul=1;a.tipT=0;a.gap=val(A.gap??this.def.gap??[.5,.9,1.2]);const n=typeof A.next==='function'?A.next(this,a,c):A.next;c.st==='rec'&&n&&this.begin(a,n)}}}
 drop(a){if(a.cur)for(const d of a.cur.decs)this.dec.stop(d);a.cur=null;a.d.act=null;a.d.air=0;a.tipT=0;a.rearT=0;a.balled=false}
 // the reward for reading a pattern: the beast is open
 stun(a,t,vul=1.6,o={}){this.drop(a);a.cur={id:'stun',A:{gap:.7,after:o.after,next:0},st:'stun',t:0,rec:t,decs:[]};a.vul=vul;const m=o.do||(t>=2.2?'down':'stagger');if(m==='belly'){a.tipT=1;a.state('down')}else if(m==='down'||m==='alert'||m==='graze')a.state(m);else{a.state('stagger');a.play(m,m==='kneel'?t*.25:.1,m==='kneel'?t*.5:.2,m==='kneel'?t*.25:t-.3)}this.log.opens++;this.g.fx.ring?.(a.pos,Math.max(2.5,a.L*.45),.7,GOLD);this.g.sound.chime?.([659,880],.09,80);a.recent.unshift('stun')}
 setPhase(n,t){if(this.phase>=n)return;this.phase=n;this.log.phases.push(n);this.def.phase?.(this,n);if(t)this.say(t);this.shake(.7);this.music()}
 music(){const l=this.def.look,r=(l.rate||1)+(this.phase-1)*(l.rise??.04),a=this.g.sound.music?.battle?.a;if(a){a.preservesPitch=false;a.playbackRate=r}}
 bar(){if((this.barT=(this.barT||0)-this.dt)>0)return;this.barT=.1;const D=this.def,b=this.barO||(this.barO={name:D.name,title:D.title,phases:D.phases.length+1});b.hp0to1=b.hp=clamp(this.frac);b.phase=this.phase;b.armor0to1=b.armor=this.armor;this.g.ui.bossBar?.(b)}
 // every beast has its own drum under the music
 drum(dt){const l=this.def.look,b=60/(l.bpm*(1+.08*(this.phase-1)));this.beatLen=b;this.beatT+=dt;while(this.beatT>=b){this.beatT-=b;const i=this.beat++;const s=l.pat[i%l.pat.length];if(s!=='.')this.g.sound.tone?.(l.note*(s==='x'?1:s==='o'?1.5:.75),.16,s==='x'?.16:.08,l.wave||'sine',l.note*.5);this.def.beat?.(this,i)}}
 update(dt){this.dt=dt;this.t+=dt;this.mercy-=dt;const W=this.g.world,l=this.def.look;W.weatherTarget=l.weather?.[this.phase-1]??l.weather?.[0]??0;if(l.time!=null)W.time=l.time;
  for(let i=this.timers.length;i--;){const o=this.timers[i];if((o.t-=dt)<=0){this.timers.splice(i,1);o.f()}}if(this.stop){for(const a of this.act)a.apply(dt);return}
  this.drum(dt);this.def.update?.(this,dt);for(const a of this.act){if(this.stop)break;if(a.out||a.hidden){this.def.rest?.(this,a,dt);a.apply(dt);continue}if(a.d.netted>0&&!this.def.noNet&&a.cur?.st!=='act'){a.d.netted-=0;if(!a.net){a.net=1;this.def.net?.(this,a)}}else if(!(a.d.netted>0))a.net=0;
    if(a.cur)this.run(a,dt);else if(!a.decoy||a.live){a.gap-=dt;this.def.idle(this,a,dt);if(!this.def.led&&a.gap<=0&&!a.cur){const id=this.def.pick?.(this,a)||this.choose(a);if(id)this.begin(a,id)}}a.apply(dt)}
  if(this.stop)return;for(let i=this.haz.length;i--;){const h=this.haz[i];if(h.dead||h.tick(dt)){h.end?.();const k=this.haz.indexOf(h);if(k>=0)this.haz.splice(k,1)}if(this.stop)return}
  const ph=this.def.phases;for(let i=0;i<ph.length;i++)if(this.frac<=ph[i]&&this.phase===i+1&&!this.def.ownPhase)this.setPhase(i+2,this.def.lines?.[i]);
  const p=this.p;for(const s of this.solid){const dx=p.pos.x-s.x,dz=p.pos.z-s.z,q=hyp(dx,dz),m=s.r+.3;if(q<m&&q>.001&&p.pos.y<s.y+s.top){p.pos.x=s.x+dx/q*m;p.pos.z=s.z+dz/q*m}}
  this.bar()}
 clearHaz(){for(const h of this.haz)h.end?.();this.haz.length=0;this.timers.length=0;for(const a of this.act)this.drop(a)}
 win(){if(this.stop)return;this.stop=true;this.clearHaz();this.dec.clear();this.lob.clear();this.zap.clear();this.B.victory(this)}
 clean(){this.stop=true;this.clearHaz();this.dec.clear();this.lob.clear();this.zap.clear();this.def.clean?.(this);for(const s of this.solid.slice())this.dropSolid(s);for(const i of this.int)i.remove?.();for(const m of this.mesh){this.g.scene.remove(m)}this.mesh.length=0;this.tg.length=0}
}
const NOIM={setMatrixAt(){},instanceMatrix:{needsUpdate:false}};
// circle the player at a distance, always facing: the default way to wait
function prowl(F,a,dt,{r=9,sp=3,turn=2.6,side=1}={}){const d=F.dist(a),y=yawTo(a.pos,F.P);a.face(y,turn,dt);const s=clamp((d-r)/3,-1,1);if(!a.side||Math.random()<dt*.15)a.side=pick([-1,1]);const w=y+a.side*side*(1-Math.abs(s))*1.45+(s<0?Math.PI*.8*a.side:0);a.walk(w,sp*(.55+.45*Math.abs(s)),dt);a.state('stalk');if(a.keepIn())a.side*=-1}
const M={},mat=(k,f)=>M[k]||(M[k]=f());
const stoneMat=g=>mat('stone',()=>haze(new T.MeshStandardMaterial({map:g.A?.tex?.rock||null,color:0xb9b2a6,roughness:.95}),{key:''}));
const glowMat=(k,c,l=1)=>mat('g'+k,()=>new T.MeshBasicMaterial({color:new T.Color(c).multiplyScalar(l)}));
function lump(seed,det=2){const g=new T.IcosahedronGeometry(1,det),p=g.attributes.position;for(let i=0;i<p.count;i++){_a.fromBufferAttribute(p,i);const n=1+.16*Math.sin(_a.x*3.1+seed)*Math.cos(_a.z*2.7+seed*2)+.1*Math.sin(_a.y*5.3+seed*3)+.06*Math.sin(_a.x*9+_a.z*7);p.setXYZ(i,_a.x*n,_a.y*n,_a.z*n)}g.computeVertexNormals();return g}
const geo=(k,f)=>M['geo'+k]||(M['geo'+k]=f());
const shadow=m=>{m.traverse?.(o=>{if(o.isMesh){o.castShadow=o.receiveShadow=true}});return m};

// ============================================================================================================================
// 1. THE GALE SISTERS. Rule: listen to the beat. The sister who chirps is lying; the two you are not looking at strike on the beat.
const SIS=[{name:'Sirocco',tint:0xd98a4a},{name:'Mistral',tint:0x6fa8c9},{name:'Zephyr',tint:0x8fbf7a}];
// cue: [beat, role, move, option]. Roles are dealt again for every pattern. n = how many sisters it needs.
const GALE=[
 {id:'fan',w:3,n:3,cues:[[0,0,'feint'],[2,1,'leap'],[3,2,'leap']],len:7},
 {id:'cross',w:3,n:3,cues:[[0,1,'run',.6],[1,2,'run',-.6],[1,0,'feint']],len:7},
 {id:'whirl',w:2,n:3,ring:4.8,cues:[[4,0,'leap'],[5.5,1,'leap'],[7,2,'leap']],len:11},
 {id:'bellows',w:2,n:3,cues:[[0,0,'gust'],[1.5,1,'run',Math.PI]],len:7},
 {id:'mirror',w:3,n:2,cues:[[0,0,'leap'],[0,1,'feint'],[2.5,1,'leap']],len:7},
 {id:'leapfrog',w:3,n:2,cues:[[0,0,'leap'],[1.5,1,'leap'],[4,0,'leap'],[5.5,1,'leap']],len:10},
 {id:'shears',w:2,n:2,cues:[[0,0,'run',.8],[.5,1,'run',-.8]],len:6},
 {id:'lonely',w:3,n:1,cues:[[0,0,'leap'],[2.5,0,'feint'],[4,0,'leap'],[6.2,0,'run',0]],len:12,pant:2.6},
 {id:'storm',w:2,n:1,cues:[[0,0,'gust'],[3,0,'run',0],[6,0,'leap']],len:11,pant:2.4}];
const gale={id:'gale',name:'The Gale Sisters',title:'Three winds of Raptor Gulch',kind:'raptor',x:215,z:-95,r:27,yaw:.6,col:0x9fd8d0,danger:2,phases:[.667,.334],ownPhase:true,led:true,
 hint:'They hunt to a drum. The one who chirps only pretends. Watch the other two, and throw a Vine Net when they regroup.',tip:'The gold flash means a trick. The striped circles are the true pounce.',
 look:{time:.72,weather:[.25,.4,.65],bpm:104,pat:'x.o.x.oo',note:98,rate:1.06},reward:{net:3,jerky:4,horchata:2},perk:['galefeather','Gale Feather','You run a little lighter now.'],
 tbl:{
  leap:{tell:1.1,act:.5,rec:1.15,lock:.72,turn:7,reach:13,shape:{disc:2.1},land:1,high:2.6,dmg:18,kb:7,vul:1.6,snd:'raptor',end:(F,a)=>{if(F.gone.Mistral)F.wave({x:a.pos.x,z:a.pos.z,r1:7,v:7,dmg:10,src:'leapring'})}},
  run:{tell:1.15,rec:1.2,lock:.62,turn:7,shape:{lane:[26,1.05]},dash:17,dmg:16,kb:8,vul:1.6,snd:'raptor2',go:(F,a,c)=>{if(F.gone.Sirocco)F.lane({x:a.pos.x,z:a.pos.z,a:c.yaw,len:c.len,w:.8,tell:1.2,act:.5,dmg:10,jump:1,src:'slipstream',col:0xffa060})}},
  feint:{play:'charge',tell:.75,act:.45,rec:.7,turn:7,vul:1.35,step:3.4,start:(F,a)=>{a.head(_b);F.g.sound.play('raptor2',{at:a.pos,v:.9,r:1.6});F.flash(_b,[1,.85,.4],50);F.g.fx.ring?.(a.pos,1.8,.6,GOLD);F.hint('feint','She chirped: a trick! Look behind you!')}},
  gust:{play:'roar',tell:1.2,act:.5,rec:1,turn:5,shape:{cone:[13,.42]},dmg:8,kb:13,vul:1.5,snd:'roar_mid',go:(F,a,c)=>{for(let i=0;i<14;i++){const y=c.yaw+rand(-.4,.4);F.g.fx.dust?.emit?.(a.pos.x+Math.sin(y)*2,a.pos.y+rand(.2,1.6),a.pos.z+Math.cos(y)*2,Math.sin(y)*20,rand(-.5,1),Math.cos(y)*20,.85,.95,.92,.4,.9,.6,0,.6,2)}}}},
 setup(F){F.gone={};F.base=0;F.next=2;F.jobs=[];SIS.forEach((s,i)=>{const a=F.c.x+Math.sin(i*TAU/3)*12,b=F.c.z+Math.cos(i*TAU/3)*12;F.act.push(new Actor(F,'raptor',{...s,x:a,z:b,scale:1.35,hp:620,yaw:i*TAU/3+Math.PI,pad:.6}))})},
 net(F,a){F.stun(a,3.2,1.6);F.say(a.name+' is tangled!','net');F.snd('raptor2',a.pos,1,.8)},
 update(F,dt){const L=F.act.filter(a=>!a.out);F.base+=dt*(F.pat?.ring?1.7:.75)*(F.phase===2?-1:1);F.live=L;const b=F.beat+F.beatT/F.beatLen;
  if(!F.pat&&b>=F.next){const l=GALE.filter(p=>p.n===L.length&&p!==F.last);F.pat=F.last=pick(l);F.log.attacks[F.pat.id]=(F.log.attacks[F.pat.id]||0)+1;F.t0=Math.ceil(b);const z=L.findIndex(a=>a.name==='Zephyr'),o=z>=0&&Math.random()<.6?z:Math.random()*L.length|0;F.role=L.map((_,i)=>L[(i+o)%L.length]);F.jobs=F.pat.cues.slice()}
  if(F.pat){const t=b-F.t0;for(let i=F.jobs.length;i--;){const c=F.jobs[i];if(t>=c[0]){const a=F.role[c[1]%F.role.length];if(a.out||a.cur?.st==='stun'){F.jobs.splice(i,1)}else if(!a.cur||a.cur.st==='rec'){F.jobs.splice(i,1);F.begin(a,c[2])}}}
   if(t>F.pat.len){const p=F.pat;F.pat=null;F.next=b+pick([1.5,2,3]);if(p.pant&&L[0]&&!L[0].cur){F.stun(L[0],p.pant,1.7);F.hint('pant','She is out of breath. Now!')}}}},
 idle(F,a,dt){const L=F.live||F.act,i=L.indexOf(a),n=L.length,P=F.P,r=F.pat?.ring&&n===3?lerp(9,F.pat.ring+1.6,.6):n===1?8:8.5,g=F.base+i*TAU/n,[x,z]=F.inside(P.x+Math.sin(g)*r,P.z+Math.cos(g)*r,2),d=hyp(x-a.pos.x,z-a.pos.z);
  if(d>.6){const y=yawTo(a.pos,{x,z});a.face(d>3?y:lerp(0,1,.5)*angDiff(y,yawTo(a.pos,P))+y,6,dt);a.walk(y,Math.min(9,2.2+d*2.2),dt)}else a.face(yawTo(a.pos,P),5,dt);a.state('stalk')},
 hurt(F,a,n){return n*a.vul},
 down(F,a){F.drop(a);a.out=true;a.d.tame=true;a.hp=0;F.gone[a.name]=1;const L=F.act.filter(x=>!x.out);F.pat=null;F.jobs=[];F.next=F.beat+5;a.state('sleep');F.g.fx.motes?.(a.pos,1.6,26,[.6,1,.9]);F.snd('raptor2',a.pos,1,.7);if(!L.length)return F.win();
  F.setPhase(4-L.length);for(const x of L)F.stun(x,1.6,1.5);F.say({Sirocco:'Sirocco rests. Her speed now trails behind her sisters!',Mistral:'Mistral rests. Every pounce now shakes the ground: jump!',Zephyr:'Zephyr rests. No more songs. Trust your eyes!'}[a.name]);
  const q=a;F.interact({id:'gjerky',x:q.pos.x,z:q.pos.z,r:3,text:'Share jerky with '+a.name,hold:.5,cond:()=>!F.stop&&(F.g.S.inv.jerky||0)>0&&!q.fed,act:()=>{q.fed=1;F.g.S.inv.jerky--;F.g.fx.hearts?.(q.pos,14);F.say('The others stop to smell the food!','jerky');for(const x of F.act)if(!x.out)F.stun(x,4,1.4)}})},
 rest(F,a,dt){a.pos.y+=0},
 bow:'The sisters bow their heads, then race away on the wind.'};

// ============================================================================================================================
// 2. OLD SCAR. Rule: patience. While he guards, shots only graze him and make him snap back. He opens only after he has swung.
const scar={id:'scar',name:'Old Scar',title:'The debt of the old hunter',kind:'allo',story:true,x:POI.scar.x,z:POI.scar.z,r:28,yaw:0,col:0xd8a070,danger:3,phases:[.62],end:.25,
 hint:'Do not rush him. He waits for you to be greedy. Watch for the gold flash, dodge, then strike. His right leg is weak.',tip:'Circle toward his scarred right side and he stumbles.',
 look:{time:.755,weather:[.15,.55],bpm:58,pat:'x...o...',note:62,rate:.92,rise:.06},reward:{brisket:1,pozole:1,bandage:3},gap:[.8,1.2,1.7],
 tbl:{
  bite:{w:4,d:[0,9],tell:[.95,1.35,2.05],cue:.42,lock:.8,turn:2.6,act:.28,rec:1.25,shape:{cone:[8.6,.55]},step:2.4,dmg:24,kb:9,vul:1.45,snd:'bite',voice:'grunt',hint:'Wait for the gold flash, then dodge.'},
  bite2:{w:3,d:[0,9],tell:[.9,1.2],cue:.4,lock:.8,turn:2.6,act:.25,rec:.12,shape:{cone:[8.4,.5]},step:2.2,dmg:20,kb:5,vul:1,snd:'bite',next:'late'},
  late:{play:'lunge',w:0,tell:[.7,1.5],cue:.42,lock:.75,turn:1.9,act:.28,rec:1.6,shape:{cone:[9,.5]},step:3,dmg:24,kb:9,vul:1.6,snd:'bite'},
  feint:{w:2.4,d:[0,11],tell:.95,act:.2,rec:.25,turn:2.6,shape:{cone:[8.6,.55]},dmg:0,vul:1,wind:(F,a,c)=>{if(c.dec&&c.t>c.tell*.72){F.dec.stop(c.dec);a.d.act=null}},next:F=>Math.random()<.6?'tail':'bite'},
  tail:{w:2,d:[0,8],tell:1.05,lock:.5,turn:1,act:.4,rec:1.35,shape:{around:7.4},dmg:18,kb:12,vul:1.5,snd:'swing',sr:.5,go:(F,a)=>F.g.fx.puff(a.pos,8,2.2)},
  charge:{w:3,d:[8,40],cd:5,tell:1.35,cue:.42,lock:.8,turn:3,rec:1.9,shape:{lane:[34,1.9]},dash:16,dmg:28,kb:12,vul:1.6,curve:()=>.16,voice:'roar_mid',snd:'stomp',end:(F,a)=>F.hint('limp','His leg gives out after a charge. Now!')},
  stare:{play:0,w:2,cd:14,d:[4,16],tell:3,act:.3,rec:2.4,turn:3,lock:1,vul:1.7,shape:{cone:[9,.45]},cue:.5,step:3,dmg:22,kb:8,snd:'bite',start:F=>F.hint('stare','He is staring you down. Hold your fire...'),wind:(F,a,c)=>{if(!c.pl&&c.t>c.tell-.5){c.pl=1;a.play('lunge',.5,.3,.9)}}},
  riposte:{play:'lunge',w:0,tell:.8,cue:.34,lock:.7,turn:5,act:.3,rec:.8,shape:{cone:[9.6,.42]},step:4.5,dmg:22,kb:9,vul:1.15,snd:'bite',hint:'Impatient! He snaps back when you shoot his guard.'},
  dust:{w:2.6,ph:[2],cd:11,tell:.9,act:1.7,rec:.1,turn:2,voice:'roar_mid2',go:(F,a,c)=>{for(let i=0;i<12;i++)F.g.fx.puff(_a.set(a.pos.x+rand(-4,4),a.pos.y+1,a.pos.z+rand(-4,4)),2,3.4,[.62,.48,.34]);a.ghost=1},tick:(F,a,c,dt)=>{const y=yawTo(a.pos,F.P);a.yaw=y+1.4;a.walk(y+1.5*(F.dist(a)<11?1.25:.8),10,dt);if((c.s=(c.s||0)-dt)<0){c.s=.28;F.g.fx.puff(a.pos,3,1.6,[.62,.48,.34]);F.snd('stomp',a.pos,.7,1.3)}},end:(F,a)=>{a.ghost=0;F.g.fx.puff(a.pos,10,2.6,[.62,.48,.34])},next:'ambush'},
  ambush:{w:0,tell:1.15,cue:.45,lock:.68,turn:5,reach:16,act:.55,rec:1.9,shape:{disc:3.6},land:1,high:2.4,dmg:26,kb:10,vul:1.65,voice:'roar_mid',snd:'stomp'}},
 setup(F){F.act.push(new Actor(F,'allo',{name:'Old Scar',x:F.c.x,z:F.c.z-12,scale:1.2,hp:1900,yaw:0,pad:1.5,gap:1.6}));F.prov=0;F.strain=0;F.need=1.5},
 idle(F,a,dt){// his scarred side turns slowly
  const e=angDiff(a.yaw,yawTo(a.pos,F.P)),slow=e<0;a.face(yawTo(a.pos,F.P),slow?.95:2.5,dt);const d=F.dist(a);if(slow&&Math.abs(e)>.5&&d<15){F.strain+=dt*1.4;if(F.strain>F.need){F.strain=0;F.need=2.6;F.stun(a,2.3,1.75);F.say('His old wound gives way! Strike now!');F.snd('hurt',a.pos,1,.6);F.g.fx.puff(a.pos,8,1.8);return}}else F.strain=Math.max(0,F.strain-dt*.4);
  const s=clamp((d-10)/4,-1,1);a.side=a.side||1;a.walk(a.yaw+a.side*(1-Math.abs(s))*1.4+(s<0?Math.PI*.85*a.side:0),1.6+1.6*Math.abs(s),dt);if(a.keepIn())a.side*=-1;a.state('stalk')},
 update(F,dt){const a=F.act[0];F.guard=!a.cur||(a.cur.id==='stare'&&a.cur.st==='tell')?1:0;F.armor=F.guard?1:a.vul>1.3?0:.4;F.prov=Math.max(0,F.prov-dt*14)},
 hurt(F,a,n,w){if(a.ghost)return 0;if(F.guard){F.prov+=n;F.ping(a,F.lastP);if(F.prov>80&&(!a.cur||a.cur.id==='stare')){F.prov=0;F.begin(a,'riposte')}return Math.min(n*.22,a.hp-F.def.end*a.max)}n*=a.vul;return Math.min(n,Math.max(0,a.hp-F.def.end*a.max+.5))},
 after(F){},phase(F,n){const a=F.act[0];F.begin(a,'dust')},lines:['He kicks up the dust. Listen for his steps!'],
 check(F){const a=F.act[0];if(a.hp<=a.max*F.def.end+1)F.win()},bow:''};

// ============================================================================================================================
// 3. THE DUSK MOTHER. Rule: light. She is nearly untouchable in the dark, and most of what you see is not her.
const DK=[.35,.2,.6];
const dusk={id:'dusk',name:'The Dusk Mother',title:'She who wears the dark',kind:'dilo',x:-456,z:176,r:25,yaw:1.2,col:0x6a5ad0,danger:3,phases:[.66,.33],night:true,
 hint:'She only comes at night. Shoot or touch the moonbells to light them, and fight her inside the glow. Fireflies tell the truth.',tip:'Shadows have no fireflies. When all the lights die, run to the bell that still glows.',
 look:{time:.985,weather:[.1,.2,.35],bpm:72,pat:'x..o..-.',note:73,wave:'triangle',rate:.86,rise:.03},reward:{bomb:2,menudo:1,pandulce:3},perk:['moonbell','Moonbell Seed','Your lantern glows a little further.'],gap:[.7,1.1,1.5],
 tbl:{
  bite:{w:3,d:[0,7.5],tell:1,lock:.75,turn:3.4,act:.28,rec:1.2,shape:{cone:[6.8,.6]},step:2,dmg:18,kb:7,vul:1.3,snd:'bite',voice:'raptor2',vr:.6},
  spit:{w:3,d:[5,40],tell:.8,act:1.1,rec:1.1,turn:3,vul:1.25,voice:'spit',vr:.7,beats:F=>F.phase>1?[0,.27,.54,.81]:[0,.27,.54],beat:(F,a,c,k)=>{a.mouth(_b);const o=F.phase>1&&k===3&&F.bells.find(b=>b.lit>3),[x,z]=o?[o.x,o.z]:F.inside(F.P.x+(F.pv?.x||0)*.35*k+rand(-1.2,1.2)*k,F.P.z+(F.pv?.z||0)*.35*k+rand(-1.2,1.2)*k,1);F.snd('spit',_b,.9,rand(.7,.9));F.lobAt(_b.clone(),x,z,1.15,{col:0x9a6bff,s:.3,trail:[.5,.3,1],b:{r:1.9,dmg:14,src:'spit',pc:[.6,.35,1.3],snd:'splash',on:()=>{if(o&&o.lit>0){o.lit=.01;F.say('She put out a moonbell!')}}}})}},
  veil:{w:3.4,cd:15,tell:.9,act:.4,rec:.05,turn:2,voice:'roar_mid2',vr:.8,hint:'Which one is real? Look for the fireflies.',go:(F,a)=>F.def.veil(F,a)},
  dazzle:{play:'roar',w:2,ph:[2,3],cd:9,d:[0,13],tell:1.25,lock:.7,act:.35,rec:1.5,turn:2.6,shape:{cone:[13,.5]},dmg:10,kb:14,vul:1.4,snd:'roar_mid2',go:(F,a,c)=>{a.head(_b);F.flash(_b,[.8,.5,1],220);F.g.fx.burst(_b,26,{c:[.9,.5,1.6],sp:14,size:.3,life:.5,g:0})}},
  pounce:{w:1.6,d:[6,18],tell:1.15,lock:.72,act:.5,rec:1.4,turn:5,reach:15,shape:{disc:2.6},land:1,high:2,dmg:20,kb:8,vul:1.4,snd:'stomp'},
  shadow:{w:0,tell:1.2,rec:.2,lock:.68,turn:5,shape:{lane:[22,1]},dash:15,dmg:16,kb:7,end:(F,a,c)=>{if(a.decoy)F.def.pop(F,a);else{F.def.unveil(F);F.stun(a,1.2,1.3)}}},
  eclipse:{w:3,ph:[2,3],cd:22,tell:4,act:.5,rec:1.8,turn:1,vul:1.5,voice:'roar_mid2',vr:.55,start:(F,a,c)=>{let b=null,m=99;for(const o of F.bells){const l=hyp(o.x-F.P.x,o.z-F.P.z);if(o.lit>0||o.dead)o.lit=Math.min(o.lit,.3);if(l<m){m=l;b=o}}b.lit=Math.max(6,b.lit);c.b=b;F.safe=b;c.decs.push(F.dec.add('shade',{x:F.c.x,z:F.c.z,r:F.r+2,time:c.tell,col:0x120a30,danger:false}));F.say('Eclipse! Run to the moonbell!');F.g.sound.tone?.(220,1.4,.2,'triangle',440)},go:(F,a,c)=>{F.shake(.6);F.snd('roar_mid',a.pos,1,.6);F.g.fx.burst(a.pos,40,{c:[.35,.2,.8],sp:26,size:.6,life:.7,g:0});const o=c.b;F.safe=null;if(hyp(F.P.x-o.x,F.P.z-o.z)>F.bellR+.2)F.hit(28,a.pos,8,'eclipse')}}},
 veil(F,a){F.veiled=1;F.vd=0;const n=F.phase===1?3:4,k0=Math.random()*(n+1)|0;let j=0;const g0=rand(TAU);F.order=[];for(let i=0;i<=n;i++){const x=i===k0?a:F.dc[j++],[X,Z]=F.inside(F.P.x+Math.sin(g0+i*TAU/(n+1))*9.5,F.P.z+Math.cos(g0+i*TAU/(n+1))*9.5,2);F.g.fx.burst(_a.set(x.pos.x,x.pos.y+1,x.pos.z),x===a?20:4,{c:[.2,.12,.35],glow:0,sp:4,size:1.2,life:.8,a:.6,g:-.5});x.pos.x=X;x.pos.z=Z;x.hidden=false;x.live=1;x.yaw=yawTo(x.pos,F.P);x.hp=x.max=x===a?a.max:1;if(x===a)a.hp=F.keepHp;x.gap=99;F.g.fx.burst(_a.set(X,F.y(X,Z)+1,Z),14,{c:[.25,.15,.45],glow:0,sp:3,size:1.1,life:.8,a:.6,g:-.5});F.order.push(x)}
  F.order.sort(()=>Math.random()-.5);F.vt=2.2;F.snd('raptor2',F.c,.8,.5)},
 pop(F,x){if(!x.decoy||x.hidden)return;F.drop(x);x.hidden=true;x.live=0;F.g.fx.burst(_a.set(x.pos.x,x.pos.y+1.2,x.pos.z),24,{c:[.22,.13,.4],glow:0,sp:5,size:1.1,life:.9,a:.6,g:-1});x.pos.x=F.c.x+900;x.pos.z=F.c.z},
 unveil(F){F.veiled=0;for(const x of F.dc)F.def.pop(F,x);const a=F.act[0];a.gap=1},
 setup(F){const p=F.def;F.act.push(new Actor(F,'dilo',{name:p.name,x:F.c.x,z:F.c.z-9,scale:1.5,hp:1500,yaw:0,pad:1,tint:0x7a6ab8}));F.dc=[];for(let i=0;i<4;i++){const x=new Actor(F,'dilo',{name:'Shadow',x:F.c.x+900,z:F.c.z,scale:1.5,hp:1,decoy:1,tint:0x2a2348});x.decoy=1;x.hidden=true;x.mul=.6;F.dc.push(x);F.act.push(x)}F.keepHp=1500;F.bellR=6;
  F.bells=[];const st=geo('stalk',()=>new T.CylinderGeometry(.05,.09,1,6).translate(0,.5,0)),cup=geo('cup',()=>{const g=new T.SphereGeometry(.34,12,8,0,TAU,0,1.9);return g}),sm=mat('stem',()=>haze(new T.MeshStandardMaterial({color:0x3f7a4a,roughness:.7})));
  for(let i=0;i<5;i++){const a=i*TAU/5+.4,x=F.c.x+Math.sin(a)*13,z=F.c.z+Math.cos(a)*13,y=F.y(x,z),g=new T.Group();const bm=new T.MeshBasicMaterial({color:0x223a44,side:T.DoubleSide});g.position.set(x,y,z);for(let j=0;j<5;j++){const s=new T.Mesh(st,sm),h=1.1+((j*7)%5)*.22,q=j*1.3;s.scale.y=h;s.position.set(Math.sin(q)*.35,0,Math.cos(q)*.35);s.rotation.set(Math.cos(q)*.22,0,-Math.sin(q)*.22);const b=new T.Mesh(cup,bm);b.position.set(Math.sin(q)*(.35+h*.22),h,Math.cos(q)*(.35+h*.22));b.scale.setScalar(.8+.25*(j%3));g.add(s,b)}F.prop(g);const o={x,z,y,g,bm,lit:0,m:g};F.bells.push(o);
   o.light=(t=17)=>{if(F.stop)return;if(o.lit<=0){F.g.sound.chime?.([784,1175],.12,70);F.g.fx.motes?.(_a.set(x,y+1,z),1.5,16,[.4,1,.9])}o.lit=Math.max(o.lit,t)};F.target({name:'Moonbell',pos:V(x,y+1.2,z),r:1.05,hit:()=>o.light()});F.interact({id:'bell'+i,x,z,r:2.6,text:'Wake the moonbell',hold:.35,cond:()=>o.lit<=0&&!F.stop,act:()=>o.light()});o.dec=F.dec.add('light',{x,z,r:F.bellR,keep:true,col:TEAL,danger:false});o.dec.m.visible=false}
  F.after(1,()=>F.hint('bells','Shoot the moonbells to light them.'))},
 inLight(F,p){for(const b of F.bells)if(b.lit>0&&hyp(p.x-b.x,p.z-b.z)<F.bellR+.8)return b;return null},
 update(F,dt){const a=F.act[0];for(const b of F.bells){b.lit=Math.max(0,b.lit-dt*(F.phase===3?1.2:1));const k=b.lit>0?(b.lit<3?.6+.4*Math.sin(F.t*14):1):0;b.k=damp(b.k||0,k,8,dt);b.dec.age=1;b.dec.m.visible=b.k>.03;b.dec.m.material.uniforms.uO.value=b.k;b.dec.man=true;b.bm.color.setRGB(.05+b.k*.5,.1+b.k*1.9,.13+b.k*1.6);if(b.lit>0&&Math.random()<dt*6)F.g.fx.motes?.(_a.set(b.x,b.y+.5,b.z),2.5,1,[.4,1,.85])}
  if(!F.veiled)F.keepHp=a.hp;else F.keepHp=Math.min(F.keepHp,a.hp);F.lightOn=!!F.def.inLight(F,a.pos);F.armor=F.lightOn?0:.7;
  // truth: fireflies. In the last phase she has stolen them for her shadows.
  for(const x of F.act){if(x.hidden)continue;const real=!x.decoy,fly=F.phase===3?!real:real;if(fly&&Math.random()<dt*(F.veiled?26:12)){const q=rand(TAU),r=rand(1,2.4);F.g.fx.glow?.emit?.(x.pos.x+Math.sin(q)*r,x.pos.y+rand(.5,2.8),x.pos.z+Math.cos(q)*r,rand(-.5,.5),rand(-.2,.6),rand(-.5,.5),1.1,1.7,.4,1,.13,rand(.8,1.6),0,.3)}if(!real&&Math.random()<dt*8)F.g.fx.dust?.emit?.(x.pos.x+rand(-1,1),x.pos.y+rand(0,.5),x.pos.z+rand(-1,1),0,.6,0,.16,.09,.28,.5,1,1,-.2,.4,1.5);if(x.decoy&&F.def.inLight(F,x.pos)&&x.cur?.st!=='act'){F.def.pop(F,x);F.hint('dl','Shadows cannot stand in the light!')}}
  if(F.veiled){F.vt-=dt;for(const x of F.order)if(!x.hidden&&!x.cur){const y=yawTo(x.pos,F.P);x.face(y,5,dt);x.state('stalk');const d=F.dist(x);x.walk(y+1.45+(d-9.5)*-.15,2.4,dt)}if(F.vt<=0){const x=F.order.find(q=>!q.hidden&&!q.vdone&&!q.cur);if(x){x.vdone=1;F.begin(x,'shadow');F.vt=F.phase===3?.95:1.25}else if(!F.order.some(q=>q.cur&&!q.hidden)){F.def.unveil(F)}}if(!F.veiled)for(const x of F.order)x.vdone=0}},
 idle(F,a,dt){if(F.veiled)return;prowl(F,a,dt,{r:8.5,sp:3.2})},
 pick(F,a){return F.veiled?null:0},
 net(F,a){if(a.decoy){F.def.pop(F,a);F.say('Just a shadow!')}else{F.def.unveil(F);F.stun(a,3.2,1.4);F.say('The net caught the real one!','net')}},
 hurt(F,a,n){if(a.decoy){F.def.pop(F,a);F.hint('decoy','Only a shadow. Find the real one.');return 0}if(F.veiled){F.vd+=n;if(F.vd>70){F.def.unveil(F);for(const x of F.order)x.vdone=0;F.stun(a,3,1.35);F.say('You found her!')}return n*.8}const l=F.lightOn;if(!l){F.hint('dark','The dark protects her. Lead her into the light.')}return n*a.vul*(l?1.3:.34)},
 phase(F,n){for(const x of F.order||[])x.vdone=0;if(F.veiled)F.def.unveil(F);F.stun(F.act[0],1.2,1);F.act[0].cd.eclipse=0},lines:['She spits at the moonbells. Keep them burning!','She stole the fireflies! Now the shadows glow and she does not.'],
 bow:'The fireflies return to the trees, and the Mother slips home to her nest.'};

// ============================================================================================================================
// 4. STONEBELLY. Rule: your gun is useless on stone. Make him hit things: boulders, bombs, and walls you build.
const stone={id:'stone',name:'Stonebelly',title:'The hill that hits back',kind:'anky',x:408,z:-280,r:27,yaw:-1,col:0xc9b48a,danger:3,phases:[.6,.3],noNet:true,ownPhase:true,
 hint:'Shots bounce off his plates. Stand near a boulder when his tail comes down, or bring Boom Fruit. Stone blocks work too!',tip:'Stand so that a boulder is right behind you.',
 look:{time:.46,weather:[.1,.25,.45],bpm:84,pat:'x.x.o..o',note:52,rate:.95,rise:.07},reward:{bomb:5,blocks:20,tacos:2},perk:['stoneplate','Stone Plate','A sturdier shield for a small explorer.'],gap:[.6,.9,1.3],
 tbl:{
  slam:{w:5,ph:[1],d:[0,9.5],back:1,play:'tailswipe',tell:1.5,lock:.64,turn:4.4,act:.3,rec:.9,reach:7.2,shape:{disc:3.1},dmg:24,kb:9,vul:1,snd:'stomp',sr:.6,hint:'Get a boulder under that tail!',go:(F,a,c)=>{F.shake(.6);F.at(c.x,c.z,0,_a);F.g.fx.puff(_a,12,2);F.g.fx.burst(_a,16,{c:[.6,.55,.45],glow:0,sp:8,size:.2,a:1,g:14});const b=F.rocks.find(b=>!b.dead&&hyp(b.x-c.x,b.z-c.z)<3.1+b.r);const bl=!b&&F.def.blocks(F,c.x,c.z,2.4);if(b||bl){if(b)F.def.crumble(F,b);F.def.crack(F,a,1);F.stun(a,4,1.6);F.say('His tail is stuck! A plate cracked!')}else if(F.phase===1&&F.pings>8)F.hint('p','Bait the tail onto a boulder.')}},
  sweep:{w:3,ph:[1,2,3],d:[0,8],tell:1.15,lock:.4,turn:1,act:.4,rec:1.3,shape:{around:7.2},dmg:18,kb:13,vul:1.2,snd:'swing',sr:.4,go:(F,a)=>F.g.fx.puff(a.pos,12,2.6)},
  quake:{play:'stomp',w:3,ph:[1,2,3],cd:7,tell:1.15,act:1.9,rec:1.4,turn:1.4,vul:1.25,hint:'Jump the shockwaves!',beatPlay:'stomp',beats:F=>F.phase===1?[0,.82]:[0,.82,1.64],beat:(F,a)=>{F.shake(.5);F.snd('stomp',a.pos,1.1,.55);F.wave({x:a.pos.x,z:a.pos.z,r0:2.5,v:9,dmg:14,src:'quake'});F.g.fx.puff(a.pos,8,2)}},
  shove:{w:2,ph:[1],d:[7,30],tell:1.15,rec:1.1,lock:.66,turn:3,shape:{lane:[13,1.7]},dash:12,dmg:20,kb:11,vul:1.1,voice:'herb2',vr:.6},
  sprout:{play:'stomp',w:F=>F.rocks.length<2?14:0,cd:6,tell:1.2,act:.4,rec:1,turn:1,snd:'stomp',sr:.5,go:(F,a)=>{F.shake(.7);F.say('New boulders burst from the ground!');for(let i=0;i<3;i++)F.def.sprout(F)}},
  roll:{play:0,w:5,ph:[2,3],cd:2,tell:1.5,lock:0,turn:0,act:6,rec:1.5,vul:1.5,voice:'herb2',vr:.45,hint:'He rolls where the arrows point. Put a boulder or a block wall in his way!',start:(F,a,c)=>{F.def.path(F,a,c);a.state('sleep')},go:(F,a,c)=>{a.balled=true;a.state('sleep');c.i=0;c.s=0;c.hits={}},tick:(F,a,c,dt)=>F.def.rolling(F,a,c,dt)},
  hurl:{play:'tailswipe',w:3,ph:[3],d:[8,50],cd:5,tell:1.1,act:1.2,rec:1.3,turn:2.4,vul:1.4,beatPlay:'tailswipe',beats:[0,.42,.84],beat:(F,a,c,k)=>{const[x,z]=F.inside(F.P.x+rand(-3,3)*k,F.P.z+rand(-3,3)*k,3);F.snd('stone',a.pos,1,.7);F.lobAt(a.d.tailTip?a.d.tailTip(V()):F.at(a.pos.x,a.pos.z,3,V()),x,z,1.35,{col:0x8a8070,s:.95,lum:.5,b:{r:2.5,dmg:18,src:'hurl',pc:[.6,.55,.45]},landed:k===0?()=>F.def.sprout(F,x,z,1):null})}}},
 blocks(F,x,z,r){const w=F.g.world;let n=0;for(const b of[...(w.blocks?.values()||[])])if(hyp(b.x+.5-x,b.z+.5-z)<r){w.delBlock(b);n++;F.g.fx.burst(_a.set(b.x+.5,b.y+.5,b.z+.5),5,{c:[.6,.5,.4],glow:0,sp:6,size:.2,a:1,g:12})}return n},
 mkRock(F,x,z,s=1){const m=new T.Mesh(geo('lump'+(F.rn=(F.rn||0)+1)%3,()=>lump(F.rn*2.3)),stoneMat(F.g));shadow(m);m.position.set(x,F.y(x,z)+.55*s,z);m.scale.set(1.5*s,1.35*s,1.5*s);m.rotation.y=rand(TAU);F.prop(m);const o=F.addSolid({x,z,r:1.4*s,top:2.2*s,m,t:'prop',boulder:1});F.rocks.push(o);return o},
 sprout(F,x,z,now){if(x==null){let t=0;do{const a=rand(TAU),r=rand(7,F.r-6);x=F.c.x+Math.sin(a)*r;z=F.c.z+Math.cos(a)*r}while(++t<30&&(F.rocks.some(b=>hyp(b.x-x,b.z-z)<6)||hyp(F.act[0].pos.x-x,F.act[0].pos.z-z)<6||hyp(F.P.x-x,F.P.z-z)<4))}const go=()=>{if(F.stop)return;if(hyp(F.P.x-x,F.P.z-z)<1.8){F.P.x+=1.9}F.def.mkRock(F,x,z).rise=0;F.g.fx.puff(F.at(x,z,0,_a),8,1.6)};now?go():F.blast({x,z,r:1.8,tell:1.4,dmg:12,src:'sprout',on:go})},
 crumble(F,b){F.g.fx.burst(_a.set(b.x,b.y+1,b.z),26,{c:[.62,.57,.5],glow:0,sp:9,size:.32,life:.9,a:1,g:16});F.g.fx.puff(_a,8,2);F.snd('stone',_a,1.3,.6);F.g.scene.remove(b.m);F.dropSolid(b);const i=F.rocks.indexOf(b);if(i>=0)F.rocks.splice(i,1)},
 crack(F,a,k=1){if(F.plates<=0)return;F.plates=Math.max(0,F.plates-k);F.armor=F.plates/4;const d=a.max*.1*k;a.hp=Math.max(1,a.hp-d);F.log.dealt+=d;F.snd('stone',a.pos,1.4,.8);F.snd('block',a.pos,1.2,.7);F.g.fx.burst(_a.set(a.pos.x,a.pos.y+2.4,a.pos.z),30,{c:[1.2,.9,.4],sp:10,size:.25,g:14,life:.8});F.shake(.5);if(F.plates<=0&&F.phase===1){F.setPhase(2,'His shell is broken! He curls up to roll. Trick him into a boulder!');F.def.look.weather;}},
 path(F,a,c){let x=a.pos.x,z=a.pos.z,y=yawTo(a.pos,F.P);a.yaw=y;const n=F.phase===3?4:3;c.p=[];let block=null;for(let i=0;i<n&&!block;i++){const w=F.toWall(x,z,y,2.2);let len=w;const s=Math.sin(y),k=Math.cos(y);for(const b of F.rocks){const al=(b.x-x)*s+(b.z-z)*k,la=Math.abs((b.x-x)*k-(b.z-z)*s);if(al>1&&la<b.r+1.3&&al<len){len=Math.max(.5,al-b.r-.6);block=b}}
   for(let t=1;t<len;t+=.5)if(F.g.world.blocks?.size&&F.g.world.blocked(x+s*t,z+k*t,F.y(x+s*t,z+k*t),1)){len=t;block={wall:1,x:x+s*t,z:z+k*t};break}
   const d=F.dec.add('lane',{x,z,a:y,r:len,w:1.9,time:c.tell+(i?i*1.1:0),man:false,col:RED,src:'roll',keep:false});c.decs.push(d);c.p.push({x,z,y,len});x+=s*len;z+=k*len;const nx=(F.c.x-x)/F.r,nz=(F.c.z-z)/F.r,l=hyp(nx,nz)||1,dx=s-2*(s*nx/l+k*nz/l)*nx/l,dz=k-2*(s*nx/l+k*nz/l)*nz/l;y=Math.atan2(dx,dz)}},
 rolling(F,a,c,dt){const q=c.p[c.i];if(!q){c.t=99;return}a.yaw=q.y;c.s+=dt*(F.phase===3?17:14.5);const s=Math.min(c.s,q.len);
  // boulders that appear (or blocks placed) after he committed still count
  const X=q.x+Math.sin(q.y)*s,Z=q.z+Math.cos(q.y)*s;a.pos.x=X;a.pos.z=Z;a.spin=(a.spin||0)+dt*9;if(Math.random()<dt*24)F.g.fx.puff(a.pos,1,1.5);const nx=X+Math.sin(q.y)*2.2,nz=Z+Math.cos(q.y)*2.2;const b=F.rocks.find(b=>!b.dead&&hyp(b.x-nx,b.z-nz)<b.r+1.2),w=!b&&F.def.blocks(F,nx,nz,1.9);
  if(b||w){if(b)F.def.crumble(F,b);a.spin=0;a.hp=Math.max(1,a.hp-a.max*.05);F.log.dealt+=a.max*.05;F.stun(a,4.8,2.1,{do:'belly'});F.shake(.9);F.snd('stomp',a.pos,1.4,.5);F.say('Belly up! Give it everything!');return}
  if(!c.hits[c.i]&&F.dist(a)<2.5){c.hits[c.i]=1;F.hit(24,_a.set(a.pos.x,a.pos.y,a.pos.z),12,'roll')}
  if(c.s>=q.len){F.dec.stop(c.decs[c.i]);c.i++;c.s=0;F.shake(.4);F.snd('stomp',a.pos,1,.7);F.g.fx.puff(a.pos,8,2);if(!c.p[c.i]){a.spin=0;a.balled=false;c.t=99}}},
 setup(F){F.act.push(new Actor(F,'anky',{name:'Stonebelly',x:F.c.x,z:F.c.z-9,scale:1.6,hp:1500,yaw:0,pad:1.2,gap:1.5}));F.plates=4;F.armor=1;F.rocks=[];F.pings=0;for(let i=0;i<5;i++){const a=i*TAU/5+.3;F.def.mkRock(F,F.c.x+Math.sin(a)*13.5,F.c.z+Math.cos(a)*13.5)}},
 update(F,dt){const a=F.act[0];for(const b of F.rocks)if(b.rise!=null&&b.rise<1){b.rise=Math.min(1,b.rise+dt*3);b.m.position.y=b.y+lerp(-2,.55,b.rise)}if(F.phase===2&&a.hp<=a.max*.3)F.setPhase(3,'He is throwing the mountain at you! The throws leave new boulders.');if(F.phase===1&&F.pings>14)F.hint('b','Bullets just bounce. Use the boulders!')},
 idle(F,a,dt){const d=F.dist(a),y=yawTo(a.pos,F.P);a.face(y,2,dt);if(d>6)a.walk(a.yaw,F.phase===1?3.4:2.6,dt);a.state(d>6?'wander':'alert')},
 bomb(F,p){const a=F.act[0];for(const b of F.rocks.slice())if(hyp(b.x-p.x,b.z-p.z)<4)F.def.crumble(F,b);if(hyp(a.pos.x-p.x,a.pos.z-p.z)<7.5&&F.plates>0&&!(F.t<F.bombT)){F.bombT=F.t+.5;F.def.crack(F,a,1);if(F.phase===1)F.stun(a,2,1.3);F.say('Boom! A plate flew off!','bomb')}},
 hurt(F,a,n,w){if(w==='bomb')return F.plates>0?0:n*1.1;const open=a.cur?.st==='stun';if(F.phase===1){if(w==='axe'){F.chip=(F.chip||0)+n;F.ping(a,F.lastP);if(F.chip>170){F.chip=0;F.def.crack(F,a,1);F.say('You chopped a plate loose!','axe')}return n*.35}if(open)return n*.7;F.ping(a,F.lastP);return n*.05}
  if(a.cur?.id==='roll'&&a.cur.st==='act'){F.ping(a,F.lastP);return 0}return n*(open?a.vul:.55)},
 lines:[],bow:'Stonebelly shakes off the last of his heavy shell, sighs, and goes to find some ferns.'};

// ============================================================================================================================
// 5. THUNDERHORN. Rule: a joust. He gathers lightning from the standing stones; ring a stone as he passes it and the lightning leaves him.
const HEX=[[0,2,4],[1,3,5],[0,3,1,4],[2,5,3,0]];
const thunder={id:'thunder',name:'Thunderhorn',title:'Lancer of the open plain',kind:'trike',x:150,z:215,r:40,yaw:-1.6,col:0x9fc4ff,danger:4,phases:[.66,.33],mount:true,
 hint:'Bring a friend to ride. Step aside late and hit him as he passes. When his horns glow, shoot the standing stone he runs by.',tip:'On foot, stay beside a standing stone and make him run past it.',
 look:{time:.6,weather:[.75,.9,1],bpm:132,pat:'x..x..x.',note:65,wave:'square',rate:1.1,rise:.04},reward:{menudo:1,brisket:1,treat:5},perk:['stormhorn','Storm Horn','Friends you ride run faster.'],gap:[.5,.8,1.1],
 tbl:{
  joust:{w:6,d:[9,99],tell:1.4,lock:.66,turn:3,rec:1.3,shape:{lane:[70,1.75]},dash:21,dmg:26,kb:13,vul:1.45,voice:'herb2',vr:.7,lead:.2,hint:'He is lowering his horns. Wait... then step aside!',go:(F,a,c)=>{c.near=[]},tick:(F,a,c)=>F.def.pass(F,a,c),next:(F,a)=>F.phase>1&&a.recent[1]!=='wheel'&&Math.random()<.75?'wheel':0},
  wheel:{w:0,tell:1.05,lock:.6,turn:6,rec:1.6,shape:{lane:[70,1.75]},dash:22,dmg:26,kb:13,vul:1.55,go:(F,a,c)=>{c.near=[]},tick:(F,a,c)=>F.def.pass(F,a,c)},
  zigzag:{play:0,w:4,ph:[3],cd:12,tell:1.5,act:9,rec:2.6,turn:4,lock:0,vul:1.8,voice:'roar_mid',start:(F,a,c)=>F.def.zig(F,a,c),go:(F,a,c)=>{c.i=0;c.s=0;c.near=[]},tick:(F,a,c,dt)=>F.def.zag(F,a,c,dt)},
  gore:{play:'headbutt',w:3,d:[0,9],tell:.95,lock:.7,turn:3.4,act:.35,rec:1,shape:{cone:[9,.7]},step:2,dmg:20,kb:11,vul:1.3,snd:'swing',sr:.5},
  clap:{play:'stomp',w:2,d:[0,16],cd:8,tell:1.05,act:.35,rec:1.1,turn:2,vul:1.3,snd:'stomp',sr:.6,go:(F,a)=>{F.shake(.5);F.wave({x:a.pos.x,z:a.pos.z,r0:3,v:11,dmg:14,col:0x7fb4ff,src:'clap'});F.after(.75,()=>F.phase>1&&!F.stop&&F.wave({x:a.pos.x,z:a.pos.z,r0:3,v:11,dmg:14,col:0x7fb4ff,src:'clap'}))}},
  fence:{w:3,cd:9,tell:.7,act:.4,rec:.9,turn:2,vul:1.2,voice:'herb',vr:.6,hint:'Lightning runs between the stones. Stay off the lines!',go:F=>F.def.fence(F)},
  skyfall:{w:2.4,cd:8,tell:.7,act:2.4,rec:1,turn:1.5,vul:1.35,voice:'roar_mid2',beats:F=>[0,.42,.84,1.26,1.68,2.1].slice(0,3+F.phase),beat:(F,a,c,k)=>{for(let i=0;i<1+k%2;i++){const[x,z]=F.inside(F.P.x+(i?rand(-9,9):0),F.P.z+(i?rand(-9,9):0),1);F.blast({x,z,r:2.1,tell:1.15,dmg:16,src:'skyfall',snd:0,col:0x8fb8ff,fx:p=>F.def.strike(F,p)})}}},
  nova:{play:'roar',w:F=>F.charge>=3?20:0,cd:9,tell:2.1,act:.4,rec:2.2,turn:1,shape:{around:12},dmg:28,kb:14,vul:1.7,voice:'roar_mid',vr:.7,hint:'He is full of thunder. Get away from him!',go:(F,a)=>{F.charge=0;F.shake(1);F.snd('boom',a.pos,1.2,.8);for(let i=0;i<6;i++){const q=i*TAU/6;F.zap.hit(F.at(a.pos.x,a.pos.z,2,_c.clone()),F.at(a.pos.x+Math.sin(q)*12,a.pos.z+Math.cos(q)*12,.2,_d.clone()),0xa8d0ff,.16,.4)}}}},
 strike(F,p){F.zap.hit(_c.set(p.x+rand(-6,6),p.y+42,p.z+rand(-6,6)),p,0xbfe0ff,.3,.3);F.flash(p,[.7,.85,1],200);F.snd('boom',p,.7,1.7);F.g.fx.burst(p,14,{c:[.7,.9,1.6],sp:8,size:.2,life:.4});F.shake(.25)},
 // lightning jumps from each stone he runs by; on a mount, a pass at speed is a joust you win
 pass(F,a,c){for(const s of F.stones){if(!(s.dim>0)&&!c.near.includes(s)&&hyp(s.x-a.pos.x,s.z-a.pos.z)<9){c.near.push(s);F.charge=Math.min(3,F.charge+1);s.hot=1.7;F.zap.hit(V(s.x,s.y+4,s.z),V(a.pos.x,a.pos.y+2.4,a.pos.z),0x9fd0ff,.14,.35);F.snd('star',s,.6,.5);F.hint('stone','His horns are glowing. Shoot the bright stone!')}}
  const p=F.p;if(p.riding&&!c.won&&!c.hitOnce){const x=F.P.x-a.pos.x,z=F.P.z-a.pos.z,s=Math.sin(c.yaw),k=Math.cos(c.yaw),al=x*s+z*k,la=Math.abs(x*k-z*s),v=F.pv,sp=hyp(v?.x||0,v?.z||0);if(Math.abs(al)<3&&la>1.85&&la<6.5&&sp>5){c.won=1;const d=a.max*.055;a.hp=Math.max(1,a.hp-d);F.log.dealt+=d;F.say('A clean pass! Your friend knocked him off balance!');F.g.fx.impact(V(a.pos.x,a.pos.y+2,a.pos.z),'crit');F.snd('stomp',a.pos,1.2,.9);F.after(.05,()=>!F.stop&&a.cur===c&&F.stun(a,2.2,1.5))}}},
 zig(F,a,c){let x=a.pos.x,z=a.pos.z,last=-1;c.p=[];for(let i=0;i<4;i++){let b=-1,bs=-1e9;for(let j=0;j<6;j++){if(j===last)continue;const s=F.stones[j],k=1.18,X=F.c.x+(s.x-F.c.x)*k,Z=F.c.z+(s.z-F.c.z)*k,l=hyp(X-x,Z-z);if(l<16)continue;const al=((F.P.x-x)*(X-x)+(F.P.z-z)*(Z-z))/l,la=Math.abs((F.P.x-x)*(Z-z)-(F.P.z-z)*(X-x))/l,q=(i<2?-la*1.4:rand(0,20))+(al>0?0:-30)+rand(4);if(q>bs){bs=q;b=j;c.tx=X;c.tz=Z}}last=b;const y=Math.atan2(c.tx-x,c.tz-z),l=hyp(c.tx-x,c.tz-z);c.p.push({x,z,y,len:l});c.decs.push(F.dec.add('lane',{x,z,a:y,r:l,w:1.75,time:c.tell+i*1.25,col:i%2?0xff9a3a:RED,src:'zigzag'}));x=c.tx;z=c.tz}F.say('Three turns and a thunderclap. Read the road!')},
 zag(F,a,c,dt){a.state('charge');const q=c.p[c.i];if(!q){c.t=99;return}a.yaw=q.y;c.yaw=q.y;c.s+=dt*22;const s=Math.min(c.s,q.len);a.pos.x=q.x+Math.sin(q.y)*s;a.pos.z=q.z+Math.cos(q.y)*s;F.def.pass(F,a,c);if(a.cur!==c)return;const x=F.P.x-a.pos.x,z=F.P.z-a.pos.z,al=x*Math.sin(q.y)+z*Math.cos(q.y),la=x*Math.cos(q.y)-z*Math.sin(q.y);if(c.hi!==c.i&&al>-3&&al<5&&Math.abs(la)<1.9){c.hi=c.i;F.hit(24,a.pos,12,'zigzag')}if(c.s>=q.len){F.dec.stop(c.decs[c.i]);c.i++;c.s=0;c.near=[];F.shake(.35);F.snd('stomp',a.pos,1,.8);if(!c.p[c.i])c.t=99}},
 fence(F){const n=F.phase,pat=F.fp=((F.fp??-1)+1)%4,run=(ids,dl)=>F.after(dl,()=>{for(let i=0;i<ids.length;i++){const a=F.stones[ids[i]],b=F.stones[ids[(i+1)%ids.length]];if(ids.length===4&&i%2)continue;F.lane({x:a.x,z:a.z,a:Math.atan2(b.x-a.x,b.z-a.z),len:hyp(b.x-a.x,b.z-a.z),w:.9,tell:1.45,act:1,dmg:16,kb:4,src:'fence',col:0x86b6ff,fire:()=>{F.snd('star',F.c,.8,.4)},live:()=>{if(Math.random()<.35)F.zap.hit(V(a.x,a.y+2+rand(2),a.z),V(b.x,b.y+rand(.5,3),b.z),0xa8d4ff,.11,.12)}})}});run(HEX[pat],0);if(n>1)run(HEX[(pat+1)%2],1.5);if(n>2)run(HEX[2+pat%2],3)},
 setup(F){F.act.push(new Actor(F,'trike',{name:'Thunderhorn',x:F.c.x,z:F.c.z-18,scale:1.5,hp:2300,yaw:0,pad:1.6,gap:1.6}));F.charge=0;F.stones=[];const g=geo('menhir',()=>{const q=new T.CylinderGeometry(.55,.95,5.2,7,6),p=q.attributes.position;for(let i=0;i<p.count;i++){const y=p.getY(i);p.setX(i,p.getX(i)*(1+.12*Math.sin(y*2.1+i))+y*.05);p.setZ(i,p.getZ(i)*(.7+.1*Math.cos(y*3+i*2)))}q.translate(0,2.3,0);q.computeVertexNormals();return q}),rg=geo('rune',()=>new T.TorusGeometry(.34,.06,6,18));
  for(let i=0;i<6;i++){const a=i*TAU/6,x=F.c.x+Math.sin(a)*21,z=F.c.z+Math.cos(a)*21,y=F.y(x,z),m=new T.Group(),s=shadow(new T.Mesh(g,stoneMat(F.g))),rm=new T.MeshBasicMaterial({color:0x20303c});m.add(s);for(let j=0;j<3;j++){const r=new T.Mesh(rg,rm);r.position.set(0,1.4+j*1.15,-.72+j*.06);r.rotation.x=-.06;const r2=r.clone();r2.position.z*=-1;m.add(r,r2)}m.position.set(x,y,z);m.rotation.y=a;F.prop(m);const o={x,z,y,rm,hot:0,dim:0,k:0};F.stones.push(o);F.addSolid({x,z,r:.85,top:5});
   F.target({name:'Standing stone',pos:V(x,y+2.4,z),r:1.7,hit:()=>F.def.ring(F,o),pass:()=>!(o.hot>0)})}},
 ring(F,o){if(!(o.hot>0))return;const a=F.act[0];o.hot=0;o.dim=20;F.zap.hit(V(a.pos.x,a.pos.y+2.4,a.pos.z),V(o.x,o.y+4,o.z),0xffe08a,.26,.5);F.g.sound.chime?.([523,784,1047],.16,60);F.snd('boom',o,.8,1.4);const d=a.max*(.035+.02*F.charge);a.hp=Math.max(1,a.hp-d);F.log.dealt+=d;F.charge=0;F.stun(a,3.4,1.7);F.say('The stone drank his thunder! He is wide open!')},
 bomb(F,p){for(const s of F.stones)if(s.hot>0&&hyp(s.x-p.x,s.z-p.z)<6)F.def.ring(F,s)},
 update(F,dt){const a=F.act[0];for(const s of F.stones){s.hot=Math.max(0,s.hot-dt);s.dim=Math.max(0,s.dim-dt);const k=s.hot>0?1.6+Math.sin(F.t*18)*.6:s.dim>0?.03:.22;s.k=damp(s.k,k,10,dt);s.hot>0?s.rm.color.setRGB(s.k*1.4,s.k*1.05,s.k*.35):s.rm.color.setRGB(s.k*.5,s.k*.8,s.k*1.3)}F.armor=F.charge/3;
  if(F.charge>0&&Math.random()<dt*F.charge*4){a.head(_b);F.zap.hit(_c.copy(_b),_d.set(_b.x+rand(-2,2),_b.y+rand(-1,1.6),_b.z+rand(-2,2)),0xbfe0ff,.05,.1)}if(Math.random()<dt*.1*F.phase){const q=rand(TAU);F.def.far=1;F.zap.hit(_c.set(F.c.x+Math.sin(q)*150,F.c.y+90,F.c.z+Math.cos(q)*150),_d.set(F.c.x+Math.sin(q)*140,F.c.y,F.c.z+Math.cos(q)*140),0xbfe0ff,.7,.25);F.snd('boom',F.c,.35,.5)}a.mul=1+F.charge*.1},
 idle(F,a,dt){const d=F.dist(a),y=yawTo(a.pos,F.P);if(d<15&&a.recent[0]!=='gore'){a.face(y+Math.PI*.75*(a.side||(a.side=pick([-1,1]))),2.6,dt);a.walk(a.yaw,7,dt);a.state('wander');if(a.keepIn())a.side*=-1}else{a.face(y,2.4,dt);a.walk(y+1.5,2.5,dt);a.state('alert');a.keepIn()}},
 lines:['He wheels around for a second pass. Do not turn your back!','The whole sky belongs to him now!'],bow:'Thunderhorn lowers his head, one lancer to another, and trots off into clear weather.'};

// ============================================================================================================================
// 6. THE WALKING HILL. Rule: it is a place, not a target. Run beneath it, find the one growth that glows, bring the giant to its knees.
const LEG=[2,1,3,0],GROW=[// local position on the 20 m model (neck ones ride between shoulder and head)
 {n:'left fore leg',p:[1.45,1.9,3.6]},{n:'right hind leg',p:[-1.45,1.6,.4]},{n:'right fore leg',p:[-1.45,1.9,3.6]},{n:'left hind leg',p:[1.45,1.6,.4]},
 {n:'low neck',k:.42},{n:'middle neck',k:.66},{n:'high neck',k:.86},{n:'crown',k:1}];
const hill={id:'hill',name:'The Walking Hill',title:'Older than the river',kind:'bronto',x:40,z:110,r:44,yaw:3,col:0x9fd07a,danger:4,phases:[],ownPhase:true,noNet:true,nobody:true,phases_:3,
 hint:'You cannot fight a hill. Storm thorns are hurting it. Shoot the one that glows, stay out of the moving shadow, and run underneath.',tip:'The safest place is often right under its chest.',
 look:{time:.33,weather:[.15,.3,.5],bpm:46,pat:'x...x..o',note:41,rate:.82,rise:.05},reward:{pozole:1,horchata:3,blockw:20},perk:['hillseed','Hill Seed','Grandfather trees remember you. More health at every meal.'],gap:[.6,1,1.4],
 tbl:{
  stomp:{w:6,ph:[1,2,3],d:[0,24],tell:1.9,lock:.7,act:.3,rec:.7,turn:.25,play:0,hint:'Watch the shadow, not the foot!',start:(F,a,c)=>{c.foot=F.def.nearFoot(F,a);c.x=F.P.x;c.z=F.P.z;c.dec=F.dec.add('disc',{x:c.x,z:c.z,r:4.2,time:c.tell,src:'stomp'});c.sh=F.dec.add('shade',{x:c.x,z:c.z,r:4.2,time:c.tell,col:0x0a0a12,danger:false});c.decs.push(c.dec,c.sh)},
   wind:(F,a,c,dt)=>{if(c.t<c.tell*.7){const k=1-Math.exp(-3.4*dt);c.dec.x=c.sh.x=c.x=lerp(c.x,F.P.x+(F.pv?.x||0)*.25,k);c.dec.z=c.sh.z=c.z=lerp(c.z,F.P.z+(F.pv?.z||0)*.25,k)}const f=F.def.footAt(a,c.foot,_c),dx=c.x-f.x,dz=c.z-f.z,l=hyp(dx,dz);if(l>.3)a.walk(Math.atan2(dx,dz),Math.min(9,l*2.6),dt);if(!c.pl&&c.t>c.tell-1.1){c.pl=1;a.play('stomp',1.1,.3,.7)}},
   go:(F,a,c)=>{F.shake(1);F.at(c.x,c.z,0,_a);F.snd('stomp',_a,1.6,.42);F.g.fx.puff(_a,16,3.4);F.g.fx.burst(_a,24,{c:[.45,.36,.24],glow:0,sp:10,size:.3,a:1,g:14});if(hyp(F.P.x-c.x,F.P.z-c.z)<4.4)F.hit(30,_a,12,'stomp');F.wave({x:c.x,z:c.z,r0:4,r1:F.phase>1?22:15,v:9,dmg:12,src:'stompwave'});if(F.sub&&--F.sub>0)c.again=1},next:(F,a,c)=>{if(c.again)return'stomp';F.sub=0;return 0}},
  tail:{w:2.6,ph:[1,2,3],cd:7,tell:1.7,act:.6,rec:1,turn:0,play:'tailswipe',if:(F,a)=>{const e=angDiff(a.yaw,yawTo(a.pos,F.P));return Math.abs(e)>1.7&&F.dist(a)>7},start:(F,a,c)=>{c.dec=F.dec.add('cone',{x:a.pos.x,z:a.pos.z,a:a.yaw+Math.PI,r:26,w:.95,time:c.tell,src:'tail',jump:true});c.decs.push(c.dec)},go:(F,a,c)=>{F.snd('swing',a.pos,1.5,.3);F.g.fx.puff(a.pos,10,3);const l=F.dist(a);if(l<26&&l>5&&Math.abs(angDiff(a.yaw+Math.PI,yawTo(a.pos,F.P)))<.95&&F.airOf()<.32)F.hit(18,a.pos,13,'tail')}},
  acorns:{w:2,ph:[1,2,3],cd:9,d:[14,99],tell:.9,act:1.6,rec:.6,turn:.3,voice:'bronto',beats:[0,.3,.6,.9,1.2],beat:(F,a,c,k)=>{a.head(_b);const[x,z]=F.inside(F.P.x+rand(-4,4)*k*.6,F.P.z+rand(-4,4)*k*.6,1);F.lobAt(_b.clone(),x,z,1.6,{col:0x7a5a34,s:.7,lum:.6,b:{r:2.3,dmg:14,src:'acorns',roof:1,pc:[.5,.4,.25]}})}},
  mow:{w:7,ph:[2,3],cd:5,if:(F,a)=>Math.abs(angDiff(a.yaw,yawTo(a.pos,F.P)))<1.6,tell:1.8,act:2.1,rec:4.6,turn:0,play:0,vul:1,hint:'The neck sweeps low. Jump it, or hide under its chest!',start:(F,a,c)=>{c.dir=pick([-1,1]);const q=F.def.shoulder(a);c.dec=F.dec.add('cone',{x:q.x,z:q.z,a:a.yaw,r:15,w:1.25,time:c.tell,src:'mow',jump:true});c.decs.push(c.dec);a.neck={yaw:-c.dir*1.15,low:1}},go:(F,a,c)=>{c.done=0},
   tick:(F,a,c)=>{a.neck.yaw=lerp(-1.15,1.15,smooth(0,1,c.t/c.act))*c.dir;const h=a.head(_b),q=F.def.shoulder(a),w=yawTo(q,h),n=hyp(h.x-q.x,h.z-q.z),l=hyp(F.P.x-q.x,F.P.z-q.z),e=angDiff(w,yawTo(q,F.P)),ht=lerp(q.y,h.y,clamp(l/n))-a.pos.y;if(!c.done&&l<n+2&&ht<4.6&&Math.abs(e)<1.5&&Math.abs(Math.sin(e))*l<1.8){if(F.airOf()<.32){c.done=1;F.hit(18,_a.set(F.P.x-Math.cos(w)*c.dir,F.P.y,F.P.z+Math.sin(w)*c.dir),12,'mow')}}if(Math.random()<.5)F.g.fx.puff(F.at(h.x+rand(-2,2),h.z+rand(-2,2),.2,_a),1,1.6)},
   end:(F,a,c)=>{F.open=1;F.hint('neck','Its neck is resting low. Hit the glowing thorn!')},after:(F,a,c)=>{if(c.t>c.rec-.25){a.neck=null;F.open=0}}},
  tower:{w:8,ph:[3],cd:6,tell:3,act:.4,rec:5,turn:0,play:0,voice:'bronto',hint:'It rises to the sky! Shoot the crown, then jump three times.',start:(F,a,c)=>{F.open=1;a.rearT=.52;const s=Math.sin(a.yaw),k=Math.cos(a.yaw);c.dec=F.dec.add('disc',{x:a.pos.x+s*9,z:a.pos.z+k*9,r:11,time:c.tell,src:'tower'});c.decs.push(c.dec)},go:(F,a,c)=>{a.rearT=0;const x=c.dec.x,z=c.dec.z;F.shake(1.4);F.snd('stomp',a.pos,2,.35);F.snd('boom',a.pos,1,.5);if(hyp(F.P.x-x,F.P.z-z)<11.2)F.hit(30,_a.set(x,F.P.y,z),14,'tower');for(let i=0;i<3;i++)F.after(i*.95+.02,()=>{if(!F.stop){F.wave({x,z,r0:9,v:10,dmg:14,src:'towerwave'});F.shake(.6)}});for(let i=0;i<10;i++)F.g.fx.puff(F.at(x+rand(-8,8),z+rand(-8,8),.3,_a),2,3);a.neck={yaw:0,low:1}},after:(F,a,c)=>{if(c.t>c.rec-.25){a.neck=null;F.open=0}}}},
 footAt(a,i,o=_c){const l=a.d.legs?.[LEG[i]];if(l&&a.d.rig)return o.set(l.x,a.pos.y,l.z);const g=GROW[i].p,s=a.s,c=Math.cos(a.yaw),n=Math.sin(a.yaw),x=g[0]*.85*s,z=g[2]*s;return o.set(a.pos.x+c*x+n*z,a.pos.y,a.pos.z-n*x+c*z)},
 shoulder(a,o=_d){const s=a.s;return o.set(a.pos.x+Math.sin(a.yaw)*4.9*s,a.pos.y+4.7*s,a.pos.z+Math.cos(a.yaw)*4.9*s)},
 nearFoot(F,a){let b=0,m=99;for(let i=0;i<4;i++){const f=this.footAt(a,i),l=hyp(f.x-F.P.x,f.z-F.P.z);if(l<m){m=l;b=i}}return b},
 spot(F,a,i,o){const g=GROW[i];if(g.p){const s=a.s,c=Math.cos(a.yaw),n=Math.sin(a.yaw),q=a.d.rig?.legs?.[LEG[i]];if(q&&a.d.bone){a.d.bone(q.b+1,q.q[1],o);a.d.bone(q.b+2,q.q[2],_d);o.lerp(_d,.62);const k=Math.sign(g.p[0])*.42*s;o.x+=c*k;o.z-=n*k}else{const x=g.p[0]*s,z=g.p[2]*s;o.set(a.pos.x+c*x+n*z,a.pos.y+g.p[1]*s*.8,a.pos.z-n*x+c*z)}return a.tilt(o)}
  a.head(_b);this.shoulder(a);a.tilt(_d);o.lerpVectors(_d,_b,g.k);o.y=Math.max(o.y+(g.k===1?1.5:.9),a.pos.y+1.2);return o},
 setup(F){const a=new Actor(F,'bronto',{name:'The Walking Hill',x:F.c.x,z:F.c.z-14,scale:2.4,hp:1,yaw:0,pad:13,gap:2});F.act.push(a);const d=a.d;if(d.stance&&d.rig?.reach){const st=d.stance;d.stance=(g,dt,run)=>{st.call(d,g,dt,run);if(a.neck){g.gr=1;g.np=d.rig.reach(a.cur?.st==='stun'?2:1.15,0,0,-.5);g.ha=-.5;g.jaw=.1;d.k.np=damp(d.k.np,g.np,2.4,dt);d.k.gr=damp(d.k.gr,1,3,dt)}}}a.max=a.hp=GROW.length;F.gi=0;F.g_=[];const cg=geo('thorn',()=>{const g=lump(4,2),p=g.attributes.position;for(let i=0;i<p.count;i++){_a.fromBufferAttribute(p,i);const k=Math.sin(_a.x*9)*Math.sin(_a.y*9+1)*Math.sin(_a.z*9)>.35?1.5:1;p.setXYZ(i,_a.x*k,_a.y*k,_a.z*k)}g.computeVertexNormals();return g});
  const hp=[190,190,190,190,240,240,260,360];GROW.forEach((q,i)=>{const m=new T.Mesh(cg,new T.MeshBasicMaterial({color:0x3a2a4a}));F.prop(m);const o={i,m,hp:hp[i],max:hp[i],pos:V(),dead:false};F.g_.push(o);o.t=F.target({name:'Storm thorn',pos:o.pos,r:i<4?1.25:1.5,hit:(n,w)=>F.def.thorn(F,o,n,w)})})},
 thorn(F,o,n){if(o.dead)return;if(o.i!==F.gi){F.ping();F.hint('order','Not that one yet. Only the glowing thorn can break.');return}const shut=o.i>3&&!F.open;if(shut)F.hint('shut','It is closed. Wait until the great neck comes low.');n*=shut?.3:1;o.hp-=n;o.flash=1;F.log.dealt+=n;if(o.hp<=0)F.def.pop(F,o)},
 pop(F,o){o.dead=true;o.t.on=false;o.m.visible=false;const a=F.act[0];a.hp=GROW.length-++F.gi;F.g.fx.burst(o.pos,40,{c:[1.3,.8,1.6],sp:11,size:.35,life:1});F.g.fx.motes?.(o.pos,3,30,[.7,1.3,.5]);F.g.sound.chime?.([523,659,784,1047],.14,80);F.snd('bronto',a.pos,1.1,.8);F.shake(.6);
  if(F.gi>=GROW.length){a.neck={yaw:0,low:1};return F.win()}if(F.gi===2)F.def.kneel(F,a,'Half the legs are free. It stumbles! Get clear!');if(F.gi===4){F.setPhase(2,'The legs are free! Now the thorns on its neck.');F.def.kneel(F,a)}else if(F.gi===7){F.setPhase(3,'One left, on its crown. It rises!');F.def.kneel(F,a)}else if(F.gi>4){F.open=0;a.neck=null;F.stun(a,1.2,1)}},
 kneel(F,a,t){F.open=0;F.stun(a,3.4,1,{do:'kneel'});a.neck={yaw:0,low:1};if(t)F.say(t);F.after(.7,()=>{if(F.stop)return;F.shake(1.2);F.snd('stomp',a.pos,2,.4);F.wave({x:a.pos.x,z:a.pos.z,r0:11,v:9,dmg:12,src:'kneel'})});F.after(3.3,()=>{a.neck=null})},
 update(F,dt){const a=F.act[0],c=a.neck;// aim the head: d.look moves it when the creature supports it
  a.nl=a.nl||V();a.ny=damp(a.ny||0,c?c.yaw:0,c?5:1.5,dt);if(a.d.k&&(c||Math.abs(a.ny)>.02))a.d.k.ny=a.ny*1.35;if(!c)a.d.look?.(a.nl.copy(F.P));else a.d.look?.(null)
  for(const o of F.g_){if(o.dead)continue;F.def.spot(F,a,o.i,o.pos);o.m.position.copy(o.pos);const on=o.i===F.gi,sh=on&&o.i>3&&!F.open;o.flash=Math.max(0,(o.flash||0)-dt*6);const p=on?1+.12*Math.sin(F.t*6):.72;o.m.scale.setScalar((o.i<4?1.05:1.2)*p*(1+o.flash*.15));const k=on?(sh?.35:1)*(1.3+.5*Math.sin(F.t*6))+o.flash*2:.12;o.m.material.color.setRGB(k*1.5+.05,k*.75+.03,k*.35+.08)}F.armor=F.gi>3?(F.open?0:1):undefined;
  const P=F.p.pos;if(!F.p.riding)for(let i=0;i<4;i++){const f=F.def.footAt(a,i),dx=P.x-f.x,dz=P.z-f.z,q=hyp(dx,dz);if(q<1.9&&q>.01){P.x=f.x+dx/q*1.9;P.z=f.z+dz/q*1.9}}},
 idle(F,a,dt){const g=(F.wa=(F.wa??0)+dt*.11),x=F.c.x+Math.sin(g)*9,z=F.c.z+Math.cos(g)*9,y=yawTo(a.pos,{x,z});const e=yawTo(a.pos,F.P);a.face(F.phase>1?e:e+1.2,F.phase>1?.55:.3,dt);if(hyp(x-a.pos.x,z-a.pos.z)>2)a.walk(y,2.4,dt);a.state('wander');if(F.phase===3&&!F.sub)F.sub=2;if((a.sT=(a.sT||0)-dt)<0){a.sT=1.1;F.snd('stomp',a.pos,.6,.5);F.shake(.1)}},
 hurt(F){F.ping(null,F.lastP);F.hint('body','It is far too big for that. Aim for the glowing thorn.');return 0},
 bow:'Free of the storm thorns, the Walking Hill hums a note so low the whole valley answers.'};

// ============================================================================================================================
// 7. THE ASH TYRANT. Rule: heat. He burns hotter with every fire he breathes; hit the head while his throat glows, and he chokes on it.
const tyrant={id:'tyrant',name:'The Ash Tyrant',title:'He who swallowed the lighthouse fire',kind:'trex',story:true,x:POI.peak.x,z:POI.peak.z+6,r:35,yaw:0,col:0xff7a3a,danger:5,phases:[.68,.34],
 hint:'Aim for the head when his throat glows. Jump the rings, watch the ground shrink, and use the old lantern stones.',tip:'When his throat is white hot, one good hit to the head makes him choke.',
 look:{time:.79,weather:[.45,.7,1],bpm:92,pat:'x.xo..x.',note:55,wave:'sawtooth',rate:.98,rise:.07},reward:{pozole:2,brisket:2,horchata:3},gap:[.55,.85,1.2],
 tbl:{
  snap:{w:4,ph:[1,2,3],d:[0,12],tell:1.05,lock:.76,turn:2.5,act:.3,rec:.95,shape:{cone:[11.5,.5]},step:2.5,dmg:24,kb:10,vul:1.25,snd:'bite',sr:.7},
  chain:{w:3,ph:[1,3],d:[0,13],tell:1.05,lock:.74,turn:2.5,act:.3,rec:.15,shape:{cone:[11,.45]},step:3,dmg:20,kb:6,vul:1,snd:'bite',sr:.75,next:(F,a,c)=>(a.ch=(a.ch||0)+1)<2?'chain2':(a.ch=0,'tail')},
  chain2:{w:0,tell:.85,lock:.7,turn:2.6,act:.3,rec:.15,shape:{cone:[11,.45]},step:3,dmg:20,kb:6,vul:1,snd:'bite',sr:.75,next:'tail'},
  tail:{w:2,d:[0,11],tell:1.15,lock:.3,turn:1,act:.4,rec:1.7,shape:{around:10},dmg:20,kb:13,vul:1.45,snd:'swing',sr:.4,go:(F,a)=>{F.g.fx.puff(a.pos,12,3);a.ch=0}},
  lunge:{w:3,d:[9,30],tell:1.3,lock:.7,turn:3,reach:22,act:.6,rec:1.3,shape:{disc:4.2},land:1,high:2.6,dmg:26,kb:11,vul:1.35,snd:'stomp',sr:.5,voice:'roar_mid',end:(F,a)=>F.phase>1&&F.wave({x:a.pos.x,z:a.pos.z,r0:4,r1:18,v:9,dmg:12,src:'lungewave'})},
  breath:{play:'roar',keep:1,w:3.4,cd:7,d:[5,40],tell:1.75,lock:.7,act:1.5,rec:1.5,turn:1.8,shape:{cone:[17,.72]},vul:1.35,mouth:1,voice:'fire',vr:.5,hint:'His throat is glowing! Hit his head!',dmg:0,go:(F,a,c)=>{F.heat=Math.min(1,F.heat+.34);c.dir=pick([-1,1])},tick:(F,a,c)=>{const y=c.yaw+lerp(-.72,.72,c.t/c.act)*c.dir;a.d.look?.(F.at(a.pos.x+Math.sin(y)*14,a.pos.z+Math.cos(y)*14,1,F.lk||(F.lk=V())));a.mouth(_b);for(let i=0;i<3;i++){const q=y+rand(-.13,.13);F.g.fx.glow?.emit?.(_b.x,_b.y-.4,_b.z,Math.sin(q)*22,-4+rand(-1,1),Math.cos(q)*22,2,.7,.18,1,.5,.62,1,.5,3)}const l=F.dist(a);if(l<17&&Math.abs(angDiff(y,yawTo(a.pos,F.P)))<.2&&!F.cover(_b,F.P))F.hit(18,a.pos,5,'breath')},end:(F,a)=>a.d.look?.(null)},
  rings:{play:'stomp',w:4,ph:[2,3],cd:8,tell:1.25,act:3.1,rec:1.4,turn:1.4,vul:1.35,voice:'roar_big',hint:'Jump each ring!',go:F=>{F.heat=Math.min(1,F.heat+.2)},beatPlay:'stomp',beats:F=>F.phase===2?[0,.85,1.7]:[0,.85,1.7,2.5],beat:(F,a)=>{F.shake(.6);F.snd('stomp',a.pos,1.3,.5);F.wave({x:a.pos.x,z:a.pos.z,r0:4,v:10,dmg:15,src:'rings'})}},
  embers:{play:'roar',w:3,ph:[2,3],cd:9,tell:1,act:2.4,rec:.8,turn:1.4,vul:1.2,voice:'roar_mid2',beats:[0,.4,.8,1.2,1.6,2],beat:(F,a,c,k)=>{for(let i=0;i<2;i++){const q=rand(TAU),r=i?rand(3,9):k%2*2,[x,z]=F.inside(F.P.x+Math.sin(q)*r,F.P.z+Math.cos(q)*r,F.r-F.safeR+.5);F.lobAt(V(x+rand(-5,5),F.y(x,z)+26,z+rand(-5,5)),x,z,1.35,{g:3,col:0xff7a20,s:.5,lum:2.4,trail:[1.6,.6,.15],b:{r:2,dmg:14,src:'embers',roof:1,snd:'fire',pc:[1.6,.6,.2]}})}}},
  clock:{w:3,ph:[2,3],cd:16,tell:1.4,act:6.5,rec:1.9,turn:.6,vul:1.5,voice:'roar_mid',vr:.6,hint:'Burning cracks turn like clock hands. Walk with them, or jump over!',start:(F,a,c)=>{c.wk=1},wind:(F,a,c,dt)=>{const l=hyp(F.c.x-a.pos.x,F.c.z-a.pos.z);if(l>.5)a.walk(yawTo(a.pos,F.c),Math.min(11,l*4),dt)},go:(F,a,c)=>{const n=F.phase===2?3:4,w=pick([-1,1])*(F.phase===2?.34:.4),o=rand(TAU);for(let i=0;i<n;i++)F.lane({x:F.c.x,z:F.c.z,a:o+i*TAU/n,len:F.r,w:.85,min:3.5,tell:1.5,act:5,dmg:14,kb:4,jump:1,src:'clock',move:(d,t,dt)=>{if(t>0)d.a+=w*dt*smooth(0,1,t)},live:(d,dt)=>{if(Math.random()<dt*20){const r=rand(4,F.r);F.g.fx.burst(F.at(d.x+Math.sin(d.a)*r,d.z+Math.cos(d.a)*r,.1,_a),2,{c:[1.8,.6,.15],sp:3,size:.3,life:.6,g:-2})}}})}},
  stormrun:{w:4,ph:[3],cd:13,tell:.8,act:1.2,rec:.05,turn:2,voice:'roar_mid2',hint:'He is hiding in the ash. Watch for the eyes!',go:(F,a)=>{a.ghost=1;a.rn=3;for(let i=0;i<14;i++)F.g.fx.puff(_a.set(a.pos.x+rand(-5,5),a.pos.y+rand(0,4),a.pos.z+rand(-5,5)),2,4,[.25,.22,.22])},tick:(F,a,c,dt)=>{const y=yawTo(a.pos,F.P);a.walk(y+1.5*(F.dist(a)<16?1.3:.7),14,dt)},next:'ashrun'},
  ashrun:{w:0,tell:1.15,lock:.66,turn:6,rec:.3,shape:{lane:[60,2.3]},dash:22,dmg:26,kb:13,vul:1,snd:'roar_mid',start:(F,a)=>{a.ghost=0;a.head(_b);F.flash(_b,[1,.4,.1],160);F.g.fx.burst(_b,10,{c:[2,.6,.1],sp:2,size:.5,life:.6,g:0})},next:(F,a)=>{if(--a.rn>0)return'ashrun';F.stun(a,2.6,1.6);return 0}},
  scorch:{w:3,ph:[1],d:[8,40],cd:8,play:'roar',tell:1.1,act:1.1,rec:1,turn:2.2,vul:1.2,mouth:1,go:F=>{F.heat=Math.min(1,F.heat+.22)},beats:[0,.26,.52,.78],beat:(F,a,c,k)=>{a.mouth(_b);const[x,z]=F.inside(F.P.x+(F.pv?.x||0)*k*.3,F.P.z+(F.pv?.z||0)*k*.3,1);F.snd('fire',_b,.9,.9);F.lobAt(_b.clone(),x,z,1.15,{col:0xff7a20,s:.42,lum:2.2,trail:[1.6,.6,.15],b:{r:2.1,dmg:15,src:'scorch',pc:[1.6,.6,.2]}})}}},
 setup(F){F.act.push(new Actor(F,'trex',{name:F.def.name,x:F.c.x,z:F.c.z-14,scale:1.35,hp:2700,yaw:0,pad:3,gap:1.6}));F.heat=.1;F.safeR=F.r;F.head=0;F.lamps=[];
  const base=geo('lbase',()=>new T.CylinderGeometry(.5,.75,1.5,8).translate(0,.75,0)),bowl=geo('lbowl',()=>new T.CylinderGeometry(.75,.4,.4,10).translate(0,1.7,0)),fl=geo('lfl',()=>new T.ConeGeometry(.32,1,8).translate(0,2.4,0));
  for(let i=0;i<3;i++){const a=i*TAU/3+.9,x=F.c.x+Math.sin(a)*14,z=F.c.z+Math.cos(a)*14,y=F.y(x,z),m=new T.Group(),fm=new T.MeshBasicMaterial({color:0x334}),f=new T.Mesh(fl,fm);m.add(shadow(new T.Mesh(base,stoneMat(F.g))),shadow(new T.Mesh(bowl,stoneMat(F.g))),f);m.position.set(x,y,z);F.prop(m);const o={x,z,y,f,fm,cd:i*4};F.lamps.push(o);F.addSolid({x,z,r:.7,top:2});F.interact({id:'lamp'+i,x,z,r:2.6,text:'Raise the First Light',hold:.7,cond:()=>!F.stop&&o.cd<=0,act:()=>F.def.flare(F,o)})}},
 flare(F,o){const a=F.act[0];o.cd=26;F.g.sound.chime?.([523,784,1047,1568],.18,90);F.at(o.x,o.z,2.4,_a);F.flash(_a,[1,.9,.6],300);F.g.fx.burst(_a,50,{c:[2,1.6,.8],sp:18,size:.35,life:1,g:0});F.g.fx.ring?.(F.at(o.x,o.z),16,.8,TEAL);if(a.ghost){a.ghost=0}if(a.air<.1){F.heat=Math.max(0,F.heat-.4);F.stun(a,3.2,1.6,{do:'kneel'});F.say('The First Light holds him still!','lantern')}},
 update(F,dt){const a=F.act[0];F.heat=Math.min(1,F.heat+dt*.012*F.phase);for(const l of F.lamps){l.cd-=dt;const k=l.cd<=0?1:.08;l.k=damp(l.k||0,k,5,dt);l.fm.color.setRGB(2*l.k+.05,1.5*l.k+.05,.7*l.k+.07);l.f.scale.set(1,.6+.5*l.k+.12*Math.sin(F.t*9+l.x),1)}
  const hot=a.cur?.A.mouth&&(a.cur.st==='tell'||a.cur.st==='act');F.hot=hot;if(!hot)F.head=Math.max(0,F.head-dt*25);if(!a.ghost){a.head(_b);if(hot||Math.random()<F.heat*dt*14){F.g.fx.burst(_b,hot?2:1,{c:hot?[2.2,1.1,.3]:[1.3,.4,.1],sp:hot?2.4:1,size:hot?.42:.2,life:.5,g:-1.5});if(hot&&Math.random()<dt*14)F.flash(_b,[1,.55,.15],70)}}
  // the burning edge: the mountain leaves less and less room
  const want=F.phase===2?lerp(F.r,19,smooth(0,45,F.t-F.pt)):F.phase===3?25:F.r;F.safeR=damp(F.safeR,want,.8,dt);if(F.safeR<F.r-.6){if(!F.zone)F.zone=F.dec.add('zone',{x:F.c.x,z:F.c.z,r:F.r+2,w:F.safeR,keep:true,src:'edge',col:0xff5a1a});F.zone.w=F.safeR;F.zone.on=true;F.zone.keep=true;const l=hyp(F.P.x-F.c.x,F.P.z-F.c.z);if(l>F.safeR+.4&&F.airOf()<.3){F.hint('edge','The edge is burning. Stay near the middle!');F.et=(F.et||0)+dt;if(F.et>.55){F.et=-.6;F.hit(8,_a.set(F.P.x+(F.P.x-F.c.x)/l,F.P.y,F.P.z+(F.P.z-F.c.z)/l),4,'edge')}}else F.et=0}
  if(F.ally)F.def.friend(F,dt)},
 friend(F,dt){const s=F.ally,a=F.act[0];if(s.wait>0){s.wait-=dt;const g=F.c,q=yawTo(g,s.pos)+dt*.12;s.pos.x=g.x+Math.sin(q)*(F.r-3);s.pos.z=g.z+Math.cos(q)*(F.r-3);s.face(yawTo(s.pos,a.pos),2,dt);s.state('stalk')}else if(!s.go){if(a.ghost||a.cur?.st==='act')return;s.go=1;F.snd('roar_mid',s.pos,1.2,.9);F.say('Old Scar is coming. Get ready!');}else{const y=yawTo(s.pos,a.pos),d=hyp(s.pos.x-a.pos.x,s.pos.z-a.pos.z);s.face(y,6,dt);s.state('charge');s.walk(y,17,dt);if(d<8.5){if(a.ghost){a.ghost=0}if(a.cur?.st!=='act'||!a.cur.A.dash){s.go=0;s.wait=17;s.state('attack');const n=a.max*.035;a.hp=Math.max(1,a.hp-n);F.log.dealt+=n;F.log.ally=(F.log.ally||0)+1;F.shake(1);F.snd('bite',a.pos,1.3,.7);F.stun(a,4.4,1.6);F.say('Old Scar holds the Tyrant! Now, Wren!')}}}s.apply(dt)},
 idle(F,a,dt){prowl(F,a,dt,{r:F.phase===1?12:10,sp:F.phase===1?4:3.4,turn:2.2})},
 hurt(F,a,n,w,i){if(a.ghost)return 0;if(F.hot&&(i.crit||w==='bomb')){F.head+=n;if(F.head>95){F.head=0;const d=a.max*.03;a.hp=Math.max(1,a.hp-d);F.log.dealt+=d;F.heat=0;a.head(_b);F.g.fx.boom?.(_b,4);F.snd('boom',_b,1,1.2);F.stun(a,3.4,1.75);F.say('He choked on his own fire!');F.log.choke=(F.log.choke||0)+1}}return n*a.vul},
 phase(F,n){const a=F.act[0];F.pt=F.t;for(const h of F.haz.slice())h.dead=1;if(a.ghost){a.ghost=0}a.ch=0;F.stun(a,1.7,.6,{do:'roar'});F.snd('roar_big',a.pos,1.4,.8);F.g.fx.boom?.(a.pos,9);
  if(n===2){F.g.ui.banner?.('Eruption','The mountain wakes');F.after(1.7,()=>!F.stop&&F.begin(a,'rings'))}
  if(n===3){F.g.ui.banner?.('Last Stand','Ash storm');if(F.g.S.flags.mercy){const s=F.ally=new Actor(F,'allo',{name:'Old Scar',x:F.c.x,z:F.c.z+F.r-3,scale:1.2,hp:9999,yaw:Math.PI,pad:0});s.d.tame=true;s.free=true;s.wait=6;s.ally=1;F.snd('roar_mid',s.pos,1.4,.85);F.after(2,()=>F.say('A roar from the smoke... Old Scar came back for you!'))}else F.after(2,()=>F.say('Use the lantern stones. The First Light still holds!','lantern'))}},
 lines:['The mountain is waking up! The edge is on fire.','Ash everywhere. Stay close to the light.'],bow:''};

export const DEFS=[gale,scar,dusk,stone,thunder,hill,tyrant];
