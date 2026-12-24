// Characters and props. Everything here is sculpted in code: organic shapes are signed distance fields turned into smooth meshes,
// cloth and rope are parametric surfaces, and all of it is merged into one skinned mesh per character that shares a single material.
import * as T from 'three';
import {clamp,lerp,smooth,damp,noise,rng,V,G,haze,TAU} from './util.js';
const {sin,cos,abs,min,max,sqrt,PI,hypot,exp}=Math;

// ───────────────────────── surface detail (one small texture array shared by every character and prop)
// Layers: R = colour variation, GB = slope of the relief, A = roughness variation.
const K={skin:0,weave:1,knit:2,leather:3,wood:4,metal:5,felt:6,stone:7,hair:8,straw:9,bark:10,patch:11,eye:20};
const DS=256,DL=11,hs2=(x,y,s)=>{let n=Math.imul(x,374761393)+Math.imul(y,668265263)+Math.imul(s,69069)|0;n=Math.imul(n^n>>>13,1274126177);return((n^n>>>16)>>>0)/4294967296};
const pn=(x,y,px,py,s=1)=>{x*=px;y*=py;const i=Math.floor(x),j=Math.floor(y);let u=x-i,v=y-j;u=u*u*(3-2*u);v=v*v*(3-2*v);const a=i%px,b=(i+1)%px,c=j%py,d=(j+1)%py;return lerp(lerp(hs2(a,c,s),hs2(b,c,s),u),lerp(hs2(a,d,s),hs2(b,d,s),u),v)};
const HF=[
 [(x,y)=>pn(x,y,90,90)*.6+pn(x,y,24,24)*.4,.0022,.10],
 [(x,y)=>{const n=30,a=abs(sin(PI*x*n)),b=abs(sin(PI*y*n)),c=(Math.floor(x*n)+Math.floor(y*n))&1;return(c?a*.75+.25*b*a:b*.75+.25*b*a)*(.8+.2*pn(x,y,60,60))+pn(x,y,9,9)*.25},.0075,.34],
 [(x,y)=>{const n=16,fx=x*n%1,s=abs(fx-.5)*2,r=(y*n*1.5+(1-s)*.62)%1;return sin(PI*r)*(.35+.65*sin(PI*min(1,s*1.02+.02)))*(.85+.15*pn(x,y,80,80))+pn(x,y,7,7)*.2},.018,.55],
 [(x,y)=>{const e=pn(x,y,46,46),f=pn(x,y,23,23,4);return Math.pow(abs(e-.5)*2,.5)*.6+f*.2+pn(x,y,6,6)*.35},.007,.5],
 [(x,y)=>{const w=pn(x,y,3,2)*.16,g=pn((x+w)%1,y,54,3),h=pn((x+w)%1,y,18,2,7);return g*.45+Math.pow(h,1.6)*.75+pn(x,y,120,8)*.18},.0055,.8],
 [(x,y)=>pn(x,y,5,5)*.5+pn(x,y,140,4)*.16+pn(x,y,5,130,3)*.10+Math.pow(pn(x,y,17,17),4)*.8,.0022,.55],
 [(x,y)=>pn(x,y,70,70)*.45+pn(x,y,110,20)*.3+pn(x,y,20,110,5)*.3+pn(x,y,8,8)*.35,.006,.4],
 [(x,y)=>pn(x,y,6,6)*.5+pn(x,y,14,14)*.3+pn(x,y,40,40)*.22+pn(x,y,100,100)*.12,.022,.75],
 [(x,y)=>pn((x+pn(x,y,4,3)*.06)%1,y,64,2)*.65+pn(x,y,20,2,3)*.6,.010,.9],
 [(x,y)=>pn((x+pn(x,y,5,4)*.03)%1,y,90,5)*.7+pn(x,y,26,3,3)*.5,.014,1.15],
 [(x,y)=>pn((x+pn(x,y,5,5)*.08)%1,y,14,3)*.7+pn(x,y,40,12)*.35+pn(x,y,90,60)*.2,.028,1.1]];
let DT=null,DTa=false;
function detailTex(A){
 if(DT&&(DTa||!A?.img?.leather))return DT;
 const d=DT?DT.image.data:new Uint8Array(DS*DS*4*DL),h=new Float32Array(DS*DS);
 const pic=(k)=>{const c=document.createElement('canvas');c.width=c.height=DS;const g=c.getContext('2d',{willReadFrequently:true});g.drawImage(A.img[k],0,0,DS,DS);const p=g.getImageData(0,0,DS,DS).data;for(let i=0;i<DS*DS;i++)h[i]=(p[i*4]*.4+p[i*4+1]*.45+p[i*4+2]*.15)/255};
 for(let l=0;l<DL;l++){const src=A?.img?(l===3?'leather':l===10?'bark':0):0;if(DT&&!src)continue;let[f,dep,con]=HF[l];
  if(src){pic(src);dep=l===3?.05:.045;con=l===3?3.2:1.6}else for(let j=0;j<DS;j++)for(let i=0;i<DS;i++)h[j*DS+i]=f((i+.5)/DS,(j+.5)/DS);
  let m=0;for(let i=0;i<DS*DS;i++)m+=h[i];m/=DS*DS;const o=l*DS*DS*4,s=dep*DS*.5*127;
  for(let j=0;j<DS;j++)for(let i=0;i<DS;i++){const q=o+(j*DS+i)*4,c=h[j*DS+i]-m,gx=h[j*DS+(i+1)%DS]-h[j*DS+(i+DS-1)%DS],gy=h[((j+1)%DS)*DS+i]-h[((j+DS-1)%DS)*DS+i];
   d[q]=clamp(128+c*con*128,0,255);d[q+1]=clamp(128+gx*s,0,255);d[q+2]=clamp(128+gy*s,0,255);d[q+3]=clamp(128-c*110,0,255)}}
 if(!DT){DT=new T.DataArrayTexture(d,DS,DS,DL);DT.format=T.RGBAFormat;DT.wrapS=DT.wrapT=T.RepeatWrapping;DT.minFilter=T.LinearMipmapLinearFilter;DT.magFilter=T.LinearFilter;DT.generateMipmaps=true;DT.anisotropy=4}
 DT.needsUpdate=true;if(A?.img?.leather)DTa=true;return DT}

// ───────────────────────── one material for everything solid: per-vertex roughness, metal, sheen, gloss, glow and detail layer
const UV='attribute vec4 aM,aX;varying vec4 vM,vX;varying vec3 vBp,vBn;varying vec2 vU;\n';
const UF=`precision highp sampler2DArray;uniform sampler2DArray tD;uniform float uGlow;varying vec4 vM,vX;varying vec3 vBp,vBn;varying vec2 vU;vec4 dT;vec2 dH;float kd;
float ch1(float p){return fract(sin(p*91.345)*47453.5453);}
vec3 quilt(vec3 c){vec3 a=abs(vBn),p=vBp*8.3;vec2 q=a.x>a.y&&a.x>a.z?p.zy+vec2(3.1,0.):a.y>a.z?p.xz+vec2(0.,7.7):p.xy;q.x+=.5*mod(floor(q.y),2.);q+=.10*sin(q.yx*2.7);vec2 i=floor(q),f=fract(q);float h=ch1(dot(i,vec2(1.37,7.13))+floor(dot(sign(vBn)*step(a.yzx,a)*step(a.zxy,a),vec3(3.,5.,9.)))),g=ch1(h*17.+2.);
 vec3 k=h<.17?vec3(.52,.13,.09):h<.34?vec3(.75,.47,.12):h<.50?vec3(.13,.26,.33):h<.66?vec3(.72,.62,.46):h<.83?vec3(.27,.33,.13):vec3(.46,.22,.27);vec3 k2=mix(k,vec3(.80,.72,.56),.62);
 float m=g<.25?step(.62,fract(q.x*5.)):g<.5?1.-smoothstep(.20,.26,length(fract(q*4.)-.5)):g<.62?step(.5,fract((q.x+q.y)*4.)):0.;k=mix(k,k2,m*.8);vec2 e=min(f,1.-f);float d=min(e.x,e.y);float al=e.x<e.y?f.y:f.x;float st=step(.45,fract(al*8.))*(1.-smoothstep(.012,.020,abs(d-.055)));k*=.45+.55*smoothstep(.0,.05,d);return mix(k,vec3(.86,.78,.60),st)*c;}
void dtl(){kd=floor(vM.z+.5);float s=abs(vM.w),k=kd>10.5?1.:kd;dT=vec4(.5);dH=vec2(0.);if(kd>15.)return;
 if(vM.w<0.){vec2 u=vU*s,gx=dFdx(u),gy=dFdy(u);dT=textureGrad(tD,vec3(u,k),gx,gy);vec2 g=dT.gb*2.-1.;dH=vec2(dot(g,gx),dot(g,gy))/s;}
 else{vec3 p=vBp*s,gx=dFdx(p),gy=dFdy(p),w=pow(abs(vBn),vec3(5.));w/=w.x+w.y+w.z;dT=vec4(0.);
  if(w.x>.02){vec4 t=textureGrad(tD,vec3(p.zy,k),gx.zy,gy.zy);vec2 g=t.gb*2.-1.;dT+=t*w.x;dH+=vec2(dot(g,gx.zy),dot(g,gy.zy))*w.x;}
  if(w.y>.02){vec4 t=textureGrad(tD,vec3(p.xz,k),gx.xz,gy.xz);vec2 g=t.gb*2.-1.;dT+=t*w.y;dH+=vec2(dot(g,gx.xz),dot(g,gy.xz))*w.y;}
  if(w.z>.02){vec4 t=textureGrad(tD,vec3(p.xy,k),gx.xy,gy.xy);vec2 g=t.gb*2.-1.;dT+=t*w.z;dH+=vec2(dot(g,gx.xy),dot(g,gy.xy))*w.z;}
  dH/=s;}}
vec3 bmp(vec3 P,vec3 N,vec2 h,float f){vec3 a=dFdx(P),b=dFdy(P),r1=cross(b,N),r2=cross(N,a);float d=dot(a,r1)*f;return normalize(abs(d)*N-sign(d)*(h.x*r1+h.y*r2));}
`;
const EYE=`if(kd>19.){vec2 q=vU;float r=length(q),an=atan(q.y,q.x);vec3 ic=diffuseColor.rgb;float fb=.72+.4*ch1(floor(an*9.))*smoothstep(.1,.5,r)+.25*sin(an*23.+sin(an*7.)*2.);
 vec3 ir=ic*(.45+1.25*smoothstep(.35,-.5,q.y))*fb;ir=mix(ir,ic*.18,smoothstep(.47,.62,r));vec3 sc=mix(vec3(.90,.87,.83),vec3(.62,.50,.46),smoothstep(.62,1.15,r));
 vec3 e=mix(ir,sc,smoothstep(.595,.655,r));e=mix(vec3(.006),e,smoothstep(.255,.30,r));diffuseColor.rgb=e;
 cl=1.-smoothstep(.115,.15,length((q-vec2(-.19,.24))*vec2(1.,.85)));cl+=.45*(1.-smoothstep(.05,.075,length(q-vec2(.2,-.2))));}`;
const uedit=s=>{
 s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvM=aM;vX=aX;vBp=position;vBn=normal;vU=uv;');
 s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>','dtl();float cl=0.;').replace('#include <color_fragment>',`diffuseColor.rgb*=(abs(kd-11.)<.5?quilt(vColor):vColor)*(kd>15.?1.:mix(1.,dT.r*2.,.9));${EYE}`)
  .replace('#include <roughnessmap_fragment>','float roughnessFactor=clamp(vM.x+(dT.a-.5)*.45*step(.02,vM.x),.05,1.);').replace('#include <metalnessmap_fragment>','float metalnessFactor=vM.y;')
  .replace('#include <normal_fragment_maps>','normal=bmp(-vViewPosition,normal,dH*vX.w,faceDirection);')
  .replace('#include <emissivemap_fragment>','totalEmissiveRadiance+=vColor*(vX.z*uGlow)+vec3(1.,.98,.94)*cl*.85;')
  .replace('#include <lights_physical_fragment>',`#include <lights_physical_fragment>
#ifdef USE_SHEEN
material.sheenColor=mix(diffuseColor.rgb,vec3(1.),.22)*vX.x;
#endif
#ifdef USE_CLEARCOAT
material.clearcoat=vX.y;
#endif`)
  .replace('#include <lights_fragment_end>',`#include <lights_fragment_end>
if(kd<.5&&vX.x>.01){vec3 sv=(viewMatrix*vec4(uSunD,0.)).xyz;float nl=dot(normal,sv);reflectedLight.directDiffuse+=diffuseColor.rgb*vec3(1.,.30,.16)*uSunCol*(.20*exp(-pow((nl-.02)*3.6,2.)));}`)};
export function uber(own){const u={tD:{value:detailTex()},uGlow:{value:1}};
 const m=haze(new T.MeshPhysicalMaterial({vertexColors:true,sheen:1,sheenRoughness:.6,clearcoat:1,clearcoatRoughness:.1}),{key:'chr',uniforms:u,vHead:UV,fHead:UF,edit:uedit});m.userData.glow=u.uGlow;return m}
let UB=null;const ub=()=>UB||(UB=uber());
let GL=null;const glassMat=()=>GL||(GL=haze(new T.MeshStandardMaterial({color:0xdff0ee,transparent:true,opacity:.24,roughness:.06,metalness:.1,depthWrite:false,vertexColors:true,side:T.DoubleSide}),{key:'glass'}));

// ───────────────────────── fur: one draw call, N shells drawn as instances of the same skinned mesh
let FM=null;const SH=11;
const furMat=()=>FM||(FM=haze(new T.MeshStandardMaterial({vertexColors:true,roughness:.92,side:T.FrontSide}),{key:'fur',vHead:'attribute vec4 aF;varying vec3 vBp;varying float vL,vFl;\n',
 fHead:`varying vec3 vBp;varying float vL,vFl;float h3(vec3 p){p=fract(p*vec3(.1031,.1030,.0973));p+=dot(p,p.yxz+33.33);return fract((p.x+p.y)*p.z);}
float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h3(i),h3(i+vec3(1,0,0)),f.x),mix(h3(i+vec3(0,1,0)),h3(i+vec3(1,1,0)),f.x),f.y),mix(mix(h3(i+vec3(0,0,1)),h3(i+vec3(1,0,1)),f.x),mix(h3(i+vec3(0,1,1)),h3(i+vec3(1,1,1)),f.x),f.y),f.z);}\n`,
 edit:s=>{s.vertexShader=s.vertexShader.replace('#include <begin_vertex>',`vL=(float(gl_InstanceID)+1.)/${SH}.;vBp=position;vFl=aF.w;vec3 cb=aF.xyz;
float wv=sin(uTime*2.1+position.x*19.+position.z*13.)*.12;vec3 transformed=position+normal*aF.w*vL*(1.-.35*vL*length(cb))+(cb+vec3(wv,0.,wv*.5))*aF.w*vL*vL*.85;`);
  s.fragmentShader=s.fragmentShader.replace('#include <map_fragment>',`if(vFl<.0007)discard;float dn=clamp(6./sqrt(vFl)*7.,190.,330.);vec3 wp3=vBp*31.;vec3 fp=vBp*dn+(vec3(n3(wp3),n3(wp3+17.),n3(wp3+41.))-.5)*dn*.045+vBp.yzx*dn*.37;float ft=length(fwidth(vBp))*dn;vec3 fc=floor(fp),ff=fract(fp)-.5;
float cl=n3(vBp*52.),rh=h3(fc)*.55+.50*cl+.10;float dd=length(ff+(h3(fc+7.)-.5)*.35);float kp=mix(step(dd,.70*(1.-vL/rh)+.02),step(vL,rh*.80*(.7+.6*h3(fc))),smoothstep(.7,1.6,ft));if(kp<.5)discard;`)
  .replace('#include <color_fragment>','diffuseColor.rgb*=vColor*(.42+.78*vL)*(.88+.24*h3(fc+3.))*(.78+.42*cl);')
  .replace('#include <opaque_fragment>',`{float rm=pow(1.-saturate(dot(normal,normalize(vViewPosition))),2.5);outgoingLight+=diffuseColor.rgb*rm*vL*(uSunCol*.10+uHaze*.18);}
#include <opaque_fragment>`)}}));

// ───────────────────────── geometry kit: plain arrays {p,n,u,i,a?}
const geo=()=>({p:[],n:[],u:[],i:[]});
const smin=(a,b,k)=>{const h=max(k-abs(a-b),0)/k;return min(a,b)-h*h*k*.25},smax=(a,b,k)=>-smin(-a,-b,k);
const sSph=(x,y,z,cx,cy,cz,r)=>sqrt((x-cx)**2+(y-cy)**2+(z-cz)**2)-r;
const sEll=(x,y,z,cx,cy,cz,a,b,c)=>{x-=cx;y-=cy;z-=cz;const k=sqrt((x/a)**2+(y/b)**2+(z/c)**2),q=sqrt((x/(a*a))**2+(y/(b*b))**2+(z/(c*c))**2);return q<1e-9?-min(a,b,c):k*(k-1)/q};
const sCap=(x,y,z,ax,ay,az,bx,by,bz,ra,rb)=>{const dx=bx-ax,dy=by-ay,dz=bz-az,t=clamp(((x-ax)*dx+(y-ay)*dy+(z-az)*dz)/(dx*dx+dy*dy+dz*dz));return sqrt((x-ax-dx*t)**2+(y-ay-dy*t)**2+(z-az-dz*t)**2)-lerp(ra,rb,t)};
const sBox=(x,y,z,cx,cy,cz,a,b,c,r)=>{x=abs(x-cx)-a+r;y=abs(y-cy)-b+r;z=abs(z-cz)-c+r;return hypot(max(x,0),max(y,0),max(z,0))+min(max(x,y,z),0)-r};
const sTor=(x,y,z,cx,cy,cz,R,r)=>hypot(hypot(x-cx,z-cz)-R,y-cy)-r;
// naive surface nets with a coarse skip pass; vertices are pulled exactly onto the surface and get true normals and crevice shading
function sdf(f,bb,h,o={}){
 const[x0,y0,z0,x1,y1,z1]=bb,nx=Math.ceil((x1-x0)/h)+1,ny=Math.ceil((y1-y0)/h)+1,nz=Math.ceil((z1-z0)/h)+1,v=new Float32Array(nx*ny*nz),B=5,R=h*B*.5*1.7321*1.5+h*1.5;
 for(let k=0;k<nz;k+=B)for(let j=0;j<ny;j+=B)for(let i=0;i<nx;i+=B){const c=f(x0+(i+B/2)*h,y0+(j+B/2)*h,z0+(k+B/2)*h),sk=abs(c)>R;
  for(let c2=k;c2<min(k+B,nz);c2++)for(let b=j;b<min(j+B,ny);b++)for(let a=i;a<min(i+B,nx);a++)v[(c2*ny+b)*nx+a]=sk?c:f(x0+a*h,y0+b*h,z0+c2*h)}
 const g=geo(),id=new Int32Array(nx*ny*nz).fill(-1),co=[0,1,nx,nx+1,nx*ny,nx*ny+1,nx*ny+nx,nx*ny+nx+1],E=[0,1,2,3,4,5,6,7,0,2,1,3,4,6,5,7,0,4,1,5,2,6,3,7];g.a=[];
 for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const o0=(k*ny+j)*nx+i;let m=0;for(let c=0;c<8;c++)if(v[o0+co[c]]<0)m|=1<<c;if(!m||m===255)continue;
  let sx=0,sy=0,sz=0,n=0;for(let e=0;e<24;e+=2){const a=E[e],b=E[e+1];if((m>>a&1)===(m>>b&1))continue;const va=v[o0+co[a]],t=va/(va-v[o0+co[b]]);sx+=(a&1)+((b&1)-(a&1))*t;sy+=(a>>1&1)+((b>>1&1)-(a>>1&1))*t;sz+=(a>>2)+((b>>2)-(a>>2))*t;n++}
  id[o0]=g.p.length/3;g.p.push(x0+(i+sx/n)*h,y0+(j+sy/n)*h,z0+(k+sz/n)*h)}
 const quad=(a,b,c,d,fl)=>{if(a<0||b<0||c<0||d<0)return;const P=g.p,l=(p,q)=>(P[p*3]-P[q*3])**2+(P[p*3+1]-P[q*3+1])**2+(P[p*3+2]-P[q*3+2])**2;if(fl)[b,d]=[d,b];l(a,c)<l(b,d)?g.i.push(a,b,c,a,c,d):g.i.push(a,b,d,b,c,d)};
 const X=1,Y=nx,Z=nx*ny;for(let k=0;k<nz-1;k++)for(let j=0;j<ny-1;j++)for(let i=0;i<nx-1;i++){const q=(k*ny+j)*nx+i,s=v[q]<0;if(j&&k&&s!==v[q+X]<0)quad(id[q],id[q-Y],id[q-Y-Z],id[q-Z],s);if(i&&k&&s!==v[q+Y]<0)quad(id[q],id[q-Z],id[q-X-Z],id[q-X],s);if(i&&j&&s!==v[q+Z]<0)quad(id[q],id[q-X],id[q-X-Y],id[q-Y],s)}
 const e=h*(o.e||.3);for(let i=0;i<g.p.length;i+=3){let x=g.p[i],y=g.p[i+1],z=g.p[i+2],a,b,c;for(let t=0;t<3;t++){a=f(x+e,y,z)-f(x-e,y,z);b=f(x,y+e,z)-f(x,y-e,z);c=f(x,y,z+e)-f(x,y,z-e);const l=hypot(a,b,c)||1;a/=l;b/=l;c/=l;if(t<2){const d=clamp(f(x,y,z),-h*.6,h*.6);x-=a*d;y-=b*d;z-=c*d}}
  g.p[i]=x;g.p[i+1]=y;g.p[i+2]=z;g.n.push(a,b,c);const w=o.ao||.045;g.a.push(clamp(.42+.58*(f(x+a*w,y+b*w,z+c*w)/w),.35,1)*(.8+.2*clamp(f(x+a*w*2.5,y+b*w*2.5,z+c*w*2.5)/(w*2.5))));g.u.push(x,y)}
 return g}
// parametric surface f(u,v,out). wrap closes it around u. th>0 gives cloth a second side and closed hems.
const _o=V(),_p=V(),_q=V(),_r=V(),_s=V();
function surf(f,nu,nv,o={}){const g=geo(),W=nu+1,at=(i,j)=>{if(o.wrap)i=((i%nu)+nu)%nu;f(i/nu,j/nv,_o);return _o},P=[];
 for(let j=0;j<=nv;j++)for(let i=0;i<=nu;i++)P.push(at(i,j).clone());
 let ul=0,vl;const N=P.map((p,k)=>{const j=k/W|0,i=k%W,a=o.wrap?P[j*W+(i+1)%nu]:P[j*W+min(nu,i+1)],b=o.wrap?P[j*W+(i-1+nu)%nu]:P[j*W+max(0,i-1)],c=P[min(nv,j+1)*W+i],d=P[max(0,j-1)*W+i];_p.subVectors(a,b);_q.subVectors(c,d);
  if(_p.lengthSq()<1e-12&&o.wrap){const m=j?j-1:1;_p.subVectors(P[m*W+(i+1)%nu],P[m*W+(i-1+nu)%nu])}const n=V().crossVectors(_p,_q).normalize();return n});if(o.out||o.flip){let k=o.flip?-1:0;if(o.out){const c=V(...o.out);P.forEach((p,i)=>{k+=_p.subVectors(p,c).dot(N[i])})}if(k<0)for(const n of N)n.negate()}
 const side=(s,off)=>{const b=g.p.length/3;for(let k=0;k<P.length;k++){const j=k/W|0,i=k%W,n=N[k],p=P[k];g.p.push(p.x+n.x*off,p.y+n.y*off,p.z+n.z*off);g.n.push(n.x*s,n.y*s,n.z*s);
   if(o.uv){const q=o.uv(i/nu,j/nv);g.u.push(q[0],q[1])}else{ul=i&&!(i===0)?ul+p.distanceTo(P[k-1]):0;vl=j?(vl0[i]+=p.distanceTo(P[k-W])):(vl0[i]=0);g.u.push(ul,vl)}}
  for(let j=0;j<(s<0&&o.iv||nv);j++)for(let i=0;i<nu;i++){const a=b+j*W+i,c=a+1,d=a+W,e=d+1;g.i.push(a,c,e,a,e,d)}return b};
 const vl0=[];const a=side(1,0);if(o.th){const b=side(-1,-o.th);g.inner=b;const edge=(ks,fl)=>{for(let t=0;t<ks.length-1;t++){const m=a+ks[t],n=a+ks[t+1],q=b+ks[t],r=b+ks[t+1];g.i.push(m,n,r,m,r,q)}};const R=[...Array(W).keys()],C=[...Array(nv+1).keys()];
  edge(R.map(i=>nv*W+i),0);edge(R,1);if(!o.wrap){edge(C.map(j=>j*W),0);edge(C.map(j=>j*W+nu),1)}}
 return g}
const cr=(pts,closed)=>new T.CatmullRomCurve3(pts.map(p=>p.isVector3?p:V(...p)),!!closed,'centripetal');
// swept tube. r = number or t=>radius, fl = flattening across, up = side hint
function tube(pts,r,o={}){const c=pts.getPoint?pts:pts.length===2?new T.LineCurve3(V(...pts[0]),V(...pts[1])):cr(pts,o.closed),n=o.seg||pts.length*3,m=o.ring||8,rf=typeof r==='function'?r:()=>r,fl=o.fl||1,g=geo();
 const tan=V(),bn=V(...(o.up||[0,1,0])),nr=V(),p=V();let len=0;const last=V();c.getTangentAt(0,tan);if(abs(bn.dot(tan))>.97)bn.set(tan.y,tan.z,tan.x);
 for(let j=0;j<=n;j++){const t=j/n;c.getPointAt(t,p);c.getTangentAt(t,tan);bn.addScaledVector(tan,-bn.dot(tan)).normalize();nr.crossVectors(bn,tan);if(j)len+=p.distanceTo(last);last.copy(p);const R=rf(t),tw=(o.tw||0)*t;
  const dr=(rf(min(1,t+.02))-rf(max(0,t-.02)))/(.04*(o.len||c.getLength()||1));
  for(let i=0;i<=m;i++){const a=i/m*TAU+tw,x=cos(a),y=sin(a);const q=o.rad?o.rad(i/m*TAU,t):1;g.p.push(p.x+(nr.x*x+bn.x*y*fl)*R*q,p.y+(nr.y*x+bn.y*y*fl)*R*q,p.z+(nr.z*x+bn.z*y*fl)*R*q);
   let ax=nr.x*x+bn.x*y/fl-tan.x*dr,ay=nr.y*x+bn.y*y/fl-tan.y*dr,az=nr.z*x+bn.z*y/fl-tan.z*dr;const l=hypot(ax,ay,az)||1;g.n.push(ax/l,ay/l,az/l);g.u.push(i/m*TAU*R,len)}}
 for(let j=0;j<n;j++)for(let i=0;i<m;i++){const a=j*(m+1)+i,b=a+1,d=a+m+1,e=d+1;g.i.push(a,e,b,a,d,e)}
 if(o.cap)for(const j of[0,n]){const b=g.p.length/3;c.getPointAt(j/n,p);c.getTangentAt(j/n,tan);const s=j?1:-1;g.p.push(p.x,p.y,p.z);g.n.push(tan.x*s,tan.y*s,tan.z*s);g.u.push(0,0);for(let i=0;i<=m;i++){const k=(j*(m+1)+i)*3;g.p.push(g.p[k],g.p[k+1],g.p[k+2]);g.n.push(tan.x*s,tan.y*s,tan.z*s);g.u.push(g.p[k]-p.x,g.p[k+1]-p.y+g.p[k+2]-p.z);if(i)j?g.i.push(b,b+i,b+i+1):g.i.push(b,b+i+1,b+i)}}
 return g}
// lathe around Y. prof = [[r,y],...]; sharp corners by repeating a point
function lathe(prof,m=20,o={}){const g=geo(),n=prof.length;let len=0;for(let j=0;j<n;j++){const[r,y]=prof[j],a=prof[max(0,j-1)],b=prof[min(n-1,j+1)];const same=(p,q)=>p[0]===q[0]&&p[1]===q[1];let da=[r-a[0],y-a[1]],db=[b[0]-r,b[1]-y];if(!j||same(a,prof[j]))da=db;if(j===n-1||same(b,prof[j]))db=da;let la=hypot(...da)||1,lb=hypot(...db)||1,tx=da[0]/la+db[0]/lb,ty=da[1]/la+db[1]/lb;const l=hypot(tx,ty)||1;tx/=l;ty/=l;if(j)len+=hypot(r-a[0],y-a[1]);
  for(let i=0;i<=m;i++){const t=i/m*TAU+(o.rot||0),c=sin(t),s=cos(t),w=o.wob?o.wob(t,y,r):1;g.p.push(c*r*w,y,s*r*w);g.n.push(ty*c,-tx,ty*s);g.u.push(t*max(r,.02),len)}}
 for(let j=0;j<n-1;j++)for(let i=0;i<m;i++){const a=j*(m+1)+i,b=a+1,d=a+m+1,e=d+1;g.i.push(a,b,e,a,e,d)}return g}
// bevelled box, uv in metres with v along the longest side so wood grain follows the plank
function box(w,h,d,r=min(w,h,d)*.12,seg=1){const g=geo(),H=[w/2,h/2,d/2],L=w>=h&&w>=d?0:h>=d?1:2;r=min(r,H[0],H[1],H[2]);const ax=(l)=>{const a=[-l,-l+r];for(let i=1;i<seg;i++)a.push(-l+r+(2*l-2*r)*i/seg);a.push(l-r,l);return a};
 for(let a=0;a<3;a++)for(const s of[-1,1]){const b=(a+1)%3,c=(a+2)%3,A=ax(H[b]),B=ax(H[c]),o=g.p.length/3;for(const y of B)for(const x of A){const q=[0,0,0];q[a]=s*H[a];q[b]=x;q[c]=y;const n=[0,0,0];let l=0;const e=[0,0,0];for(let k=0;k<3;k++){e[k]=clamp(q[k],-H[k]+r,H[k]-r);n[k]=q[k]-e[k];l+=n[k]*n[k]}l=sqrt(l)||1;for(let k=0;k<3;k++){n[k]/=l;q[k]=e[k]+n[k]*r}
   g.p.push(...q);g.n.push(...n);const v=L===a?(b===((a+1)%3)?q[c]:0):q[L],ot=L===a?q[b]:q[3-a-L];g.u.push(ot+H[a]*3.7*s,v)}
  const M=A.length;for(let j=0;j<B.length-1;j++)for(let i=0;i<M-1;i++){const p=o+j*M+i,q=p+1,t=p+M,z=t+1;s>0?g.i.push(p,q,z,p,z,t):g.i.push(p,z,q,p,t,z)}}
 return g}
