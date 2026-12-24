// Checks the Governor's decisions against modelled machines (NOT real-device numbers): does it settle, does it stay settled, does it recover?
// node tools/perf_governor_sim.mjs [--verbose]
import {Governor,FULL} from '../js/perf.js';
const V=process.argv.includes('--verbose');let seed=1;const rnd=()=>{seed=Math.imul(seed^seed>>>15,1|seed)+0x6D2B79F5|0;return((seed^seed>>>14)>>>0)/4294967296};
// gpu(s,t), cpu(s,t) -> ms at full quality rules; hz screen
const gpuCost=(base)=>s=>base*(.12+.55*s.scale*s.scale+.10*(s.post===0?1:s.post===1?.5:.1)*s.scale*s.scale+.15*s.grass+.08/s.shadowEvery);
const cpuCost=base=>s=>base*(.4+.35*(1-s.lod*.25)+.15/s.shadowEvery+.1*s.view);
const CASES={
 'fast PC 60 Hz':{hz:60,g:gpuCost(5),c:cpuCost(4),timer:1,expect:r=>r.changes===0&&r.late<.02},
 'fast PC 144 Hz, aim 120':{hz:144,fps:120,g:gpuCost(4),c:cpuCost(3),timer:1,expect:r=>r.late<.03&&r.fps>=120},
 'laptop, GPU 26 ms at full':{hz:60,g:gpuCost(26),c:cpuCost(6),timer:1,expect:r=>r.late<.05&&r.changes<=14},
 'phone, no timers, GPU 24 ms':{hz:60,g:gpuCost(24),c:cpuCost(7),mobile:1,expect:r=>r.late<.05&&r.flips<=6},
 'phone, no timers, GPU 60 ms':{hz:60,g:gpuCost(60),c:cpuCost(8),mobile:1,expect:r=>r.late<.06&&r.fps===30},
 'processor bound 24 ms':{hz:60,g:gpuCost(5),c:cpuCost(24),timer:1,expect:r=>r.late<.08&&r.scale===1},
 'phone, processor bound, no timers':{hz:60,g:gpuCost(5),c:cpuCost(21),mobile:1,expect:r=>r.late<.08&&r.scale===1},
 'iPhone Low Power Mode (browser gives 30)':{hz:60,cap:2,g:gpuCost(6),c:cpuCost(4),mobile:1,expect:r=>r.scale===1&&r.fps===30},
 'phone that heats up (+70% after 3 min)':{hz:60,g:(s,t)=>gpuCost(13)(s)*(1+.7*Math.min(1,Math.max(0,(t-150)/60))),c:cpuCost(6),mobile:1,expect:r=>r.late<.05&&r.flips<=6},
 'heavy fight for 40 s, then calm':{hz:60,g:(s,t)=>gpuCost(t>60&&t<100?25:10)(s),c:cpuCost(5),timer:1,expect:r=>r.late<.03&&r.scale===1},
 '90 Hz phone, aim 60':{hz:90,g:gpuCost(9),c:cpuCost(6),mobile:1,expect:r=>r.late<.05}};
let fail=0;for(const[name,k]of Object.entries(CASES)){seed=7;let st={...FULL},changes=0,flips=0,dir=0,lastScale=1;const g=new Governor({fps:k.fps||60,mobile:k.mobile,apply:(s,ch)=>{if(ch.length===1&&ch[0]==='grass'){st={...s};return}changes++;const d=Math.sign(s.scale-lastScale);if(d&&dir&&d!==dir)flips++;if(d)dir=d;lastScale=s.scale;st={...s}}});
 g.setRate(k.hz);if(k.timer)g.x={fake:1},g.poll=()=>{};const P=1000/k.hz;let now=1000,total=0,late=0,busy=0;const END=420e3;
 while(now<END){now+=P*(k.cap||1);const t=now;if(!g.begin(t))continue;const s=now/1000,j=.93+rnd()*.14+(rnd()<.006?.9:0),gm=k.g(st,s)*j,cm=k.c(st,s)*(.95+rnd()*.1);
  if(k.timer&&g.hold<=0)g.gpu.add(gm);g.end(cm);const need=Math.max(gm,cm);// pipelined: the slower side sets the pace
  const slots=Math.max(1,Math.ceil(need/P-.02));now+=P*(slots-1);busy+=1;if(now>END-180e3){total++;if(slots>g.div*(1)+.01&&!k.cap)late++}}
 const r={changes,flips,late:late/total,fps:Math.round(k.cap?k.hz/k.cap/Math.max(1,g.div/k.cap):g.realFps),scale:st.scale,rung:g.gi+'/'+g.ci},ok=k.expect(r);if(!ok)fail++;
 console.log((ok?'ok   ':'FAIL ')+name.padEnd(42),`fps ${r.fps} late ${(r.late*100).toFixed(1)}% changes ${changes} direction flips ${flips} gpu/cpu rung ${r.rung} scale ${r.scale}`);if(V||!ok)console.log('     '+g.log.slice(-24).join('\n     '))}
process.exit(fail?1:0);
