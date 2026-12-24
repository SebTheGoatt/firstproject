// Dinosaur hide: one composable fragment patch shared by every species. Baked colour + normal come from the model files;
// this adds close-up scales, wet eyes, warm light through thin parts, mud, old scars and per-animal colour.
// Works under any vertex animation: everything is looked up from the resting position, slopes go through screen derivatives.
import * as T from 'three';
import {haze} from './util.js';

// tile: relief texture · f: tiles per metre at base size · bump/cav: strength of relief and crease shading · rough: dry hide · thin: light through frill, sail, crest
export const DINO_SKIN={
 raptor:{tile:'dino_scales_n',f:3.1,bump:.55,cav:.34,rough:.66,thin:.8,len:4},
 dilo:{tile:'dino_scales_n',f:2.7,bump:.55,cav:.34,rough:.62,thin:1,len:5.5},
 allo:{tile:'dino_scales_n',f:1.35,bump:.6,cav:.36,rough:.68,thin:.7,len:9},
 trex:{tile:'dino_hide_n',f:.62,bump:.8,cav:.42,rough:.74,thin:.6,len:12},
 trike:{tile:'dino_hide_n',f:.9,bump:.75,cav:.42,rough:.82,thin:.9,len:7.5},
 stego:{tile:'dino_hide_n',f:1.05,bump:.7,cav:.4,rough:.78,thin:1,len:7},
 anky:{tile:'dino_scales_n',f:1.7,bump:.6,cav:.36,rough:.8,thin:.4,len:6},
 bronto:{tile:'dino_hide_n',f:.36,bump:.85,cav:.45,rough:.8,thin:.5,len:20}};
// natural colour spread between animals of one species: [r,g,b multiplier, darkness, saturation]
const VAR=[[1,1,1,0,1],[1.07,1,.92,.02,1.08],[.95,.99,1.05,.05,.86],[1.03,.97,.9,-.06,1.12],[.93,1,.95,.1,.92],[1.05,1.02,.97,-.1,.8],[1.1,.95,.86,.06,1.1],[.9,.94,1,.14,.75]];

export function dinoUniforms(kind,tex,{variant=0,wild=false,mud}={}){
 const D=DINO_SKIN[kind],U={uDt:{value:tex?.[D.tile]||null},uDp:{value:new T.Vector4(D.f,D.bump,D.cav,D.rough)},uDq:{value:new T.Vector4(D.thin,1/D.len,0,0)},uDc:{value:new T.Vector4(1,1,1,1)},uDw:{value:new T.Vector4()}};
 setDino(U,{variant,wild,mud});return U}
export function setDino(U,{variant=0,wild=false,mud}={}){// cheap: change one animal's look without a new material
 const i=Math.floor(Math.abs(variant)),v=VAR[i%VAR.length],j=((i*.6180339)%1-.5)*.08,k=1-v[3];
 U.uDc.value.set(v[0]*k*(1+j),v[1]*k,v[2]*k*(1-j),v[4]*(wild?.9:1));U.uDw.value.set(wild?1:0,mud??(wild?.75:.22),(i*7.31)%40,0);return U}

const head=t=>`#define DINO_TIER ${t}\nvarying vec3 vDP,vDN;varying vec4 vDM;uniform sampler2D uDt;uniform vec4 uDp,uDq,uDc,uDw;
float dHs(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float dNz(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(dHs(i),dHs(i+vec3(1,0,0)),f.x),mix(dHs(i+vec3(0,1,0)),dHs(i+vec3(1,1,0)),f.x),f.y),mix(mix(dHs(i+vec3(0,0,1)),dHs(i+vec3(1,0,1)),f.x),mix(dHs(i+vec3(0,1,1)),dHs(i+1.),f.x),f.y),f.z);}
#if DINO_TIER>0
vec4 dinoRelief(vec3 p,vec3 n,vec3 px,vec3 py){// relief from the two best facing sides: xyz slope in resting space, w height
 vec3 w=abs(n);w=pow(w,vec3(5.));w/=w.x+w.y+w.z;float m=min(w.x,min(w.y,w.z));w=max(w-m-.02,0.);w/=w.x+w.y+w.z;vec4 o=vec4(0.);
 if(w.x>.0){vec3 t=textureGrad(uDt,p.zy,px.zy,py.zy).xyz;o+=w.x*vec4(0.,t.y-.5,t.x-.5,t.z);}
 if(w.y>.0){vec3 t=textureGrad(uDt,p.xz+.37,px.xz,py.xz).xyz;o+=w.y*vec4(t.x-.5,0.,t.y-.5,t.z);}
 if(w.z>.0){vec3 t=textureGrad(uDt,p.xy+.71,px.xy,py.xy).xyz;o+=w.z*vec4(t.x-.5,t.y-.5,0.,t.z);}
 return o;}
#endif
`;
export const dinoFragHead=head(2);
const TI={low:0,medium:1,high:2};