const ball=(r,w=14,h=10)=>{const p=[];for(let i=0;i<=h;i++)p.push([max(1e-5,sin(i/h*PI)*r),-cos(i/h*PI)*r]);const g=lathe(p,w);return g};
const cyl=(r0,r1,h,m=16,b=min(r0,r1)*.15)=>lathe([[1e-5,0],[r0-b,0],[r0-b,0],[r0-b*.3,b*.3],[r0,b],[r1,h-b],[r1-b*.3,h-b*.3],[r1-b,h],[r1-b,h],[1e-5,h]],m);
const torus=(R,r,m=20,k=8,arc=TAU)=>{const g=tube(new (class extends T.Curve{getPoint(t,o=V()){return o.set(cos(t*arc)*R,sin(t*arc)*R,0)}})(),r,{seg:m,ring:k,up:[0,0,1],len:arc*R});return g};
const spiral=(R,L,w,h,n=2.5)=>tube(new (class extends T.Curve{getPoint(t,o=V()){const r=lerp(R,.12*R,t);return o.set(cos(t*n*TAU)*r,sin(t*n*TAU)*r,0)}})(),w,{seg:20,ring:4,up:[0,0,1],fl:h});
// transforms
const _m=new T.Matrix4(),_e=new T.Euler(),_qa=new T.Quaternion(),_sc=V(),_m3=new T.Matrix3();
function mt(g,m){_m3.getNormalMatrix(m);const fl=m.determinant()<0;for(let i=0;i<g.p.length;i+=3){_p.fromArray(g.p,i).applyMatrix4(m).toArray(g.p,i);_p.fromArray(g.n,i).applyMatrix3(_m3).normalize().toArray(g.n,i)}if(fl)for(let i=0;i<g.i.length;i+=3){const t=g.i[i+1];g.i[i+1]=g.i[i+2];g.i[i+2]=t}return g}
const at=(g,x=0,y=0,z=0,rx=0,ry=0,rz=0,s=1)=>mt(g,_m.compose(_q.set(x,y,z),_qa.setFromEuler(_e.set(rx,ry,rz,'YXZ')),Array.isArray(s)?_sc.set(...s):_sc.setScalar(s)));
const cp=g=>({p:g.p.slice(),n:g.n.slice(),u:g.u.slice(),i:g.i.slice(),a:g.a&&g.a.slice(),inner:g.inner});
const mir=g=>mt(cp(g),_m.makeScale(-1,1,1));
const cat=(...gs)=>{const o=geo();o.a=[];for(const g of gs){const b=o.p.length/3;for(const x of g.p)o.p.push(x);for(const x of g.n)o.n.push(x);for(const x of g.u)o.u.push(x);for(const x of g.i)o.i.push(x+b);for(let k=0;k<g.p.length/3;k++)o.a.push(g.a?g.a[k]:1)}return o};
const place=(g,a,b)=>{const d=V().subVectors(b,a),l=d.length();return mt(g,_m.compose(a,_qa.setFromUnitVectors(V(0,1,0),d.normalize()),_sc.set(1,1,1)))};// Y axis laid from a to b
const rod=(a,b,r0,r1=r0,m=8,cap=1)=>{a=V(...a);b=V(...b);const h=a.distanceTo(b);return place(lathe(cap?[[1e-5,0],[r0,0],[r0,0],[r1,h],[r1,h],[1e-5,h]]:[[r0,0],[r1,h]],m),a,b)};
// push a point along -dir until it meets the field, for laying panels, straps and stitches on a sculpt
const march=(f,x,y,z,dx,dy,dz,o,off=0)=>{for(let i=0;i<40;i++){const d=f(x,y,z)-off;if(d<.0004)break;x+=dx*d*.8;y+=dy*d*.8;z+=dz*d*.8}return o.set(x,y,z)};
const girdle=(f,y,off,w,th,n=20)=>{const P=[],o=V();for(let i=0;i<n;i++){const a=i/n*TAU,s=sin(a),k=cos(a);march(f,s*.6,y,k*.6,-s,0,-k,o,off);P.push(o.toArray())}return tube(P,w,{closed:1,seg:n+6,ring:6,fl:th/w,up:[1,0,0]})};
// running stitches along a curve
const stitch=(pts,n,r=.0022,duty=.55,closed)=>{const c=cr(pts,closed),g=[],a=V(),b=V(),N=V();for(let i=0;i<n;i++){c.getPointAt((i+.5-duty/2)/n,a);c.getPointAt((i+.5+duty/2)/n,b);const k=tube([a.toArray(),b.toArray()],t=>r*(.3+.7*sin(PI*clamp(t,.04,.96))),{seg:2,ring:4});g.push(k)}return cat(...g)};

// ───────────────────────── colour and surface presets
const _c=new T.Color(),cc_={};const C=h=>Array.isArray(h)?h:(cc_[h]||(_c.set(h),cc_[h]=[_c.r,_c.g,_c.b]));
const mixc=(a,b,t)=>{a=C(a);b=C(b);t=clamp(t);return[lerp(a[0],b[0],t),lerp(a[1],b[1],t),lerp(a[2],b[2],t)]};
const M={ // k layer, s tiles per metre (minus = follow the part's own uv), r rough, m metal, sh sheen, cc gloss coat, e glow, b relief, v mottling
 skin:c=>({c,k:0,s:14,r:.55,sh:.32,cc:.03,b:.5,v:.03}),cloth:(c,s=11)=>({c,k:1,s,r:.92,sh:.55,b:1,v:.1}),knit:(c,s=9)=>({c,k:2,s,r:.95,sh:.6,b:1.1,v:.08}),wool:(c,s=8)=>({c,k:6,s,r:.95,sh:.7,b:1.2,v:.12}),
 quilt:(c=[1,1,1],s=10)=>({c,k:11,s,r:.93,sh:.5,b:1,v:.08}),felt:(c,s=8)=>({c,k:6,s,r:.96,sh:.8,b:1,v:.08}),leather:(c,s=5)=>({c,k:3,s,r:.62,sh:.05,cc:.08,b:.9,v:.18}),rubber:c=>({c,k:0,s:6,r:.42,cc:.55,b:.35,v:.05}),wood:(c,s=-3)=>({c,k:4,s,r:.72,b:1.1,v:.16}),
 brass:(c=0xc8913f)=>({c,k:5,s:7,r:.32,m:1,b:.8,v:.12}),iron:(c=0x5d6066)=>({c,k:5,s:7,r:.5,m:1,b:1,v:.15}),paint:c=>({c,k:5,s:6,r:.42,m:.25,cc:.35,b:.6,v:.14}),hair:(c,s=-14)=>({c,k:8,s,r:.55,sh:.35,b:1.3,v:.1}),
 stone:(c,s=1.6)=>({c,k:7,s,r:.93,b:1.4,v:.25}),bark:(c,s=-1.6)=>({c,k:10,s,r:.95,b:1.3,v:.2}),straw:(c,s=-4)=>({c,k:9,s,r:.95,b:1.5,v:.2}),plain:(c,r=.6)=>({c,k:0,s:9,r,b:.5,v:.05}),glow:(c,e=3)=>({c,k:0,s:9,r:.5,e,b:0,v:0}),gloss:(c,r=.2)=>({c,k:0,s:9,r,cc:1,b:.15,v:.02}),paper:c=>({c,k:6,s:6,r:.9,b:.35,v:.04})};

// ───────────────────────── rig and mesh assembly
class Rig{constructor(d,A=null){this.n=[];this.ix={};this.par=[];this.bp=[];this.tail=[];for(const k in d){const[p,x,y,z,tx,ty,tz]=d[k];this.ix[k]=this.n.length;this.n.push(k);this.par.push(p==null?-1:this.ix[p]);this.bp.push(V(x,y,z));this.tail.push(tx===undefined?null:V(tx,ty,tz))}
  for(let i=0;i<this.n.length;i++)if(!this.tail[i]){const c=this.par.indexOf(i);this.tail[i]=c<0?this.bp[i].clone():this.bp[c].clone()}}
 make(){const b=this.n.map(k=>{const o=new T.Bone();o.name=k;return o}),inv=[];let root;b.forEach((o,i)=>{const p=this.par[i];o.position.copy(this.bp[i]);if(p>=0){o.position.sub(this.bp[p]);b[p].add(o)}else root=o;inv.push(new T.Matrix4().makeTranslation(-this.bp[i].x,-this.bp[i].y,-this.bp[i].z))});return{b,root,sk:new T.Skeleton(b,inv)}}}
// weights by distance to a set of bone segments
const near=(rig,names,pw=4,eps=.012)=>{const S=names.map(k=>{const i=rig.ix[k];return[i,rig.bp[i],rig.tail[i]]});return(x,y,z,o)=>{for(const[i,a,b]of S){const dx=b.x-a.x,dy=b.y-a.y,dz=b.z-a.z,l=dx*dx+dy*dy+dz*dz,t=l<1e-9?0:clamp(((x-a.x)*dx+(y-a.y)*dy+(z-a.z)*dz)/l),d=hypot(x-a.x-dx*t,y-a.y-dy*t,z-a.z-dz*t)+eps;o.push(i,1/d**pw)}}};
class Build{constructor(rig){this.rig=rig;this.P=[];this.N=[];this.Uv=[];this.Cc=[];this.Mm=[];this.Xx=[];this.Si=[];this.Sw=[];this.Ff=[];this.I=[]}
 // w: bone name, or (x,y,z,out)=>{out.push(index,weight,...)}; fur: (x,y,z,nx,ny,nz)=>[combx,comby,combz,length]
 add(g,s,w,fur){if(window.TL)TL.push([new Error().stack.split("\n")[2].match(/:(\d+):\d+/)[1],g.i.length/3]);/*TL*/const b=this.P.length/3,n=g.p.length/3,fc=typeof s.c==='function'?s.c:null,c0=fc?null:C(s.c),v=s.v||0,bi=typeof w==='string'?this.rig.ix[w]:0,sh=s.sh||0,cc=s.cc||0,e=s.e||0,bm=s.b===undefined?1:s.b;if(typeof w==='string'&&bi===undefined)throw Error('bone '+w);const o=[];
  for(let i=0;i<n;i++){const x=g.p[i*3],y=g.p[i*3+1],z=g.p[i*3+2],nx=g.n[i*3],ny=g.n[i*3+1],nz=g.n[i*3+2];let c=fc?C(fc(x,y,z,nx,ny,nz,i,g)):c0,k=g.a?g.a[i]:1;if(v)k*=1+v*(noise(x*17+z*9+3,y*17-z*7)+.5*noise(x*51+z*33,y*47+7));if(s.in&&g.inner!==undefined&&i>=g.inner){c=C(s.in);k*=.72}
   this.P.push(x,y,z);this.N.push(nx,ny,nz);this.Uv.push(g.u[i*2],g.u[i*2+1]);this.Cc.push(c[0]*k,c[1]*(k<1?k*.985+.015*k:k),c[2]*k);this.Mm.push(s.r,s.m||0,s.k||0,s.s||9);this.Xx.push(sh,cc,e,bm);
   if(this.rig){if(typeof w==='function'){o.length=0;w(x,y,z,o);while(o.length>8){let mi=1;for(let q=3;q<o.length;q+=2)if(o[q]<o[mi])mi=q;o.splice(mi-1,2)}let t=0;for(let q=1;q<o.length;q+=2)t+=o[q];for(let q=0;q<8;q+=2){this.Si.push(q<o.length?o[q]:0);this.Sw.push(q<o.length?o[q+1]/t:0)}}else{this.Si.push(bi,0,0,0);this.Sw.push(1,0,0,0)}}
   if(fur){const f=fur(x,y,z,nx,ny,nz);this.Ff.push(...f)}else this.Ff.push(0,0,0,0)}
  const p=g.p,q=g.n;for(let t=0;t<g.i.length;t+=3){const a=g.i[t],d=g.i[t+1],e=g.i[t+2],ux=p[d*3]-p[a*3],uy=p[d*3+1]-p[a*3+1],uz=p[d*3+2]-p[a*3+2],vx=p[e*3]-p[a*3],vy=p[e*3+1]-p[a*3+1],vz=p[e*3+2]-p[a*3+2];
   const c0=uy*vz-uz*vy,c1=uz*vx-ux*vz,c2=ux*vy-uy*vx;if(c0*c0+c1*c1+c2*c2<1e-17)continue;const k=(uy*vz-uz*vy)*(q[a*3]+q[d*3]+q[e*3])+(uz*vx-ux*vz)*(q[a*3+1]+q[d*3+1]+q[e*3+1])+(ux*vy-uy*vx)*(q[a*3+2]+q[d*3+2]+q[e*3+2]);k<0?this.I.push(a+b,e+b,d+b):this.I.push(a+b,d+b,e+b)}if(fur)this.furry=true;return this}
 warp(f){const P=this.P;for(let i=0;i<P.length;i+=3){f(_p.set(P[i],P[i+1],P[i+2]));P[i]=_p.x;P[i+1]=_p.y;P[i+2]=_p.z}if(this.rig){this.rig.bp.forEach(f);this.rig.tail.forEach(f)}return this}
 get tris(){return this.I.length/3}
 done(){const g=new T.BufferGeometry(),f=(k,a,n,Ty=Float32Array)=>g.setAttribute(k,new T.BufferAttribute(new Ty(a),n)),nv=this.P.length/3;f('position',this.P,3);f('normal',this.N,3);f('uv',this.Uv,2);f('color',this.Cc,3);f('aM',this.Mm,4);f('aX',this.Xx,4);if(this.rig){f('skinIndex',this.Si,4,Uint16Array);f('skinWeight',this.Sw,4)}g.setIndex(new T.BufferAttribute(nv>65535?new Uint32Array(this.I):new Uint16Array(this.I),1));g.computeBoundingSphere();
  if(this.furry){const q=new T.InstancedBufferGeometry();q.instanceCount=SH;for(const k of['position','normal','uv','color','skinIndex','skinWeight'])q.setAttribute(k,g.attributes[k]);q.setAttribute('aF',new T.BufferAttribute(new Float32Array(this.Ff),4));const id=[];for(let i=0;i<this.I.length;i+=3)if(this.Ff[this.I[i]*4+3]>.0007||this.Ff[this.I[i+1]*4+3]>.0007||this.Ff[this.I[i+2]*4+3]>.0007)id.push(this.I[i],this.I[i+1],this.I[i+2]);q.setIndex(id);q.boundingSphere=g.boundingSphere;g.userData.fur=q}
  g.userData.tris=this.tris;return g}}
const cache={},memo=(k,f)=>cache[k]||(cache[k]=f());
function skinned(root,rig,g,mat,H){const r=rig.make(),m=new T.SkinnedMesh(g,mat);m.add(r.root);m.bind(r.sk,new T.Matrix4());m.boundingSphere=new T.Sphere(V(0,H*.5,0),H*1.6);m.castShadow=m.receiveShadow=true;root.add(m);
 if(g.userData.fur){const f=new T.SkinnedMesh(g.userData.fur,furMat());f.bind(r.sk,new T.Matrix4());f.boundingSphere=m.boundingSphere;f.receiveShadow=true;f.castShadow=false;f.renderOrder=1;root.add(f);r.fur=f}
 r.mesh=m;return r}
const mesh=(g,mat=ub(),sh=true)=>{const m=new T.Mesh(g,mat);m.castShadow=m.receiveShadow=sh;return m};

// ───────────────────────── posing helpers: forward pass for the spine, analytic two-bone reach for arms and legs. Nothing here allocates.
const tA=V(),tB=V(),tC=V(),tD_=V(),tE=V(),tN=V(),tX=V(),tY=V(),tZ=V(),mB=new T.Matrix4(),qA=new T.Quaternion(),qB=new T.Quaternion(),qC=new T.Quaternion(),eA=new T.Euler(0,0,0,'YXZ');
class Body{constructor(rig,r){this.rig=rig;this.b=r.b;this.Q=r.b.map(()=>new T.Quaternion());this.W=r.b.map((b,i)=>rig.bp[i].clone());this.off=r.b.map(b=>b.position.clone());this.limbs={}}
 i(k){return this.rig.ix[k]}
 rot(i,x,y,z){this.b[i].quaternion.setFromEuler(eA.set(x,y,z,'YXZ'))}
 fk(i){const p=this.rig.par[i],b=this.b[i];if(p<0){this.Q[i].copy(b.quaternion);this.W[i].copy(b.position)}else{this.Q[i].multiplyQuaternions(this.Q[p],b.quaternion);this.W[i].copy(b.position).applyQuaternion(this.Q[p]).add(this.W[p])}}
 limb(k,u,l,e,pole){const R=this.rig,A=R.bp[u=R.ix[u]],B=R.bp[l=R.ix[l]],D=R.bp[e=R.ix[e]],bas=(a,b)=>{const y=V().subVectors(b,a).normalize(),ln=V().subVectors(D,A).normalize(),x=V().crossVectors(ln,pole).normalize();x.addScaledVector(y,-x.dot(y)).normalize();const z=V().crossVectors(x,y);return new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z)).invert()};
  return this.limbs[k]={u,l,e,a:A.distanceTo(B),b:B.distanceTo(D),q0:bas(A,B),q1:bas(B,D),d:V().subVectors(D,B).normalize()}}
 // reach: wrist or ankle to t (body space), bend toward pole, end bone to world rotation qe
 reach(L,t,pole,qe,twist=0){const{u,l,e,a,b}=L,pu=this.rig.par[u];tA.copy(this.b[u].position).applyQuaternion(this.Q[pu]).add(this.W[pu]);tB.subVectors(t,tA);let d=tB.length();const D=clamp(d,abs(a-b)+.004,(a+b)*.9985);tB.multiplyScalar(1/(d||1));
  tC.copy(pole).addScaledVector(tB,-pole.dot(tB));if(tC.lengthSq()<1e-8)tC.set(tB.y,tB.z,tB.x);tC.normalize();const ca=clamp((a*a+D*D-b*b)/(2*a*D),-1,1),sa=sqrt(1-ca*ca);tE.copy(tA).addScaledVector(tB,a*ca).addScaledVector(tC,a*sa);tN.copy(tA).addScaledVector(tB,D);tX.crossVectors(tB,tC).normalize();
  tY.subVectors(tE,tA).normalize();tZ.crossVectors(tX,tY);this.Q[u].setFromRotationMatrix(mB.makeBasis(tX,tY,tZ)).multiply(L.q0);tY.subVectors(tN,tE).normalize();tZ.crossVectors(tX,tY);this.Q[l].setFromRotationMatrix(mB.makeBasis(tX,tY,tZ)).multiply(L.q1);
  if(qe){if(twist){// share the hand's roll with the forearm so wrists never wring
    qA.copy(this.Q[l]).invert().multiply(qe);const tw=2*Math.atan2(qA.x*L.d.x+qA.y*L.d.y+qA.z*L.d.z,qA.w);const h=Math.atan2(sin(tw),cos(tw))*.5*twist;qB.setFromAxisAngle(L.d,h);this.Q[l].multiply(qB)}this.Q[e].copy(qe)}else this.Q[e].copy(this.Q[l]);
  this.W[l].copy(tE);this.W[e].copy(tN);
  this.b[u].quaternion.copy(qA.copy(this.Q[pu]).invert()).multiply(this.Q[u]);this.b[l].quaternion.copy(qA.copy(this.Q[u]).invert()).multiply(this.Q[l]);this.b[e].quaternion.copy(qA.copy(this.Q[l]).invert()).multiply(this.Q[e])}}

// ───────────────────────── people: shared skeleton, face, hands and animation; each person adds their own body, clothes and hair
const SQ=Math.SQRT1_2,SD=[['R',-1],['L',1]];
function humanRig(c){const d={body:[null,0,0,0],hips:['body',0,c.hipY,0],spine:['hips',0,c.spineY,0],chest:['spine',0,c.chestY,0],neck:['chest',0,c.neckY,c.neckZ||0],head:['neck',0,c.headY,c.neckZ||0,0,c.hc[1],c.hc[2]]};const[hx,hy,hz]=c.hc,e=c.eye,m=c.mouth;
 d.lipL=['head',0,hy+m.y,hz+m.z];d.lipU=['head',0,hy+m.y,hz+m.z];
 for(const[k,s]of SD){d['sm'+k]=['head',s*m.w,hy+m.y,hz+m.z];d['ey'+k]=['head',s*e.x,hy+e.y,hz+e.z];d['ul'+k]=['head',s*e.x,hy+e.y,hz+e.z];d['ll'+k]=['head',s*e.x,hy+e.y,hz+e.z];d['br'+k]=['head',s*e.x,hy+e.y+e.r*1.5,hz+e.z+e.r];
  const a=c.ua*SQ,b=(c.ua+c.fa)*SQ,h=c.hand*SQ;d['ua'+k]=['chest',s*c.shX,c.shY,c.shZ||0];d['fa'+k]=['ua'+k,s*(c.shX+a),c.shY-a,c.shZ||0];d['ha'+k]=['fa'+k,s*(c.shX+b),c.shY-b,c.shZ||0,s*(c.shX+b+h*.5),c.shY-b-h*.5,c.shZ||0];
  const q=(z,t,pl)=>{const w=[s*(c.shX+b),c.shY-b,c.shZ||0];return[w[0]+(s*SQ*z-s*SQ*pl)*c.hand,w[1]+(-SQ*z-SQ*pl)*c.hand,w[2]+t*c.hand]};
  d['f1'+k]=['ha'+k,...q(.5,0,.02)];d['f2'+k]=['f1'+k,...q(.72,0,.03)];d['tm'+k]=['ha'+k,...q(.18,.17,.05)];
  d['th'+k]=['hips',s*c.hipX,c.hipY,0];d['sh'+k]=['th'+k,s*(c.kneeX||c.hipX),c.kneeY,c.kneeZ||0];d['ft'+k]=['sh'+k,s*(c.ankX||c.hipX),c.ankY,c.ankZ];d['to'+k]=['ft'+k,s*(c.ankX||c.hipX),c.ankY*.35,c.ankZ+c.foot*.52,s*(c.ankX||c.hipX),c.ankY*.35,c.ankZ+c.foot*.8]}
 return new Rig({...d,...c.bones})}
const grad=(F,x,y,z,o,e=.002)=>o.set(F(x+e,y,z)-F(x-e,y,z),F(x,y+e,z)-F(x,y-e,z),F(x,y,z+e)-F(x,y,z-e)).normalize();
// lip, smile and head weights shared by the face skin, the lips and the mouth lining, so they always move together
function mouthW(rig,c){const{y,w}=c.mouth,my=c.hc[1]+y,ix=rig.ix,cv=c.mouth.curve;return(x,py,z,o,t)=>{const u=clamp(abs(x)/w),pr=sqrt(1-u*u),yc=my+cv*u*u;let wl,wu;if(t===undefined){const dy=(yc-py)/(w*1.25),f=pr*exp(-dy*dy)*smooth(c.hc[2],c.hc[2]+.04*c.H,z);wl=py<yc?f:0;wu=py<yc?0:f}else{wl=pr*t;wu=pr*(1-t)}
  const sg=(s)=>.85*exp(-((x-s*w)**2+(py-yc)**2)/(w*w*.75))*(z>c.hc[2]?1:0);const a=sg(-1),b=sg(1),k=wl+wu+a+b;o.push(ix.lipL,wl,ix.lipU,wu,ix.smR,a,ix.smL,b);if(k<1)o.push(ix.head,1-k)}}
// glossy eyeballs with shader-drawn irises, real rotating lids and lash lines (people, pups and toys)
function eyes(B,e,hy,hz,lash,lc,lr,lm=M.skin){
 for(const[k,s]of SD){const ex=s*e.x,ey=hy+e.y,ez=hz+e.z,r=e.r,yo=s*(e.out||.1);
  const b=ball(r,16,10);b.u=[];const cy=cos(yo),sy=sin(yo);for(let i=0;i<b.n.length;i+=3){const x=b.n[i]*cy-b.n[i+2]*sy,z=b.n[i]*sy+b.n[i+2]*cy,l=hypot(x,b.n[i+1])||1e-6,q=z>0?l:2-l;b.u.push(x/l*q/(e.iris||1),b.n[i+1]/l*q/(e.iris||1))}
  B.add(at(b,ex,ey,ez),{c:e.c,k:K.eye,s:1,r:.12,cc:1,b:0},'ey'+k);
  const lid=(e0,e1,R)=>{const g=surf((u,v,o)=>{const be=(u*2-1)*1.5,a=lerp(e0,e1,v);o.set(ex+sin(be)*R,ey+cos(be)*sin(a)*R,ez+cos(be)*cos(a)*R)},10,4,{out:[ex,ey,ez]});return at(g)};
  const op=e.lid||.62,lo=e.low||.62;B.add(lid(op,2.3,r*1.075),lm(lc),'ul'+k);B.add(lid(-lo,-2.2,r*1.06),lm(lc),'ll'+k);
  const rim=(a,R,q)=>tube([...Array(11).keys()].map(i=>{const be=(i/10*2-1)*1.12;return[ex+sin(be)*R,ey+cos(be)*sin(a)*R,ez+cos(be)*cos(a)*R]}),t=>q*(.35+.65*sin(PI*clamp(t,.03,.97))),{seg:10,ring:5});
  B.add(rim(op-.02,r*1.09,r*(e.lash||.07)),M.plain(lash||0x1d120d,.5),'ul'+k);B.add(rim(-lo+.02,r*1.05,r*.05),lm(lr),'ll'+k);
 }}
function face(B,c,F){const rig=B.rig,[hx,hy,hz]=c.hc,e=c.eye,m=c.mouth,sk=C(c.skin),lip=C(c.lip),mw=mouthW(rig,c),my=hy+m.y,o=V(),n=V(),H=c.H;
 const bl=C(c.blush),fcol=(x,y,z)=>{const k=exp(-((abs(x)-c.cheek[0])**2+(y-hy-c.cheek[1])**2)/(c.cheek[2]**2))*(z>hz?1:0),ns=exp(-(x*x+(y-hy-c.nose[0])**2+(z-hz-c.nose[1])**2)/(c.nose[2]**2));return mixc(sk,bl,(k*.62+ns*.5)*(c.blushK||1))};c.fcol=fcol;
 const sm0=c.sm||M.skin,g=sdf(F,[-c.hw,c.headY-c.H*.03,hz-c.hd,c.hw,hy+c.hh,hz+c.hd+.03*H],c.res*1.08,{ao:c.hw*.24});
 B.add(g,sm0(fcol),(x,y,z,o)=>{const nk=smooth(c.headY+.05*H,c.headY-.01*H,y)*(z<hz+c.hd*.5?1:.2);mw(x,y,z,o);if(nk>.01){for(let i=1;i<o.length;i+=2)o[i]*=1-nk;o.push(rig.ix.neck,nk)}});
 const sm=c.sm||M.skin;eyes(B,e,hy,hz,c.lash,mixc(sk,bl,.28),mixc(sk,bl,.38),sm);
 for(const[k,s]of SD){const ex=s*e.x,ey=hy+e.y;
  const bw=c.brow,P=[];for(let i=0;i<=6;i++){const t=i/6;march(F,ex+s*lerp(-bw.in,bw.out,t),ey+bw.y+bw.arch*sin(PI*(t*.85+.05))-bw.drop*t,hz+c.hd*1.5,0,0,-1,o,bw.r*.45);P.push(o.toArray())}
  B.add(tube(P,t=>bw.r*(bw.shape?bw.shape(t):Math.pow(sin(PI*clamp(t*.86+.1)),.6)),{seg:10,ring:6,fl:.8}),bw.m||M.hair(bw.c||c.hair),'br'+k)}
 // mouth: lining rows start folded flat between the lips and open with them
 const yc=u=>my+m.curve*u*u,nu=14,ts=[0,.05,.05,.30,.30,.6,.6,1],mg=geo(),cs=[],tt=[],mz=hz+c.hd*1.6;for(const[j,t]of ts.entries())for(let i=0;i<=nu;i++){const u=i/nu*2-1,x=u*m.w;march(F,x,yc(u),mz,0,0,-1,o,.0014*H);grad(F,o.x,o.y,o.z,n);mg.p.push(x,o.y,o.z);mg.n.push(n.x,n.y,n.z);mg.u.push(0,0);const q=j>>1;cs.push(q===1&&abs(u)<.8?[.86,.82,.74]:q===3&&abs(u)<.72?mixc(0x8e2f33,0xc4595a,t):[.075,.012,.012]);tt.push(t)}
 for(let j=0;j<ts.length-1;j+=1)for(let i=0;i<nu;i++){const a=j*(nu+1)+i,b=a+1,d=a+nu+1,f=d+1;mg.i.push(a,d,f,a,f,b)}
 // give the flat rows a hair of height while computing facing, handled by normals in add()
 let vi=0;{const p=mg.p;for(let k=0;k<p.length;k+=3)p[k+1]-=tt[k/3]*.0004}
 B.add(mg,{c:(x,y,z,a,b,d,i)=>cs[i],k:0,s:9,r:.35,cc:.4,b:0},(x,y,z,o)=>mw(x,y,z,o,tt[vi++]));
 for(const[t,dy,rr]of[[0,.35,m.lipU||1],[1,-.45,m.lipL||1.25]]){const P=[];for(let i=0;i<=10;i++){const u=(i/10*2-1)*1.03;march(F,u*m.w,yc(clamp(abs(u)))+dy*m.r*rr*sqrt(max(0,1-u*u)),mz,0,0,-1,o,m.r*.12);P.push(o.toArray())}
  B.add(tube(P,q=>m.r*rr*(.22+.78*Math.pow(sin(PI*clamp(q,.02,.98)),.7))*(t===0?1-.18*exp(-((q-.5)**2)/.004):1),{seg:14,ring:6,up:[0,0,1]}),{...sm(lip),r:.4,cc:.25},(x,y,z,o)=>mw(x,y,z,o,t))}}
// bigger heads read better at a distance: scale everything above the collar about the neck and keep the numbers the animation uses in step
function headUp(B,c,k,y0,y1){const pz=c.neckZ||0,h0=c.headY,f=p=>{const s=1+(k-1)*smooth(y0,y1,p.y);if(s>1){p.x*=s;p.z=pz+(p.z-pz)*s;p.y=h0+(p.y-h0)*s}return p};B.warp(f);const h=f(V(...c.hc)),L=c.ua+c.fa;c.hc=[0,h.y,h.z];c.eye.r*=k;c.mouth.w*=k;c.H=c.H+(k-1)*(c.H-h0);c.mr=[(h.y+c.mouth.y*k-c.shY)/L,(h.z+c.mouth.z*k)/L]}
// a hand in its own frame: fingers +Z, thumb +Y, palm +X (right hand)
function handGeo(ch,res){const fr=.058*ch,Y=[.155,.05,-.055,-.15],Ln=[.36,.41,.385,.31];const f=(x,y,z)=>{let d=smin(sEll(x,y,z,0,0,.31,.115*ch,.215,.27),sCap(x,y,z,0,0,-.12,0,0,.15,.125*ch,.13*ch),.1);
  for(let i=0;i<4;i++){const w=i===3?.88:1,l=Ln[i],y0=Y[i]*(.92+.08*ch);d=smin(d,smin(sCap(x,y,z,0,y0,.46,.02,y0*1.05,.5+l*.5,fr*1.06*w,fr*w),sCap(x,y,z,.02,y0*1.05,.5+l*.5,.085,y0*1.02,.5+l*.96,fr*w,fr*.86*w),.02),.035)}
  return smin(d,smin(sCap(x,y,z,.03,.12,.13,.075,.27,.30,.085*ch,.072*ch),sCap(x,y,z,.075,.27,.30,.10,.315,.47,.07*ch,.058*ch),.03),.07)};
 return sdf(f,[-.24,-.34,-.27,.32,.46,1.03],res||.052,{ao:.09})}
function hands(B,c,style){const g=handGeo(c.chub||1,c.handRes);const b=(c.ua+c.fa)*SQ;const m=new T.Matrix4().makeBasis(V(SQ,-SQ,0),V(0,0,1),V(-SQ,-SQ,0)).scale(V(c.hand,c.hand,c.hand)).setPosition(-(c.shX+b),c.shY-b,c.shZ||0);const lz=g.p.filter((_,i)=>i%3===2),ly=g.p.filter((_,i)=>i%3===1);mt(g,m);const L=mir(g);
 for(const[k,G]of[['R',g],['L',L]]){let i=0;const ix=B.rig.ix;B.add(G,style||{...M.skin(c.skin),s:22},(x,y,z,o)=>{const lx=lz[i],yy=ly[i];i++;const a=smooth(.42,.58,lx),b=smooth(.64,.80,lx),t=smooth(.17,.27,yy-(lx-.2)*.12)*(lx<.62?1:0)*smooth(.02,.2,lx);if(t>.01)o.push(ix['tm'+k],t);const r=1-t;o.push(ix['ha'+k],r*(1-a),ix['f1'+k],r*a*(1-b),ix['f2'+k],r*b)})}}
const sleeve=(c,k,r0,r1,r2,o={})=>{const s=k==='R'?-1:1,z0=c.shZ||0,sx=s*c.shX,a=c.ua*SQ,b=(c.ua+c.fa*(o.len||.97))*SQ,ex=s*(c.shX+a),ey=c.shY-a,wx=s*(c.shX+b),wy=c.shY-b,q=(c.ua+c.fa);const f=(x,y,z)=>{let d=smin(sCap(x,y,z,sx,c.shY,z0,ex,ey,z0,r0,r1),sCap(x,y,z,ex,ey,z0,wx,wy,z0,r1,r2),r1*.5);const t=((x-sx)*s*SQ-(y-c.shY)*SQ)/q,ph=(x*s+y)*SQ/q;d-=(o.fold||.05)*r1*(sin(t*46+ph*9+sin(z*40/q*.2)*2)*.6+sin(t*27-ph*14+1)*.5)*exp(-(((t-.52)/.2)**2))+(o.fold||.05)*r1*.6*sin(t*60)*smooth(.72,.95,t);return d};
 const m=r0*1.3,g=sdf(f,[min(sx,wx)-m,wy-m,z0-m,max(sx,wx)+m,c.shY+m,z0+m],o.res||r1*.56,{ao:r1*.8});return g};
