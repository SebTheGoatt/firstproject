// Keeps play smooth: watches the slow frames (not the average), works out whether the processor or the graphics chip is the limit,
// and gives things up in a fixed order, going back up only rarely and carefully so nobody sees quality flicker.
// Plus: steady frame pacing, heat awareness, a debug overlay, a no-hitch warm-up and recovery when the browser takes the GPU away.
// three.js is imported only inside warmup(), so the Governor also runs in plain Node (tools/perf_governor_sim.mjs).

// What each rung changes. GPU order: resolution, post, grass, shadows. CPU order: dinosaur detail, shadow redraws, view distance.
export const GPU_RUNGS=[{},{scale:.9},{scale:.8},{post:1},{grass:.75},{scale:.7},{shadowEvery:2},{grass:.5},{post:2},{scale:.6},{grass:.35,shadowEvery:3},{scale:.5}];
export const CPU_RUNGS=[{},{lod:1},{shadowEvery:2},{lod:2},{view:.8},{shadowEvery:3},{lod:3,view:.65}];
export const FULL={scale:1,post:0,grass:1,shadowEvery:1,lod:0,view:1};// post 0 full, 1 cheap (no sun shafts, half-size bloom), 2 tone mapping only
const WORSE={scale:Math.min,grass:Math.min,view:Math.min,post:Math.max,shadowEvery:Math.max,lod:Math.max};

// Frame-time percentiles without sorting or allocating: 0.25 ms bins up to 125 ms.
class Histo{constructor(){this.b=new Uint16Array(500);this.n=0}
 add(ms){this.b[ms<0?0:ms>=125?499:ms*4|0]++;this.n++}clear(){this.b.fill(0);this.n=0}
 p(q){if(!this.n)return 0;let k=q*this.n;for(let i=0;i<500;i++){k-=this.b[i];if(k<=0)return(i+.5)/4}return 125}
 over(ms){if(!this.n)return 0;let c=0;for(let i=Math.min(499,ms*4|0);i<500;i++)c+=this.b[i];return c/this.n}}