// Patches a shader in place. Safe to run after another edit: it only uses hooks that vertex animation leaves alone.
export function dinoFragEdit(s,tier='high'){
 const t=TI[tier]??2;
 s.vertexShader='attribute vec4 dm;varying vec3 vDP,vDN;varying vec4 vDM;\n'+s.vertexShader.replace('#include <uv_vertex>','#include <uv_vertex>\nvDP=position;vDN=normal;vDM=dm;');
 if(!s.fragmentShader.includes('DINO_TIER'))s.fragmentShader=head(t)+s.fragmentShader;
 s.fragmentShader=s.fragmentShader.replace('#include <color_fragment>',`#include <color_fragment>
float dKer=vDM.x,dWet=vDM.y,dSk=(1.-step(.3,dWet))*(1.-dKer*.75),dEye=smoothstep(.9,.98,dWet),dH=.5,dFade=0.,dMud=0.;vec3 dQ=vDP*uDq.y;vec4 dRl=vec4(0.,0.,0.,.5);
float dA=dNz(dQ*9.+uDw.z),dB=dNz(dQ*34.+uDw.z);
#if DINO_TIER>0
{vec3 px=dFdx(vDP),py=dFdy(vDP);float fw=max(length(px),length(py))*uDp.x*512.;dFade=(1.-smoothstep(2.2,7.,fw))*(1.-dEye)*(1.-step(.3,dWet)*.75)*(1.-dKer*.8);
 if(dFade>.004){dRl=dinoRelief(vDP*uDp.x,vDN,px*uDp.x,py*uDp.x);
#if DINO_TIER>1
 float f2=(1.-smoothstep(1.2,3.6,fw))*.55;if(f2>.01){vec4 r2=dinoRelief(vDP.zxy*uDp.x*3.7+.3,vDN.zxy,px.zxy*uDp.x*3.7,py.zxy*uDp.x*3.7);dRl.xyz+=r2.yzx*f2;dRl.w+=(r2.w-.5)*f2*.6;}
#endif
 dH=mix(.5,dRl.w,dFade);}}
#endif
{vec3 c=diffuseColor.rgb;float l=dot(c,vec3(.3,.55,.15));vec3 k=mix(vec3(l),c,uDc.w)*uDc.rgb;k*=.88+.24*dA;c=mix(c,k,dSk);c*=1.+(dH-.5)*2.*uDp.z*mix(1.,.4,dKer);
 float up=clamp(vDN.y,-1.,1.);dMud=uDw.y*dSk*clamp(smoothstep(.17+.13*uDw.x,.0,dQ.y-(dA-.5)*.10)*1.1+uDw.x*smoothstep(.56,.8,dA*.75+dB*.25)*.8,0.,1.)*smoothstep(.12,.6,dB*.55+dA*.3+(1.-dH)*.35);
 vec3 mc=mix(vec3(.115,.083,.055),vec3(.215,.168,.118),clamp(dB*.8+(dH-.5)*.9,0.,1.));c=mix(c,mc,dMud*.8);
 if(uDw.x>0.&&dSk>.5){vec2 a=vec2(dQ.y,dQ.z);float sc=0.;for(int i=0;i<4;i++){float f=float(i),r=dHs(vec3(f,uDw.z,3.)),r2=dHs(vec3(uDw.z,f,7.));vec2 d=a-vec2(.17+.10*r,-.22+.18*f+.1*r2);float an=.5+r2*1.2;d=mat2(cos(an),sin(an),-sin(an),cos(an))*d;float b=abs(d.x+.012*sin(d.y*60.+r*6.)-.009*floor(d.x/.009+.5)*step(abs(d.x),.0135));sc=max(sc,smoothstep(.0021+.0012*dB,.0006,b)*smoothstep(.052,.02,abs(d.y))*step(.35,r+r2*.5)*step(0.,vDP.x*(r-.5)));}
  c=mix(c,c*.55+vec3(.17,.125,.105),sc*.8*uDw.x);}
 diffuseColor.rgb=c;}`)
 .replace('#include <metalnessmap_fragment>',`#include <metalnessmap_fragment>
roughnessFactor=uDp.w+.10*clamp(vDN.y,0.,1.)-.16*(dH-.5)*2.*dFade+(dB-.5)*.12;roughnessFactor=mix(roughnessFactor,.93,dMud);roughnessFactor=mix(roughnessFactor,.40+.12*dB,dKer);roughnessFactor=mix(roughnessFactor,.2+.14*dB,step(.3,dWet));roughnessFactor=clamp(mix(roughnessFactor,.055,dEye),.05,1.);`)
 .replace('#include <normal_fragment_maps>',`#include <normal_fragment_maps>
#if DINO_TIER>0
if(dFade>.004){vec3 sx=dFdx(-vViewPosition),sy=dFdy(-vViewPosition),px=dFdx(vDP),py=dFdy(vDP);float k=uDp.y*dFade*(1.-dMud*.45);vec2 dh=vec2(dot(dRl.xyz,px),dot(dRl.xyz,py))*k;
 vec3 r1=cross(sy,normal),r2=cross(normal,sx);float de=dot(sx,r1)*faceDirection;vec3 g=sign(de)*(dh.x*r1+dh.y*r2);vec3 nn=abs(de)*normal-g;if(dot(nn,nn)>0.)normal=normalize(nn);}
#endif
if(dEye>.5)normal=normalize(vNormal)*faceDirection;`)
 .replace('#include <aomap_fragment>',`#include <aomap_fragment>
{float ao=vDM.w;reflectedLight.indirectDiffuse*=mix(ao,1.,.12);reflectedLight.indirectSpecular*=ao*mix(1.,smoothstep(0.,.7,dH+.25),dFade);reflectedLight.directSpecular*=mix(1.,smoothstep(.0,.7,dH+.25),dFade)*smoothstep(.15,.6,ao);
#if DINO_TIER>0&&NUM_DIR_LIGHTS>0
 vec3 L=directionalLights[0].direction;float nl=dot(normal,L),th=vDM.z*uDq.x;reflectedLight.directDiffuse+=directionalLights[0].color*RECIPROCAL_PI*diffuseColor.rgb*vec3(1.,.40,.20)*th*ao*(clamp(-nl+.25,0.,1.)*.55+.9*pow(clamp(dot(-L,normalize(vViewPosition)),0.,1.),4.));
#endif
 if(dEye>.5){vec3 v=normalize(vViewPosition),R=reflect(-v,normal);float sp=smoothstep(.988,.996,dot(R,normalize(vec3(.35,.62,.70))));reflectedLight.indirectSpecular+=(sp*.7+pow(1.-clamp(dot(v,normal),0.,1.),4.)*.35)*uHaze;}}`);
 return s}