const cuff=(c,k,r,w,h)=>{const s=k==='R'?-1:1,d=(c.ua+c.fa*(h||.95))*SQ;return mt(torus(r,w,12,6),new T.Matrix4().compose(V(s*(c.shX+d),c.shY-d,c.shZ||0),new T.Quaternion().setFromUnitVectors(V(0,0,1),V(s*SQ,-SQ,0)),V(1,1,1)))};

// pose channels
const AO=18,LO=AO+24,CH=LO+18;// per arm: x y z pitch yaw roll elbow(3) curl thumb ; per leg: x y z pitch yaw knee(3) toe
const POSES=['sit','eat','drink','sleep','pray','read','pet','cheer','hold'];
const vT=V(),vP=V(),vG=V(),vE=V(),vS=V(),qT=new T.Quaternion(),qG=new T.Quaternion(),qH=new T.Quaternion(),qR=new T.Quaternion(),mI=new T.Matrix4(),mJ=new T.Matrix4(),v1=V(),v2=V(),v3=V();
const w0=()=>1+Math.random()*3.5;
class Person{
 constructor(id,c,rig,g,mat){this.c=c;this.id=id;const root=this.root=new T.Group();root.name=id;this.height=c.H;const r=skinned(root,rig,g,mat||ub(),c.H);this.r=r;this.mesh=r.mesh;const B=this.B=new Body(rig,r),ix=rig.ix;this.ix=ix;this.LL=c.hipY-c.ankY;this.L=c.ua+c.fa;
  for(const[k,s]of SD){B.limb('a'+k,'ua'+k,'fa'+k,'ha'+k,V(s*.3,-.2,-1));B.limb('l'+k,'th'+k,'sh'+k,'ft'+k,V(0,0,1))}
  this.arms=SD.map(([k,s],i)=>{const q0=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(V(SQ,s<0?-SQ:SQ,0),V(0,0,1),V(s*SQ,-SQ,0))),g=V(s<0?.15:-.15,.03,.44).multiplyScalar(c.hand);const h=new T.Object3D();h.quaternion.copy(q0);h.position.copy(g).applyQuaternion(q0);r.b[ix['ha'+k]].add(h);return{k,s,o:AO+i*12,l:B.limbs['a'+k],q0i:q0.clone().invert(),g,h,ha:ix['ha'+k],f1:ix['f1'+k],f2:ix['f2'+k],tm:ix['tm'+k],P:V(),Q:new T.Quaternion()}});
  this.legs=SD.map(([k,s],i)=>({k,s,o:LO+i*9,l:B.limbs['l'+k],th:ix['th'+k],to:ix['to'+k]}));
  this.hand=this.arms[0].h;this.handL=this.arms[1].h;this.head=new T.Object3D();this.head.position.set(0,c.hc[1]-c.headY,c.hc[2]);r.b[ix.head].add(this.head);this.back=new T.Object3D();this.back.position.set(0,c.shY-c.chestY-.05*c.H,-(c.backZ||.1));r.b[ix.chest].add(this.back);this.bodyB=r.b[ix.body];
  this.P=new Float32Array(CH);this.w={};for(const k of POSES)this.w[k]=0;Object.assign(this.w,{crouch:0,swim:0,glide:0,aim:0,ride:0,air:0,two:0,arm:0,talk:0,happy:0,seat:0});this.t=Math.random()*20;this.ph=0;this.sp=0;this.vy=0;this.blink=w0();this.bl=0;this.mo=0;this.sm=.25;this.gx=this.gy=this.gt=0;this.lk=0;this.ly=this.lp=0;this.food=null;this.pg=-1;this.landT=9;this.wasAir=0;this.nod=0;this.springs=[]}
 S(i,v,w){const P=this.P;P[i]+=(v-P[i])*w}
 // a: 0 right 1 left. x is outward from the centre line, all in arm lengths from the shoulder line; rot is pitch(+down) yaw(+outward) roll
 arm(a,x,y,z,p,yw,r,w,ex=.35,ey=-.6,ez=-1,cu=.35){const o=AO+a*12,S=this.P;const f=(i,v)=>{S[o+i]+=(v-S[o+i])*w};f(0,x);f(1,y);f(2,z);f(3,p);f(4,yw);f(5,r);f(6,ex);f(7,ey);f(8,ez);f(9,cu);f(10,cu*.6)}
 leg(a,x,y,z,p,yw,w,kx=.12,ky=.1,kz=1){const o=LO+a*9,S=this.P;const f=(i,v)=>{S[o+i]+=(v-S[o+i])*w};f(0,x);f(1,y);f(2,z);f(3,p);f(4,yw);f(5,kx);f(6,ky);f(7,kz)}
 setFood(g){if(this.food&&this.food.parent===this.hand)this.hand.remove(this.food);this.food=g||null;if(g){const h=g.userData.hold||{};const s=(h.s||1)*(this.c.H<1.2?.62:.85);g.scale.setScalar(s);g.position.set(-.012*this.c.H,-(h.y===undefined?.07:h.y)*s,(h.z||0)*s);g.rotation.set(h.rx||0,h.ry||0,h.rz||0);this.hand.add(g)}}
 turnPage(){if(this.pg<0||this.pg>.9)this.pg=0}
 update(dt,s={}){dt=min(dt,.1);const c=this.c,P=this.P,W=this.w,B=this.B,b=this.r.b,ix=this.ix,L=this.L,LL=this.LL,t=this.t+=dt,kid=c.kid?1:0,sx=c.shX/L,cx=0;const S=this.S;
  // state weights
  const d=(k,v,r=9)=>{W[k]=damp(W[k],v?+v:0,r,dt)};const pose=s.pose&&s.pose!=='null'?s.pose:s.sit>.5?'sit':null;for(let i=0;i<POSES.length;i++){const k=POSES[i];d(k,k===pose?1:0,7)}
  d('crouch',s.crouch);d('swim',s.swim);d('glide',s.glide,10);d('aim',s.aim,14);d('ride',s.ride);d('air',s.grounded===false&&!s.swim&&!s.glide&&!s.ride?1:0,12);d('two',s.support?s.twoHand:0,10);d('talk',s.talk,14);d('happy',s.happy,5);d('seat',s.seat||0,8);
  let armed=s.armed;if(armed===undefined){armed=0;const ch=this.hand.children;for(let i=0;i<ch.length;i++)if(ch[i]!==this.food&&ch[i].visible&&!ch[i].userData.lantern)armed=1}d('arm',armed,10);
  const sp=this.sp=damp(this.sp,abs(s.speed||0),11,dt);this.vy=damp(this.vy,s.vy||0,12,dt);if(this.wasAir&&s.grounded!==false)this.landT=0;this.wasAir=s.grounded===false;this.landT+=dt;const land=exp(-this.landT*9)*sin(min(1,this.landT*9)*PI*.5+.4)*(this.landT<.7?1:0);
  // ── locomotion
  const rf=smooth(c.walk,c.run,sp),mv=smooth(.03,c.walk*.45,sp)*(1-W.air*.85),fast=smooth(c.run*.95,c.run*1.5,sp),Cl=LL*(1.75+1.0*min(1.6,sp/c.walk)*(1-rf*.15)+rf*1.5),fr=min(sp/Cl,c.maxF);this.ph=(this.ph+fr*dt)%1;const ph=this.ph,st=lerp(.62,.38,rf)-W.crouch*rf*.1,A=min(Cl*st*.5/LL,.62+.12*rf)*(fr>0?1:0),mid=st*.5,c1=cos(TAU*(ph-mid)),s1=cos(TAU*ph),c2=cos(TAU*2*(ph-mid));
  const br=sin(t*(kid?2.3:1.7)),sway=sin(t*.63)+.5*sin(t*1.13+1),lk1=noise(t*.23,3.1),lk2=noise(t*.21,9.7),wad=c.waddle*mv,idle=1-mv;
  P.fill(0);
  P[7]=-.02+lerp(.018*c2,-.055*c2-.02,rf)*mv-.012*mv+br*.003;P[6]=-wad*.34*c1+idle*.022*sway;P[11]=wad*c1+idle*.018*sway;P[10]=s1*(.13+.12*rf+kid*.08)*mv;P[9]=(.05+.13*rf+.05*fast)*mv;P[8]=0;
  P[12]=.02+br*.012+.04*rf*mv+c.stoop;P[13]=-P[10]*.6;P[14]=-P[11]*.75;P[15]=br*.018;P[16]=-P[10]*.85;P[17]=-P[11]*.35+sin(TAU*ph*2)*.01*mv;
  let np=-P[9]*.9-P[12]*.6-.03,nw=idle*(lk1*.55)*(1-W.talk*.6),nr=idle*(lk2*.10)-P[11]*.35+wad*.35*c1;np+=idle*lk2*.10-c2*.03*mv*rf;
  if(c.limp){const l=c.limp*mv;P[7]-=.028*l*smooth(.2,1,c1);P[11]+=.05*l*c1}
  for(let a=0;a<2;a++){const sd=a?1:-1,pp=(ph+(a?.5:0))%1,sc=c.limp&&a===0?1-.28*c.limp:1;let z,y=0,p;
   if(pp<st){const q=pp/st;z=A*(1-2*q);p=lerp(-.22*(1-rf),0,smooth(0,.22,q))+smooth(.62,1,q)*(.55+.25*rf);y=smooth(.66,1,q)*(.10+.05*rf)}
   else{const q=(pp-st)/(1-st),e=q*q*(3-2*q);z=lerp(-A,A,e);const lf=(.14+kid*.05+.26*rf)*sc;y=lf*Math.pow(sin(PI*Math.pow(q,.8)),1.2)+(.10+.05*rf)*(1-smooth(0,.45,q));p=lerp(.55+.45*rf,-.24*(1-rf)+.05*rf,smooth(0,.85,q))}
   this.leg(a,c.stance+.02*idle-(.05*rf-wad*.25)*mv,y*mv,(z*sc-.02*rf)*mv+idle*(a?.05:-.04),p*mv,c.toeOut+kid*.05,1,c.kneeOut);
   const sw=-sd*s1;// opposite arm to leg: right (sd -1) goes back when right foot leads
   const am=-(a?-1:1)*s1*mv*(.30+.36*rf);
   this.arm(a,sx+c.armOut+kid*.16*mv+.04*rf,-(kid?1.0:.965+.40*c.hand/L)+kid*.10*mv+.30*rf*mv-.02*br*idle,.07+am+.10*rf*mv,1.42-am*.9-.75*rf*mv,.05+kid*.25*mv,-.12*(1-kid),1,.35+kid*.4,-.4,-1,.42)}
  if(kid&&fast>.01){const f=fast*(1-W.arm)*(1-W.crouch)*mv;for(let a=0;a<2;a++){const q=sin(TAU*ph*2+a*2.4)*.10,q2=cos(TAU*ph+a*PI)*.12;this.arm(a,sx+.46+q*.5,.62+q,.05+q2,-1.25+q,.35,0,f,1,-.2,-.35,.08)}np-=.10*f}
  if(this.staffPose){const v=(!pose||pose==='pet'||pose==='hold')&&s.staff!==false&&!(s.seat>.1&&s.sit>.5)?1:0;this.staffW=damp(this.staffW===undefined?1:this.staffW,v,6,dt);this.staffPose(this.staffW)}
  if(this.id==='mom'&&idle>.01){const w=idle*smooth(-.1,.35,noise(t*.12,4.4)+.25)*(1-W.talk*.3)*(1-W.arm);this.arm(0,c.shX/L+.10,-.72,.02,.2,1.75,.25,w,1.3,.1,-.55,.45);P[6]-=.02*w;P[11]+=.03*w}
  // talking hands
  const tk=W.talk*idle*(1-W.arm);if(tk>.01&&!pose){const g1=noise(t*.9,1),g2=noise(t*.8,5);this.arm(1,sx+.18+.15*g1,-.42+.16*g2,.52+.1*g1,-.1+.5*g2,.25,.9+.4*g1,tk*.75*(c.talkHand===0?0:1),.6,-1,-.5,.18);np+=.05*sin(t*5.2)*W.talk;nr+=.07*g1*W.talk;nw+=.12*g2*W.talk}
  if(W.happy>.01&&!pose){const q=abs(sin(t*6.5));P[7]+=.05*q*W.happy*idle;nr+=.10*sin(t*6.5)*W.happy*idle}
  if(this.staffPose)W.staffArm=0;
  // carrying something heavy: low ready across the body, or a tool held up at the side
  if(W.arm>.01){const w=W.arm*(1-W.two),bb=.03*c2*mv;this.arm(0,sx+.20,-.62+bb,.42,-.30+am0(ph)*.12*mv,.18,-.05,w,.7,-.6,-.7,1)}
  if(W.two>.01){const bb=.035*c2*mv,ws=.05*s1*mv;this.arm(0,sx*.75+ws,-.56+bb,.40,.30-.55*rf*mv,-.62+.1*rf,.12,W.two,1,-.35,-.55,1);P[16]-=.10*W.two}
  // ── crouch
  if(W.crouch>.01){const w=W.crouch;P[7]-=.30*w;P[9]+=.28*w;P[12]+=.26*w;P[15]+=.14*w;np-=.62*w;P[8]-=.10*w;const o0=LO+1;P[o0]*=1-.35*w;P[o0+9]*=1-.35*w;for(let a=0;a<2;a++){P[LO+a*9]+=.10*w;P[LO+a*9+5]+=.25*w;if(W.arm<.5)this.arm(a,sx+.20,-.62,.45+(a?1:-1)*s1*.18*mv,.55,.05,-.3,w*(1-W.arm),.9,-.4,-.5,.3)}}
  // ── in the air
  if(W.air>.01){const w=W.air,up=smooth(-3,4,this.vy),fl=sin(t*13)*.07*(1-up);this.leg(0,.05,.34-.14*up,.30-.1*up,.35,.1,w);this.leg(1,.05,.10+.10*up,-.26,.75,.1,w);const wa=w*(1-W.arm);for(let a=0;a<2;a++)this.arm(a,sx+.62,lerp(.38,-.02,up)+fl*(a?1:-1),.12+.1*up,lerp(-.75,.35,up),.5,0,wa,1,-.2,-.5,.05);P[12]+=(.16*up-.06)*w;np-=.10*w;P[9]+=.08*w}
  if(land>.001){P[7]-=.20*land;P[9]+=.18*land;np-=.10*land;for(let a=0;a<2;a++)P[AO+a*12+1]-=.05*land}
  // ── seated on the ground, on a bench, or astride
  const seat=W.seat,sit=W.sit,rd=W.read;
  if(sit+rd>.01){const ch=smooth(.12,.32,seat),g=(c.butt+seat-c.hipY)/LL;for(const[w,cr]of[[sit,0],[rd,1]]){if(w<.01)continue;S.call(this,7,g+br*.002,w);S.call(this,8,-.02,w);S.call(this,6,0,w);S.call(this,9,cr?-.12:-.16*(1-ch),w);S.call(this,10,0,w);S.call(this,11,0,w);S.call(this,12,cr?.20:.14,w);S.call(this,15,cr?.12:.04+br*.02,w);S.call(this,13,0,w);S.call(this,14,0,w);S.call(this,17,.03*sin(t*.8),w);
    for(let a=0;a<2;a++){const sd=a?1:-1,wg=sin(t*2.2+a*1.7)*.10*kid*(1-ch);
     if(cr&&ch<.99)this.leg(a,-.20-.05*a,(c.butt*.55-c.ankY)/LL+.02,.36+.10*a,.35,.9,w,1.5,.15,.75);else if(!ch||ch<.99)this.leg(a,.10+kid*.06,(c.butt*.62-c.ankY)/LL+.03,kid?.86:.80,-1.05+wg,.18+wg,w,.25,1,.35);
     if(ch>.01)this.leg(a,.04+kid*.02,kid?max(0,(c.butt+seat-c.hipY*.9)/LL):0,c.thighL/LL+.05,kid*.5,.12,w*ch,.12,.6,1);
     if(!cr)this.arm(a,kid?sx+.16:.40,kid?-.86:-.80,kid?.42:.60,.95-.4*(1-kid),.1,-.2-.9*(1-kid),w*(1-W.arm),1,-.3,-.5,.22)}}np=lerp(np,.10*rd+idle*lk2*.1+.02,sit+rd);nw=lerp(nw,lk1*.4,sit)}
  if(W.ride>.01){const w=W.ride,bob=sin(t*5.2+sp)*.02*smooth(.2,3,sp)+.05*abs(sin(TAU*ph))*rf;S.call(this,7,(c.butt-c.hipY)/LL+bob,w);S.call(this,6,0,w);S.call(this,8,0,w);S.call(this,9,.10+.14*rf+sin(t*5.2)*.03*mv,w);S.call(this,10,0,w);S.call(this,11,0,w);S.call(this,12,.05,w);S.call(this,13,0,w);S.call(this,14,0,w);for(let a=0;a<2;a++){this.leg(a,.62,(c.butt-.52*LL-c.ankY)/LL+bob*.5,.34,.15,.35,w,1.3,.6,.8);this.arm(a,.24,-.52+bob,.66,.25,-.15,.25,w*(1-W.arm*(1-a*(1-W.two))),1,-.5,-.4,.85)}np=lerp(np,-.12*rf+lk2*.08,w)}
  // ── one-hand actions
  if(W.eat+W.drink>.01){const we=W.eat,wd=W.drink,q=(t*.42)%1,m=smooth(.05,.28,q)*smooth(.72,.5,q),h=c.mr;const bowl=this.food?.userData.bowl;
   if(we>.01){this.arm(0,lerp(.30,bowl?.12:.10,m),lerp(-.40,h[0]-(bowl?.18:.10),m),lerp(.62,h[1]+(bowl?.16:.13),m),lerp(.05,bowl?-.35:-.30,m),-.25,.1,we,1,-.75,-.2,.85);if(bowl||kid)this.arm(1,lerp(.34,.16,m)+(bowl?.05:.02),lerp(-.42,h[0]-.20,m),lerp(.62,h[1]+.16,m),lerp(.05,-.3,m),-.35,.35,we*(1-W.arm),1,-.75,-.2,.6);np+=lerp(.10,-.06,m)*we;this.chew=we*(1-m)}
   if(wd>.01){this.arm(0,lerp(.30,.08,m),lerp(-.40,h[0]-.12,m),lerp(.62,h[1]+.17,m),lerp(.05,-.85,m),-.2,.05,wd,1,-.6,-.2,.85);if(kid)this.arm(1,lerp(.40,.16,m),lerp(-.42,h[0]-.16,m),lerp(.6,h[1]+.17,m),lerp(.05,-.8,m),-.35,.2,wd*(1-W.arm),1,-.6,-.2,.6);np+=lerp(.04,-.34,m)*wd;this.chew=0}this.sip=m*wd}else{this.chew=0;this.sip=0}
  if(W.pet>.01){const w=W.pet,q=sin(t*3.1);this.arm(0,sx*.6+.05,-.34+.06*q,1.02,.45-.18*q,-.1,-1.45,w,.6,-.6,-.4,.12);P[9]+=.24*w;P[12]+=.20*w;P[7]-=.07*w;P[8]-=.08*w;np-=.16*w;nr+=.10*w}
  if(W.hold>.01){const w=W.hold;this.arm(0,sx+.12+kid*.22,.50+kid*.12+.02*br,.62,-.45,0,0,w,.8,-.7,-.3,1);np-=.16*w;P[12]-=.05*w;P[15]-=.05*w;if(kid&&!W.arm)this.arm(1,sx+.35,-.6,.1,1,.2,0,w*.6,1,-.4,-.5,.2)}
  if(W.cheer>.01){const w=W.cheer,j=abs(sin(t*5.4)),j2=sin(t*10.8);for(let a=0;a<2;a++)this.arm(a,sx+.34+kid*.20+.05*j2,.84+.08*j,.10,-1.45,.25,0,w,1,0,-.3,a?.05:.05+.9*W.arm);P[7]+=(.16*j-.09)*w;P[14]+=.06*j2*w;np-=.20*w;P[12]-=.06*w;for(let a=0;a<2;a++){P[LO+a*9+1]+=max(0,j-.35)*.20*w;P[LO+a*9+3]+=max(0,j-.3)*.8*w}}
  // ── kneeling prayer: knees on the ground, back straight, hands folded, head bowed
  if(W.pray>.01){const w=W.pray,hy=c.kneeR+(c.hipY-c.kneeY)*(kid?.80:.90),shin=c.kneeY-c.ankY;S.call(this,6,0,w);S.call(this,7,(hy-c.hipY)/LL+br*.002,w);S.call(this,8,-.13,w);S.call(this,9,.03,w);S.call(this,10,0,w);S.call(this,11,0,w);S.call(this,12,.05+br*.01,w);S.call(this,13,0,w);S.call(this,14,0,w);S.call(this,15,.07,w);S.call(this,16,0,w);S.call(this,17,0,w);
   for(let a=0;a<2;a++){this.leg(a,.03+kid*.05,(c.foot*.60-c.ankY)/LL,-(shin*.98)/LL-(kid?.06:.08),1.12,.05,w,.10,-.25,1);this.arm(a,c.prayX/L,-.34+br*.006,c.prayZ,-1.02,-.05,-.16,w,1,-.75,-.25,.10)}np=lerp(np,.52+br*.01,w);nw*=1-w;nr*=1-w}
  if(rd>.01){const bw=c.bookW;for(let a=0;a<2;a++)this.arm(a,(bw*.92)/L,c.bookY,c.bookZ,.30,-.55,-1.05,rd*(a===0&&this.pg>=0?1-sin(PI*clamp(this.pg))*.0:1),1,-.6,-.4,.32);np=lerp(np,.40+.02*br,rd);nw=lerp(nw,sin(t*.9)*.10,rd);
   if(this.pg>=0&&this.pg<1){const q=smooth(0,1,this.pg),k=sin(PI*q)*rd;const hx=lerp(bw*.8,-bw*.7,q);this.arm(0,hx/L,c.bookY+.10*sin(PI*q),c.bookZ-.02,.5,-.25,-.7,k,1,-.5,-.4,.35)}}
  // ── whole-body states
  let bx=0,by=0,bz=0,bp=0,bw_=0,brr=0;const H=c.H;
  if(W.sleep>.01){const w=W.sleep,sb=sin(t*1.25);S.call(this,7,0,w);S.call(this,6,0,w);S.call(this,9,.16,w);S.call(this,10,0,w);S.call(this,11,0,w);S.call(this,12,.16+sb*.02,w);S.call(this,15,.14+sb*.03,w);S.call(this,13,0,w);S.call(this,14,0,w);S.call(this,16,0,w);S.call(this,17,0,w);for(let a=0;a<2;a++){this.leg(a,-.06,.24+.10*a,.34+.05*a,.5,.05,w,.05,.2,1);this.arm(a,a?.16:.04,.10,.56+.06*a,-.9,-.3,a?-.7:-.9,w,.7,-1,.1,.25)}brr=PI*.49*w;by=c.side*w;bx=c.hipY*.95*w;np=lerp(np,.24,w);nw*=1-w;nr=lerp(nr,-.16,w)}
  if(W.swim>.01){const w=W.swim,q=t*(3.6+min(sp,4)*1.3);S.call(this,7,-.01,w);S.call(this,6,0,w);S.call(this,9,.03*sin(q*2),w);S.call(this,10,.10*sin(q),w);S.call(this,11,.12*sin(q),w);S.call(this,12,-.08,w);S.call(this,15,-.12,w);S.call(this,13,-.10*sin(q),w);for(let a=0;a<2;a++){const g=q+a*PI,k=sin(g*2.);this.arm(a,sx+.08+.14*max(0,sin(g)),.30-.42*max(0,-cos(g))+.05,.62+.42*cos(g)-.2,.15+.9*max(0,-cos(g)),.1,-1.2,w*(1-W.arm*(a?W.two:1)),1,-.3,-.8,.08);this.leg(a,.04,.12+.05*k,.16*k,1.2+.25*k,.08,w,.35,0,1)}np=lerp(np,-.72,w);const th=1.12*w;bp+=th;const pv=.60*H;by+=(pv-cos(th)*pv)+.02*sin(t*2.3)*w;bz-=sin(th)*pv}
  if(W.glide>.01){const w=W.glide,q=sin(t*1.7);for(let a=0;a<2;a++){this.arm(a,.55,1.0,.16,-1.35,0,0,w,1,-.2,-.6,1);this.leg(a,.06,.12+.05*sin(t*2.6+a*2),-.20+.06*sin(t*2.1+a*2.4),.95,.1,w,.2,0,1)}S.call(this,9,.16,w);S.call(this,12,.06,w);S.call(this,7,-.05,w);np=lerp(np,-.34,w);bp+=.20*w;brr+=.05*q*w}
  const rl=clamp(s.roll||0);if(rl>0&&rl<1){const w=min(1,sin(PI*rl)*2.2);S.call(this,7,-.36,w);S.call(this,9,.55,w);S.call(this,12,.55,w);S.call(this,15,.45,w);np=lerp(np,.75,w);for(let a=0;a<2;a++){this.leg(a,.08,-.02,.32,.35,.1,w,.4,.2,1);this.arm(a,sx+.10,-.70,.62,.6,-.2,-.6,w,1,-.3,-.4,.6)}const th=TAU*smooth(0,1,rl),pv=.36*H;bp+=th;by+=pv-cos(th)*pv-.05*H*w+.21*H*exp(-(((rl-.27)/.13)**2));bz-=sin(th)*pv}
  // ── tool swing: wind up over the shoulder, whip down across, settle
  const sg=clamp(s.swing||0);if(sg>0&&sg<1){const wu=smooth(0,.28,sg)*(1-smooth(.30,.50,sg)),hit=smooth(.30,.50,sg),out=1-smooth(.68,1,sg),w=min(1,smooth(0,.12,sg))*out;const u=lerp(lerp(0,1,wu),0,hit);this.arm(0,lerp(sx+.22,-.10,hit),lerp(lerp(-.3,.62,smooth(0,.28,sg)),-.72,hit),lerp(lerp(.35,-.02,smooth(0,.28,sg)),.80,hit),lerp(lerp(-.3,-2.15,smooth(0,.28,sg)),.62,hit),lerp(.15,-.35,hit),lerp(0,-.25,hit),w,1,-.1,-.5,1);const yw=lerp(-.55*smooth(0,.28,sg),.60,hit);P[16]+=yw*.7*w;P[13]+=yw*.4*w;P[10]+=yw*.3*w;P[12]+=lerp(-.16,.32,hit)*w;P[7]-=.10*hit*w;nw-=yw*.9*w}
  // ── aiming: side-on stance, chest follows the pitch
  const am=W.aim,pt=clamp(s.pitch||0,-1.2,1.2);if(am>.01){P[10]-=.22*am;P[13]-=.16*am;P[16]-=.24*am;nw+=.62*am;P[12]-=pt*.28*am-.05*am;P[15]-=pt*.30*am;np-=pt*.35*am-.05*am;nr-=.07*am;const i2=am*idle*(1-W.ride)*(1-W.crouch*.5);this.leg(0,.10,0,-.17,.0,.45,i2,.4);this.leg(1,.04,0,.16,0,.0,i2,.1);P[7]-=.05*i2}
  const rel=clamp(s.reload||0),rk=rel>0&&rel<1?smooth(0,.15,rel)*smooth(1,.85,rel):0;
  // look target
  let ly=0,lp=0;if(s.look){mI.copy(this.root.matrixWorld).invert();v1.copy(s.look).applyMatrix4(mI);v1.y-=c.hc[1];ly=clamp(Math.atan2(v1.x,v1.z),-1.15,1.15);lp=clamp(-Math.atan2(v1.y,hypot(v1.x,v1.z)),-.7,.7);this.lk=damp(this.lk,1,6,dt)}else this.lk=damp(this.lk,0,5,dt);this.ly=damp(this.ly,ly,7,dt);this.lp=damp(this.lp,lp,7,dt);const lw=this.lk*(1-W.pray)*(1-rd)*(1-W.sleep)*(1-am);nw=lerp(nw,this.ly*.8,lw);np=lerp(np,this.lp*.75-P[9]*.6,lw);
  if(s.nod)np+=.16*sin(t*8)*s.nod;
  // ── write the spine
  B.rot(ix.body,bp,bw_,brr);b[ix.body].position.set(bx,by,bz);B.fk(ix.body);const hb=B.off[ix.hips];b[ix.hips].position.set(hb.x+P[6]*LL,hb.y+P[7]*LL,hb.z+P[8]*LL);B.rot(ix.hips,P[9],P[10],P[11]);B.fk(ix.hips);B.rot(ix.spine,P[12],P[13],P[14]);B.fk(ix.spine);B.rot(ix.chest,P[15],P[16],P[17]);b[ix.chest].position.y=B.off[ix.chest].y*(1+.012*br);B.fk(ix.chest);
  B.rot(ix.neck,np*.4,nw*.35,nr*.4);B.fk(ix.neck);B.rot(ix.head,np*.6,nw*.65,nr*.6);B.fk(ix.head);
  // ── arms: positions ride on the chest, the aim pose is anchored to the right shoulder and the look pitch
  const qc=B.Q[ix.chest],wc=B.W[ix.chest];vS.set(0,c.shY-c.chestY,c.shZ||0);
  for(let a=0;a<2;a++){const M_=this.arms[a],o=M_.o,sd=M_.s;vT.set(sd*P[o]*L,P[o+1]*L,P[o+2]*L).add(vS).applyQuaternion(qc).add(wc);qT.setFromEuler(eA.set(P[o+3],sd*P[o+4],sd*P[o+5],'YXZ')).premultiply(qc);vP.set(sd*P[o+6],P[o+7],P[o+8]).applyQuaternion(qc);let cu=P[o+9];
   if(a===0){if(am>.01){tA.copy(b[M_.l.u].position).applyQuaternion(qc).add(wc);qG.copy(B.Q[ix.body]).multiply(qR.setFromEuler(eA.set(-pt+rk*.32,-rk*.15,.02+rk*.45,'YXZ')));v1.set(c.aimO[0]*L,c.aimO[1]*L-rk*.16*L,c.aimO[2]*L).applyQuaternion(qG).add(tA);vT.lerp(v1,am);qT.slerp(qG,am);v2.set(-1,-.75,-.25);vP.lerp(v2,am);cu=lerp(cu,1,am)}
    else if(rk>.01){qT.multiply(qR.setFromEuler(eA.set(-.25*rk,0,.5*rk,'YXZ')))}
    M_.P.copy(vT);M_.Q.copy(qT)}
   else{const sup=s.support,sw=sup?max(am,W.two)*(1-W.eat)*(1-W.drink):am*.9;if(sw>.01){const R=this.arms[0];
     if(sup){mJ.identity();let n=sup,g=0;while(n&&n!==this.hand&&g++<8){mJ.premultiply(mI.compose(n.position,n.quaternion,n.scale));n=n.parent}v1.setFromMatrixPosition(mJ)}else v1.set(0,.01,.26*H);
     if(rk>.01){const q=sin(rel*TAU*1.5);v1.z=lerp(v1.z,v1.z*(.35+.35*abs(q)),rk);v1.y+=(-.03-.05*max(0,q))*rk*H}
     v1.applyQuaternion(R.Q).add(R.P);qG.copy(R.Q).multiply(qR.setFromEuler(eA.set(0,-.15,-1.45,'YXZ')));vT.lerp(v1,sw);qT.slerp(qG,sw);v2.set(.9,-1,-.1).applyQuaternion(B.Q[ix.body]);vP.lerp(v2,sw);cu=lerp(cu,.62,sw)}
    M_.P.copy(vT);M_.Q.copy(qT)}
   v3.copy(M_.g).applyQuaternion(qT);vT.sub(v3);qH.copy(qT).multiply(M_.q0i);B.reach(M_.l,vT,vP,qH,1);
   const g=sd*cu;B.rot(M_.f1,0,0,-g*1.25);B.rot(M_.f2,0,0,-g*1.5);B.rot(M_.tm,-.30*cu,sd*.15*cu,-g*.55)}
  // ── legs
  const qb=B.Q[ix.body];for(let a=0;a<2;a++){const G=this.legs[a],o=G.o,sd=G.s;vT.set(sd*(c.hipX+P[o]*LL),c.ankY+P[o+1]*LL,c.ankZ+P[o+2]*LL).applyQuaternion(qb).add(B.W[ix.body]);qT.setFromEuler(eA.set(P[o+3],sd*P[o+4],0,'YXZ')).premultiply(qb);vP.set(sd*P[o+5],P[o+6],P[o+7]).applyQuaternion(qb);B.reach(G.l,vT,vP,qT,.6);const hp=P[o+3];B.rot(G.to,-clamp(hp,0,.9)*(P[o+1]<.2?.7:.1)*(1-W.swim)*(1-W.sleep),0,0)}
  // ── face
  this.blink-=dt;if(this.blink<0){this.bl=1;this.blink=Math.random()<.18?.22:w0()}this.bl=max(0,this.bl-dt*6.5);let cl=1-abs(this.bl*2-1);cl=this.bl>0?smooth(0,.8,cl):0;cl=max(cl,W.sleep,W.pray*.98,.10*rd,.5*(this.sip||0));const ha=max(W.happy*.8,W.cheer);
  this.gt-=dt;if(this.gt<0){this.gt=.5+Math.random()*2.2;this.gx=(Math.random()-.5)*.5;this.gy=(Math.random()-.5)*.22}const gx=lerp(this.gx*(1-am),clamp(ly-this.ly*.8,-.4,.4),lw),gy=lerp(this.gy*(1-am)+rd*.20,clamp(lp-this.lp*.75,-.3,.3),lw);
  for(const[k,s]of SD){const e=ix['ey'+k],q=b[e];q.rotation.x=damp(q.rotation.x,gy,24,dt);q.rotation.y=damp(q.rotation.y,gx,24,dt);b[ix['ul'+k]].rotation.x=cl*c.lidU+.10*ha-.06*W.air+q.rotation.x*.45;b[ix['ll'+k]].rotation.x=-cl*c.lidL-.30*ha-.12*(this.sm-.25)}
  const sy=W.talk*(.30+.70*abs(sin(t*9.3+sin(t*3.7)*1.5)))*(.55+.45*noise(t*3.1,2)+.25);let mo=max(sy*.8,.62*W.cheer,.45*W.happy,.10*W.sleep*(1+sin(t*1.25)),(this.chew||0)*.26*(1+sin(t*13)),.35*(s.roll>0&&s.roll<1?1:0),kid*.42*fast*mv,.18*W.air,.26*(this.sip||0));this.mo=damp(this.mo,mo,22,dt);const oo=W.talk*(.5+.5*sin(t*4.3)),sm=this.sm=damp(this.sm,.25+.75*ha+kid*.35*fast+.15*W.pet+.12*W.hold-.2*W.pray-.12*am,8,dt),mw=c.mouth.w;
  b[ix.lipL].position.y=B.off[ix.lipL].y-this.mo*mw*1.05;b[ix.lipL].position.z=B.off[ix.lipL].z-this.mo*mw*.18;b[ix.lipU].position.y=B.off[ix.lipU].y+this.mo*mw*.16;
  for(const[k,sd]of SD){const q=b[ix['sm'+k]],of=B.off[ix['sm'+k]];q.position.set(of.x+sd*mw*(.18*sm-.30*oo*this.mo-.12*(this.chew||0)*abs(sin(t*6.5))),of.y+mw*(.42*(sm-.25)-.25*this.mo*.6),of.z-mw*.12*sm);const w=b[ix['br'+k]],wo=B.off[ix['br'+k]],q2=.5*W.talk*noise(t*1.3,7)+.6*ha+.5*W.air+.35*kid*fast-.35*W.pray-.45*am+.2*W.hold;w.position.y=wo.y+c.eye.r*.32*q2;w.rotation.z=-sd*(.16*(W.pray+.5*W.sleep)-.20*am)}
  this.post&&this.post(dt,s,t)}
}
const am0=p=>sin(TAU*p);
// damped springs for anything that dangles
class Spring{constructor(k=90,d=9){this.k=k;this.d=d;this.x=0;this.v=0}to(t,dt){let n=dt>.02?Math.ceil(dt/.0167):1;const h=dt/n;while(n--){this.v+=((t-this.x)*this.k-this.v*this.d)*h;this.x+=this.v*h}return this.x}}