const RATES=[30,48,50,60,72,75,90,120,144,165,240];
export class Governor{
 // o: {gl, apply(state,changedKeys), fps, mobile, minFps:30, base:{shadowEvery}, storeKey, onEvent(text)}
 constructor(o){this.o=o;this.apply=o.apply;this.want=o.fps||60;this.fps=this.want;this.mobile=!!o.mobile;this.state={...FULL,...o.base};this.base={...this.state};this.gi=0;this.ci=0;
  this.frame=new Histo();this.cpu=new Histo();this.gpu=new Histo();this.hz=60;this.div=1;this.last=0;this.lastRaw=0;this.T=0;this.win=0;this.good=0;this.hold=1.5;this.grass=this.state.grass;
  this.block={gpu:0,cpu:0,fps:0};this.wait={gpu:20,cpu:20,fps:120};this.fails={};this.trial=null;this.chain=null;this.capped=false;this.hot=0;this.ref=null;this.calm=true;this.limit='';this.log=[];
  const gl=o.gl;if(gl&&o.timer!==false){this.gl=gl;this.x=gl.getExtension('EXT_disjoint_timer_query_webgl2');if(this.x){this.free=[];this.busy=[];for(let i=0;i<4;i++)this.free.push(gl.createQuery())}}
  this.setRate(60);this.restore()}
 get budget(){return 1000/this.realFps}get realFps(){return this.hz/this.div}
 say(t){this.log.push(this.T.toFixed(1)+'s '+t);if(this.log.length>40)this.log.shift();this.o.onEvent?.(t)}
 setRate(hz){this.hz=hz;this.div=Math.max(1,Math.round(hz/this.fps-.01));this.frame.clear()}
 // Screen refresh rate, measured while nothing else runs (title screen or loading). Guessing it during heavy play would mistake "slow" for "slow screen".
 async measureRefresh(frames=24,raf=requestAnimationFrame){const h=new Histo();let p=0;for(let i=0;i<frames;i++)await new Promise(r=>raf(t=>{if(p)h.add(t-p);p=t;r()}));const hz=1000/Math.max(3,h.p(.3)-.125);let b=60,e=1e9;for(const r of RATES){const d=Math.abs(r-hz)/r;if(d<e){e=d;b=r}}if(b===30&&h.over(40)>.1)b=60;this.setRate(b);return b}
 // Call first in the animation callback. false = skip this callback, which gives an even 30 on a 60 Hz screen instead of a jumpy 40.
 begin(t){const raw=t-this.lastRaw;this.lastRaw=t;const per=1000/this.hz;if(this.div>1&&this.last&&t-this.last<(this.div-.5)*per&&raw<per*4)return false;
  const d=t-this.last;this.last=t;this.ms=d;this.t0=performance.now();this.skipped=!(d>0&&d<250);if(this.skipped){this.hold=Math.max(this.hold,.4);return true}
  this.poll();const s=d/1000;this.T+=s;
  if(this.grass!==this.state.grass){const g=this.grass,k=s*.35;this.grass=g<this.state.grass?Math.min(this.state.grass,g+k):Math.max(this.state.grass,g-k);this.apply(this.view(),['grass'])}// thin out slowly
  if(this.hold>0){this.hold-=s;return true}
  this.frame.add(d);this.win+=s;return true}
 gpuBegin(){if(!this.x||this.q||!this.free.length)return;this.q=this.free.pop();this.gl.beginQuery(this.x.TIME_ELAPSED_EXT,this.q)}
 gpuEnd(){if(!this.q)return;this.gl.endQuery(this.x.TIME_ELAPSED_EXT);this.busy.push(this.q);this.q=null}
 poll(){if(!this.x)return;const gl=this.gl;while(this.busy.length&&gl.getQueryParameter(this.busy[0],gl.QUERY_RESULT_AVAILABLE)){const q=this.busy.shift(),ok=!gl.getParameter(this.x.GPU_DISJOINT_EXT),v=gl.getQueryParameter(q,gl.QUERY_RESULT)/1e6;if(ok&&v>0&&v<200&&this.hold<=0){this.gpu.add(v);this.gpuMs=v}this.free.push(q)}}
 end(cpuMs){if(this.skipped)return;this.cpuMs=cpuMs??performance.now()-this.t0;if(this.hold<=0)this.cpu.add(this.cpuMs);
  if(this.win>=1.5||this.win>=.7&&this.frame.p(.5)>this.budget*1.6)this.judge()}
 // Ignore frames for a while: call after loading, fast travel, opening a menu or a resize.
 pause(s=1){this.hold=Math.max(this.hold,s);this.clear()}
 clear(){this.frame.clear();this.cpu.clear();this.gpu.clear();this.win=0}
 view(){const v=this._v||(this._v={});Object.assign(v,this.state);v.grass=this.grass;v.fps=this.realFps;return v}
 compose(){const s={...this.base};for(let i=1;i<=this.gi;i++)for(const k in GPU_RUNGS[i])s[k]=WORSE[k](s[k],GPU_RUNGS[i][k]);for(let i=1;i<=this.ci;i++)for(const k in CPU_RUNGS[i])s[k]=WORSE[k](s[k],CPU_RUNGS[i][k]);
  const ch=[];for(const k in s)if(s[k]!==this.state[k]){this.state[k]=s[k];if(k!=='grass')ch.push(k)}if(ch.length)this.apply(this.view(),ch)}
 step(axis,n){const max=(axis==='gpu'?GPU_RUNGS:CPU_RUNGS).length-1,k=axis==='gpu'?'gi':'ci',v=Math.max(0,Math.min(max,this[k]+n));if(v===this[k])return false;this[k]=v;this.compose();this.hold=.5;this.good=0;this.say(`${axis} ${n>0?'down':'up'} to rung ${v}`);return true}
 setFps(f){this.fps=f;this.div=Math.max(1,Math.round(this.hz/f-.01));this.hold=.5;this.good=0;this.ref=null;this.say('aim for '+Math.round(this.realFps)+' fps');this.apply(this.view(),['fps'])}
 judge(){const B=this.budget,f=this.frame,p50=f.p(.5),late=f.over(B*1.35),c=this.cpu.p(.8),hasG=this.gpu.n>4,g=hasG?this.gpu.p(.8):0,W=this.win;this.stats={p50,p95:f.p(.95),late,cpu:c,gpu:g,budget:B};this.clear();
  const bad=late>.12||p50>B*1.15,very=p50>B*1.6,fine=late<.03;
  // Which side is the limit? With GPU timers we know; without them, short script time plus long frames points at the graphics chip.
  const lim=!bad?'':c>B*.8&&(!hasG||c>g)?'cpu':'gpu';this.limit=lim;
  if(this.trial){// a careful step up is on probation; the first bad window undoes it, and after two failures we stop trying at that rung
   const t=this.trial;if(bad){this.trial=null;t.axis==='fps'?this.setFps(t.from):this.step(t.axis,1);const n=this.fails[t.axis]=(this.fails[t.axis]||0)+1;this.block[t.axis]=this.T+(n>1?1e9:120);this.say('step up undone');return}if(this.T-t.at>8){this.trial=null;this.fails[t.axis]=0}}
  if(bad){this.good=0;const at=lim==='gpu'?this.gi:this.ci;if(!this.chain||this.T-this.chain.T>10||this.chain.axis!==lim)this.chain={axis:lim,from:at,p50};const C=this.chain;C.T=this.T;
   if(this.ref&&this.mobile&&this.T>90&&this.T-this.ref.at>60&&at===this.ref[lim]&&!this.hot){this.hot=this.T;this.say('getting warm, holding back')}
   if(this.hot){this.block.gpu=this.block.cpu=this.block.fps=this.T+180;if(this.T-this.hot>180)this.hot=0}
   const can30=this.fps>45&&(this.o.minFps||30)<=30,go30=()=>{this.setFps(30);this.block.fps=this.T+this.wait.fps};
   // Exactly 33 ms before and after halving the work, with little script: the browser itself gives 30 (iPhone Low Power Mode). Give the quality back.
   const at30=x=>x>31&&x<36;if(can30&&!hasG&&lim==='gpu'&&c<B*.6&&at-C.from>=6&&at30(p50)&&at30(C.p50)){this.capped=true;this.say('browser is capped at 30');this.step('gpu',C.from-at);this.chain=null;go30();this.block.fps=1e9;return}
   // A 90 Hz screen that cannot hold 90: an even 45 before the picture suffers.
   if(this.realFps>this.fps*1.2&&at>=2){this.setFps(Math.floor(this.hz/(this.div+1)));return}
   // On a phone, an even 30 beats a wobbling 45.
   if(can30&&this.mobile&&at>=6&&p50>B*1.25){go30();return}
   this.block[lim]=this.T+this.wait[lim];this.fails[lim]=0;
   // Without timers a long draw list can look like a slow graphics chip: if four rungs changed nothing, lighten the other side too.
   if(!hasG&&lim==='gpu'&&at-C.from>=4&&p50>C.p50*.95)this.step('cpu',1);
   if(this.step(lim,very?2:1))return;if(can30)go30();else this.step(lim==='gpu'?'cpu':'gpu',1);return}
  if(!fine){this.good=0;return}
  this.good+=W;if(this.good>20&&!this.ref)this.ref={gpu:this.gi,cpu:this.ci,at:this.T};if(this.good>12)this.save();
  // Going back up: only when it has been good for a while, not on cooldown, and (with timers) when there is clear room.
  if(this.good<10||this.trial||!this.calm)return;
  const room=x=>x<B*.62,up=(axis)=>{this.trial={axis,at:this.T,from:this.fps};this.block[axis]=this.T+this.wait[axis]};
  if(this.gi>0&&this.T>this.block.gpu&&(!hasG||room(g))&&room(c)){if(this.step('gpu',-1))up('gpu')}
  else if(this.ci>0&&this.T>this.block.cpu&&room(c)){if(this.step('cpu',-1))up('cpu')}
  else if(this.fps<this.want&&this.T>this.block.fps&&c<B*.4&&(!hasG||g<B*.4)&&!this.hot&&(!this.mobile||hasG)){up('fps');this.setFps(this.want)}}
 // Remember what worked on this machine, so the next visit starts smooth.
 save(){const k=this.o.storeKey;if(!k||this.saved===this.gi+'|'+this.ci+'|'+this.fps)return;this.saved=this.gi+'|'+this.ci+'|'+this.fps;try{localStorage.setItem(k,JSON.stringify({gi:this.gi,ci:this.ci,fps:this.fps,at:Date.now()}))}catch(e){}}
 restore(){const k=this.o.storeKey;if(!k)return;try{const s=JSON.parse(localStorage.getItem(k)||'null');if(!s||Date.now()-s.at>12096e5)return;this.gi=Math.min(GPU_RUNGS.length-1,Math.max(0,s.gi-1));this.ci=Math.min(CPU_RUNGS.length-1,Math.max(0,s.ci-1));if(s.fps<this.fps)this.fps=s.fps;this.setRate(this.hz);this.compose();this.grass=this.state.grass}catch(e){}}
 dispose(){if(this.x)for(const q of[...this.free,...this.busy])this.gl.deleteQuery(q);this.x=null}
}

