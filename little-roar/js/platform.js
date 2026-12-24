// What are we running on, and how much can it draw? Best guess from the browser, a quick GPU test when the browser hides the chip,
// and a memory of what actually worked last time. The Governor (perf.js) corrects any wrong guess while playing.
// No three.js import here, so index.html can call support() before anything heavy is downloaded.

// Same shape as TIERS in assets.js (use these instead), plus: texScale (1 = full size files), maxPixels (canvas pixels, the real fill-rate limit),
// grassR (scale of the cover radius), particles (share of the pools), fps, shadowEvery (frames between shadow redraws), lod (dinosaur detail bias), memoryMB.
export const PROFILES={
 low:   {name:'low',   pr:1.5,maxPixels:.75e6,shadow:1024,shadowR:34,shadowEvery:2,grass:3600, grassR:.8, trees:1300,rocks:420,view:330,tex:512, texScale:.5, aniso:2,bloom:false,msaa:0,dinos:14,particles:.5, lod:1.5,fps:60, memoryMB:260},
 medium:{name:'medium',pr:2,  maxPixels:1.5e6,shadow:1536,shadowR:46,shadowEvery:1,grass:9000, grassR:1,  trees:2200,rocks:650,view:480,tex:1024,texScale:.5, aniso:4,bloom:true, msaa:0,dinos:22,particles:.8, lod:1.15,fps:60,memoryMB:420},
 high:  {name:'high',  pr:2,  maxPixels:2.6e6,shadow:2048,shadowR:58,shadowEvery:1,grass:17000,grassR:1,  trees:3000,rocks:850,view:680,tex:1024,texScale:1,  aniso:8,bloom:true, msaa:4,dinos:32,particles:1,  lod:1,  fps:60, memoryMB:800},
 ultra: {name:'ultra', pr:2,  maxPixels:4.2e6,shadow:4096,shadowR:72,shadowEvery:1,grass:30000,grassR:1.2,trees:4200,rocks:1100,view:900,tex:1024,texScale:1, aniso:16,bloom:true,msaa:4,dinos:36,particles:1,  lod:.8, fps:120,memoryMB:1400}};
const ORDER=['low','medium','high','ultra'];

// Chip name -> class. 0 software or hopeless, 1 weak phone / old laptop, 2 mid phone / integrated, 3 fast phone / good integrated / older card, 4 strong card.
export function gpuClassOf(name){const s=String(name||'').toLowerCase();let m;
 if(!s)return null;
 if(/swiftshader|llvmpipe|softpipe|software|basic render/.test(s))return 0;
 if(m=/adreno[^0-9x]*(x?\d+)/.exec(s)){if(m[1][0]==='x')return m[1][1]==='2'?3:2;const n=+m[1];return n>=830?3:n>=800?2:n>=730?(n===732||n===735?2:3):n>=700?2:n>=640?2:n>=600?1:n>=540?1:0}
 if(/immortalis/.test(s))return 3;
 if(m=/mali-([tg])(\d+)/.exec(s)){const n=+m[2];if(m[1]==='t')return 0;return n===310||n===31||n<=57||n===68?1:n<=78||n===610||n===615||n===510?2:3}
 if(m=/xclipse (\d+)/.exec(s))return +m[1]>=900?3:2;
 if(/powervr|videocore|tegra/.test(s))return 1;
 if(/apple m\d+ (pro|max|ultra)/.test(s))return 4;if(/apple m\d/.test(s))return 3;
 if(m=/apple a(\d+)/.exec(s))return +m[1]>=15?3:+m[1]>=12?2:1;
 if(/^apple gpu$|apple gpu/.test(s))return null;// Safari hides the model
 if(m=/rtx\s*(a?)(\d{4})/.exec(s))return 4;
 if(m=/gtx\s*(\d{3,4})/.exec(s)){const n=+m[1];return n>=1660||n>=1070&&n<1600?4:n>=950?3:2}
 if(/geforce mx|quadro|geforce/.test(s))return 2;
 if(m=/rx\s*(\d{3,4})/.exec(s)){const n=+m[1];return n>=5600?4:n>=560&&n<1000||n>=5000?3:2}
 if(/custom gpu (0405|0932)|vangogh|sephiroth/.test(s))return 3;// Steam Deck
 if(/radeon.*(6[68]0m|7[468]0m|8[0-9]0m)|z1 extreme|z2/.test(s))return 3;
 if(/radeon|amd/.test(s))return 2;
 if(/arc.*(a[57]\d0|b5\d0)\b/.test(s))return 4;if(/\barc\b|iris.*xe|xe graphics/.test(s))return 3;
 if(/intel/.test(s))return /uhd graphics 60[05]|hd graphics (2|3|4|5)\d{2,3}|hd graphics\b(?! 6)|gma/.test(s)?1:2;
 return null}