// ───────────────────────── Wren
const WREN={kid:1,H:1,hipY:.335,hipX:.052,kneeY:.195,kneeX:.058,kneeZ:.006,ankY:.060,ankX:.061,ankZ:-.010,foot:.125,spineY:.395,chestY:.470,neckY:.600,neckZ:-.004,headY:.646,hc:[0,.792,.008],hw:.165,hh:.165,hd:.165,res:.0175,
 shX:.090,shY:.566,shZ:0,ua:.122,fa:.114,hand:.076,chub:1.22,handRes:.092,backZ:.13,
 eye:{x:.0535,y:-.006,z:.0925,r:.0365,c:0x7a4a1e,out:.13,lid:.72,low:.66,lash:.085,iris:1.06},lidU:.98,lidL:.36,mouth:{y:-.079,w:.034,z:.125,curve:.0075,r:.0042,lipU:.9,lipL:1.25},brow:{in:.022,out:.034,y:.050,arch:.010,drop:.007,r:.0062},
 skin:0xc98a5e,blush:0xcf5b41,lip:0xb4543f,cheek:[.078,-.050,.040],nose:[-.040,.148,.020],hair:0x2c1a10,
 walk:1.5,run:3.2,maxF:3.5,waddle:.13,stoop:.02,stance:.02,toeOut:.16,kneeOut:.14,armOut:.36,butt:.085,kneeR:.05,thighL:.14,prayX:-.003,prayZ:.66,bookW:.088,bookY:-.60,bookZ:.86,aimO:[.12,-.10,.86],mr:[.64,.70],side:.135,
 bones:{pack:['chest',0,.52,-.12],lant:['pack',-.098,.475,-.165,-.098,.40,-.165],cpL:['chest',.07,.55,-.075],cpC:['chest',0,.55,-.085],cpR:['chest',-.07,.55,-.075],cqL:['cpL',.085,.44,-.115],cqC:['cpC',0,.44,-.125],cqR:['cpR',-.085,.44,-.115],cfL:['chest',.055,.55,.06],cfR:['chest',-.055,.55,.06],hood:['head',0,.90,-.08]}};
function wrenGeo(){const c=WREN,rig=humanRig(c),B=new Build(rig),[hx,hy,hz]=c.hc,o=V(),n=V();
 const GREEN=0x55652f,GREEND=0x3a4620,LIN=0xd9c79a,MUST=0xc98d22,RED=0xb8241c,CREAM=0xe2d3b0,FELT=0xe07b28,TAN=0x8a5a2c;
 const F=(x,y,z)=>{const X=x-hx,Y=y-hy,Z=z-hz,ax=abs(X);let d=sEll(X,Y,Z,0,.022,-.010,.133,.134,.134);d=smin(d,sEll(ax,Y,Z,.056,-.052,.056,.066,.058,.064),.06);d=smin(d,sEll(X,Y,Z,0,-.100,.066,.050,.034,.046),.05);
  d=smax(d,-sEll(ax,Y,Z,.0535,-.004,.150,.040,.034,.036),.035);d=smin(d,sEll(X,Y,Z,0,-.040,.138,.0185,.0155,.0165),.018);d=smin(d,sEll(X,Y,Z,0,-.077,.108,.040,.022,.028),.03);d=smin(d,sCap(x,y,z,0,.60,-.006,0,.70,-.008,.047,.045),.035);return d};
 face(B,c,F);
 // hood: a soft bowl round the head, opening at the front, lined with fleece, gathered at the neck
 const hoodP=(u,v,off)=>{const a=u*TAU,up=sin(a),sd=cos(a),p0=up>0?lerp(1.19,.86,up):lerp(1.19,1.34,-up),ph=lerp(p0,PI,Math.pow(v,.92)),q=sin(ph);const dx=sd*q,dy=up*q,dz=cos(ph);const l=1/sqrt((dx/.156)**2+(dy/(dy>0?.163:.150))**2+(dz/.162)**2);
   let R=l+off+.022*Math.pow(max(0,dy*.55-dz*.83),4)+.0035*sin(a*7+1)*smooth(.1,.5,v)*smooth(1,.75,v)*(1-.7*max(0,up))+.004*sin(ph*9+sd*2)*max(0,-up)*v;return o.set(hx+dx*R,hy+.012+dy*R-(up<0?.0:0),hz-.004+dz*R*(1+.02*v))};
 B.add(surf((u,v,q)=>q.copy(hoodP(u,v,0)),26,11,{wrap:1,th:.007,iv:5,out:[0,hy,hz]}),{...M.wool((x,y,z)=>mixc(GREEN,GREEND,.55*smooth(.02,0,abs(x))*(z<hz+.05&&y>hy?1:0)+.35*smooth(hy-.05,hy-.16,y))),in:LIN},(x,y,z,O)=>{const k=smooth(.70,.655,y);O.push(rig.ix.head,1-k,rig.ix.neck,k)});
 const rim=[];for(let i=0;i<22;i++)rim.push(hoodP(i/22,0,-.002).toArray());B.add(tube(rim,.0105,{closed:1,seg:30,ring:6}),M.wool(GREEND),'head');
 const st=[];for(let i=0;i<22;i++)st.push(hoodP(i/22,.075,.0012).toArray());B.add(stitch(st,34,.0019,.5,1),M.plain(0xd8c48a,.8),'head');
 // felt spikes along the crown and down the back
 const spike=(p,d,h,w,bone)=>{const g=tube([[0,-.012,0],[0,h*.35,.0],[0,h*.75,-.14*h],[0,h,-.30*h]],t=>w*Math.pow(max(.0,1-t),.72)*(1-.25*sin(t*PI))+.0012,{seg:5,ring:8,up:[1,0,0],fl:.42});const m=new T.Matrix4().makeBasis(V(1,0,0),d,V().crossVectors(V(1,0,0),d)).setPosition(p);B.add(mt(g,m),M.felt((x,y,z,nx,ny,nz,i)=>mixc(0xc65a1c,FELT,g.p.length?clamp((i/9|0)/5):0)),bone)};
 const HS=[[.10,.030,.030],[.25,.040,.036],[.41,.047,.040],[.57,.047,.040],[.73,.038,.034]];for(const[v,h,w]of HS){const p=hoodP(.25,v,0).clone(),p2=hoodP(.25,v+.02,0).clone(),t=p2.sub(p).normalize();spike(p,V(0,-t.z,t.y).normalize().multiplyScalar(-1).y<0&&v<.3?V(0,-t.z,t.y):V(0,-t.z,t.y).dot(V(0,p.y-hy,p.z-hz))>0?V(0,-t.z,t.y):V(0,t.z,-t.y),h,w,'head')}
 // hair: a tousled fringe spilling from the hood
 const lock=(x0,y0,x1,y1,r,cv=.5,z1=.006,s=1)=>{const P=[];for(let i=0;i<=5;i++){const t=i/5,x=lerp(x0,x1,t)+sin(t*PI)*cv*.018,y=lerp(y0,y1,t);march(F,x,hy+y,hz+.3,0,0,-1,o,lerp(.013,z1,t)+sin(t*PI)*.010);P.push(o.toArray())}B.add(tube(P,t=>r*(.55+.45*sin(PI*min(1,t*1.1+.15)))*Math.pow(1-t*.98,.55)+.0006,{seg:7,ring:6,up:[0,0,1],fl:1,rad:(a,t)=>1+.10*sin(a*3)}),M.hair((x,y,z)=>mixc(c.hair,0x5a3820,smooth(.05,-.02,y-hy-.05)*.6)),'head')};
 for(const[a,b,d,e,r,k]of[[-.020,.128,-.052,.066,.0165,-.6],[.006,.130,-.012,.058,.0175,.7],[.034,.126,.030,.060,.0165,.8],[.056,.118,.070,.056,.0150,.8],[-.050,.120,-.084,.048,.0155,-.7],[.076,.100,.101,.020,.0125,.7],[-.078,.098,-.103,.012,.0130,-.7],[-.006,.133,.022,.085,.0125,1.4],[-.034,.128,-.032,.078,.0120,1.5]])lock(a,b,d,e,r,k);
 // clothes: striped jersey, dungarees, bib with pocket and brass buttons
 const TS=(x,y,z)=>{let d=smin(sEll(x,y,z,0,.462,.008,.098,.088,.090),sEll(x,y,z,0,.548,-.002,.086,.066,.068),.05);d=smin(d,sCap(x,y,z,0,.58,-.004,0,.622,-.004,.046,.042),.03);return d};
 B.add(sdf(TS,[-.13,.44,-.12,.13,.64,.13],.026),M.knit((x,y)=>(((y*42)%1+1)%1)<.5?CREAM:0xc9b68c,14),near(rig,['spine','chest','neck'],3));
 const PS=(x,y,z)=>{const ax=abs(x);let d=smin(sEll(x,y,z,0,.372,-.006,.104,.074,.096),sEll(x,y,z,0,.445,.008,.1035,.055,.0945),.05);const l=smin(sCap(ax,y,z,.050,.335,-.002,.058,.205,.004,.060,.053),sCap(ax,y,z,.058,.205,.004,.061,.115,-.010,.053,.034),.03);d=smin(d,l,.022);d-=.0035*sin(y*150+ax*60+sin(z*40)*1.5)*exp(-(((y-.20)/.035)**2))+.003*sin(y*120-z*60)*exp(-(((y-.31)/.03)**2));return smax(d,y-.475,.012)};
 B.add(sdf(PS,[-.14,.09,-.13,.14,.49,.13],.024,{ao:.03}),M.cloth((x,y,z)=>mixc(MUST,0x9c6713,.5*smooth(.17,.12,y)+.35*exp(-(((y-.195)/.02)**2))*(z>0?-1:.3)),13),near(rig,['hips','spine','thR','shR','thL','shL'],4));
 const wrap=(pts,off)=>pts.map(([x,y,z])=>{march((a,b,d)=>min(TS(a,b,d),PS(a,b,d)),x,y,z>0?.3:-.3,0,0,z>0?-1:1,o,off);return o.toArray()});
 const panel=(x0,x1,y0,y1,off,sg,nx=8,ny=6)=>surf((u,v,q)=>{const x=lerp(x0,x1,u),y=lerp(y0,y1,v);march((a,b,d)=>min(TS(a,b,d),PS(a,b,d)),x,y,sg*.3,0,0,-sg,q,off)},nx,ny,{th:.006,out:[0,.5,0]});
 B.add(panel(-.056,.056,.455,.556,.007,1),M.cloth(MUST,13),near(rig,['spine','chest'],3));B.add(panel(-.032,.032,.480,.525,.0135,1,5,3),M.cloth(0xb67c18,13),near(rig,['spine','chest'],3));B.add(panel(-.05,.05,.455,.535,.007,-1),M.cloth(MUST,13),near(rig,['spine','chest'],3));
 B.add(stitch(wrap([[-.027,.522,1],[-.027,.487,1],[0,.484,1],[.027,.487,1],[.027,.522,1]],.016),14,.0014),M.plain(0xf0dca0,.8),near(rig,['spine','chest'],3));
 for(const s of[-1,1]){const P=[...wrap([[s*.046,.545,1],[s*.050,.575,1]],.011),[s*.052,.612,.030],[s*.052,.624,-.008],...wrap([[s*.050,.585,-1],[s*.038,.53,-1]],.010)];B.add(tube(P,.0115,{seg:9,ring:5,fl:.32,up:[0,0,1]}),M.cloth(0xb67c18,13),'chest');B.add(at(lathe([[1e-5,.0045],[.007,.004],[.0088,0]],8),...wrap([[s*.046,.545,1]],.014)[0],PI/2),M.brass(),'chest')}
 for(const[k,s]of SD){B.add(sleeve(c,k,.047,.039,.034,{fold:.05,res:.026}),M.knit((x,y)=>(((hypot(x,y-.9)*46)%1+1)%1)<.5?CREAM:0xc9b68c,14),near(rig,['ua'+k,'fa'+k],5));B.add(cuff(c,k,.0300,.0095,.95),M.knit(0xa8552c,14),'fa'+k)}
 hands(B,c);
 // rain boots: moulded foot, pale sole, tall shaft with a rolled rim
 const BF=(x,y,z)=>{const X=x-.061;let d=smin(sEll(X,y,z,0,.036,.042,.045,.040,.056),sEll(X,y,z,0,.036,-.012,.040,.042,.044),.04);d=smin(d,sCap(X,y,z,0,.06,-.012,0,.128,-.010,.042,.0475),.03);return smax(d,-y+.010,.008)};
 const bg=sdf(BF,[.004,-.004,-.075,.124,.19,.112],.0185,{ao:.02}),so=lathe([[.044,0],[.0495,.004],[.0505,.013],[.047,.021],[.03,.022]],18);mt(so,new T.Matrix4().makeTranslation(.061,0,.016).multiply(new T.Matrix4().makeScale(1,1,1.70)));const ri=at(torus(.0475,.0085,14,6),.061,.152,-.010,PI/2);
 for(const[k]of SD){const m=k==='L'?cp:mir,W=(x,y,z,O)=>{const k2=smooth(.055,.10,y),t=smooth(.035,.065,z)*(1-k2);O.push(rig.ix['sh'+k],k2,rig.ix['ft'+k],(1-k2)*(1-t),rig.ix['to'+k],t)};B.add(m(bg),M.rubber((x,y,z)=>mixc(RED,0x7c120d,smooth(.07,.02,y)*.5)),W);B.add(m(so),{...M.rubber(0xcfc3a8),cc:.1,r:.7},W);B.add(m(ri),M.rubber(0xd4432f),W);}
 // cape: open at the front, wide over the shoulders so the arms lift it like little wings
 const A0=.50,cap=(u,v,off)=>{const a=lerp(A0,TAU-A0,u),s=sin(a),k=cos(a),v2=Math.pow(v,.85),side=abs(s),bk=max(0,-k),fr=max(0,k);
  const rx=lerp(.060,.262,Math.pow(v2,.80)),rz=k<0?lerp(.062,.168,Math.pow(v2,.62)):lerp(.062,.150,Math.pow(v2,.6));const fold=(.011*sin(a*8+.6)+.006*sin(a*15+2))*v2*v2;let y=lerp(.640,lerp(.405,.330,bk),v2);y+=side*side*side*(.045*sin(PI*min(1,v2*1.15))+.070*v2);y+=.006*sin(a*9)*v2;
  return o.set(s*(rx+fold+off),y,k*(rz+fold+off)-.006-bk*.012*v2)};
 B.add(surf((u,v,q)=>q.copy(cap(u,v,0)),36,8,{th:.006,out:[0,.52,0]}),{...M.wool((x,y,z)=>mixc(GREEN,GREEND,.5*smooth(.44,.33,y))),in:0x6f7f45},(x,y,z,O)=>{const a=Math.atan2(x,z),sd=smooth(.30,.85,abs(x)/hypot(x,z*1.25)),v=clamp((.64-y)/.27),R=hypot(x,z);const arm=sd*smooth(.085,.17,abs(x))*.92,s=x>0?'L':'R';O.push(rig.ix['ua'+s],arm*.8,rig.ix['fa'+s],arm*.2*smooth(.18,.25,abs(x)));const r=1-arm;if(z<0){const lo=smooth(.12,.5,v),q=smooth(.45,1,v),cc=exp(-((x/.075)**2)),w=r*lo;O.push(rig.ix.cpC,w*cc*(1-q),rig.ix.cqC,w*cc*q,rig.ix['cp'+s],w*(1-cc)*(1-q),rig.ix['cq'+s],w*(1-cc)*q,rig.ix.chest,r*(1-lo))}else{const lo=smooth(.1,.6,v);O.push(rig.ix['cf'+s],r*lo,rig.ix.chest,r*(1-lo))}});
 const wc=(x,y,z,O)=>{const s=x>0?'L':'R';O.push(rig.ix['cf'+s],smooth(.61,.45,y),rig.ix.chest,smooth(.45,.61,y))};
 for(const u of[0,1]){const P=[];for(let i=0;i<=8;i++)P.push(cap(u,i/8,.001).toArray());B.add(tube(P,.0062,{seg:10,ring:6}),M.wool(GREEND),wc)}
 // collar, wooden toggle and loop
 const col=[];for(let i=0;i<=12;i++){const a=lerp(.36,TAU-.36,i/12);col.push([sin(a)*.064,.642-.010*cos(a),cos(a)*.062-.004])}B.add(tube(col,t=>.0155*(.6+.4*sin(PI*clamp(t,.1,.9))),{seg:20,ring:6}),M.wool(GREEND),'chest');
 B.add(at(tube([[-.020,0,0],[-.012,0,0],[.012,0,0],[.020,0,0]],t=>.0035+.0055*Math.pow(sin(PI*clamp(t,.02,.98)),.5),{seg:8,ring:8}),0,.612,.070,0,0,.12),M.wood(0x8a5a30,-20),'chest');B.add(tube([[-.034,.612,.060],[-.012,.616,.072],[.012,.608,.072],[.034,.612,.060]],.0028,{seg:10,ring:5}),M.leather(0x5b3318),'chest');
 // backpack, rolled blanket, lantern
 const PK=(x,y,z)=>{let d=sBox(x,y,z,0,.450,-.172,.074,.082,.040,.030);d=smin(d,sEll(x,y,z,0,.425,-.180,.080,.058,.044),.03);return d-.0025*sin(x*70+y*30)*sin(y*60)};
 B.add(sdf(PK,[-.11,.34,-.25,.11,.56,-.10],.024),M.cloth(0xa58a5a,16),'pack');
 B.add(surf((u,v,q)=>{const x=lerp(-.076,.076,u),t=lerp(0,1,v);const y=lerp(.537,.465,smooth(.35,1,t))+(t<.35?0:0),z=lerp(-.135,-.226,smooth(0,.45,t))-.004*sin(PI*u);q.set(x*(1-.10*t*t),y+.008*sin(PI*clamp(t*1.6))-.010*pw4(u*2-1)*t,z)},6,6,{th:.006,out:[0,.44,-.16]}),M.cloth(0x8c7142,16),'pack');
 B.add(at(sdf((x,y,z)=>sBox(x,y,z,0,0,0,.036,.026,.014,.011),[-.05,-.04,-.03,.05,.04,.03],.018),0,.402,-.224),M.cloth(0x937848,16),'pack');
 for(const s of[-1,1]){B.add(tube([[s*.034,.545,-.150],[s*.034,.533,-.226],[s*.033,.470,-.2345],[s*.032,.432,-.232]],.0085,{seg:10,ring:6,fl:.3,up:[1,0,0]}),M.leather(TAN),'pack');B.add(at(box(.020,.016,.005,.0015),s*.033,.463,-.2375),M.brass(),'pack');
  B.add(tube([[s*.048,.535,-.135],[s*.066,.617,-.075],[s*.078,.632,-.01],[s*.080,.600,.052],[s*.090,.540,.066],[s*.108,.475,.030],[s*.098,.425,-.075],[s*.070,.400,-.138]],.0105,{seg:16,ring:6,fl:.34,up:[1,0,0]}),M.leather(TAN),'chest')}
 const BLK=(x,y,z)=>{const st=((x*26+20)%1);return st<.18?0xe8d9b4:st<.34?0x7d2f26:0x37596a};B.add(at(lathe([[1e-5,-.094],[.020,-.094],[.030,-.094],[.0355,-.088],[.037,-.08],[.0355,-.03],[.0365,0],[.0355,.03],[.037,.08],[.0355,.088],[.030,.094],[1e-5,.094]],14,{wob:(t,y)=>1+.02*sin(t*5+y*40)}),0,.572,-.178,0,0,PI/2),M.wool(BLK,16),'pack');
 for(const s of[-1,1]){B.add(at(spiral(.030,1,.0032,1,2.5),s*.0945,.572,-.178,0,PI/2),M.wool(0x24404e),'pack');B.add(at(torus(.0385,.0062,14,5),s*.040,.572,-.178,0,PI/2),M.leather(TAN),'pack')}
 lanternParts(B,-.098,.385,-.165,.060,'lant');B.add(tube([[-.070,.520,-.170],[-.092,.505,-.168],[-.098,.478,-.165],[-.098,.462,-.165]],.0030,{seg:8,ring:5}),M.leather(0x5b3318),'pack');
 for(const[v,h,w,b]of[[.86,.026,.020,'cqC'],[.97,.020,.016,'cqC']]){}
 // shorter legs, bigger head: a gentle warp after sculpting keeps every part in step
 const wf=p=>{const y=p.y;if(y>.06)p.y=y<.335?.06+(y-.06)*.86:y-.0385;const s=1+.095*smooth(.632,.668,y),y0=.6075;p.x*=s;p.z*=s;if(y>.63)p.y=y0+(p.y-y0)*s;return p};B.warp(wf);const e=1.095;Object.assign(c,{hipY:wf(V(0,.335,0)).y,kneeY:wf(V(0,.195,0)).y,spineY:.3565,chestY:.4315,neckY:.5615,headY:wf(V(0,.646,0)).y,shY:.5275,hc:[0,wf(V(0,.792,0)).y,.008*e],H:.98});c.eye.r*=e;c.mouth.w*=e;c.thighL=.12;c.mr=[(wf(V(0,.713,0)).y-.5275)/.236,.66];
 return{rig,g:B.done()}}
const pw4=x=>x*x*x*x;
// brass lantern: base, four posts, glass glow core, vented cap, ring. h = full height, y = bottom
function lanternParts(B,x,y,z,h,w,glow=2.6,m=10){const r=h*.33,A=(g,s)=>B.add(at(g,x,y,z),s,w);A(lathe([[r*1.02,0],[r*1.12,h*.03],[r*1.05,h*.09],[r*.86,h*.12],[r*.86,h*.16],[1e-5,h*.16]],m),M.brass());A(lathe([[r*.92,h*.66],[r*1.12,h*.69],[r*.75,h*.80],[r*.42,h*.84],[r*.42,h*.90],[r*.5,h*.92],[1e-5,h*.97]],m),M.brass());
 for(let i=0;i<4;i++){const a=i*PI/2+PI/4;A(rod([cos(a)*r*.86,h*.12,sin(a)*r*.86],[cos(a)*r*.90,h*.68,sin(a)*r*.90],r*.085,r*.085,5,0),M.brass(0xa87532))}
 A(at(torus(r*.93,r*.05,m,4),0,h*.40,0,PI/2),M.brass(0xa87532));A(lathe([[1e-5,h*.15],[r*.62,h*.17],[r*.74,h*.30],[r*.72,h*.50],[r*.55,h*.66]],m),M.glow(0xffa23a,glow));A(at(torus(r*.55,r*.07,10,4),0,h*1.06,0,0,.4),M.brass(0xa87532))}
export function makeToddler(A){detailTex(A);const{rig,g}=memo('wren',wrenGeo);const mat=memo('glowmat',()=>uber());const p=new Person('wren',WREN,rig,g,mat);const ix=rig.ix,b=p.r.b,sB=new Spring(70,8),sS=new Spring(60,6),sT=new Spring(80,5),sL=new Spring(55,3.2),sL2=new Spring(48,3);let py=0;
 const book=bookRig();p.bodyB.add(book.root);book.root.visible=false;const gl=gliderMesh();p.bodyB.add(gl);gl.visible=false;p.glider=gl;p.book=book;p.glow=mat.userData.glow;
 p.post=(dt,s,t)=>{const W=p.w,P=p.P,ry=p.root.rotation.y;let dy=ry-py;py=ry;if(abs(dy)>1)dy=0;const tr=clamp(dy/max(dt,.004),-6,6),sp=p.sp,fall=clamp(-p.vy*.12,-.25,1.1)*W.air;
  const back=clamp(sp*.085,0,.62)+.05*sin(TAU*p.ph*2)*min(1,sp*.4)+fall+.55*W.glide+.30*W.swim-.05*(1-min(1,sp))*0-P[12]*.55*(1-W.aim)-P[9]*.35+.04*sin(t*1.9);const q=sB.to(max(-.02,back),dt),q2=sS.to(max(-.05,back*.8+q*.2),dt),tw=sT.to(-tr*.06+.05*sin(TAU*p.ph),dt);
  const floor=(W.sit+W.read+W.pray*.4)*.10;for(const[k,m]of[['L',.8],['C',1],['R',.8]]){b[ix['cp'+k]].rotation.x=q*m*.75+floor;b[ix['cq'+k]].rotation.x=q2*m*.7+floor*1.5;b[ix['cp'+k]].rotation.z=tw;b[ix['cq'+k]].rotation.z=tw*1.3}
  const lp=max(0,-.0+(W.sit+W.read+W.ride)*.35+W.crouch*.45+W.pray*.05+P[12]*.4);b[ix.cfL].rotation.x=-lp-max(0,q*.12);b[ix.cfR].rotation.x=-lp-max(0,q*.12);b[ix.cfL].rotation.z=.10*min(1,sp*.3);b[ix.cfR].rotation.z=-.10*min(1,sp*.3);
  b[ix.pack].rotation.x=-.02*sin(TAU*p.ph*2+.6)*min(1,sp*.5);b[ix.pack].position.y=p.B.off[ix.pack].y+.006*sin(TAU*p.ph*2+1)*min(1,sp*.4);b[ix.lant].rotation.x=sL.to(sp*.06+.30*sin(TAU*p.ph*2)*min(1,sp*.4)-P[12]-P[9]-P[15]+.03*sin(t*1.4)-W.sleep*.3,dt);b[ix.lant].rotation.z=sL2.to(-P[11]-tr*.08+.16*sin(TAU*p.ph)*min(1,sp*.5)-1.3*W.sleep,dt);
  bookPose(p,book,dt);const gw=smooth(0,1,W.glide);gl.visible=W.glide>.02;if(gl.visible){const R=p.arms[0],L=p.arms[1];gl.position.copy(R.P).add(L.P).multiplyScalar(.5);gl.scale.set(.25+.75*gw,1,.45+.55*gw);gl.rotation.set(-.10-P[9]*.3+.03*sin(t*2.3),0,.04*sin(t*1.7));gl.children[0].rotation.x=.02*sin(t*9)}};
 return p}
// the open Bible used for reading: two soft page blocks, leather cover and a page that lifts, bends and lies down again
const BOOKM=[];
function bookGeo(){const B=new Build();const W=.115,H_=.155;const arch=x=>.020*Math.pow(clamp(1-x/W),.5)*sin(PI*clamp(x/W*.9+.1))+.006*(1-x/W)+.003;
 for(const s of[-1,1]){B.add(surf((u,v,o)=>o.set(s*lerp(0,W,u),arch(u*W)+.004,lerp(-H_/2,H_/2,v)),12,2,{out:[0,-1,0]}),M.paper(0xf1e6cb));
  for(let r=0;r<13;r++)for(const[a,b]of r===0?[[.16,.84]]:r%4===3?[[.12,.42],[.54,.7]]:[[.12,.46],[.54,.88]]){const z=lerp(-H_*.40,H_*.42,r/12);B.add(surf((u,v,o)=>{const x=lerp(a,b,u)*W;o.set(s*x,arch(x)+.0046,z+(v-.5)*(r?.0032:.006))},3,1,{out:[0,-1,0]}),{c:r?0x6a5a48:0x7a2a1c,k:0,s:9,r:.95,b:0})}
  B.add(surf((u,v,o)=>{const x=lerp(0,W,u);o.set(s*x,lerp(.002,arch(x)+.004,v),H_/2)},8,2,{out:[0,0,-9]}),M.paper(0xd9c9a4));B.add(surf((u,v,o)=>{const x=lerp(0,W,u);o.set(s*x,lerp(.002,arch(x)+.004,v),-H_/2)},8,2,{out:[0,0,9]}),M.paper(0xd9c9a4));B.add(surf((u,v,o)=>o.set(s*W,lerp(.002,.0075,u),lerp(-H_/2,H_/2,v)),1,2,{out:[0,0,0]}),M.paper(0xc9b78e));
  B.add(at(box(W+.010,.0045,H_+.014,.002),s*(W+.008)/2,0,0),M.leather(0x4a2314,9));for(const e of[-1,1])B.add(at(box(.016,.0060,.016,.002),s*(W+.002),0,e*(H_/2-.001)),M.brass(0xb98a3c))}
 B.add(tube([[.004,.022,-H_/2],[.004,.025,0],[.006,.022,H_/2],[.010,.004,H_/2+.03],[.012,-.012,H_/2+.045]],.0034,{seg:12,ring:5,fl:.25}),M.cloth(0x8e1f1f));
 return B.done()}
