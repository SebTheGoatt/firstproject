// The island: height field, terrain shading, sky and time of day, water, forest, rocks, GPU-placed ground cover, block building.
import * as T from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {clamp,lerp,smooth,fbm,ridge,noise,rng,V,G,haze,TAU} from './util.js';
export const SIZE=1400,HALF=700,N=513,STEP=SIZE/(N-1);
export const POI={
 home:{x:20,z:455,r:42,h:7,name:'Lantern Camp'},burrow:{x:-330,z:250,r:44,h:16,name:'The Burrow'},toybox:{x:345,z:130,r:46,h:19,name:'Toybox Hollow'},
 plains:{x:75,z:185,r:120,h:11,name:'Longneck Plains'},gulch:{x:215,z:-95,r:52,h:15,name:'Raptor Gulch'},scar:{x:-300,z:-150,r:56,h:26,name:"Old Scar's Hollow"},
 gate:{x:6,z:-232,r:26,h:34,name:'Cinder Gate'},peak:{x:0,z:-450,r:44,h:158,name:'Cinderpeak'},
 t1:{x:-190,z:395,r:16,h:26,name:'Heron Lookout',tower:1},t2:{x:215,z:345,r:16,h:30,name:'Dune Lookout',tower:1},t3:{x:-455,z:30,r:16,h:44,name:'Fern Lookout',tower:1},t4:{x:420,z:-120,r:16,h:42,name:'Stone Lookout',tower:1}};
const RIVER=[[118,-255],[70,-130],[-55,-30],[-125,105],[-92,255],[-135,400],[-160,560],[-150,720]];
const segD=(x,z)=>{let m=1e9;for(let i=0;i<RIVER.length-1;i++){const[a,b]=RIVER[i],[c,d]=RIVER[i+1],t=clamp(((x-a)*(c-a)+(z-b)*(d-b))/((c-a)**2+(d-b)**2)),q=(x-a-(c-a)*t)**2+(z-b-(d-b)*t)**2;if(q<m)m=q}return Math.sqrt(m)};
function hgen(x,z){
 const wx=x+fbm(x*.006,z*.006,3)*46,wz=z+fbm(x*.006+40,z*.006,3)*46;
 const r=Math.hypot(wx,wz*.98)/HALF,isl=smooth(.985,.74,r);
 let h=9+fbm(x*.0042+3,z*.0042,5)*30+Math.max(0,ridge(x*.0032+9,z*.0032,4)-.62)*95*smooth(330,-40,z);
 const md=Math.hypot(wx-0,wz+450),m=smooth(285,30,md);h+=m*140+m*(1-smooth(60,30,md))*(ridge(x*.013,z*.013,4)-.55)*46*smooth(0,.35,m);
 h=lerp(-16,h,isl);
 for(const k in POI){const p=POI[k],d=Math.hypot(x-p.x,z-p.z);if(d<p.r*2.1){const w=smooth(p.r*2.1,p.r*.8,d);h=lerp(h,p.h+fbm(x*.03,z*.03,2)*1.2,w)}}
 const rd=segD(wx*.75+x*.25,wz*.75+z*.25),ld=Math.hypot(x+58,z+22);const c=Math.max(smooth(46,9,rd),smooth(105,52,ld));h=lerp(h,-3.2+Math.min(0,rd-9)*.05,c*smooth(-300,-225,z));
 return h}
// ---------------------------------------------------------------------------------------------------------------------
// The look. Pieces of GLSL shared by ground, grass, trees, water and sky so they always agree with each other.
const VENT={x:-34,z:-512};// where the smoke rises
const SH={value:V(0,0,0)};// x: how dark drifting cloud shadows get, y: how much sunlight there is (0 night .. 1 noon), z: morning dew
const NZ=`uniform sampler2D tZ;uniform vec3 uShade;
float cloudSh(vec2 p){float c=textureLod(tZ,p*.00115+uTime*vec2(.00055,.00032),1.).r;return 1.-uShade.x*smoothstep(.50,.70,c);}
// one meadow colour for soil and blades: root and tip start from the very same number as the ground below
vec3 meadow(vec2 p){float a=textureLod(tZ,p*.0011+.13,0.).r,b=textureLod(tZ,p*.0062,0.).g,c=textureLod(tZ,p*.031,0.).r;
 vec3 g=mix(vec3(.046,.082,.014),vec3(.112,.146,.028),smoothstep(.30,.70,a*.6+b*.4));
 g=mix(g,vec3(.215,.182,.062),smoothstep(.56,.74,b*.62+c*.38)*.55);return g*(.72+.56*c);}
float bare(vec2 p){float b=textureLod(tZ,p*.0135+.41,0.).g,c=textureLod(tZ,p*.074,0.).r;return smoothstep(.60,.72,b*.72+c*.28);}\n`;
const SKY=`uniform vec3 uSunD,uSunCol,uHaze,uZen,uMid,uGlow,uCl,uCs;uniform float uNight,uCi,uRot;uniform sampler2D tC;
vec3 skyG(vec3 n){float y=max(n.y,0.),s=max(dot(n,uSunD),0.);vec3 c=mix(uMid,uZen,1.-exp(-y*2.3));c=mix(uHaze,c,1.-exp(-y*9.));
 float az=dot(normalize(n.xz+1e-4),normalize(uSunD.xz+1e-4))*.5+.5;c+=uGlow*exp(-y*5.5)*(az*az*az*.95+.05);
 return c+uSunCol*(pow(s,8.)*.15+pow(s,90.)*.45);}
vec2 skyUv(vec3 n){return vec2(fract(atan(n.z,n.x)*.15915494+.5+uRot),1.-acos(clamp(n.y,0.,1.))*.63661977);}
vec3 clouds(vec3 c,vec3 n,vec3 t){float s=max(dot(n,uSunD),0.),f=smoothstep(.0,.16,n.y);
 float ci=t.b*uCi*f*(1.-t.r);c=mix(c,mix(uCs,uCl,.62)+uSunCol*pow(s,6.)*.35,ci*.75);
 float m=smoothstep(.06,.85,t.r)*smoothstep(.0,.05,n.y),rim=smoothstep(.95,.45,t.r);vec3 k=mix(uCs,uCl,smoothstep(.10,.86,t.g+s*s*.08))+uSunCol*(rim*pow(s,12.)*.30+pow(s,20.)*.18);
 return mix(c,mix(uHaze+uSunCol*pow(s,6.)*.5,k,.30+.70*f),m);}\n`;
G.uSkyA=G.uSkyA||{value:1};
const S_=()=>({tC:SK.tC,uSunD:G.uSun,uSunCol:G.uSunCol,uHaze:G.uHaze,uZen:SK.uZen,uMid:SK.uMid,uGlow:SK.uGlow,uCl:SK.uCl,uCs:SK.uCs,uNight:SK.uNight,uCi:SK.uCi,uRot:SK.uRot});
const col_=()=>({value:new T.Color()}),SK={tC:{value:null},uZen:col_(),uMid:col_(),uGlow:col_(),uCl:col_(),uCs:col_(),uNight:{value:0},uCi:{value:.3},uRot:{value:0}};
// colour script (linear light). Each column is a moment of the day: night, sunrise, noon, golden hour
const PAL={zen:[[.0022,.0065,.019],[.090,.200,.47],[.045,.165,.50],[.048,.088,.215]],mid:[[.0055,.0150,.036],[.40,.46,.64],[.18,.40,.80],[.190,.150,.225]],haze:[[.0095,.0200,.040],[.46,.42,.48],[.42,.60,.80],[.30,.140,.085]],
 glow:[[.004,.008,.014],[.62,.34,.20],[.04,.05,.05],[.62,.205,.035]],cl:[[.020,.030,.050],[.90,.68,.60],[1.08,1.09,1.12],[.74,.265,.095]],cs:[[.0035,.0070,.0155],[.34,.33,.46],[.38,.47,.63],[.090,.074,.130]],
 sun:[[.52,.68,1],[1,.80,.60],[1,.955,.87],[1,.66,.34]],hs:[[.10,.17,.36],[.92,.98,1.22],[.62,.80,1.08],[.95,.80,.88]],hg:[[.012,.018,.026],[.32,.27,.18],[.30,.28,.15],[.34,.20,.10]]};
const imgL=u=>new Promise((ok,no)=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>no(new Error('image '+u));i.src='assets/tex/'+u+'.webp'});
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return c};
// --- mip chain that keeps leaves as dense far away as they are up close, with colour bled into the gaps ------------------
function leafMips(img,S,cut,grow=1.12){const c=cv(S,S),g=c.getContext('2d',{willReadFrequently:true});g.drawImage(img,0,0,S,S);const L=[{data:new Uint8Array(g.getImageData(0,0,S,S).data.buffer),width:S,height:S}];
 for(let w=S;w>1;){const p=L[L.length-1].data,n=w>>1,d=new Uint8Array(n*n*4);for(let y=0;y<n;y++)for(let x=0;x<n;x++){let r=0,gg=0,b=0,a=0,i=(y*2*w+x*2)*4;for(let k=0;k<4;k++){const q=p[i+3];r+=p[i]*q;gg+=p[i+1]*q;b+=p[i+2]*q;a+=q;i+=k===1?w*4-4:4}const o=(y*n+x)*4;if(a){d[o]=r/a;d[o+1]=gg/a;d[o+2]=b/a;d[o+3]=a/4}}L.push({data:d,width:n,height:n});w=n}
 for(let k=L.length-2;k>=0;k--){const d=L[k].data,p=L[k+1].data,w=L[k].width,n=w>>1;for(let y=0;y<w;y++)for(let x=0;x<w;x++){const o=(y*w+x)*4;if(d[o+3]<8){const q=((y>>1)*n+(x>>1))*4;d[o]=p[q];d[o+1]=p[q+1];d[o+2]=p[q+2]}}}
 const C=8,hist=new Uint32Array(256),ref=new Float32Array(C*C);for(let k=0;k<L.length;k++){const{data:d,width:w}=L[k],z=w/C;if(z<4)break;for(let cy=0;cy<C;cy++)for(let cx=0;cx<C;cx++){hist.fill(0);for(let y=cy*z;y<(cy+1)*z;y++)for(let x=cx*z;x<(cx+1)*z;x++)hist[d[(y*w+x)*4+3]]++;
   if(!k){let s=0;for(let i=cut;i<256;i++)s+=hist[i];ref[cy*C+cx]=s/z/z;continue}const rf=ref[cy*C+cx],want=(rf+(1-rf)*rf*Math.min(.5,(grow-1)*k))*z*z;let s=0,t=255;for(;t>30;t--){s+=hist[t];if(s>=want)break}if(want<1||t>=cut)continue;const f=cut/t;for(let y=cy*z;y<(cy+1)*z;y++)for(let x=cx*z;x<(cx+1)*z;x++){const o=(y*w+x)*4+3;d[o]=Math.min(255,d[o]*f)}}}
 const t=new T.DataTexture(L[0].data,S,S,T.RGBAFormat);t.mipmaps=L;t.generateMipmaps=false;t.colorSpace=T.SRGBColorSpace;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.wrapS=t.wrapT=T.ClampToEdgeWrapping;t.needsUpdate=true;return t}