export function dinoTextures(kind,gltf){// the shared colour and normal maps inside a hero file
 let r=null;gltf.scene.traverse(m=>{if(!r&&m.isMesh&&m.material.map)r={map:m.material.map,normalMap:m.material.normalMap}});return r}

// Per vertex masks (x horn and claw, y wet, z thin, w open sky) for a geometry merged from the file's meshes in traversal order.
export function dinoMask(geo,scene){
 const n=geo.attributes.position.count,a=new Uint8Array(n*4);let o=0;
 scene.traverse(m=>{if(!m.isMesh)return;const q=m.geometry.attributes._mask,c=m.geometry.attributes.position.count;for(let i=0;i<c&&o<n;i++,o++){if(q){a[o*4]=q.getX(i)*255+.5;a[o*4+1]=q.getY(i)*255+.5;a[o*4+2]=q.getZ(i)*255+.5;a[o*4+3]=q.getW(i)*255+.5}else a[o*4+3]=255}});
 geo.setAttribute('dm',new T.BufferAttribute(a,4,true));return geo}

// Index buffers for the light versions. Every light vertex is also a hero vertex, so they share all attributes (skin weights too).
export function dinoLod(geo,heroScene,lodScene){
 const key=(m,i)=>{const p=m.geometry.attributes.position,u=m.geometry.attributes.uv,e=m.matrixWorld.elements;return Math.round((p.getX(i)*e[0]+e[12])*4096)+'_'+Math.round((p.getY(i)*e[5]+e[13])*4096)+'_'+Math.round((p.getZ(i)*e[10]+e[14])*4096)+'_'+Math.round(u.getX(i)*8192)+'_'+Math.round(u.getY(i)*8192)},M=new Map();let o=0;
 heroScene.updateMatrixWorld(true);lodScene.updateMatrixWorld(true);
 heroScene.traverse(m=>{if(!m.isMesh)return;const c=m.geometry.attributes.position.count;for(let i=0;i<c;i++)M.set(key(m,i),o+i);o+=c});
 const out=[];lodScene.traverse(m=>{if(!m.isMesh)return;const x=m.geometry.index;for(let i=0;i<x.count;i+=3){const a=M.get(key(m,x.getX(i))),b=M.get(key(m,x.getX(i+1))),c=M.get(key(m,x.getX(i+2)));if(a!==undefined&&b!==undefined&&c!==undefined)out.push(a,b,c)}});
 const g=new T.BufferGeometry();for(const k in geo.attributes)g.setAttribute(k,geo.attributes[k]);g.setIndex(o>65535?new T.Uint32BufferAttribute(out,1):new T.Uint16BufferAttribute(out,1));g.boundingSphere=geo.boundingSphere;return g}

export function makeDinoMaterial(kind,tex,{tier='high',variant=0,wild=false,baby=false,mud,uniforms}={}){
 const t=tex[kind]||tex,U={...dinoUniforms(kind,tex,{variant,wild,mud:mud??(baby?.1:undefined)}),...uniforms};
 const m=haze(new T.MeshStandardMaterial({map:t.map,normalMap:t.normalMap,normalScale:new T.Vector2(1,-1),roughness:.75,metalness:0}),{key:'dino_'+tier,uniforms:U,fHead:'',edit:s=>dinoFragEdit(s,tier)});
 m.userData.dino=U;return m}