function bookRig(){const root=new T.Group();root.add(mesh(memo('book',bookGeo)));const N=10,g=new T.PlaneGeometry(1,1,N,1);{const n=g.attributes.position.count,c=new Float32Array(n*3),m=new Float32Array(n*4),x=new Float32Array(n*4),cc=C(0xf1e6cb);for(let i=0;i<n;i++){c.set(cc,i*3);m.set([.9,0,6,6],i*4);x.set([.1,0,0,.3],i*4)}g.setAttribute('color',new T.BufferAttribute(c,3));g.setAttribute('aM',new T.BufferAttribute(m,4));g.setAttribute('aX',new T.BufferAttribute(x,4))}
 const pg=new T.Mesh(g,memo('pagemat',()=>{const m=uber();m.side=T.DoubleSide;return m}));pg.castShadow=false;pg.frustumCulled=false;pg.visible=false;root.add(pg);const W=.112,H_=.150,A=g.attributes.position,Nn=g.attributes.normal;
 const setPage=q=>{pg.visible=q>0&&q<1;if(!pg.visible)return;const th=PI*smooth(0,1,q),bd=1.15*sin(PI*q);let x=0,y=.021,a=th-bd*.75;const ds=W/N;for(let i=0;i<=N;i++){for(let k=0;k<2;k++){const j=k*(N+1)+i;A.setXYZ(j,x,max(y,.0225-abs(x)*.03),(k-.5)*H_);Nn.setXYZ(j,-sin(a),cos(a),0)}a=th-bd*.75+bd*1.5*(1-i/N)*1;x+=cos(a)*ds;y+=max(sin(a),-1)*ds}A.needsUpdate=true;Nn.needsUpdate=true};
 return{root,setPage}}
function bookPose(p,book,dt){const w=p.w.read;book.root.visible=w>.35;if(p.pg>=0){p.pg+=dt/1.15;if(p.pg>=1)p.pg=-1}if(!book.root.visible)return;const c=p.c,sc=c.bookW/.115;const k=smooth(.35,.8,w);book.root.scale.setScalar(sc*k);const a=p.arms[0],l=p.arms[1];tA.set(0,c.shY-c.chestY,c.shZ||0);tA.y+=c.bookY*p.L-.012;tA.z+=c.bookZ*p.L+.005;tA.applyQuaternion(p.B.Q[p.ix.chest]).add(p.B.W[p.ix.chest]);book.root.position.copy(tA);book.root.quaternion.copy(p.B.Q[p.ix.chest]).multiply(qA.setFromEuler(eA.set(.42,0,0,'YXZ')));book.setPage(p.pg<0?0:p.pg)}
// giant leaf glider with a bent-wood bar
function gliderMesh(){const g=memo('glider',()=>{const B=new Build(),S=.92,L=.50,y0=.30;const lf=(u,v,o)=>{const t=(v*2-1)*.985,w=Math.pow(max(0,1-Math.pow(abs(t),2.3)),.62)*(1-.12*t),s=u*2-1;const x=t*S,z=s*L*w-.04+.12*t*t;return o.set(x,y0+.20*(1-t*t)-.07*s*s*w-.05*abs(s)*w+.012*sin(t*26)*abs(s)*w-.02*pw4(t),z)};
  const vein=(x,y,z)=>{const s=abs(z+.04-.12*(x/S)**2)/L,a=abs(((abs(x)/S*8-s*2.2)%1+1)%1-.5)*2;return mixc(mixc(0x6d9a35,0x3f6e22,s),0x9cb552,smooth(.10,.0,s)*.6)};
  B.add(surf(lf,18,40,{th:.008,flip:0,out:[0,-3,0]}),{...M.leather(vein,4),r:.5,cc:.15,sh:.25,in:0x7fa04a});const o=V();B.add(tube([...Array(13).keys()].map(i=>{lf(.5,i/12,o);return[o.x,o.y-.012,o.z]}),t=>.013*(1-.7*abs(t*2-1)),{seg:26,ring:7}),M.plain(0x9ab052,.6));
  for(const s of[-1,1])for(let k=0;k<9;k++){const t0=-.74+k*.18,P=[];for(let i=0;i<=4;i++){const q=i/4;lf(.5+s*q*.46,(t0+q*.16+1)/2,o);P.push([o.x,o.y-.010,o.z])}B.add(tube(P,t=>.0065*(1-.8*t),{seg:6,ring:5}),M.plain(0x86a344,.6))}
  B.add(tube([[-.62,.36,.02],[-.40,.18,.01],[-.22,0,0],[0,-.012,0],[.22,0,0],[.40,.18,.01],[.62,.36,.02]],.0145,{seg:30,ring:8}),M.wood(0x8b5e34,-5));for(const s of[-1,1]){B.add(tube([[s*.05,0,0],[s*.09,0,0],[s*.13,0,0]],.0195,{seg:6,ring:8,cap:1}),M.leather(0x5b3318));for(const[x,z]of[[.62,-.22],[.62,.24],[.3,-.36],[.3,.33]])B.add(tube([[s*.235,.02,0],[s*(x*.6+.1),.17,z*.5],[s*x,.40-.02,z]],.0036,{seg:8,ring:5}),M.straw(0xb79a62,-30));B.add(at(torus(.019,.0055,10,5),s*.225,.004,0,0,PI/2),M.straw(0xb79a62,-30))}
  return B.done()});const r=new T.Group();r.add(mesh(g));return r}

// ───────────────────────── grown-ups share this kit: coat skirt that follows the thighs, sleeves, boots, belt
const adultBones=(c,n=8)=>{const o={};const r=c.skirtR,y0=c.hipY+.10*c.H*.5,y1=(c.hipY+c.hem)/2,y2=c.hem;for(let i=0;i<n;i++){const a=(i+.5)/n*TAU,x=sin(a),z=cos(a);o['s'+i]=['hips',x*r[0]*.8,y0,z*r[1]*.8];o['t'+i]=['s'+i,x*r[0],y1,z*r[1],x*r[0]*1.08,y2,z*r[1]*1.08]}return o};
// coat: v 0 at the waist, 1 at the hem, open slit at the front
function skirt(B,c,mat,o={}){const n=c.nSk||8,ix=B.rig.ix,gap=o.gap||.05,yw=o.yw||c.hipY+.10,r=c.skirtR,f=(u,v,q,off=0)=>{const a=lerp(gap,TAU-gap,u),s=sin(a),k=cos(a),w=lerp(o.w0,1.12,Math.pow(v,.8)),fo=(.045*sin(a*9+1)+.03*sin(a*16+v*2))*r[0]*smooth(.15,1,v);return q.set(s*(r[0]*w+fo+off),lerp(yw,c.hem,v)+(o.wave||.006)*sin(a*7)*v,k*(r[1]*w+fo+off)+(o.zc||0))};
 const W=(x,y,z,O)=>{const a=(Math.atan2(x,z)/TAU+1)%1*n-.5,i=Math.floor(a),t=a-i,i0=(i+n)%n,i1=(i+1)%n,v=clamp((yw-y)/(yw-c.hem)),k=smooth(.02,.35,v),l=smooth(.35,.75,v);const tt=t*t*(3-2*t);O.push(ix.hips,1-k,ix['s'+i0],k*(1-tt)*(1-l),ix['s'+i1],k*tt*(1-l),ix['t'+i0],k*(1-tt)*l,ix['t'+i1],k*tt*l)};
 B.add(surf((u,v,q)=>f(u,v,q),o.nu||36,o.nv||8,{th:.012,out:[0,c.hipY,0]}),mat,W);return{f,W}}
function skirtPose(p,dt,st){const c=p.c,n=c.nSk||8,b=p.r.b,ix=p.ix,B=p.B,sp=p.sp;for(let i=0;i<n;i++){const a=(i+.5)/n*TAU,sx=sin(a),cz=cos(a);let fw=0;// thigh direction in hip space, per side, blended across the front
   for(let l=0;l<2;l++){const L=p.legs[l],q=B.Q[L.th];tA.set(0,-1,0).applyQuaternion(q);qA.copy(B.Q[ix.hips]).invert();tA.applyQuaternion(qA);const pitch=Math.atan2(tA.z,-tA.y),out=Math.atan2(tA.x*L.s,-tA.y),side=clamp(.5+sx*L.s*1.1);const push=cz>0?max(0,pitch)*cz:max(0,-pitch)*-cz;fw=max(fw,push*(.35+.65*side),max(0,out)*max(0,sx*L.s)*.9)}
   const sw=.05*sin(TAU*p.ph*2+i)*min(1,sp*.5)+.012*sin(p.t*1.3+i*1.7),drag=max(0,-cz)*min(.55,sp*.075);const tgt=fw*1.02+sw+drag+.02,q=st[i].to(tgt,dt),q2=q*.35+drag*.4;const s=b[ix['s'+i]],t=b[ix['t'+i]];// swing outward about the tangent
   s.rotation.set(-cz*q,0,sx*q);const kn=max(0,q-1.0)*1.1;t.rotation.set(-cz*(q2*.5-kn),0,sx*(q2*.5-kn))}}
function adultBoots(B,c,mat,sole,o={}){const X=c.ankX,fl=c.foot,h=o.h||c.kneeY*.72,ix=B.rig.ix,zz=c.ankZ;const f=(x,y,z)=>{x-=X;let d=smin(sEll(x,y,z,0,fl*.24,zz+fl*.42,fl*.27,fl*.24,fl*.36),sEll(x,y,z,0,fl*.26,zz-fl*.06,fl*.23,fl*.28,fl*.25),fl*.22);d=smin(d,sCap(x,y,z,0,c.ankY,zz,0,h,zz*.6,fl*.215,fl*(o.top||.31)),fl*.16);d-=fl*.012*sin(y*60/c.H+z*30)*exp(-(((y-c.ankY*1.35)/(fl*.22))**2));return smax(d,-y+fl*.07,fl*.04)};
 const g=sdf(f,[X-fl*.42,-.005,zz-fl*.45,X+fl*.42,h+fl*.36,zz+fl*.9],o.res||fl*.18,{ao:fl*.12}),so=lathe([[fl*.25,0],[fl*.285,fl*.02],[fl*.29,fl*.08],[fl*.27,fl*.115],[fl*.12,fl*.12]],16);mt(so,new T.Matrix4().makeTranslation(X,0,zz+fl*.17).multiply(new T.Matrix4().makeScale(1,1,2.05)));const hl=at(box(fl*.42,fl*.10,fl*.36,fl*.05),X,fl*.055,zz-fl*.15);
 for(const[k]of SD){const m=k==='L'?cp:mir,W=(x,y,z,O)=>{const k2=smooth(c.ankY*.8,c.ankY*1.5,y),t=smooth(zz+fl*.36,zz+fl*.62,z)*(1-k2);O.push(ix['sh'+k],k2,ix['ft'+k],(1-k2)*(1-t),ix['to'+k],t)};B.add(m(g),mat,W);B.add(m(so),sole,W);B.add(m(hl),sole,W);if(o.trim)B.add(m(at(torus(fl*(o.top||.31)*1.02,fl*.05,14,6),X,h+fl*.24,zz*.6,PI/2)),o.trim,'sh'+k)}}
const legs2=(c,r0,r1,r2,o={})=>(x,y,z)=>{const ax=abs(x),H=c.H;let d=smin(sEll(x,y,z,0,c.hipY+.03*H,o.bz||0,o.hw,.085*H,o.hd),sCap(ax,y,z,c.hipX,c.hipY,0,c.kneeX,c.kneeY,c.kneeZ||0,r0,r1),.05*H);d=smin(d,sCap(ax,y,z,c.kneeX,c.kneeY,c.kneeZ||0,c.ankX,c.ankY+.02*H,c.ankZ*.5,r1,r2),.02*H);d-=.0035*H*sin(y*70/H+ax*30+sin(z*25)*1.4)*exp(-(((y-c.kneeY)/(.05*H))**2));return smax(d,(o.cut||0)-y,.01)};
// ───────────────────────── Grandpa Bram
const BRAM={H:1.80,hipY:.90,hipX:.105,kneeY:.485,kneeX:.115,kneeZ:.012,ankY:.105,ankX:.120,ankZ:-.022,foot:.285,spineY:1.0,chestY:1.17,neckY:1.485,neckZ:.012,headY:1.55,hc:[0,1.665,.040],hw:.155,hh:.17,hd:.165,res:.0170,
 shX:.225,shY:1.415,shZ:-.005,ua:.300,fa:.265,hand:.205,chub:1.16,handRes:.135,backZ:.2,
 eye:{x:.0385,y:.010,z:.0855,r:.0205,c:0x5f8396,out:.08,lid:.36,low:.52,lash:.05,iris:1.02},lidU:.62,lidL:.30,mouth:{y:-.064,w:.033,z:.12,curve:.007,r:.0052,lipU:.6,lipL:1.1},brow:{in:.026,out:.040,y:.031,arch:.007,drop:.010,r:.0105,c:0xd9d6cf,shape:t=>(.55+.6*sin(PI*min(1,t*1.1)))*(t>.9?.6:1)},
 skin:0xc48a66,blush:0xbd5038,lip:0xa3584a,cheek:[.062,-.028,.034],nose:[-.022,.150,.030],hair:0xd9d6cf,lash:0x54402f,
 walk:1.9,run:3.6,maxF:2.3,waddle:.055,stoop:.07,stance:.04,toeOut:.20,kneeOut:.12,armOut:.10,limp:1,butt:.13,kneeR:.075,thighL:.42,prayX:-.003,prayZ:.52,bookW:.155,bookY:-.60,bookZ:.66,aimO:[.14,-.05,.72],mr:[.32,.36],side:.30,hem:.44,skirtR:[.255,.215]};
BRAM.bones={...adultBones(BRAM),br1:['head',0,1.565,.150],br2:['br1',0,1.455,.185],br3:['br2',0,1.34,.180,0,1.22,.175]};
function bramGeo(){const c=BRAM,rig=humanRig(c),B=new Build(rig),[hx,hy,hz]=c.hc,o=V();const COAT=0x6b4a35,COATD=0x4a3224,WHITE=0xd9d6cf,WAIST=0x4f5f63,CAP=0xa9502a;
 const F=(x,y,z)=>{const X=x-hx,Y=y-hy,Z=z-hz,ax=abs(X);let d=smin(sEll(X,Y,Z,0,.035,-.018,.100,.112,.118),sEll(X,Y,Z,0,-.055,.028,.083,.078,.080),.05);d=smin(d,sEll(ax,Y,Z,.052,-.026,.072,.036,.030,.030),.035);d=smin(d,sEll(X,Y,Z,0,.040,.082,.070,.016,.026),.03);d=smax(d,-sEll(ax,Y,Z,.040,.010,.122,.027,.021,.026),.022);
  d=smin(d,smin(sCap(X,Y,Z,0,.018,.098,0,-.018,.128,.0125,.020),sEll(X,Y,Z,0,-.026,.130,.0285,.022,.024),.014),.018);d=smin(d,sEll(ax,Y,Z,.021,-.030,.117,.013,.011,.013),.010);d=smin(d,sEll(ax,Y,Z,.107,-.004,-.012,.014,.036,.026),.012);d=smin(d,sCap(x,y,z,0,1.45,-.01,0,1.60,.02,.072,.066),.04);return d-.0012*sin(Y*330)*exp(-(((Y-.062)/.018)**2))*(Z>.05?1:0)};
 face(B,c,F);
 // beard: overlapping silver locks gathered into one braid, moustache, side hair under the cap
 const HAIR=M.hair((x,y,z)=>mixc(0xe6e3dc,0x8f8a84,.45*(.5+.5*sin(x*160+y*40))+.25*smooth(1.62,1.5,y))),bw=(x,y,z,O)=>{const k=smooth(1.575,1.52,y),m=smooth(1.47,1.42,y),n=smooth(1.37,1.31,y);const jaw=exp(-((x/.07)**2))*smooth(1.545,1.60,y)*.0;O.push(rig.ix.head,1-k+jaw,rig.ix.br1,k*(1-m),rig.ix.br2,m*(1-n),rig.ix.br3,n)};
 const BD=(x,y,z)=>{const X=abs(x),Y=y-hy,Z=z-hz;let d=smin(sEll(X,Y,Z,0,-.115,.070,.082,.062,.062),sEll(X,Y,Z,.070,-.060,.038,.034,.062,.050),.05);d=smin(d,sEll(X,Y,Z,.090,.000,.012,.018,.050,.032),.03);d=smin(d,sCap(x,y,z,0,1.535,.135,0,1.47,.178,.062,.036),.05);d+=.0045*sin(x*170+sin(y*60)*1.2)*smooth(-.0,-.06,Y);return smax(d,-sEll(X,Y,Z,0,-.050,.125,.047,.026,.05),.018)};
 B.add(sdf(BD,[-.125,1.42,-.03,.125,1.74,.235],.0185,{ao:.02}),HAIR,(x,y,z,O)=>{const my=hy+c.mouth.y,l=exp(-((x/.05)**2))*exp(-(((my-.025-y)/.045)**2))*(y<my?1:0)*.9;const k=smooth(1.575,1.50,y);O.push(rig.ix.lipL,l,rig.ix.head,(1-l)*(1-k),rig.ix.br1,(1-l)*k)});
 for(const s of[-1,1])for(const[dx,dy,r]of[[0,0,.0135],[.004,-.010,.0105]]){const P=[[s*.004,hy-.046+dy,hz+.133],[s*(.024+dx),hy-.050+dy,hz+.129],[s*(.050+dx),hy-.066+dy,hz+.108],[s*(.066+dx),hy-.094+dy,hz+.084]];B.add(tube(P,t=>r*(.55+.6*sin(PI*min(1,t*1.15+.12)))*Math.pow(1-t*.97,.5),{seg:9,ring:7,rad:a=>1+.10*sin(a*4)}),HAIR,(x,y,z,O)=>{O.push(rig.ix.head,.75,rig.ix.lipU,.25)})}
 for(let k=0;k<3;k++){const P=[];for(let i=0;i<=16;i++){const t=i/16,a=t*TAU*2.3+k*TAU/3,w=lerp(.021,.0125,t);P.push([sin(a)*w,lerp(1.485,1.235,t),lerp(.186,.178,t)+sin(a*2)*w*.55])}B.add(tube(P,t=>lerp(.0215,.0135,t),{seg:22,ring:5}),HAIR,bw)}
 B.add(at(torus(.0185,.0065,12,6),0,1.232,.178,PI/2),M.brass(),'br3');for(let i=0;i<5;i++){const a=i/5*TAU;B.add(tube([[sin(a)*.008,1.232,.178+cos(a)*.008],[sin(a)*.016,1.205,.178+cos(a)*.016],[sin(a)*.007,1.170,.178+cos(a)*.007]],t=>.0085*(1-t*.9),{seg:4,ring:5}),HAIR,'br3')}
 for(const s of[-1,1])for(let i=0;i<4;i++){const z=hz+.045-i*.042,x=s*(.098-.012*i*i*.35);B.add(tube([[x*.96,hy+.055,z],[x*1.08,hy+.015,z-.004],[x*1.12,hy-.030-.01*i,z-.012],[x*1.02,hy-.062-.012*i,z-.010]],t=>.0165*(.6+.5*sin(PI*t))*Math.pow(1-t*.96,.5),{seg:7,ring:6}),HAIR,'head')}
 // slouchy knitted cap with a rolled ribbed brim
 const cp_=(u,v,q)=>{const a=u*TAU,s=sin(a),k=cos(a),t=v*PI*.5,R=lerp(1.0,.0,0);const y=sin(t)*.120,w=Math.pow(cos(t),.75);return q.set(s*.114*w*(1+.03*sin(a*5)*v),hy+.062+y-.035*v*v*(k<0?.4:0)+.012*sin(a*3)*v*(1-v),hz-.020-.045*v*v+k*(.128*w)*(1+.03*sin(a*4+1)*v))};
 B.add(surf(cp_,22,9,{wrap:1,out:[0,hy,hz]}),{...M.knit(CAP,-13)},'head');{const P=[];for(let i=0;i<16;i++){const a=i/16*TAU;P.push([sin(a)*.112,hy+.062+.010*cos(a),hz-.018+cos(a)*.129])}B.add(tube(P,.0165,{closed:1,seg:32,ring:8,fl:1.5,up:[0,1,0],rad:(a,t)=>1+.05*sin(t*TAU*32)}),M.knit(0x8a3d20,-13),'head')}
 // body: barrel chest, waistcoat, coat with lapels
 const TB=(x,y,z)=>{let d=smin(sEll(x,y,z,0,1.10,.030,.210,.185,.185),sEll(x,y,z,0,1.30,-.010,.222,.165,.150),.12);return smin(d,sCap(abs(x),y,z,.10,1.415,-.012,.205,1.405,-.012,.080,.078),.08)};
 B.add(sdf(legs2(c,.115,.088,.075,{hw:.185,hd:.150,bz:.0,cut:.33}),[-.28,.28,-.20,.28,1.02,.20],.056,{ao:.05}),M.cloth(0x4b4538,9),near(rig,['hips','thR','shR','thL','shL'],4));
 const CT=(x,y,z)=>TB(x,y,z)-.024+.004*sin(y*26+abs(x)*14)*smooth(.1,.2,abs(x));const wC=near(rig,['spine','chest','hips'],3);
 B.add(sdf((x,y,z)=>smax(CT(x,y,z),.985-y,.02),[-.33,.95,-.27,.33,1.56,.29],.058,{ao:.05}),M.wool((x,y,z)=>mixc(COAT,COATD,.35*smooth(1.2,1.0,y))),near(rig,['spine','chest'],3));
 // the coat falls open over a buttoned waistcoat
 const opn=y=>lerp(.055,.135,smooth(1.02,1.42,y));B.add(surf((u,v,q)=>{const y=lerp(.985,1.47,v);return march(CT,(u*2-1)*opn(y),y,.6,0,0,-1,q,.004)},6,11,{out:[0,1.2,0]}),M.wool(WAIST),wC);
 const{f:skF,W:skW}=skirt(B,c,{...M.wool((x,y,z)=>mixc(COAT,COATD,.6*smooth(.62,.44,y))),in:0x3a281d},{gap:.10,yw:1.0,w0:.90,zc:.012});
 // front edges, lapels and a big shearling collar
 for(const u of[0,1]){const s=u?-1:1,P=[],Q=[];for(let i=0;i<=7;i++){skF(u,1-i/7,o,.006);P.push(o.toArray())}B.add(tube(P,.012,{seg:14,ring:6,fl:.7}),M.wool(COATD),skW);for(let i=0;i<=6;i++){const y=lerp(1.0,1.45,i/6);march(CT,s*(opn(y)+.018*i/6),y,.6,0,0,-1,o,.006);Q.push(o.toArray())}
  B.add(tube(Q,t=>lerp(.014,.044,smooth(.40,.90,t))*(1-.85*smooth(.93,1,t)),{seg:12,ring:7,fl:.38,up:[0,0,1]}),M.wool(mixc(COAT,COATD,.4)),wC)}
 {const P=[];for(let i=0;i<=14;i++){const a=lerp(.36,TAU-.36,i/14);P.push([sin(a)*(.132-.03*max(0,cos(a))),1.500-.046*cos(a),cos(a)*(.122+.05*max(0,cos(a)))-.006])}B.add(tube(P,t=>.050*Math.pow(sin(PI*clamp(t,.012,.988)),.38),{seg:22,ring:8,rad:(a,t)=>1+.07*sin(a*7+t*60)+.05*sin(t*95)}),{...M.felt(0xd8c9a8,5),b:1.6},near(rig,['chest','neck'],4))}
 // patches, stitched on
 const patch=(cx,cy,w,h,col,side,rot=0)=>{const sg=side,S=(u,v,q,off)=>{const a=(u-.5)*w,b=(v-.5)*h,x=cx+a*cos(rot)-b*sin(rot),y=cy+a*sin(rot)+b*cos(rot);return march(CT,x,y,sg*.5,0,0,-sg,q,off)};B.add(surf((u,v,q)=>S(u,v,q,.007),4,4,{out:[0,1.2,0]}),M.cloth(col,8),wC);const P=[];for(const[u,v]of[[.08,.08],[.5,.06],[.92,.08],[.94,.5],[.92,.92],[.5,.94],[.08,.92],[.06,.5]]){S(u,v,o,.010);P.push(o.toArray())}B.add(stitch(P,14,.0032,.55,1),M.plain(0xe4d3a4,.8),wC)};
 patch(.135,1.09,.105,.095,0x7d8a5b,1,.12);patch(-.09,1.28,.13,.12,0x9a6a3a,-1,-.15);patch(.10,1.12,.10,.11,0x4e6d78,-1,.2);
 for(const y of[1.05,1.13,1.21])B.add(at(lathe([[1e-5,.008],[.012,.007],[.016,0]],8),...march(CT,.0,y,.5,0,0,-1,o,.004).toArray(),PI/2),M.brass(),wC);
 B.add(girdle(CT,.992,.012,.031,.011),M.leather(0x4b2d19),'hips');B.add(at(tube([[-.034,-.026,0],[.034,-.026,0],[.034,.026,0],[-.034,.026,0]],.0065,{closed:1,seg:16,ring:6}),...march(CT,0,.995,.6,0,0,-1,o,.026).toArray()),M.brass(),'hips');
 for(const[k,s]of SD){B.add(sleeve(c,k,.098,.078,.068,{fold:.085,res:.066}),M.wool((x,y)=>mixc(COAT,COATD,.4*smooth(1.12,1.0,y))),near(rig,['ua'+k,'fa'+k],5));B.add(cuff(c,k,.058,.024,.93),{...M.felt(0xd8c9a8,5),b:1.6},'fa'+k)}
 hands(B,c);adultBoots(B,c,M.leather(0x4a2f1c),M.rubber(0x231a14),{h:.36,top:.31,trim:M.felt(0xbfae8a,5)});
headUp(B,c,1.17,1.50,1.60);
 return{rig,g:B.done()}}
const staffGeo=()=>{const B=new Build();B.add(tube([[0,-1.06,0],[.012,-.7,.006],[-.010,-.3,-.004],[.006,.1,.006],[-.004,.42,0],[.012,.60,.0],[.055,.70,0],[.105,.68,0],[.112,.61,0],[.078,.575,0]],t=>lerp(.0165,.024,smooth(0,.7,t))*(t>.9?1-(t-.9)*4:1)*(1+.07*sin(t*47)+.05*sin(t*83)),{seg:34,ring:7,rad:(a,t)=>1+.06*sin(a*3+t*20)}),M.wood((x,y)=>mixc(0x7a5230,0x4a3120,.5+.5*sin(y*31)),-4));B.add(at(cyl(.021,.019,.07,10,.004),0,-1.065,0),M.iron());for(let i=0;i<7;i++)B.add(at(torus(.0265,.0055,8,4),.0,-.045+i*.0115,.002,PI/2+.10*(i%2?1:-1)),M.leather(0x6b3a1c));B.add(tube([[.024,.42,.01],[.040,.36,.018],[.036,.30,.014]],.0035,{seg:5,ring:4}),M.leather(0x6b3a1c));for(const[y,l]of[[.29,.075],[.31,.06]])B.add(at(tube([[0,0,0],[.012,-l*.5,.004],[0,-l,0]],t=>.012*sin(PI*clamp(t,.05,.97)),{seg:6,ring:6,fl:.25}),.036,y,.014,0,l*9),M.felt(0xb4622d));return B.done()};
export function makeBram(A){detailTex(A);const{rig,g}=memo('bram',bramGeo),p=new Person('bram',BRAM,rig,g),b=p.r.b,ix=rig.ix,st=Array.from({length:8},()=>new Spring(120,13)),b1=new Spring(45,5),b2=new Spring(40,5);
 const staff=mesh(memo('staff',staffGeo));p.bodyB.add(staff);p.staff=staff;let sw=1;const book=bookRig();p.bodyB.add(book.root);book.root.visible=false;p.book=book;const L=p.L;let gs=1;
 BRAM.idleArms=(p,w,t)=>{};
 const base=p.arm.bind(p);p.pre=0;
 // the staff hand: steady in front, planting with the left foot
 const oS=p.S;p.staffPose=(w)=>{const ph=p.ph,mv=smooth(.05,.9,p.sp),q=(ph+.5)%1,z=.42+.16*cos(TAU*ph)*mv;base(0,BRAM.shX/L+.20,-.52+.03*max(0,sin(TAU*q))*mv,z,.04+.20*cos(TAU*ph)*mv,.05,-.02,w,.8,-.6,-.6,1)};
 p.post=(dt,s,t)=>{skirtPose(p,dt,st);const W=p.w;const h=p.B.W[ix.head];b[ix.br1].rotation.x=b1.to(-(p.P[9]+p.P[12]+p.P[15])*.9+.03*sin(t*1.2)-.05*p.mo+max(0,-b[ix.head].rotation.x)*.3-(b[ix.neck].rotation.x+b[ix.head].rotation.x)*.75,dt);b[ix.br2].rotation.x=b2.to(.10*sin(TAU*p.ph*2)*min(1,p.sp)+b[ix.br1].rotation.x*.15,dt);b[ix.br3].rotation.x=b[ix.br2].rotation.x*1.2;b[ix.br2].rotation.z=.06*sin(TAU*p.ph)*min(1,p.sp)+.02*sin(t*.9);bookPose(p,book,dt);
  const f=p.staffW,R=p.arms[0];qG.setFromEuler(eA.set(PI/2-.03,.35,0,'YXZ'));v1.set(-.42,.03,.15);staff.position.copy(v1).lerp(R.P,f);staff.quaternion.copy(qG).slerp(R.Q,f);staff.visible=s.staff!==false};
 return p}
// ───────────────────────── Captain Isla, Wren's mom
const MOM={H:1.70,hipY:.885,hipX:.088,kneeY:.485,kneeX:.092,kneeZ:.012,ankY:.098,ankX:.094,ankZ:-.018,foot:.245,spineY:.985,chestY:1.13,neckY:1.415,neckZ:-.004,headY:1.485,hc:[0,1.590,.022],hw:.14,hh:.155,hd:.15,res:.0162,
 shX:.158,shY:1.350,shZ:-.008,ua:.272,fa:.242,hand:.172,chub:.86,handRes:.125,backZ:.14,
 eye:{x:.0385,y:.004,z:.0790,r:.0268,c:0x6f4520,out:.10,lid:.50,low:.58,lash:.10,iris:1.12},lidU:.86,lidL:.34,mouth:{y:-.063,w:.031,z:.11,curve:.0078,r:.0040,lipU:1,lipL:1.3},brow:{in:.022,out:.035,y:.036,arch:.010,drop:.006,r:.0052},
 blushK:.55,skin:0xbd7e55,blush:0xc0533d,lip:0xa8433a,cheek:[.058,-.032,.032],nose:[-.028,.122,.016],hair:0x2a180f,
 walk:2.0,run:3.8,maxF:2.5,waddle:.035,stoop:.0,stance:-.01,toeOut:.10,kneeOut:.08,armOut:.14,butt:.115,kneeR:.065,thighL:.40,prayX:-.003,prayZ:.52,bookW:.150,bookY:-.60,bookZ:.70,aimO:[.12,-.04,.74],mr:[.34,.34],side:.24,hem:.40,skirtR:[.225,.185]};
