// The camera and the darkroom: HDR scene -> small bloom chain -> quarter-size sun shafts -> ONE full-screen finish
// (edge smoothing, sharpening, bloom, shafts, exposure, filmic curve, colour grade by time of day, vignette, damage / water tints).
// post.scale (0.5..1) shrinks the 3D render only; call setScale() to trade sharpness for speed at run time.
import * as T from 'three';
import {clamp,lerp,smooth,G,V} from './util.js';
const VS='varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}';
const mat=(fs,uniforms,o={})=>new T.ShaderMaterial({vertexShader:VS,fragmentShader:'varying vec2 u;\n'+fs,uniforms,depthTest:false,depthWrite:false,toneMapped:false,fog:false,...o});
const val=v=>({value:v});
// first halving: keeps only what glows, tames single-pixel sparkles, and stores "how much sky" in alpha for the shafts
const FIRST=`uniform sampler2D t;uniform vec2 px;uniform vec2 uTh;
vec4 s(vec2 o){vec4 c=texture2D(t,u+o*px);c.rgb=min(max(c.rgb,0.),vec3(24.));float l=max(c.r,max(c.g,c.b));float k=clamp(l-uTh.x+uTh.y,0.,2.*uTh.y);k=max(k*k/(4.*uTh.y+1e-4),l-uTh.x)/max(l,1e-4);return vec4(c.rgb*k,1.-clamp(c.a,0.,1.))*vec4(vec3(1./(1.+l*k*.35)),1.);}
void main(){gl_FragColor=(s(vec2(-1.,-1.))+s(vec2(1.,-1.))+s(vec2(-1.,1.))+s(vec2(1.,1.)))*.25;}`;
const DOWN=`uniform sampler2D t;uniform vec2 px;void main(){vec4 c=texture2D(t,u)*4.;c+=texture2D(t,u+px*vec2(-1.,-1.))+texture2D(t,u+px*vec2(1.,-1.))+texture2D(t,u+px*vec2(-1.,1.))+texture2D(t,u+px*vec2(1.,1.));gl_FragColor=c*.125;}`;
const UP=`uniform sampler2D t;uniform vec2 px;uniform float k;void main(){vec3 c=(texture2D(t,u+px*vec2(-2.,0.))+texture2D(t,u+px*vec2(2.,0.))+texture2D(t,u+px*vec2(0.,-2.))+texture2D(t,u+px*vec2(0.,2.))).rgb;c+=2.*(texture2D(t,u+px*vec2(-1.,1.))+texture2D(t,u+px*vec2(1.,1.))+texture2D(t,u+px*vec2(-1.,-1.))+texture2D(t,u+px*vec2(1.,-1.))).rgb;gl_FragColor=vec4(c/12.*k,0.);}`;
const SHAFT=`uniform sampler2D t;uniform vec2 uS;uniform float uA;float h(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){vec2 d=(uS-u);float L=length(d*vec2(uA,1.));vec2 st=d*min(1.,.95/max(L,.001))/20.;vec2 p=u+st*h(gl_FragCoord.xy);float a=0.,w=1.;for(int i=0;i<20;i++){vec2 q=(uS-p)*vec2(uA,1.);float g=exp(-dot(q,q)*5.);vec2 e=step(abs(p-.5),vec2(.5));a+=texture2D(t,clamp(p,0.,1.)).a*g*w*mix(.0,1.,e.x*e.y);w*=.955;p+=st;}gl_FragColor=vec4(a/12.);}`;
const FINAL=`uniform sampler2D tS,tB,tR;uniform vec2 px;uniform float uTime,uExp,uBloom,uSat,uCon,uVig,uHurt,uLow,uWater,uFlash,uBars,uSharp,uNightV,uAsp,uShaft,uAds;uniform vec3 uShaftC,uLift,uGain,uMidT;
vec3 dn(vec3 c){return c/(1.+max(c.r,max(c.g,c.b)));}vec3 up(vec3 c){return c/max(1.-max(c.r,max(c.g,c.b)),.012);}
float lu(vec3 c){return dot(c,vec3(.299,.587,.114));}vec3 S(vec2 p){return dn(max(texture2D(tS,p).rgb,0.)*uExp);}
vec3 film(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
float h(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
void main(){vec2 p=u;if(uWater>.01)p+=uWater*vec2(sin(u.y*17.+uTime*1.7),cos(u.x*14.+uTime*1.4))*.0026;
 vec3 m=S(p),a=S(p+px*vec2(-1.,1.)*.75),b=S(p+px*vec2(1.,1.)*.75),c=S(p+px*vec2(-1.,-1.)*.75),d=S(p+px*vec2(1.,-1.)*.75);
 float lm=lu(m),la=lu(a),lb=lu(b),lc=lu(c),ld=lu(d),mn=min(lm,min(min(la,lb),min(lc,ld))),mx=max(lm,max(max(la,lb),max(lc,ld)));vec3 col=m;
#ifdef FXAA
 if(mx-mn>max(.035,mx*.11)){vec2 g=vec2(-((la+lb)-(lc+ld)),(la+lc)-(lb+ld));float r=max((la+lb+lc+ld)*.03125,.0078);g=clamp(g/(min(abs(g.x),abs(g.y))+r),-6.,6.)*px;
  vec3 q=.5*(S(p-g*.1667)+S(p+g*.1667)),z=q*.5+.25*(S(p-g*.5)+S(p+g*.5));float l=lu(z);col=(l<mn||l>mx)?q:z;}
#endif
 vec3 soft=(a+b+c+d)*.25;float lim=min(mn,1.-mx)/max(mx,.02);col=clamp(col+(m-soft)*uSharp*clamp(lim*1.6,0.,1.),0.,.985);
 if(uAds>.01){float e=smoothstep(.30,.75,length((u-.5)*vec2(uAsp,1.)))*uAds;col=mix(col,(a+b+c+d+S(p+px*vec2(3.,0.))+S(p-px*vec2(3.,0.))+S(p+px*vec2(0.,3.))+S(p-px*vec2(0.,3.)))*.125,e);}
 vec3 x=up(col);x+=texture2D(tB,p).rgb*uBloom*uExp;x+=uShaftC*texture2D(tR,p).r*uShaft*uExp;
 // colour grade in light, then a filmic curve that keeps blues blue and greens green
 float l=lu(x);x*=mix(uLift,uGain,smoothstep(.0,.85,l));x=mix(vec3(l),x,uSat);x=max(x,0.);
 float nl=smoothstep(.10,.0,l)*uNightV;x=mix(x,vec3(lu(x))*vec3(.60,.95,1.30),nl*.5);
 float pk=max(x.r,max(x.g,x.b))+1e-4;vec3 hue=x/pk*film(vec3(pk));vec3 y=mix(film(x),mix(hue,vec3(1.),pow(clamp(pk*.09,0.,1.),2.)),.42);
 y=pow(y,vec3(1./2.2));y=mix(y,y*y*(3.-2.*y),uCon);y*=mix(vec3(1.),uMidT,4.*y*(1.-y));
 if(uLow>.01)y=mix(y,vec3(lu(y))*vec3(1.05,.98,.95),uLow*.55);
 if(uWater>.01){y=mix(y,y*vec3(.55,1.02,1.05)+vec3(.0,.035,.05),uWater*.7);}
 vec2 q=(u-.5)*vec2(mix(1.,uAsp,.45),1.);float v=dot(q,q);y*=1.-uVig*smoothstep(.10,.85,v)*(1.+uAds*.9);
 float ed=smoothstep(.10,.62,v)*(uHurt+uLow*.35*(.6+.4*sin(uTime*4.2)));y=mix(y,y*vec3(1.,.42,.30)+vec3(.30,.04,.01)*ed,clamp(ed*.85,0.,.9));
 y+=uFlash*vec3(1.,.97,.90)*(1.-y*.5);y+=(h(gl_FragCoord.xy)-.5)/255.;
 y*=smoothstep(uBars-.0015,uBars+.0015,u.y)*smoothstep(uBars-.0015,uBars+.0015,1.-u.y);gl_FragColor=vec4(y,1.);}`;
