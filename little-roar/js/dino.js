// The dinosaurs. Each static mesh gets a skeleton built from measured joints when it is first used; the GPU skins it, so shadows,
// normals and hit capsules all follow the same bones. Feet are planted in the world and solved with IK, so they never skate.
import {dinoTextures,dinoMask,dinoUniforms,dinoFragEdit,setDino} from './dinomat.js';
import * as T from 'three';
import {clamp,lerp,smooth,damp,angDiff,rand,pick,V,TAU,haze} from './util.js';
import {deq,POI,HALF} from './world.js';
const {sin,cos,abs,min,max,hypot,sqrt,exp,floor,PI,sign,acos,atan2}=Math;

// ---- species -----------------------------------------------------------------------------------------------------------
// walk/run/dash m/s · turn rad/s · see = sight in metres · ride = seat on the resting model · sf = sounds {n names, r pitch, v volume, m range}
export const SPECIES={
 raptor:{name:'Velociraptor',diet:'meat',hp:130,speed:7,walk:1.5,run:7,dash:10,turn:4.6,acc:16,dmg:8,see:34,food:'jerky',baseLen:4,ride:{y:1.12,z:.3},rad:.55,atk:['bite','leap'],
  fact:'Velociraptor had feathers! Little bumps on its arm bone show where they were anchored, but it could not fly.',sf:{n:['raptor','raptor2'],r:1,v:.7,m:60}},
 dilo:{name:'Dilophosaurus',diet:'meat',hp:150,speed:6.4,walk:1.5,run:6.4,dash:8.5,turn:3.8,acc:13,dmg:9,see:28,food:'jerky',baseLen:5.5,ride:{y:1.4,z:1.05},rad:.6,atk:['bite','leap'],nightSee:1.5,
  fact:'Dilophosaurus wore two tall crests on its head. They were filled with air pockets, a bit like bubble wrap.',sf:{n:['raptor2','raptor'],r:1.3,v:.65,m:60}},
 allo:{name:'Allosaurus',diet:'meat',hp:480,speed:7,walk:1.8,run:5.6,dash:9.2,turn:2.1,acc:8,dmg:18,see:42,food:'jerky',baseLen:9,ride:{y:2.72,z:.35},rad:1.15,heavy:.3,atk:['bite','charge'],
  fact:'Allosaurus grew new teeth its whole life. When an old tooth fell out, a fresh one was ready to replace it.',sf:{n:['roar_mid','roar_mid2'],r:1,v:.9,m:110}},
 trex:{name:'Tyrannosaurus rex',diet:'meat',hp:900,speed:6.4,walk:2.1,run:5.4,dash:8.6,turn:1.5,acc:6,dmg:26,see:50,food:'jerky',baseLen:12,ride:{y:4.42,z:1.7},rad:1.7,heavy:.8,atk:['bite','charge','stomp'],
  fact:'T. rex had teeth as long as bananas and one of the strongest bites of any land animal ever.',sf:{n:['roar_big'],r:1,v:1.2,m:170}},
 trike:{name:'Triceratops',diet:'plants',hp:560,speed:6,walk:1.25,run:4.6,dash:8.6,turn:1.9,acc:7,dmg:18,see:26,food:'treat',baseLen:7.5,ride:{y:2.95,z:.6},rad:1.25,heavy:.4,atk:['headbutt','charge'],
  fact:'Triceratops had a beak like a parrot, and one of the biggest skulls of any land animal.',sf:{n:['herb','herb2'],r:.85,v:.8,m:80}},
 stego:{name:'Stegosaurus',diet:'plants',hp:460,speed:4,walk:1.05,run:3.4,dash:4.4,turn:1.7,acc:5,dmg:18,see:22,food:'treat',baseLen:7,ride:{y:2.3,z:1.02},rad:1,heavy:.3,atk:['tailswipe'],
  fact:'Stegosaurus was as big as a van, but its brain was only about as big as a plum.',sf:{n:['herb2','herb'],r:.95,v:.75,m:75}},
 anky:{name:'Ankylosaurus',diet:'plants',hp:620,speed:4,walk:1,run:3.2,dash:4.2,turn:1.8,acc:5,dmg:20,see:20,food:'treat',baseLen:6,ride:{y:2.42,z:.35},rad:1.1,heavy:.32,atk:['tailswipe'],
  fact:'Ankylosaurus had armour on its back and a heavy club on its tail. The biggest clubs could swing hard enough to break bones.',sf:{n:['herb','herb2'],r:.72,v:.75,m:75}},
 bronto:{name:'Brachiosaurus',diet:'plants',hp:1800,speed:4,walk:1.6,run:2.8,dash:4.6,turn:.55,acc:2.2,dmg:0,see:30,food:'treat',baseLen:20,ride:{y:6.1,z:3.2},rad:2.5,heavy:1.2,atk:[],
  fact:'Brachiosaurus had front legs longer than its back legs. Its name means "arm lizard".',sf:{n:['bronto'],r:1,v:1,m:180}}};
export const STATES='idle graze wander alert flee stalk charge attack stagger down follow guard ridden sleep dead'.split(' ');

// ---- measured skeletons: every point is [z,y,x] on the resting mesh --------------------------------------------------------
// leg = [side, hip, knee, ankle, ball, toe, restToeDown]; hz = where the ball of the foot belongs when standing; jaw = [hinge z,y, tip z,y, closing angle]
const RIG={
 raptor:{mx:-.115,sole:.07,hz:[-.1],pel:[-.15,.93],spn:[.28,.92],che:[.62,.88],neck:[[.92,.9],[1.24,.94]],head:[1.53,1.02],snout:[2,.97],tail:[[-.5,1],[-.82,1.1],[-1.15,1.19],[-1.5,1.32],[-1.78,1.46]],tip:[-2,1.6],
  legs:[[1,[-.18,.9,.17],[-.03,.55,.22],[-.5,.33,.25],[-.38,.08,.27],[-.05,.02,.27],0],[-1,[-.18,.9,-.17],[.05,.56,-.22],[-.3,.31,-.25],[-.17,.08,-.27],[.18,.02,-.27],0]],
  arms:[[[.62,.86,.22],[.44,.64,.33],[.95,.75,.62]],[[.62,.86,-.22],[.43,.64,-.38],[.95,.58,-.43]]],jaw:[1.66,.945,1.99,.915,.06],r:[.2,.13],gain:[1.08,1.02,.95],rough:.62},
 dilo:{sole:.06,hz:[.5],pel:[.6,1.17],spn:[1.05,1.12],che:[1.42,1.08],neck:[[1.7,1.24],[2,1.5]],head:[2.27,1.6],snout:[2.75,1.55],tail:[[.1,1.13],[-.55,1.1],[-1.15,1.22],[-1.7,1.42],[-2.25,1.53]],tip:[-2.75,1.43],
  legs:[[1,[.61,1.16,.13],[.57,.73,.16],[.23,.39,.17],[.27,.08,.17],[.42,.02,.18],0],[-1,[.61,1.16,-.13],[.57,.73,-.16],[.23,.39,-.17],[.27,.08,-.17],[.42,.02,-.18],0]],
  arms:[[[1.62,1.08,.2],[1.5,.85,.22],[1.44,.65,.22]],[[1.62,1.08,-.2],[1.5,.85,-.22],[1.44,.65,-.22]]],jaw:[2.2,1.47,2.72,1.375,.44],r:[.2,.1],gain:[1.7,1.6,1.35],rough:.6},
 allo:{sole:.14,hz:[-.1],pel:[-.2,2.1],spn:[.5,2.05],che:[1.25,1.98],neck:[[2.05,2.12],[2.8,2.4]],head:[3.4,2.48],snout:[4.5,2.25],tail:[[-.95,2.08],[-1.75,2.16],[-2.55,2.34,-.12],[-3.3,2.52,-.26],[-3.95,2.7,-.38]],tip:[-4.5,2.85,-.47],
  legs:[[1,[-.2,1.95,.45],[.22,1.38,.55],[-.5,.63,.56],[-.37,.15,.58],[.42,.06,.6],0],[-1,[-.32,1.92,-.45],[-.52,1.14,-.55],[-1.62,.62,-.56],[-1.5,.16,-.58],[-.72,.08,-.6],0]],
  arms:[[[1.45,1.92,.55],[1.15,1.3,.68],[2.45,1.28,.62]],[[1.45,1.92,-.55],[1.15,1.3,-.68],[2.45,1.28,-.62]]],jaw:[3.52,2.22,4.42,1.9,.5],r:[.42,.22],gain:[1.5,1.32,1.18],rough:.58},
 trex:{sole:.15,hz:[.8],pel:[.45,2.9],spn:[1.4,3.12],che:[2.25,3.35],neck:[[2.85,3.95],[3.5,4.4]],head:[4.28,4.62],snout:[6,4.3],tail:[[-.8,2.92,-.05],[-1.8,2.88,-.18],[-2.9,2.83,-.34],[-3.95,2.65,-.48],[-5,2.25,-.6]],tip:[-6,1.65,-.68],
  legs:[[1,[.66,2.7,.7],[1.2,1.85,.85],[1.06,.72,.85],[1.45,.18,.9],[2.1,.1,1],.0],[-1,[.5,2.7,-.7],[.75,1.5,-.85],[-.45,.5,-.85],[-.16,.17,-.9],[.35,.1,-.95],0]],
  arms:[[[2.85,3.05,.6],[2.78,2.4,.7],[3.62,2.2,.6]],[[2.85,3.05,-.55],[2.78,2.4,-.66],[3.55,2.1,-.55]]],jaw:[4.72,4.12,5.92,3.78,.43],r:[.75,.32],gain:[1.12,1.1,1.02],rough:.62},
 trike:{sole:.1,hz:[-.2,1.24],pel:[-.35,1.95],spn:[.4,1.98],che:[1.05,1.85],neck:[[1.5,1.78]],head:[1.88,1.76],snout:[3.45,1.1],tail:[[-1.1,2.02],[-1.75,1.96],[-2.3,1.83],[-2.8,1.71],[-3.25,1.63]],tip:[-3.75,1.84],
  legs:[[1,[-.44,1.8,.72],[-.24,1.08,.8],[-.35,.36,.82],[-.2,.1,.82],[0,.04,.82],0],[-1,[-.44,1.8,-.72],[-.24,1.08,-.8],[-.35,.36,-.82],[-.2,.1,-.82],[0,.04,-.82],0],[1,[1.1,1.5,.66],[.9,.95,.8],[1.14,.36,.82],[1.28,.1,.83],[1.5,.04,.83],0],[-1,[1.1,1.5,-.66],[.9,.95,-.8],[1.14,.36,-.82],[1.28,.1,-.83],[1.5,.04,-.83],0]],
  r:[.55,.4],gain:[2.1,1.9,1.65],rough:.8},
 stego:{sole:.09,hz:[-.34,1.06],pel:[-.35,1.6],spn:[.3,1.65],che:[.95,1.4],neck:[[1.5,1.32],[2.1,1.25]],head:[2.64,1.3],snout:[3.5,1.05],tail:[[-.95,1.6],[-1.5,1.56],[-2.05,1.54],[-2.55,1.54],[-3,1.56]],tip:[-3.5,1.6],
  legs:[[1,[-.36,1.55,.42],[-.34,.92,.53],[-.52,.32,.56],[-.36,.1,.56],[-.2,.04,.56],0],[-1,[-.36,1.55,-.42],[-.34,.92,-.53],[-.52,.32,-.56],[-.36,.1,-.56],[-.2,.04,-.56],0],[1,[1.1,1.15,.4],[.85,.69,.5],[.97,.27,.54],[1.09,.09,.55],[1.24,.04,.55],0],[-1,[1.1,1.15,-.4],[.85,.69,-.5],[.97,.27,-.54],[1.09,.09,-.55],[1.24,.04,-.55],0]],
  r:[.42,.28],gain:[2.2,1.95,1.6],rough:.74},
 anky:{sole:.07,hz:[-.08,1.28],pel:[-.15,1.55],spn:[.4,1.6],che:[1,1.5],neck:[[1.65,1.3]],head:[2.1,1.27],snout:[3,1.05],tail:[[-.7,1.62],[-1.1,1.66],[-1.5,1.68],[-1.85,1.68],[-2.14,1.66]],tip:[-3,1.58],
  legs:[[1,[-.15,1.2,.42],[-.1,.78,.48],[-.19,.27,.52],[-.08,.08,.53],[.08,.03,.53],0],[-1,[-.15,1.2,-.42],[-.1,.78,-.48],[-.19,.27,-.52],[-.08,.08,-.53],[.08,.03,-.53],0],[1,[1.3,1.2,.42],[1.18,.76,.48],[1.2,.28,.52],[1.3,.08,.53],[1.42,.03,.53],0],[-1,[1.3,1.2,-.42],[1.18,.76,-.48],[1.2,.28,-.52],[1.3,.08,-.53],[1.42,.03,-.53],0]],
  jaw:[2.6,1,2.96,.86,.36],r:[.34,.26],gain:[1.75,1.55,1.25],rough:.82},
 bronto:{sole:.2,hz:[.1,3.95],pel:[0,4.25],spn:[1.7,4.15],che:[3.3,4.35],neck:[[4.9,4.9,-.12],[5.9,6.15,-.28],[6.75,7.55,-.4],[7.6,8.75,-.48]],head:[8.55,9.45,-.53],snout:[10,8.95,-.55],tail:[[-1.7,4.2],[-3.4,3.88,-.1],[-5.1,3.52,-.25],[-6.8,3.25,-.4],[-8.4,3.25,-.5]],tip:[-10,4.1,-.5],
  legs:[[1,[.3,3.9,.95],[.85,2.35,1.1],[.12,1,1.15],[.42,.52,1.15],[.7,.36,1.15],.26],[-1,[.1,3.9,-.95],[-.1,1.85,-1.1],[-.47,.62,-1.1],[-.22,.2,-1.1],[.25,.05,-1.1],0],[1,[3.55,4.3,1.05],[3.32,2.6,1.2],[3.36,.8,1.25],[3.52,.2,1.25],[3.8,.05,1.25],0],[-1,[3.55,4.2,-1],[4.1,1.95,-1.05],[5.15,.75,-1.05],[5.4,.3,-1.05],[5.75,.25,-1.05],-.24,.915]],
  r:[1,.6],gain:[1.7,1.6,1.32],rough:.72}};

// ---- tiny matrix kit on flat arrays, row major ------------------------------------------------------------------------------
const E=new Float64Array(9),F=new Float64Array(9);
const eul=(o,y,p,r)=>{const cy=cos(y),sy=sin(y),cx=cos(p),sx=-sin(p),cz=cos(r),sz=sin(r);o[0]=cy*cz+sy*sx*sz;o[1]=-cy*sz+sy*sx*cz;o[2]=sy*cx;o[3]=cx*sz;o[4]=cx*cz;o[5]=-sx;o[6]=-sy*cz+cy*sx*sz;o[7]=sy*sz+cy*sx*cz;o[8]=cy*cx};
const mul=(O,o,A,a,B,b)=>{const a0=A[a],a1=A[a+1],a2=A[a+2],a3=A[a+3],a4=A[a+4],a5=A[a+5],a6=A[a+6],a7=A[a+7],a8=A[a+8];for(let c=0;c<3;c++){const x=B[b+c],y=B[b+3+c],z=B[b+6+c];O[o+c]=a0*x+a1*y+a2*z;O[o+3+c]=a3*x+a4*y+a5*z;O[o+6+c]=a6*x+a7*y+a8*z}};
const basis=(O,o,dx,dy,dz,nx,ny,nz)=>{O[o]=dx;O[o+3]=dy;O[o+6]=dz;O[o+1]=nx;O[o+4]=ny;O[o+7]=nz;O[o+2]=dy*nz-dz*ny;O[o+5]=dz*nx-dx*nz;O[o+8]=dx*ny-dy*nx};
const mulT=(O,o,A,B,b)=>{for(let r=0;r<3;r++)for(let c=0;c<3;c++)O[o+r*3+c]=A[r*3]*B[b+c*3]+A[r*3+1]*B[b+c*3+1]+A[r*3+2]*B[b+c*3+2]};
const MAXB=26;

