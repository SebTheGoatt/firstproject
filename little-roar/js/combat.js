// Gunplay: camera-true aim, recoil that you can learn, bloom, reloads, heat, bombs, nets, axe, light aim assist, block building.
import * as T from 'three';
import {V,clamp,damp,rand,pick,lerp} from './util.js';
import {WEAPONS} from './items.js';
const o=V(),d=V(),p=V(),q=V(),m=V(),r=V(),u=V(),n=V();
export class Combat{
 constructor(g){this.g=g;this.cool=0;this.bloom=0;this.rl=0;this.heat={};this.rk=V();this.recP=0;this.recY=0;this.sw=0;this.swT=0;this.bombs=[];this.nets=[];this.ads=0;this.shots=0;this.stats={...WEAPONS,...(g.W.LEGENDS||{})};
  this.bg=new T.SphereGeometry(.13,12,10);this.bm=new T.MeshStandardMaterial({color:0xd8441c,emissive:0xff5a10,emissiveIntensity:.8,roughness:.5});this.nm=new T.MeshBasicMaterial({color:0x7aa050,wireframe:true});this.ng=new T.SphereGeometry(.5,7,5).scale(1,.35,1);
  this.ghost=new T.Mesh(new T.BoxGeometry(1.01,1.01,1.01),new T.MeshBasicMaterial({color:0x9fe07a,transparent:true,opacity:.3,depthWrite:false}));this.ghost.visible=false;g.scene.add(this.ghost)}
 get id(){return this.g.S.active}get st(){return this.stats[this.id]}
 ammo(id=this.id){const w=this.stats[id],a=this.g.S.ammo;return a[id]||(a[id]={m:w.mag,r:w.mag*4})}
 aimRay(spread=0){const c=this.g.camera;c.getWorldPosition(o);c.getWorldDirection(d);if(spread){const s=spread*Math.PI/180*Math.sqrt(Math.random()),a=rand(6.283);r.set(-d.z,0,d.x).normalize();u.crossVectors(r,d);d.addScaledVector(r,Math.cos(a)*s).addScaledVector(u,Math.sin(a)*s).normalize()}const pl=this.g.player.pos;const adv=Math.max(0,(pl.x-o.x)*d.x+(pl.y+.8-o.y)*d.y+(pl.z-o.z)*d.z);o.addScaledVector(d,adv);return{o,d}}
 wall(a,b,max){// terrain, trees, rocks, blocks
  const w=this.g.world;let t=0;for(let i=0;i<160&&t<max;i++){p.copy(a).addScaledVector(b,t);const h=p.y-w.h(p.x,p.z);if(h<.02)return t;if(p.y<0&&w.h(p.x,p.z)<0)return t;if(t<140)for(const s of w.near(p.x,p.z,0)){if(s.dead||p.y>s.y+s.top)continue;const dx=p.x-s.x,dz=p.z-s.z;if(dx*dx+dz*dz<s.r*s.r*.8){this.hitSolid=s;return t}}if(w.blocks.size&&t<60&&w.blocks.has(w.bkey(Math.floor(p.x),Math.floor(p.y),Math.floor(p.z))))return t;t+=clamp(h*.45,t<140?.35:1.2,t<140?.8:14)}return max}
 fire(st,ch=1){const g=this.g,id=this.id,PW=st.power?.type,hits=new Set();let last=null,nh=0;const fx=g.W.WEAPON_FX?.[id]||{};const a=st.mag?this.ammo():null;
  if(a){if(a.m<=0){if(!this.dry){this.dry=1;g.sound.tone(180,.05,.12,'square');this.reload()}return}a.m--}else{const h=(this.heat[id]||0)+st.heat;this.heat[id]=h;if(h>=1){this.over=1.5;g.sound.play('fire',{v:.8});g.toast('Too hot! Let it cool.')}}
  this.cool=60/st.rpm;this.rl=0;this.shots++;const spread=lerp(st.spread,st.adsSpread,this.ads)+this.bloom*(1-this.ads*.7);this.bloom=Math.min(3.2,this.bloom+st.bloom);
  const wp=g.weapon;wp?.kick?.(1);(wp?.muzzle||g.player.a.hand).getWorldPosition(m);const strong=g.S.buffs.strong>0?1.3:1;let best=0,t0=0;
  for(let i=0;i<(st.pellets||1);i++){this.aimRay(spread);if(st.fan&&i){r.set(-d.z,0,d.x).normalize();d.addScaledVector(r,(i===1?-1:1)*st.fan*(1-this.ads*.6)).normalize()}const wt=this.wall(o,d,st.range);const h=g.dinos.ray(o,d,wt)||g.targetRay?.(o,d,wt);const t=h?h.t:wt;t0=t;q.copy(o).addScaledVector(d,t);
   if(st.bolt){const b=g.fx.bolt(m,n.copy(q).sub(m).normalize(),st.bolt,0);b.l=Math.min(1.5,m.distanceTo(q)/st.bolt)}else if(st.bolt===undefined&&(!st.pellets||i%2===0))g.fx.tracer(m,q,fx.tracerColor||0xffd98a,fx.tracerWidth||.02);
   if(h){const fall=st.pellets&&!st.fan?clamp(1.25-t/st.range,.25,1):clamp(1.35-t/st.range,.55,1),dmg=(st.minDmg?lerp(st.minDmg,st.dmg,ch):st.dmg)*(h.d.fireflies>g.time?1.2:1)*(h.crit?st.crit:1)*fall*strong*(h.mul??1);if(h.d.tame){continue}const was=h.d.dead;hits.add(h.d);nh++;last=h.d;h.d.hurt(dmg,{from:g.player.pos,crit:h.crit,by:'player',part:h.part,weapon:id});g.fx.impact(q,h.crit?'crit':'dino');best=Math.max(best,h.crit?2:1);if(!was&&h.d.dead)best=3;if(i<3)g.sound.play('hurt',{at:h.d.pos,v:.35,r:rand(.8,1.3)/Math.sqrt(h.d.scale||1),gap:.18})}
   else if(t<st.range-1){last=last||null;g.fx.impact(q,q.y<.1&&g.world.h(q.x,q.z)<0?'water':'ground')}}
  if(PW)this.power(st,q,last,nh,ch,t0);if(best){g.ui.hitmarker(best===3?'down':best===2?'crit':'hit');best===2?(g.sound.tone(1900,.07,.16,'triangle'),g.sound.tone(2850,.09,.08)):g.sound.tone(1250,.04,.12,'triangle');if(best===3)g.sound.chime([784,1175],.1,60)}
  g.camera.getWorldDirection(n);g.fx.muzzle(m,n,fx.muzzleColor||[1,.72,.32],st.pellets||st.scope?1.7:1);
  g.W.playShot?g.W.playShot(g.sound,id):g.sound.play(st.snd||['rifle'],{v:st.vol||.6});
  const kk=1-this.ads*.32;this.recP+=st.kick[0]*kk;this.recY+=st.kick[1]*Math.sin(this.shots*1.3)*kk*(st.auto?1:rand(-1,1));g.fx.shake=Math.max(g.fx.shake,st.kick[0]*2.4);
  if(g.dinos.alert)g.dinos.alert(g.player.pos,38);else for(const x of g.dinos.list)if(!x.tame&&!x.dead&&x.pos.distanceTo(g.player.pos)<38&&x.sp.diet==='plants'&&x.state==='graze')x.setState('alert',3)}
 reload(){const g=this.g,st=this.st;if(!st?.mag||this.rl>0)return;const a=this.ammo();if(a.m>=st.mag)return;/* the first rifle can always find a few more acorns */if(this.id==='rifle'&&a.r<st.mag)a.r=st.mag;if(a.r<=0){g.toast('Out of '+(st.ammo||'ammo')+'. Craft a refill from wood and stone.','wood');return}this.dryR=a.m<=0;this.rl=st.reload;if(!g.W.reloadCues)g.sound.play('reload',{v:.6})}
 power(st,at,tg,nh,ch,t){const g=this.g,w=st.power,k=g.S.buffs.strong>0?1.3:1,foes=(p,R,skip)=>g.dinos.list.filter(x=>!x.tame&&!x.dead&&!skip?.has(x)&&Math.hypot(x.pos.x-p.x,x.pos.z-p.z)<R+(x.sp.baseLen||5)*x.scale*.25);
  if(w.type==='tailwind'){if(nh>=w.hits){this.wind=w.time;g.fx.motes(g.player.pos,.7,12,[.5,1.2,1])}}
  else if(w.type==='chain'&&tg){const seen=new Set([tg]);let from=tg,dm=st.dmg*k;for(let i=0;i<w.hops;i++){const n=foes(from.pos,w.radius,seen).sort((a,b)=>a.pos.distanceTo(from.pos)-b.pos.distanceTo(from.pos))[0];if(!n)break;dm*=w.falloff;g.fx.tracer(from.pos.clone().setY(from.pos.y+1),n.pos.clone().setY(n.pos.y+1),0x9fc0ff,.05);n.hurt(dm,{from:g.player.pos,by:'player',weapon:this.id});g.sound.play('w_arc',{at:n.pos,v:.5});seen.add(n);from=n}}
  else if(w.type==='shockwave'&&t<st.range-.5){const c=at.clone();g.fx.ring(c,w.radius,.4,0xe8d0a0);g.fx.puff(c,8,1.4);for(const x of foes(c,w.radius,tg?new Set([tg]):null))x.hurt(st.dmg*w.splash*k,{from:c,by:'player',weapon:this.id});for(const x of foes(c,w.radius))if(!x.boss&&!x.dead)x.setState('stagger',w.stagger)}
  else if(w.type==='hearth'&&t<st.range-1){const c=at.clone();c.y=g.world.floor(c.x,c.z,c.y+1);g.fx.burst(c,24,{c:[1,.5,.12],sp:6,size:.3,life:.5});g.sound.play('w_emberhit',{at:c,v:.8});for(const x of foes(c,st.splash||3,tg?new Set([tg]):null))x.hurt(st.dmg*.5*k,{from:c,by:'player',weapon:this.id});(this.warm=this.warm||[]).push({c,t:w.time||4,r:w.radius||3,n:0});if(this.warm.length>5)this.warm.shift()}
  else if(tg&&ch>=.98&&st.charge){tg.fireflies=g.time+(w.time||6);g.fx.motes(tg.pos,1.6,26,[.7,1.1,.4]);g.mark?.('ff'+tg.id,{get x(){return tg.pos.x},get z(){return tg.pos.z},kind:'danger',label:''});setTimeout(()=>g.unmark?.('ff'+tg.id),(w.time||6)*1000)}}
 swing(){const g=this.g;if(this.sw>0||g.player.riding)return;this.sw=.42;this.chg=0;this.hitDone=0;g.sound.play('swing',{v:.5});g.player.yaw=g.cam.yaw}
 swingHit(){const g=this.g,P=g.player.pos,y=g.player.yaw,fx=Math.sin(y),fz=Math.cos(y),w=g.world;let hit=0;
  for(const x of g.dinos.list){if(x.tame||x.dead)continue;const dx=x.pos.x-P.x,dz=x.pos.z-P.z,l=Math.hypot(dx,dz),R=(x.sp.baseLen||5)*x.scale*.32;if(l<1.5+R&&(dx*fx+dz*fz)/Math.max(.1,l)>.25){x.hurt(24*(g.S.buffs.strong>0?1.3:1),{from:P,by:'player',weapon:'axe'});g.fx.impact(p.set(P.x+fx*1.1,P.y+.7,P.z+fz*1.1),'dino');g.ui.hitmarker('hit');g.sound.play('bite',{v:.7});hit=1;g.fx.shake=Math.max(g.fx.shake,.15)}}
  if(hit)return;let b=null,bd=9;for(const s of w.near(P.x,P.z)){if(s.dead)continue;const dx=s.x-P.x,dz=s.z-P.z,l=Math.hypot(dx,dz)-s.r;if(l<1.35&&(dx*fx+dz*fz)/Math.max(.1,Math.hypot(dx,dz))>.3&&l<bd){b=s;bd=l}}
  if(b)g.harvest(b)}
 throwBomb(){const g=this.g;if((g.S.inv.bomb||0)<=0){g.toast('No Boom Fruit. Craft some from stone and chile.');return}g.S.inv.bomb--;this.toss(0);g.sound.play('swing',{v:.5,r:.8})}
 throwNet(){const g=this.g;if((g.S.inv.net||0)<=0){g.toast('No nets left. Craft one from fiber.');return}g.S.inv.net--;this.toss(1);this.cool=.8;this.sw=.3;this.hitDone=1;g.sound.play('zip',{v:.6})}
 toss(net){const g=this.g;g.player.a.hand.getWorldPosition(m);this.aimRay();const b=new T.Mesh(net?this.ng:this.bg,net?this.nm:this.bm);b.position.copy(m);b.v=d.clone().multiplyScalar(net?24:17);b.v.y+=net?2.2:4;b.t=net?2:2.1;b.net=net;b.castShadow=true;g.scene.add(b);this.bombs.push(b)}
 explode(b){const g=this.g,P=b.position;g.fx.boom(P,6);g.sound.play('boom',{at:P,v:1.5,range:140});for(const x of g.dinos.list){if(x.tame||x.dead)continue;const R=(x.sp.baseLen||5)*x.scale*.3,l=x.pos.distanceTo(P)-R;if(l<6){x.hurt(95*clamp(1.15-l/6,.25,1),{from:P,by:'player',weapon:'bomb'});g.ui.hitmarker(x.dead?'down':'hit')}}const l=g.player.pos.distanceTo(P);if(l<4)g.player.hurt(22*(1-l/4)+4,P,6);for(const s of g.world.near(P.x,P.z).slice())if(Math.hypot(s.x-P.x,s.z-P.z)<4&&!s.dead)for(let i=0;i<3&&!s.dead;i++)g.harvest(s,1);g.bosses?.onBomb?.(P)}
 aimBlock(){// cell next to the surface the player looks at
  const g=this.g,w=g.world;this.aimRay();let last=null;for(let t=.4;t<6;t+=.08){p.copy(o).addScaledVector(d,t);const x=Math.floor(p.x),y=Math.floor(p.y),z=Math.floor(p.z),k=w.blocks.get(w.bkey(x,y,z));if(k)return{hit:k,cell:last};if(p.y<w.h(p.x,p.z)){return{hit:null,cell:last||[x,y,z]}}last=[x,y,z]}return{hit:null,cell:last}}
 update(dt){const g=this.g,I=g.input,P=g.player,S=g.S;this.cool-=dt;this.bloom=damp(this.bloom,0,5,dt);this.over=(this.over||0)-dt;for(const k in this.heat)this.heat[k]=Math.max(0,this.heat[k]-(this.stats[k]?.cool||.4)*dt*(this.over>0?.55:1)*(this.cool<-.15||this.over>0?1:.25));
  this.wind=Math.max(0,(this.wind||0)-dt);if(this.warm)for(let i=this.warm.length;i--;){const o=this.warm[i];o.t-=dt;if((o.n-=dt)<=0){o.n=.5;g.fx.ring(o.c,o.r,.5,0xffa040);g.fx.motes(o.c,o.r*.7,3);if(P.pos.distanceTo(o.c)<o.r&&!P.down)P.hp=Math.min(P.maxHp,P.hp+2);for(const x of g.dinos.list)if(!x.dead&&x.pos.distanceTo(o.c)<o.r+1){if(x.tame)x.hp=Math.min(x.maxHp,x.hp+6);else if(!x.boss)x.netted=Math.max(x.netted||0,.8)}}if(o.t<=0)this.warm.splice(i,1)}
  const st=this.st,gun=!!st,can=!g.busy&&!P.down&&!P.swim&&!(P.roll>0)&&!P.glide;
  const wantAds=can&&gun&&I.aim&&this.sw<=0;this.ads=damp(this.ads,wantAds?1:0,wantAds?13:10,dt);if(!I.fire)this.dry=0;
  if(this.rl>0){const a0=1-this.rl/st.reload;this.rl-=dt;g.W.reloadCues?.(g.sound,this.id,a0,1-this.rl/st.reload,undefined,this.dryR);if(this.rl<=0){const a=this.ammo(),k=Math.min(st.mag-a.m,a.r);a.m+=k;a.r-=k;this.dry=0;g.sound.tone(700,.04,.1,'square')}}
  if(can){
   if(I.hit('reload'))this.reload();if(I.hit('melee'))this.swing();if(I.hit('bomb'))this.throwBomb();
   const press=I.hit('fire');
   if(gun&&st.charge){const a=this.ammo();if(I.fire&&a.m>0&&this.cool<=0&&this.rl<=0){if(!this.chg)g.sound.play('w_draw',{v:.5});const c=this.chg||0;this.chg=Math.min(1,c+dt/st.charge+1e-4);if(c<1&&this.chg>=1)g.sound.play('w_ready',{v:.4})}else if(this.chg>0){const c=this.chg;this.chg=0;this.fire(st,c)}if(a.m<=0&&this.rl<=0&&this.cool<=0)this.reload()}
   else if(gun){this.chg=0;if((st.auto?I.fire||press:press)&&this.cool<=0&&this.sw<=0&&!(this.over>0)){if(this.rl>0&&this.ammo().m>0)this.rl=0;if(this.rl<=0)this.fire(st)}}
   else if(S.active==='axe'){if(I.fire)this.swing()}
   else if(S.active==='net'){if(press&&this.cool<=0)this.throwNet()}
   else if(S.active==='hammer'){const b=this.aimBlock();const type=(S.inv.blockw||0)>0?'blockw':'blocks';this.ghost.visible=!!b.cell;if(b.cell)this.ghost.position.set(b.cell[0]+.5,b.cell[1]+.5,b.cell[2]+.5);
     if(I.fire&&this.cool<=0&&b.cell){this.cool=.2;const[x,y,z]=b.cell;if(Math.abs(x+.5-P.pos.x)<.8&&Math.abs(z+.5-P.pos.z)<.8&&y<P.pos.y+1&&y+1>P.pos.y+.1){}else if((S.inv[type]||0)>0){if(g.world.addBlock(x,y,z,type==='blockw'?'wood':'stone')){S.inv[type]--;g.sound.play('block',{v:.7});this.sw=.18;this.hitDone=1;g.ev('build',type,1)}}else if(press)g.toast('No blocks. Craft some from wood or stone.','blockw')}
     if(I.hit('aim')&&b.hit){g.world.delBlock(b.hit);S.inv[b.hit.t==='wood'?'blockw':'blocks']=(S.inv[b.hit.t==='wood'?'blockw':'blocks']||0)+1;g.sound.play('wood',{v:.7})}}
  }
  if(S.active!=='hammer'||!can)this.ghost.visible=false;
  if(this.sw>0){this.sw-=dt;if(!this.hitDone&&this.sw<.24){this.hitDone=1;this.swingHit()}}
  for(let i=this.bombs.length;i--;){const b=this.bombs[i];b.t-=dt;b.v.y-=(b.net?9:15)*dt;b.position.addScaledVector(b.v,dt);b.rotation.x+=dt*8;const h=g.world.floor(b.position.x,b.position.z,b.position.y+.4)+.13;let done=b.t<=0;
   if(b.net){for(const x of g.dinos.list){if(x.tame||x.dead)continue;const R=(x.sp.baseLen||5)*x.scale*.34;if(b.position.distanceTo(q.set(x.pos.x,x.pos.y+R*.6,x.pos.z))<R+.5){const small=R<1.9;x.netted=small?9:4;if(!x.wild&&small&&!x.boss)x.setState('down',9);g.fx.puff(x.pos,6,1.2,[.4,.5,.25]);g.sound.play('zip',{at:x.pos});g.toast(x.wild?`This ${x.sp.name} will never be tamed!`:small?'Caught! Feed it now.':'Slowed down!','net');done=true;break}}if(b.position.y<h)done=true}
   else if(b.position.y<h){b.position.y=h;b.v.y*=-.42;b.v.x*=.7;b.v.z*=.7}
   if(done){if(!b.net)this.explode(b);g.scene.remove(b);this.bombs.splice(i,1)}}
  // recoil: quick kick, smooth partial recovery
  const a=Math.min(1,dt*22),dp=this.recP*a,dy=this.recY*a;g.cam.pitch+=dp;g.cam.yaw+=dy;this.recP-=dp;this.recY-=dy;this.back=(this.back||0)+dp*.62;if(!I.fire||this.cool<-.12){const b=this.back*Math.min(1,dt*7);g.cam.pitch-=b;this.back-=b}
  // aim assist (touch and gamepad): slow down near a target and drift with it
  this.assist=1;if(can&&gun&&g.S.set.assist&&I.dev!=='kb'){const c=g.camera;c.getWorldDirection(d);let bA=.16,bx=null;for(const x of g.dinos.list){if(x.tame||x.dead)continue;const l=x.pos.distanceTo(P.pos);if(l>70)continue;q.set(x.pos.x,x.pos.y+(x.sp.baseLen||5)*x.scale*.2,x.pos.z).sub(c.position);const s=q.length();const an=Math.acos(clamp(q.dot(d)/s,-1,1))-Math.atan(1/s);if(an<bA){bA=an;bx=r.copy(q)}}if(bx){this.assist=.5;if(I.fire||I.aim){const ty=Math.atan2(bx.x,bx.z);let dy=((ty-g.cam.yaw+Math.PI*3)%(Math.PI*2))-Math.PI;g.cam.yaw+=clamp(dy,-1,1)*Math.min(1,dt*2.2)}}}}
}
