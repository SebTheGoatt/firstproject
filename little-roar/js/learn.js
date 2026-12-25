// Learning through play: hear it, see it, use it, remember it, get rewarded.
// Each letter, number and color sits in a memory box 0..5. A right first try moves it up and it comes back later and later;
// a miss brings it back soon. Nothing is ever taken away for a wrong answer.
import * as T from 'three';
import {clamp,rand,pick} from './util.js';
import * as L from './lessons.js';
const KEEP_KEY='little-roar-learning';
/** what a child learned outlives 'New game'; everything is due for a friendly review then */
const kept=()=>{try{const d=JSON.parse(localStorage.getItem(KEEP_KEY))||{};for(const k in d.i||{})d.i[k].due=0;return d}catch(e){return{}}};
const GAP=[20,45,150,480,1500,3600],LIVE=3,V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),wait=ms=>new Promise(r=>setTimeout(r,ms)),mix=a=>{for(let i=a.length;i-->1;){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
export const stars=b=>b>=5?3:b>=3?2:b>=1?1:0;
export class Learn{
 constructor(g){this.g=g;this.b=[];this.cd=14;this.turn=0;this.sayN=0;const m=this.warm=this.bubble('l:A');m.position.set(20,11,455);g.scene.add(m)}
 get D(){const S=this.g.S;if(this.seenS!==S){/* both games share one learning book: the newest copy wins */this.seenS=S;const k=kept();if((k.at||0)>(S.learn?.at||0))S.learn=k}const d=S.learn||(S.learn=kept());d.i=d.i||{};d.right=d.right||0;d.name=d.name||'';return d}
 box(id){return this.D.i[id]?.b||0}
 // --- which item is next -------------------------------------------------------------------------------------------------
 order(k){if(this.g.tot&&k!=='l'){/* the smallest ones start with four colors and counting to 3 */const o=L.ORDER[k],n=k==='c'?4:3,all=m=>o.slice(0,m).every(x=>this.box(k+':'+x)>=3);return o.slice(0,all(n)?all(n+3)?10:n+3:n)}if(k!=='l')return L.ORDER[k];return[...new Set([...this.D.name.toUpperCase().normalize('NFD').replace(/[^A-Z]/g,''),...L.ORDER.l])]}
 next(k){const now=this.g.S.played,I=this.D.i,all=this.order(k).map(v=>k+':'+v).filter(id=>id!==this.lastId?.[k]),met=all.filter(id=>I[id]),due=met.filter(id=>I[id].due<=now).sort((a,b)=>I[a].due-I[b].due);
  const id=due[0]||(met.filter(i=>I[i].b<2).length<(this.g.tot?2:LIVE)&&all.find(i=>!I[i]))||met.sort((a,b)=>I[a].due-I[b].due)[0]||all[0];(this.lastId||(this.lastId={}))[k]=id;return id}
 others(id,n){const[k,v]=L.split(id),b=this.box(id),ok=x=>b>=3||!L.ALIKE.some(a=>a.includes(v)&&a.includes(x)),pool=(this.g.tot?this.order(k):L.ORDER[k]).filter(x=>x!==v);const met=x=>this.D.i[k+':'+x]?0:1;
  return mix(pool.filter(ok)).sort((a,c)=>met(a)-met(c)).slice(0,Math.max(n+1,4)).sort(()=>Math.random()-.5).slice(0,n).map(x=>k+':'+x)}
 choices(id){if(this.g.tot)return this.box(id)<4?1:2;return this.box(id)<1?1:this.box(id)<3?2:3}
 /** remember how it went; first=true when the first try was right */
 mark(id,first){const d=this.D,I=d.i,o=I[id]||(I[id]={b:0,due:0,ok:0,no:0}),was=stars(o.b),kept=first&&o.b>=2&&o.due<=this.g.S.played;if(first){o.b=Math.min(5,o.b+1);o.ok++;d.right++}else{o.b=Math.max(0,o.b-1);o.no++}
  o.due=this.g.S.played+GAP[o.b]*rand(.9,1.15);const up=stars(o.b)>was&&stars(o.b)>1;return{kept,up,box:o.b}}
 /** called on every save */
 store(){const d=this.D;d.at=Date.now();try{localStorage.setItem(KEEP_KEY,JSON.stringify(d))}catch(e){}}
 power(){return Math.min(50,Math.floor(Object.values(this.D.i).filter(o=>o.b>=3).length/3)*5)}
 applyPower(){const p=this.g.player,m=100+this.power();if(p.maxHp!==m){const d=m-p.maxHp;p.maxHp=m;p.hp=Math.min(m,p.hp+Math.max(0,d));return d>0}}
 // --- speaking -----------------------------------------------------------------------------------------------------------
 /** says a line and waits for its end; a newer line cancels the wait */
 async say(l,ms=1500){const n=++this.sayN,v=this.g.voice.say(l[0],l[1]);const t=performance.now(),d=v?this.g.voice.dur(l[0],l[1])*1000+3000:ms;await wait(v?250:ms);while(v&&this.g.voice.on&&performance.now()-t<d&&n===this.sayN)await wait(60);return n===this.sayN}
 /** true while a story line is being heard, so lessons never talk over it */
 get quiet(){return!this.g.voice.on}
 // --- bubbles in the world -------------------------------------------------------------------------------------------------
 bubble(id){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d'),[k,v]=L.split(id),col=k==='c'?L.COLORS[v][0]:'#fff8e2',ring=k==='l'?'#c4551a':k==='n'?'#1f63a8':'#fff8e2';
  x.beginPath();x.arc(128,128,122,0,7);x.fillStyle='#24352a';x.fill();x.beginPath();x.arc(128,128,116,0,7);x.fillStyle=ring;x.fill();x.beginPath();x.arc(128,128,99,0,7);x.fillStyle=col;x.fill();
  if(k==='l'||k==='n'){const t=k==='l'&&this.box(id)>=3?v+v.toLowerCase():v;x.fillStyle='#1b1712';x.textAlign='center';x.textBaseline='alphabetic';x.font=`800 ${t.length>1?112:158}px "Trebuchet MS",Verdana,sans-serif`;const m=x.measureText(t);x.fillText(t,128,128+(m.actualBoundingBoxAscent-m.actualBoundingBoxDescent)/2)}
  if(k==='*'){x.fillStyle='#f2a71b';x.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?38:84;x.lineTo(128+Math.cos(a)*r,132+Math.sin(a)*r)}x.fill()}
  const tx=new T.CanvasTexture(c);tx.colorSpace=T.SRGBColorSpace;tx.anisotropy=4;const m=new T.Sprite(new T.SpriteMaterial({map:tx,transparent:true,alphaTest:.02,fog:false}));m.scale.setScalar(k==='*'?1.05:1.7);return m}
 spot(x,z){const w=this.g.world,h=w.h(x,z);if(h<.35||w.slope(x,z)<.72)return null;for(const s of w.near(x,z,0))if(!s.dead&&Math.hypot(s.x-x,s.z-z)<s.r+1)return null;return h}
 put(id,x,z,o={}){const h=this.spot(x,z);if(h==null)return null;const m=this.bubble(id),b={id,x,z,m,y:h+1.15,t:0,r2:.6,dy:0,...o};m.position.set(x,b.y,z);b.hit=()=>this.touch(b);return b}
 clear(soft){for(const b of this.b)if(!b.dead){b.dead=true;b.out=soft?.6:.01}}
 shots(){return this.b}
 /** forgets the current hunt without marking anything */
 stop(){if(!this.h)return;this.h=null;this.sayN++;this.clear(true);this.g.ui.lesson(null);this.cd=this.wait()}
 wait(){if(this.g.tot)return rand(9,15);return this.g.S.set.learn==='some'?rand(80,110):rand(20,30)}
 ready(){const g=this.g,p=g.player;return g.playing&&!g.busy&&!g.panel&&!g.cine.on&&!g.arena&&!p.down&&!p.swim&&!p.glide&&!g.eating&&!g.adv&&!g.acts.run&&g.S.q>0&&g.step?.on[0]!=='pod'&&this.quiet&&!g.threat(32)}
 start(k){const g=this.g,P=g.player.pos;k=k||(g.tot?'cncl'[this.turn%4]:'cln'[this.turn%3]);const id=this.next(k),f=g.cam.yaw,at=(a,d)=>[P.x+Math.sin(f+a)*d,P.z+Math.cos(f+a)*d];
  if(k==='n'&&+id.slice(2)>1&&(g.tot?this.turn%8===1:this.turn%2)){const n=+id.slice(2),l=[];for(let i=0;i<n;i++){let b;for(let t=0;t<6&&!b;t++){const[x,z]=at((i%2?-.28:.28)*(1-.05*i)+rand(-.12,.12),5.5+i*2.5+rand(0,1));b=this.put('*:',x,z)}if(!b)return void l.forEach(o=>this.free(o));l.push(b)}
   this.turn++;this.open({id,k,count:n,got:0},l,L.countTo(n));return true}
  const opts=mix([id,...this.others(id,Math.min(2,this.choices(id)))]),l=[],w=Math.max(.27,(opts.length===2?.39:.6)*clamp(g.camera.aspect*.62+.15,.4,1));opts.forEach((o,i)=>{const[x,z]=at((i-(opts.length-1)/2)*w*(g.tot?1.15:1),g.tot?6.2:8.5);const b=this.put(o,x,z);if(b)l.push(b)});
  if(l.length<opts.length){l.forEach(o=>this.free(o));return}this.turn++;this.open({id,k,miss:0},l,L.find(id));return true}
 open(h,l,line){this.h=h;h.line=line;h.t=0;h.rep=11;this.b.push(...l);for(const b of l)this.g.scene.add(b.m);this.card();this.g.sound.play('t_ding',{v:.5});this.say(line)}
 /** the card on screen: shows the answer's shape while an item is new, later only the sound (or words when voices are off) */
 card(){const h=this.h;if(!h)return;const heard=this.g.sound.vol.voice>0&&this.g.sound.ctx?.state==='running',help=!!h.count||!!this.g.tot||this.box(h.id)<2||h.miss>0||!heard;this.g.ui.lesson({id:h.count?null:h.id,help,text:h.count?`${h.got} / ${h.count}`:help||!heard?h.line[1]:'Listen and find it!',star:!!h.count,again:()=>this.say(h.line)})}
 free(b){b.m.removeFromParent();b.m.material.map.dispose();b.m.material.dispose()}
 async touch(b){const h=this.h,g=this.g;if(!h||b.dead||h.done)return;const at=b.m.position;
  if(h.count){b.dead=true;b.out=.35;h.got++;h.t=0;g.fx.burst(at,14,{c:[1,.8,.3],sp:4,size:.12,life:.6});g.sound.tone(440*2**([0,2,4,5,7,9,11,12,14,16][h.got-1]/12),.3,.16,'triangle');this.say(L.count(h.got));this.card();
   if(h.got>=h.count){h.done=1;await wait(1100);if(this.h!==h)return;if(g.tot){/* the smallest only count along: hearing how many there are, no question */this.win(h,this.box(h.id)<1,g.player.pos.clone().setY(g.player.pos.y+1),true);return}if(g.busy||g.arena||g.threat(30)){this.stop();return}g.ui.lesson(null);const first=await this.ask(h.id,L.HOWMANY);this.win(h,first,g.player.pos.clone().setY(g.player.pos.y+1))}return}
  if(b.id===h.id){h.done=1;b.dead=true;b.out=.5;this.clear(true);this.win(h,!h.miss,at.clone());return}
  h.miss++;h.t=0;b.dead=true;b.out=.8;g.sound.play('t_boing',{v:.35,r:.8});this.card();if(await this.say(L.isA(b.id))&&this.h===h&&!h.done)this.say(h.line)}
 async win(h,first,at,along){const g=this.g;g.ui.lesson({id:h.id,help:true,won:true,text:L.yes(h.id)[1]});this.party(at);const r=along&&!first?{}:this.mark(h.id,first);if(along&&!first)this.D.i[h.id].due=g.S.played+60;this.gift(r,first);const go=await this.say(L.yes(h.id),1900);if(go)await this.tell(r);if(this.h===h){this.h=null;g.ui.lesson(null)}this.cd=this.wait();g.save()}
 party(at){const g=this.g;for(const c of[[1,.25,.2],[1,.8,.2],[.25,.8,.35],[.3,.55,1]])g.fx.burst(at,8,{c,sp:5,size:.15,life:.9});g.sound.play('t_sparkle',{v:.7})}
 gift(r,first){const g=this.g;g.mat('berry',first?2:1);if(first){g.player.hp=Math.min(g.player.maxHp,g.player.hp+15);g.player.shield=g.player.maxShield}if(r.kept||r.up){const f=pick(['tacos','horchata','pandulce','lemonade','elote']);g.give(f,1);g.toast('A treat for remembering!',f)}}
 /** the words after a right answer: remembered, a new star, a stronger light */
 async tell(r){const g=this.g,grew=this.applyPower();if(r.up){g.ui.banner('A new star','for your learning book');await this.say(L.HEART,900)}else if(r.kept)await this.say(L.KEEP,700);if(grew){g.ui.banner('Stronger light',`${g.player.maxHp} health`);await this.say(L.GROW,900)}}
 // --- questions on cards (chests, new friends, the gate, the beacon) ---------------------------------------------------------
 /** asks until it is right; a wrong card is named and leaves. Resolves to true when the first try was right */
 async ask(id,line,o={}){const g=this.g;let ids=mix([id,...this.others(id,o.n||Math.max(1,this.choices(id)))]),first=true;const said=(l,ms)=>this.say(l,ms);said(line);
  for(;;){const help=this.box(id)<1&&!o.plain||!first,i=await g.choose(line[1],ids.map(x=>({learn:x,dots:this.box(id)<2||!first})),()=>said(line),{help:help&&!o.count?id:null,top:o.top});
   if(ids[i]===id)return first;first=false;g.sound.play('t_boing',{v:.35,r:.8});const w=ids[i];ids=ids.filter(x=>x!==w);if(!ids.includes(id))ids.push(id);g.ui.note?.(L.isA(w)[1]);g.busyN++;await said(L.isA(w),1200);g.busyN--;if(ids.length<2)ids=mix([id,...this.others(id,1)]);said(line)}}
 async lock(ids,line,o={}){const g=this.g;this.stop();g.busyN++;await this.say(line,1600);g.busyN--;for(let i=0;i<ids.length;i++){const id=ids[i],first=await this.ask(id,L.find(id),{...o,top:o.word?o.word.split('').map((c,j)=>j<i?c:'_').join(' '):null});const r=this.mark(id,first);this.party(g.player.pos.clone().setY(g.player.pos.y+1.2));this.gift({},first);if(ids.length<2){g.busyN++;await this.say(L.yes(id),1300);g.busyN--;await this.tell(r)}}this.applyPower();if(ids.length>1){g.busyN++;await this.say(L.LOCK.done,700);g.busyN--}g.save()}
 async chest(){await this.lock([this.next(pick(['c','l','n']))],L.LOCK.chest)}
 /** a new dinosaur friend teaches the first letter of its kind */
 async friend(kind){const n=L.SPECIES_NAME[kind];if(!n)return;this.stop();const id='l:'+n[0],first=await this.ask(id,L.starts(kind),{plain:true});const r=this.mark(id,first);this.party(this.g.player.pos.clone().setY(this.g.player.pos.y+1.2));this.gift(r,first);await this.say(L.yes(id));await this.tell(r)}
 /** story counting: pods, eggs and gears are counted out loud */
 tally(n){if(n>0&&n<=10&&!this.h){this.say(L.count(n));this.g.ui.lesson({id:'n:'+n,help:true,won:true,text:L.NUMS[n]+'!'});clearTimeout(this.tl);this.tl=setTimeout(()=>{if(!this.h)this.g.ui.lesson(null)},1700)}}
 // --- every frame --------------------------------------------------------------------------------------------------------------
 tick(dt){const g=this.g,P=g.player.pos;if(this.warm){this.free({m:this.warm});this.warm=null;/* time away from the game counts too: what is due by now comes back first */const d=this.D,e=d.at?Math.max(0,(Date.now()-d.at)/1000):0;for(const k in d.i)d.i[k].due-=e;this.applyPower()}
  const h0=this.h;for(let i=this.b.length;i--;){const b=this.b[i];b.t+=dt;const s=(b.id[0]==='*'?1.05:1.7)*(g.tot?1.2:1)*(g.tot&&h0&&!b.dead&&b.id===h0.id&&(h0.t>7||h0.miss)?1.12+.14*Math.sin(g.time*6):1)*Math.min(1,b.t*3)*(b.dead?clamp(b.out/.5):1);b.m.scale.setScalar(Math.max(.01,s));b.m.position.y=b.y+Math.sin(g.time*1.7+i)*.12+(b.dead?b.t*.02:0);if(b.dead&&(b.out-=dt)<=0){this.free(b);this.b.splice(i,1);continue}
   if(!b.dead&&this.h&&!g.busy&&(!g.tot?.aim||!this.b.includes(g.tot.aim)||g.tot.aim===b)&&Math.hypot(b.x-P.x,b.z-P.z)<(g.player.riding?2.4:1.15)&&Math.abs(b.y-P.y)<4)this.touch(b)}
  const h=this.h;if(!h){if(!this.ready())return;if((this.cd-=dt)<=0){if(!this.start())this.cd=3}return}
  if(h.done)return;h.t+=dt;if(g.arena||g.player.down||h.t>42||g.threat(20)||!this.b.some(b=>!b.dead&&Math.hypot(b.x-P.x,b.z-P.z)<38)){this.stop();return}
  if(!g.busy&&(h.rep-=dt)<=0&&this.quiet){h.rep=13;this.say(h.line)}}
 // --- the learning book ----------------------------------------------------------------------------------------------------------
 bookData(){const row=k=>(k==='l'?[...L.ORDER.l].sort():L.ORDER[k]).map(v=>({id:k+':'+v,b:this.box(k+':'+v),s:stars(this.box(k+':'+v)),line:L.yes(k+':'+v)})),all=[...row('l'),...row('n'),...row('c')],nm=x=>x.id.slice(2);
  return{letters:row('l'),numbers:row('n'),colors:row('c'),name:this.D.name,right:this.D.right,known:all.filter(x=>x.b>=3).map(nm),trying:all.filter(x=>this.D.i[x.id]&&x.b<3).map(nm),bonus:this.power(),hear:x=>this.g.voice.say(...x.line)||this.g.sound.play('t_pop',{v:.5}),setName:v=>{this.D.name=v.slice(0,16);this.g.store()}}}
}