// Small text panel, off by default: overlay.toggle(). Draws four times a second.
export class Overlay{constructor(gov,renderer){this.g=gov;this.r=renderer;this.t=0;const c=this.c=document.createElement('canvas');c.width=300;c.height=150;c.style.cssText='position:fixed;left:6px;top:6px;z-index:9999;width:300px;height:150px;pointer-events:none;background:rgba(0,0,0,.62)';c.hidden=true;document.body.append(c);this.x=c.getContext('2d');this.ring=new Float32Array(150);this.i=0}
 toggle(on=this.c.hidden){this.c.hidden=!on}
 tick(){const g=this.g;this.ring[this.i=(this.i+1)%150]=g.ms||0;if(this.c.hidden||g.last-this.t<250)return;this.t=g.last;const x=this.x,s=g.stats||{},q=g.state,i=this.r.info,L=[`${(s.p50||g.ms||0).toFixed(1)} ms mid  ${(s.p95||0).toFixed(1)} slow  aim ${g.budget.toFixed(1)} (${Math.round(g.hz)} Hz /${g.div})`,`script ${(g.cpuMs||0).toFixed(1)}  gpu ${g.x?(g.gpuMs||0).toFixed(1):'n/a'}  limit ${g.limit||'-'}${g.hot?' warm':''}${g.capped?' capped':''}`,`res ${q.scale} post ${q.post} grass ${g.grass.toFixed(2)} shadow/${q.shadowEvery} lod ${q.lod} view ${q.view}`,`calls ${i.render.calls}  tris ${(i.render.triangles/1e3|0)}k  prog ${i.programs?.length||0}  tex ${i.memory.textures}  geo ${i.memory.geometries}`,g.log[g.log.length-1]||''];
  x.clearRect(0,0,300,150);x.fillStyle='#e9f5dc';x.font='11px monospace';for(let k=0;k<L.length;k++)x.fillText(L[k],6,14+k*14);const B=g.budget;x.fillStyle='#8fd36a';for(let k=0;k<150;k++){const v=this.ring[(this.i+1+k)%150];x.fillStyle=v>B*1.35?'#ff7a4a':'#8fd36a';const h=Math.min(60,v*1.2);x.fillRect(k*2,148-h,2,h)}}}