// tileable helpers: noise.rg = two soft fractal noises, .b = foam cells, .a = fine grain; wave.rg = water slope, .b = height
function artNoise(){const S=256,d=new Uint8Array(S*S*4),R=rng(91),P=16,lat=[0,1].map(()=>Array.from({length:4},(_,o)=>Float32Array.from({length:(P<<o)**2},()=>R())));
 const per=(l,o,x,y)=>{const n=P<<o,u=x/S*n,v=y/S*n,i=u|0,j=v|0,a=smooth(0,1,u-i),b=smooth(0,1,v-j),A=l[o],k=(p,q)=>A[(q%n)*n+p%n];return lerp(lerp(k(i,j),k(i+1,j),a),lerp(k(i,j+1),k(i+1,j+1),a),b)};
 const pts=Array.from({length:120},()=>[R()*S,R()*S]);for(let y=0;y<S;y++)for(let x=0;x<S;x++){const o=(y*S+x)*4;for(let c=0;c<2;c++){let s=0,w=0;for(let k=0;k<4;k++){s+=per(lat[c],k,x,y)*.55**k;w+=.55**k}d[o+c]=clamp((s/w-.5)*1.45+.5)*255}
  let m=1e9,m2=1e9;for(const p of pts){let dx=Math.abs(p[0]-x),dy=Math.abs(p[1]-y);if(dx>S/2)dx=S-dx;if(dy>S/2)dy=S-dy;const q=dx*dx+dy*dy;if(q<m){m2=m;m=q}else if(q<m2)m2=q}d[o+2]=clamp(1-(Math.sqrt(m2)-Math.sqrt(m))/9)*255;d[o+3]=R()*255}
 return dataTex(d,S)}
function artWaves(){const S=256,h=new Float32Array(S*S),R=rng(17),W=[];for(let i=0;i<46;i++){const k=2+Math.pow(R(),1.7)*22,a=R()*TAU*.5+(R()<.5?0:.7);W.push([Math.round(Math.cos(a)*k),Math.round(Math.sin(a)*k),R()*TAU,1/Math.pow(k,1.12)])}
 for(let y=0;y<S;y++)for(let x=0;x<S;x++){let s=0;for(const w of W)s+=(1-Math.abs(Math.sin((w[0]*x+w[1]*y)/S*Math.PI+w[2]))*1.6)*w[3];h[y*S+x]=s}
 const d=new Uint8Array(S*S*4),at=(x,y)=>h[((y+S)%S)*S+(x+S)%S];for(let y=0;y<S;y++)for(let x=0;x<S;x++){const o=(y*S+x)*4,f=.9;d[o]=clamp((at(x+1,y)-at(x-1,y))*f+.5)*255;d[o+1]=clamp((at(x,y+1)-at(x,y-1))*f+.5)*255;d[o+2]=clamp(at(x,y)*.22+.5)*255;d[o+3]=255}return dataTex(d,S)}
const dataTex=(d,S)=>{const t=new T.DataTexture(d,S,S,T.RGBAFormat);t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=4;t.needsUpdate=true;return t};
async function artTextures(Q){const[gr,gn,fl,cl]=await Promise.all(['ground','ground_n','flora','clouds'].map(imgL));const n=6;
 const arr=(im,src,s,srgb)=>{const g=cv(s,s).getContext('2d',{willReadFrequently:true}),d=new Uint8Array(s*s*4*n);for(let i=0;i<n;i++){g.drawImage(im,0,i*src,src,src,0,0,s,s);d.set(g.getImageData(0,0,s,s).data,s*s*4*i)}const t=new T.DataArrayTexture(d,s,s,n);t.format=T.RGBAFormat;t.wrapS=t.wrapT=T.RepeatWrapping;t.minFilter=T.LinearMipmapLinearFilter;t.magFilter=T.LinearFilter;t.generateMipmaps=true;t.anisotropy=Q.aniso;if(srgb)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t};
 const c=new T.Texture(cl);c.wrapS=T.RepeatWrapping;c.wrapT=T.ClampToEdgeWrapping;c.anisotropy=2;c.needsUpdate=true;SK.tC.value=c;
 return{col:arr(gr,1024,Q.tex,true),nor:arr(gn,512,Math.min(512,Q.tex),false),flora:leafMips(fl,Q.tex>=1024?2048:1024,102),noise:artNoise(),wave:artWaves(),clouds:c}}
// foliage helpers used by every leafy material: no black back faces, no visible flat cards seen edge-on
const LEAF_N='float faceDirection=1.;vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;',
 EDGE='{vec3 fn=cross(dFdx(vHz),dFdy(vHz));fn/=length(fn)+1e-12;diffuseColor.a*=smoothstep(.04,.26,abs(dot(fn,normalize(vHz-cameraPosition))));}';