// low tier: the scene goes straight to the screen, then one blended quad carries the tints so nothing is lost for story moments
const CHEAP=`uniform float uVig,uHurt,uWater,uFlash,uBars,uAsp;void main(){vec2 q=(u-.5)*vec2(mix(1.,uAsp,.45),1.);float v=dot(q,q);vec4 c=vec4(0.,0.,0.,uVig*smoothstep(.10,.85,v)*.8);c=mix(c,vec4(.75,.10,.03,.75),smoothstep(.12,.7,v)*uHurt);c=mix(c,vec4(.02,.30,.36,.42),uWater*.8);c=mix(c,vec4(1.,.97,.9,1.),uFlash);float b=step(uBars,u.y)*step(uBars,1.-u.y);gl_FragColor=mix(vec4(0.,0.,0.,1.),c,b);}`;
const LV=6;
export class Post{
 constructor(renderer,scene,camera,Q){Object.assign(this,{r:renderer,scene,camera,Q});this.full=!!Q.bloom;this.scale=1;this.sun=V();this.f=0;
  const g=new T.BufferGeometry();g.setAttribute('position',new T.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3));g.setAttribute('uv',new T.Float32BufferAttribute([0,0,2,0,0,2],2));
  this.q=new T.Mesh(g);this.q.frustumCulled=false;this.qs=new T.Scene();this.qs.matrixWorldAutoUpdate=false;this.qs.add(this.q);this.qc=new T.Camera();
  renderer.toneMapping=this.full?T.NoToneMapping:T.ACESFilmicToneMapping;
  this.u={uTime:G.uTime,uVig:val(.30),uHurt:val(0),uWater:val(0),uFlash:val(0),uBars:val(0),uAsp:val(1.7)};
  if(this.full){const o={type:T.HalfFloatType,depthBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter,generateMipmaps:false};
   this.rt=new T.WebGLRenderTarget(4,4,{...o,depthBuffer:true,samples:Q.msaa||0});this.b=Array.from({length:LV},()=>new T.WebGLRenderTarget(4,4,o));this.sh=new T.WebGLRenderTarget(4,4,o);
   this.m1=mat(FIRST,{t:val(null),px:val(new T.Vector2()),uTh:val(new T.Vector2(1.15,.55))},{blending:T.NoBlending});this.m2=mat(DOWN,{t:val(null),px:val(new T.Vector2())},{blending:T.NoBlending});
   this.m3=mat(UP,{t:val(null),px:val(new T.Vector2()),k:val(1)},{blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,transparent:true});this.m4=mat(SHAFT,{t:val(null),uS:val(new T.Vector2()),uA:val(1.7)},{blending:T.NoBlending});
   Object.assign(this.u,{tS:val(this.rt.texture),tB:val(this.b[0].texture),tR:val(this.sh.texture),px:val(new T.Vector2()),uExp:val(1),uBloom:val(.1),uSat:val(1.1),uCon:val(.25),uLow:val(0),uSharp:val(.5),uNightV:val(0),uShaft:val(0),uAds:val(0),uShaftC:val(new T.Color()),uLift:val(new T.Color(1,1,1)),uGain:val(new T.Color(1,1,1)),uMidT:val(new T.Color(1,1,1))});
   this.m5=mat(FINAL,this.u,{blending:T.NoBlending,defines:Q.msaa?{}:{FXAA:1}})}
  else this.m5=mat(CHEAP,this.u,{transparent:true});
  const s=renderer.getSize(new T.Vector2());this.setSize(s.x,s.y,renderer.getPixelRatio())}
 setSize(w,h,pr=1){this.w=w;this.h=h;this.pr=pr;this.r.setPixelRatio(pr);this.r.setSize(w,h);this.fit()}
 setScale(k){k=clamp(k,.4,1);if(Math.abs(k-this.scale)>.02){this.scale=k;this.fit()}}
 fit(){this.u.uAsp.value=this.w/Math.max(1,this.h);if(!this.full)return;const W=Math.max(8,Math.round(this.w*this.pr*this.scale)),H=Math.max(8,Math.round(this.h*this.pr*this.scale));this.rt.setSize(W,H);this.u.px.value.set(1/W,1/H);let a=W,b=H;for(let i=0;i<LV;i++){a=Math.max(2,a>>1);b=Math.max(2,b>>1);this.b[i].setSize(a,b);if(i===1)this.sh.setSize(a,b)}}
 pass(m,to){this.q.material=m;this.r.setRenderTarget(to);this.r.render(this.qs,this.qc)}
 render(dt,s={}){const r=this.r,U=this.u,n=s.night||0,dk=s.dusk||0,w=s.weather||0,morn=G.uSun.value.x>0?1:0,ga=dk*(1-morn),mo=dk*morn;
  U.uHurt.value=s.hurt||0;U.uWater.value=s.underwater||0;U.uFlash.value=s.flash||0;U.uBars.value=(s.bars||0)*.095;U.uVig.value=lerp(.17,.40,Math.max(n,ga*.5));
  if(!this.full){r.toneMappingExposure=lerp(.92,1.25,n);r.setRenderTarget(null);r.render(this.scene,this.camera);if(U.uHurt.value+U.uWater.value+U.uFlash.value+U.uBars.value>.004){const ac=r.autoClear;r.autoClear=false;this.pass(this.m5,null);r.autoClear=ac}return}
  const sa=r.shadowMap.autoUpdate;r.setRenderTarget(this.rt);if(G.uSkyA)G.uSkyA.value=0;r.render(this.scene,this.camera);if(G.uSkyA)G.uSkyA.value=1;r.shadowMap.autoUpdate=false;
  // bloom
  const B=this.b;this.m1.uniforms.t.value=this.rt.texture;this.m1.uniforms.px.value.copy(U.px.value);this.m1.uniforms.uTh.value.set(lerp(1.25,.42,n),lerp(.5,.25,n));this.pass(this.m1,B[0]);
  for(let i=1;i<LV;i++){this.m2.uniforms.t.value=B[i-1].texture;this.m2.uniforms.px.value.set(1/B[i-1].width,1/B[i-1].height);this.pass(this.m2,B[i])}
  // sun shafts, only while the sun is in or near the frame
  const S=this.sun.copy(G.uSun.value).multiplyScalar(500).add(this.camera.position).project(this.camera);const e=this.camera.matrixWorld.elements,fr=-(e[8]*G.uSun.value.x+e[9]*G.uSun.value.y+e[10]*G.uSun.value.z);
  const vis=fr>0?smooth(1.75,.85,Math.max(Math.abs(S.x),Math.abs(S.y)))*smooth(.05,.35,fr):0,k=vis*lerp(lerp(.08,.16,dk),.12,n)*(1-w*.7)*(1-(s.underwater||0)*.5);U.uShaft.value=k;
  if(k>.003){this.m4.uniforms.t.value=B[1].texture;this.m4.uniforms.uS.value.set(S.x*.5+.5,S.y*.5+.5);this.m4.uniforms.uA.value=U.uAsp.value;this.pass(this.m4,this.sh)}
  U.uShaftC.value.copy(G.uSunCol.value).multiplyScalar(n>.5?2.2:1);
  const ac=r.autoClear;r.autoClear=false;for(let i=LV-1;i>0;i--){this.m3.uniforms.t.value=B[i].texture;this.m3.uniforms.px.value.set(.5/B[i].width,.5/B[i].height);this.m3.uniforms.k.value=.92;this.pass(this.m3,B[i-1])}r.autoClear=ac;
  // colour script: fresh morning, clear noon, honey evening, moonlit night
  const mix4=(o,a,b,c,d)=>{const j=(1-n)*(1-dk),g=(1-n)*ga,m=(1-n)*mo;o.setRGB(a[0]*m+b[0]*j+c[0]*g+d[0]*n,a[1]*m+b[1]*j+c[1]*g+d[1]*n,a[2]*m+b[2]*j+c[2]*g+d[2]*n)};
  mix4(U.uLift.value,LIFT[0],LIFT[1],LIFT[2],LIFT[3]);mix4(U.uGain.value,GAIN[0],GAIN[1],GAIN[2],GAIN[3]);mix4(U.uMidT.value,MID[0],MID[1],MID[2],MID[3]);
  U.uExp.value=lerp(lerp(1.0,.92,ga),2.35,n)*(this.exposure||1);U.uBloom.value=lerp(lerp(.050,.085,dk),.12,n);U.uSat.value=lerp(lerp(1.05,1.10,dk),.95,n)*(1-w*.25);U.uCon.value=lerp(lerp(.30,.42,dk),.30,n);U.uNightV.value=n;
  U.uLow.value=s.health===undefined?0:smooth(.35,.05,s.health);U.uAds.value=s.ads||0;U.uSharp.value=this.Q.msaa?.45:.60;
  this.pass(this.m5,null);r.shadowMap.autoUpdate=sa}
 dispose(){if(this.full){this.rt.dispose();this.sh.dispose();for(const b of this.b)b.dispose();for(const m of[this.m1,this.m2,this.m3,this.m4])m.dispose()}this.m5.dispose();this.q.geometry.dispose()}
}
const LIFT=[[.96,1.0,1.10],[.96,1.0,1.05],[1.04,.96,1.02],[.80,1.0,1.18]],GAIN=[[1.05,1.0,.97],[1.02,1.0,.97],[1.05,1.0,.93],[.94,1.0,1.10]],MID=[[1.01,1.01,1.02],[1.0,1.012,.99],[1.02,1.0,.975],[.97,1.0,1.06]];