const nav=()=>typeof navigator==='undefined'?{userAgent:''}:navigator;
export function device(ua=nav().userAgent,tp=nav().maxTouchPoints||0,scr=typeof screen==='undefined'?{width:1280,height:720}:screen){
 const short=Math.min(scr.width,scr.height),touch=tp>0;
 if(/Nintendo/i.test(ua))return{device:'handheld',os:/Switch 2/i.test(ua)?'switch2':'switch',touch};
 if(/PlayStation/i.test(ua))return{device:'console',os:'playstation',touch:false};
 if(/Xbox/i.test(ua))return{device:'console',os:'xbox',touch:false};
 if(/Valve Steam (GameOverlay|Gamepad|Tenfoot|Deck)|SteamDeck/i.test(ua))return{device:'handheld',os:'steamos',touch};
 if(/iPhone|iPod/.test(ua))return{device:'phone',os:'ios',touch:true};
 if(/iPad/.test(ua)||/Macintosh/.test(ua)&&tp>1)return{device:'tablet',os:'ios',touch:true};// iPads say they are Macs
 if(/Android/i.test(ua))return{device:/Mobile/i.test(ua)&&short<600?'phone':'tablet',os:'android',touch:true};
 if(/CrOS/.test(ua))return{device:'desktop',os:'chromeos',touch};
 return{device:'desktop',os:/Windows/.test(ua)?'windows':/Macintosh/.test(ua)?'macos':/Linux/.test(ua)?'linux':'other',touch}}

// Can the game start at all? Call before downloading. Returns {ok, reason (for grown-ups, plain words), tips[]}.
export function support(){const d=device();let ok=false;
 try{const c=document.createElement('canvas');c.width=c.height=1;const g=c.getContext('webgl2');ok=!!g;g?.getExtension('WEBGL_lose_context')?.loseContext()}catch(e){}
 const tips=[];if(d.os==='xbox')tips.push('In Edge, hold the Menu button and choose "Use game controls" so the controller reaches the game.');
 if(d.os==='ios')tips.push('Turn off Low Power Mode for smoother play.');
 const why={playstation:'The PlayStation browser cannot show 3D web games. Please play on a computer, tablet, phone or Xbox.',switch:'The Nintendo Switch browser cannot run this game. Please play on a computer, tablet, phone or Xbox.'};
 return{ok,...d,reason:ok?'':why[d.os]||(d.os==='switch2'?why.switch:'')||'This browser cannot open WebGL 2, which the game needs. Try the newest Chrome, Edge, Safari or Firefox.',tips}}

