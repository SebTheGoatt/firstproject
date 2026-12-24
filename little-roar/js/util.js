import * as T from 'three';
export const clamp=(x,a=0,b=1)=>x<a?a:x>b?b:x, lerp=(a,b,t)=>a+(b-a)*t, TAU=Math.PI*2;
export const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t)};
export const damp=(a,b,k,dt)=>lerp(a,b,1-Math.exp(-k*dt));
export const angDiff=(a,b)=>{let d=(b-a)%TAU;if(d>Math.PI)d-=TAU;if(d<-Math.PI)d+=TAU;return d};
export const dampAng=(a,b,k,dt)=>a+angDiff(a,b)*(1-Math.exp(-k*dt));
export const rng=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
export const rand=(a=1,b)=>b===undefined?Math.random()*a:a+Math.random()*(b-a);
export const pick=a=>a[Math.random()*a.length|0];
const h2=(x,y)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
export function noise(x,y){const i=Math.floor(x),j=Math.floor(y),u=x-i,v=y-j,a=u*u*u*(u*(u*6-15)+10),b=v*v*v*(v*(v*6-15)+10);
 return lerp(lerp(h2(i,j),h2(i+1,j),a),lerp(h2(i,j+1),h2(i+1,j+1),a),b)*2-1}
export function fbm(x,y,o=4){let s=0,a=.5;for(let i=0;i<o;i++){s+=noise(x,y)*a;x=x*2.03+17.1;y=y*2.03-9.7;a*=.5}return s}
export const ridge=(x,y,o=4)=>{let s=0,a=.5;for(let i=0;i<o;i++){s+=(1-Math.abs(noise(x,y)))*a;x=x*2.1+3;y=y*2.1+7;a*=.5}return s};
export const V=(x=0,y=0,z=0)=>new T.Vector3(x,y,z);

// Shared uniforms every lit material reads: distance haze that warms toward the sun, and wind time.
export const G={uTime:{value:0},uSun:{value:V(0,1,0)},uSunCol:{value:new T.Color()},uHaze:{value:new T.Color()},uHazeD:{value:.0016},uP:{value:V()}};
export function haze(mat,extra){ // adds height haze + optional shader edits, shared by all materials
 const key=(extra&&extra.key)||'';
 mat.fog=false;
 mat.onBeforeCompile=s=>{
  Object.assign(s.uniforms,{uTime:G.uTime,uSunD:G.uSun,uSunCol:G.uSunCol,uHaze:G.uHaze,uHazeD:G.uHazeD,uP:G.uP},extra?.uniforms||{});
  s.vertexShader='varying vec3 vHz;uniform float uTime;uniform vec3 uP;\n'+(extra?.vHead||'')+s.vertexShader;
  s.fragmentShader='varying vec3 vHz;uniform float uTime;uniform vec3 uSunD,uSunCol,uHaze;uniform float uHazeD;\n'+(extra?.fHead||'')+s.fragmentShader;
  extra?.edit?.(s);
  s.vertexShader=s.vertexShader.replace('#include <fog_vertex>',`vec4 hzp=vec4(transformed,1.);
#ifdef USE_INSTANCING
hzp=instanceMatrix*hzp;
#endif
vHz=(modelMatrix*hzp).xyz;`);
  s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`{vec3 hd=vHz-cameraPosition;float hl=length(hd);hd/=max(hl,.001);
float hh=exp(-max(0.,(vHz.y+cameraPosition.y)*.5)*.011);float hf=1.-exp(-pow(hl*uHazeD,1.35)*hh);
float hs=pow(max(dot(hd,uSunD),0.),6.);outgoingLight=mix(outgoingLight,uHaze+uSunCol*hs*.5,clamp(hf,0.,.97));}
#include <opaque_fragment>`);
 };
 mat.customProgramCacheKey=()=>'hz'+key;return mat}
export const canvasTex=(w,h,f)=>{const c=document.createElement('canvas');c.width=w;c.height=h;f(c.getContext('2d'),w,h);const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace;t.anisotropy=4;return t};
