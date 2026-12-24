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
 add(g,s,w,fur){const b=this.P.length/3,n=g.p.length/3,fc=typeof s.c==='function'?s.c:null,c0=fc?null:C(s.c),v=s.v||0,bi=typeof w==='string'?this.rig.ix[w]:0,sh=s.sh||0,cc=s.cc||0,e=s.e||0,bm=s.b===undefined?1:s.b;if(typeof w==='string'&&bi===undefined)throw Error('bone '+w);const o=[];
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