MOM.bones={...adultBones(MOM),h1:['head',0,1.62,-.09],h2:['h1',.01,1.50,-.15],h3:['h2',.03,1.38,-.19,.05,1.26,-.22],sc1:['chest',-.05,1.40,-.08],sc2:['sc1',-.08,1.26,-.17,-.10,1.10,-.22]};
function momGeo(){const c=MOM,rig=humanRig(c),B=new Build(rig),[hx,hy,hz]=c.hc,o=V();const TEAL=0x1f6468,TEALD=0x123f45,CREAM=0xe6d8b8,HR=c.hair;
 const F=(x,y,z)=>{const X=x-hx,Y=y-hy,Z=z-hz,ax=abs(X);let d=smin(sEll(X,Y,Z,0,.030,-.016,.092,.104,.106),sEll(X,Y,Z,0,-.040,.030,.068,.072,.066),.06);d=smin(d,sEll(ax,Y,Z,.046,-.026,.058,.030,.028,.028),.04);d=smin(d,sEll(X,Y,Z,0,-.092,.066,.026,.020,.022),.035);d=smax(d,-sEll(ax,Y,Z,.040,.004,.118,.030,.024,.026),.024);d=smin(d,smin(sCap(X,Y,Z,0,.010,.090,0,-.022,.106,.0085,.0105),sEll(X,Y,Z,0,-.028,.108,.0165,.0125,.0145),.010),.016);d=smin(d,sEll(X,Y,Z,0,-.064,.086,.030,.017,.018),.02);d=smin(d,sEll(ax,Y,Z,.094,-.002,-.008,.011,.028,.020),.010);return smin(d,sCap(x,y,z,0,1.38,-.012,0,1.53,.004,.050,.046),.032)};
 face(B,c,F);
 // hair: thick wind-tossed waves swept back over one shoulder
 const HM=M.hair((x,y,z)=>mixc(HR,0x6b3f22,.35*smooth(.2,1,sin(x*70+z*50+y*12)*.5+.5)*smooth(1.75,1.45,y)+.10)),wh=(x,y,z,O)=>{const k=smooth(1.60,1.52,y)*(z<.06?1:.35),m=smooth(1.50,1.42,y),n=smooth(1.38,1.30,y);O.push(rig.ix.head,1-k,rig.ix.h1,k*(1-m),rig.ix.h2,k*m*(1-n),rig.ix.h3,k*m*n)};
 const HC=(x,y,z)=>{const X=x-hx,Y=y-hy,Z=z-hz;let d=smin(sEll(X,Y,Z,0,.044,-.030,.108,.112,.112),sEll(X,Y,Z,.01,-.075,-.085,.100,.150,.068),.06);d+=.0035*sin(Math.atan2(X,Y+.02)*16+Z*30);return smax(d,-smin(sEll(X,Y,Z,0,-.035,.125,.082,.098,.085),sEll(X,Y,Z,0,-.14,.03,.075,.09,.075),.04),.02)};
 B.add(sdf(HC,[-.13,1.34,-.19,.14,1.77,.12],.025,{ao:.02}),HM,'head');
 const strand=(P,r,seg=10)=>B.add(tube(P,t=>r*(.45+.65*sin(PI*min(1,t*.95+.15)))*Math.pow(1-t*.985,.42),{seg,ring:7,fl:.62,rad:a=>1+.09*sin(a*4)}),HM,wh);
 for(const[x,z,r,sx,l]of[[-.085,-.05,.030,-.02,.95],[-.06,-.10,.036,.0,1.1],[-.02,-.13,.040,.02,1.2],[.03,-.13,.040,.05,1.18],[.07,-.10,.036,.08,1.08],[.095,-.05,.030,.09,.98],[.0,-.10,.034,.045,1.25]])strand([[x*.8,1.66,z*.7],[x*1.12,1.58,z*1.15],[x*1.0+sx*.3,1.48,z*1.2-.02],[x*.95+sx*.8+.015,1.48-.12*l,z*1.1-.045],[x*.8+sx*1.3,1.48-.21*l,z*1.0-.080],[x*.7+sx*1.9+.01,1.48-.28*l,z*.9-.115]],r*1.18,11);
 for(const[a,b2,d,r]of[[[-.012,1.700,.075],[.040,1.695,.108],[.082,1.640,.094],.0165],[[-.020,1.700,.070],[-.055,1.680,.102],[-.088,1.625,.080],.0150],[[.030,1.705,.066],[.078,1.690,.082],[.100,1.630,.062],.0150]]){const e=d[0]>0?1:-1;B.add(tube([a,b2,d,[d[0]*1.10,d[1]-.075,d[2]-.026],[d[0]*1.02+e*.012,d[1]-.150,d[2]-.034]],t=>r*(.5+.6*sin(PI*min(1,t+.12)))*Math.pow(1-t*.98,.45),{seg:11,ring:6,fl:.7,rad:q=>1+.08*sin(q*4)}),HM,(x,y,z,O)=>{const k=smooth(1.60,1.50,y)*.5;O.push(rig.ix.head,1-k,rig.ix.h1,k)})}
 // goggles pushed up on the forehead
 const gy=1.690,gz=.098;for(const s of[-1,1]){const g=(q)=>at(at(q,0,0,0,0,s*.36,0),s*.036,gy,gz,-.42);B.add(g(lathe([[.020,0],[.029,0],[.031,.004],[.031,.020],[.027,.025],[.0225,.025],[.0225,.016]],14)&&at(lathe([[.020,0],[.029,0],[.031,.004],[.031,.020],[.027,.025],[.0225,.025],[.0225,.016]],14),0,0,0,PI/2)),M.brass(),'head');B.add(g(at(lathe([[1e-5,.021],[.013,.0195],[.0228,.016]],12),0,0,0,PI/2)),{c:0x173c44,k:0,s:9,r:.06,m:.2,cc:1,b:0},'head')}
 B.add(rod([-.012,gy+.008,gz+.018],[.012,gy+.008,gz+.018],.005,.005,6),M.brass(),'head');{const P=[];for(let i=0;i<=16;i++){const a=lerp(.55,TAU-.55,i/16);P.push([sin(a)*.112,gy-.002+.018*(1-cos(a))*.5-.02*(cos(a)<0?-cos(a):0),hz-.028+cos(a)*.124])}B.add(tube(P,.0115,{seg:26,ring:6,fl:.35,up:[1,0,0]}),M.leather(0x5b3318),'head')}
 // clothes
 const TB=(x,y,z)=>{const ax=abs(x);let d=smin(sEll(x,y,z,0,1.03,.0,.142,.13,.112),sEll(x,y,z,0,1.235,-.004,.150,.15,.112),.10);d=smin(d,sEll(ax,y,z,.060,1.235,.066,.062,.062,.055),.05);return smin(d,sCap(ax,y,z,.05,1.352,-.010,.148,1.345,-.010,.052,.056),.05)};
 B.add(sdf(legs2(c,.080,.064,.056,{hw:.120,hd:.100,cut:.36}),[-.22,.31,-.16,.22,.99,.16],.046,{ao:.04}),M.cloth(0x5a4632,11),near(rig,['hips','thR','shR','thL','shL'],4));
 const CT=(x,y,z)=>TB(x,y,z)-.015+.003*sin(y*34+abs(x)*20)*smooth(.07,.14,abs(x)),wC=near(rig,['spine','chest','hips'],3),opn=y=>lerp(.004,.068,Math.pow(clamp((y-1.03)/.33),.85));
 B.add(sdf((x,y,z)=>smax(CT(x,y,z),.955-y,.02),[-.24,.92,-.17,.24,1.45,.19],.038,{ao:.04}),M.wool((x,y,z)=>mixc(TEAL,TEALD,.4*exp(-(((y-1.02)/.05)**2)))),near(rig,['spine','chest'],3));
 B.add(surf((u,v,q)=>{const y=lerp(1.03,1.40,v);return march(CT,(u*2-1)*opn(y),y,.5,0,0,-1,q,.009)},6,10,{out:[0,1.15,0]}),M.cloth(CREAM,14),wC);
 const{f:sf,W:sW}=skirt(B,c,{...M.wool((x,y,z)=>mixc(TEAL,TEALD,.45*smooth(.6,.4,y))),in:0xb7792f},{gap:.16,yw:.968,w0:.745,nu:34});
 const GOLD=0xc99a45;for(const u of[0,1]){const s=u?-1:1,P=[],Q=[];for(let i=0;i<=7;i++){sf(u,1-i/7,o,.004);P.push(o.toArray())}B.add(tube(P,.0072,{seg:14,ring:5}),M.cloth(GOLD,20),sW);for(let i=0;i<=8;i++){const y=lerp(.965,1.405,i/8);march(CT,s*(opn(y)+.012*smooth(1.1,1.35,y)+.002),y,.5,0,0,-1,o,.009);Q.push(o.toArray())}
  B.add(tube(Q,t=>lerp(.009,.034,smooth(.35,.88,t))*(1-.85*smooth(.93,1,t)),{seg:13,ring:7,fl:.30,up:[0,0,1]}),M.wool(mixc(TEAL,TEALD,.5)),wC);
  for(let i=0;i<4;i++){const y=1.03+i*.062;march(CT,s*(opn(y)+.042+.006*i),y,.5,0,0,-1,o,.001);const q=at(at(lathe([[1e-5,.007],[.008,.0065],[.0105,.003],[.011,0]],8),0,0,0,PI/2),o.x,o.y,o.z,0,s*.3);B.add(q,M.brass(),wC)}
 }
 {const P=[];for(let i=0;i<20;i++){const u=i/19;sf(u,.965,o,.007);P.push(o.toArray())}B.add(tube(P,.0062,{seg:40,ring:5}),M.cloth(GOLD,20),sW)}
 B.add(girdle(CT,.968,.008,.026,.009),M.leather(0x5b3318),'hips');B.add(at(tube([[-.024,-.020,0],[.024,-.020,0],[.024,.020,0],[-.024,.020,0]],.005,{closed:1,seg:14,ring:5}),...march(CT,0,.972,.5,0,0,-1,o,.018).toArray()),M.brass(),'hips');
 // silk scarf knotted at the neck, tail streaming behind
 {const P=[];for(let i=0;i<=12;i++){const a=lerp(-2.7,2.9,i/12);P.push([sin(a)*.072,1.412+.012*sin(a*2)-.016*cos(a),cos(a)*.068-.004])}B.add(tube(P,t=>.030*Math.pow(sin(PI*clamp(t,.02,.98)),.35),{seg:22,ring:8,rad:(a,t)=>1+.09*sin(a*5+t*20)}),{...M.cloth(0xd9822f,18),r:.6,sh:.9},near(rig,['chest','neck'],3));
  B.add(surf((u,v,q)=>q.set(lerp(-.035,.035,u)*(1+.5*v)-.05-.06*v+.012*sin(v*9),1.40-.32*v,-.078-.14*v-.02*sin(v*7+u*2)+.01*sin(u*TAU)),4,10,{th:.004,out:[0,1.2,.1]}),{...M.cloth((x,y)=>y<1.12?0xe9c46a:0xd9822f,18),r:.6,sh:.9},(x,y,z,O)=>{const k=smooth(1.32,1.20,y);O.push(rig.ix.sc1,1-k,rig.ix.sc2,k)})}
 for(const[k,s]of SD){B.add(sleeve(c,k,.066,.052,.046,{fold:.075,res:.036}),M.wool((x,y)=>mixc(TEAL,TEALD,.35*smooth(1.1,1.0,y))),near(rig,['ua'+k,'fa'+k],5));B.add(cuff(c,k,.0405,.0145,.92),M.wool(TEALD),'fa'+k);B.add(cuff(c,k,.0515,.0035,.875),M.cloth(GOLD,20),'fa'+k)}
 hands(B,c);adultBoots(B,c,M.leather(0x6b3d20),M.rubber(0x2a1a12),{h:.385,top:.29,trim:M.leather(0x4a2814)});headUp(B,c,1.20,1.43,1.53);
 return{rig,g:B.done()}}
export function makeMom(A){detailTex(A);const{rig,g}=memo('mom',momGeo),p=new Person('mom',MOM,rig,g),b=p.r.b,ix=rig.ix,st=Array.from({length:8},()=>new Spring(110,11)),h=[1,2,3].map(()=>new Spring(50,5)),c1=new Spring(40,4);const book=bookRig();p.bodyB.add(book.root);book.root.visible=false;p.book=book;
 p.post=(dt,s,t)=>{skirtPose(p,dt,st);const wind=.10+.05*sin(t*1.3)+.03*sin(t*3.1)+min(.7,p.sp*.10),hd=b[ix.head].rotation.x+b[ix.neck].rotation.x;b[ix.h1].rotation.x=h[0].to(wind*.45-hd*.7,dt);b[ix.h2].rotation.x=h[1].to(wind*.8+.05*sin(t*2.2),dt);b[ix.h3].rotation.x=h[2].to(wind+.08*sin(t*2.2-.8),dt);b[ix.h2].rotation.z=.05*sin(t*1.7);b[ix.h3].rotation.z=.10*sin(t*1.7-.9);b[ix.sc1].rotation.x=c1.to(wind*1.1,dt);b[ix.sc2].rotation.x=.5*wind+.12*sin(t*3.3-1);b[ix.sc2].rotation.z=.12*sin(t*2.4);bookPose(p,book,dt)};
 return p}

// ───────────────────────── four-legged friends: shared skeleton and movement
function quadRig(c){const{sh,L,wx,hx}=c,u=c.u,[,hy,hz]=c.hc,e=c.eye,d={body:[null,0,0,0],hips:['body',0,.86*sh,-L],spine:['hips',0,.86*sh,-L*.30],chest:['spine',0,.86*sh,L*.42],neck:['chest',0,c.nk[0],c.nk[1]],head:['neck',0,c.hp[0],c.hp[1],0,hy,hz],jaw:['head',0,hy-.38*u,hz+.25*u,0,hy-.6*u,hz+(.7+c.ml)*u]};
 for(const[k,s]of SD){for(const n of['ey','ul','ll'])d[n+k]=['head',s*e.x,hy+e.y,hz+e.z];d['br'+k]=['head',s*e.x,hy+e.y+.25*u,hz+e.z];const E=c.ear[k]||c.ear;d['ea'+k]=['head',s*E.p[0][0]*u,hy+E.p[0][1]*u,hz+E.p[0][2]*u];const m=E.p[E.p.length>>1],q=E.p[E.p.length-1];d['eb'+k]=['ea'+k,s*m[0]*u,hy+m[1]*u,hz+m[2]*u,s*q[0]*u,hy+q[1]*u,hz+q[2]*u];
  const f=c.fl,h=c.bl;d['ua'+k]=['chest',s*wx,f[0][0]*sh,f[0][1]*sh+L];d['fa'+k]=['ua'+k,s*wx,f[1][0]*sh,f[1][1]*sh+L];d['pa'+k]=['fa'+k,s*wx,f[2][0]*sh,f[2][1]*sh+L,s*wx,.03*sh,f[2][1]*sh+L+.12*sh];
  d['th'+k]=['hips',s*hx,h[0][0]*sh,h[0][1]*sh-L];d['sk'+k]=['th'+k,s*hx*1.06,h[1][0]*sh,h[1][1]*sh-L];d['mt'+k]=['sk'+k,s*hx*1.06,h[2][0]*sh,h[2][1]*sh-L];d['pw'+k]=['mt'+k,s*hx*1.06,h[3][0]*sh,h[3][1]*sh-L,s*hx*1.06,.03*sh,h[3][1]*sh-L+.12*sh]}
 let p='hips';c.tail.forEach((q,i)=>{if(i<c.tail.length-1){const n=c.tail[i+1];d['t'+i]=[p,...q,...n];p='t'+i}});return new Rig({...d,...c.bones})}
class Quad{
 constructor(id,c,rig,g){this.c=c;this.id=id;this.root=new T.Group();this.root.name=id;this.height=c.H;const r=this.r=skinned(this.root,rig,g,ub(),c.H);this.mesh=r.mesh;this.ix=rig.ix;const B=this.B=new Body(rig,r);this.nt=c.tail.length-1;
  this.legs=[];for(const[k,s]of SD){this.legs.push({f:1,k,s,l:B.limb('f'+k,'ua'+k,'fa'+k,'pa'+k,V(0,0,-1))});this.legs.push({f:0,k,s,l:B.limb('h'+k,'th'+k,'sk'+k,'mt'+k,V(0,0,1)),pw:rig.ix['pw'+k]})}// RF RH LF LH
  for(const q of this.legs){q.p0=rig.bp[q.l.e].clone();q.m=q.f?null:rig.bp[q.pw].clone().sub(q.p0);q.g=q.f?q.p0.clone():rig.bp[q.pw].clone()}
  this.head=new T.Object3D();this.head.position.set(0,c.hc[1]-c.hp[0],c.hc[2]-c.hp[1]);r.b[this.ix.head].add(this.head);this.back=new T.Object3D();this.back.position.set(0,.2*c.sh,-.2*c.L);r.b[this.ix.chest].add(this.back);this.mouth=new T.Object3D();this.mouth.position.set(0,-.5*c.u,(.6+c.ml)*c.u+c.hc[2]-c.hp[1]);r.b[this.ix.head].add(this.mouth);
  this.t=Math.random()*20;this.ph=0;this.sp=0;this.W={sit:0,sleep:0,talk:0,happy:0,pray:0,dig:0,beg:0,shake:0,point:0};this.blink=w0();this.bl=0;this.gt=0;this.gx=this.gy=0;this.jw=0;this.lk=this.ly=this.lp=0;this.py=0;this.se=[0,1].map(()=>new Spring(75,6));this.st=c.tail.map(()=>new Spring(60,6));this.ns=new Spring(60,8)}
 update(dt,s={}){dt=min(dt,.1);const c=this.c,B=this.B,b=this.r.b,ix=this.ix,W=this.W,sh=c.sh,t=this.t+=dt,L=c.L,pose=s.pose;const d=(k,v,r=6)=>{W[k]=damp(W[k],v?+v:0,r,dt)};
  d('sit',(s.sit||0)>.5||pose==='sit'||pose==='pray'||pose==='read'||pose==='eat'?1:0);d('sleep',pose==='sleep'||pose==='lie'?1:0,4);d('talk',s.talk,14);d('happy',max(s.happy||0,pose==='cheer'?1:0));d('pray',pose==='pray');d('dig',pose==='dig',8);d('shake',pose==='shake',10);
  const sp=this.sp=damp(this.sp,abs(s.speed||0),9,dt),mv=smooth(.03,.35*c.walk,sp),tr=smooth(c.walk*.8,c.walk*1.5,sp),ga=c.gallop===0?0:smooth(c.run*.8,c.run*1.3,sp),st=lerp(lerp(.66,.50,tr),.34,ga),Cl=sh*(1.25+.55*min(2,sp/c.walk)+1.5*ga),fr=min(sp/Cl,c.maxF),A=min(Cl*st*.5,sh*(.40+.16*ga));this.ph=(this.ph+fr*dt)%1;const ph=this.ph;
  const br=sin(t*(W.sleep>.5?1.4:c.br||3)),idle=1-mv,sit=W.sit*(1-W.sleep),sl=W.sleep,happy=W.happy,ry=this.root.rotation.y;let dy=ry-this.py;this.py=ry;if(abs(dy)>1)dy=0;const turn=clamp(dy/max(dt,.004),-5,5);
  const g2=sin(TAU*ph),c2=cos(TAU*2*ph),bn=(lerp(.012,.030,tr)*c2*(1-ga)+.07*ga*sin(TAU*ph+.6))*sh*mv*(c.bounce||1),hop=happy*idle*abs(sin(t*7))*.05*sh*(1-sit*.6);
  // trunk
  const sitA=c.sitA||.62;let hy=-.02*sh*mv+bn*.7+hop,hz=0,hp=.10*ga*sin(TAU*ph)*mv+.012*mv*g2,sp1=-.12*ga*sin(TAU*ph+.5)*mv,cp=-.10*ga*sin(TAU*ph+.5)*mv,cy=.05*g2*mv*(1-ga),nx=0,ny=0,nz=0;const lk1=noise(t*.25,c.sh*9),lk2=noise(t*.22,c.sh*19+4);
  hy=lerp(hy,-(.86-(c.sitH||.36))*sh,sit);hz=lerp(hz,c.sitZ===undefined?.10*sh:c.sitZ*sh,sit);hp=lerp(hp,-sitA,sit);sp1=lerp(sp1,-.02,sit);cp=lerp(cp,.10,sit);
  hy=lerp(hy,-(.86-(c.lieH||.30))*sh,sl);hp=lerp(hp,-.03,sl);sp1=lerp(sp1,.02,sl);cp=lerp(cp,.03+.012*br,sl);
  const dg=W.dig,dq=sin(t*17);if(dg>.01){hy+=(.04+.015*dq)*sh*dg;hp+=.42*dg;sp1+=.06*dg;cp+=.05*dg;nx+=.10*dg;cy+=.10*sin(t*8.5)*dg}
  B.rot(ix.body,0,0,sl*(c.lieR||0));b[ix.body].position.set(0,0,0);B.fk(ix.body);const o=B.off[ix.hips];b[ix.hips].position.set(o.x+.02*sh*g2*mv+.015*sh*sin(t*9)*happy*idle,o.y+hy,o.z+hz);B.rot(ix.hips,hp,-cy+.10*sin(t*9)*happy*idle,.05*g2*mv*(1-ga)+.35*W.shake*sin(t*26));B.fk(ix.hips);B.rot(ix.spine,sp1,cy+turn*.05,.3*W.shake*sin(t*26-.8));B.fk(ix.spine);b[ix.chest].position.y=B.off[ix.chest].y+.004*sh*br;B.rot(ix.chest,cp,cy*.6+turn*.05,-.04*g2*mv+.3*W.shake*sin(t*26-1.4));B.fk(ix.chest);
  // neck and head: keep the gaze level whatever the back is doing
  const lean=hp+sp1+cp;nx+=-lean*.62+.03*c2*mv+lk2*.10*idle+.02*br*idle;ny=lk1*.55*idle*(1-W.talk*.5);nz=lk2*.16*idle*(1-sl);if(W.talk>.01){nx+=(-.06+.07*sin(t*6.1))*W.talk;nz+=.14*sin(t*1.9)*W.talk}
  let ly=0,lp=0;if(s.look){mI.copy(this.root.matrixWorld).invert();v1.copy(s.look).applyMatrix4(mI);v1.y-=c.hc[1];v1.z-=c.hc[2];ly=clamp(Math.atan2(v1.x,v1.z),-1.1,1.1);lp=clamp(-Math.atan2(v1.y,hypot(v1.x,v1.z)),-.9,.7);this.lk=damp(this.lk,1,6,dt)}else this.lk=damp(this.lk,0,5,dt);this.ly=damp(this.ly,ly,6,dt);this.lp=damp(this.lp,lp,6,dt);const lw=this.lk*(1-W.pray)*(1-sl);nx=lerp(nx,this.lp*.8-lean*.6,lw);ny=lerp(ny,this.ly*.85,lw);nz+=c.tilt*lw*sin(t*.5)*.5;
  nx=lerp(nx,.95-lean*.55+.01*br,W.pray);ny*=1-W.pray;nz*=1-W.pray;nx=lerp(nx,c.lieN===undefined?.98:c.lieN,sl);ny=lerp(ny,.12,sl);const chin=lerp(0,-.62,sl)+W.pray*.12;
  B.rot(ix.neck,nx*.6+.08*ga*mv,ny*.5,nz*.4);B.fk(ix.neck);B.rot(ix.head,nx*.4+chin-.05*ga*mv,ny*.5,nz*.6+.3*W.shake*sin(t*26-2));B.fk(ix.head);
  // legs: each foot has its own beat; walk → trot → gallop only shifts the beats
  for(let i=0;i<4;i++){const G=this.legs[i],F=G.f,sd=G.s,wk=F?(sd<0?.75:.25):(sd<0?.5:0),tt=F?(sd<0?0:.5):(sd<0?.5:0),gl=F?(sd<0?.52:.62):(sd<0?0:.10),of=lerp(lerp(wk,tt>=.5||wk<.5?tt:1,tr),gl,ga),pp=(ph+of)%1;let z,y=0,p=0;if(pp<st){const q=pp/st;z=A*(1-2*q);p=smooth(.7,1,q)*.5}else{const q=(pp-st)/(1-st);z=lerp(-A,A,q*q*(3-2*q));y=sh*(.13+.10*tr+.05*ga)*Math.pow(sin(PI*q),1.1)*(c.lift||1);p=lerp(.9,-.15,smooth(0,.9,q))}
   let fx=G.g.x,fy=G.g.y+y*mv,fz=G.g.z+z*mv,mp=F?0:-p*.5*mv,pp_=p*mv;
   if(sit>.01){if(F){const zt=B.W[G.l.u].z+(c.sitF||.02)*sh;fz=lerp(fz,zt,sit);fx=lerp(fx,G.g.x*.92,sit)}else{const zt=B.W[G.l.u].z+(c.sitB||.36)*sh;fz=lerp(fz,zt,sit);fx=lerp(fx,G.g.x*1.45,sit);mp=lerp(mp,c.sitM||1.15,sit)}}
   if(sl>.01){if(F){fz=lerp(fz,B.W[G.l.u].z+.42*sh,sl);fx=lerp(fx,G.g.x*1.15,sl)}else{fz=lerp(fz,B.W[G.l.u].z+.30*sh,sl);fx=lerp(fx,G.g.x*1.7,sl);mp=lerp(mp,1.25,sl)}}
   if(dg>.01&&F){const q=sin(t*17+(sd<0?0:PI));fz=lerp(fz,G.g.z+(.20+.24*q)*sh,dg);fy=lerp(fy,G.g.y+max(0,cos(t*17+(sd<0?0:PI)))*.30*sh-.02*sh,dg);pp_=lerp(pp_,.5+.5*q,dg)}
   if(c.paw&&F&&sd<0&&happy>.2&&sit>.6){const k=smooth(.2,.8,happy)*sit*smooth(.0,.3,noise(t*.4,2)+.15);fy=lerp(fy,G.g.y+(.42+.08*sin(t*10))*sh,k);fz+=.16*sh*k;pp_=lerp(pp_,-.4,k)}
   if(F){vT.set(fx,fy,fz);qT.setFromEuler(eA.set(pp_,0,0,'YXZ'));vP.set(sd*.10,0,-1);if(sl>.01)vP.y=lerp(0,.35,sl);B.reach(G.l,vT,vP,qT)}
   else{qT.setFromEuler(eA.set(mp,sd*(.35*sit+.5*sl),0,'YXZ'));v1.copy(G.m).applyQuaternion(qT);vT.set(fx-v1.x,fy-v1.y,fz-v1.z);vP.set(sd*(.15+.9*sit+sl),.2*sit,1);B.reach(G.l,vT,vP,qT);B.rot(G.pw,-mp+pp_,0,0)}}
  // tail
  const wag=c.wag*(.35+1.15*happy+.25*W.talk)*(1-sl*.9)*(1-W.pray*.8),wf=t*(5+9*happy),up=c.tu+.55*happy-.35*sl+.25*mv-.25*W.pray;for(let i=0;i<this.nt;i++){const q=b[ix['t'+i]];q.rotation.x=this.st[i].to((i?.12:1)*(-up+(i?0:-hp*.6+sit*.9))+.05*c2*mv,dt);q.rotation.y=wag*sin(wf-i*.8)*(i?.55:.8)+.08*turn*.3}
  // ears and jaw
  const eb=.10*c2*mv+.20*ga*sin(TAU*ph)*mv+.05*sin(t*1.3)+.10*sin(t*6)*W.talk*.4;for(let a=0;a<2;a++){const[k,sd]=SD[a],E=c.ear[k]||c.ear,x=this.se[a].to((eb-(nx*.6)*(E.up?0:.7)+.25*ga*mv+(a?.1:0)*lk1)*(E.fl||1),dt);const tw=max(0,noise(t*.9,a*7+3)-.45)*1.2*(1-sl);b[ix['ea'+k]].rotation.set(E.up?-.22*happy*0-.35*sl-.2*ga*mv+x*.15:x*.55,0,sd*(-(E.up?tw*.5:.0)+.10*happy+(E.up?0:x*.25)+(c.flap||0)*sin(t*1.6)*(1-mv*.4)));b[ix['eb'+k]].rotation.set(x*.8,0,sd*x*.35)}
  const pant=c.pant*(1-sl)*(1-W.pray)*(.45+.55*max(smooth(0,2,sp),happy))*(.75+.25*sin(t*9));this.jw=damp(this.jw,max(pant,W.talk*(.12+.38*abs(sin(t*8.6+sin(t*3)*1.4)))),20,dt);b[ix.jaw].rotation.x=this.jw;if(ix.tg!==undefined){b[ix.tg].rotation.x=-.2+.12*sin(t*9);b[ix.tg].scale.z=.35+.65*smooth(.05,.22,this.jw)}
  this.blink-=dt;if(this.blink<0){this.bl=1;this.blink=w0()}this.bl=max(0,this.bl-dt*6);let cl=this.bl>0?smooth(0,.8,1-abs(this.bl*2-1)):0;cl=max(cl,sl,W.pray);this.gt-=dt;if(this.gt<0){this.gt=.5+Math.random()*2;this.gx=(Math.random()-.5)*.4;this.gy=(Math.random()-.5)*.2}
  for(const[k,sd]of SD){const e=b[ix['ey'+k]];e.rotation.x=damp(e.rotation.x,this.gy*(1-lw),22,dt);e.rotation.y=damp(e.rotation.y,this.gx*(1-lw),22,dt);b[ix['ul'+k]].rotation.x=cl*(c.lidU||.95)+.06*happy;b[ix['ll'+k]].rotation.x=-cl*(c.lidL||.34)-.22*happy;const w=b[ix['br'+k]],bo=B.off[ix['br'+k]];w.position.y=bo.y+c.u*(.06*noise(t*.7,sd*3)+.07*happy+.05*W.talk*sin(t*4+sd)+.05*lw)}
  this.post&&this.post(dt,s,t)}
}
const loop=(f,c,u,v,R0,n,off)=>{const P=[],o=V();for(let i=0;i<n;i++){const a=i/n*TAU,x=u[0]*cos(a)+v[0]*sin(a),y=u[1]*cos(a)+v[1]*sin(a),z=u[2]*cos(a)+v[2]*sin(a);march(f,c[0]+x*R0,c[1]+y*R0,c[2]+z*R0,-x,-y,-z,o,off);P.push(o.toArray())}return P};
// ───────────────────────── the Burrow Brigade
const FL=[[.70,-.06],[.44,-.14],[.085,-.10]],BL=[[.80,.02],[.50,.15],[.235,-.17],[.085,-.10]];
const PUPS={
 juniper:{sh:.54,L:.235,wx:.092,hx:.088,u:.098,ml:.95,mw:.44,nk:[.545,.262],hp:[.690,.345],hc:[0,.735,.365],H:.90,rc:.150,rw:.125,rh:.128,rn:.095,eye:{x:.0440,y:.016,z:.0725,r:.0268,c:0x6a4522,out:.24,lid:.60,low:.58,lash:.12,iris:1.35},ear:{p:[[.60,.74,-.12],[.94,.66,-.10],[1.06,.12,-.02],[1.02,-.46,.06]],r:.37},tail:[[0,.50,-.34],[0,.45,-.42],[0,.36,-.49],[0,.29,-.57],[0,.27,-.66]],tr:.036,fur:.050,walk:1.0,run:3.2,maxF:2.9,wag:.38,tu:.10,tilt:.3,pant:.16,br:2.6,fl:FL,bl:BL,sitA:.60},
 pip:{sh:.285,L:.125,wx:.046,hx:.046,u:.062,ml:.92,mw:.36,nk:[.295,.135],hp:[.385,.182],hc:[0,.413,.195],H:.54,rc:.076,rw:.062,rh:.064,rn:.046,eye:{x:.0268,y:.007,z:.0455,r:.0158,c:0x4a2a12,out:.20,lid:.72,low:.66,lash:.10,iris:1.35},ear:{R:{p:[[.50,.62,-.08],[.66,1.02,-.10],[.74,1.42,-.06],[.76,1.66,.02]],r:.44,up:1},L:{p:[[.52,.62,-.08],[.74,1.02,-.06],[.96,1.06,.26],[1.04,.66,.50]],r:.42,up:1,fold:1}},tail:[[0,.285,-.165],[0,.335,-.185],[0,.385,-.182],[0,.425,-.160]],tr:.017,fur:.020,walk:.75,run:2.6,maxF:4.4,wag:.62,tu:.05,tilt:.5,pant:.10,br:4,fl:FL,bl:BL,sitA:.62,bounce:1.5,paw:1,lift:1.15},
 moose:{sh:.72,L:.300,wx:.135,hx:.125,u:.140,ml:.72,mw:.62,nk:[.735,.330],hp:[.895,.430],hc:[0,.945,.462],H:1.16,rc:.225,rw:.185,rh:.180,rn:.140,eye:{x:.062,y:.020,z:.103,r:.0345,c:0x7a4a20,out:.22,lid:.56,low:.60,lash:.12,iris:1.35},ear:{p:[[.62,.70,-.02],[.90,.66,.04],[1.03,.28,.16],[1.00,-.14,.26]],r:.31},tail:[[0,.665,-.43],[0,.64,-.54],[0,.57,-.63],[0,.47,-.70],[0,.40,-.76]],tr:.034,fur:.020,walk:1.1,run:3.4,maxF:2.3,wag:.42,tu:.06,tilt:.35,pant:.12,br:2,fl:FL,bl:BL,sitA:.56,jowl:1}};
