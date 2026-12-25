// Keyboard + mouse, gamepad and touch merged into one state. hit(name) is true for one frame after a press.
import {clamp} from './util.js';
const K={KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down',KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',ShiftLeft:'run',ShiftRight:'run',Space:'jump',KeyC:'crouch',ControlLeft:'crouch',KeyX:'dodge',KeyR:'reload',KeyF:'melee',KeyE:'interact',Enter:'interact',KeyQ:'heal',KeyG:'bomb',KeyT:'whistle',KeyB:'pray',KeyI:'bag',Tab:'bag',KeyM:'map',KeyJ:'journal',KeyL:'lantern',Escape:'pause',KeyP:'pause',Digit1:'s1',Digit2:'s2',Digit3:'s3',Digit4:'s4',Digit5:'s5',Digit6:'s6',Digit7:'s7',Digit8:'s8'};
const PAD={0:'jump',1:'dodge',2:'reload',3:'swap',4:'heal',5:'bomb',8:'map',9:'pause',10:'run',11:'melee',12:'bag',13:'crouch',14:'whistle',15:'interact'};
export class Input{
 constructor(el,g){this.el=el;this.g=g;this.d={};this.e={};this.dx=this.dy=0;this.move={x:0,y:0};this.wheel=0;this.pad={};this.dev='kb';this.fireK=this.aimK=false;this.locked=false;
  addEventListener('keydown',e=>{if(e.target.matches?.('input,textarea,select'))return;const k=K[e.code];if(!k)return;if(g.playing&&!g.panel&&(e.code==='Tab'||e.code==='Space'||e.code.startsWith('Arrow')||e.ctrlKey))e.preventDefault();if(!e.repeat){this.d[k]=1;this.e[k]=1}this.dev='kb'});
  addEventListener('keyup',e=>{const k=K[e.code];if(k)this.d[k]=0});addEventListener('blur',()=>{this.d={};this.fireK=this.aimK=false});
  el.addEventListener('mousedown',e=>{if(this.dev==='touch')return;this.dev='kb';if(!g.playing||g.panel)return;if(!this.locked&&!this.noLock){this.lock();if(e.button===0&&!this.failed)return}if(e.button===0){this.fireK=true;this.e.fire=1}if(e.button===2){this.aimK=true;this.e.aim=1}});
  addEventListener('mouseup',e=>{if(e.button===0)this.fireK=false;if(e.button===2)this.aimK=false});el.addEventListener('contextmenu',e=>e.preventDefault());
  addEventListener('mousemove',e=>{if(this.locked||(this.failed&&g.playing&&!g.panel)){const m=e.movementX||0,n=e.movementY||0;if(Math.abs(m)<300&&Math.abs(n)<300){this.dx+=m;this.dy+=n}}});
  addEventListener('wheel',e=>{if(g.playing&&!g.panel)this.wheel+=Math.sign(e.deltaY)},{passive:true});
  document.addEventListener('pointerlockchange',()=>{const w=this.locked;this.locked=document.pointerLockElement===el;if(w&&!this.locked&&g.playing&&!g.panel&&!g.cine.on&&!this.want)g.openPause()});
  document.addEventListener('pointerlockerror',()=>{this.failed=true});addEventListener('touchstart',()=>{this.dev='touch'},{passive:true})}
 lock(){if(this.dev==='touch'||this.noLock)return;try{const p=this.el.requestPointerLock?.();p?.catch?.(()=>{this.failed=true})}catch(e){this.failed=true}}
 unlock(){if(this.locked){this.want=1;document.exitPointerLock?.();setTimeout(()=>this.want=0,300)}}
 poll(dt,t){const m=this.move;let x=(this.d.right?1:0)-(this.d.left?1:0),y=(this.d.up?1:0)-(this.d.down?1:0);let fire=this.fireK,aim=this.aimK;this.lx=this.dx*.0022;this.ly=this.dy*.0022;this.dx=this.dy=0;this.analog=false;
  const gp=(navigator.getGamepads?.()||[]);for(const p of gp){if(!p)continue;const dz=v=>Math.abs(v)<.16?0:(v-Math.sign(v)*.16)/.84;const ax=dz(p.axes[0]||0),ay=dz(p.axes[1]||0),bx=dz(p.axes[2]||0),by=dz(p.axes[3]||0);if(ax||ay||bx||by||p.buttons.some(b=>b.pressed))this.dev='pad';if(this.dev!=='pad')break;if(ax||ay){x=ax;y=-ay}this.lx+=bx*Math.abs(bx)*3.1*dt;this.ly+=by*Math.abs(by)*2.2*dt;this.analog=true;aim=aim||(p.buttons[6]?.value>.3);const f=p.buttons[7]?.value>.3;if(f&&!this.pad.f)this.e.fire=1;this.pad.f=f;fire=fire||f;for(const b in PAD){const v=p.buttons[b]?.pressed;if(v&&!this.pad[b])this.e[PAD[b]]=1;if(v!==!!this.pad[b])this.d[PAD[b]]=v?1:0;this.pad[b]=v}break}
  if(t&&this.dev==='touch'){x=t.stick?.x||0;y=t.stick?.y||0;this.lx+=(t.dx||0)*.0052;this.ly+=(t.dy||0)*.0046;t.dx=t.dy=0;fire=fire||!!t.fire;aim=aim||!!t.aim;this.d.run=Math.hypot(x,y)>.93?1:0;this.d.interact=t.interact?1:0;this.d.jump=t.jump?1:0;this.analog=true;if(t.edges){for(const k in t.edges)if(t.edges[k]){this.e[k]=1;t.edges[k]=0}}}
  const l=Math.hypot(x,y);if(l>1){x/=l;y/=l}m.x=x;m.y=y;this.fire=fire;this.aim=aim;this.jump=!!this.d.jump;this.run=!!this.d.run;this.interact=!!this.d.interact;this.crouch=!!this.d.crouch}
 hit(k){const v=this.e[k];this.e[k]=0;return!!v}
 clear(){this.e={};this.wheel=0}
}