// ---- textures: all parts of a species share one atlas, so a dinosaur is a single draw call --------------------------------------
const TILE={raptor:[256,256,1024,512],dilo:[256,256,256,256,512,1024],allo:[512,256,256,1024],trex:[1024,256,256],trike:[1024],stego:[1024],anky:[1024,256],bronto:[256,1024,1024,512]};
const cvs=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
function fillGutter(g,s){// empty space between UV islands takes the colour of the nearest skin: no dark seams
 const id=g.getImageData(0,0,s,s),d=id.data,B=16,n=s/B,c=new Float32Array(n*n*4);
 for(let y=0;y<s;y++)for(let x=0;x<s;x++){const i=(y*s+x)*4;if(d[i]+d[i+1]+d[i+2]>42){const k=((y/B|0)*n+(x/B|0))*4;c[k]+=d[i];c[k+1]+=d[i+1];c[k+2]+=d[i+2];c[k+3]++}}
 for(let i=0;i<n*n;i++){const w=c[i*4+3];if(w){c[i*4]/=w;c[i*4+1]/=w;c[i*4+2]/=w;c[i*4+3]=1}}
 for(let p=0;p<8;p++){const o=c.slice();for(let y=0;y<n;y++)for(let x=0;x<n;x++){const k=(y*n+x)*4;if(o[k+3])continue;let r=0,q=0,b=0,w=0;for(let j=-1;j<2;j++)for(let i=-1;i<2;i++){const u=x+i,v=y+j;if(u<0||v<0||u>=n||v>=n)continue;const m=(v*n+u)*4;if(o[m+3]){r+=o[m];q+=o[m+1];b+=o[m+2];w++}}if(w){c[k]=r/w;c[k+1]=q/w;c[k+2]=b/w;c[k+3]=1}}}
 for(let y=0;y<s;y++)for(let x=0;x<s;x++){const i=(y*s+x)*4;if(d[i]+d[i+1]+d[i+2]<=42){const k=((y/B|0)*n+(x/B|0))*4;if(c[k+3]){d[i]=c[k];d[i+1]=c[k+1];d[i+2]=c[k+2]}}}
 g.putImageData(id,0,0)}
function relief(src,s){// a normal map from the painted light and dark of the skin, for parts that came without one
 const c=cvs(s,s),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(src,0,0,s,s);const id=g.getImageData(0,0,s,s),d=id.data,L=new Float32Array(s*s);for(let i=0;i<s*s;i++)L[i]=(d[i*4]*.3+d[i*4+1]*.55+d[i*4+2]*.15)/255;
 const at=(x,y)=>L[((y+s)%s)*s+(x+s)%s];for(let y=0;y<s;y++)for(let x=0;x<s;x++){const dx=(at(x+1,y)-at(x-1,y))*2.6,dy=(at(x,y+1)-at(x,y-1))*2.6,k=1/sqrt(dx*dx+dy*dy+1),i=(y*s+x)*4;d[i]=(-dx*k*.5+.5)*255;d[i+1]=(dy*k*.5+.5)*255;d[i+2]=(k*.5+.5)*255;d[i+3]=255}g.putImageData(id,0,0);return c}
function atlas(kind,mats,tex){
 const sz=TILE[kind],k=tex>=1024?1:.5,big=sz.filter(s=>s===1024).length,small=sz.length>big,W=(big*1024+(small?512:0))*k,H=1024*k;
 const cc=cvs(W,H),cn=cvs(W,H),g=cc.getContext('2d',{willReadFrequently:true}),h=cn.getContext('2d');h.fillStyle='rgb(128,128,255)';h.fillRect(0,0,W,H);
 const pos=[];let bx=0,sy=0,q=0;sz.forEach((s,i)=>{if(s===1024){pos[i]=[bx,0,1024];bx+=1024}});const sx=big*1024;sz.forEach((s,i)=>{if(s===512){pos[i]=[sx,sy,512];sy+=512}});sz.forEach((s,i)=>{if(s===256){pos[i]=[sx+(q%2)*256,sy+(q>>1)*256,256];q++}});
 mats.forEach((m,i)=>{const[x,y,s0]=pos[i],s=s0*k,X=x*k,Y=y*k;g.fillStyle='#'+m.color.getHexString();
  if(!m.map){g.fillRect(X,Y,s,s);return}
  const t=cvs(s,s),c=t.getContext('2d',{willReadFrequently:true});c.drawImage(m.map.image,0,0,s,s);
  if(s0===1024&&(kind==='raptor'||kind==='allo'||kind==='bronto'))fillGutter(c,s);
  if(kind==='raptor'&&s0===1024){const id=c.getImageData(0,0,s,s),d=id.data;for(let j=0;j<d.length;j+=4){const e=smooth(2,26,min(d[j+1],d[j+2])-d[j]);if(e>0){const l=(d[j]+d[j+1]+d[j+2])/3;d[j]=lerp(d[j],l*.95+22,e);d[j+1]=lerp(d[j+1],l*.42+8,e);d[j+2]=lerp(d[j+2],l*.2+6,e)}}c.putImageData(id,0,0)}// our own markings: dark rust saddle
  if(m.color.r<.97||m.color.g<.97){c.globalCompositeOperation='multiply';c.fillStyle='#'+m.color.getHexString();c.fillRect(0,0,s,s)}
  g.drawImage(t,X,Y);if(m.normalMap)h.drawImage(m.normalMap.image,X,Y,s,s);else if(s0>=512&&kind==='bronto')h.drawImage(relief(t,s),X,Y)});
 const mk=(c,srgb)=>{const t=new T.CanvasTexture(c);t.flipY=false;t.generateMipmaps=true;t.minFilter=T.LinearMipmapLinearFilter;t.anisotropy=4;if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t};
 return{map:mk(cc,true),nor:mk(cn,false),uv:pos.map(([x,y,s])=>[x*k/W,y*k/H,s*k/W,s*k/H])}}

// ---- rig: one skeleton, skin weights, atlas and hit capsules per species ----------------------------------------------------------
const p3=a=>[a[2]||0,a[1],a[0]];
const segD=(p,a,b,o)=>{const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],l=dx*dx+dy*dy+dz*dz;let t=((p[0]-a[0])*dx+(p[1]-a[1])*dy+(p[2]-a[2])*dz)/l;o.raw=t;t=clamp(t);o.t=t;return o.d=hypot(p[0]-a[0]-dx*t,p[1]-a[1]-dy*t,p[2]-a[2]-dz*t)};
function buildRig(kind,A,tex){
 const D=RIG[kind],sp=SPECIES[kind],len=sp.baseLen,N=D.neck.length,quad=D.legs.length===4;
 // bones
 const J=[],par=[],add=(p,q)=>{J.push(p);par.push(q);return J.length-1};
 add(p3(D.pel),-1);add(p3(D.spn),0);add(p3(D.che),1);for(let i=0;i<N;i++)add(p3(D.neck[i]),2+i);const HD=add(p3(D.head),2+N),JW=add(D.jaw?[(D.head[2]||0),D.jaw[1],D.jaw[0]]:p3(D.head),HD);
 const T0=J.length;for(let i=0;i<5;i++)add(p3(D.tail[i]),i?T0+i-1:0);
 const L0=J.length,legs=D.legs.map((l,i)=>{const front=i>1,P=front?2:0,q=l.slice(1,6).map(p3),b=add(q[0],P);add(q[1],b);add(q[2],b+1);
  const[h,k,a]=q,ax=[a[0]-h[0],a[1]-h[1],a[2]-h[2]],D0=hypot(...ax);ax.forEach((v,j)=>ax[j]=v/D0);let kv=[k[0]-h[0],k[1]-h[1],k[2]-h[2]];const pr=kv[0]*ax[0]+kv[1]*ax[1]+kv[2]*ax[2];let po=[kv[0]-ax[0]*pr,kv[1]-ax[1]*pr,kv[2]-ax[2]*pr];const pl=hypot(...po);
  if(pl<.03*D0||(po[2]>0)===front){po=[0,0,front?-1:1];const e=po[2]*ax[2];po=[-ax[0]*e,-ax[1]*e,po[2]-ax[2]*e]}const pm=hypot(...po);po=po.map(v=>v/pm);
  const n=[ax[1]*po[2]-ax[2]*po[1],ax[2]*po[0]-ax[0]*po[2],ax[0]*po[1]-ax[1]*po[0]],ls=l[7]||1;const L1=hypot(...kv),sk=[a[0]-k[0],a[1]-k[1],a[2]-k[2]],L2=hypot(...sk);
  const B1=new Float64Array(9),B2=new Float64Array(9);const orth=(B,d,l)=>{const u=d.map(v=>v/l),e=n[0]*u[0]+n[1]*u[1]+n[2]*u[2];let m=n.map((v,j)=>v-u[j]*e);const ml=hypot(...m);m=m.map(v=>v/ml);basis(B,0,u[0],u[1],u[2],m[0],m[1],m[2])};orth(B1,kv,L1);orth(B2,sk,L2);
  return{side:l[0],front,P,b,q,n,ls,L1:L1*ls,L2:L2*ls,B1,B2,p0:l[6],hx:abs(q[3][0]),hz:D.hz[front?1:0],fv:[a[0]-q[3][0],a[1]-q[3][1],a[2]-q[3][2]]}});
 const A0=J.length;(D.arms||[]).forEach(a=>{const b=add(p3(a[0]),2);add(p3(a[1]),b)});const nb=J.length;
 // merge the parts
 const src=[];A.glb[kind].scene.updateMatrixWorld(true);A.glb[kind].scene.traverse(m=>{if(m.isMesh)src.push(m)});const sk=dinoTextures(kind,A.glb[kind]),at={map:sk.map,nor:sk.normalMap,uv:src.map(()=>[0,0,1,1]),tex:A.tex};D.gain=[1.35,1.35,1.35];
 let nv=0,ni=0;const gs=src.map(m=>{const g=deq(m);nv+=g.attributes.position.count;ni+=g.index.count;return g});
 const pos=new Float32Array(nv*3),nor=new Float32Array(nv*3),uv=new Float32Array(nv*2),mt=new Float32Array(nv*2),idx=new Uint16Array(ni);let o=0,io=0;
 gs.forEach((g,i)=>{const m=src[i].material,p=g.attributes.position,q=g.attributes.normal,w=g.attributes.uv,r=at.uv[i];let M=null;if(m.map){m.map.updateMatrix();M=m.map.matrix.elements}
  const small=TILE[kind][i]<1024&&!/head|garras/i.test(src[i].name+m.name),eye=/eye|^material$|032|Material_4/i.test(m.name)&&small,rg=eye?.12:small?.4:D.rough;
  for(let v=0;v<p.count;v++){const j=o+v;pos[j*3]=p.getX(v)-(D.mx||0);pos[j*3+1]=p.getY(v);pos[j*3+2]=p.getZ(v);nor[j*3]=q.getX(v);nor[j*3+1]=q.getY(v);nor[j*3+2]=q.getZ(v);let a=.5,b=.5;if(M){const x=w.getX(v),y=w.getY(v);a=M[0]*x+M[3]*y+M[6];b=M[1]*x+M[4]*y+M[7]}const e=.004;uv[j*2]=r[0]+clamp(a,e,1-e)*r[2];uv[j*2+1]=r[1]+clamp(b,e,1-e)*r[3];mt[j*2]=rg}
  const ix=g.index;for(let v=0;v<ix.count;v++)idx[io+v]=ix.getX(v)+o;o+=p.count;io+=ix.count});
 // weld by position so weights flow over UV seams, and find loose pieces (eyes, teeth, claws)
 const key=new Map(),wid=new Uint32Array(nv),rep=[];const wq=1/(len*3e-4);for(let v=0;v<nv;v++){const k=Math.round(pos[v*3]*wq)+'_'+Math.round(pos[v*3+1]*wq)+'_'+Math.round(pos[v*3+2]*wq);let w=key.get(k);if(w===undefined){w=rep.length;key.set(k,w);rep.push(v)}wid[v]=w}
 for(let i=0;i<ni;i+=3){// sliver triangles that face the wrong way get turned round
  const a=idx[i]*3,b=idx[i+1]*3,c=idx[i+2]*3,ux=pos[b]-pos[a],uy=pos[b+1]-pos[a+1],uz=pos[b+2]-pos[a+2],vx=pos[c]-pos[a],vy=pos[c+1]-pos[a+1],vz=pos[c+2]-pos[a+2],x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx;if(x*(nor[a]+nor[b]+nor[c])+y*(nor[a+1]+nor[b+1]+nor[c+1])+z*(nor[a+2]+nor[b+2]+nor[c+2])<0){const t=idx[i+1];idx[i+1]=idx[i+2];idx[i+2]=t}}
 const side=new Int8Array(nv);for(let v=0;v<nv;v++)for(let i=0;i<legs.length;i++){const l=legs[i];if(pos[v*3+1]<l.q[1][1]*.8&&pos[v*3]*l.side>.01*len&&abs(pos[v*3+2]-l.q[2][2])<len*.2)side[v]=i+1}
 for(let i=0;i<ni;i+=3){const a=side[idx[i]],b=side[idx[i+1]],c=side[idx[i+2]];if(a&&b&&a!==b||b&&c&&b!==c||a&&c&&a!==c)idx[i+1]=idx[i+2]=idx[i]}// stray webs between two feet
 const nw=rep.length,uf=new Int32Array(nw).map((_,i)=>i),find=a=>{while(uf[a]!==a)a=uf[a]=uf[uf[a]];return a},ed=new Uint32Array(ni*2);let ne=0;
 for(let i=0;i<ni;i+=3){if(idx[i]===idx[i+1])continue;const a=wid[idx[i]],b=wid[idx[i+1]],c=wid[idx[i+2]];uf[find(a)]=find(b);uf[find(b)]=find(c);ed[ne++]=a;ed[ne++]=b;ed[ne++]=b;ed[ne++]=c;ed[ne++]=c;ed[ne++]=a}
 // trunk: arc length along tail > hips > chest > neck > head; every boundary is a soft step, so the weights always add up to one
 const line=[p3(D.tip),...[4,3,2,1,0].map(i=>J[T0+i]),J[0],J[1],J[2]];for(let i=0;i<N;i++)line.push(J[3+i]);line.push(J[HD],p3(D.snout));
 const sb=[T0+4,T0+3,T0+2,T0+1,T0,0,0,1,2];for(let i=0;i<N;i++)sb.push(3+i);sb.push(HD);const ns=sb.length,sl=[],ss=[0];for(let i=0;i<ns;i++){sl.push(hypot(line[i+1][0]-line[i][0],line[i+1][1]-line[i][1],line[i+1][2]-line[i][2]));ss.push(ss[i]+sl[i])}
 const W=new Float32Array(nw*nb),q={},pt=[0,0,0],near=new Float32Array(nw).fill(9),caps=[];
 const capSeg=[];for(let i=0;i<ns;i++)capSeg.push({a:line[i],b:line[i+1],ba:sb[i],part:i<5?'tail':sb[i]===HD?'head':sb[i]>2?'neck':'body',v:[]});
 const lineY=z=>{const j=D.jaw;return j[1]+(z-j[0])*(j[3]-j[1])/(j[2]-j[0])};
 const belly=[];
 for(let w=0;w<nw;w++){const v=rep[w];pt[0]=pos[v*3];pt[1]=pos[v*3+1];pt[2]=pos[v*3+2];let bd=1e9,s=0,bi=0;for(let i=0;i<ns;i++){segD(pt,line[i],line[i+1],q);const t=i===0||i===ns-1?q.t:q.t;if(q.d<bd){bd=q.d;s=ss[i]+t*sl[i];bi=i}}
  const base=w*nb;let prev=1;for(let i=1;i<=ns;i++){let S=0;if(i<ns){if(sb[i]===sb[i-1])continue;const hd=sb[i]===HD,h=(hd?.3:.55)*min(sl[i-1],sl[i]);S=smooth(ss[i]-h,ss[i]+h,s)}let bn=sb[i-1];W[base+bn]+=prev-S;prev=S}
  if(kind==='trike'){const fr=smooth(1.6,1.74,pt[2])*max(smooth(.5,.66,abs(pt[0])),smooth(2.42,2.55,pt[1]));if(fr>0){for(let b=0;b<nb;b++)W[base+b]*=1-fr;W[base+HD]+=fr}}
  if(D.jaw){const jl=D.jaw[2]-D.jaw[0],f=smooth(-.02,.16,(pt[2]-D.jaw[0])/jl)*(pt[1]<lineY(pt[2])?1:0);if(f>0){const h=W[base+HD]*f;W[base+HD]-=h;W[base+JW]+=h}}
  // limbs
  let bm=0,bl=null,bt=0,isArm=0;const R1=D.r[0],R2=D.r[1];
  for(const l of legs){if(pt[0]*l.side<=(pt[1]<l.q[1][1]?0:-.02*len))continue;const R=l.front?R2*1.25:R1;let d=1e9,t=0;for(let i=0;i<4;i++){segD(pt,l.q[i],l.q[i+1],q);if(q.d<d){d=q.d;t=i+(i===0?min(1,q.raw):q.t)}}
   const below=pt[1]<l.q[1][1]&&d<R*1.5&&(quad||t>1);const m=below?1:smooth(quad?-.12:-.3,quad?.8:1,t)*(1-smooth(R*.9,R*(quad?1.65:1.9),d));if(m>bm){bm=m;bl=l;bt=t}}
  (D.arms||[]).forEach((a,i)=>{const e=a.map(p3);if(pt[0]*(i?-1:1)<=0)return;let d=1e9,t=0;for(let k=0;k<2;k++){segD(pt,e[k],e[k+1],q);if(q.d<d){d=q.d;t=k+(k?q.t:min(1,q.raw))}}const R=R2*.8,m=smooth(-.05,.4,t)*(1-smooth(R,R*1.6,t>.5?d*.6:d));if(m>bm){bm=m;bl=null;isArm=A0+i*2+1;bt=t}});
  if(bm>0){for(let b=0;b<nb;b++)W[base+b]*=1-bm;if(isArm&&!bl){const e=smooth(.75,1.25,bt);W[base+isArm-1]+=bm*(1-e);W[base+isArm]+=bm*e}else{const k=smooth(.68,1.32,bt),a=smooth(1.75,2.12,bt);W[base+bl.b]+=bm*(1-k);W[base+bl.b+1]+=bm*(k-a);W[base+bl.b+2]+=bm*a}}
  if(bm<.3){capSeg[bi].v.push(bd);if(sb[bi]<3)belly.push(pt[1],abs(pt[0]))}else if(bl){(bl.c=bl.c||[[],[]])[bt<1?0:1].push(0)}
  mt[v*2+1]=(1-bm)*(sb[bi]<3?1:0)}
 // smooth the weights over the surface: joints crease like skin instead of tearing
 const deg=new Float32Array(nw);for(let i=0;i<ne;i++)deg[ed[i]]++;let cur=W,tmp=new Float32Array(nw*nb);
 for(let it=0;it<(quad?8:22);it++){tmp.fill(0);for(let i=0;i<ne;i+=2){const a=ed[i]*nb,b=ed[i+1]*nb;for(let k=0;k<nb;k++){tmp[a+k]+=cur[b+k];tmp[b+k]+=cur[a+k]}}for(let w=0;w<nw;w++){const c=deg[w]||1,b=w*nb;for(let k=0;k<nb;k++)cur[b+k]=cur[b+k]*.4+tmp[b+k]/c*.6}}
 // loose little pieces move as one
 const cp=new Map();for(let w=0;w<nw;w++){const r=find(w);let c=cp.get(r);if(!c)cp.set(r,c={l:[],a:[9e9,9e9,9e9],b:[-9e9,-9e9,-9e9]});c.l.push(w);for(let k=0;k<3;k++){const x=pos[rep[w]*3+k];c.a[k]=min(c.a[k],x);c.b[k]=max(c.b[k],x)}}
 for(const c of cp.values()){if(hypot(c.b[0]-c.a[0],c.b[1]-c.a[1],c.b[2]-c.a[2])>len*.13||c.l.length>nw*.2)continue;const m=new Float32Array(nb);for(const w of c.l)for(let k=0;k<nb;k++)m[k]+=W[w*nb+k]/c.l.length;for(const w of c.l)W.set(m,w*nb)}
 const sI=new Uint8Array(nv*4),sW=new Uint8Array(nv*4),ord=[];for(let v=0;v<nv;v++){const b=wid[v]*nb;ord.length=0;for(let k=0;k<nb;k++)if(W[b+k]>.004)ord.push(k);ord.sort((x,y)=>W[b+y]-W[b+x]);let s=0;for(let k=0;k<4&&k<ord.length;k++)s+=W[b+ord[k]];let left=255;for(let k=3;k>=0;k--){if(k>=ord.length){sI[v*4+k]=0;continue}const x=k?Math.round(W[b+ord[k]]/s*255):left;sI[v*4+k]=ord[k];sW[v*4+k]=x;left-=x}}
 for(let v=0;v<nv;v++)mt[v*2+1]=mt[rep[wid[v]]*2+1];
 const geo=new T.BufferGeometry();geo.setAttribute('position',new T.BufferAttribute(pos,3));geo.setAttribute('normal',new T.BufferAttribute(nor,3));geo.setAttribute('uv',new T.BufferAttribute(uv,2));geo.setAttribute('mt',new T.BufferAttribute(mt,2));geo.setAttribute('sI',new T.BufferAttribute(sI,4,false));geo.setAttribute('sW',new T.BufferAttribute(sW,4,true));geo.setIndex(new T.BufferAttribute(idx,1));
 dinoMask(geo,A.glb[kind].scene);geo.boundingSphere=new T.Sphere(V(0,D.pel[1],0),len*.72);
 // capsules for hit tests
 const pct=(a,k)=>{a.sort((x,y)=>x-y);return a[a.length*k|0]||len*.02};for(const c of capSeg)if(c.v.length)caps.push({b:c.ba,b2:c.ba,a:c.a,c:c.b,r:pct(c.v,.62),part:c.part});
 for(const l of legs){const r=l.front?D.r[1]:D.r[0]*.75;caps.push({b:l.b,b2:l.b+1,a:l.q[0],c:l.q[1],r:r*.72,part:l.front?'legF':'legB'},{b:l.b+1,b2:l.b+2,a:l.q[1],c:l.q[3],r:r*.42,part:l.front?'legF':'legB'})}
 let by=1e9,hw=0;for(let i=0;i<belly.length;i+=2){by=min(by,belly[i]);hw=max(hw,belly[i+1])}
 const head=caps.find(c=>c.part==='head');
 const rig={kind,D,sp,geo,at,J:Float64Array.from(J.flat()),par,nb,N,HD,JW,T0,L0,legs,A0,na:(D.arms||[]).length,quad,caps,belly:by,hw,H:legs[0].q[0][1],snout:p3(D.snout),tip:p3(D.tip),headR:head?head.r:len*.05,ride:sp.ride,free:[]};
 rig.reach=(y,bp,drop,abs_)=>{let P=0;for(;P>-2.6;P-=.04){let a=bp,cz=0,cy=D.pel[1]-drop,pz=D.pel[0],py=D.pel[1];const go=(z,yy)=>{const dz=z-pz,dy=yy-py;cz+=dz*cos(a)-dy*sin(a);cy+=dz*sin(a)+dy*cos(a);pz=z;py=yy};cz=pz;go(D.spn[0],D.spn[1]);go(D.che[0],D.che[1]);for(let i=0;i<N;i++){go(D.neck[i][0],D.neck[i][1]);a+=P/N}go(D.head[0],D.head[1]);a=abs_;go(D.snout[0],D.snout[1]);if(cy<y)break}return P};
 return rig}