function pupGeo(id){const c=PUPS[id],{sh,L,u,wx,hx,rc,rw,rh,rn}=c,[,hy,hz]=c.hc;c.bones={tg:['jaw',0,hy-.52*u,hz+.55*u,0,hy-.5*u,hz+(.8+c.ml)*u]};if(id==='juniper')Object.assign(c.bones,{sf:['chest',.05,.53,.33,.06,.36,.34]});if(id==='pip')c.bones.bag=['chest',.075,.235,.02,.08,.16,.02];
 const rig=quadRig(c),B=new Build(rig),ix=rig.ix,o=V(),f=c.fl,h=c.bl,J=id==='juniper',P_=id==='pip',O_=id==='moose';
 const pal=J?{a:0x6f7277,b:0xe9e4d8,d:0x3f4247}:P_?{a:0xa8501f,b:0xe0a066,d:0x6e2f10}:{a:0x7a4a2a,b:0x9c6b40,d:0x35211a};
 const lr=O_?1.30:P_?.92:1.0,F=(x,y,z)=>{const ax=abs(x);let d=smin(sEll(x,y,z,0,.80*sh,L*.70,rc*.86,rc*1.06,rc*1.22),sEll(x,y,z,0,.845*sh,-L*.98,rh*.92,rh,rh*1.10),.10*sh);d=smin(d,sCap(x,y,z,0,.80*sh,L*.5,0,.835*sh,-L*.8,rw*1.02,rw*.93),.12*sh);d=smin(d,sCap(x,y,z,0,.90*sh,L*.92,0,c.hp[0],c.hp[1],rn*1.12,rn*.86),.12*sh);
  let g=sCap(ax,y,z,wx,f[0][0]*sh,f[0][1]*sh+L,wx,f[1][0]*sh,f[1][1]*sh+L,.095*sh*lr,.062*sh*lr);g=smin(g,sCap(ax,y,z,wx,f[1][0]*sh,f[1][1]*sh+L,wx,f[2][0]*sh,f[2][1]*sh+L,.062*sh*lr,.047*sh*lr),.02*sh);const pz=f[2][1]*sh+L,ps=sh*(O_?1.25:1.05);const paw=(z0,x0)=>{let q=sEll(ax,y,z,x0,.048*ps,z0+.035*ps,.060*ps,.046*ps,.078*ps);for(const t of[-1,0,1])q=smin(q,sEll(ax,y,z,x0+t*.034*ps,.036*ps,z0+(.098-.018*abs(t))*ps,.0205*ps,.030*ps,.034*ps),.012*ps);return smax(q,-y+.004*sh,.01*sh)};g=smin(g,paw(pz,wx),.03*sh);
  const hx2=hx*1.06;let k=sCap(ax,y,z,hx,h[0][0]*sh,h[0][1]*sh-L,hx2,h[1][0]*sh,h[1][1]*sh-L,.135*sh*lr,.082*sh*lr);k=smin(k,sCap(ax,y,z,hx2,h[1][0]*sh,h[1][1]*sh-L,hx2,h[2][0]*sh,h[2][1]*sh-L,.080*sh*lr,.044*sh*lr),.03*sh);k=smin(k,sCap(ax,y,z,hx2,h[2][0]*sh,h[2][1]*sh-L,hx2,h[3][0]*sh,h[3][1]*sh-L,.044*sh*lr,.043*sh*lr),.02*sh);k=smin(k,paw(h[3][1]*sh-L,hx2),.03*sh);
  return smin(d,smin(g,k,.02*sh),.06*sh)};c.F=F;
 // coats
 const bodyC=J?(x,y,z,nx,ny)=>{const w=smooth(.02,-.10,z-.16-noise(x*9,y*9)*.06)*smooth(.24,.38,y+noise(z*11,x*9)*.05);return mixc(pal.b,mixc(pal.a,pal.d,.5+.5*noise(z*14+3,y*12+x*8)),w)}:P_?(x,y,z)=>mixc(mixc(pal.a,pal.d,smooth(.24,.32,y)*.55*(1-abs(x)*9)),pal.b,max(smooth(.16,.05,y),smooth(.10,.17,z)*smooth(.33,.22,y)*.9)):(x,y,z)=>mixc(mixc(pal.a,pal.b,.35+.4*noise(z*8,y*7)),mixc(pal.d,0xd8c4a4,smooth(.2,.34,z)*exp(-((x/.10)**2))*smooth(.75,.62,y)*smooth(.3,.4,y)),max(smooth(.26,.06,y)*.6,smooth(.24,.36,z)*exp(-((x/.09)**2))*smooth(.74,.62,y)*smooth(.34,.44,y)));
 const fr=c.fur,bodyF=(x,y,z,nx,ny,nz)=>{const lg=smooth(.62*sh,.30*sh,y),pw=smooth(.16*sh,.05*sh,y);const neckR=smooth(L*.6,L*1.2,z)*smooth(.6*sh,.9*sh,y);let l=fr*lerp(1,J?.72:.5,lg)*(1-.72*pw)*(1+(J?.35:O_?.3:.35)*neckR*(1-lg));if(ny<-.8&&y<.03*sh)l=0;return[nx*.1,-.75-.25*lg,-.75+.55*lg+.35*neckR,l]};
 const legW=(x,y,z,O)=>{const k=x<0?'R':'L',fr_=z>0,ax=abs(x);const n=fr_?['ua','fa','pa']:['th','sk','mt','pw'];const top=fr_?f[0][0]*sh:h[0][0]*sh;const zl=fr_?L-.08*sh:-L+.04*sh,lw=smooth(top*1.02,top*.72,y)*smooth(.25*(fr_?wx:hx),.75*(fr_?wx:hx),ax)*lerp(1,smooth(.34*sh,.17*sh,abs(z-zl)),smooth(.42*sh,.58*sh,y));tmpO.length=0;const nf=(fr_?nF:nH)[k];nf(x,y,z,tmpO);let t=0;for(let i=1;i<tmpO.length;i+=2)t+=tmpO[i];for(let i=0;i<tmpO.length;i+=2)O.push(tmpO[i],tmpO[i+1]/t*lw);if(lw<1){tmpO.length=0;nB(x,y,z,tmpO);t=0;for(let i=1;i<tmpO.length;i+=2)t+=tmpO[i];for(let i=0;i<tmpO.length;i+=2)O.push(tmpO[i],tmpO[i+1]/t*(1-lw))}};
 const tmpO=[],nF={R:near(rig,['uaR','faR','paR'],5),L:near(rig,['uaL','faL','paL'],5)},nH={R:near(rig,['thR','skR','mtR','pwR'],5),L:near(rig,['thL','skL','mtL','pwL'],5)},nB=near(rig,['hips','spine','chest','neck','head'],4,.03*sh);
 B.add(sdf(F,[-rc*1.4,-.01*sh,-L-.42*sh,rc*1.4,c.hp[0]+rn,L+.52*sh],sh*(P_?.068:.062),{ao:.05*sh}),{c:bodyC,k:0,s:9,r:.95,sh:.2,b:0,v:.08},legW,bodyF);
 // head
 const S=(q)=>q*u,ml=c.ml,mw=c.mw,HF=(x,y,z)=>{const X=x/u,Y=(y-hy)/u,Z=(z-hz)/u,ax=abs(X);let d=smin(sEll(X,Y,Z,0,.12,-.12,.98,.90,1.0),sEll(ax,Y,Z,.45,-.26,.32,.46,.46,.60),.35);d=smin(d,sCap(X,Y,Z,0,-.20,.60,0,-.26,.62+ml,mw*1.05,mw*.86),.32);d=smin(d,sCap(X,Y,Z,0,.05,.55,0,-.04,.60+ml,mw*.46,mw*.42),.25);d=smin(d,sEll(ax,Y,Z,.40,.34,.70,.25,.17,.22),.22);
   d=smax(d,-sEll(ax,Y,Z,e_.x/u,e_.y/u-.02,e_.z/u+.36,.27,.24,.26),.14);d=smax(d,(-(Y+(c.jowl?.62:.50)))*.98,.08+(Z<.4?.3:0));if(c.jowl)d=smin(d,smin(sCap(ax,Y,Z,.40,-.42,.45,.36,-.62,.95,.24,.27),sCap(ax,Y,Z,.36,-.62,.95,.22,-.40,.80+ml,.27,.22),.1),.14);return d*u};const e_=c.eye;c.HF=HF;
 const headC=J?(x,y,z)=>{const X=(x)/u,Z=(z-hz)/u,Y=(y-hy)/u;const bz=exp(-((X/.26)**2))+smooth(.55,.85,Z);return mixc(mixc(pal.a,pal.d,.4+.5*noise(x*40,y*30)),pal.b,clamp(bz+smooth(-.35,-.6,Y)))}:P_?(x,y,z)=>{const X=x/u,Z=(z-hz)/u,Y=(y-hy)/u;return mixc(mixc(pal.a,pal.d,.35*smooth(.3,.9,Y)),pal.b,clamp(smooth(.7,1.1,Z)+exp(-(((abs(X)-.44)/.16)**2)-(((Y-.42)/.14)**2))*.8*(Z>.3?1:0)+smooth(-.3,-.5,Y)))}:(x,y,z)=>{const X=x/u,Z=(z-hz)/u,Y=(y-hy)/u;return mixc(mixc(pal.a,pal.b,.35+.3*noise(x*20,y*18)),pal.d,clamp(smooth(.66,1.0,Z)*.9+exp(-(((abs(X)-e_.x/u)/.26)**2)-(((Y-.1)/.24)**2))*(Z>.2?.45:0)))};
 const inC=(fn)=>(x,y,z,nx,ny,nz,i,g)=>ny<-.72&&z>hz+.45*u&&abs(x)<mw*u*.8?[.10,.022,.022]:fn(x,y,z);
 const headF=(x,y,z,nx,ny,nz)=>{const X=x/u,Y=(y-hy)/u,Z=(z-hz)/u;const mz=smooth(.45,1.0,Z),ey=1-exp(-(((abs(X)-e_.x/u)/.36)**2)-(((Y-e_.y/u)/.32)**2))*(Z>.2?1:0);let l=fr*lerp(J?.78:P_?.85:.6,J?.30:P_?.42:.22,mz)*((O_?.35:.10)+(O_?.65:.90)*ey);if(P_&&Z>.5&&Y<-.25)l*=2.0;if(J&&Y<-.3)l*=1.5;if(ny<-.72&&Z>.45)l=0;if(hypot(X/.3,(Y+.14)/.24)<1&&Z>.62+ml+mw*.45)l=0;return[X*.5,-.55+.2*Y,-.9+(Y>.4?.2:0),l]};
 const headW=(x,y,z,O)=>{const n=smooth(hz-.55*u,hz-.98*u,z)*smooth(hy+.5*u,hy-.3*u,y);let k=1-n;for(const[q,s]of SD){const g=exp(-(((x-s*e_.x)/(.30*u))**2)-(((y-hy-e_.y-.36*u)/(.20*u))**2))*(z>hz?.8:0);if(g>.01){O.push(ix['br'+q],g);k-=g}}O.push(ix.head,max(k,.001),ix.neck,n)};
 B.add(sdf(HF,[-1.25*u,hy-1.15*u,hz-1.25*u,1.25*u,hy+1.15*u,hz+(1.1+ml+mw)*u],u*.150,{ao:.2*u}),{c:inC(headC),k:0,s:9,r:.9,sh:.2,b:0,v:.06},headW,headF);
 const jy=hy-(c.jowl?.60:.56)*u,JF=(x,y,z)=>{let d=sCap(x,y*1.0,z,0,jy-.02*u,hz+.28*u,0,jy-.03*u,hz+(.50+ml)*u,mw*.72*u,mw*.60*u);return smax(d,y-jy+.02*u,.03*u)};B.add(sdf(JF,[-mw*u,jy-mw*1.0*u,hz-.5*u,mw*u,jy+.1*u,hz+(1.2+ml)*u],u*.155,{ao:.1*u}),{c:(x,y,z,nx,ny)=>ny>.75?[.13,.03,.03]:J?pal.b:P_?pal.b:mixc(pal.d,pal.a,.3),k:0,s:9,r:.9,sh:.2,b:0,v:.06},'jaw',(x,y,z,nx,ny)=>[0,-.9,-.3,ny>.6?0:fr*(J?.8:P_?1.25:.35)]);
 B.add(tube([[0,jy+.02*u,hz+.35*u],[0,jy+.07*u,hz+.75*u],[0,jy+.09*u,hz+(.72+ml)*u],[0,jy-.02*u,hz+(1.02+ml)*u],[0,jy-.22*u,hz+(1.12+ml)*u]],t=>mw*.50*u*(1-.18*t)*Math.pow(1-t*t*t*t*.96,.5),{seg:9,ring:7,fl:.22,up:[1,0,0]}),{c:0xd8727a,k:0,s:9,r:.4,cc:.5,b:.4},'tg');
 // nose leather
 const nz_=hz+(.62+ml+mw*.72)*u,NF=(x,y,z)=>{const X=x/u,Y=(y-hy)/u,Z=(z-nz_)/u,ax=abs(X);let d=smin(sEll(X,Y,Z,0,-.10,0,.24,.155,.17),sEll(X,Y,Z,0,-.22,-.02,.13,.10,.12),.08);d=smax(d,-sEll(ax,Y,Z,.115,-.125,.15,.055,.042,.09),.03);return d*u};B.add(sdf(NF,[-.3*u,hy-.4*u,nz_-.25*u,.3*u,hy+.12*u,nz_+.25*u],u*.062,{ao:.06*u}),{c:0x17120f,k:3,s:14,r:.35,cc:.6,b:.7},'head');
 eyes(B,e_,hy,hz,0x120c08,J?0x8b8680:P_?0x7a3614:0x2e1b11,J?0x55504a:0x2a160c,q=>({...M.plain(q,.8)}));
 // ears
 for(const[k,s]of SD){const E=c.ear[k]||c.ear,pts=E.p.map(p=>[s*p[0]*u,hy+p[1]*u,hz+p[2]*u]);const col=J?0x54575c:P_?pal.d:pal.d;const g=tube(pts,t=>E.r*u*(E.up?Math.pow(1-t,.62)*1.05+.03:.62+.55*sin(PI*min(1,t*1.05))-(t>.8?(t-.8)*2.6:0)),{seg:9,ring:8,fl:.28,up:E.up?[.25*s,0,1]:[1,.25*s,0]});B.add(g,{c:(x,y,z,nx,ny,nz)=>E.up&&nz>.35&&!E.fold?mixc(0xb8705c,col,.35):col,k:0,s:9,r:.9,b:0,sh:.2,v:.08},(x,y,z,O)=>{const a=rig.bp[ix['eb'+k]],p0=rig.bp[ix['ea'+k]],d=hypot(x-p0.x,y-p0.y,z-p0.z)/a.distanceTo(p0),q=smooth(.6,1.3,d);O.push(ix['ea'+k],1-q,ix['eb'+k],q)},(x,y,z,nx,ny,nz)=>[0,E.up?.5:-.9,-.2,fr*(E.up?(nz>.35&&!E.fold?.15:.55):J?.62:.5)])}
 // tail
 B.add(tube(c.tail,t=>c.tr*(J?.55+.75*sin(PI*min(1,t*1.05+.1)):O_?1.1-.65*t:1.15-.6*t)*(t>.92?1-(t-.92)*9:1),{seg:12,ring:8}),{c:J?(x,y,z)=>mixc(pal.a,pal.b,smooth(-.5,-.62,z)):P_?pal.a:mixc(pal.a,pal.b,.3),k:0,s:9,r:.95,b:0,v:.08},near(rig,c.tail.slice(0,-1).map((_,i)=>'t'+i).concat('hips'),4),(x,y,z,nx,ny,nz)=>[0,-.6,-.7,fr*(J?1.5:P_?1.1:.7)]);
 // gear
 const Fw=(x,y,z)=>min(F(x,y,z),HF(x,y,z));
 if(J){// hair over one eye and a hand-woven scarf
  for(const[a,b2,d2,r]of[[[.18,1.00,.25],[.42,.62,.98],[.52,-.16,1.10],.21],[[.40,.98,.20],[.66,.58,.90],[.74,-.20,.95],.20],[[.02,1.02,.28],[.20,.72,.98],[.34,.02,1.16],.18],[[-.16,1.00,.22],[-.20,.80,.80],[-.06,.62,.98],.13],[[.60,.90,.05],[.88,.50,.60],[.94,-.10,.68],.17]])B.add(tube([a,[(a[0]+b2[0])/2*1.02,(a[1]+b2[1])/2+.10,(a[2]+b2[2])/2+.12],b2,d2].map(p=>[p[0]*u,hy+p[1]*u,hz+p[2]*u]),t=>r*u*(.6+.5*sin(PI*t))*Math.pow(1-t*.97,.5),{seg:9,ring:7,fl:.55,rad:q=>1+.08*sin(q*4)}),{...M.hair((x,y)=>mixc(0x9a9a98,0xe6e1d5,smooth(hy+.7*u,hy-.1*u,y))),v:.1},'head',(x,y,z,nx,ny,nz)=>[0,-1,.1,fr*.32]);
  const SCP=[0xb5382c,0xb5382c,0xe5cf95,0x2f5b6b,0x2f5b6b,0xe5cf95],SR=n=>(x,y,z,nx,ny,nz,i)=>SCP[(i/n|0)%6];const lp=loop(Fw,[0,.605,.262],[1,0,0],[0,.62,-.78],.4,14,.030);B.add(tube(lp,.036,{closed:1,seg:26,ring:8,fl:.75,rad:(a,t)=>1+.08*sin(a*3+t*30)}),M.knit(SR(9),12),near(rig,['chest','neck'],3));const lp2=loop(Fw,[0,.570,.270],[1,0,0],[0,.72,-.69],.4,14,.034);B.add(tube(lp2,.030,{closed:1,seg:24,ring:7,fl:.8}),M.knit(SR(8),12),near(rig,['chest','neck'],3));
  const a=march(Fw,.055,.545,.8,0,0,-1,o,.045).toArray();B.add(surf((q,v,w)=>w.set(a[0]+lerp(-.034,.034,q)*(1+.15*v)+.012*sin(v*5),a[1]-.20*v+.01,a[2]+.012*sin(q*TAU)+.010*sin(v*8)-.012*v),5,11,{th:.007,out:[a[0],a[1]-.1,0]}),M.knit(SR(6),12),'sf');for(let i=0;i<6;i++){const x=a[0]+lerp(-.036,.036,i/5)+.012*sin(5);B.add(tube([[x,a[1]-.188,a[2]-.02],[x*1.02,a[1]-.225,a[2]-.022]],t=>.0045*(1-.5*t),{seg:2,ring:4}),M.knit(0xe5cf95,10),'sf')}B.add(at(ball(.036,10,7),a[0],a[1]+.012,a[2]-.006,0,0,0,[1,.9,.7]),M.knit(0xb5382c,12),'chest')}
 if(P_){// satchel: strap over the shoulders, flap bag with a map poking out
  const bx=march(F,.4,.225,.02,-1,0,0,o,.026).x;const st=loop(F,[0,.235,.045],[1,-.05,0],[0,.92,.40],.3,14,.012);B.add(tube(st,.0085,{closed:1,seg:26,ring:6,fl:.32,up:[0,0,1]}),M.leather(0x7a4a26),near(rig,['chest','spine'],3));
  B.add(at(box(.030,.066,.082,.010),bx,.205,.02),M.leather(0x8d5a30,8),'bag');B.add(at(box(.012,.044,.086,.005),bx+.016,.219,.02),M.leather(0x6e4322,8),'bag');B.add(at(box(.006,.013,.014,.002),bx+.024,.197,.02),M.brass(),'bag');B.add(rod([bx-.002,.225,-.004],[bx+.004,.268,-.012],.0085,.0085,8),M.paper(0xe6d6a8),'bag');B.add(at(torus(.0088,.0016,8,4),bx+.002,.250,-.0085,PI/2),M.cloth(0xa03325),'bag');B.add(stitch([[bx+.0228,.238,-.017],[bx+.0228,.202,-.017],[bx+.0228,.201,.057],[bx+.0228,.238,.057]],12,.0013),M.plain(0xe2c995,.8),'bag');
  B.add(tube(loop(Fw,[0,.335,.152],[1,0,0],[0,.55,-.83],.2,12,.012),.0075,{closed:1,seg:20,ring:6,fl:.4,up:[0,1,0]}),M.cloth(0x3c6e71,16),'neck')}
 if(O_){// digging harness: leather straps, brass ring, carved wooden paws
  const H1=loop(F,[0,.60,.13],[1,0,0],[0,1,.05],.6,18,.012),H2=loop(F,[0,.66,.31],[1,0,0],[0,.80,-.60],.6,18,.014),nb=near(rig,['chest','spine','neck'],3);for(const l of[H1,H2])B.add(tube(l,.026,{closed:1,seg:30,ring:6,fl:.26,up:[0,0,1]}),M.leather(0x8a5528,6),nb);
  const top=march(F,0,1.1,.22,0,-1,0,o,.016).y;B.add(tube([march(F,0,1.1,.12,0,-1,0,o,.014).toArray(),march(F,0,1.1,.19,0,-1,0,o,.014).toArray(),march(F,0,1.1,.25,0,-1,0,o,.016).toArray()],.028,{seg:6,ring:6,fl:.24,up:[1,0,0]}),M.leather(0x8a5528,6),nb);B.add(at(torus(.026,.006,14,6),0,top+.026,.19),M.brass(),nb);for(const s of[-1,1]){const q=march(F,s*.6,.62,.13,-s,0,0,o,.022).toArray();B.add(at(box(.012,.060,.050,.004),...q),M.brass(),nb);const w=march(F,s*.6,.60,.22,-s,0,0,o,.02).toArray();B.add(tube([q,w,march(F,s*.6,.60,.30,-s,0,0,o,.02).toArray()],.021,{seg:6,ring:6,fl:.26,up:[0,1,0]}),M.leather(0x8a5528,6),nb)}
  const pz=f[2][1]*sh+L,DP=(x,y,z)=>{x-=wx;let d=sEll(x,y,z,0,.070,pz+.045,.082,.052,.100);for(let i=-1.5;i<2;i++){const w=i*.040;d=smin(d,smin(sCap(x,y,z,w,.062,pz+.10,w*1.12,.052,pz+.175,.0205,.0165),sCap(x,y,z,w*1.12,.052,pz+.175,w*1.15,.018,pz+.215,.0165,.006),.01),.012)}d=smax(d,-(y-.020-.35*max(0,z-pz-.13)*0),.008);return smax(d,-sCap(x,y,z,0,.05,pz-.01,0,.2,pz-.03,.052,.060),.01)};
  const g=sdf(DP,[wx-.11,-.004,pz-.09,wx+.11,.15,pz+.24],.0175,{ao:.03}),st=(m)=>m(tube([[wx-.066,.045,pz-.01],[wx-.060,.105,pz-.005],[wx,.118,pz+.0],[wx+.060,.105,pz-.005],[wx+.066,.045,pz-.01],[wx,.040,pz-.066]],.013,{closed:1,seg:20,ring:6,fl:.3,up:[0,0,1]}));for(const[k]of SD){const m=k==='L'?cp:mir;B.add(m(g),{...M.wood((x,y,z)=>mixc(0xb98350,0x7d5230,smooth(pz+.14,pz+.21,z)),7)},'pa'+k);B.add(st(m),M.leather(0x6b3f1e,8),'pa'+k)}}
 return{rig,g:B.done()}}
export function makePup(id,A){detailTex(A);const c=PUPS[id],{rig,g}=memo('pup'+id,()=>pupGeo(id)),p=new Quad(id,c,rig,g),b=p.r.b,ix=rig.ix,s1=new Spring(60,5);p.post=(dt,s,t)=>{const w=min(1,p.sp*.4);if(ix.sf!==undefined){b[ix.sf].rotation.x=s1.to(.10+.10*p.sp*w-b[ix.hips].rotation.x*.8+.10*sin(TAU*2*p.ph)*w,dt);b[ix.sf].rotation.z=.06*sin(t*1.7)+.08*sin(TAU*p.ph)*w}if(ix.bag!==undefined)b[ix.bag].rotation.z=max(0,s1.to(.10*sin(TAU*2*p.ph)*w+.04*w,dt))};return p}

// ───────────────────────── the living toys
const TIN={H:.94,hipY:.345,hipX:.062,kneeY:.205,kneeX:.066,kneeZ:.004,ankY:.062,ankX:.068,ankZ:-.012,foot:.135,spineY:.395,chestY:.47,neckY:.585,neckZ:0,headY:.605,hc:[0,.700,.0],hw:.115,hh:.125,hd:.118,res:.0128,
 shX:.128,shY:.545,shZ:0,ua:.108,fa:.098,hand:.082,chub:1.15,handRes:.125,backZ:.12,sm:c=>({...M.paint(c),m:.05,r:.34,cc:.6}),blushK:1.05,
 eye:{x:.034,y:.012,z:.0835,r:.0215,c:0x2f6b4a,out:.10,lid:.62,low:.62,lash:.09,iris:1.0},lidU:.95,lidL:.36,mouth:{y:-.052,w:.022,z:.11,curve:.005,r:.0030,lipU:.7,lipL:1},brow:{in:.015,out:.022,y:.034,arch:.006,drop:.003,r:.0042,m:M.plain(0x2a1a12,.4)},
 skin:0xe8c9a0,blush:0xcf4a34,lip:0xa8352a,cheek:[.052,-.020,.018],nose:[-.014,.112,.010],hair:0x2a1a12,
 walk:.8,run:2.2,maxF:3.4,waddle:.17,stoop:-.03,stance:.02,toeOut:.12,kneeOut:.1,armOut:.22,butt:.085,kneeR:.05,thighL:.14,prayX:-.003,prayZ:.62,bookW:.082,bookY:-.55,bookZ:.86,aimO:[.12,-.05,.8],mr:[.45,.55],side:.17,
 bones:{key:['chest',0,.48,-.12],plume:['head',0,.815,-.02,0,.93,-.07]}};
function tinGeo(){const c=TIN,rig=humanRig(c),B=new Build(rig),[hx,hy,hz]=c.hc,o=V();const BLU=0x23407a,CRM=0xe9dcc0,RD=0xa52a22,dent=(t,y)=>1+.012*noise(t*2.2+y*9,y*24)+.006*sin(t*3+y*40);
 const chip=(a)=>(x,y,z)=>{const n=noise(x*46+7,y*46+z*31)+.6*noise(x*120,y*110+z*90);return n>.62?0x8f9399:n>.5?mixc(a,0x3a2b22,.5):a},rg=(k)=>k;
 const F=(x,y,z)=>{const X=x-hx,Y=y-hy,Z=z-hz;let d=smax(hypot(X/1,Z/1.02)-.086,abs(Y)-.088,.05);d=smin(d,sEll(X,Y,Z,0,-.012,.094,.0135,.017,.022),.008);return smin(d,sCap(X,Y,Z,0,-.13,0,0,-.05,0,.040,.045),.01)};
 face(B,c,F);
 // splendid moustache with curled ends
 for(const s of[-1,1])B.add(tube([[s*.002,hy-.034,hz+.099],[s*.018,hy-.037,hz+.103],[s*.036,hy-.046,hz+.094],[s*.054,hy-.044,hz+.083],[s*.063,hy-.030,hz+.078],[s*.056,hy-.020,hz+.082]],t=>.0092*Math.pow(1-t,.45)*(.65+.6*sin(PI*min(1,t*1.5+.15)))+.0014,{seg:14,ring:7}),{...M.plain(0x2a1a12,.35),cc:.5},(x,y,z,O)=>O.push(rig.ix.head,.6,rig.ix.lipU,.4));
 // helmet: dome, brow band, cheek guards, raised visor, rivets
 const HB=M.paint(chip(BLU));B.add(lathe([[.0985,hy+.045],[.1005,hy+.052],[.1005,hy+.075],[.095,hy+.105],[.078,hy+.130],[.050,hy+.146],[.018,hy+.152],[1e-5,hy+.153]],20,{wob:dent}),HB,'head');
 B.add(surf((u,v,q)=>{const a=lerp(.95,TAU-.95,u),y=lerp(-.092,.055,v)-.012*(v<.5?abs(cos(a)):0);return q.set(sin(a)*.099*dent(a,y),hy+y,cos(a)*.099-.002)},18,4,{th:.004,out:[0,hy,0]}),HB,'head');
 B.add(at(torus(.1010,.0062,20,6),0,hy+.050,-.001,PI/2),M.brass(),'head');for(const s of[-1,1])B.add(tube([[s*.0805,hy+.05,.062],[s*.083,hy-.01,.061],[s*.084,hy-.085,.058]],.0052,{seg:6,ring:5}),M.brass(),'head');
 B.add(surf((u,v,q)=>{const a=lerp(-1.1,1.1,u),t=lerp(.35,1.0,v);return q.set(sin(a)*.108*cos(t*.7),hy+.058+sin(t)*.062,cos(a)*.112*cos(t*.55)+.004)},10,4,{th:.004,out:[0,hy,0]}),M.paint(chip(0x5e7fae)),'head');for(const s of[-1,1])B.add(at(ball(.0105,8,6),s*.101,hy+.066,.012),M.brass(),'head');
 for(let i=0;i<7;i++){const a=lerp(1.3,TAU-1.3,i/6);B.add(at(ball(.0048,6,4),sin(a)*.1015,hy-.074,cos(a)*.1015),M.brass(),'head')}
 // brush plume
 B.add(at(cyl(.014,.010,.022,8,.002),0,hy+.148,-.012),M.brass(),'head');for(let i=0;i<8;i++){const a=i/8*TAU,r=.010;B.add(tube([[sin(a)*r,hy+.165,-.012+cos(a)*r],[sin(a)*r*2.0,hy+.200,-.020+cos(a)*r*1.8],[sin(a)*r*2.0,hy+.232,-.048+cos(a)*r*2.0],[sin(a)*r*1.0,hy+.235-.012*cos(a),-.084+cos(a)*r]],t=>.0125*Math.pow(sin(PI*clamp(t*.93+.07)),.6),{seg:7,ring:6}),M.felt((x,y)=>mixc(0xc23a24,0xe8b04a,smooth(hy+.215,hy+.245,y)*.7),12),'plume')}
 // body barrel: enamel with a painted tabard, seam and belt
 const body=lathe([[.070,.345],[.088,.352],[.099,.372],[.108,.405],[.116,.455],[.118,.505],[.110,.545],[.088,.572],[.055,.582],[.045,.590]],22,{wob:dent});B.add(at(body,0,0,0,0,0,0,[1.08,1,.92]),M.paint((x,y,z)=>{const t=z>0&&abs(x)<.052-.0*y;const b=chip(t?CRM:BLU)(x,y,z);return b}),(x,y,z,O)=>{const k=smooth(.40,.50,y);O.push(rig.ix.chest,k,rig.ix.hips,1-k)});
 const bw=(x,y,z,O)=>{const k=smooth(.40,.50,y);O.push(rig.ix.chest,k,rig.ix.hips,1-k)};const BF=(x,y,z)=>{const q=[[.345,.070],[.372,.099],[.405,.108],[.455,.116],[.505,.118],[.545,.110],[.572,.088],[.590,.045]];let r=.045;for(let i=0;i<q.length-1;i++)if(y>=q[i][0]&&y<=q[i+1][0])r=lerp(q[i][1],q[i+1][1],(y-q[i][0])/(q[i+1][0]-q[i][0]));return hypot(x/1.08,z/.92)-r};
 // a little sun painted in brass on the tabard
 {const cy=.490;for(let i=0;i<=8;i++){const a=i/8*TAU,r=i===8?0:.027;const q=march(BF,sin(a)*r,cy+cos(a)*r,.3,0,0,-1,o,.0015).toArray();B.add(i===8?at(lathe([[1e-5,.005],[.012,.0035],[.0155,0]],12),q[0],q[1],q[2]-.001,PI/2):at(at(tube([[0,-.008,0],[0,.010,0]],t=>.0044*(1-t*.9),{seg:2,ring:5,fl:.5}),0,0,0,0,0,-a),...q),M.brass(),'chest')}}
 for(const s of[-1,1])for(let i=0;i<5;i++){const y=.400+i*.036,q=march(BF,s*.056,y,.3,0,0,-1,o,0).toArray();B.add(at(ball(.0050,6,4),...q),M.brass(),bw)}
 B.add(girdle(BF,.388,.001,.0135,.006,16),M.leather(0x5b3318,8),'hips');B.add(at(box(.034,.030,.008,.003),...march(BF,0,.388,.3,0,0,-1,o,.004).toArray()),M.brass(),'hips');
 B.add(surf((u,v,q)=>{const a=u*TAU,r=lerp(.092,.128,v)*(1+.05*abs(sin(a*4))*v);return q.set(sin(a)*r,lerp(.366,.290,v)+.010*abs(cos(a*4))*v,cos(a)*r*.92)},32,3,{wrap:1,th:.004,out:[0,.33,0]}),M.paint(chip(0x5e7fae)),'hips');
 // jointed limbs: tin tubes between brass balls
 const seg=(a,b,r0,r1,m,w)=>{a=V(...a);b=V(...b);const l=a.distanceTo(b);B.add(place(lathe([[r0*.7,0],[r0,l*.05],[r0*1.02,l*.12],[r0*.95,l*.2],[r1*.98,l*.82],[r1*1.06,l*.9],[r1*.8,l]],10,{wob:dent}),a,b),m,w)},bl=(p,r,w)=>B.add(at(ball(r,10,7),...p),M.brass(),w);
 for(const[k,s]of SD){const P=n=>rig.bp[rig.ix[n+k]].toArray(),S=P('ua'),E=P('fa'),W=P('ha'),H=P('th'),K_=P('sh'),A=P('ft');const pau=at(ball(.050,12,8),0,0,0,0,0,0,[1,.86,1]);B.add(at(pau,S[0]+s*.004,S[1]+.006,S[2],0,0,s*-.3),M.paint(chip(RD)),'ua'+k);B.add(at(torus(.046,.0045,14,5),S[0]+s*.004,S[1]-.004,S[2],PI/2,0,0),M.brass(),'ua'+k);
  seg(S,E,.028,.025,M.iron(0x9a9fa6),'ua'+k);bl(E,.0285,'fa'+k);seg(E,W,.026,.031,M.paint(chip(BLU)),'fa'+k);bl(H,.036,'th'+k);seg(H,K_,.034,.030,M.iron(0x9a9fa6),'th'+k);bl(K_,.034,'sh'+k);seg(K_,A,.031,.036,M.paint(chip(BLU)),'sh'+k);B.add(at(ball(.030,9,6),K_[0],K_[1],K_[2]+.018,0,0,0,[1,1.15,.7]),M.paint(chip(RD)),'sh'+k)}
 hands(B,c,M.iron(0x9a9fa6));adultBoots(B,c,M.paint((x,y,z)=>chip(y>.05?BLU:RD)(x,y,z)),M.iron(0x55585e),{h:.075,top:.30,res:.0235});
 // the wind-up key
 const K0=[0,.480,-.105];B.add(rod(K0,[0,.480,-.168],.0085,.0085,8),M.brass(),'key');B.add(rod([0,.480,-.100],[0,.480,-.116],.020,.018,12),M.iron(),'chest');for(const s of[-1,1])B.add(at(torus(.026,.0072,14,6),s*.030,.480,-.176),M.brass(),'key');B.add(at(box(.020,.018,.014,.004),0,.480,-.176),M.brass(),'key');
 return{rig,g:B.done()}}
