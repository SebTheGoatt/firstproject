// Cutscene director: letterbox, authored camera moves, always skippable.
import * as T from 'three';
import {V,lerp,smooth,clamp,rand,pick} from './util.js';
import {SCENES,SPEAKER,LAST,REST,TAME,YUM} from './script.js';
import {WHO} from './story.js';
const e=t=>t*t*(3-2*t);
export class Cine{
 constructor(g){this.g=g;this.on=false;this.pos=V();this.look=V();this.fov=45;this.skip=false}
 async begin(){this.on=true;this.skip=false;const u=this.g.ui;u.letterbox(true);this.g.releaseInput?.()}
 lines(cap){if(Array.isArray(cap))return cap;const L=[[SPEAKER[cap]||'narr',cap]],F=this.g.S.flags,H=F.heard||(F.heard={}),id=cap.slice(0,24);/* the long version once; after that only the first line */if(SCENES[cap]&&!H[id]){H[id]=1;L.push(...SCENES[cap])}return L}
 show([who,text]){this.g.ui.caption((who==='narr'||text[0]==='"'?'':(WHO[who]?.name||who)+': ')+text);this.g.voice?.say(who,text);this.mouth(who==='wren'?this.g.player.s:who==='mom'?this.momS:null)}
 mouth(s){const g=this.g;if(g.talker)g.talker.talk=0;g.talker=s&&g.voice?.on?s:null}
 warm(keys){for(const k of keys)this.g.voice?.warm([[SPEAKER[k]||'narr',k],...SCENES[k]])}
 end(){this.on=false;this.fn=null;this.q=null;this.mouth(null);this.g.voice?.stop();const u=this.g.ui;u.letterbox(false);u.caption('');this.g.camSnap=.0}
 shot(dur,fn,cap){if(this.skip)return Promise.resolve();this.q=null;if(cap){const v=this.g.voice,L=this.lines(cap);let t=.15;this.q=L.map(l=>{const o={l,t};t+=(v?.dur(...l)||Math.max(1.6,l[1].length*.055))+.4;return o});if(L.length>1||v?.has(...L[0]))dur=Math.max(dur,t);else this.show(this.q.shift().l);v?.warm(L)}else if(cap==='')this.g.ui.caption('');return new Promise(r=>{this.t=0;this.dur=dur;this.fn=fn;this.res=r;fn(0,this)})}
 tick(dt){if(!this.fn)return;this.t+=dt;const k=clamp(this.t/this.dur),v=this.g.voice;if(this.q?.length&&this.t>=this.q[0].t&&!v?.on)this.show(this.q.shift().l);this.fn(k,this,this.t);if(this.skip)v?.stop();if((k>=1&&!this.q?.length&&!v?.on)||this.skip){const r=this.res;this.res=null;if(r)r()}}
 orbit(c,r0,r1,a0,a1,h0,h1,ly=0,fov=42){return k=>{const q=e(k),a=lerp(a0,a1,q),r=lerp(r0,r1,q);this.pos.set(c.x+Math.sin(a)*r,c.y+lerp(h0,h1,q),c.z+Math.cos(a)*r);const gy=this.g.world.h(this.pos.x,this.pos.z)+.25;if(this.pos.y<gy)this.pos.y=gy;this.look.set(c.x,c.y+ly,c.z);this.fov=fov}}
 dolly(a,b,la,lb,fov=42,fov2=fov){return k=>{const q=e(k);this.pos.lerpVectors(a,b,q);const gy=this.g.world.h(this.pos.x,this.pos.z)+.3;if(this.pos.y<gy)this.pos.y=gy;this.look.lerpVectors(la,lb,q);this.fov=lerp(fov,fov2,q)}}
 // --- scenes -----------------------------------------------------------------------------------------------------
 async intro(){const g=this.g,w=g.world;await this.begin();this.warm(Object.keys(SCENES).slice(0,3));const T0=w.time;w.time=.245;g.sound.play_music('title');
  const c=V(0,150,-450);await this.shot(7,k=>{this.dolly(V(260,120,-40),V(120,150,-190),c,V(0,160,-450),50)(k);w.time=.235+.02*k},'Long ago, a light on Cinderpeak guided every ship home.');
  await this.shot(6,k=>{this.dolly(V(-20,26,240),V(30,20,330),V(75,14,185),V(75,13,185),44)(k);w.time=.255+.015*k},'Then came the great storm. The light went out, and one ship did not return.');
  const p=g.player.pos,b=g.spots.bram;await this.shot(6.5,k=>{this.dolly(V(p.x+9,p.y+5,p.z+12),V(p.x+2.2,p.y+1.2,p.z+3.4),V(p.x,p.y+1,p.z),V(p.x,p.y+.8,p.z),40)(k);w.time=.27+.02*k},'This is the story of the smallest explorer who went to light it again.');
  w.time=Math.max(T0,.3);this.end();g.sound.play_music('explore')}
 async eat(id,F){const g=this.g,p=g.player,c=p.pos,a=p.yaw;await this.begin();const f=g.C.makeFood(id);const drink=F.kind==='drink';p.a.setFood?.(f);p.pose=drink?'drink':'eat';const h=V(c.x,c.y+.62,c.z);
  g.sound.play(drink?'drink':'munch',{v:.9});let n=0;const chew=(k,o,t)=>{if(t>n*.75+.5){n++;g.sound.play(drink?'drink':n%2?'munch':'eat',{v:.7});if(['pozole','menudo','brisket','tacos'].includes(id))for(let i=0;i<3;i++)g.fx.dust.emit(c.x+Math.sin(a)*.35,c.y+.62,c.z+Math.cos(a)*.35,rand(-.1,.1),.45,rand(-.1,.1),1,1,1,.14,.16,1.3,-.2,.5,1.5)}};
  const near=this.orbit(h,1.25,1.0,a+.75,a+.35,.12,.18,.02,38);await this.shot(2.4,(k,o,t)=>{near(k);chew(k,o,t)},F.name);
  const o2=this.orbit(h,1.9,2.3,a-.7,a-.25,.35,.5,-.05,40);await this.shot(2.3,(k,o,t)=>{o2(k);chew(k,o,t+2.4)},'');
  p.pose='cheer';g.fx.hearts(h,10);g.sound.play(rand()<.4?'burp':'happy',{v:.6});await this.shot(1.1,o2,pick(YUM));p.a.setFood?.(null);p.pose=null;this.end()}
 async rest(f){const g=this.g,p=g.player,w=g.world,c=V(f.x,w.h(f.x,f.z),f.z);await this.begin();const a=Math.atan2(p.pos.x-f.x,p.pos.z-f.z);p.pos.set(f.x+Math.sin(a)*1.9,0,f.z+Math.cos(a)*1.9);p.pos.y=w.h(p.pos.x,p.pos.z);p.yaw=a+Math.PI;p.pose='sit';
  g.gatherFriends(c,4.6);const o1=this.orbit(V(c.x,c.y+.5,c.z),3.6,3,a+.9,a+.5,.7,.6,.15,42);const F=g.S.flags;await this.shot(3,o1,REST[F.rests=((F.rests??-1)+1)%REST.length]);
  p.pose='sleep';const T0=w.time,T1=T0<.27?.285:1.285;const o2=this.orbit(V(c.x,c.y+.5,c.z),3.4,7.5,a+.5,a+1.7,.9,2.6,.4,46);g.sound.play('snore',{v:.6});let n=0;
  await this.shot(7,(k,o,t)=>{o2(k);w.time=lerp(T0,T1,smooth(.05,.95,k))%1;if(t>n*2.3+2.2){n++;g.sound.play('snore',{v:.5})}},'');w.time=T1%1;
  p.pose='cheer';g.sound.play('happy',{v:.6});await this.shot(1.8,this.orbit(V(p.pos.x,p.pos.y+.6,p.pos.z),2.4,1.8,p.yaw+.5,p.yaw+.2,.4,.3,0,40),'Good morning, Wren.');p.pose=null;this.end()}
 async tame(d){const g=this.g,p=g.player,w=g.world;await this.begin();d.freeze=true;const h=V();d.head(h);const L=(d.sp.baseLen||5)*d.scale;const f=V(Math.sin(d.yaw),0,Math.cos(d.yaw)),reach=L*.5+.75;
  p.pos.set(d.pos.x+f.x*reach,0,d.pos.z+f.z*reach);p.pos.y=w.floor(p.pos.x,p.pos.z,999);p.yaw=d.yaw+Math.PI;p.pose='pet';const m=V();const e1=V();const upd=()=>{e1.set(p.pos.x,p.pos.y+.55,p.pos.z);d.look?.(e1);d.head(h);m.set((h.x+p.pos.x)/2,Math.min(h.y,p.pos.y+1.6)*.5+p.pos.y*.5+.35,(h.z+p.pos.z)/2)};upd();
  const s=clamp(L*.32,1.2,3.6);g.sound.play_music('sad');const o1=()=>this.orbit(m,s*1.5+1,s+1,d.yaw+1.9,d.yaw+1.45,.5,.35,.1,40);
  await this.shot(3,k=>{upd();o1()(k)},pick(TAME));
  g.fx.hearts(p.pos,16);g.sound.chime();g.sound.play(d.voice||'herb2',{at:d.pos,v:.8});
  await this.shot(3,k=>{upd();this.orbit(m,s+2.4,s*1.6+3.2,d.yaw+1.1,d.yaw+.3,.6,1.8,.3,44)(k)},`${d.name} the ${d.sp.name} is your friend!`);
  g.fx.hearts(m,22);p.pose='cheer';g.sound.play('kid',{v:.8});await this.shot(1.5,k=>{upd();this.orbit(m,s*1.6+3.2,s*1.6+3.8,d.yaw+.3,d.yaw+.1,1.8,2.1,.3,44)(k)},null);d.look?.(null);p.pose=null;d.freeze=false;this.end();g.sound.play_music('explore')}
 async bossIntro(d,title,sub){const g=this.g;await this.begin();d.freeze=true;g.sound.play_music('battle');const h=V();d.head(h);const f=V(Math.sin(d.yaw),0,Math.cos(d.yaw)),L=d.sp.baseLen*d.scale;
  await this.shot(2.2,this.orbit(V(d.pos.x,d.pos.y+1,d.pos.z),L*1.1,L*.95,d.yaw+.9,d.yaw+.5,1,1.2,L*.12,48),'');d.roar?.();g.sound.play('roar_big',{v:1.2});g.fx.shake=1.2;g.ui.banner(title,sub);
  await this.shot(3.2,k=>{d.head(h);this.orbit(h,L*.42+2,L*.34+1.6,d.yaw+.45,d.yaw+.2,-.6,-.3,0,46)(k);g.fx.shake=Math.max(g.fx.shake,.5*(1-k))},'');d.freeze=false;this.end()}
 async gate(gp,x,z,yaw){const g=this.g,y=g.world.h(x,z);await this.begin();const c=V(x,y+2.4,z);let s=0;await this.shot(5,(k,o,t)=>{this.orbit(c,13,9,yaw+.6,yaw-.3,1,.2,0,46)(k);gp.userData.open?.(smooth(.15,.85,k));if(t>s){s+=.32;g.sound.play('gear',{v:.7,r:.8+k*.5});g.fx.puff(V(x+rand(-3,3),y+.4,z+rand(-3,3)),1,1)}},'Click... clack... the old gate remembers how to turn.');g.sound.chime();this.end()}
 async ending(bc){const g=this.g,w=g.world,p=g.player,y=bc.y;await this.begin();this.warm(Object.keys(SCENES).filter(k=>/First Light|far beyond|saw your/.test(k)));g.sound.play_music('title');p.pose='hold';const top=V(bc.x,y+5,bc.z);w.weatherTarget=0;
  await this.shot(5,k=>{this.orbit(V(p.pos.x,p.pos.y+.9,p.pos.z),2.2,3.4,p.yaw+.7,p.yaw+.2,.4,.9,.3,42)(k);bc.g.userData.lit?.(smooth(.45,1,k));if(k>.5&&Math.random()<.5)g.fx.motes(top,1.5,2)},'The First Light remembered how to shine.');
  w.time=.235;const sh=g.C.makeProp('skyship');g.scene.add(sh);g.ship=sh;const a=V(-420,250,-760),b=V(bc.x-26,y+17,bc.z-20);
  await this.shot(8,k=>{sh.position.lerpVectors(a,b,e(k));sh.rotation.y=Math.atan2(b.x-a.x,b.z-a.z);w.time=.235+.05*k;this.pos.set(bc.x+16,y+3.5,bc.z+22);this.look.copy(sh.position).lerp(top,.25*(1-k));this.fov=lerp(48,38,k)},'And far beyond the clouds, someone saw it.');
  const m=g.C.makeMom(g.A);m.root.position.set(p.pos.x-1.1,w.h(p.pos.x-1.1,p.pos.z-.8),p.pos.z-.8);m.root.rotation.y=Math.atan2(1.1,.8);g.scene.add(m.root);this.momS={speed:0,talk:0,happy:1,pose:'sit'};g.extra.push({a:m,s:this.momS});p.pose='cheer';p.yaw=Math.atan2(-1.1,-.8);
  const mid=V(p.pos.x-.5,p.pos.y+.75,p.pos.z-.4);await this.shot(5.5,this.orbit(mid,3.6,2.5,1.9,1.2,.5,.3,0,40),'"I saw your light, my little roar. I followed it all the way home."');
  await this.shot(6,k=>{this.orbit(mid,4,30,1.2,2.6,1,12,1,46)(k)},[['narr',g.S.flags.mercy?'Even Old Scar lifted his head to watch the sunrise.':'The mountain was quiet, and the morning was new.'],...LAST]);p.pose=null;this.end()}
}
// a scene that fails must never leave the hero frozen: put everything back and carry on
for(const k of['intro','eat','rest','tame','bossIntro','gate','ending']){const f=Cine.prototype[k];Cine.prototype[k]=async function(...a){try{return await f.apply(this,a)}catch(err){console.error('scene',k,err);const p=this.g.player;p.pose=null;p.a.setFood?.(null);for(const x of a)if(x?.freeze)x.freeze=false;this.end()}}}