// ---- one shader for every dinosaur -------------------------------------------------------------------------------------------------
const SKIN=`attribute vec4 sI,sW;attribute vec2 mt;uniform vec4 uB[${MAXB*3}];uniform float uBr;varying vec3 vRp;varying float vRo,vAo;\n`;
const BONES='ivec4 bi=ivec4(sI+.5)*3;vec4 m0=uB[bi.x]*sW.x+uB[bi.y]*sW.y+uB[bi.z]*sW.z+uB[bi.w]*sW.w,m1=uB[bi.x+1]*sW.x+uB[bi.y+1]*sW.y+uB[bi.z+1]*sW.z+uB[bi.w+1]*sW.w,m2=uB[bi.x+2]*sW.x+uB[bi.y+2]*sW.y+uB[bi.z+2]*sW.z+uB[bi.w+2]*sW.w;\n';
const MOVE='vec4 rp=vec4(position+normal*uBr*mt.y,1.);vec3 transformed=vec3(dot(m0,rp),dot(m1,rp),dot(m2,rp));vRp=position;vRo=mt.x;vAo=smoothstep(-1.05,.25,normal.y);';
const NOISE='float dh(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}float dn(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(dh(i),dh(i+vec3(1,0,0)),f.x),mix(dh(i+vec3(0,1,0)),dh(i+vec3(1,1,0)),f.x),f.y),mix(mix(dh(i+vec3(0,0,1)),dh(i+vec3(1,0,1)),f.x),mix(dh(i+vec3(0,1,1)),dh(i+1.),f.x),f.y),f.z);}\n';
const FR='varying vec3 vRp;varying float vRo,vAo;uniform vec3 uTint,uGlowC;uniform vec4 uFx,uHot,uHotB;uniform vec3 uId,uHotC;\n'+NOISE;// uFx: dissolve, flash, glow, scars · uId: seed, 1/length, species roughness
function skinEdit(s){
 s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>',BONES+'vec3 objectNormal=vec3(dot(m0.xyz,normal),dot(m1.xyz,normal),dot(m2.xyz,normal));').replace('#include <begin_vertex>',MOVE);
 s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`#include <map_fragment>
vec3 q3=vRp*uId.y;float n1=dn(q3*14.+uId.x),n2=dn(q3*52.+uId.x);
if(uFx.x>0.){float k=n2*.35+n1*.65;if(k<uFx.x*1.12-.06)discard;}
float skin=smoothstep(.45,.55,vRo);diffuseColor.rgb*=mix(vec3(1.),uTint*(.84+.3*n1)*(.93+.14*n2),skin);
if(uFx.w>0.){vec2 a=vec2(abs(q3.x)*.5+q3.y,q3.z);float sc=0.;for(int i=0;i<3;i++){float f=float(i);vec2 c=vec2(.20+.045*f*step(f,1.5),.05+.19*f-.25*step(1.5,f)*f);vec2 d=a-c;d=mat2(.8,.6,-.6,.8)*d;float l=abs(fract(d.x*38.)-.5)*2.;sc=max(sc,smoothstep(.62,.95,l+n2*.12)*smoothstep(.040,.030,abs(d.x))*smoothstep(.085,.04,abs(d.y+d.x*.4)));}diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.27,.22)*(.7+.6*n2),sc*uFx.w*skin*.85);}
diffuseColor.rgb*=mix(.62,1.,smoothstep(.0,.13,q3.y))*mix(1.,mix(.42,1.,vAo),skin);diffuseColor.rgb/=1.+max(diffuseColor.rgb-.32,0.)*skin;if(!gl_FrontFacing)diffuseColor.rgb*=.3;`)
 .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(vRo+(n2-.5)*.22*skin-dot(diffuseColor.rgb,vec3(.2)),.08,1.);')
 .replace('#include <emissivemap_fragment>',`#include <emissivemap_fragment>
{float ve=smoothstep(.10,.0,abs(n1-.5))*(.5+.5*n2);totalEmissiveRadiance+=uGlowC*uFx.z*(ve*2.2+.10);totalEmissiveRadiance+=diffuseColor.rgb*uFx.y*1.6+vec3(1.,.8,.55)*uFx.y*.25;
if(uHot.w>0.){vec3 ab=uHotB.xyz-uHot.xyz,pa=vec3(abs(vRp.x),vRp.yz)-uHot.xyz;float hd=length(pa-ab*clamp(dot(pa,ab)/max(dot(ab,ab),1e-4),0.,1.))/uHotB.w,hk=smoothstep(1.,.0,hd);totalEmissiveRadiance+=uHotC*uHot.w*hk*(.35+1.5*hk*(.5+.5*n2)+ve*1.6);}
if(uFx.x>0.){float k=n2*.35+n1*.65-(uFx.x*1.12-.06);totalEmissiveRadiance+=vec3(4.2,2.3,.7)*smoothstep(.10,.0,k)+vec3(.9,.55,.2)*uFx.x*.6;}}`)
 .replace('#include <opaque_fragment>',`{float ny=dot(normal,(viewMatrix*vec4(0.,1.,0.,0.)).xyz),un=smoothstep(-.95,.15,ny);outgoingLight*=mix(.3,1.,un);vec3 vv=normalize(vViewPosition);float fr=un*pow(1.-clamp(dot(vv,normal),0.,1.),3.5);outgoingLight+=(diffuseColor.rgb*.8+.02)*uHaze*fr*.6*skin*(gl_FrontFacing?1.:0.);}
#include <opaque_fragment>`)}
function depthMat(U){const m=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});m.onBeforeCompile=s=>{Object.assign(s.uniforms,U);s.vertexShader=SKIN+s.vertexShader.replace('#include <begin_vertex>',BONES+MOVE);
  s.fragmentShader='varying vec3 vRp;uniform vec4 uFx;uniform vec3 uId;\n'+NOISE+s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nif(uFx.x>0.){vec3 q3=vRp*uId.y;if(dn(q3*52.+uId.x)*.35+dn(q3*14.+uId.x)*.65<uFx.x*1.12-.06)discard;}')};m.customProgramCacheKey=()=>'dinoD';return m}

// ---- attacks: wind-up, strike and recovery in seconds; every wind-up is at least half a second -----------------------------------------
const ATK={bite:{w:.62,h:.26,r:.62,move:.26},lunge:{w:.7,h:.32,r:.8,move:.55},leap:{w:.68,h:.55,r:.7,move:1.25},headbutt:{w:.7,h:.3,r:.75,move:.2},tailswipe:{w:.85,h:.42,r:.85,move:0},stomp:{w:1.05,h:.16,r:1,move:0},slam:{w:1,h:.2,r:.9,move:0},charge:{w:1.05,h:2.2,r:1.1,move:0},roar:{w:.35,h:1.5,r:.5,move:0},stagger:{w:.12,h:.3,r:.5,move:-.05},kneel:{w:.3,h:.5,r:.2,move:0},collapse:{w:.3,h:.5,r:.2,move:0}};
ATK.gore=ATK.headbutt;ATK.swipe=ATK.tailswipe;
const _a=V(),_b=V(),_c=V(),_d=V(),_q=V(),_hit={t:0,part:''},UPv=V(0,1,0);
let UID=1;

export class Dino{
 constructor(m,kind,o){
  const rig=this.rig=m.rig(kind),sp=this.sp=SPECIES[kind];this.m=m;this.kind=kind;this.id=UID++;
  const baby=this.baby=!!o.baby;this.scale=o.scale||(baby?.35:1)*rand(.93,1.07);this.boss=!!o.boss;this.name=o.name||null;this.ai=o.ai!==false;
  this.pos=V(o.x||0,0,o.z||0);this.yaw=o.yaw??rand(TAU);this.home={x:this.pos.x,z:this.pos.z};this.herd=o.herd??null;
  this.maxHp=(o.hp||sp.hp*(baby?.35:1)*(this.boss?2.4:1));this.hp=this.maxHp;this.state='idle';this.st=0;this.stT=rand(1,4);this.dead=false;this.gone=false;
  this.tame=false;this.trust=0;this.netted=0;this.freeze=false;this.drive=null;this.dissolve=0;this.air=0;this.gait=null;
  // temperament
  const meat=sp.diet==='meat',r=Math.random();this.hold=0;this.rush=0;this.mire=0;this.abT=rand(4,10);this.wild=o.wild??(this.boss||(!baby&&r<(meat?.35:kind==='trike'||kind==='anky'?.1:0)));
  this.temper=this.wild?'untamable':o.temper||(baby?'gentle':meat?pick(['fierce','fierce','wary','wary','gentle']):pick(['gentle','gentle','gentle','wary','wary','fierce']));if(o.temper==='untamable')this.wild=true;
  this.trustGain=this.wild?0:{gentle:1.4,wary:1,fierce:.6}[this.temper];
  // body
  const f=rig.free.pop();if(f){this.root=f.root;this.mesh=f.mesh;this.U=f.U}else{
   this.U={uB:{value:new Float32Array(MAXB*12)},uBr:{value:0},uTint:{value:new T.Color(1,1,1)},uGlowC:{value:new T.Color(1,.35,.08)},uFx:{value:new T.Vector4()},uHot:{value:new T.Vector4(0,0,0,0)},uHotB:{value:new T.Vector4(0,0,0,1)},uHotC:{value:new T.Color(1,.35,.08)},uId:{value:V(0,1/sp.baseLen,0)}};
   Object.assign(this.U,dinoUniforms(kind,rig.at.tex));const mat=haze(new T.MeshStandardMaterial({map:rig.at.map,normalMap:rig.at.nor,normalScale:new T.Vector2(1,-1).multiplyScalar(1.15),side:T.DoubleSide,metalness:0,roughness:.7}),{key:'dino',uniforms:this.U,vHead:SKIN,fHead:FR,edit:s=>{skinEdit(s);dinoFragEdit(s,m.dinoTier||'medium')}});mat.shadowSide=T.FrontSide;
   this.mesh=new T.Mesh(rig.geo,mat);this.mesh.customDepthMaterial=depthMat(this.U);this.mesh.castShadow=this.mesh.receiveShadow=true;this.root=new T.Group();this.root.add(this.mesh)}
  setDino(this.U,{variant:this.id,wild:this.wild});const v=rand(-1,1);this.tint=this.U.uTint.value;const gn=rig.D.gain,dk=this.wild?.72:1;if(o.tint!=null)this.tint.set(o.tint),this.tint.r*=gn[0],this.tint.g*=gn[1],this.tint.b*=gn[2];else this.tint.setRGB(gn[0]*(1+v*.10)*dk*rand(.92,1.08),gn[1]*(1+v*.02)*dk*rand(.95,1.05),gn[2]*(1-v*.10)*dk*rand(.92,1.08));if(baby)this.tint.multiplyScalar(1.12);
  this.glow=this.U.uGlowC.value.setRGB(1,.35,.08);this.phaseGlow=0;this.U.uId.value.set(rand(40),1/sp.baseLen,0);this.U.uFx.value.set(0,0,0,this.wild?1:0);this.flash=0;
  this.root.scale.setScalar(this.scale);this.root.visible=true;this.root.userData.dino=this;m.scene.add(this.root);
  // animation state
  const n=rig.nb;this.R=new Float64Array(9*MAXB);this.P=new Float64Array(3*MAXB);this.S=new Float64Array(MAXB).fill(1);if(baby)this.S[rig.HD]=1.24;for(const l of rig.legs)this.S[l.b]=this.S[l.b+1]=l.ls;
  this.k={by:0,bz:0,bx:0,bp:0,br:0,bw:0,np:0,ny:0,hp:0,hr:0,ha:0,jaw:0,tu:0,ty:0,arm:0,limp:0,curl:0,gr:0};this.g_={...this.k};this.o_={...this.k};
  this.ty=new Float64Array(5);this.tp=new Float64Array(5);this.ph=Math.random();this.gs=0;this.turn=0;this.vx=this.vz=0;this.av=0;this.lx=this.pos.x;this.lz=this.pos.z;this.lyaw=this.yaw;this.ly=0;this.lp=0;
  this.legs=rig.legs.map(()=>({x:0,y:0,z:0,sx:0,sy:0,sz:0,sw:-1,p0:0,yaw:0,lift:0,th:0}));this.snap=true;this.act=null;this.act_={n:'',t:0,T:1,w:.4,h:.6,hitAt:.5,cb:null,hit:false,move:0,dy:0,u:0};this.bt=rand(9);this.slope=0;this.breath=rand(6);
  // movement
  this.want={x:0,z:1,s:0};this.faceY=null;this.faceR=0;this.sx=0;this.sz=1;this.tSteer=rand(.2);this.tThink=rand(.3);this.obs=[];this.ox=1e9;this.oz=0;this.ot=0;this.stuck=0;
  this.sus=0;this.sees=false;this.tg=null;this.anger=0;this.cool=0;this.tCall=rand(4,20);this.lookP=null;this.lookV=V();this.dmgAcc=0;this.slot=0;this.calm=0;this.downed=false;this.phase=1;this.far=0;this.skip=0;this.tHunt=rand(30,90);this.goal={x:this.pos.x,z:this.pos.z};
  this.pos.y=m.world.h(this.pos.x,this.pos.z);this.place()}
 get len(){return this.sp.baseLen*this.scale}
 place(){this.root.position.set(this.pos.x,this.pos.y+this.air,this.pos.z);this.root.rotation.y=this.yaw}
 // ---- places on the body ----
 bone(i,p,o){const R=this.R,P=this.P,J=this.rig.J,s=this.S[i],x=(p[0]-J[i*3])*s,y=(p[1]-J[i*3+1])*s,z=(p[2]-J[i*3+2])*s,r=i*9,X=P[i*3]+R[r]*x+R[r+1]*y+R[r+2]*z,Y=P[i*3+1]+R[r+3]*x+R[r+4]*y+R[r+5]*z,Z=P[i*3+2]+R[r+6]*x+R[r+7]*y+R[r+8]*z,c=cos(this.yaw),n=sin(this.yaw),k=this.scale;return o.set(this.pos.x+(X*c+Z*n)*k,this.pos.y+this.air+Y*k,this.pos.z+(-X*n+Z*c)*k)}
 head(o=V()){const s=this.rig.snout,h=this.rig.D.head;_p[0]=(s[0]+(h[2]||0))/2;_p[1]=(s[1]+h[1])/2;_p[2]=(s[2]+h[0])/2;return this.bone(this.rig.HD,_p,o)}
 mouth(o=V()){return this.bone(this.rig.HD,this.rig.snout,o)}
 tailTip(o=V()){return this.bone(this.rig.T0+4,this.rig.tip,o)}
 seat(o=V()){const r=this.sp.ride;_p[0]=0;_p[1]=r.y;_p[2]=r.z;return this.bone(1,_p,o)}
 seatQuat(q){const R=this.R;_m.set(R[9],R[10],R[11],0,R[12],R[13],R[14],0,R[15],R[16],R[17],0,0,0,0,1);q.setFromRotationMatrix(_m);return q.premultiply(_qy.setFromAxisAngle(UPv,this.yaw))}
 // ---- commands (cutscenes, riding, boss.js) ----
 setState(n,t=4){if(this.dead&&n!=='dead')return;if(n==='dead'){this.die();return}if(n==='down'&&(this.wild||this.boss)){n='stagger';t=min(t,1.2)}if(this.state!==n)this.st=0;this.state=n;this.stT=t;if(n!=='attack'&&n!=='charge')this.act=this.act&&/roar/.test(this.act.n)&&n!=='down'?this.act:null;if(n==='stagger')this.play('stagger',max(.5,t));if(n==='down')this.say('hurt',.7);if(n==='idle'||n==='graze'||n==='sleep'||n==='down')this.want.s=0;this.faceY=null}
 look(p){if(p){this.lookV.copy(p);this.lookP=this.lookV;this.lookT=1e9}else this.lookP=null}
 glance(x,y,z,t=.5){if(this.lookT>1e8&&this.lookP)return;this.lookV.set(x,y,z);this.lookP=this.lookV;this.lookT=t}
 moveTo(x,z,s=this.sp.walk){if(!this.ai&&s>0){this.dst=this.dst||{x:0,z:0,s:0};this.dst.x=x;this.dst.z=z;this.dst.s=s;this.dst.on=true}const dx=x-this.pos.x,dz=z-this.pos.z,l=hypot(dx,dz);if(l<.05||s<=0){this.want.s=0;return l}this.want.x=dx/l;this.want.z=dz/l;this.want.s=min(s,l*2.2+.2);this.faceY=null;return l}
 stop(){this.want.s=0;if(this.dst)this.dst.on=false}
 face(x,z,rate){this.faceY=atan2(x-this.pos.x,z-this.pos.z);this.faceR=rate||this.sp.turn;this.want.s=0;return abs(angDiff(this.yaw,this.faceY))}
 setTint(c){const g=this.rig.D.gain;this.tint.set(c);this.tint.r*=g[0];this.tint.g*=g[1];this.tint.b*=g[2]}
 setHeat(c,k,a,b,r){const U=this.U;if(c!=null)c.length===3&&c.map?U.uHotC.value.setRGB(c[0],c[1],c[2]):U.uHotC.value.set(c);if(a)U.uHot.value.set(a[0],a[1],a[2],k);else U.uHot.value.w=k;if(b)U.uHotB.value.set(b[0],b[1],b[2],r)}// local glow between two rest-pose points
 setGlow(c,a=1){this.glow.set(c);this.phaseGlow=a}
 /** action = bite lunge charge headbutt tailswipe stomp roar leap stagger kneel collapse; o = {hit: fraction, onHit(d), move: metres, wind, end: fractions, side: ±1 (tailswipe), hold} */
 play(n,T,o){const A=ATK[n]||ATK.bite,tot=A.w+A.h+A.r,a=this.act_;T=T||tot;a.n=n==='gore'?'headbutt':n==='swipe'?'tailswipe':n;a.T=T;a.t=0;a.u=0;a.w=o?.wind??A.w/tot;a.h=o?.end??(A.w+A.h)/tot;a.hitAt=o?.hit??o?.onHitAt??lerp(a.w,a.h,.55);a.cb=o?.onHit||null;a.hit=false;a.move=o?.move??A.move*this.len*.5;a.dy=o?.height??this.len*.2;a.side=o?.side||(Math.random()<.5?1:-1);a.hold=!!o?.hold;a.dealt=false;this.act=a;if(n==='roar')this.say(null,1.1);return a}
 roar(T=2.4){this.play('roar',T);if(this.sp.heavy)this.m.step(this,.5)}
 say(n,v=1,r=1){const s=this.m.sound;if(!s)return;const f=this.sp.sf,k=(1+(1-min(1.2,this.scale))*.7)*r;s.play(n||f.n,{at:this.pos,v:v*(n?.7:f.v)*(this.baby?.5:1),r:n?k/(1+(this.sp.heavy||0)*.35):f.r*k,range:n?50:f.m*(this.baby?.5:1),gap:n?.12:.35})}
 /** dmg is applied as given (crit already multiplied by the caller). onHurt(dmg,info) may return a changed amount: armour lives there. */
 hurt(dmg,i={}){if(this.dead)return 0;const by=i.by,m=this.m;if(this.tame&&(by==='player'||by&&by.tame))return 0;if(this.onHurt){const r=this.onHurt(dmg,i);if(r!=null)dmg=r}if(dmg<=0)return 0;
  const pl=by==='player',can=!this.wild&&!this.boss&&!this.baby;if(this.state==='sleep')dmg*=1.3;this.hp-=dmg;this.flash=1;this.dmgAcc+=dmg;if(pl)m.ctx?.onHit?.(this,dmg,!!i.crit,i.part);if(Math.random()<.4)this.say('hurt',.5);
  if(!this.ai){if(this.hp<=0){this.hp=0;if(this.onZero)this.onZero(i);else this.die()}return dmg}
  if(this.tame){if(this.hp<=this.maxHp*.08){this.hp=this.maxHp*.08;if(this.state!=='down')this.setState('down',10)}return dmg}
  if(this.hp<=0&&can&&!this.downed&&this.state!=='down')this.hp=this.maxHp*.1;// always one chance to make friends
  if(this.hp<=0){this.hp=0;this.die();return dmg}
  const T=pl?m.ctx?.player:by?.pos?by:null;if(T){this.tg=T;this.anger=max(this.anger,14);this.sus=2;this.sees=true}
  if(this.herd!=null)for(const d of m.list)if(d!==this&&d.herd===this.herd&&!d.tame&&!d.dead&&d.state!=='down'&&m.d2(d,this)<900){d.sus=max(d.sus,1);d.sees=true;if(T&&!d.baby&&(d.sp.diet==='meat'||d.temper==='fierce')&&d.sp.atk.length){d.tg=T;d.anger=max(d.anger,8)}if(d.state==='sleep')d.setState('alert',1)}
  if(this.state==='down')return dmg;
  if(this.hp<this.maxHp*.3&&can&&!this.downed){this.downed=true;this.setState('down',12);return dmg}
  if(this.dmgAcc>this.maxHp*(this.boss?.14:.2)&&!(this.sg>0)){this.dmgAcc=0;this.sg=this.boss?7:3.5;this.setState('stagger',this.boss?1:.8)}
  else if(this.state==='sleep')this.setState('alert',.5);
  return dmg}
 die(){if(this.dead)return;this.dead=true;this.hp=0;this.state='dead';this.st=0;this.act=null;this.want.s=0;this.fall=Math.random()<.5?1:-1;this.say('die',1);this.say(null,.7,.8);if(this.sp.heavy)this.m.step(this,1.2*this.sp.heavy*this.scale);this.m.ctx?.onDeath?.(this)}
 /** used by the rider: bite, horn toss, swipe or stomp whatever is in front */
 strike(){if(this.act||this.dead)return false;const a=this.sp.atk[0]||'stomp';this.dealt=null;this.play(a,(ATK[a].w*.55+ATK[a].h+ATK[a].r*.6),{wind:.3,end:.62});this.act.ride=true;return true}

 // ================================================= pose =================================================
 pose(dt,vis){
  const r=this.rig,D=r.D,J=r.J,k=this.k,o=this.o_,R=this.R,P=this.P,S=this.S,W=this.m.world,sc=this.scale,H=r.H*sc,quad=r.quad,size=sqrt(this.len/4),cy=cos(this.yaw),sy=sin(this.yaw);
  // real movement drives the gait, whoever moved the body
  const idt=1/max(dt,.001);let mx=(this.pos.x-this.lx)*idt,mz=(this.pos.z-this.lz)*idt,ty=angDiff(this.lyaw,this.yaw)*idt;this.lx=this.pos.x;this.lz=this.pos.z;this.lyaw=this.yaw;if(hypot(mx,mz)>30){mx=mz=0;this.snap=true}
  this.vx=damp(this.vx,mx,12,dt);this.vz=damp(this.vz,mz,12,dt);this.turn=damp(this.turn,clamp(ty,-6,6),7/size,dt);const v=this.gait!=null?this.gait:hypot(this.vx,this.vz);this.gs=damp(this.gs,v,10,dt);
  const gs=this.gs,vh=gs/sqrt(9.8*H),run=smooth(.5,1.15,vh),mov=smooth(.06,.3,vh),air=this.air>.02||this.state==='dead';
  const stride=2.3*H*Math.pow(max(vh*vh,.004),.3)*(quad?1.02:1.08),fr=vh>.04?gs/stride:0,beta=quad?lerp(.68,.46,run):lerp(.64,.38,run);this.ph=(this.ph+fr*dt)%1;const ph=this.ph;
  this.breath+=dt*(.9+run*3.2+(this.state==='down'?1.6:0))/size*(this.state==='sleep'?.55:1)*1.5;const br=sin(this.breath);this.U.uBr.value=(br*.5+.5)*r.sp.baseLen*(.0035+.003*run+(this.state==='sleep'?.004:0));
  // --- layered targets from what the animal is doing
  const g=this.g_;for(const q in g)g[q]=0;let rate=4.2/size;this.stance(g,dt,run);if(this.netted>0){const w=this.bt*9;g.by-=.14;g.br+=sin(w)*.09;g.ny+=sin(w*.7)*.5;g.np-=.2;g.jaw=max(g.jaw,.4+.3*sin(w*.5));rate*=2}
  if(this.state==='down'||this.state==='sleep')rate*=.62;for(const q in g)k[q]=damp(k[q],g[q],q==='jaw'?14:rate,dt);for(const q in k)o[q]=k[q];this.bt+=dt;
  if(this.act)this.action(o,dt);
  // look-at
  let ly=0,lp=0;if(this.lookP&&!this.dead){const hz=D.head[0]*sc,hy=(D.head[1])*sc,dx=this.lookP.x-this.pos.x-sy*hz,dz=this.lookP.z-this.pos.z-cy*hz,dy=this.lookP.y-this.pos.y-hy,fz=dx*sy+dz*cy,fx=dx*cy-dz*sy,a=atan2(fx,fz),mxy=quad&&r.N<2?.75:1.25;if(abs(a)<2.4)ly=clamp(a,-mxy,mxy);lp=clamp(atan2(dy,hypot(dx,dz)),-.9,.6)}
  const wl=(1-min(1,abs(o.gr)))*(this.act?.45:1);this.ly=damp(this.ly,ly*wl+this.turn*.16,5/size,dt);this.lp=damp(this.lp,lp*wl*.8,4.5/size,dt);
  // --- gait on the body
  const c1=cos(TAU*(ph-beta/2)),c2=cos(TAU*2*(ph-beta/2)),mv=mov*(1-o.limp);const amp=quad?.5:1;
  const bob=(lerp(.018,-.055,run)*c2*amp-.03*mov-(quad?.0:.03)*run)*mv,roll=(lerp(.045,.03,run)*c1)*mv,sway=.05*c1*mv*(1-run*.6);
  const lean=clamp(-this.turn*gs*.045,-.24,.24);const gal=quad?run*.075*sin(TAU*(ph+.1))*mv:0;
  let bp=o.bp+gal+(quad?0:-.05*run)*mv+.012*br*(1-mov),rl=o.br+roll+lean,bw=o.bw+(quad?.03:.075)*cos(TAU*(ph-.02))*mv*-1;
  // ground slope under fore and hind feet
  const gy=this.pos.y;let g0=0,sl=0;if(vis<2&&!air){const zf=(quad?r.legs[2].hz:r.sp.baseLen*.2)*sc,zb=(quad?r.legs[0].hz:-r.sp.baseLen*.2)*sc,yf=W.h(this.pos.x+sy*zf,this.pos.z+cy*zf),yb=W.h(this.pos.x+sy*zb,this.pos.z+cy*zb);sl=clamp(atan2(yf-yb,zf-zb),-.5,.5);if(quad)g0=clamp((yb-gy)/sc,-r.H*.4,r.H*.4)}this.slope=damp(this.slope,sl,7,dt);this.gy0=damp(this.gy0||0,g0,7,dt);bp+=this.slope*(quad?1:.25);
  // --- pelvis, then the chain
  P[0]=J[0]+(o.bx+sway*.5)*r.H;P[1]=J[1]+(o.by+bob)*r.H+this.gy0;P[2]=J[2]+o.bz*r.sp.baseLen;eul(E,bw,bp,rl);for(let i=0;i<9;i++)R[i]=E[i];
  const bend=clamp(this.turn*.11,-.22,.22),chain=(i,y,p,q)=>{const a=r.par[i];eul(E,y,p,q);mul(R,i*9,R,a*9,E,0);const s=S[a],x=(J[i*3]-J[a*3])*s,yy=(J[i*3+1]-J[a*3+1])*s,z=(J[i*3+2]-J[a*3+2])*s,u=a*9;P[i*3]=P[a*3]+R[u]*x+R[u+1]*yy+R[u+2]*z;P[i*3+1]=P[a*3+1]+R[u+3]*x+R[u+4]*yy+R[u+5]*z;P[i*3+2]=P[a*3+2]+R[u+6]*x+R[u+7]*yy+R[u+8]*z};
  chain(1,-bw*.7+bend+o.curl*.12,-gal*.6,-rl*.25*(1-o.limp));chain(2,-bw*.5+bend+o.curl*.16,-gal*.5+.01*br,-rl*.3*(1-o.limp));
  const N=r.N,ny=o.ny+this.ly,np=o.np+this.lp*.55-(bp-this.slope*.5)*.75*(1-min(1,abs(o.gr)))*(1-o.limp)+(quad?.02:.035)*cos(TAU*2*(ph-beta/2)+.9)*mv;
  for(let i=0;i<N;i++)chain(3+i,ny*(N>1?.62/N:.4),np/N,-rl*.12*(1-o.limp));
  let hp=o.hp+this.lp*.45;if(o.gr){// head keeps its own angle to the ground while the neck does the reaching
   hp+=(o.ha-np-bp)*min(1,o.gr)}chain(r.HD,ny*(N>1?.38:.6),hp,o.hr-rl*.2*(1-o.limp));
  if(D.jaw){const a=o.jaw;eul(E,0,D.jaw[4]*(1-a)-(D.jaw[4]<.2?.42*a:.06*a),0);chain2(this,r.JW)}else{for(let i=0;i<9;i++)R[r.JW*9+i]=R[r.HD*9+i];for(let i=0;i<3;i++)P[r.JW*3+i]=P[r.HD*3+i]}
  // --- tail: each segment chases the one before it, slower toward the tip
  const wag=sin(TAU*ph-.6)*(.05+.02*run)*mv,idle=sin(this.bt*(.8/size)+this.id)*.045*(1-mov);for(let i=0;i<5;i++){const lag=i*.75,base=(o.ty*(.6+.2*i)-this.turn*.10)*(1/3.2)+(mv?sin(TAU*ph-.6-lag)*(.05+.025*run)*mv:0)+sin(this.bt*(.8/size)+this.id-lag)*(.03+i*.012)*(1-mov)-bw*.5*(i===0?1:0),q=(this.act&&this.act.n==='tailswipe'?26:11/size)-i*1.2/size;this.ty[i]=damp(this.ty[i],base,max(2,q),dt);
   const up=(o.tu+(i===0?-bp*.6+this.slope*.3:0)*(1-o.limp))/(i===0?1:3.4)+c2*.018*mv*(i-1);this.tp[i]=damp(this.tp[i],up,max(2,q),dt);chain(r.T0+i,this.ty[i],-this.tp[i],i===0?-rl*.5*(1-o.limp):0)}
  // --- legs
  const off=quad?QO:BO,L=this.legs,lk=run;let anySwing=false;for(const l of L)if(l.sw>=0)anySwing=true;
  for(let i=0;i<L.length;i++){const l=L[i],q=r.legs[i],hx=q.hx*q.side*(quad?1:lerp(1,.72,run)*lerp(1,.86,mov))*sc,hz=q.hz*sc+(o.fz||0),wx=this.pos.x+hx*cy+hz*sy,wz=this.pos.z-hx*sy+hz*cy;let th=0;
   if(this.snap||vis>1){l.x=wx;l.z=wz;l.y=W.h(wx,wz);l.sw=-1;l.yaw=this.yaw;l.lift=0}
   else if(!air){
    let p=(ph+(quad?lerp(QO[i],QG[i],run):BO[i]))%1;const go=fr>0&&mov>.15;
    if(go){if(p>=beta){if(l.sw<0){l.sw=0;l.p0=p;l.sx=l.x;l.sy=l.y;l.sz=l.z;l.idle=false}l.idle=false;const u=clamp((p-min(l.p0,.97))/(1-min(l.p0,.97)));l.sw=u}else if(l.sw>=0){l.sw=-1;l.y=W.h(l.x,l.z);l.lift=0;this.foot(l,i,gs,run)}}
    else if(l.sw<0){const e=hypot(l.x-wx,l.z-wz)+abs(angDiff(l.yaw,this.yaw))*.1*H;if(!anySwing&&e>H*(.13)&&this.state!=='down'&&this.state!=='sleep'){l.sw=0;l.sx=l.x;l.sy=l.y;l.sz=l.z;l.idle=true;anySwing=true}}
    else{l.sw+=dt/(.26*size+.1);if(l.sw>=1){l.sw=-1;l.lift=0;l.y=W.h(l.x,l.z);this.foot(l,i,.6,0)}}
    if(l.sw>=0){const u=l.sw,e=u*u*(3-2*u),tl=go?(1-u)*(1-beta)/fr:0,ah=go?beta*.5/fr:0,tx=wx+this.vx*(tl+ah),tz=wz+this.vz*(tl+ah);l.x=lerp(l.sx,tx,e);l.z=lerp(l.sz,tz,e);const gh=W.h(l.x,l.z);l.y=max(gh,lerp(l.sy,gh,e));l.lift=sin(PI*Math.pow(u,.8))*H*(l.idle?.07:quad?lerp(.09,.2,run):lerp(.12,.2,run));th=(quad?.55:.8)*sin(PI*min(1,u*1.25))*(1-u*.8)*(l.idle?.4:1)-(quad?.1:.22)*smooth(.75,1,u)*mov;l.yaw+=angDiff(l.yaw,this.yaw)*min(1,e+.05)}
    else if(hypot(l.x-wx,l.z-wz)>H*1.5){l.x=wx;l.z=wz;l.y=W.h(wx,wz)}}
   l.th=damp(l.th,th,22,dt);
   // target of the ball of the foot in model space
   const dx=(l.x-this.pos.x)/sc,dz=(l.z-this.pos.z)/sc;let bx=dx*cy-dz*sy,bz=dx*sy+dz*cy,byy=(l.y+l.lift-this.pos.y-this.air)/sc+D.sole;let fy=clamp(angDiff(this.yaw,l.yaw),-.6,.6),fp=l.th-q.p0-(l.sw<0?this.slope*.8:0),free=max(o.limp,this.air>.02?1:0);if(o.lift&&i===o.li){byy+=o.lift*r.H;bz+=o.lift*r.H*.25;free=max(free,0);fp+=.25*min(1,o.lift*3)}
   this.leg(q,bx,byy,bz,fy,fp,free,o,quad?.3:o.by<-.3||free?.2:.6)}
  this.snap=false;
  // --- arms hang and swing a little; they never act as legs
  for(let i=0;i<r.na;i++){const b=r.A0+i*2,s=i?-1:1,w=sin(TAU*(ph+(i?0:.5)))*.16*mv,sp=r.kind==='raptor'&&!i?-.55:0;chain(b,sp*.6,-.12*o.arm+w+o.arm*.5+run*-.25,sp*-.35);chain(b+1,0,-o.arm*.6-w*.5+.05*br,0)}
  // --- upload
  const U=this.U.uB.value;for(let i=0;i<r.nb;i++){const a=i*9,u=i*12,s=S[i],jx=J[i*3],jy=J[i*3+1],jz=J[i*3+2];for(let c=0;c<3;c++){const x=R[a+c*3]*s,y=R[a+c*3+1]*s,z=R[a+c*3+2]*s;U[u+c*4]=x;U[u+c*4+1]=y;U[u+c*4+2]=z;U[u+c*4+3]=P[i*3+c]-x*jx-y*jy-z*jz}}
 }
 leg(q,bx,by,bz,fy,fp,free,o,fold){const R=this.R,P=this.P,J=this.rig.J,pr=q.P,u=pr*9,h=q.q[0],b=q.b;
  const x=h[0]-J[pr*3],y=h[1]-J[pr*3+1],z=h[2]-J[pr*3+2],HX=P[pr*3]+R[u]*x+R[u+1]*y+R[u+2]*z,HY=P[pr*3+1]+R[u+3]*x+R[u+4]*y+R[u+5]*z,HZ=P[pr*3+2]+R[u+6]*x+R[u+7]*y+R[u+8]*z;
  if(free>0){// limp or airborne: the foot belongs to the body again
   const f=q.q[3],e=o.tuck||0,fx=f[0]-J[pr*3],fyy=f[1]-J[pr*3+1]+e*this.rig.H*.32,fz=f[2]-J[pr*3+2]+e*this.rig.H*.12;bx=lerp(bx,P[pr*3]+R[u]*fx+R[u+1]*fyy+R[u+2]*fz,free);by=lerp(by,max(this.rig.D.sole*.6,P[pr*3+1]+R[u+3]*fx+R[u+4]*fyy+R[u+5]*fz),free);bz=lerp(bz,P[pr*3+2]+R[u+6]*fx+R[u+7]*fyy+R[u+8]*fz,free)}
  let ax,ay,az,D;const mxl=(q.L1+q.L2)*.997;for(let it=0;it<6;it++){eul(E,fy,-fp,0);if(free>0){for(let i=0;i<9;i++)E[i]=lerp(E[i],R[u+i],free)}const v=q.fv;ax=bx+E[0]*v[0]+E[1]*v[1]+E[2]*v[2]-HX;ay=by+E[3]*v[0]+E[4]*v[1]+E[5]*v[2]-HY;az=bz+E[6]*v[0]+E[7]*v[1]+E[8]*v[2]-HZ;D=sqrt(ax*ax+ay*ay+az*az);if(D<=mxl||free>.5)break;fp+=.17}// too far: the heel comes up, like a real push-off
  ax/=D;ay/=D;az/=D;D=clamp(D,max(abs(q.L1-q.L2)*1.06+.001,mxl*fold),mxl);
  const n=q.n;let nx=R[u]*n[0]+R[u+1]*n[1]+R[u+2]*n[2],ny=R[u+3]*n[0]+R[u+4]*n[1]+R[u+5]*n[2],nz=R[u+6]*n[0]+R[u+7]*n[1]+R[u+8]*n[2];const e=nx*ax+ny*ay+nz*az;nx-=ax*e;ny-=ay*e;nz-=az*e;const l=1/max(1e-6,sqrt(nx*nx+ny*ny+nz*nz));nx*=l;ny*=l;nz*=l;
  const px=ny*az-nz*ay,py=nz*ax-nx*az,pz=nx*ay-ny*ax,ca=clamp((q.L1*q.L1+D*D-q.L2*q.L2)/(2*q.L1*D),-1,1),sa=sqrt(1-ca*ca),d1x=ax*ca+px*sa,d1y=ay*ca+py*sa,d1z=az*ca+pz*sa,KX=HX+d1x*q.L1,KY=HY+d1y*q.L1,KZ=HZ+d1z*q.L1,AX=HX+ax*D,AY=HY+ay*D,AZ=HZ+az*D,d2x=(AX-KX)/q.L2,d2y=(AY-KY)/q.L2,d2z=(AZ-KZ)/q.L2;
  for(let i=0;i<9;i++)R[(b+2)*9+i]=E[i];basis(F,0,d1x,d1y,d1z,nx,ny,nz);mulT(R,b*9,F,q.B1,0);basis(F,0,d2x,d2y,d2z,nx,ny,nz);mulT(R,(b+1)*9,F,q.B2,0);
  P[b*3]=HX;P[b*3+1]=HY;P[b*3+2]=HZ;P[b*3+3]=KX;P[b*3+4]=KY;P[b*3+5]=KZ;P[b*3+6]=AX;P[b*3+7]=AY;P[b*3+8]=AZ}
 foot(l,i,v,run){const h=this.sp.heavy;if(!h||this.scale<.6||this.vis>1)return;const pw=h*this.scale*this.scale*(.55+.45*run)*(v<.8?.5:1);this.m.step(this,pw,l)}
 // what each state looks like: only targets here, everything is smoothed afterwards
 stance(g,dt,run){const r=this.rig,D=r.D,t=this.bt,q=r.quad,s=this.state,meat=this.sp.diet==='meat';
  g.arm=.25;g.jaw=run*.18+(this.gasp>0?.3:0);if(meat)g.jaw+=.05+.04*sin(t*1.1);
  switch(s){
   case'graze':{const hi=this.kind==='bronto';if(this.gz===undefined)this.gz=0;const y=hi?(this.gz===2?0:this.gz===1?.3:.16)*r.snout[1]*1.6:D.sole+.04;const low=hi?this.gz===2?.22:r.reach(y+(this.gz?1.6:3.2),0,0,-.7):(this.rGraze??=r.reach(y+r.sp.baseLen*.012,q?-.05:-.32,q?0:r.H*.16,q?-.75:-.95));g.gr=1;g.np=low;g.ha=hi&&this.gz===2?.25:q?-.75:-.95;if(!hi){g.bp=q?-.05:-.32;g.by=q?-.0:-.16}
     const ch=sin(t*5.2);g.hp+=.05*ch;g.ny=sin(t*.35+this.id)*.22;g.jaw=.25+.22*ch;const pull=max(0,sin(t*.9+this.id)-.86)*4;g.np+=pull*.22;break}
   case'alert':g.np=q?.18:.24;g.hp=-.08;g.tu=.12;g.by=.0;g.jaw=meat?.2:0;break;
   case'stalk':g.np=q?-.05:-.22;g.hp=.16;g.by=q?-.03:-.13;g.bp=q?0:-.05;g.tu=.1;g.jaw=.16+.08*sin(t*2.3);g.arm=.7;break;
   case'charge':g.np=q?-.30:-.08;g.hp=q?-.1:.05;g.tu=.15;g.jaw=meat?.5:0;break;
   case'flee':g.np=.08;g.tu=.1;g.jaw=max(g.jaw,.2);break;
   case'down':{g.by=-(r.belly-.02*r.sp.baseLen)/r.H*.97;g.bp=q?-.03:-.04;const w=sin(t*1.5);g.np=(q?-.22:-.5)+.1*w;g.ny=.32*sin(t*.9);g.hr=.22*sin(t*.9+.8);g.hp=.1;g.jaw=.45+.2*sin(t*2.6);g.tu=q?-.22:-.18;g.arm=.1;g.br=.05*sin(t*.9);break}
   case'sleep':{g.by=-(r.belly-.012*r.sp.baseLen)/r.H*.98;g.bp=q?-.02:-.06;g.gr=.9;g.ha=-.12;const hr=this.kind==='bronto'?r.reach(1.2,0,r.belly,-.1):(this.rSleep??=r.reach(r.headR*1.15,q?-.02:-.06,r.belly,-.12));g.np=hr;g.ny=.75;g.curl=1;g.ty=1.5;g.tu=q?-.3:-.26;g.jaw=meat?.04:0;break}
   case'dead':{const T0=.45+.3*sqrt(this.len/4),e=min(1,this.st/T0),f=e*e*(1+.0*e),k=this.k,bo=e>=1?.05*sin(min(PI,(this.st-T0)*9)):0;k.br=g.br=this.fall*(1.48*f-bo);k.by=g.by=-(D.pel[1]-r.hw*.92)/r.H*f*f;k.limp=g.limp=min(1,this.st*2.4);k.bx=g.bx=this.fall*-.28*f;g.np=-.1;g.jaw=.6;g.arm=.2;break}
   case'ridden':g.np=.06;break}
  // head shyness when idle: small glances
  if((s==='idle'||s==='wander'||s==='follow'||s==='ridden')&&!this.lookP){const w=sin(t*.31+this.id*2.1)+sin(t*.73+this.id);g.ny+=w*.2;g.np+=.06*sin(t*.41+this.id)}
  if(s==='down'||s==='sleep')g.fz=0}
 // actions: a = wind-up amount, s = strike amount
 action(o,dt){const A=this.act,q=this.rig.quad,r=this.rig,T=A.T;A.t+=dt;const u=A.u=min(1,A.t/T),w=A.w,h=A.h,a=u<w?easeO(u/w):max(0,1-(u-w)/((h-w)*.45)),s=u<w?0:u<h?easeO(min(1,(u-w)/((h-w)*.5))):A.hold?1:1-smooth(0,1,(u-h)/(1-h)),sw=u<h?clamp((u-w)/(h-w)):1,tt=A.t;
  if(!A.hit&&u>=A.hitAt){A.hit=true;A.cb?.(this)}
  const jw=a>s?a:(sw<.55?1:max(0,1-(sw-.55)*5))*s,low=()=>this.rBite??=r.reach(min(.75/this.scale,r.H*.55),q?-.1:-.3,r.H*.12,-.35);
  switch(A.n){
   case'bite':case'lunge':{const k=A.n==='lunge'?1.2:1;o.gr=max(o.gr,s);o.np=lerp(o.np+.34*a,low()*.96,s);o.hp+=.18*a;o.ha=lerp(o.ha,-.3,s);o.bp+=.1*a-(q?.1:.3)*s;o.by+=-.1*a-.12*s;o.bz+=-.045*a+.05*s*k;o.jaw=max(o.jaw,jw);o.tu+=.2*s;o.arm+=a*.6;break}
   case'leap':{const f=u>=w&&u<h;o.by+=-.3*a;o.bp+=-.1*a+(f?.35*(1-2*sw):0)-.12*(u>=h?s:0);o.np+=.2*a;o.jaw=max(o.jaw,a*.5,f?.9:0);o.arm+=1.2*(a+(f?1:0));o.tu+=.25*(a+(f?1:0));o.tuck=f?sin(PI*sw):0;if(u>=h)o.by+=-.2*s;this.air=f?4*A.dy*sw*(1-sw):0;break}
   case'headbutt':{o.np+=-(r.N>1?.5:.42)*a+.42*s;o.hp+=-.25*a+.4*s*(1-sw*.3);o.bp+=-.09*a+.13*s;o.bz+=-.035*a+.04*s;o.by+=-.05*a;o.ny+=.18*sin(tt*14)*s*(1-sw)+A.side*.12*a;break}
   case'charge':{const f=u<w?a:s;o.np+=-(q?.24:.2)*f;o.hp+=(q?-.12:.1)*f;o.by+=-.07*a;o.bp+=-.06*f;o.bz+=-.03*a;o.jaw=max(o.jaw,q?0:.85*f);if(u<w){o.li=q?2:0;const e=max(0,sin(tt*9));o.lift=.13*e*(tt>.15?1:0);o.ny+=.16*sin(tt*5)*a}break}
   case'tailswipe':{const d=A.side;o.ty+=d*(1.5*a)-d*lerp(0,3.4,sw>0?min(1,sw*1.3):0)*(u>=w?s:0);o.bw+=d*.3*a-d*.42*s;o.ny+=d*.7*a+d*.35*s;o.by+=-.05*a;o.tu+=(q?-.12:0)*s+.08*a;break}
   case'slam':{o.tu+=.62*a-1.05*s;o.by+=.03*a-.1*s;o.bp+=(q?-.12:.1)*a+.05*s;o.np+=-.1*a+.12*s;o.ty+=.18*sin(tt*9)*a;break}
   case'stomp':{o.li=q?2:0;const f=u<w?a:max(0,1-sw*4);o.lift=(q?.55:.68)*f*(u<h?1:0);o.bp+=(q?.23:.13)*a-(q?.06:.12)*s;o.by+=.02*a-.09*s;o.br+=(q?-.04:-.09)*a;o.np+=.2*a-.2*s;o.jaw=max(o.jaw,.6*a);break}
   case'roar':{const e=min(1,tt/.35)*min(1,(T-tt)/.45),v=sin(tt*31)*.022+sin(tt*19)*.02;o.gr*=1-e;o.np=lerp(o.np,q?.3:r.N>2?.25:.34,e);o.hp+=(q?.18:.05)*e+v*e;o.hr+=v*1.6*e;o.ny+=sin(tt*3.1)*.22*e;o.jaw=max(o.jaw*(1-e),1.38*e);o.bp+=(q?.04:-.07)*e;o.by+=-.05*e;o.tu+=.22*e;o.arm+=.8*e;break}
   case'stagger':{const e=(1-u)*min(1,tt*9),v=sin(tt*13);o.br+=.13*v*e;o.np+=-.25*e+.12*v*e;o.ny+=-.4*A.side*e;o.bp+=.09*e;o.by+=-.1*e;o.jaw=max(o.jaw,.7*e);o.bz+=-.03*e;o.ty+=v*.6*e;break}
   case'kneel':case'collapse':{const c=A.n==='collapse',e=u>=1||A.hold?smooth(0,A.w+.3,u):smooth(0,w+.25,u)*(1-smooth(.85,1,u)*(A.hold?0:1)),dr=(r.belly)/r.H*(c?.97:.55);o.by-=dr*e;o.bp+=(c?-.04:-.16)*e;o.np+=(c?-.75:-.3)*e+.05*sin(tt*2.2)*e;o.hr+=(c?.3:.08)*e;o.jaw=max(o.jaw,.45*e);o.tu+=-.2*e;break}}
  if(u>=1&&!A.hold){this.act=null;this.air=0}}
}
const _p=[0,0,0],_m=new T.Matrix4(),_qy=new T.Quaternion(),easeO=x=>{x=clamp(x);return 1-(1-x)*(1-x)*(1-x)};
const BO=[0,.5],QO=[0,.5,.6,.1],QG=[0,.14,.56,.68];// foot timing: near-diagonal walk, bounding gallop
const chain2=(d,i)=>{const r=d.rig,R=d.R,P=d.P,J=r.J,a=r.par[i];d.S[i]=d.S[a];mul(R,i*9,R,a*9,E,0);const s=d.S[a],x=(J[i*3]-J[a*3])*s,y=(J[i*3+1]-J[a*3+1])*s,z=(J[i*3+2]-J[a*3+2])*s,u=a*9;P[i*3]=P[a*3]+R[u]*x+R[u+1]*y+R[u+2]*z;P[i*3+1]=P[a*3+1]+R[u+3]*x+R[u+4]*y+R[u+5]*z;P[i*3+2]=P[a*3+2]+R[u+6]*x+R[u+7]*y+R[u+8]*z};

// ================================================= mind and movement =================================================
const herb=d=>d.sp.diet==='plants',okT=T=>T&&!T.dead&&!T.down&&!T.hidden&&T.state!=='down';
Object.assign(Dino.prototype,{
 tick(dt,ctx){const m=this.m,U=this.U.uFx.value,P=ctx.player;this.st+=dt;this.flash=max(0,this.flash-dt*7);this.dmgAcc=max(0,this.dmgAcc-this.maxHp*.05*dt);this.sg=(this.sg||0)-dt;
  U.set(this.dissolve,this.flash,this.phaseGlow?this.phaseGlow*(.75+.25*sin(m.time*3+this.id)):0,this.wild?1:0);
  if(this.dead){const t0=1.5+.35*sqrt(this.len/4);if(this.st>t0&&!this.keep){this.dissolve=min(1,(this.st-t0)/1.9);if(this.dissolve>=1)this.gone=true}return}
  if(this.lookT<1e8&&(this.lookT-=dt)<0){this.lookP=null;this.lookT=0}
  if(this.netted>0&&(this.netted-=dt)<0)this.netted=0;
  if(this.freeze){this.pos.y=this.frozenY??m.world.h(this.pos.x,this.pos.z);return}
  this.fs=null;this.slow=1;
  if(this.mire>0)this.mire-=dt;if(this.hold>0&&!/stagger|down/.test(this.state)){this.hold-=dt;this.want.s=0;if(this.act)this.drift();if(this.rush)this.fs=this.rush}else if(this.ai)this.brain(dt,ctx,P);else{const q=this.dst;if(q&&q.on&&this.moveTo(q.x,q.z,q.s)<.25)this.stop();if(this.act)this.drift()}
  this.move(dt)},
 // forward motion that belongs to an action (lunge, leap)
 drift(){const A=this.act,u=A.u;if(A.move&&u>=A.w&&u<A.h)this.fs=A.move/((A.h-A.w)*A.T);else if(this.want.s<=0||A.move)this.fs=u<A.w?0:0},
 brain(dt,ctx,P){const m=this.m,sp=this.sp,s=this.state;this.stT-=dt;this.cool-=dt;this.anger=max(0,this.anger-dt);this.calm-=dt;this.tThink-=dt;const think=this.tThink<=0;if(think){this.tThink=.22+rand(.1);this.tdt=.27}
  if((this.tCall-=dt)<0){this.tCall=rand(12,34)*(this.herd!=null?1.3:1);if(s==='sleep')this.say('snore',.55,1);else if(s!=='down'&&s!=='stalk')this.say(null,.55)}
  if(this.drive&&s!=='down'){if(s!=='ridden')this.setState('ridden',1e9);return this.ridden(dt)}
  if(s==='ridden')this.setState(this.tame?'follow':'idle',2);
  if(this.tame&&!/follow|guard|down|attack|charge|stagger|sleep/.test(s))this.setState('follow',1e9);
  if(think&&!this.tame)this.sense(ctx,P);
  switch(this.state){
   case'idle':case'graze':this.want.s=0;if(this.kind==='bronto'&&s==='graze'&&think&&Math.random()<.02)this.gz=Math.random()*3|0;if(s==='graze'&&think&&Math.random()<.08)this.say('eat',.35,.8);if(this.stT<0)this.next(ctx);break;
   case'wander':{const l=this.moveTo(this.goal.x,this.goal.z,this.pace||sp.walk);if(l<1.2+this.len*.12||this.stT<0||this.stuck>2.2){this.stuck=0;this.pace=0;if(herb(this)&&Math.random()<.85){this.gz=Math.random()*3|0;this.setState('graze',rand(6,16))}else this.setState('idle',rand(2,6))}break}
   case'alert':{const T=this.tg||this.sp_||P;this.want.s=0;if(T){this.glance(T.pos.x,T.pos.y+.6,T.pos.z,.4);if(abs(angDiff(this.yaw,atan2(T.pos.x-this.pos.x,T.pos.z-this.pos.z)))>1)this.face(T.pos.x,T.pos.z,sp.turn*.5);else this.faceY=null}if(this.stT<0)this.afterAlert(ctx,P);break}
   case'flee':this.fleeing(dt,think,P);break;
   case'stalk':this.hunt(dt,think,ctx,P);break;
   case'attack':case'charge':this.strikeTick(dt,ctx,P);break;
   case'stagger':this.want.s=0;if(this.stT<0)this.resume();break;
   case'down':this.want.s=0;if(this.stT<0){this.hp=max(this.hp,this.maxHp*.45);this.downed=false;if(this.tame)this.setState('follow',1e9);else{this.anger=16;this.tg=this.tg||P;this.setState('alert',1.6);this.roar(1.8)}}break;
   case'sleep':this.want.s=0;if((ctx.night<.35&&this.stT<0)||this.stT<-60)this.setState('idle',rand(1,4));break;
   case'follow':this.follow(dt,think,ctx,P);break;
   case'guard':this.guard(dt,think,ctx,P);break}},
 resume(){const T=this.tg;if(this.tame)return this.setState('follow',1e9);if(this.boss&&okT(T))return this.setState('stalk',1e9);if(okT(T)&&this.anger>0&&!this.baby&&this.sp.atk.length)this.setState('stalk',12);else this.setState(this.baby||!this.boss&&this.hp<this.maxHp*.5?'flee':'idle',4)},
 next(ctx){const m=this.m,n=ctx.night;if(n>.6&&!this.boss&&Math.random()<({raptor:.3,dilo:.05,allo:.55,trex:.6}[this.kind]??.7)){this.setState('sleep',rand(30,70));return}
  this.pickGoal();this.setState('wander',rand(9,20))},
 pickGoal(){const m=this.m,g=this.goal,W=m.world;let cx=this.home.x,cz=this.home.z,R=herb(this)?16:26;this.pace=0;
  if(this.baby){const a=m.adult(this);if(a){cx=a.pos.x;cz=a.pos.z;R=3+a.len*.45;this.pace=Math.random()<.45?this.sp.run*.6*sqrt(this.scale):0}}
  else if(this.herd!=null){const h=m.herdOf(this);cx=h.gx;cz=h.gz;R=6+this.len*.9+h.n*1.2}
  for(let i=0;i<12;i++){const a=rand(TAU),r=R*sqrt(rand(.08,1));g.x=cx+sin(a)*r;g.z=cz+cos(a)*r;if(m.good(g.x,g.z,this)&&(i>6||m.clear(this.pos.x,this.pos.z,g.x,g.z)))return}g.x=this.pos.x;g.z=this.pos.z},
 sense(ctx,P){const m=this.m,sp=this.sp;if(m.calm){/* Little Explorer: nobody is shy or cross */this.sees=false;this.sus=0;this.tg=null;return}this.tHunt-=this.tdt;if(!P||P.down){this.sus=max(0,this.sus-.2);this.sees=false;if(this.tg===P)this.tg=null;return}
  const dx=P.pos.x-this.pos.x,dz=P.pos.z-this.pos.z,D=this.pd=hypot(dx,dz),n=ctx.night;let R=sp.see*(this.temper==='fierce'||this.wild?1.15:1);if(P.crouch)R*=.42;R*=n>.5?(sp.nightSee||.75):1;if(this.state==='sleep')R*=.25;if(P.vel&&hypot(P.vel.x,P.vel.z)>4.5)R*=1.25;if(dx*sin(this.yaw)+dz*cos(this.yaw)<0)R*=.6;if(P.riding)R*=1.15;
  this.sus=clamp(this.sus+(D<R?(1.25-D/R)*1.5:-.4)*this.tdt,0,2);if(m.isSafe(P.pos))this.sus=min(this.sus,.3);this.sees=this.sus>.5;const s=this.state;
  if(herb(this)){// a hunter close by
   if(!this.anger&&s!=='flee'&&this.kind!=='bronto')for(const o of m.list){if(o.dead||o.tame||herb(o)||o.tg!==this&&!(o.tg&&o.tg.herd!=null&&o.tg.herd===this.herd))continue;if(m.d2(o,this)<196&&(o.state==='stalk'||o.state==='attack'||o.state==='charge')){this.sp_=o;if(o===this.foe||this.baby||this.temper!=='fierce'||!sp.atk.length)this.setState('flee',rand(4,6));else{this.tg=o;this.anger=8;this.setState('stalk',8)}return}}
   if(this.anger>0&&okT(this.tg)&&!this.baby&&sp.atk.length&&/idle|graze|wander|alert/.test(s)&&this.stT<8){this.setState('stalk',12);return}
   if(!/idle|graze|wander|sleep/.test(s))return;const close=4+this.len*.4,quick=P.vel&&hypot(P.vel.x,P.vel.z)>3.4;
   if(this.baby||this.temper==='wary'){if(this.sees&&D<close*(quick?1.7:1)&&this.kind!=='bronto'){this.sp_=P;this.setState('flee',rand(2.5,4));return}}
   if((this.temper==='fierce'||this.wild)&&this.sees&&D<close+3&&sp.atk.length){this.warn=(this.warn||0)+this.tdt;if(this.calm<0||this.warn<.4){this.calm=5;this.sp_=P;this.setState('alert',1.4);this.roar(1.5)}else if(this.warn>2.6){this.warn=0;this.tg=P;this.anger=7;this.setState('stalk',7)}return}else this.warn=max(0,(this.warn||0)-this.tdt);
   if(this.sees&&this.calm<0&&this.kind!=='bronto'){this.calm=rand(9,18);this.sp_=P;this.setState('alert',rand(1.6,3.2))}else if(this.kind==='bronto'&&D<22&&s!=='sleep'&&Math.random()<.04)this.glance(P.pos.x,P.pos.y,P.pos.z,3);return}
  // hunters
  if(/idle|wander|graze|sleep/.test(s)){if(this.sees&&this.cool<0&&!(this.baby)){if(this.temper==='gentle'&&D>9&&this.anger<=0)return;this.tg=P;m.packAlert(this,P);this.setState('alert',this.kind==='raptor'?.7:1);this.say(null,1);return}
   if(this.baby&&this.sees&&D<8){this.sp_=P;this.setState('flee',3);return}
   if(this.tHunt<0&&!this.baby&&!this.boss){this.tHunt=rand(60,130);const v=m.nearest(this.pos,60,o=>herb(o)&&!o.tame&&!o.dead&&o.kind!=='bronto'&&o.state!=='down');if(v&&D>25){this.tg=v;this.chase=14;m.packAlert(this,v);this.setState('stalk',16)}}}},
 afterAlert(ctx,P){const T=this.tg;if(herb(this)){if(this.anger>0&&okT(T)&&this.sp.atk.length&&!this.baby)this.setState('stalk',12);else this.setState(Math.random()<.7?'graze':'idle',rand(4,9));return}
  if(okT(T)&&(this.sees||this.anger>0||T!==P))this.setState('stalk',30);else{this.tg=null;this.setState('idle',2)}},
 fleeing(dt,think,P){const T=this.sp_||P,sp=this.sp;if(!T){this.setState('idle',2);return}const dx=this.pos.x-T.pos.x,dz=this.pos.z-T.pos.z,l=hypot(dx,dz)||1;let x=this.pos.x+dx/l*12,z=this.pos.z+dz/l*12;if(this.baby){const a=this.m.adult(this);if(a){x=a.pos.x+dx/l*a.len*.5;z=a.pos.z+dz/l*a.len*.5}}
  const s=this.baby?sp.run*.7*sqrt(sqrt(this.scale)):herb(this)?sp.run:sp.run;if(this.moveTo(x,z,s)<1.5&&this.baby)this.glance(T.pos.x,T.pos.y+.5,T.pos.z);if(think&&Math.random()<.05)this.say(null,.6,1.15);if((this.stT<0&&l>10)||this.stT<-6||l>38){this.sus=0;this.calm=8;this.cool=max(this.cool,6);if(this.herd==null){this.home.x=lerp(this.home.x,this.pos.x,.3);this.home.z=lerp(this.home.z,this.pos.z,.3)}this.setState('alert',1.2);this.tg=this.anger>0?this.tg:null}},
 // ---- fighting ----
 quit(t=6){this.tg=null;this.cool=t;this.sus=0;this.anger=0;this.setState('wander',12);this.pickGoal()},
 hunt(dt,think,ctx,P){const m=this.m,sp=this.sp,T=this.tg,player=T===P;if(!okT(T)||player&&m.isSafe(P.pos)&&!this.boss)return this.quit();const dx=T.pos.x-this.pos.x,dz=T.pos.z-this.pos.z,D=hypot(dx,dz),r=sp.rad*this.scale,tr=player?.4:T.sp.rad*T.scale;
  this.glance(T.pos.x,T.pos.y+(player?.6:T.len*.2),T.pos.z,.4);
  if(!player&&!herb(this)&&this.anger<=0){if((this.chase-=dt)<0){this.say(null,.6);return this.quit(12)}}
  if(player&&!this.boss){if(!this.sees&&this.anger<=0&&D>12){this.lost=(this.lost||0)+dt;if(this.lost>5){this.lost=0;return this.quit()}}else this.lost=0;if(D>sp.see*2)return this.quit()}
  if(herb(this)&&(this.anger<=0||D>34)){this.setState('alert',2);this.tg=null;return}
  if(!herb(this)&&!this.wild&&!this.boss&&this.temper==='wary'&&this.hp<this.maxHp*.5&&player&&this.hp>this.maxHp*.3&&!this.ran){this.ran=true;this.sp_=T;this.setState('flee',4);return}
  if(this.wild&&!this.boss&&this.hp<this.maxHp*.25&&!this.ran&&Math.random()<.5){this.ran=true;this.sp_=T;this.setState('flee',6);return}else if(this.wild&&this.hp<this.maxHp*.25)this.ran=true;
  if(this.boss)return this.bossMove(dt,think,T,D,r,tr);
  const fr=this.rig.snout[2]*this.scale,gap=D-fr-tr;
  if(this.kind==='raptor'||this.kind==='dilo'){
   if(this.go>0){this.go-=dt;this.moveTo(T.pos.x,T.pos.z,sp.run*(this.kind==='dilo'?1.05:1));const fa=abs(angDiff(this.yaw,atan2(dx,dz)));if(gap<.5&&fa<.7){this.go=0;return this.begin('bite',T)}if(this.leapy&&gap>1.2&&gap<4.2&&fa<.25){this.go=0;return this.begin('leap',T)}if(this.go<=0)this.cool=rand(1,2);return}
   // circle: each hunter keeps its own side of the prey
   const n=m.packSlot(this,T),dilo=this.kind==='dilo',Ro=(dilo?11:7.5)+tr+n.i*.9,a=n.a+this.st*(dilo?.12:.22)*(this.id%2?1:-1),x=T.pos.x+sin(a)*Ro,z=T.pos.z+cos(a)*Ro,l=hypot(x-this.pos.x,z-this.pos.z);
   if(l>1.4)this.moveTo(x,z,l>7?sp.run:l>3?sp.run*.55:sp.walk*1.3);else this.face(T.pos.x,T.pos.z);
   if(think&&Math.random()<.05)this.say(null,.8);
   if(this.cool<0&&D<Ro+7&&m.token(this,T)){this.go=3.6;this.leapy=Math.random()<(dilo?.7:.5);this.say(null,.9,1.1)}return}
  if(sp.atk[0]==='tailswipe'){// turn a flank and swing
   if(D<this.len*.52+tr&&this.cool<0&&m.token(this,T))return this.begin('tailswipe',T);if(D>this.len*.46+tr)this.moveTo(T.pos.x,T.pos.z,sp.run);else this.face(this.pos.x*2-T.pos.x,this.pos.z*2-T.pos.z,sp.turn*.6);return}
  // big ones: close in slowly, wind up, charge straight
  const fa=abs(angDiff(this.yaw,atan2(dx,dz)));
  if(this.cool<0&&fa<.45&&m.token(this,T)){if(gap<this.len*.14+.6)return this.begin(sp.atk[0],T);if(gap>4&&gap<20&&m.clear(this.pos.x,this.pos.z,T.pos.x,T.pos.z))return this.begin('charge',T)}
  const hold=this.cool>0?this.len*.55:0;if(gap>max(.4,hold))this.moveTo(T.pos.x,T.pos.z,gap>18||!player?sp.run:sp.walk*1.35);else this.face(T.pos.x,T.pos.z)},
 bossMove(dt,think,T,D,r,tr){const m=this.m,sp=this.sp,f=this.hp/this.maxHp,ph=f>.66?1:f>.33?2:3;if(ph!==this.phase){this.phase=ph;this.setState('attack',4);this.tgA=T;this.play('roar',2.6);this.phaseGlow=(ph-1)*.4;m.ctx?.onAsh?.(this,ph===3?14:8);m.ctx?.onPhase?.(this,ph);return}
  const gap=D-this.rig.snout[2]*this.scale-tr,fa=abs(angDiff(this.yaw,atan2(T.pos.x-this.pos.x,T.pos.z-this.pos.z)));
  if(this.cool<0){if(ph>1&&D<this.len*.8&&this.last!=='stomp'&&this.last!=='roar'&&(this.sinceQ=(this.sinceQ||0)+1)>(ph===3?0:1)&&(this.sinceQ=0,true))return this.begin('stomp',T);if(fa<.4){if(gap<1.6)return this.begin('bite',T);if(gap>5&&gap<26&&Math.random()<.04)return this.begin('charge',T)}}
  if(gap>.6)this.moveTo(T.pos.x,T.pos.z,(gap>14?sp.run:sp.walk*1.5)*(ph===3?1.25:1));else this.face(T.pos.x,T.pos.z)},
 begin(n,T){const A=ATK[n],q=(this.boss&&this.phase===3)||this.wild?.88:1,sz=this.sp.heavy&&n==='bite'?1.25:1,w=max(.52,A.w*q*sz),h=A.h*(n==='bite'?sz:1),tot=w+h+A.r*sz*q;this.last=n;this.tgA=T;this.setState(n==='charge'?'charge':'attack',9);
  const dx=T.pos.x-this.pos.x,dz=T.pos.z-this.pos.z,side=dx*cos(this.yaw)-dz*sin(this.yaw)>0?1:-1,D=hypot(dx,dz);this.play(n,tot,{wind:w/tot,end:(w+h)/tot,hit:n==='stomp'?(w+h*.5)/tot:undefined,side,move:n==='leap'?clamp(D+.4,3,this.len*1.7):undefined});
  if(n==='charge'){this.run=0;this.say(null,1.1,.95)}else if(n!=='bite'||Math.random()<.6)this.say(null,.8,1.05)},
 strikeTick(dt,ctx,P){const A=this.act,T=this.tgA,sp=this.sp;if(!A||!T){this.cool=rand(1.3,2.8)*(this.boss?[0,.9,.75,.45][this.phase]:herb(this)?.8:1);this.want.s=0;if(this.tame)this.setState('guard',6);else this.resume();return}
  const u=A.u,x=T.pos.x,z=T.pos.z;this.fs=0;this.want.s=0;
  if(A.n==='roar'){this.face(x,z);return}
  if(u<A.w){if(u<A.w*.82){if(A.n==='tailswipe'){this.faceY=atan2(x-this.pos.x,z-this.pos.z)+PI*.62*-A.side;this.faceR=sp.turn}else this.face(x,z,sp.turn*(A.n==='charge'?1.1:.8))}else this.faceY=null;return}
  if(A.n==='charge'){if(u<A.h){this.run+=dt;const fx=sin(this.yaw),fz=cos(this.yaw),ah=(x-this.pos.x)*fx+(z-this.pos.z)*fz;this.fs=sp.dash*sqrt(sqrt(this.scale))*min(1,this.run*2.6);if(ah>0&&!A.dealt){this.faceY=atan2(x-this.pos.x,z-this.pos.z);this.faceR=sp.turn*.2}else this.faceY=null;if(ah<-this.len*.35||this.bump){A.t=A.h*A.T;A.u=A.h;if(this.bump){this.bump=false;this.setState('stagger',1.1);this.cool=2;return}}}else this.fs=max(0,sp.dash*(1-(u-A.h)/(1-A.h)*2.2))*.8}
  else if(A.move&&u<A.h)this.fs=A.move/((A.h-A.w)*A.T);
  if(A.n==='stomp'){if(A.hit&&!A.dealt){A.dealt=true;this.quake()}return}
  if(!A.dealt&&u<A.h+.04)if(this.touches(A.n,T)){A.dealt=true;this.land(A.n,T)}},
 quake(){const f=this.legs[this.rig.quad?2:0];_a.set(f.x,f.y,f.z);this.m.wave(this,_a,5+this.len*.75,this.sp.dmg*.8);this.m.step(this,1.6*(this.sp.heavy||.3)*this.scale)},
 touches(n,T){const D=T.isDino||T.rig,r=D?T.sp.rad*T.scale:.4,ty=D?T.pos.y+T.len*.16:T.pos.y+.5;const near=(p,R)=>{const dy=abs(p.y-ty);if(dy>R+(D?T.len*.3:1.1))return false;const X=p.x-T.pos.x,Z=p.z-T.pos.z;return X*X+Z*Z<(R+r)*(R+r)};const g=this.rig,k=this.scale;
  if(n==='tailswipe'){for(let i=1;i<5;i++){_p[0]=g.J[(g.T0+i)*3];_p[1]=g.J[(g.T0+i)*3+1];_p[2]=g.J[(g.T0+i)*3+2];if(near(this.bone(g.T0+i,_p,_a),.35*k*g.hw+.25))return true}return near(this.tailTip(_a),.4*k+.3)}
  this.mouth(_a);this.head(_b);const R=g.headR*k*(n==='charge'?1.5:1.1)+.12;return near(_a,R)||near(_b,R)||(n==='leap'&&near(_c.copy(this.pos).setY(this.pos.y+this.air+.4),r+.5))||(n==='charge'&&near(_c.copy(this.pos).setY(ty),this.sp.rad*k*.9))},
 land(n,T,by=this){const mul={charge:1.3,leap:1.1,tailswipe:1.1,headbutt:1,bite:1}[n]||1,dmg=this.sp.dmg*mul*(this.boss?1.15:1)*(this.baby?.4:1),kn={charge:9,tailswipe:9,headbutt:8,leap:4,bite:3}[n]||4;this.say(n==='bite'||n==='leap'?'bite':'grunt',.9);
  if(T.rig){if(T.tame&&this.tame)return;let d=dmg*2.2;if(!this.tame&&!T.tame)d=min(d,max(0,T.hp-T.maxHp*.42));T.foe=this;T.hurt(d,{from:this.pos,by:this});if(!this.tame&&!T.tame)this.chase=0;if(T.sp.rad*T.scale<this.sp.rad*this.scale*.8&&!T.dead&&T.state!=='down')T.setState('stagger',.7)}
  else if(!this.tame)T.hurt?.(dmg,this.pos,kn)},
 // ---- friends ----
 ridden(dt){const v=this.drive,l=hypot(v.x,v.z),sp=this.sp;if(l>.06){this.want.x=v.x/l;this.want.z=v.z/l;this.want.s=min(1,l)*(v.run?sp.dash*.96:sp.walk*1.9+.6);this.faceY=null}else this.want.s=0;
  const A=this.act;if(A?.ride){if(A.move&&A.u>=A.w&&A.u<A.h)this.want.s=max(this.want.s,A.move/((A.h-A.w)*A.T));if(A.u>=A.w&&!A.dealt){if(A.n==='stomp'){if(A.hit){A.dealt=true;this.quake()}}else for(const o of this.m.list)if(o!==this&&!o.tame&&!o.dead&&this.m.d2(o,this)<(this.len+o.len)**2&&this.touches(A.n,o)){A.dealt=true;this.land(A.n,o);break}}}},
 follow(dt,think,ctx,P){if(!P)return;const m=this.m,sp=this.sp;this.hp=min(this.maxHp,this.hp+this.maxHp*.012*dt);
  if(think){let f=null,b=24*24;for(const o of m.list){if(o.tame||o.dead||o.state==='down'||!(o.tg===P||o.tg&&o.tg.tame)||!/stalk|attack|charge/.test(o.state))continue;const q=m.d2(o,this);if(q<b){b=q;f=o}}if(f&&!this.baby&&sp.atk.length&&this.hp>this.maxHp*.2){this.tg=f;this.setState('guard',12);this.say(null,1);return}
   if(ctx.night>.7&&!P.riding&&P.vel&&hypot(P.vel.x,P.vel.z)<.1&&(this.still=(this.still||0)+.27)>25){this.still=0;this.setState('sleep',10);return}else if(P.vel&&hypot(P.vel.x,P.vel.z)>.5)this.still=0}
  // formation: small friends close, big ones further out, always on their own side
  const i=m.tameIndex(this),a=(ctx.heading??(this.hd=P.vel&&hypot(P.vel.x,P.vel.z)>.8?atan2(P.vel.x,P.vel.z):this.hd||0))+PI+(i%2?1:-1)*(.55+.25*(i>>1)),R=2+this.len*.42+(i>>1)*1.8+(P.riding?P.riding.len*.4:0),x=P.pos.x+sin(a)*R,z=P.pos.z+cos(a)*R,l=hypot(x-this.pos.x,z-this.pos.z);
  if(this.trot?l>1.2:l>3+this.len*.15){this.trot=true;this.moveTo(x,z,l>9?sp.dash*.95:l>4.5?max(sp.run,5):sp.walk*1.6);if(l>70&&!this.shown){this.pos.x=x;this.pos.z=z;this.snap=true}}else{this.trot=false;this.want.s=0;if(think&&Math.random()<.06)this.glance(P.pos.x,P.pos.y+.8,P.pos.z,2.5)}},
 guard(dt,think,ctx,P){const T=this.tg;if(!okT(T)||T.tame||this.stT<0||hypot(P.pos.x-this.pos.x,P.pos.z-this.pos.z)>17){this.tg=null;return this.setState('follow',1e9)}
  const dx=T.pos.x-this.pos.x,dz=T.pos.z-this.pos.z,D=hypot(dx,dz),n=this.sp.atk[0],tr=T.sp.rad*T.scale,sw=n==='tailswipe',gap=D-(sw?0:this.rig.snout[2]*this.scale)-tr;this.glance(T.pos.x,T.pos.y+T.len*.2,T.pos.z);
  if(this.cool<0&&gap<(sw?this.len*.5:.8)&&(sw||abs(angDiff(this.yaw,atan2(dx,dz)))<.5))return this.begin(n,T);if(gap>(sw?this.len*.42:.3))this.moveTo(T.pos.x,T.pos.z,this.sp.dash*.85);else this.face(T.pos.x,T.pos.z)},
 // ---- legs under it all: steering, turning, terrain ----
 steer(){const m=this.m,W=m.world,w=this.want,p=this.pos,r=this.sp.rad*this.scale;
  if(hypot(p.x-this.ox,p.z-this.oz)>7||m.time-this.ot>4){this.ox=p.x;this.oz=p.z;this.ot=m.time;this.obs=W.near(p.x,p.z,1)}
  const base=atan2(w.x,w.z),look=clamp(w.s*1.1,2.2,9)+r*1.6;let best=-1e9,bx=w.x,bz=w.z;for(let i=0;i<9;i++){const a=base+STEER[i],x=sin(a),z=cos(a);let s=cos(STEER[i])*2-(i?.08:0)+(x*this.sx+z*this.sz)*.35;
   for(let k=1;k<4;k++){const L=look*k/3;if(!m.good(p.x+x*L,p.z+z*L,this,true))s-=4.5-k}
   for(const o of this.obs){if(o.dead||this.brush(o,r))continue;const dx=o.x-p.x,dz=o.z-p.z,f=dx*x+dz*z;if(f<-.2||f>look+o.r)continue;const c=abs(dx*z-dz*x),R=o.r+r*.75;if(c<R)s-=2.4*(1-f/(look+o.r+.1))+.6}
   for(const o of m.list){if(o===this||o.dead||o===this.tg)continue;const dx=o.pos.x-p.x,dz=o.pos.z-p.z,R=r+o.sp.rad*o.scale+.4,f=dx*x+dz*z;if(f<0||f>look+R||abs(dx)>30)continue;const c=abs(dx*z-dz*x);if(c<R)s-=1.5*(1-f/(look+R))}
   if(s>best){best=s;bx=x;bz=z}}
  this.sx=bx;this.sz=bz;this.blockedAll=best<-2.5},
 brush(o,r){return o.t==='tree'&&r>1.05&&(o.top<3||o.r<.34)||o.t==='rock'&&o.r<r*.45},
 move(dt){const m=this.m,W=m.world,sp=this.sp,w=this.want,size=sqrt(this.len/4),p=this.pos,net=(this.netted>0?(this.len<5?0:.3):1)*(this.mire>0?.45:1);let s=w.s*net*(this.baby&&this.state==='wander'?1.15:1);
  if(s>.02&&this.fs==null){if((this.tSteer-=dt)<0){this.tSteer=this.near<90?.13:.45;this.steer()}}
  let want=null,mt=sp.turn*(this.baby?1.4:1)*(net<1?.3:1);if(this.fs==null&&s>.02)want=atan2(this.sx,this.sz);else if(this.faceY!=null){want=this.faceY;mt=min(this.faceR||mt,mt*1.6)*(net<1?.2:1)}
  const df=want==null?0:angDiff(this.yaw,want);this.av=damp(this.av,want==null?0:clamp(df*4.5,-mt,mt),9/size,dt);this.yaw+=this.av*dt;if(this.yaw>PI)this.yaw-=TAU;else if(this.yaw<-PI)this.yaw+=TAU;
  let v=this.sp_v||0;if(this.fs!=null)v=damp(v,this.fs*net,18,dt);else{const al=max(0,cos(df)),tv=s*(abs(df)>1.5?.12:.2+.8*al*al),ac=sp.acc*dt;v+=clamp(tv-v,-ac*1.7,ac)}if(v<.01)v=0;this.sp_v=v;
  if(v>0){const fx=sin(this.yaw)*v*dt,fz=cos(this.yaw)*v*dt;let nx=p.x+fx,nz=p.z+fz,ok=true;if(!m.pass(p,nx,nz,this)){if(m.pass(p,nx,p.z,this))nz=p.z;else if(m.pass(p,p.x,nz,this))nx=p.x;else{ok=false;nx=p.x;nz=p.z}this.stuck+=dt;if(this.state==='charge')this.bump=true}
   if(ok){p.x=nx;p.z=nz}
   if(this.near<130){const r=sp.rad*this.scale*.62;for(const o of this.obs){if(o.dead||this.brush(o,r*1.6))continue;const dx=p.x-o.x,dz=p.z-o.z,R=r+o.r*(o.t==='rock'?.82:1),d=dx*dx+dz*dz;if(d<R*R&&d>1e-6){const q=sqrt(d);const X=p.x+dx/q*(R-q),Z=p.z+dz/q*(R-q);if(m.pass(p,X,Z,this)){p.x=X;p.z=Z}if(this.state==='charge'&&o.r>.45&&(-dx*sin(this.yaw)-dz*cos(this.yaw))/q>.7)this.bump=true;this.stuck+=dt*.5}}}
   if(this.stuck>0)this.stuck=max(0,this.stuck-dt*.3);if(this.stuck>2.5&&this.fs==null){this.stuck=0;if(this.state==='wander')this.pickGoal();else if(this.state==='flee')this.stT=min(this.stT,0)}}
  else if(s>.1&&this.blockedAll){this.stuck+=dt}
  p.y=W.h(p.x,p.z)}
});
Dino.prototype.isDino=true;
const STEER=[0,.35,-.35,.75,-.75,1.25,-1.25,2,-2];

export class Dinos{
 constructor(world,scene,A,sound){this.world=world;this.scene=scene;this.A=A;this.sound=sound;this.list=[];this.rigs={};this.herds=new Map();this.time=0;this.frame=0;this.waves=Array.from({length:6},()=>({on:false,x:0,y:0,z:0,r:0,max:0,dmg:0,by:null,hit:false}));this.safe=[POI.home,POI.burrow,POI.toybox];this.fr=new T.Frustum();this.pm=new T.Matrix4();this.sph=new T.Sphere();this.ctx=null}
 rig(k){return this.rigs[k]??=buildRig(k,this.A,this.world.Q?.tex||1024)}
 /** build every skeleton ahead of time (about a second in total): await dinos.prepare(p=>progress) */
 async prepare(tick){const K=Object.keys(SPECIES);for(let i=0;i<K.length;i++){this.rig(K[i]);tick?.((i+1)/K.length);await new Promise(r=>setTimeout(r))}}
 spawn(kind,o={}){const d=new Dino(this,kind,o);this.list.push(d);if(d.herd!=null)this.herdOf(d).n++;return d}
 remove(d){const i=this.list.indexOf(d);if(i<0)return;this.list.splice(i,1);if(d.herd!=null){const h=this.herds.get(d.herd);if(h&&--h.n<=0)this.herds.delete(d.herd)}d.gone=true;this.scene.remove(d.root);d.rig.free.push({root:d.root,mesh:d.mesh,U:d.U});for(const o of this.list){if(o.tg===d)o.tg=null;if(o.sp_===d)o.sp_=null;if(o.tgA===d)o.tgA=null}}
 d2(a,b){const x=a.pos.x-b.pos.x,z=a.pos.z-b.pos.z;return x*x+z*z}
 herdOf(d){let h=this.herds.get(d.herd);if(!h)this.herds.set(d.herd,h={gx:d.pos.x,gz:d.pos.z,hx:d.pos.x,hz:d.pos.z,t:rand(25,50),n:0,d});return h}
 adult(b){let r=null,q=1e9;for(const o of this.list){if(o===b||o.baby||o.dead||o.kind!==b.kind||o.herd!==b.herd)continue;const l=this.d2(o,b);if(l<q){q=l;r=o}}return r}
 isSafe(p){for(const s of this.safe)if((p.x-s.x)**2+(p.z-s.z)**2<s.r*s.r)return true;return false}
 // is this a place that animal would choose to walk?
 good(x,z,d,near){const W=this.world,h=W.h(x,z);if(h<(near?-.12:.4)*d.rig.H*d.scale-(d.tame?.35:0)||abs(x)>HALF-40||abs(z)>HALF-40)return false;if(!d.tame&&!d.boss)for(const s of this.safe)if((x-s.x)**2+(z-s.z)**2<s.r*s.r*.9)return false;const e=1.5,gx=W.h(x+e,z)-h,gz=W.h(x,z+e)-h;return gx*gx+gz*gz<e*e*(d.boss?1.2:.62)}
 clear(x,z,X,Z){if(x===undefined){while(this.list.length)this.remove(this.list[0]);return}const W=this.world;for(let i=1;i<6;i++){if(W.h(lerp(x,X,i/6),lerp(z,Z,i/6))<.1)return false}return true}
 // hard limit: never deeper than the hips, never up a cliff. If it is already in a bad spot, it may only move toward better ground
 pass(p,x,z,d){const W=this.world,h=W.h(x,z),h0=W.h(p.x,p.z),lim=-.42*d.rig.H*d.scale;if(abs(x)>HALF-15||abs(z)>HALF-15)return false;if(h<lim&&h<h0+1e-4)return false;const l=hypot(x-p.x,z-p.z);if(l>1e-5&&(h-h0)/l>1.25)return false;if(W.blocks?.size&&W.blocked(x,z,W.h(x,z),1))return false;return true}
 token(d,T){if(T!==this.ctx?.player)return true;let n=0;for(const o of this.list)if(o!==d&&!o.dead&&(o.state==='attack'||o.state==='charge'||o.go>0&&o.state==='stalk')&&(o.tgA===T&&o.state!=='stalk'||o.tg===T&&o.state==='stalk'))n++;return n<2}
 packSlot(d,T){let i=0,n=0;for(const o of this.list){if(o.dead||o.tg!==T||o.state==='flee'||o.rig.quad)continue;if(o===d)i=n;n++}_s.i=i;_s.a=(this.time*.06)+i/max(1,n)*TAU+(T.pos.x+T.pos.z)*0;return _s}
 packAlert(d,T){if(d.herd==null)return;for(const o of this.list)if(o!==d&&o.herd===d.herd&&!o.dead&&!o.tame&&!o.baby&&/idle|wander|graze|sleep/.test(o.state)&&this.d2(o,d)<1600){o.tg=T;o.sus=max(o.sus,1.2);o.sees=true;if(T!==this.ctx?.player)o.chase=14;o.setState('alert',rand(.5,1.3))}}
 tameIndex(d){let i=0;for(const o of this.list){if(o===d)return i;if(o.tame&&!o.drive)i++}return i}
 /** loud noise (gunshot): grazers look up, sleepers wake, hunters get curious */
 alert(p,r=38){for(const d of this.list){if(d.dead||d.tame||!d.ai)continue;const q=hypot(d.pos.x-p.x,d.pos.z-p.z);if(q>r)continue;d.sus=max(d.sus,.55);if(d.state==='sleep'&&q<r*.6)d.setState('alert',1.5);else if(/graze|idle/.test(d.state)&&herb(d)&&d.kind!=='bronto'&&d.calm<6){d.calm=8;d.sp_=this.ctx?.player;d.setState('alert',rand(1.5,3))}}}
 step(d,pw,l){this.sound?.play('stomp',{at:d.pos,v:min(1.3,.25+pw*.8),r:clamp(1.25-pw*.35,.6,1.3),range:25+pw*60,gap:.07});this.ctx?.onStep?.(d,pw,l)}
 wave(d,p,R,dmg){const w=this.waves.find(w=>!w.on)||this.waves[0];w.on=true;w.x=p.x;w.y=p.y;w.z=p.z;w.r=.5;w.max=R;w.dmg=dmg;w.by=d;w.hit=false;this.ctx?.onWave?.(w);return w}
 nearest(p,mx=1e9,f){let r=null,b=mx*mx;for(const d of this.list){if(d.dead||f&&!f(d))continue;const x=d.pos.x-p.x,z=d.pos.z-p.z,q=x*x+z*z;if(q<b){b=q;r=d}}return r}
 /** keep a walking body (the player) from standing inside a dinosaur */
 push(p,r=.35){for(const d of this.list){if(d.dead||d.drive)continue;const R=d.sp.rad*d.scale*.8+r,o=d.len*.2;if(abs(p.x-d.pos.x)>R+o||abs(p.z-d.pos.z)>R+o||p.y>d.pos.y+d.rig.H*d.scale*1.5||p.y+1<d.pos.y+d.rig.belly*d.scale*.9&&d.rig.belly*d.scale>1.2)continue;for(let k=-1;k<2;k+=2){const x=p.x-d.pos.x-sin(d.yaw)*o*k,z=p.z-d.pos.z-cos(d.yaw)*o*k,q=x*x+z*z;if(q<R*R&&q>1e-6){const l=sqrt(q);p.x+=x/l*(R-l);p.z+=z/l*(R-l)}}}}
 separate(){const L=this.list;for(let i=0;i<L.length;i++){const a=L[i];if(a.dead||a.gone)continue;for(let j=i+1;j<L.length;j++){const b=L[j];if(b.dead)continue;const dx=b.pos.x-a.pos.x,dz=b.pos.z-a.pos.z,far=(a.len+b.len)*.45;if(abs(dx)>far||abs(dz)>far)continue;const ra=a.sp.rad*a.scale*.85,rb=b.sp.rad*b.scale*.85,R=ra+rb,ma=a.len**2,mb=b.len**2,wa=(a.freeze||!a.ai&&b.ai)?0:(b.freeze||!b.ai&&a.ai)?1:mb/(ma+mb);
   for(let u=-1;u<2;u+=2)for(let v=-1;v<2;v+=2){const oa=a.len*.19*u,ob=b.len*.19*v,x=b.pos.x+sin(b.yaw)*ob-a.pos.x-sin(a.yaw)*oa,z=b.pos.z+cos(b.yaw)*ob-a.pos.z-cos(a.yaw)*oa,q=x*x+z*z;if(q>=R*R||q<1e-6)continue;const l=sqrt(q),k=(R-l)*.35;const ax=a.pos.x-x/l*k*wa,az=a.pos.z-z/l*k*wa,bx=b.pos.x+x/l*k*(1-wa),bz=b.pos.z+z/l*k*(1-wa);if(wa>0&&this.pass(a.pos,ax,az,a)){a.pos.x=ax;a.pos.z=az}if(wa<1&&this.pass(b.pos,bx,bz,b)){b.pos.x=bx;b.pos.z=bz}}}}}
 update(dt,ctx){this.ctx=ctx;dt=min(dt,.1);if(ctx.pause){const L=ctx.player?.pos;for(const d of this.list)if(!d.freeze&&!d.boss&&!d.gone&&!d.dead&&d.root.visible&&L&&hypot(d.pos.x-L.x,d.pos.z-L.z)<90){/* the world keeps breathing during talks and scenes */if(d.act&&!/roar/.test(d.act.n))d.act=null;d.want.s=0;d.pose(dt,0);d.place()}else if(d.freeze){d.tick(dt,ctx);d.vis=0;d.root.visible=true;d.pose(dt,0);d.place()}return}this.time+=dt;this.frame++;ctx.night??=this.world.night||0;ctx.time??=this.time;const cam=ctx.camera,c=cam?cam.position:_o;if(cam){this.pm.multiplyMatrices(cam.projectionMatrix,cam.matrixWorldInverse);this.fr.setFromProjectionMatrix(this.pm)}
  for(const h of this.herds.values()){if((h.t-=dt)<0){h.t=rand(35,70);if(h.d&&(h.d.dead||h.d.gone||h.d.tame))h.d=this.list.find(o=>o.herd!=null&&this.herds.get(o.herd)===h&&!o.dead&&!o.tame)||null;if(h.d)for(let i=0;i<10;i++){const a=rand(TAU),r=rand(10,42),x=h.hx+sin(a)*r,z=h.hz+cos(a)*r;if(this.good(x,z,h.d)&&this.clear(h.gx,h.gz,x,z)){h.gx=x;h.gz=z;break}}}}
  this.separate();
  for(let i=this.list.length;i--;){const d=this.list[i];if(!d)continue;const q=d.near=hypot(d.pos.x-c.x,d.pos.z-c.z,(d.pos.y-c.y)*.5);d.skip+=dt;
   if(q>220){d.root.visible=false;d.shown=false;d.snap=true;if(d.skip>.5){d.tick(d.skip,ctx);d.skip=0;d.place()}}
   else{const ev=q>120?3:1;if((this.frame+d.id)%ev===0){const sdt=d.skip;d.skip=0;d.tick(min(sdt,.25),ctx);d.pdt=(d.pdt||0)+sdt;
     d.root.visible=true;this.sph.center.set(d.pos.x,d.pos.y+d.rig.D.pel[1]*d.scale,d.pos.z);this.sph.radius=d.len*.75;d.shown=!cam||this.fr.intersectsSphere(this.sph);const pe=q>65?2:1;
     if(d.shown||q<28||d.act||d.freeze){if((this.frame+d.id)%pe===0||ev>1){d.vis=q>160?2:q>70?1:0;d.pose(min(d.pdt,.2),d.vis);d.pdt=0}}else{d.snap=true;d.pdt=0;d.lx=d.pos.x;d.lz=d.pos.z;d.lyaw=d.yaw}
     d.place();d.mesh.castShadow=q<60+d.len}}
   if(d.gone)this.remove(d)}
  const P=ctx.player;for(const w of this.waves){if(!w.on)continue;w.r+=dt*11;if(P&&!w.hit&&!w.by.tame){const l=hypot(P.pos.x-w.x,P.pos.z-w.z);if(abs(l-w.r)<.9&&P.pos.y-this.world.h(P.pos.x,P.pos.z)<.5){w.hit=true;_a.set(w.x,w.y,w.z);P.hurt?.(w.dmg,_a,6)}}if(w.by.tame&&!w.hit)for(const d of this.list)if(!d.tame&&!d.dead&&abs(hypot(d.pos.x-w.x,d.pos.z-w.z)-w.r)<.7&&d.wv!==w.by.act_.t){d.wv=w.by.act_.t;d.hurt(w.dmg*1.6,{by:w.by,from:w.by.pos})}if(w.r>w.max)w.on=false}}
 /** o, dir normalised -> {d,t,point,crit,part} with part head neck body tail legF legB */
 ray(o,dir,mx=200){let bt=mx,bd=null,bp='';for(const d of this.list){if(d.dead&&d.dissolve>.1||d.drive&&d.tame)continue;const k=d.scale,x=d.pos.x-o.x,y=d.pos.y+d.air+d.rig.D.pel[1]*k-o.y,z=d.pos.z-o.z,t=x*dir.x+y*dir.y+z*dir.z,R=d.len*.72,q=x*x+y*y+z*z-t*t;if(q>R*R||t<-R||t-R>bt)continue;
   for(const c of d.rig.caps){d.bone(c.b,c.a,_a);d.bone(c.b2,c.c,_b);_d.subVectors(_b,_a);_q.subVectors(_a,o);// closest points of ray and segment
    const a=_d.dot(_d),b=_d.dot(dir),e=_q.dot(dir),f=_q.dot(_d),n=a-b*b;let s=n>1e-6?clamp((b*e-f)/n):0;const tt=max(0,e+s*b);s=clamp((tt*b-f)/a);const px=_q.x+_d.x*s-dir.x*tt,py=_q.y+_d.y*s-dir.y*tt,pz=_q.z+_d.z*s-dir.z*tt,dd=px*px+py*py+pz*pz,r=c.r*k*1.04+.02;if(dd>r*r)continue;const h=max(0,tt-sqrt(r*r-dd));if(h<bt){bt=h;bd=d;bp=c.part}}}
  return bd?{d:bd,t:bt,point:V(o.x+dir.x*bt,o.y+dir.y*bt,o.z+dir.z*bt),crit:bp==='head',part:bp}:null}
}
const _s={i:0,a:0},_o=V();
