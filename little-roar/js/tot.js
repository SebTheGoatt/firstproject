// Little Explorer: the whole game for the smallest hands (about 2 to 4). Touch where to go, one big button that always does something nice.
// Nothing can hurt Wren, nobody fights, nothing is lost, deep water and far places gently turn her around.
import {V,clamp,damp,dampAng,rand,pick} from './util.js';
import * as L from './lessons.js';
export const HOME={x:24,z:455,r:88},KINDS=['trike','stego','bronto','anky'];
const v=V(),d=V(),hyp=Math.hypot;
export class Tot{
 constructor(g){this.g=g;this.to=null;this.aim=null;this.ptr=null;this.idle=0;this.sideT=0;this.still=0;this.flip=1;this.good=null;this.cd=4;this.btn='roar';this.bt=0;this.hinted=0;this.look=6}
 // --- touch: a tap walks there, a held finger leads the way ------------------------------------------------------------------
 down(id,x,y){this.ptr={id,x,y,t:0,moved:0};this.idle=0;const r=this.ray(x,y),g=this.g;let best=1.5;this.aim=null;
  for(const b of g.learn.b){if(b.dead)continue;const q=this.off(r,b.x,b.y,b.z);if(q<best){best=q;this.aim=b}}
  if(!this.aim)for(const o of g.dinos.list){if(o.dead||o===g.player.riding)continue;const L=(o.sp.baseLen||5)*o.scale,q=this.off(r,o.pos.x,o.pos.y+L*.2,o.pos.z)-L*.28;if(q<.8){this.aim=o;break}}
  this.set(r);if(this.to)g.fx.ring?.(v.set(this.to.x,g.world.h(this.to.x,this.to.z)+.05,this.to.z).clone(),.7,.45,0xffe08a)}
 drag(id,x,y){const p=this.ptr;if(p?.id!==id)return;p.moved+=hyp(x-p.x,y-p.y);p.x=x;p.y=y}
 up(id){if(this.ptr?.id===id)this.ptr=null}
 ray(x,y){const c=this.g.camera;return d.set(x/innerWidth*2-1,1-y/innerHeight*2,.5).unproject(c).sub(c.position).normalize().clone()}
 off(r,x,y,z){v.set(x,y,z).sub(this.g.camera.position);const t=v.dot(r);return t<0?99:Math.sqrt(Math.max(0,v.lengthSq()-t*t))}
 set(r){if(this.aim){this.to=this.aim.pos||this.aim;return}const g=this.g,c=g.camera.position,w=g.world;for(let t=1;t<45;t+=.5){const x=c.x+r.x*t,y=c.y+r.y*t,z=c.z+r.z*t;if(y<=Math.max(0,w.h(x,z))){this.to={x,z};return}}const l=hyp(r.x,r.z)||1,P=g.player.pos;this.to={x:P.x+r.x/l*14,z:P.z+r.z/l*14}}
 stop(){this.to=this.aim=null;this.still=0;this.sideT=0}
 bad(x,z){return this.g.world.h(x,z)<-.3||hyp(x-HOME.x,z-HOME.z)>HOME.r}
 // --- every frame, before the player moves -------------------------------------------------------------------------------------
 tick(dt){const g=this.g,I=g.input,p=g.player,P=p.pos,m=I.move;I.lx=I.ly=0;I.run=I.fire=I.aim=I.jump=false;p.hp=p.maxHp;p.stam=100;g.world.time=.42;g.world.weatherTarget=0;
  const press=['jump','interact','dodge','reload','melee','heal','bomb','fire','whistle','crouch','pray'].reduce((a,k)=>I.hit(k)||a,false)||this.pressed;this.pressed=false;for(const k of['bag','map','journal','swap','lantern','aim'])I.hit(k);
  if(g.busy){m.x=m.y=0;return}
  if(press)this.act();
  if(hyp(m.x,m.y)>.15){this.stop();this.ptr=null;this.idle=0}
  else{const q=this.ptr;if(q){q.t+=dt;if(q.t>.4&&(q.moved>14||!this.aim)){this.aim=null;this.set(this.ray(q.x,q.y))}}
   if(this.aim?.dead)this.stop();
   if(this.to){this.idle=0;const dx=this.to.x-P.x,dz=this.to.z-P.z,l=hyp(dx,dz),A=this.aim,near=A?.sp?(A.sp.baseLen||5)*A.scale*.35+1.1:A?.35:.45;if(l<near)this.stop();else{let a=Math.atan2(dx,dz);
     // walking into something: go around it, and give up kindly after a few tries
     const moved=this.last?hyp(P.x-this.last.x,P.z-this.last.z):1;this.still=moved<1.1*dt?this.still+dt:Math.max(0,this.still-dt*.5);if(this.still>.35&&this.sideT<=0){this.sideT=.9;this.flip*=-1;this.tries=(this.tries||0)+1;this.still=0;if(this.tries>5){this.tries=0;this.stop()}}
     if(this.sideT>0){this.sideT-=dt;a+=this.flip*1.25}else if(moved>2*dt)this.tries=Math.max(0,(this.tries||0)-dt);
     const c=g.cam.yaw,s=Math.min(1,l/1.2+.25),x=Math.sin(a)*s,z=Math.cos(a)*s;m.x=-x*Math.cos(c)+z*Math.sin(c);m.y=x*Math.sin(c)+z*Math.cos(c)}}}
  this.last={x:P.x,z:P.z};
  // the camera turns by itself: toward the way she walks, except when she comes toward us
  const b=p.riding?p.riding.yaw:p.yaw,mv=hyp(m.x,m.y);if(mv>.1&&m.y>-.45)g.cam.yaw=dampAng(g.cam.yaw,b,p.riding?1.6:1.25,dt);g.cam.pitch=damp(g.cam.pitch,-.2,3,dt);
  this.world(dt,press)}
 /** after the move: back to the last good step when it leads into deep water or too far away */
 fence(){const g=this.g,o=g.player.riding,P=o?o.pos:g.player.pos;if(this.bad(P.x,P.z)){const q=this.good||HOME;P.x=q.x;P.z=q.z;g.player.vel.set(0,0,0);if(this.to&&!this.ptr)this.stop();if((this.edge||0)<g.time&&g.learn.quiet&&!g.learn.h){this.edge=g.time+14;g.learn.say(L.TOT.edge)}}else if(!this.good||hyp(P.x-this.good.x,P.z-this.good.z)>.6)this.good={x:P.x,z:P.z}}
 world(dt,press){const g=this.g,P=g.player.pos,q=g.learn;this.idle=press?0:this.idle+dt;this.bt-=dt;
  // berries jump into the backpack
  for(const n of g.nodes)if(n.t<=0&&Math.abs(n.x-P.x)<1.1&&Math.abs(n.z-P.z)<1.1)g.pickNode(n);
  // walking up to a dinosaur makes a friend
  let near=null,nd=1e9,wild=null,wd=1e9;for(const o of g.dinos.list){if(o.dead||o===g.player.riding)continue;const L=(o.sp.baseLen||5)*o.scale,l=hyp(o.pos.x-P.x,o.pos.z-P.z)-L*.4;if(o.tame){if(l<2.2&&l<nd){nd=l;near=o}}else if(l<wd&&!(o.rest>g.time)){wd=l;wild=o}}
  if(wild&&wd<1.5&&!g.player.riding&&!q.h&&q.quiet&&!this.making)this.meet(wild);
  if(!q.h&&wild&&wd<24&&wd>3&&q.quiet&&(this.look-=dt)<0){this.look=50;q.cd=Math.max(q.cd,9);q.say(L.TOT.look)}
  this.near=near;this.btn=g.player.riding?'down':near?(near.sp.ride&&!near.baby&&near.scale>.6?'ride':'hug'):'roar';g.ui.totButton(this.btn);
  if(this.idle>18&&q.quiet&&!q.h){this.idle=0;q.say(L.TOT.touch)}
  // Pip runs to the right answer when it takes a while
  const h=q.h;if(h&&!h.done&&!h.count&&(h.t>9||h.miss)){const b=q.b.find(b=>!b.dead&&b.id===h.id);if(b){g.pipPoint={x:b.x,z:b.z};this.pointed=1}}else if(this.pointed){g.pipPoint=null;this.pointed=0}
  if((this.cd-=dt)<=0){this.cd=3;this.fill()}}
 /** the one big button */
 act(){if(this.bt>0)return;this.bt=.5;const g=this.g,p=g.player,o=this.near;if(p.riding){g.dismount();return}
  if(this.btn==='ride'&&o){this.stop();g.mount(o);if(g.learn.quiet)g.learn.say(L.TOT.ride);return}
  if(this.btn==='hug'&&o){g.fx.hearts(v.copy(o.pos).setY(o.pos.y+.9),9);g.sound.play('happy',{v:.5});p.yaw=Math.atan2(o.pos.x-p.pos.x,o.pos.z-p.pos.z);return}
  if(p.grounded){p.vel.y=4.2;p.grounded=false;p.air=1}g.fx.motes(p.pos,.8,10,[1,.8,.4]);if(!g.learn.h&&g.learn.quiet)g.voice.say(...L.TOT.roar);else g.sound.play('kid',{v:.4,r:1.1});
  setTimeout(()=>{for(const x of g.dinos.list)if(!x.dead&&x.pos.distanceTo(p.pos)<30){g.sound.play(x.voice||'herb2',{at:x.pos,v:.45,r:1.3});break}},600)}
 async meet(o){const g=this.g;this.making=true;this.stop();try{o.name=o.name||pick(['Clover','Pepper','Mango','Biscuit','Taquito','Sunny','Peaches','Churro']);await g.cine.tame(o);g.makeTame(o,o.name);const j=g.S.dex=g.S.dex||{};(j[o.kind]=j[o.kind]||{seen:1}).tamed=(j[o.kind].tamed||0)+1;g.learn.party(v.copy(o.pos).setY(o.pos.y+1).clone());
   if(await g.learn.say(L.TOT.friend))await g.learn.say(L.yes('l:'+L.SPECIES_NAME[o.kind][0]));
   const fr=g.dinos.list.filter(x=>x.tame&&!x.dead);if(fr.length>4){const x=fr.find(x=>x!==o&&x!==g.player.riding);x.tame=false;x.keep=false;x.rest=g.time+120;x.setState('wander')}g.save()}finally{this.making=false;g.learn.cd=Math.max(g.learn.cd,5)}}
 /** keeps a few gentle dinosaurs around: most are babies, one is big enough to ride */
 fill(){const g=this.g,P=g.player.pos,list=g.dinos.list.filter(x=>!x.dead&&!x.boss),wild=list.filter(x=>!x.tame);for(const x of[...wild])if(hyp(x.pos.x-P.x,x.pos.z-P.z)>75||this.bad(x.pos.x,x.pos.z)){g.dinos.remove(x);wild.splice(wild.indexOf(x),1)}
  if(wild.length>=3)return;const big=!list.some(x=>!x.baby);for(let i=0;i<14;i++){const a=rand(6.28),l=rand(18,34),x=P.x+Math.sin(a)*l,z=P.z+Math.cos(a)*l;if(hyp(x-HOME.x,z-HOME.z)>HOME.r-8||g.world.h(x,z)<.8||g.learn.spot(x,z)==null)continue;const have=list.map(x=>x.kind),k=big?'trike':KINDS.find(k=>!have.includes(k))||pick(KINDS);
   const o=g.dinos.spawn(k,{x,z,scale:big?.72:k==='bronto'?.2:.36,baby:!big});o.temper='gentle';o.wild=false;o.keep=true;return}}
}