// Quick fill-rate test: additive layers of plain arithmetic in a small hidden buffer, read back so the GPU has to finish.
// Blending on purpose: phone GPUs throw away hidden opaque layers and would look far too fast. Never runs longer than ~200 ms after compiling.
export function benchGPU(gl,limit=200){const t00=performance.now(),N=256,ITER=64;let P,fb,tx,va;const out={gflops:0,ms:0,compileMs:0};
 try{const sh=(t,s)=>{const o=gl.createShader(t);gl.shaderSource(o,s);gl.compileShader(o);gl.attachShader(P,o);gl.deleteShader(o)};P=gl.createProgram();
  sh(gl.VERTEX_SHADER,'#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID&1,gl_VertexID>>1)*4.-1.;gl_Position=vec4(p,0.,1.);}');
  sh(gl.FRAGMENT_SHADER,`#version 300 es\nprecision highp float;uniform vec4 k;out vec4 o;void main(){vec4 a=gl_FragCoord*.013+k;for(int i=0;i<${ITER};i++){a=a*a.yzwx+k;a=fract(a)*1.7+.1;}o=a*.001;}`);
  gl.linkProgram(P);if(!gl.getProgramParameter(P,gl.LINK_STATUS))return out;
  va=gl.createVertexArray();gl.bindVertexArray(va);tx=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,tx);gl.texStorage2D(gl.TEXTURE_2D,1,gl.RGBA8,N,N);
  fb=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,fb);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,tx,0);
  gl.viewport(0,0,N,N);gl.disable(gl.DEPTH_TEST);gl.disable(gl.CULL_FACE);gl.disable(gl.SCISSOR_TEST);gl.disable(gl.STENCIL_TEST);gl.colorMask(true,true,true,true);gl.enable(gl.BLEND);gl.blendEquation(gl.FUNC_ADD);gl.blendFunc(gl.ONE,gl.ONE);gl.useProgram(P);
  const u=gl.getUniformLocation(P,'k'),px=new Uint8Array(4),run=n=>{const t=performance.now();for(let i=0;i<n;i++){gl.uniform4f(u,.31+i*.01,.27,.53,.11);gl.drawArrays(gl.TRIANGLES,0,3)}gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,px);return performance.now()-t};
  run(1);out.compileMs=performance.now()-t00;const t0=performance.now();let n=1,ms=run(1),best=0;
  // grow until one batch lasts long enough for a coarse clock (Safari rounds to 1 ms), stopping before the time limit
  for(;;){if(ms>=6)best=Math.max(best,n/ms);if(ms>=24)break;const next=ms<1?n*8:Math.ceil(n*Math.min(8,28/ms));if(performance.now()-t0+ms*next/n>limit||next>4096)break;n=next;ms=run(n)}
  if(!best)best=n/Math.max(ms,.5);out.gflops=best*1000*N*N*ITER*20/1e9;out.ms=performance.now()-t00}
 catch(e){}finally{try{gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindVertexArray(null);gl.deleteFramebuffer(fb);gl.deleteTexture(tx);gl.deleteVertexArray(va);gl.deleteProgram(P);gl.disable(gl.BLEND)}catch(e){}}
 return out}
export const classOfBench=g=>g<25?0:g<180?1:g<650?2:g<2600?3:4;

// Names on the buttons, by standard-mapping index (0 is always the bottom button; Nintendo prints B on it).
export const PAD_LABELS={
 xbox:['A','B','X','Y','LB','RB','LT','RT','View','Menu','LS','RS','Up','Down','Left','Right'],
 playstation:['Cross','Circle','Square','Triangle','L1','R1','L2','R2','Create','Options','L3','R3','Up','Down','Left','Right'],
 nintendo:['B','A','Y','X','L','R','ZL','ZR','-','+','LS','RS','Up','Down','Left','Right']};
export function padKind(id){id=String(id||'').toLowerCase();if(/xbox|xinput|045e|28de|steam/.test(id))return'xbox';if(/054c|dualsense|dualshock|playstation|^wireless controller/.test(id))return'playstation';if(/057e|nintendo|joy-?con|pro controller/.test(id))return'nintendo';return'xbox'}
export function firstPad(){try{for(const p of nav().getGamepads?.()||[])if(p&&p.connected!==false)return p}catch(e){}return null}
export function onPad(cb){// cb(labelSet, gamepad|null) now and whenever a controller appears or leaves. Browsers only reveal a pad after a button press.
 const f=()=>{const p=firstPad();cb(p?padKind(p.id):'keyboard',p)};addEventListener('gamepadconnected',f);addEventListener('gamepaddisconnected',f);f();return()=>{removeEventListener('gamepadconnected',f);removeEventListener('gamepaddisconnected',f)}}