// ── Buttons, the patchwork elephant
const ELE={sh:.47,L:.165,wx:.098,hx:.095,u:.128,ml:.1,mw:.34,nk:[.50,.17],hp:[.575,.235],hc:[0,.625,.305],H:.80,eye:{x:.074,y:.022,z:.092,r:.0235,c:0x18202a,out:.42,lid:1.12,low:1.0,lash:.09,iris:1},ear:{p:[[.70,.42,-.18],[1.05,.40,-.30],[1.62,.18,-.46],[2.02,-.06,-.56]],r:.7,up:0,fl:.4},
 tail:[[0,.44,-.33],[0,.38,-.37],[0,.31,-.39],[0,.25,-.40]],tr:.012,walk:.8,run:2.6,maxF:2.8,wag:.5,tu:-.1,tilt:.4,pant:0,br:2.2,gallop:0,flap:.13,lidU:1.45,lidL:.55,bounce:1.3,
 fl:[[.66,-.10],[.38,-.11],[.13,-.10],[.13,-.10]],bl:[[.72,.04],[.40,.08],[.17,.02],[.13,.03]],sitA:.66,sitH:.40,sitM:.9,sitB:.42,lieH:.42,lieN:.45,
 bones:{r0:['head',0,.585,.425],r1:['r0',0,.500,.482],r2:['r1',0,.400,.500],r3:['r2',0,.315,.520],r4:['r3',0,.275,.575,0,.290,.63]}};
function eleGeo(){const c=ELE,{sh,L,u,wx,hx}=c,rig=quadRig(c),B=new Build(rig),ix=rig.ix,[,hy,hz]=c.hc,o=V(),f=c.fl,h=c.bl;const Q=M.quilt([1,1,1],12);
 const F=(x,y,z)=>{const ax=abs(x);let d=smin(sEll(x,y,z,0,.80*sh,L*.35,.150,.158,.185),sEll(x,y,z,0,.80*sh,-L*.75,.150,.155,.160),.08);d=smin(d,sCap(x,y,z,0,.88*sh,L*.8,0,c.hp[0]+.02,c.hp[1],.105,.090),.08);const leg=(x0,q,z0)=>smax(smin(sCap(ax,y,z,x0,q[0][0]*sh,q[0][1]*sh+z0,x0,q[1][0]*sh,q[1][1]*sh+z0,.068,.060),sCap(ax,y,z,x0,q[1][0]*sh,q[1][1]*sh+z0,x0,.045,q[3][1]*sh+z0+.006,.060,.064),.03),-y+.004,.022);d=smin(d,leg(wx,f,L),.04);d=smin(d,leg(hx*1.06,h,-L),.04);return d-.002*sin(x*60+y*30)*sin(z*50)};
 const TR=[[0,.600,.400],[0,.540,.462],[0,.450,.494],[0,.355,.506],[0,.290,.545],[0,.283,.600],[0,.310,.632]],HF=(x,y,z)=>{const X=x,Y=y-hy,Z=z-hz,ax=abs(x);let d=sEll(X,Y,Z,0,.012,0,.118,.122,.118);d=smin(d,sEll(ax,Y,Z,.050,-.050,.048,.058,.050,.055),.05);d=smin(d,sEll(ax,Y,Z,.052,.078,.020,.052,.046,.056),.05);d=smin(d,sCap(x,y,z,0,.600,.385,0,.545,.455,.066,.050),.05);return d};
 const tmp=[],nF={R:near(rig,['uaR','faR','paR'],5),L:near(rig,['uaL','faL','paL'],5)},nH={R:near(rig,['thR','skR','mtR','pwR'],5),L:near(rig,['thL','skL','mtL','pwL'],5)},nB=near(rig,['hips','spine','chest','neck','head'],4,.02);
 const legW=(x,y,z,O)=>{const k=x<0?'R':'L',fr=z>.01,top=(fr?f:h)[0][0]*sh,lw=smooth(top*1.0,top*.66,y)*smooth(.02,.07,abs(x))*lerp(1,smooth(.17,.08,abs(z-(fr?L-.04:-L+.02))),smooth(.17,.25,y)),put=(n,w)=>{tmp.length=0;n(x,y,z,tmp);let t=0;for(let i=1;i<tmp.length;i+=2)t+=tmp[i];for(let i=0;i<tmp.length;i+=2)O.push(tmp[i],tmp[i+1]/t*w)};put((fr?nF:nH)[k],max(lw,1e-4));if(lw<1)put(nB,1-lw)};
 B.add(sdf(F,[-.21,-.005,-.37,.21,.70,.40],.031,{ao:.04}),Q,legW);B.add(sdf(HF,[-.17,.44,.15,.17,.80,.54],.0225,{ao:.03}),Q,(x,y,z,O)=>{const n=smooth(.27,.20,z)*smooth(.68,.56,y),k=smooth(.40,.46,z)*smooth(.62,.56,y);O.push(ix.head,(1-n)*(1-k),ix.neck,n,ix.r0,k*(1-n))});
 // felt toes, trunk with ringed seams, tusks of soft cream felt
 for(const[x0,z0]of[[wx,f[3][1]*sh+L],[hx*1.06,h[3][1]*sh-L]])for(const s of[-1,1])for(let i=-1;i<2;i++){const a=i*.62,b=(z0>0?'pa':'pw')+(s<0?'R':'L');B.add(at(ball(.017,8,6),s*x0+sin(a)*.056,.024,z0+.006+cos(a)*.056,0,a,0,[1,.95,.45]),M.felt(0xe6d3a8),b)}
 const tw=near(rig,['r0','r1','r2','r3','r4'],5);B.add(tube(TR,t=>lerp(.052,.026,Math.pow(t,.8))*(1+.045*sin(t*62))+(t>.94?.004:0),{seg:26,ring:10,cap:1}),Q,tw);{const T_=cr(TR),a=V(),p=V();for(let i=1;i<6;i++){T_.getPointAt(i/6.4,p);T_.getTangentAt(i/6.4,a);const g=torus(lerp(.052,.027,Math.pow(i/6.4,.8))*1.01,.0024,10,4);mt(g,new T.Matrix4().compose(p,new T.Quaternion().setFromUnitVectors(V(0,0,1),a),V(1,1,1)));B.add(g,M.plain(0xe8d9b0,.8),tw)}}
 for(const s of[-1,1])B.add(tube([[s*.050,.560,.395],[s*.062,.525,.440],[s*.064,.515,.480]],t=>.0155*(1-t*.72),{seg:6,ring:7}),M.felt(0xe9dcba),'head');
 // jaw: a soft smile under the trunk
 B.add(sdf((x,y,z)=>sEll(x,y,z,0,.527,.352,.052,.028,.062),[-.07,.48,.27,.07,.57,.43],.0185),Q,'jaw');
 // button eyes with thread, cloth lids
 for(const[k,s]of SD){const e=c.eye,ex=s*e.x,ey=hy+e.y,ez=hz+e.z,g=q=>at(at(q,0,0,0,0,s*e.out,0),ex,ey,ez);const bt=at(lathe([[1e-5,.004],[.010,.0045],[.0155,.0065],[.020,.0085],[.0235,.007],[.0245,.003],[.0235,-.001],[.016,-.003],[1e-5,-.003]],18),0,0,e.r*.62,PI/2);B.add(g(bt),{c:k==='R'?0x1b2a3c:0x5a1f1a,k:0,s:9,r:.16,cc:1,b:0},'ey'+k);
  for(const[a,b]of[[-1,-1],[1,1],[-1,1],[1,-1]])B.add(g(at(ball(.0030,6,4),a*.0055,b*.0055,e.r*.62+.0042)),M.plain(0x080808,.9),'ey'+k);for(const q of[1,-1])B.add(g(tube([[-.0058,-.0058*q,e.r*.62+.005],[0,0,e.r*.62+.0085],[.0058,.0058*q,e.r*.62+.005]],.0016,{seg:4,ring:4}),0),M.plain(0xeadfc0,.8),'ey'+k);B.add(g(at(ball(.0030,6,4),-.009,.011,e.r*.62+.0065,0,0,0,[1,1,.4])),{c:[1,1,1],k:0,s:9,r:.1,e:.6,b:0},'ey'+k);
  const R=e.r*1.16,lid=(e0,e1)=>surf((q,v,w)=>{const be=(q*2-1)*1.5,a=lerp(e0,e1,v);return w.set(sin(be)*R,cos(be)*sin(a)*R,cos(be)*cos(a)*R)},10,4,{out:[0,0,0]});B.add(g(lid(1.15,2.6)),M.cloth(0xb98a54,14),'ul'+k);B.add(g(lid(-1.05,-2.4)),M.cloth(0xa5784a,14),'ll'+k);
  B.add(stitch([[ex-.020,ey+.046,ez+.020],[ex,ey+.053,ez+.024],[ex+.020,ey+.046,ez+.016]].map(p=>march(HF,p[0],p[1],p[2]+.2,0,0,-1,o,.002).toArray()),4,.0026,.7),M.plain(0x2b1d16,.8),'br'+k);
  // ears: big soft discs, corduroy lined, ragged hem
  const ear=surf((q,v,w)=>{const a=lerp(-1.9,1.9,q),r=v,rx=.178*(1+.10*sin(a*3)),ry=.165;const X=.055+.60*rx+cos(a)*r*rx*.9*(1-.0)-.02,Y=sin(a)*r*ry-.02-.02*r;w.set(s*(X-.05+.03),hy+.035+Y,hz-.035-.62*(X-.05)*.55-.022*sin(r*PI)*(1)+.012*sin(a*4)*r*r)},18,5,{th:.012,out:[0,hy,hz+3]});
  B.add(ear,{...M.quilt([1,1,1],12),in:[.95,.9,.85]},(x,y,z,O)=>{const q=smooth(.14,.24,abs(x));O.push(ix['ea'+k],1-q,ix['eb'+k],q)});const hem=[];for(let i=0;i<=12;i++){const a=lerp(-1.9,1.9,i/12),r=.94,rx=.178*(1+.10*sin(a*3)),X=.055+.60*rx+cos(a)*r*rx*.9-.02;hem.push([s*(X-.02),hy+.035+sin(a)*r*.165-.02-.02*r,hz-.035-.62*(X-.05)*.55-.022*sin(r*PI)+.012*sin(a*4)*r*r+.003])}B.add(stitch(hem,20,.0024),M.plain(0xf0e2bd,.8),(x,y,z,O)=>{const q=smooth(.14,.24,abs(x));O.push(ix['ea'+k],1-q,ix['eb'+k],q)})}
 // rope tail with a yarn tuft, a bow, and a heart patch
 B.add(tube(c.tail,.010,{seg:10,ring:6,rad:(a,t)=>1+.15*sin(a*3+t*60)}),M.straw(0xc9a869,-20),near(rig,['t0','t1','t2'],4));for(let i=0;i<7;i++){const a=i/7*TAU;B.add(tube([[0,.262,-.399],[sin(a)*.014,.235,-.402+cos(a)*.014],[sin(a)*.017,.200,-.404+cos(a)*.017]],t=>.0075*(1-t*.6),{seg:3,ring:5}),M.knit(0xa8352a,14),'t2')}
 B.add(tube(loop(F,[0,.475,.205],[1,0,0],[0,.72,-.69],.3,16,.004),.012,{closed:1,seg:22,ring:6,fl:.5,up:[0,0,1]}),M.cloth(0xa8352a,14),near(rig,['chest','neck'],3));{const q=march(F,0,.40,.6,0,0,-1,o,.010).toArray();for(const s of[-1,1]){B.add(at(sdf((x,y,z)=>smin(sEll(x,y,z,.034,.004,0,.032,.022,.011),sEll(x,y,z,.050,.004,0,.016,.028,.012),.02),[-.01,-.04,-.02,.08,.04,.02],.0155),q[0],q[1],q[2],0,0,0,[s,1,1]),M.cloth(0xb93f2f,14),'chest');B.add(tube([[q[0]+s*.004,q[1]-.006,q[2]],[q[0]+s*.022,q[1]-.040,q[2]+.004],[q[0]+s*.026,q[1]-.072,q[2]-.004]],.012,{seg:5,ring:6,fl:.25,up:[0,0,1]}),M.cloth(0xa8352a,14),'chest')}B.add(at(ball(.013,8,6),...q),M.cloth(0x8e2a20,14),'chest')}
 return{rig,g:B.done()}}
// ── Quill, the pull-along duck
const QU={H:.58,u:.075,hc:[0,.462,.105],eye:{x:.045,y:.012,z:.036,r:.0215,c:0x4a2f16,out:.62,lid:.66,low:.66,lash:.08,iris:1.05}};
function quillGeo(){const c=QU,[,hy,hz]=c.hc,e=c.eye,d={body:[null,0,0,0],duck:['body',0,.13,0],neck:['duck',0,.31,.075],head:['neck',0,.405,.092,0,.49,.105],bill:['head',0,.446,.165],w0:['body',0,.052,.105],w1:['body',0,.052,-.105],wR:['duck',-.098,.285,.030],wL:['duck',.098,.285,.030],fe:['head',.045,.500,.075],s0:['body',0,.085,.185],s1:['s0',0,.075,.26],s2:['s1',0,.045,.34],s3:['s2',0,.016,.43,0,.014,.52],tl:['duck',0,.26,-.15]};
 for(const[k,s]of SD){for(const n of['ey','ul','ll'])d[n+k]=['head',s*e.x,hy+e.y,hz+e.z];d['br'+k]=['head',s*e.x,hy+e.y+.034,hz+e.z]}const rig=new Rig(d),B=new Build(rig),ix=rig.ix,o=V();
 const OAK=0xc08a50,GRN=0x2f5a3a,CRM=0xe8dabb,RED=0xb23a26,ch=(a,q=.55)=>(x,y,z)=>{const n=noise(x*34+3,y*34+z*27)+.5*noise(x*95,y*90+z*80);return n>q?mixc(OAK,0x8a5a30,.3):a};
 const F=(x,y,z)=>{let d=smin(sEll(x,y,z,0,.225,-.005,.100,.092,.150),sEll(x,y,z,0,.245,.075,.080,.080,.070),.06);d=smin(d,sCap(x,y,z,0,.27,-.10,0,.325,-.185,.055,.022),.05);d=smin(d,sCap(x,y,z,0,.29,.070,0,.40,.092,.062,.046),.05);return d};
 const HF=(x,y,z)=>smin(sEll(x,y,z,0,hy,hz,.074,.072,.080),sEll(x,y,z,0,hy-.012,hz+.045,.044,.036,.036),.03);
 const PW=(fn)=>({...M.wood(fn,7),r:.48,cc:.35,b:.8});
 B.add(sdf(F,[-.13,.12,-.23,.13,.44,.17],.0205,{ao:.03}),PW((x,y,z)=>{const r=.355+.10*(z-.09);return y>r+.012?ch(GRN)(x,y,z):y>r-.010?CRM:z>.03&&y>.18?ch(0x8a4a26)(x,y,z):mixc(OAK,0x9a6a3a,smooth(.2,.13,y))}),near(rig,['duck','neck'],4,.03));
 B.add(sdf(HF,[-.10,.37,.0,.10,.55,.21],.0165,{ao:.03}),PW(ch(GRN)),'head');
 const BI=(up)=>(x,y,z)=>{const t=clamp((z-.145)/.085);const w=lerp(.030,.040,smooth(.2,.85,t));return smax(sEll(x,y,z,0,.448,.178,w,up?.024+.012*(1-t):.016,.062),up?.4465-y:y-.4445,.004)-.0008};B.add(sdf(BI(1),[-.055,.43,.10,.055,.50,.26],.0115),PW(ch(0xd98a24)),'head');B.add(sdf(BI(0),[-.055,.41,.10,.055,.46,.26],.0115),PW(0xc4761c),'bill');B.add(tube([[-.022,.447,.150],[-.018,.447,.212],[0,.447,.224],[.018,.447,.212],[.022,.447,.150]],.003,{seg:10,ring:4}),M.plain(0x4a1712),'bill');
 for(const s of[-1,1])B.add(at(ball(.0035,6,4),s*.011,.474,.190),M.plain(0x3a1d0c),'head');
 eyes(B,e,hy,hz,0x1c120a,0x3d6b48,0x4c7a56,q=>({...M.wood(q,7),r:.5,cc:.3}));for(const[k,s]of SD){const P=[[s*.028,.505,.150],[s*.044,.512,.142],[s*.060,.506,.122]];B.add(tube(P,t=>.0044*sin(PI*clamp(t,.1,.9)),{seg:6,ring:5}),M.plain(0x1c2a1c,.6),'br'+k);
  // wings: three carved feathers on a leather hinge
  for(let i=0;i<3;i++){const L_=.150-.028*i;B.add(at(sdf((x,y,z)=>sEll(x,y,z,0,0,-L_*.45,.0085,.034-.004*i,L_*.55),[-.02,-.05,-.18,.02,.05,.05],.0175),s*(.104+.008*i),.268-.030*i+.014,.028-.012*i,.16+.13*i,s*-.10,0),PW(ch([0x35607a,0xe8dabb,0x8a4a26][i])),'w'+k)}
  B.add(at(box(.016,.036,.036,.006),s*.100,.280,.030),M.leather(0x5b3318,9),'w'+k);for(const y of[.270,.292])B.add(at(ball(.0048,6,4),s*.112,y,.030),M.brass(),'w'+k)}
 // carved tail curl and the quill behind the ear
 B.add(tube([[0,.315,-.170],[0,.350,-.200],[0,.383,-.190],[0,.375,-.165],[0,.358,-.172]],t=>.015*(1-t*.75),{seg:10,ring:7}),PW(ch(GRN)),'tl');
 B.add(tube([[.052,.480,.110],[.066,.520,.060],[.076,.570,.005],[.080,.612,-.055]],t=>.0032*(1.1-t*.8),{seg:8,ring:5}),M.plain(0xe6d8b6,.6),'fe');B.add(surf((q,v,w)=>{const c2=cr([[.058,.496,.090],[.066,.520,.060],[.076,.570,.005],[.081,.616,-.060]]);c2.getPoint(v,w);const wd=.023*Math.pow(sin(PI*clamp(v*.95+.04)),.7),k=(q-.5)*2;w.y+=k*wd*.75+.002*sin(v*40)*abs(k);w.z+=k*wd*.75;w.x+=.006*(1-k*k)},4,14,{th:.0015,out:[-3,.5,0]}),M.felt((x,y,z)=>mixc(0xeee3c8,0x35607a,smooth(.565,.60,y)),12),'fe');
 // base board, axles, wheels, pull string with bead
 B.add(at(box(.150,.026,.340,.010,2),0,.100,0),{...M.wood((x,y,z)=>mixc(OAK,0x8a5a30,.25),-4)},'body');B.add(at(cyl(.034,.030,.036,10,.004),0,.108,.0),M.wood(0x9a6a3a,7),'duck');for(const s of[-1,1])for(const z of[-.105,.105])B.add(at(box(.024,.040,.034,.006),s*.052,.072,z),M.wood(0x9a6a3a,-5),'body');
 for(const[z,b]of[[.105,'w0'],[-.105,'w1']]){B.add(rod([-.092,.052,z],[.092,.052,z],.0085,.0085,8),M.wood(0x7a5230,-6),b);for(const s of[-1,1]){const w=at(lathe([[1e-5,-.013],[.018,-.0145],[.026,-.010],[.038,-.010],[.047,-.0125],[.052,-.008],[.0525,.008],[.047,.0125],[.038,.010],[.026,.010],[.018,.0145],[1e-5,.013]],20),0,0,0,0,0,PI/2);B.add(at(w,s*.090,.052,z),{...M.wood((x,y,q)=>{const r=hypot(y-.052,q-z),a=Math.atan2(y-.052,q-z);return r>.043?ch(RED,.7)(x,y,q):r<.014?0xc8913f:(((a/TAU*6)%1+1)%1)<.5?ch(CRM,.75)(x,y,q):ch(0xe0a53a,.75)(x,y,q)},8),r:.5,cc:.35},b);B.add(at(ball(.0085,8,6),s*.106,.052,z),M.brass(),b)}}
 B.add(at(torus(.010,.0028,8,5),0,.092,.178,0,PI/2),M.brass(),'body');B.add(tube([[0,.090,.186],[0,.080,.24],[0,.048,.32],[0,.018,.42],[.01,.010,.50]],.0034,{seg:18,ring:5}),M.straw(0xd8c49a,-40),near(rig,['s0','s1','s2','s3'],4));B.add(at(ball(.017,10,8),.012,.017,.512),{...M.wood(ch(RED),8),cc:.4},'s3');
 return{rig,g:B.done()}}
class Duck{constructor(){const{rig,g}=memo('quill',quillGeo);this.id='quill';this.height=QU.H;this.root=new T.Group();this.root.name='quill';const r=this.r=skinned(this.root,rig,g,ub(),QU.H);this.ix=rig.ix;this.rig=rig;this.t=Math.random()*20;this.ro=0;this.sp=0;this.W={talk:0,happy:0,sit:0,sleep:0,pray:0};this.blink=w0();this.bl=0;this.bi=0;this.gt=0;this.gx=this.gy=0;this.ly=this.lp=this.lk=0;this.sw=new Spring(70,5);this.ss=new Spring(40,4);this.sb=new Spring(110,6);this.py=0;this.head=new T.Object3D();this.head.position.set(0,.06,.01);r.b[rig.ix.head].add(this.head);this.back=new T.Object3D();this.back.position.set(0,.20,-.03);r.b[rig.ix.duck].add(this.back)}
 update(dt,s={}){dt=min(dt,.1);const b=this.r.b,ix=this.ix,W=this.W,t=this.t+=dt,pose=s.pose,d=(k,v,r=6)=>{W[k]=damp(W[k],v?+v:0,r,dt)};d('talk',s.talk,14);d('happy',max(s.happy||0,pose==='cheer'?1:0));d('sit',s.sit>.5||pose==='sit'||pose==='read'?1:0);d('sleep',pose==='sleep');d('pray',pose==='pray');const os=this.sp,sp=this.sp=damp(this.sp,s.speed||0,9,dt);this.ro+=sp/.052*dt;const mv=min(1,abs(sp)*1.2),ry=this.root.rotation.y;let dy=ry-this.py;this.py=ry;if(abs(dy)>1)dy=0;const tr=clamp(dy/max(dt,.004),-5,5);
  // painted wheels roll true; an off-centre axle gives the whole duck its clack-clack waddle
  b[ix.w0].rotation.x=this.ro;b[ix.w1].rotation.x=this.ro+.7;const cl=sin(this.ro),jog=abs(sin(this.ro))*.010*mv,hop=W.happy*abs(sin(t*7))*.035*(1-mv);b[ix.body].position.y=jog+hop;b[ix.body].rotation.x=-.03*cos(this.ro)*mv-.10*W.happy*sin(t*7)*(1-mv);b[ix.body].rotation.z=.035*cl*mv;
  const ac=clamp((sp-os)/max(dt,.004)*.012,-.25,.25);b[ix.duck].rotation.x=this.sb.to(-ac+.03*sin(t*1.5)+.05*sp*.3+.10*W.pray,dt);b[ix.duck].rotation.z=.07*sin(this.ro*.5)*mv+.02*sin(t*1.1);b[ix.duck].position.y=.13-.018*max(W.sit,W.sleep);
  let ly=0,lp=0;if(s.look){mI.copy(this.root.matrixWorld).invert();v1.copy(s.look).applyMatrix4(mI);v1.y-=QU.hc[1];ly=clamp(Math.atan2(v1.x,v1.z),-1.4,1.4);lp=clamp(-Math.atan2(v1.y,hypot(v1.x,v1.z)),-.7,.6);this.lk=damp(this.lk,1,6,dt)}else this.lk=damp(this.lk,0,5,dt);this.ly=damp(this.ly,ly,7,dt);this.lp=damp(this.lp,lp,7,dt);const k=this.lk*(1-W.sleep)*(1-W.pray);
  let nx=.12*cos(this.ro+.6)*mv+.05*noise(t*.3,2)+W.talk*(-.05+.09*sin(t*7)),ny=lerp(noise(t*.24,8)*.8,this.ly*.9,k),nz=.18*noise(t*.2,5)+.12*W.talk*sin(t*2.3);nx=lerp(nx,this.lp*.8,k);nx=lerp(nx,.72,W.pray);ny=lerp(ny,0,W.pray);nx=lerp(nx,.25,W.sleep);ny=lerp(ny,2.3,W.sleep);b[ix.neck].rotation.set(nx*.5,ny*.4,nz*.5);b[ix.head].rotation.set(nx*.6,ny*.6,nz*.6);b[ix.neck].position.y=.18+.006*sin(t*2)-.03*W.sleep;
  this.bi=damp(this.bi,max(W.talk*(.10+.42*abs(sin(t*9.5+sin(t*4)))),.25*W.happy*abs(sin(t*7))),24,dt);b[ix.bill].rotation.x=this.bi;const fl=this.sw.to(.05+.45*mv*abs(sin(this.ro*.5))+W.happy*(.55+.55*sin(t*16))+.12*W.talk*sin(t*8),dt);b[ix.wR].rotation.set(-fl*.3,-fl*.35,-fl);b[ix.wL].rotation.set(-fl*.3,fl*.35,fl);b[ix.fe].rotation.set(-.10*mv-.05*sin(t*1.9),0,.08*sin(t*1.3));b[ix.tl].rotation.x=.12*sin(this.ro)*mv+.12*W.happy*sin(t*14);
  const st=this.ss.to(-tr*.18,dt);for(let i=0;i<4;i++)b[ix['s'+i]].rotation.y=st*(.4+.2*i)+.05*sin(t*.7+i);b[ix.s0].rotation.x=-.10*mv;
  this.blink-=dt;if(this.blink<0){this.bl=1;this.blink=w0()}this.bl=max(0,this.bl-dt*6);let c=this.bl>0?smooth(0,.8,1-abs(this.bl*2-1)):0;c=max(c,W.sleep,W.pray);this.gt-=dt;if(this.gt<0){this.gt=.5+Math.random()*2;this.gx=(Math.random()-.5)*.4;this.gy=(Math.random()-.5)*.2}for(const[q,sd]of SD){const e=b[ix['ey'+q]];e.rotation.x=damp(e.rotation.x,this.gy,20,dt);e.rotation.y=damp(e.rotation.y,this.gx,20,dt);b[ix['ul'+q]].rotation.x=c*.98+.05*W.happy;b[ix['ll'+q]].rotation.x=-c*.36-.22*W.happy;b[ix['br'+q]].position.y=QU.eye.y+QU.hc[1]-.405+.034+.004*noise(t*.8,sd)+.006*W.happy}}}
export function makeToy(id,A){detailTex(A);if(id==='quill')return new Duck();
 if(id==='buttons'){const{rig,g}=memo('buttons',eleGeo),p=new Quad('buttons',ELE,rig,g),b=p.r.b,ix=rig.ix,sp=[0,1,2,3,4].map(()=>new Spring(45,4.5));p.post=(dt,s,t)=>{const W=p.W,up=max(W.happy,.55*W.talk*max(0,sin(t*2.1)));for(let i=0;i<5;i++){const q=b[ix['r'+i]];q.rotation.x=sp[i].to(-up*(.42+.12*i)+(i>1?-.10:.04)*sin(t*1.2-i*.6)+.10*sin(TAU*p.ph*2-i*.7)*min(1,p.sp)-W.sleep*(i>2?.35:-.05)+W.pray*.10,dt);q.rotation.z=.09*sin(t*.9-i*.7)*(1-W.pray)+.08*W.happy*sin(t*9-i)}};return p}
 const{rig,g}=memo('tinwick',tinGeo),p=new Person('tinwick',TIN,rig,g),b=p.r.b,ix=rig.ix,pl=new Spring(60,4);let ka=0;const book=bookRig();p.bodyB.add(book.root);book.root.visible=false;p.book=book;
 p.post=(dt,s,t)=>{ka+=dt*(.7+p.sp*1.6+p.w.talk*1.2+p.w.happy*4)*(1-p.w.sleep);const tk=Math.floor(ka*3)/3+Math.pow((ka*3)%1,3)/3;b[ix.key].rotation.z=tk*TAU*.5;b[ix.plume].rotation.x=pl.to(-.05-p.sp*.09+.10*sin(TAU*p.ph*2)*min(1,p.sp)-b[ix.head].rotation.x*.4,dt);b[ix.plume].rotation.z=.06*sin(t*1.6);// clockwork judder
  const j=.012*(1-min(1,p.sp))*((t*3%1)<.12?1:0);b[ix.chest].rotation.y+=j;b[ix.head].rotation.y-=j*1.5;bookPose(p,book,dt)};return p}
