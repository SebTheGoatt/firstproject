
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
const rA=V(),rB=V(),vT=V(),vP=V(),vG=V(),vE=V(),vS=V(),qT=new T.Quaternion(),qG=new T.Quaternion(),qH=new T.Quaternion(),qR=new T.Quaternion(),mI=new T.Matrix4(),mJ=new T.Matrix4(),v1=V(),v2=V(),v3=V();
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
  const rel=clamp(s.reload||0),RL=s.rl,rk=rel>0&&rel<1?smooth(0,.12,rel)*smooth(1,.87,rel):0,tl=RL?.tilt||[.32,-.15,.45];
  let jl=0;if(RL&&rk>0)for(const h of RL.hits){const q=rel-h;if(q>0&&q<.16)jl+=sin(q/.16*PI*2)*(1-q/.16)}
  if(rk>.01){const ey=RL?.eyes?.2+.8*smooth(RL.eyes[0],RL.eyes[1],rel)*smooth(RL.eyes[3],RL.eyes[2],rel):1;np+=.26*rk*ey;nw-=.22*rk*ey;P[12]+=.05*rk+.02*jl;P[17]+=.05*rk;P[7]-=.012*jl}
  const it=RL&&s.item?s.item(RL):null;if(this.rit&&this.rit!==it){this.rit.visible=false}if(it){if(it.parent!==this.handL)this.handL.add(it);it.visible=true;if(RL.vis)RL.vis(it,rel);else it.visible=rel>=RL.show[0]&&rel<RL.show[1]}this.rit=it;
  // look target
  let ly=0,lp=0;if(s.look){mI.copy(this.root.matrixWorld).invert();v1.copy(s.look).applyMatrix4(mI);v1.y-=c.hc[1];ly=clamp(Math.atan2(v1.x,v1.z),-1.15,1.15);lp=clamp(-Math.atan2(v1.y,hypot(v1.x,v1.z)),-.7,.7);this.lk=damp(this.lk,1,6,dt)}else this.lk=damp(this.lk,0,5,dt);this.ly=damp(this.ly,ly,7,dt);this.lp=damp(this.lp,lp,7,dt);const lw=this.lk*(1-W.pray)*(1-rd)*(1-W.sleep)*(1-am);nw=lerp(nw,this.ly*.8,lw);np=lerp(np,this.lp*.75-P[9]*.6,lw);
  if(s.nod)np+=.16*sin(t*8)*s.nod;
  // ── write the spine
  B.rot(ix.body,bp,bw_,brr);b[ix.body].position.set(bx,by,bz);B.fk(ix.body);const hb=B.off[ix.hips];b[ix.hips].position.set(hb.x+P[6]*LL,hb.y+P[7]*LL,hb.z+P[8]*LL);B.rot(ix.hips,P[9],P[10],P[11]);B.fk(ix.hips);B.rot(ix.spine,P[12],P[13],P[14]);B.fk(ix.spine);B.rot(ix.chest,P[15],P[16],P[17]);b[ix.chest].position.y=B.off[ix.chest].y*(1+.012*br);B.fk(ix.chest);
  B.rot(ix.neck,np*.4,nw*.35,nr*.4);B.fk(ix.neck);B.rot(ix.head,np*.6,nw*.65,nr*.6);B.fk(ix.head);
  // ── arms: positions ride on the chest, the aim pose is anchored to the right shoulder and the look pitch
  const qc=B.Q[ix.chest],wc=B.W[ix.chest];vS.set(0,c.shY-c.chestY,c.shZ||0);
  for(let a=0;a<2;a++){const M_=this.arms[a],o=M_.o,sd=M_.s;vT.set(sd*P[o]*L,P[o+1]*L,P[o+2]*L).add(vS).applyQuaternion(qc).add(wc);qT.setFromEuler(eA.set(P[o+3],sd*P[o+4],sd*P[o+5],'YXZ')).premultiply(qc);vP.set(sd*P[o+6],P[o+7],P[o+8]).applyQuaternion(qc);let cu=P[o+9];
   if(a===0){if(am>.01){tA.copy(b[M_.l.u].position).applyQuaternion(qc).add(wc);qG.copy(B.Q[ix.body]).multiply(qR.setFromEuler(eA.set(-pt*(1-.6*rk)+rk*tl[0]+jl*.07,rk*tl[1],.02+rk*tl[2]+jl*.05,'YXZ')));v1.set((c.aimO[0]+(RL?.14*rk:0))*L,(c.aimO[1]-.40*rk*(RL?.drop??1)+jl*.05)*L,(c.aimO[2]+(RL?.04:-.10)*rk)*L).applyQuaternion(qG).add(tA);vT.lerp(v1,am);qT.slerp(qG,am);v2.set(-1,-.75,-.25);vP.lerp(v2,am);cu=lerp(cu,1,am)}
    else if(rk>.01){qT.multiply(qR.setFromEuler(eA.set(-.25*rk,0,.5*rk,'YXZ')))}
    M_.P.copy(vT);M_.Q.copy(qT)}
   else{const sup=s.support,sw=sup?max(am,W.two)*(1-W.eat)*(1-W.drink):am*.9;if(sw>.01){const R=this.arms[0];
     if(sup){mJ.identity();let n=sup,g=0;while(n&&n!==this.hand&&g++<8){mJ.premultiply(mI.compose(n.position,n.quaternion,n.scale));n=n.parent}v1.setFromMatrixPosition(mJ)}else v1.set(0,.01,.26*H);
     if(rk>.01&&!RL){const q=sin(rel*TAU*1.5);v1.z=lerp(v1.z,v1.z*(.35+.35*abs(q)),rk);v1.y+=(-.03-.05*max(0,q))*rk*H}
     v1.applyQuaternion(R.Q).add(R.P);qG.copy(R.Q).multiply(qR.setFromEuler(eA.set(0,-.15,-1.45,'YXZ')));if(RL&&rel>0&&s.gun){const K=RL.k;let i=1;while(i<K.length-1&&rel>K[i][0])i++;const A=K[i-1],Z=K[i],u=clamp((rel-A[0])/max(1e-4,Z[0]-A[0])),e=Z[6]?u:smooth(0,1,u);
      const at=(k,o)=>k[1]==='s'?o.copy(v1):k[1]==='g'?o.set(k[2],k[3],k[4]).applyQuaternion(s.gun.quaternion).add(s.gun.position).applyQuaternion(R.Q).add(R.P):o.set(k[2]*H,k[3]*H,k[4]*H).applyQuaternion(B.Q[ix.hips]).add(B.W[ix.hips]);
      at(A,rA);at(Z,rB);const pb=lerp(A[1]==='b'?1:0,Z[1]==='b'?1:0,e);v1.copy(rA).lerp(rB,e);if(A[1]!==Z[1]&&(A[1]==='b'||Z[1]==='b')){v2.set(.05*H*sin(PI*e),0,.03*H*sin(PI*e)).applyQuaternion(B.Q[ix.hips]);v1.add(v2)}
      if(pb>0){qH.copy(B.Q[ix.hips]).multiply(qR.setFromEuler(eA.set(1.25,.2,.3,'YXZ')));qG.slerp(qH,pb)}this.rcu=lerp(A[5]??.62,Z[5]??.62,e)}else this.rcu=.62;
     vT.lerp(v1,sw);qT.slerp(qG,sw);v2.set(.9-.45*rk,-1,-.1-.2*rk).applyQuaternion(B.Q[ix.body]);vP.lerp(v2,sw);cu=lerp(cu,this.rcu,sw)}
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