const breathe=()=>new Promise(r=>{let d=0;const f=()=>{if(!d){d=1;r()}};typeof requestAnimationFrame==='function'&&!document.hidden?requestAnimationFrame(()=>setTimeout(f)):0;setTimeout(f,60)});

// Behind the loading bar: upload every texture and build every shader in small slices, by really drawing small groups into a tiny buffer,
// so nothing is prepared for the first time during play. Groups are picked with a spare layer, so nothing in the scene is changed for good.
// o: {hdr:true if Post renders the scene into a target (shaders differ from drawing straight to the screen!), type, slice: ms per step, onProgress(0..1)}
// list: objects not in the scene yet (weapons, dinosaurs, props, effects) or materials/textures to prepare.
export async function warmup(renderer,scene,camera,list=[],o={}){
 const T=await import('three'),t0=performance.now(),slice=o.slice||10,LAYER=30,rep={textures:0,groups:0,programs:0,worstMs:0,ms:0},prog=o.onProgress||(()=>{});
 const box=new T.Group(),tex=new Set(),mats=new Set(),objs=[];for(const x of list){if(!x)continue;if(x.isTexture)tex.add(x);else if(x.isMaterial){const m=new T.Mesh(new T.BoxGeometry(.01,.01,.01),x);box.add(m)}else if(x.isObject3D&&!x.parent)box.add(x)}
 const took=t=>{const d=performance.now()-t;if(d>rep.worstMs)rep.worstMs=d};
 scene.add(box);scene.updateMatrixWorld(true);
 const undo=[];try{
  scene.traverse(x=>{if(x.isLight){x.layers.enable(LAYER);undo.push(()=>x.layers.disable(LAYER))}else if((x.isMesh||x.isPoints||x.isLine||x.isSprite)&&x.material){objs.push(x);for(const m of[].concat(x.material))mats.add(m)}});
  for(const m of mats){for(const k in m){const v=m[k];if(v&&v.isTexture)tex.add(v)}if(m.uniforms)for(const k in m.uniforms){const v=m.uniforms[k]?.value;if(v&&v.isTexture)tex.add(v)}}
  let i=0,t=performance.now();for(const x of tex){if(x.isRenderTargetTexture||!x.image||x.isCubeTexture)continue;const s=performance.now();renderer.initTexture(x);took(s);rep.textures++;prog(.3*++i/tex.size);if(performance.now()-t>slice){await breathe();t=performance.now()}}
  // one object per distinct look is enough for shaders; every object is still drawn once so its buffers are uploaded too
  const rt=o.hdr?new T.WebGLRenderTarget(16,16,{type:o.type||T.HalfFloatType,samples:o.samples||0}):null,oldRT=renderer.getRenderTarget(),mask=camera.layers.mask,auto=renderer.shadowMap.autoUpdate;
  undo.push(()=>{renderer.setRenderTarget(oldRT);camera.layers.mask=mask;renderer.shadowMap.autoUpdate=auto;rt?.dispose()});
  const seen=new Set(),first=[],rest=[];for(const x of objs){const k=[].concat(x.material).map(m=>m.uuid).join()+(x.isInstancedMesh?'i':'')+(x.isSkinnedMesh?'s':'')+(x.receiveShadow?'r':'')+(x.castShadow?'c':'')+(x.morphTargetInfluences?'m':'');(seen.has(k)?rest:(seen.add(k),first)).push(x)}
  // ask the driver to compile in the background first, where it can
  renderer.setRenderTarget(rt);if(o.compile!==false&&renderer.compileAsync){const s=performance.now(),w=renderer.compileAsync(scene,camera);took(s);await Promise.race([w,new Promise(r=>setTimeout(r,o.compileWait||4000))]).catch(()=>{})}prog(.55);
  const all=first.concat(rest);let n=1;camera.layers.set(LAYER);
  for(let a=0;a<all.length;){const s=performance.now(),g=all.slice(a,a+n),back=[];a+=g.length;
   for(const x of g){x.layers.enable(LAYER);const fc=x.frustumCulled,cnt=x.isInstancedMesh?x.count:-1;x.frustumCulled=false;if(cnt===0)x.count=1;const vis=[];for(let q=x;q;q=q.parent)if(!q.visible){q.visible=true;vis.push(q)}back.push(()=>{x.layers.disable(LAYER);x.frustumCulled=fc;if(cnt===0)x.count=0;for(const q of vis)q.visible=false})}
   renderer.shadowMap.autoUpdate=renderer.shadowMap.enabled;renderer.setRenderTarget(rt);try{renderer.render(scene,camera)}finally{for(let k=back.length;k--;)back[k]()}
   rep.groups++;const d=performance.now()-s;took(s);n=Math.max(1,Math.min(64,d<slice*.5?n*2:d>slice?n>>1:n));prog(.55+.45*a/all.length);await breathe()}
 }finally{for(let k=undo.length;k--;)undo[k]();for(const x of[...box.children])box.remove(x);scene.remove(box)}
 rep.programs=renderer.info.programs?.length||0;rep.ms=performance.now()-t0;return rep}

// The browser may take the GPU away (phone switched apps, driver reset). three.js rebuilds its own buffers and textures;
// anything drawn once into a target (the sky light maps) must be drawn again in onRestored. If the GPU never comes back, onGiveUp should save and offer a reload.
export function guardContext(renderer,{onLost,onRestored,onGiveUp,wait=6000}={}){const c=renderer.domElement;let t=0;const s={lost:false,count:0};
 c.addEventListener('webglcontextlost',e=>{e.preventDefault();s.lost=true;s.count++;onLost?.();clearTimeout(t);const check=()=>{if(!s.lost)return;if(document.hidden){t=setTimeout(check,2000);return}onGiveUp?.()};t=setTimeout(check,s.count>2?500:wait)});
 c.addEventListener('webglcontextrestored',()=>{clearTimeout(t);setTimeout(()=>{s.lost=false;try{onRestored?.()}catch(e){console.error(e);onGiveUp?.()}})});return s}