export class World{
 constructor(scene,rdr,Q){this.scene=scene;this.rdr=rdr;this.Q=Q;this.solids=new Map();this.blocks=new Map();this.trees=[];this.time=.30;this.weather=0;this.night=0;this.dusk=0;this.morn=0}
 async build(tick,A){
  const H=this.H=new Float32Array(N*N),D=this.D=new Float32Array(N*N);
  for(let j=0;j<N;j++){for(let i=0;i<N;i++)H[j*N+i]=hgen(i*STEP-HALF,j*STEP-HALF);if(j%40===0){tick(.05+.4*j/N);await 0;if(j%80===0)await new Promise(r=>setTimeout(r))}}
  // forest density
  for(let j=0;j<N;j++)for(let i=0;i<N;i++){const x=i*STEP-HALF,z=j*STEP-HALF,h=H[j*N+i];let d=smooth(-.12,.22,fbm(x*.0085+60,z*.0085,3)+(x<-60?.16:-.02));d*=smooth(2.2,5,h)*smooth(96,60,h);
   for(const k in POI){const p=POI[k];d*=smooth(p.r*.75,p.r*1.35,Math.hypot(x-p.x,z-p.z))}D[j*N+i]=d}
  const px=new Float32Array(N*N*4);for(let i=0;i<N*N;i++){const x=i%N,l=H[x?i-1:i],r=H[x<N-1?i+1:i],u=H[i<N?i:i-N],d=H[i<N*N-N?i+N:i];px[i*4]=H[i];px[i*4+1]=D[i];px[i*4+2]=(r-l)/(2*STEP);px[i*4+3]=(d-u)/(2*STEP)}
  this.htex=new T.DataTexture(px,N,N,T.RGBAFormat,T.FloatType);this.htex.needsUpdate=true;
  this.hU={uH:{value:this.htex}};
  this.tex=await artTextures(this.Q);tick(.52);Object.assign(this.hU,{tZ:{value:this.tex.noise},uShade:SH});
  await this.terrain(A);tick(.6);this.sky(A);this.water();tick(.7);await this.flora(A);tick(.9);this.cover(A);this.builder(A)}
 h(x,z){const u=clamp((x+HALF)/STEP,0,N-1.001),v=clamp((z+HALF)/STEP,0,N-1.001),i=u|0,j=v|0,a=u-i,b=v-j,H=this.H,k=j*N+i;return a+b<1?H[k]+(H[k+1]-H[k])*a+(H[k+N]-H[k])*b:H[k+N+1]+(H[k+N]-H[k+N+1])*(1-a)+(H[k+1]-H[k+N+1])*(1-b)}
 dens(x,z){return this.D[clamp(Math.round((z+HALF)/STEP),0,N-1)*N+clamp(Math.round((x+HALF)/STEP),0,N-1)]}
 normal(x,z,o=V()){const e=1.6;return o.set(this.h(x-e,z)-this.h(x+e,z),2*e,this.h(x,z-e)-this.h(x,z+e)).normalize()}
 slope(x,z){return this.normal(x,z,_n).y}
 async terrain(A){
  const mat=haze(new T.MeshStandardMaterial({roughness:.95,metalness:0}),{key:'terrain',uniforms:{tC2:{value:this.tex.col},tN:{value:this.tex.nor},tZ:this.hU.tZ,tW:{value:this.tex.wave},uShade:SH},
   vHead:'attribute float fd;varying float vF;varying vec3 vWN;\n',
   fHead:`precision highp sampler2DArray;uniform sampler2DArray tC2,tN;uniform sampler2D tW;varying float vF;varying vec3 vWN;vec3 gGlow;float gR;vec3 gN;${NZ}
vec3 tx(vec2 p,float l,float d){vec3 a=texture(tC2,vec3(p,l)).rgb;if(d<.01)return a;return mix(a,texture(tC2,vec3(p.yx*.23+.37,l)).rgb,d);}
vec3 tri(vec3 p,vec3 w,float l,float s){vec3 c=vec3(0.);if(w.x>.02)c+=texture(tC2,vec3(p.zy*s,l)).rgb*w.x;if(w.y>.02)c+=texture(tC2,vec3(p.xz*s,l)).rgb*w.y;if(w.z>.02)c+=texture(tC2,vec3(p.xy*s,l)).rgb*w.z;return c;}
vec3 bump(vec2 p,float l){vec3 n=texture(tN,vec3(p,l)).xyz;return vec3(n.xy*2.-1.,n.z);}\n`,
   edit:s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvF=fd;vWN=normal;');
    s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`
vec3 wn=normalize(vWN),wp=vHz;float cd=length(wp-cameraPosition),far=smoothstep(8.,90.,cd),nr=1.-smoothstep(40.,190.,cd);
vec4 n2=texture(tZ,wp.xz*.021),n1=texture(tZ,wp.xz*.0052);float jit=n2.r*.6+n2.g*.4-.5;
vec3 aw=pow(abs(wn),vec3(6.));aw/=aw.x+aw.y+aw.z;
float E=smoothstep(46.,82.,wp.y+(n1.r-.5)*46.+jit*16.);                       // ash country, high on Cinderpeak
float rock=smoothstep(.885,.70,wn.y+jit*.17-E*.035),ledge=rock*(1.-smoothstep(.80,.60,wn.y+jit*.26))*(1.-E);
float sand=smoothstep(3.7,1.5,wp.y+jit*3.4)*(1.-rock*.85);float br=bare(wp.xz);
float fo=smoothstep(.22,.70,vF+jit*.8);
vec2 q=wp.xz*.15;vec3 c=vec3(0.),gc=vec3(0.);gN=vec3(0.);gGlow=vec3(0.);float h=.5;
if(rock<.99){vec3 md=meadow(wp.xz);vec3 bmp=vec3(0.,0.,.5);
 float wm=(1.-fo)*(1.-sand)*(1.-E),wf=fo*(1.-sand)*(1.-E),ws=sand*(1.-E);
 if(wm>.01){vec3 t=tx(q,0.,.30+.25*far)/vec3(.107,.133,.033);t=mix(t,vec3(dot(t,vec3(.4,.5,.1))),.35);gc+=wm*mix(md,vec3(.170,.112,.058)*(.7+.6*n2.g),br*.80)*mix(vec3(1.),t,.85);bmp+=wm*(bump(q,0.)-vec3(0.,0.,.5));}
 if(wf>.01){vec3 t=tx(q*1.7,1.,.35)/vec3(.133,.133,.055);gc+=wf*t*mix(vec3(.042,.066,.018),vec3(.088,.064,.032),smoothstep(.35,.75,n2.g+br*.3))*(.75+.5*n1.g);bmp+=wf*(bump(q*1.7,1.)-vec3(0.,0.,.5));}
 if(ws>.01){float wetS=smoothstep(1.5,.35,wp.y+jit*.9);vec3 t=tx(q*.8,3.,.4);vec3 sc=t*mix(vec3(.88,.82,.72),vec3(.74,.67,.56),n1.r);sc=mix(sc,sc*vec3(.42,.40,.38),wetS);
  float peb=smoothstep(.62,.80,n2.g*.7+n1.r*.35)*(1.-wetS*.5);sc=mix(sc,tx(q*2.2,5.,.0).rrr*vec3(.62,.60,.56),peb*.55*nr);gc+=ws*sc;bmp+=ws*(bump(q*.8,3.)-vec3(0.,0.,.5))*vec3(.32+.4*n2.g,.32+.4*n2.g,1.);}
 if(E>.01){vec3 t=tx(q*1.7,4.,.5);float dust=smoothstep(.30,.75,n2.r*.6+n1.g*.5);gc+=E*mix(mix(t,vec3(.075,.070,.068),.45)*1.35,vec3(.150,.138,.130)*(.75+.5*n2.b*.4+.3*n2.g),dust*.7);bmp+=E*(bump(q*1.7,4.)-vec3(0.,0.,.5));}
 gN=vec3(bmp.x,0.,-bmp.y)*1.1;h=bmp.z;c=gc;}
if(rock>.01){float w2=dot(aw,vec3(1.));vec3 w=aw/w2;vec3 rc=vec3(0.),bn=vec3(0.);float rh=.5;
 float l=E>.5?4.:2.;float s1=E>.5?.085:.105;
 vec3 k=.84*mix(tri(wp,w,l,s1),tri(wp.yzx*vec3(1.,1.,1.),w.yzx,l,s1*.27),.0+.42*far+.12);
 float st=texture(tZ,vec2(wp.y*.017+n1.g*.12,n1.r*.25)).r;                       // soft bands of older and younger stone
 vec3 tint=mix(vec3(.78,.80,.80),vec3(1.10,.98,.82),smoothstep(.35,.68,st*.6+n1.g*.4));
 float streak=texture(tZ,vec2((wp.x+wp.z)*.045,wp.y*.006)).g;tint*=.60+.62*streak;tint*=mix(1.,.72,smoothstep(20.,60.,wp.y));
 rc=k*mix(tint,vec3(.98,.93,.92)*(.65+.7*st),E);
 vec2 uvr=w.x>w.z?wp.zy:wp.xy;vec3 b=bump(uvr*s1,l)*1.;bn=(w.x>w.z?vec3(0.,b.y,b.x*sign(1.)):vec3(b.x,b.y,0.))*1.35;rh=b.z;
 if(ledge>.01){vec3 m=tri(wp,w,5.,.062);float gr=smoothstep(.01,.05,m.g-m.b);m=mix(m*vec3(.92,.90,.86),m*vec3(.62,.86,.42)*1.25,gr);rc=mix(rc,m,ledge*.92);}
 float moss=smoothstep(.42,.70,n2.g*.55+n1.r*.35+(wn.y-.55)*.55)*(1.-E)*(1.-ledge);rc=mix(rc,rc*vec3(.50,.68,.26)*1.2,moss*.65);
 rc=mix(rc,rc*vec3(.46,.44,.42),smoothstep(1.5,.2,wp.y+jit*1.4));                // tide mark
 float rb=smoothstep(.10,.55,rock+(rh-.5)*.5+(.5-h)*.3-.08);c=mix(c,rc,rb);gN=mix(gN,bn,rb);h=mix(h,rh,rb);}
if(E>.01){vec2 d=wp.xz-vec2(0.,-450.);float R=length(d),an=atan(d.x,d.y)*.15915494;vec2 gu=vec2(an*3.+n1.r*.05,R*.0016);
 float g=textureLod(tZ,gu,0.).r*.65+textureLod(tZ,gu*vec2(3.,2.)+.3,0.).g*.35,fl=smoothstep(40.,75.,R)*(1.-smoothstep(190.,270.,R))*E*smoothstep(.985,.90,wn.y);
 float g2=textureLod(tZ,gu+vec2(.012,0.),0.).r*.65+textureLod(tZ,(gu+vec2(.012,0.))*vec2(3.,2.)+.3,0.).g*.35;
 vec2 tg=vec2(d.y,-d.x)/max(R,1.);gN+=vec3(tg.x,0.,tg.y)*clamp((g-g2)*13.,-1.2,1.2)*fl*.9;c*=mix(1.,.45+1.05*smoothstep(.28,.66,g),fl);   // rain-cut gullies
 c=mix(c,c*vec3(1.55,.86,.55),smoothstep(.60,.78,n1.g+jit*.3)*E*.55);           // rusty iron stains
 float vt=length(wp.xz-vec2(${VENT.x.toFixed(1)},${VENT.z.toFixed(1)}));float hot=(1.-smoothstep(16.,60.,vt+jit*34.))*E;c=mix(c,vec3(.17,.125,.050)*(.6+.8*n2.b),hot*.35);
 float vein=smoothstep(.66,.74,g)*smoothstep(.50,.75,n1.r+.12)*smoothstep(105.,150.,wp.y)*fl;
 float pulse=.75+.25*sin(uTime*.7+wp.x*.1);gGlow=vec3(1.,.19,.025)*(smoothstep(.42,.16,h)*max(hot,vein*.8)*1.8+smoothstep(.86,.99,n2.b)*hot*hot*1.3)*pulse;}
float hs2=cloudSh(wp.xz);c*=hs2*(.80+.40*h)*mix(1.,.60,vF*(.35+.65*smoothstep(30.,120.,cd))*(1.-rock));
gR=mix(.97,.42,smoothstep(1.0,.10,wp.y+jit*.5));gR=mix(gR,.80,rock*.8);
if(wp.y<.1){vec2 cu=wp.xz*.19;float ca=min(texture(tW,cu+uTime*.021).b,texture(tW,cu*1.31-uTime*.017+.4).b);c*=mix(1.,.62,smoothstep(0.,-2.,wp.y));c+=c*pow(smoothstep(.42,.72,ca),2.)*3.2*uShade.y*nr*smoothstep(.05,-.5,wp.y);}
diffuseColor.rgb*=c;`)
    .replace('#include <normal_fragment_maps>',`{vec3 gn=normalize(wn+gN*mix(.25,1.,nr));gn=normalize(gn+uSunD*uShade.z*(1.-.65*rock)*(1.-.6*sand)*(1.-.8*E));normal=normalize((viewMatrix*vec4(gn,0.)).xyz);}`)
    .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=gGlow;')
    .replace('#include <roughnessmap_fragment>','float roughnessFactor=gR;')}});
  this.tmat=mat;
  // chunks with three detail levels and skirts to hide the seams
  const C=16,S=32,W=S+1;const idx=st=>{const a=[];for(let j=0;j<S;j+=st)for(let i=0;i<S;i+=st){const k=j*W+i,r=k+st,d=k+st*W,e=d+st;a.push(k,d,r,r,d,e)}
   const sk=(f,flip)=>{for(let t=0;t<S;t+=st){const[a0,s0]=f(t),[a1,s1]=f(t+st);flip?a.push(a0,a1,s0,a1,s1,s0):a.push(a0,s0,a1,a1,s0,s1)}};
   sk(t=>[t,W*W+t],1);sk(t=>[S*W+t,W*W+W+t],0);sk(t=>[t*W,W*W+2*W+t],0);sk(t=>[t*W+S,W*W+3*W+t],1);return new T.BufferAttribute(new Uint16Array(a),1)};const I=[idx(1),idx(2),idx(4)];
  this.chunks=[];const n=V();for(let cz=0;cz<C;cz++)for(let cx=0;cx<C;cx++){const nv=W*W+4*W,p=new Float32Array(nv*3),nn=new Float32Array(nv*3),fd=new Float32Array(nv);
   const put=(o,i,j,dy)=>{const gi=cx*S+i,gj=cz*S+j,x=gi*STEP-HALF,z=gj*STEP-HALF;p[o*3]=x;p[o*3+1]=this.H[gj*N+gi]+dy;p[o*3+2]=z;const H=this.H,l=H[gj*N+Math.max(0,gi-1)],r=H[gj*N+Math.min(N-1,gi+1)],u=H[Math.max(0,gj-1)*N+gi],d=H[Math.min(N-1,gj+1)*N+gi];n.set(l-r,2*STEP,u-d).normalize().toArray(nn,o*3);fd[o]=this.D[gj*N+gi]};
   for(let j=0;j<W;j++)for(let i=0;i<W;i++)put(j*W+i,i,j,0);for(let t=0;t<W;t++){put(W*W+t,t,0,-7);put(W*W+W+t,t,S,-7);put(W*W+2*W+t,0,t,-7);put(W*W+3*W+t,S,t,-7)}
   const at={position:new T.BufferAttribute(p,3),normal:new T.BufferAttribute(nn,3),fd:new T.BufferAttribute(fd,1)};const g=I.map(ix=>{const q=new T.BufferGeometry();for(const k in at)q.setAttribute(k,at[k]);q.setIndex(ix);q.computeBoundingSphere();return q});
   if(g[0].boundingSphere.center.y<-14)continue;const m=new T.Mesh(g[0],mat);m.receiveShadow=true;m.matrixAutoUpdate=false;m.g=g;m.c=g[0].boundingSphere.center;this.scene.add(m);this.chunks.push(m)}}
 // --- sky ------------------------------------------------------------------------------------------------------
 sky(A){
  const m=this.skyMat=new T.ShaderMaterial({side:T.BackSide,depthWrite:false,fog:false,uniforms:{...S_(),tZ:this.hU.tZ,uTime:G.uTime,uEnv:{value:0},uUW:{value:0},uSkyA:G.uSkyA,uGround:{value:new T.Color()}},
   vertexShader:'varying vec3 d;void main(){d=position;vec4 p=projectionMatrix*mat4(mat3(modelViewMatrix))*vec4(position,1.);gl_Position=p.xyww;}',
   fragmentShader:`varying vec3 d;uniform sampler2D tZ;uniform float uTime,uEnv,uUW,uSkyA;uniform vec3 uGround;${SKY}
float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
void main(){vec3 n=normalize(d);float s=dot(n,uSunD);vec3 c=skyG(n);
 vec2 u=vec2(atan(n.z,n.x)*.15915494+.5+uRot,1.-acos(clamp(n.y,0.,1.))*.63661977);vec3 t=n.y>-.01?textureGrad(tC,u,dFdx(n.xz)*.16,dFdy(n.xz)*.16).rgb:vec3(0.);
 if(uNight>.01){vec3 p=n*150.,i=floor(p),f=fract(p)-.5;float r=h3(i);vec3 o=(vec3(h3(i+3.),h3(i+7.),h3(i+11.))-.5)*.6;float st=step(.970,r)*smoothstep(.17,.0,length(f-o))*(.55+4.*pow(h3(i+5.),5.));st*=.65+.35*sin(uTime*(1.+r*3.)+r*400.);
  float mw=pow(max(0.,1.-abs(n.x*.55+n.y*.42+n.z*.25-.12)*2.6),2.);float dst=textureLod(tZ,n.xz/(1.2+n.y)*.55+.2,0.).r*.55+textureLod(tZ,n.xz/(1.2+n.y)*1.7,0.).g*.45;
  c+=uNight*smoothstep(.02,.30,n.y)*(st*vec3(.85,.92,1.1)*1.4+mw*smoothstep(.30,.75,dst)*vec3(.030,.036,.066));
  // moon: a softly lit ball with real-looking seas
  vec3 mu=normalize(cross(uSunD,vec3(0.,1.,0.))),mv=cross(mu,uSunD);vec2 mp=vec2(dot(n,mu),dot(n,mv))/.036;float mr=dot(mp,mp);
  if(mr<1.&&s>0.){vec3 mn=vec3(mp,sqrt(1.-mr));float sea=texture(tZ,mp*.085+.31).r*.65+texture(tZ,mp*.23+.7).g*.35;float lit=clamp(dot(mn,normalize(vec3(.55,.25,.75))),0.,1.);c=mix(c,vec3(1.55,1.56,1.50)*(lit*.95+.03)*mix(.50,1.05,smoothstep(.36,.60,sea)),smoothstep(1.,.90,mr)*uNight);}
  c+=uNight*vec3(.30,.42,.66)*(pow(max(s,0.),900.)*.30+pow(max(s,0.),70.)*.10);}
 c=clouds(c,n,t);
 float disc=smoothstep(.99950,.99985,s)*(1.-uNight)*smoothstep(-.03,.02,n.y);c+=uSunCol*disc*mix(26.,20.,uCi)*(1.-uEnv)*(1.-.25*t.r);
 c=mix(uHaze+uSunCol*pow(max(s,0.),6.)*.5,c,smoothstep(-.03,.055,n.y));
 if(uEnv>.5&&n.y<0.)c=mix(c,uGround,smoothstep(0.,-.2,n.y));
 gl_FragColor=vec4(mix(c,uHaze,uUW),uSkyA);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});// post.js sets uSkyA to 0 for its own target (sun-shaft mask); on the canvas it must be 1 or the page shows through
  const dome=this.dome=new T.Mesh(new T.SphereGeometry(1,40,24),m);dome.frustumCulled=false;dome.renderOrder=-10;this.scene.add(dome);
  const sun=this.sun=new T.DirectionalLight(0xffffff,3);sun.castShadow=this.Q.shadow>0;const r=this.Q.shadowR;sun.shadow.mapSize.set(this.Q.shadow||512,this.Q.shadow||512);Object.assign(sun.shadow.camera,{left:-r,right:r,top:r,bottom:-r,near:1,far:320});sun.shadow.bias=-.0005;sun.shadow.normalBias=.07;sun.shadow.radius=2.2;this.scene.add(sun,sun.target);
  this.hemi=new T.HemisphereLight(0xbfd8ff,0x5a4a30,.35);this.scene.add(this.hemi);
  const pm=new T.PMREMGenerator(this.rdr),es=new T.Scene();const dm=dome.clone();dm.scale.setScalar(40);es.add(dm);const env=(t)=>{this.setTime(t);m.uniforms.uEnv.value=1;m.uniforms.uGround.value.copy(this.hemi.groundColor).multiplyScalar(.9);const x=pm.fromScene(es,.03,.1,100).texture;m.uniforms.uEnv.value=0;return x};
  const t0=this.time;this.envD=env(.5);this.envK=env(.72);this.envN=env(0);this.setTime(t0)}
 setTime(t){this.time=(t%1+1)%1;t=this.time;// .25 sunrise .5 noon .75 sunset
  const a=(t-.25)*TAU,el=Math.sin(a);const nt=smooth(.02,-.16,el),dk=smooth(.58,.20,el),mo=smooth(-.12,.12,Math.cos(a));this.night=nt;this.dusk=dk*(1-nt);this.morn=mo*this.dusk;
  const w=this.weather,wn=nt,w1=(1-nt)*dk*mo,w2=(1-nt)*(1-dk),w3=(1-nt)*dk*(1-mo);const mix=(o,p,g=0)=>{let r=p[0][0]*wn+p[1][0]*w1+p[2][0]*w2+p[3][0]*w3,b=p[0][1]*wn+p[1][1]*w1+p[2][1]*w2+p[3][1]*w3,c=p[0][2]*wn+p[1][2]*w1+p[2][2]*w2+p[3][2]*w3;if(w&&g){const l=(r+b+c)/3*(1-g*.5*w);r=lerp(r,l*.94,w*.8);b=lerp(b,l,w*.8);c=lerp(c,l*1.06,w*.8)}o.setRGB(r,b,c)};
  mix(SK.uZen.value,PAL.zen,.5);mix(SK.uMid.value,PAL.mid,.7);mix(G.uHaze.value,PAL.haze,.7);mix(SK.uGlow.value,PAL.glow,1.4);mix(SK.uCl.value,PAL.cl,1.1);mix(SK.uCs.value,PAL.cs,1);
  SK.uNight.value=nt*(1-w*.9);SK.uCi.value=lerp(.30,1,dk*(1-nt*.6))+w*.6;SK.uRot.value=.155+t*.22;
  const d=G.uSun.value;if(nt<.5)d.set(Math.cos(a)*.90,Math.max(.045,el*(.62+.5*Math.max(0,el))),.30+.16*el).normalize();else{const u=((t-.77+1)%1)/.46;d.set(-.62+.5*(u-.5),.42+.22*Math.sin(u*Math.PI),-.60).normalize()}
  const up=smooth(-.085,.05,el),lo=smooth(.13,.0,el);mix(_c,PAL.sun);_c.g*=1-lo*.22;_c.b*=1-lo*.40;
  G.uSunCol.value.copy(_c).multiplyScalar(nt>=.5?.055*smooth(.5,.9,nt):(1-nt)*lerp(.26,.60,dk)*(1-w*.75));
  G.uHazeD.value=lerp(lerp(.00085,lerp(.00110,.00140,mo),dk),.00090,nt)*(1+w*2.2);
  SH.value.set(lerp(.42,.22,dk)*(1-nt)*(1-w),(1-nt)*lerp(1,.45,dk)*(1-w*.7),Math.max(dk*(1-nt),nt*.6)*.62);
  if(this.sun){const s=this.sun;s.color.copy(_c);if(nt>=.5)s.intensity=1.05*smooth(.5,.9,nt)*(1-w*.6);else s.intensity=lerp(5.5,5.0,dk)*up*(1-w*.72);
   mix(this.hemi.color,PAL.hs,.6);mix(this.hemi.groundColor,PAL.hg,.4);this.hemi.intensity=1.32;this.scene.environment=nt>.5?this.envN:dk>.5?this.envK:this.envD;this.scene.environmentIntensity=lerp(.42,.5,nt)*(1-w*.3)}}
 // --- water ----------------------------------------------------------------------------------------------------
 water(){const hi=this.Q.tex>=1024;const m=this.wmat=new T.ShaderMaterial({transparent:true,depthWrite:false,side:T.DoubleSide,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.SrcAlphaFactor,blendSrcAlpha:T.OneFactor,blendDstAlpha:T.OneFactor,defines:hi?{BANKS:1}:{},uniforms:{...S_(),uH:this.hU.uH,tZ:this.hU.tZ,tW:{value:this.tex.wave},uTime:G.uTime,uHazeD:G.uHazeD,uSky:{value:this.hemi.color},uShade:SH},
   vertexShader:'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
   fragmentShader:`varying vec3 w;uniform highp sampler2D uH;uniform sampler2D tW;uniform float uTime,uHazeD;uniform vec3 uSky;${NZ}${SKY}
float ht(vec2 p){vec2 u=clamp((p+700.)/${STEP.toFixed(6)},0.,511.);ivec2 i=ivec2(u);vec2 f=u-vec2(i);return mix(mix(texelFetch(uH,i,0).r,texelFetch(uH,i+ivec2(1,0),0).r,f.x),mix(texelFetch(uH,i+ivec2(0,1),0).r,texelFetch(uH,i+1,0).r,f.x),f.y);}
vec2 sl(vec2 p){return texture(tW,p).rg*2.-1.;}
void main(){vec3 v=w-cameraPosition;float l=length(v);v/=l;vec2 p=w.xz;float t=uTime,out_=step(698.,max(abs(p.x),abs(p.y)));float dp=out_>.5?16.:-ht(p);if(dp<-.5)discard;
 float nr=1.-smoothstep(25.,260.,l),sh=smoothstep(.0,2.2,dp);
 vec2 s=sl(p*.031+t*vec2(.0090,.0062))*.9+sl(vec2(p.y,-p.x)*.083+t*vec2(-.017,.012))*.62+sl(p*.0089-t*vec2(.0021,.0034))*.8;vec2 fi=sl(p*.27+t*vec2(.043,-.031));
 float k=(.05+.075*sh)*mix(.55,1.,nr);vec3 n=normalize(vec3(-(s.x+fi.x*.35*nr)*k,1.,-(s.y+fi.y*.35*nr)*k));
 if(cameraPosition.y<0.){float up=max(v.y,0.);vec3 c=mix(uHaze*.9,skyG(normalize(vec3(v.x,up,v.z)+n*vec3(.5,0.,.5)))*vec3(.6,.95,1.),smoothstep(.58,.78,up+s.x*.06));gl_FragColor=vec4(mix(c,uHaze,1.-exp(-l*.05)),.12);return;}
 float cs=max(dot(-v,n),0.),f=.02+.98*pow(1.-cs,5.);f=min(f,.82);vec3 r=reflect(v,n);r.y=abs(r.y)+.015;r=normalize(r);
 vec3 sky=skyG(r);sky=clouds(sky,r,textureLod(tC,skyUv(r),4.4).rgb*vec3(.8,1.,.7));
#ifdef BANKS
 if(f>.05&&l<420.){vec2 rd=normalize(r.xz);float slp=r.y/max(length(r.xz),.05),st=4.5+6.*abs(s.x);float hit=0.;for(int i=0;i<7;i++){vec2 q=p+rd*st;ivec2 iq=ivec2(clamp((q+700.)/${STEP.toFixed(6)}+.5,0.,512.));vec2 hh=texelFetch(uH,iq,0).rg;float over=hh.x+hh.y*13.-st*slp;hit=max(hit,smoothstep(-1.5,3.,over)*step(1.,hh.x));st*=1.62;}
  vec3 bank=mix(vec3(.075,.085,.045),vec3(.035,.055,.022),.5)*(uSky*1.0+uSunCol*1.6);sky=mix(sky,mix(bank,uHaze,.22),hit*.78);}
#endif
 float path=max(dp,0.)/max(cs,.28),T=exp(-path*.62);
 vec3 lt=uSky*.62+uSunCol*1.25*max(uSunD.y,.12);float cl=cloudSh(p);
 vec3 body=mix(vec3(.006,.060,.082),vec3(.050,.400,.360),exp(-max(dp,0.)*.36))*lt*cl;
 body+=vec3(.02,.20,.16)*uSunCol*max(s.x*.5+.2,0.)*pow(max(dot(v,uSunD),0.),3.)*.8*sh;      // light through the wave backs
 vec3 c=body*(1.-T)*(1.-f)+sky*f;
 vec3 gn=normalize(vec3(-(s.x*.7+fi.x*.9)*.16,1.,-(s.y*.7+fi.y*.9)*.16));float g=max(dot(reflect(v,gn),uSunD),0.);c+=uSunCol*(pow(g,420.)*16.+pow(g,60.)*.35)*cl;
 float nz=texture(tZ,p*.045+s*.02).r,cel=texture(tZ,p*.16+s*.05+t*.004).b*.6+texture(tZ,p*.37-t*.006).b*.55;
 float lap=sin(t*.75+nz*9.+p.x*.02)*.5+.5,band=smoothstep(.55,.0,abs(dp-.10-.34*lap))*(.55+.45*lap),wash=smoothstep(.9,.0,dp)*.55;
 float fo=(1.-out_)*clamp(max(band*smoothstep(.35,.95,cel+.28),wash*smoothstep(.55,1.05,cel)),0.,1.)*mix(.55,1.,nr);
 vec3 fc=vec3(.86,.90,.92)*(uSky*.85+uSunCol*1.1*max(uSunD.y,.2))*.95;c=mix(c,fc,fo*.85);T*=(1.-f)*(1.-fo*.85);
 float hf=1.-exp(-pow(l*uHazeD,1.35));hf=min(hf,.985);c=mix(c,uHaze+uSunCol*pow(max(dot(v,uSunD),0.),6.)*.5,hf);T*=1.-hf;
 float ed=smoothstep(-.10,.03,dp);gl_FragColor=vec4(c*ed,mix(1.,T,ed));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`});
  const p=this.wmesh=new T.Mesh(new T.PlaneGeometry(6000,6000).rotateX(-Math.PI/2),m);p.renderOrder=2;p.frustumCulled=false;this.scene.add(p)}
 // --- forest ---------------------------------------------------------------------------------------------------
 async flora(A){
  const at=this.tex.flora,S=2048;
  const wind={key:'tree',uniforms:{tZ:this.hU.tZ,uShade:SH},vHead:'attribute float sw;varying float vSw;\n',fHead:'varying float vSw;\n'+NZ,edit:s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`#include <begin_vertex>
vSw=sw;vec3 ip=instanceMatrix[3].xyz;float wt=uTime*1.15+ip.x*.05+ip.z*.07;transformed.xz+=vec2(sin(wt)+sin(wt*2.3+position.y)*.35,cos(wt*.8))*sw*(.05+position.y*.011);transformed.y+=sin(wt*2.7+position.x*2.+position.z)*sw*.06;`);
   s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nif(vSw>.01)'+EDGE).replace('#include <normal_fragment_begin>',LEAF_N)
    .replace('#include <normal_fragment_maps>','diffuseColor.rgb*=cloudSh(vHz.xz);')
    .replace('#include <opaque_fragment>','if(vSw>.01){vec3 vd=normalize(vHz-cameraPosition);outgoingLight+=diffuseColor.rgb*uSunCol*(vec3(1.05,1.,.55)*pow(max(dot(vd,uSunD),0.),4.)*.95+.10);}\n#include <opaque_fragment>')}};
  const mat=this.treeMat=haze(new T.MeshStandardMaterial({map:at,alphaTest:.4,side:T.DoubleSide,roughness:.78,vertexColors:true}),wind);mat.shadowSide=T.DoubleSide;mat.envMapIntensity=.7;if(this.Q.msaa)mat.alphaToCoverage=true;
  const R=rng(7);const uvp=(uv,a,b,u,i)=>u.setXY(i,(uv[0]+3+a*(uv[2]-6))/S,(uv[1]+uv[3]-2-b*(uv[3]-4))/S);
  const paint=(q,f)=>{const p=q.attributes.position,c=new Float32Array(p.count*3);for(let i=0;i<p.count;i++){const v=f(p.getX(i),p.getY(i),p.getZ(i),i);c[i*3]=c[i*3+1]=c[i*3+2]=v}q.setAttribute('color',new T.BufferAttribute(c,3));return q};
  // a leafy card: bends under its own weight, soft normals from the crown centre, darker toward the heart of the tree
  const card=(uv,w,h,seg,bend,M,nUp,sway,ao)=>{const q=new T.PlaneGeometry(w,h,1,seg).translate(0,h/2,0),p=q.attributes.position,u=q.attributes.uv,n=q.attributes.normal,s=new Float32Array(p.count);for(let i=0;i<p.count;i++){const t=p.getY(i)/h;p.setZ(i,-bend*t*t);p.setY(i,p.getY(i)*(1-bend*bend/h/h*t*.35));uvp(uv,u.getX(i),u.getY(i),u,i);s[i]=(.35+t)*sway}
   q.applyMatrix4(M);const c0=V(0,nUp,0);for(let i=0;i<p.count;i++){_v.fromBufferAttribute(p,i).sub(c0).normalize();n.setXYZ(i,_v.x,_v.y*.8+.35,_v.z)}q.setAttribute('sw',new T.BufferAttribute(s,1));return paint(q,ao||(()=>1))};
  const trunk=(uv,H,r0,r1,seg,lean=0,M,sd=6)=>{const q=new T.CylinderGeometry(r1,r0,H,sd,seg,true).translate(0,H/2,0),p=q.attributes.position,u=q.attributes.uv;for(let i=0;i<p.count;i++){const y=p.getY(i),t=y/H;const k=1+.8*Math.exp(-y*2.2/r0/3);p.setX(i,p.getX(i)*k+lean*t*t);p.setZ(i,p.getZ(i)*k);const f=Math.round(t*seg);uvp(uv,u.getX(i),f%2,u,i)}if(M)q.applyMatrix4(M);q.setAttribute('sw',new T.BufferAttribute(new Float32Array(p.count),1));return paint(q,(x,y)=>M?.8:.55+.45*clamp(y/2.5))};
  const UW=[0,0,512,1024],UF=[512,0,512,512],UA=[1024,0,512,512],UE=[1536,0,512,512],US=[512,512,512,512],UD=[1536,512,256,1024],UC=[1792,512,256,1024],UB=[0,1536,512,512],UP=[512,1536,512,512];
  const mx=(x,y,z,ry,rx,s=1)=>new T.Matrix4().compose(V(x,y,z),new T.Quaternion().setFromEuler(new T.Euler(rx,ry,0,'YXZ')),V(s,s,s));
  const limb=(x,y,z,th,ti,L,r)=>trunk(UB,L,r,r*.4,1,0,mx(x,y,z,th,ti),4);
  const mr=(x,y,z,ry,rx,roll)=>mx(x,y,z,ry,rx).multiply(new T.Matrix4().makeRotationY(roll));
  // each kind is built twice: full, and a light version (lo) for cells far from the player
  const mk={
   conifer(lo){const H=24,a=[trunk(UB,H*.96,.55,.08,lo?2:6,0,null,lo?4:6)];for(let i=0;i<3;i++)a.push(card(UW,10.6,21.6,1,0,mx(0,2.5,0,i*1.047+.2,0),7,.14,(x,y)=>.80+.34*y/H));if(lo){for(const[y,L]of[[7,5],[11,4],[15,3]])for(let i=0;i<3;i++)a.push(card(UF,L,L,1,.6,mr(0,y,0,i*2.1+y,1.75,.4),y-3,.4,()=>.8));return a}
    for(let y=3.4,k=0;y<H-2.5;y+=1.55,k++){const t=(y-3.4)/(H-3.4),n=t>.75?3:4,L=lerp(5.7,1.7,t**.85);for(let i=0;i<n;i++)a.push(card(UF,L*.74,L*(.88+R()*.28),2,-L*.13,mr(0,y+R()*1.3,0,i/n*TAU+k*2.4+R()*.7,lerp(1.86,1.0,t)+(R()-.5)*.30,(R()-.5)*1.5),y-4.2,.45,(x,yy,z)=>.42+.72*clamp(Math.hypot(x,z)/L)))}return a},
   broad(lo){const a=[trunk(UB,7.6,.55,.2,lo?2:4,.5,null,lo?4:6)];const l=[[.3,11.5,.1,2.4],[2.6,9.7,.8,2.3],[-2.1,10.0,1.6,2.3],[-1.4,9.2,-2.3,2.2],[1.6,8.8,-2.5,2.1],[.8,8.2,2.9,2.1],[-3.5,7.9,-.5,1.8],[3.4,7.4,-1.0,1.6]];if(!lo)for(const[x,y,z]of l.slice(1))a.push(limb(.35,5.4,0,Math.atan2(x,z),.85,Math.hypot(x,z)+1.1,.17));
    for(const[lx,ly,lz,lr]of l)for(let i=0;i<(lo?2:6);i++){const s=lr*(lo?2.7:1.95)*(.85+R()*.35),o=lo?0:lr*.75;a.push(card(UA,s,s,1,0,mr(lx+(R()-.5)*o,ly-s*.5+(R()-.5)*o,lz+(R()-.5)*o,i*(lo?1.57:1.05)+R()*.6,(R()-.5)*1.1,0),7.2,.5,(x,y,z)=>clamp(.52+.56*(y-6.5)/6+.12*(Math.hypot(x,z)-2),.46,1.15)))}return a},
   feather(lo){const a=[trunk(UB,7.4,.42,.17,lo?2:4,-.7,null,lo?4:6)];const l=[[-.6,9.6,.1,2.4],[2.7,8.8,1.1,2.2],[-3.1,8.9,1.4,2.2],[-2.0,8.4,-2.8,2.1],[1.9,8.5,-2.5,2.1],[.4,8.2,3.3,1.9]];if(!lo)for(const[x,y,z]of l.slice(1))a.push(limb(-.5,5.2,0,Math.atan2(x,z),.95,Math.hypot(x,z)+1.2,.13));
    for(const[lx,ly,lz,lr]of l)for(let i=0;i<(lo?2:6);i++){const s=lr*(lo?2.9:2.25)*(.85+R()*.35);a.push(card(UE,s,s*.72,1,0,mr(lx+(R()-.5)*1.3,ly-s*.3+(R()-.5)*.9,lz+(R()-.5)*1.3,i*(lo?1.57:.9)+R()*.5,i%3===2?-1.2+R()*.5:(R()-.5)*1.1,0),6.4,.6,(x,y)=>clamp(.55+.5*(y-7.4)/3,.45,1.12)))}return a},
   treefern(lo){const H=5.0,a=[trunk(UP,H,.27,.19,lo?2:5,.5,null,lo?4:6)];const n=lo?9:18;for(let i=0;i<n;i++){const k=i%3,L=3.6+R()*.9-(k===2?.5:0);a.push(card(UD,lo?2.7:1.45,L,lo?2:4,-L*(.40+.10*k),mr(.5,H-.12,0,i*2.4,.42+k*.36+R()*.14,(R()-.5)*.6),H-3,.9,(x,y,z)=>.50+.62*clamp(Math.hypot(x-.5,z)/2.2)))}if(!lo)for(let i=0;i<7;i++)a.push(card(UD,.8,2.0,2,-.2,mx(.45,H-.2,0,i*.9,2.75),H-3,.4,()=>.26));return a},
   cycad(lo){const a=[trunk(UP,.95,.36,.30,2)];const n=lo?9:19;for(let i=0;i<n;i++){const L=1.75+R()*.55,k=i%3;a.push(card(UC,.66,L,lo?1:3,-L*.32,mr(0,.88,0,i*2.4,.30+k*.42,(R()-.5)*.5),-.6,.45,(x,y,z)=>.5+.6*clamp(Math.hypot(x,z)/1.3)))}return a}};
  const geos={},geoL={};for(const k in mk){geos[k]=mergeGeometries(mk[k](),false);geoL[k]=mergeGeometries(mk[k](1),false)}
  const info={conifer:{r:.6,hp:4,top:22},broad:{r:.5,hp:3,top:13},feather:{r:.45,hp:3,top:10},treefern:{r:.3,hp:2,top:6},cycad:{r:.38,hp:1,top:1.8}};
  const cells=new Map(),add=(k,o)=>{const CELL=k==='conifer'||k==='broad'?200:290,id=k+'|'+Math.floor((o.x+HALF)/CELL)+'|'+Math.floor((o.z+HALF)/CELL);(cells.get(id)||cells.set(id,[]).get(id)).push(o)};
  let n=0;const want=this.Q.trees;for(let tr=0;tr<want*9&&n<want;tr++){const x=(R()*2-1)*660,z=(R()*2-1)*660,h=this.h(x,z);if(h<2.4||h>92)continue;const d=this.dens(x,z);let near=1;for(const k in POI)if(Math.hypot(x-POI[k].x,z-POI[k].z)<POI[k].r*.8)near=0;if(!near)continue;if(this.slope(x,z)<.8)continue;const open=R()<.045;if(!open&&R()>d*.9)continue;
   const hi=smooth(20,45,h),sp=noise(x*.011+5,z*.011-3),q=R()+sp*.22;const k=h<7?(q<.42?'treefern':q<.62?'cycad':q<.82?'feather':'broad'):q<.36+hi*.45?'conifer':q<.56?'broad':q<.70?'feather':q<.90?'treefern':'cycad';let ok=1;const rr=k==='cycad'?1.5:k==='treefern'?2.2:3.4;for(const s of this.near(x,z,1))if(Math.hypot(s.x-x,s.z-z)<rr+s.r)ok=0;if(!ok)continue;
   const s=.72+R()*.62,o={k,x,z,y:h-.12,s,ry:R()*TAU,r:info[k].r*s,hp:info[k].hp,top:info[k].top*s,t:'tree',c:R(),c2:R()};add(k,o);this.addSolid(o);this.trees.push(o);n++}
  // rocks
  const rocks=['rockA','rockB','rockC'].map(k=>{let ge,ma;A.glb[k].scene.updateMatrixWorld(true);A.glb[k].scene.traverse(m=>{if(m.isMesh){ge=deq(m);ma=m.material}});ma.roughness=1;ma.metalness=0;haze(ma,{key:'rock',uniforms:{tZ:this.hU.tZ,uShade:SH},fHead:NZ,edit:s=>{s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','#include <map_fragment>\nfloat rl=dot(diffuseColor.rgb,vec3(.33));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(rl)*vec3(1.04,1.,.92),.6);')
    .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
{float uy=inverseTransformDirection(normal,viewMatrix).y,z1=texture(tZ,vHz.xz*.09+vHz.y*.05).r,z2=texture(tZ,vHz.xz*.31).g,hi=smoothstep(56.,96.,vHz.y);
float ms=smoothstep(.45,.85,uy*.75+(z1-.5)*.9+(z2-.5)*.5)*(1.-hi)*smoothstep(.6,2.4,vHz.y);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.085,.115,.022)*(.55+.9*z2),ms*.82);
diffuseColor.rgb*=mix(vec3(1.),vec3(.40,.36,.35),hi)*cloudSh(vHz.xz)*mix(.5,1.,smoothstep(.1,.9,vHz.y));}`)}});return{ge,lo:coarse(ge,.30),ma,k}});this.rockSrc=rocks;
  n=0;for(let tr=0;tr<6000&&n<this.Q.rocks;tr++){const x=(R()*2-1)*650,z=(R()*2-1)*650,h=this.h(x,z);if(h<-1.5)continue;const sl=this.slope(x,z);if(R()>smooth(.98,.7,sl)*.8+.09+smooth(60,90,h)*.2)continue;let near=1;for(const k in POI)if(Math.hypot(x-POI[k].x,z-POI[k].z)<POI[k].r*.7)near=0;if(!near)continue;
   const big=R()<.13,s=big?2.4+R()*2.6:.45+R()*1.1,i=R()*3|0,o={k:'r'+i,x,z,y:h-.28*s,s,ry:R()*TAU,r:.95*s,hp:big?5:3,top:1.35*s,t:'rock',big};if(s>.7)this.addSolid(o);add(o.k,o);this.trees.push(o);n++}
  this.cells=[];const near2=this.Q.tex>=1024?95:60;
  for(const[id,l]of cells){const k=id.split('|')[0],rk=k[0]==='r'?rocks[+k[1]]:null;const im=new T.InstancedMesh(rk?rk.ge:geos[k],rk?rk.ma:mat,l.length);im.castShadow=true;im.receiveShadow=true;l.forEach((o,i)=>{o.im=im;o.i=i;this.place(o);if(!rk){// every tree its own green: some sunny, some blue-cool, now and then an old russet one
     const v=.80+o.c2*.42,a=o.c;if(a>.965)_c.setRGB(1.55*v,.92*v,.55*v);else if(a>.6)_c.setRGB(1.18*v,1.05*v,.78*v);else if(a<.22)_c.setRGB(.78*v,.96*v,1.02*v);else _c.setRGB((.90+a*.25)*v,v,.88*v);im.setColorAt(i,_c)}});im.computeBoundingSphere();im.matrixAutoUpdate=false;this.scene.add(im);im.c=im.boundingSphere.center;im.kind=k;im.hi=rk?rk.ge:geos[k];im.lo=rk?rk.lo:geoL[k];im.far=(rk?near2:near2*1.7)+88;this.cells.push(im)}
  this.treeGeo=geos;this.smoke();await 0}
 // Cinderpeak breathes: one draw call of soft lit puffs drifting downwind, with a warm glow at the vent
 smoke(){const g=new T.InstancedBufferGeometry(),q=new T.PlaneGeometry(1,1);g.index=q.index;g.setAttribute('position',q.attributes.position);g.setAttribute('uv',q.attributes.uv);const n=30,a=new Float32Array(n*4),R=rng(23);for(let i=0;i<n;i++){a[i*4]=i<2?-1:(i-2)/(n-2);a[i*4+1]=R();a[i*4+2]=R();a[i*4+3]=R()}g.setAttribute('of',new T.InstancedBufferAttribute(a,4));g.instanceCount=n;
  const m=new T.ShaderMaterial({transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor,uniforms:{tF:{value:this.tex.flora},uTime:G.uTime,uSunD:G.uSun,uSunCol:G.uSunCol,uHaze:G.uHaze,uHazeD:G.uHazeD,uNight:SK.uNight,uSky:{value:this.hemi.color},uV:{value:V(VENT.x,this.h(VENT.x,VENT.z),VENT.z)}},
   vertexShader:`attribute vec4 of;uniform float uTime;uniform vec3 uV;varying vec2 u;varying float vA,vL,vG;varying vec3 vP,vR;void main(){u=uv;float l=fract(of.x+uTime*.011);vec3 c;float s,an;
 if(of.x<0.){c=uV+vec3(0.,4.,0.);s=of.y<.5?62.:34.;an=0.;vA=1.;vL=-1.;vG=1.;}else{float r=pow(l,.8);c=uV+vec3(150.*pow(l,1.5)+(of.y-.5)*(6.+46.*l),6.+158.*r+(of.z-.5)*22.*l,-52.*pow(l,1.4)+(of.w-.5)*(6.+40.*l));s=15.+92.*pow(l,.75);an=of.y*6.28+uTime*(of.z-.5)*.05;vA=smoothstep(0.,.05,l)*pow(1.-l,1.0)*.95;vL=l;vG=0.;}
 vec3 z=normalize(cameraPosition-c),x=normalize(cross(vec3(0.,1.,0.),z)),y=cross(z,x);vec2 k=position.xy;k=vec2(k.x*cos(an)-k.y*sin(an),k.x*sin(an)+k.y*cos(an));vR=x*k.x+y*k.y;vP=c+vR*s;vA*=smoothstep(8.,46.,distance(cameraPosition,c));gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}`,
   fragmentShader:`uniform sampler2D tF;uniform vec3 uSunD,uSunCol,uHaze,uSky;uniform float uHazeD,uTime,uNight;varying vec2 u;varying float vA,vL,vG;varying vec3 vP,vR;void main(){vec3 v=vP-cameraPosition;float l=length(v);v/=l;float hf=1.-exp(-pow(l*uHazeD,1.35)*.45);
 if(vG>.5){float r=length(u-.5)*2.;float g=pow(max(1.-r,0.),2.4)*(.8+.2*sin(uTime*1.3));gl_FragColor=vec4(vec3(1.,.27,.05)*g*(.30+.55*uNight)*(1.-hf*.6)*vA,0.);return;}
 vec4 t=texture2D(tF,vec2((1024.+u.x*512.)/2048.,(2048.-u.y*512.)/2048.));float d=dot(normalize(vR),uSunD);vec3 c=mix(vec3(.085,.078,.080),vec3(.34,.32,.33),smoothstep(0.,.65,vL)*.8+.2*t.r)*(uSky*.95+uSunCol*(1.5+1.3*d)*(.45+.8*t.r));c+=vec3(1.,.26,.05)*pow(1.-min(vL*5.5,1.),2.)*.55*(.4+t.r);c+=uSunCol*pow(max(dot(v,uSunD),0.),5.)*.7*(1.-t.a);
 c=mix(c,uHaze+uSunCol*pow(max(dot(v,uSunD),0.),6.)*.5,hf);float a=t.a*vA;gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
gl_FragColor=vec4(gl_FragColor.rgb*a,a);}`});
  const p=this.plume=new T.Mesh(g,m);p.frustumCulled=false;p.renderOrder=3;this.scene.add(p)}
 place(o,scale=1,tilt=0){Q1.setFromAxisAngle(UP,o.ry);if(tilt){Q2.setFromAxisAngle(_v.set(1,0,0),tilt);Q1.premultiply(Q2)}M1.compose(_v2.set(o.x,o.y,o.z),Q1,_v.setScalar(o.s*scale));o.im.setMatrixAt(o.i,M1);o.im.instanceMatrix.needsUpdate=true}
 addSolid(o){const k=(o.x>>4)+','+(o.z>>4);(this.solids.get(k)||this.solids.set(k,[]).get(k)).push(o)}
 delSolid(o){const a=this.solids.get((o.x>>4)+','+(o.z>>4));if(a){const i=a.indexOf(o);if(i>=0)a.splice(i,1)}}
 near(x,z,r=1){const a=[],i=x>>4,j=z>>4;for(let u=-r;u<=r;u++)for(let v=-r;v<=r;v++){const c=this.solids.get((i+u)+','+(j+v));if(c)for(const o of c)a.push(o)}return a}
 // --- ground cover placed entirely on the GPU: it wraps around the player, so nothing pops or streams --------------
 cover(A){this.covers=[];const AT={value:this.tex.flora};
  const make=(geo,mat,count,R,o)=>{const g=new T.InstancedBufferGeometry();g.index=geo.index;for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);const r=rng(o.seed),a=new Float32Array(count*4);for(let i=0;i<count;i++){a[i*4]=(r()*2-1)*R;a[i*4+1]=(r()*2-1)*R;a[i*4+2]=r();a[i*4+3]=r()}g.setAttribute('of',new T.InstancedBufferAttribute(a,4));g.instanceCount=count;
   haze(mat,{key:'cv'+o.seed,uniforms:{uH:this.hU.uH,tZ:this.hU.tZ,uShade:SH,uR:{value:R},...(o.uv?{tF:AT}:{})},vHead:`attribute vec4 of;uniform highp sampler2D uH;uniform float uR;varying float vT;varying float vK;varying vec3 vG;varying vec2 vQ;uniform vec3 uSunD;${NZ}
vec4 ht(vec2 p){vec2 u=clamp((p+700.)/${STEP.toFixed(6)},0.,511.);ivec2 i=ivec2(u);vec2 f=u-vec2(i);vec4 b=texelFetch(uH,i+ivec2(1,0),0),c=texelFetch(uH,i+ivec2(0,1),0);if(f.x+f.y<1.){vec4 a=texelFetch(uH,i,0);return a+(b-a)*f.x+(c-a)*f.y;}vec4 d=texelFetch(uH,i+1,0);return d+(c-d)*(1.-f.x)+(b-d)*(1.-f.y);}\n`,
    fHead:'varying float vT;varying float vK;varying vec3 vG;varying vec2 vQ;uniform sampler2D tF;\n',edit:s=>{s.vertexShader=s.vertexShader.replace('#include <beginnormal_vertex>',`
vec2 cw=mod(of.xy-uP.xz+uR,2.*uR)-uR;vec2 wp2=uP.xz+cw;vec4 hd=ht(wp2);vec2 gr=hd.zw;float sl=length(gr);vec3 objectNormal=normalize(normalize(vec3(-gr.x,1.,-gr.y))+uSunD*uShade.z);`)
     .replace('#include <begin_vertex>',`
float dd=length(cw)/uR;vec4 zn=textureLod(tZ,wp2*.021,0.);float jit=zn.r*.6+zn.g*.4-.5;float br=bare(wp2);
float land=smoothstep(2.2,4.0,hd.x+jit*3.4)*(1.-smoothstep(54.,84.,hd.x+jit*16.))*(1.-smoothstep(.42,.62,sl-jit*.22));
float k=${o.scale};k*=1.-smoothstep(.74,1.,dd+of.w*.12);k*=${o.where};vK=of.w;float fl_=min(3.,floor(textureLod(tZ,wp2*.0041+.3,0.).g*5.5-1.+of.w*.9));fl_=max(fl_,0.);vQ=${o.uv||'uv'};
float an=of.z*6.2832;mat2 ro=mat2(cos(an),-sin(an),sin(an),cos(an));vec3 transformed=position*k;transformed.xz=ro*transformed.xz;vT=position.y/${o.h||'1.'};
float gu=textureLod(tZ,wp2*.0085-uTime*vec2(.021,.013),1.).r;float bw=${o.wind};float wt=uTime*1.9+wp2.x*.20+wp2.y*.14;float bt=vT*vT*k*bw;
transformed.xz+=(vec2(.75,.5)*(gu-.32)*3.2+vec2(sin(wt+of.w*5.),cos(wt*.7+of.z*6.))*.55)*bt;transformed.y-=abs(gu-.32)*bt*.9;
vec2 pd=wp2-uP.xz;float pl=length(pd);transformed.xz+=normalize(pd+.001)*smoothstep(1.1,.2,pl)*.4*vT*min(k,1.);transformed.y*=1.-.45*smoothstep(.9,.1,pl);
vG=meadow(wp2)*cloudSh(wp2)*mix(1.,.72,hd.y);vG=mix(vG,vec3(.12,.10,.045),br*.35)*(.90+.32*smoothstep(.35,.7,gu)*vT);
transformed.y+=dot(gr,transformed.xz);transformed+=vec3(wp2.x,hd.x-.03,wp2.y);if(k<.16)transformed=vec3(0.,-999.,0.);`)
     .replace('#include <project_vertex>','vec4 mvPosition=viewMatrix*vec4(transformed,1.);gl_Position=projectionMatrix*mvPosition;')
     .replace('#include <worldpos_vertex>','vec4 worldPosition=vec4(transformed,1.);');
     s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',(o.uv?'vec4 tx=texture2D(tF,vQ);diffuseColor=vec4(tx.rgb,tx.a);'+EDGE:'')+(o.frag||'')).replace('#include <normal_fragment_begin>',LEAF_N)
      .replace('#include <opaque_fragment>','{vec3 vd=normalize(vHz-cameraPosition);outgoingLight+=diffuseColor.rgb*uSunCol*(pow(max(dot(vd,uSunD),0.),4.)*'+(o.glow||'1.1')+'+.10)*clamp(vT,0.,1.);}\n#include <opaque_fragment>')}});
   const m=new T.Mesh(g,mat);m.frustumCulled=false;m.receiveShadow=true;m.full=count;this.scene.add(m);this.covers.push(m);return m};
  const std=o=>{const m=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.72,...o});m.envMapIntensity=.6;if(o.alphaTest&&this.Q.msaa)m.alphaToCoverage=true;return m};
  // crossed / fanned quads with plain 0..1 uvs, mapped to an atlas cell in the shader
  const quads=(l)=>{const a=[];for(const[w,h,ry,rx,y,seg=1,bend=0]of l){const q=new T.PlaneGeometry(w,h,1,seg).translate(0,h/2,0),p=q.attributes.position;if(bend)for(let i=0;i<p.count;i++){const t=p.getY(i)/h;p.setZ(i,-bend*t*t)}q.applyMatrix4(new T.Matrix4().compose(V(0,y||0,0),new T.Quaternion().setFromEuler(new T.Euler(rx||0,ry,0,'YXZ')),V(1,1,1)));a.push(q)}return mergeGeometries(a)};
  const cell=(x,y,w,h)=>`vec2((${x}.+4.+(${w}.-8.)*uv.x)/2048.,(${y}.+${h}.-2.-(${h}.-6.)*uv.y)/2048.)`;
  const tuft=(n,sp,h0,h1,w0,sd)=>{const bl=[],r=rng(sd);for(let i=0;i<n;i++){const h=h0+r()*(h1-h0),w=w0*(.75+r()*.6),x=(r()-.5)*sp,z=(r()-.5)*sp,a=r()*TAU,b=h*(.18+r()*.42),g=new T.BufferGeometry(),ca=Math.cos(a),sa=Math.sin(a),pt=(sx,t)=>[x+ca*sx*w*(1-t*t)+sa*b*t*t,h*(t-.12*t*t),z-sa*sx*w*(1-t*t)+ca*b*t*t];g.setAttribute('position',new T.Float32BufferAttribute([...pt(-1,0),...pt(1,0),...pt(-1,.55),...pt(1,.55),...pt(0,1)],3));g.setAttribute('normal',new T.Float32BufferAttribute(Array(5).fill([0,1,0]).flat(),3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,1,0,0,.55,1,.55,.5,1],2));g.setIndex([0,1,2,2,1,3,2,3,4]);bl.push(g)}return mergeGeometries(bl)};
  const Q=this.Q.grass,tall='(.62+.95*smoothstep(.38,.68,zn.r*.45+textureLod(tZ,wp2*.0062,0.).g*.55))',open='(1.-.55*smoothstep(.35,.85,hd.y))*(1.-.85*br)*land';
  const blade='float tk=clamp(vT,0.,1.);diffuseColor.rgb=vG*mix(.62,1.55,tk)*mix(vec3(1.),vec3(1.16,1.05,.80),tk*vK)*(.86+.3*fract(vK*17.));';
  // near carpet, wider meadow, seed-head clumps, wild flowers, ferns, bushes, waterside horsetails
  make(tuft(9,.62,.20,.46,.013,3),std({}),Q*.95|0,17,{seed:11,scale:`(.70+of.w*.6)*${tall}`,where:`${open}*(1.-smoothstep(.62,.95,dd+of.z*.3))`,wind:'.42',h:'.42',frag:blade});
  make(tuft(7,1.15,.24,.52,.026,5),std({}),Q*1.05|0,52,{seed:16,scale:`(.75+of.w*.6)*${tall}*(.9+.5*dd)`,where:`${open}*smoothstep(.02,.24,dd+of.z*.08)`,wind:'.42',h:'.46',frag:blade});
  make(quads([[1.15,.95,0],[1.15,.95,1.05],[1.15,.95,2.1]]),std({alphaTest:.4}),Q*.42|0,78,{seed:12,uv:`${cell(0,1024,512,512)}+vec2(step(.5,of.z)*.25,0.)`,scale:'(.45+of.w*.75)*'+tall,where:`smoothstep(.03,.08,dd)*(1.-.8*smoothstep(.35,.85,hd.y))*(1.-.6*br)*land*step(.42,zn.g+of.z*.32)`,wind:'.36',h:'.95',frag:'float yy=clamp(vT*1.0,0.,1.);diffuseColor.rgb=diffuseColor.rgb*1.9*mix(vG*mix(.85,1.6,yy),vec3(.23,.185,.08)*(.4+vG.g*2.8),smoothstep(.55,1.,yy)*.55);'});
  make(quads([[.62,.62,0],[.62,.62,1.57]]),std({alphaTest:.4}),Q*.22|0,46,{seed:14,uv:`${cell(1024,1024,256,256)}+vec2(mod(fl_,2.)*.125,floor(fl_*.5)*.125)`,scale:'(.75+of.w*.75)',where:`(1.-smoothstep(.2,.5,hd.y))*(1.-br)*land*smoothstep(.50,.60,textureLod(tZ,wp2*.0125+.7,0.).r+(of.z-.5)*.13)`,wind:'.34',h:'.62',frag:'diffuseColor.rgb*=1.25;'});
  {const l=[];for(let i=0;i<9;i++)l.push([.40,1.10+.2*(i%3),i*2.4,.38+(i%3)*.32,0,3,-.42]);make(quads(l),std({alphaTest:.4}),Q*.17|0,60,{seed:13,uv:cell(1536,512,256,1024),scale:'(.55+of.w*.95)',where:'land*smoothstep(.12,.40,hd.y+jit*.8)',wind:'.14',h:'1.1',frag:'diffuseColor.rgb*=mix(vec3(.9),vG/vec3(.085,.118,.022),.5)*mix(.50,1.05,clamp(length(vQ*vec2(0.,1.)-vec2(0.,.5))*1.0+vT*.7,0.,1.))*vec3(.82,.92,.85);'})}
  make(quads([[1.9,1.7,0],[1.9,1.7,1.05],[1.9,1.7,2.1]]),std({alphaTest:.4}),Q*.055|0,110,{seed:15,uv:cell(512,512,512,512),scale:'(.55+of.w*1.25)',where:'land*max(smoothstep(.22,.55,hd.y+jit*.4),step(.93,of.z)*.8)',wind:'.07',h:'1.7',frag:'diffuseColor.rgb*=mix(vec3(1.),vG/vec3(.085,.118,.022),.5)*mix(vec3(.72,.86,.95),vec3(1.2,1.02,.7),vK)*mix(.55,1.1,clamp(vT,0.,1.));'});
  make(quads([[1.7,1.7,0],[1.7,1.7,1.05],[1.7,1.7,2.1]]),std({alphaTest:.4}),Q*.17|0,78,{seed:17,uv:cell(1024,512,512,512),scale:'(.55+of.w*.75)',where:'smoothstep(-.55,.1,hd.x)*(1.-smoothstep(2.2,3.6,hd.x))*(1.-smoothstep(.45,.7,sl))*smoothstep(.55,.62,textureLod(tZ,wp2*.0105+.2,0.).g+(of.z-.5)*.05)',wind:'.12',h:'1.7',frag:'diffuseColor.rgb*=vec3(1.0,1.0,.95)*mix(.55,1.1,clamp(vT,0.,1.));'})}
 setCover(f){for(const m of this.covers)m.geometry.instanceCount=m.full*f|0}
 // --- building blocks -------------------------------------------------------------------------------------------
 builder(A){const mk=(tx,col)=>{const m=new T.InstancedMesh(new T.BoxGeometry(1,1,1),haze(new T.MeshStandardMaterial({map:tx,color:col,roughness:.85}),{key:''}),500);m.count=0;m.castShadow=m.receiveShadow=true;m.frustumCulled=false;this.scene.add(m);return m};
  const pl=document.createElement('canvas');pl.width=pl.height=256;const g=pl.getContext('2d');g.drawImage(A.img.bark,0,0,512,512,0,0,256,256);g.fillStyle='rgba(196,140,82,.62)';g.fillRect(0,0,256,256);for(let i=0;i<4;i++){g.fillStyle='rgba(30,16,6,.75)';g.fillRect(0,i*64,256,4);g.fillStyle=`rgba(${i%2?255:60},${i%2?220:30},150,.08)`;g.fillRect(0,i*64,256,64);g.fillStyle='#2a1a0c';for(const x of[14,238]){g.beginPath();g.arc(x,i*64+32,4,0,7);g.fill()}}const w=new T.CanvasTexture(pl);w.colorSpace=T.SRGBColorSpace;const s=A.tex.rock;
  this.bm={wood:mk(w,0xffffff),stone:mk(s,0xc9c5bc)}}
 bkey(x,y,z){return x+','+y+','+z}
 addBlock(x,y,z,t){const k=this.bkey(x,y,z);if(this.blocks.has(k)||this.bm[t].count>=500)return false;this.blocks.set(k,{x,y,z,t});this.redraw(t);return true}
 delBlock(b){this.blocks.delete(this.bkey(b.x,b.y,b.z));this.redraw(b.t)}
 redraw(t){const m=this.bm[t];let i=0;for(const b of this.blocks.values())if(b.t===t){M1.makeTranslation(b.x+.5,b.y+.5,b.z+.5);m.setMatrixAt(i++,M1)}m.count=i;m.instanceMatrix.needsUpdate=true}
 // ground height including blocks under a body whose feet are at y
 floor(x,z,y){let h=this.h(x,z);if(this.blocks.size){const i=Math.floor(x),j=Math.floor(z);for(let k=Math.floor(y+.45);k>y-24&&k>h-2;k--)if(this.blocks.has(this.bkey(i,k,j))){if(k+1<=y+.55)h=Math.max(h,k+1);break}}return h}
 blocked(x,z,y,ht=1){if(!this.blocks.size)return false;const i=Math.floor(x),j=Math.floor(z);for(let k=Math.floor(y+.56);k<=Math.floor(y+ht);k++)if(this.blocks.has(this.bkey(i,k,j)))return true;return false}
 collide(p,r,y,ht=1.0){// push a circle out of trees and rocks, and off blocks
  for(const o of this.near(p.x,p.z)){if(o.dead||y>o.y+o.top)continue;const dx=p.x-o.x,dz=p.z-o.z,m=r+o.r*(o.t==='rock'?.82:1),d=dx*dx+dz*dz;if(d<m*m&&d>1e-6){const q=Math.sqrt(d);p.x+=dx/q*(m-q);p.z+=dz/q*(m-q)}}}
 update(dt,cam,p){this.setTime(this.time);this.dome.position.copy(cam.position);this.wmesh.position.set(cam.position.x,0,cam.position.z);G.uP.value.copy(p);
  const s=this.sun,r=this.Q.shadowR,tx=2*r/(this.Q.shadow||512);const d=G.uSun.value;_v.copy(p);cam.getWorldDirection(_v2);_v.addScaledVector(_v2.setY(0).normalize(),r*.55);
  // snap the shadow map to whole texels so shadows never shimmer
  _x.crossVectors(UP,d).normalize();_y.crossVectors(d,_x);const a=Math.round(_v.dot(_x)/tx)*tx,b=Math.round(_v.dot(_y)/tx)*tx,c=_v.dot(d);_v.set(0,0,0).addScaledVector(_x,a).addScaledVector(_y,b).addScaledVector(d,c);s.target.position.copy(_v);s.position.copy(_v).addScaledVector(d,150);
  if(this._uw!==(cam.position.y<-.05)){this._uw=cam.position.y<-.05;this.skyMat.uniforms.uUW.value=this._uw?1:0}
  if(this._uw){G.uHazeD.value=.026;G.uHaze.value.setRGB(.018,.150,.185).multiplyScalar(lerp(1,.08,this.night)*lerp(1,.6,this.dusk));G.uSunCol.value.multiplyScalar(.3)}
  if((this._f=(this._f||0)+1)%10===1){for(const m of this.chunks){const q=Math.hypot(m.c.x-cam.position.x,m.c.z-cam.position.z);m.geometry=m.g[q<130?0:q<330?1:2]}
   const far=this.Q.view*(1+.9*smooth(60,150,cam.position.y)),low=this.h(p.x,p.z)<100;for(const m of this.covers)m.visible=low;for(const m of this.cells){const q=Math.hypot(m.c.x-cam.position.x,m.c.z-cam.position.z);m.visible=q<(m.kind==='cycad'||m.kind[0]==='r'?far*.7:far)+120;m.castShadow=q<200;if(m.lo)m.geometry=q<m.far?m.hi:m.lo}}}
}
// quick far-away version of a scanned rock: snap to a grid and drop collapsed triangles
function coarse(g,cell){const p=g.attributes.position,ix=g.index.array,m=new Map(),f=[],id=i=>{const k=Math.round(p.getX(i)/cell)+','+Math.round(p.getY(i)/cell)+','+Math.round(p.getZ(i)/cell);let v=m.get(k);if(v===undefined)m.set(k,v=i);return v};for(let i=0;i<ix.length;i+=3){const a=id(ix[i]),b=id(ix[i+1]),c=id(ix[i+2]);if(a!==b&&b!==c&&a!==c)f.push(a,b,c)}const o=new T.BufferGeometry();for(const k in g.attributes)o.setAttribute(k,g.attributes[k]);o.setIndex(f);return o}
export function deq(m){// quantised glTF -> plain floats in world space
 const g=new T.BufferGeometry(),p=m.geometry.attributes.position,n=p.count,a=new Float32Array(n*3),b=new Float32Array(n*3),nm=new T.Matrix3().getNormalMatrix(m.matrixWorld),q=m.geometry.attributes.normal;for(let i=0;i<n;i++){_v.fromBufferAttribute(p,i).applyMatrix4(m.matrixWorld).toArray(a,i*3);_v.fromBufferAttribute(q,i).applyMatrix3(nm).normalize().toArray(b,i*3)}
 g.setAttribute('position',new T.BufferAttribute(a,3));g.setAttribute('normal',new T.BufferAttribute(b,3));const u=m.geometry.attributes.uv,w=new Float32Array(n*2);if(u)for(let i=0;i<n;i++){w[i*2]=u.getX(i);w[i*2+1]=u.getY(i)}g.setAttribute('uv',new T.BufferAttribute(w,2));g.setIndex(m.geometry.index);return g}
const _n=V(),_v=V(),_v2=V(),_x=V(),_y=V(),UP=V(0,1,0),_c=new T.Color(),_c2=new T.Color(),M1=new T.Matrix4(),Q1=new T.Quaternion(),Q2=new T.Quaternion();