// If the last visit died while loading or soon after (phones kill heavy pages without telling them), start one step lower this time.
const CK='little-roar-boot';
export const crashGuard={
 begin(){let n=0;try{n=+(sessionStorage.getItem(CK)||0);sessionStorage.setItem(CK,n+1)}catch(e){}this.on=true;addEventListener('pagehide',()=>this.ok());return this.count=n},
 ok(){if(!this.on)return;this.on=false;try{sessionStorage.removeItem(CK)}catch(e){}}};// call after ~30 s of healthy play

export function rendererName(gl){let s='';try{s=String(gl.getParameter(gl.RENDERER)||'');const x=/firefox/i.test(nav().userAgent)?null:gl.getExtension('WEBGL_debug_renderer_info');if(x)s=String(gl.getParameter(x.UNMASKED_RENDERER_WEBGL)||s)}catch(e){}return s}

// detect(renderer, {quality:'auto'|tier name, crashes, bench:true}) -> description of this machine. renderer = THREE.WebGLRenderer or a WebGL2 context.
export function detect(renderer,o={}){
 const gl=renderer.getContext?renderer.getContext():renderer,d=device(),name=rendererName(gl),n=nav();let cls=gpuClassOf(name),bench=null;
 if(cls===null||d.os==='xbox'){if(o.bench!==false){bench=benchGPU(gl);renderer.resetState?.();if(bench.gflops)cls=classOfBench(bench.gflops)}if(cls===null)cls=d.device==='phone'?1:2}
 if(/vangogh|sephiroth|custom gpu (0405|0932)/i.test(name)&&d.device==='desktop'){d.device='handheld';d.os='steamos'}
 const mem=n.deviceMemory||0,cores=n.hardwareConcurrency||4,mobile=d.device==='phone'||d.device==='tablet';
 let t=mobile?[0,0,1,cls>=3&&d.device==='tablet'?2:1,2][cls]:[0,0,1,2,3][cls];
 if(d.device==='handheld')t=Math.min(t,1);if(d.os==='xbox')t=Math.min(t,2);// Edge on Xbox is an app: about 1 GB and part of the GPU
 if(mem&&mem<=3||cores<=2)t=0;else if(mem&&mem<=4)t=Math.min(t,1);
 if(gl.getParameter(gl.MAX_TEXTURE_SIZE)<8192)t=Math.min(t,1);
 const auto=ORDER[t];t=Math.max(0,t-(o.crashes||0));if(PROFILES[o.quality])t=ORDER.indexOf(o.quality);
 const tier=ORDER[t],Q={...PROFILES[tier]};
 if(mobile){Q.msaa=0;Q.shadow=Math.min(Q.shadow,1536);Q.aniso=Math.min(Q.aniso,4);Q.texScale=Math.min(Q.texScale,.5);Q.fps=60;if(cls<=1)Q.fps=30}
 if(d.os==='ios'){Q.memoryMB=Math.min(Q.memoryMB,360);Q.maxPixels=Math.min(Q.maxPixels,1.8e6)}
 if(d.device==='console')Q.fps=60;if(cls===0)Q.fps=30;
 const pad=firstPad(),padLabels=pad?padKind(pad.id):d.os==='xbox'?'xbox':d.os==='playstation'?'playstation':d.os.startsWith('switch')?'nintendo':d.os==='steamos'?'xbox':'keyboard';
 return{...d,gpu:name,gpuClass:cls,bench,tier,autoTier:auto,Q,maxPixelRatio:Q.pr,memoryMB:Q.memoryMB,mobile,gamepad:!!pad,padLabels,cores,deviceMemory:mem||null,
  timer:!!gl.getExtension('EXT_disjoint_timer_query_webgl2'),parallelCompile:!!gl.getExtension('KHR_parallel_shader_compile')}}

// The pixel ratio to use for a window size: sharp on small phone screens, capped on 4K monitors. scale = Governor resolution (0..1).
export function pixelRatio(Q,w,h,dpr=globalThis.devicePixelRatio||1,scale=1){return Math.max(.5,Math.min(dpr,Q.pr,Math.sqrt(Q.maxPixels/(w*h))))*scale}
