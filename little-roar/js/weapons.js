// Grandpa Bram's workshop: every weapon and tool Wren can hold.
// One weapon = one rigid-skinned mesh on a shared trim-sheet atlas (any number of moving parts, one draw call)
// + optional glass (one call) + optional energy glow (one call). Geometry is cached per id, programs are shared.
import * as T from 'three';
import {clamp,lerp,smooth,TAU,rng,haze} from './util.js';

// ───────── atlas: colour multiplier, normal, data (r cavity, g roughness, b wear noise) ─────────
const AW=1024,BAND={wood:[0,192],metal:[192,64],scroll:[256,128],motif:[384,128],leather:[512,128],feather:[640,128],stone:[768,128],rope:[896,64],horn:[960,64]};
const CELL={acorn:0,gauge:1,swirl:2,star:3,claw:4,moon:5,bolt:6,flame:7},DENS=1/.36; // texture widths per metre
const bv=(b,v)=>{const[y,h]=BAND[b];return(y+4+v*(h-8))/AW};
let TEX=null;
function strokes(w,h,f,blur=1){const c=document.createElement('canvas');c.width=w;c.height=h;const x=c.getContext('2d',{willReadFrequently:true});x.fillStyle='#000';x.fillRect(0,0,w,h);x.strokeStyle=x.fillStyle='#fff';x.lineCap=x.lineJoin='round';if(blur)x.filter=`blur(${blur}px)`;f(x);const d=x.getImageData(0,0,w,h).data,o=new Float32Array(w*h);for(let i=0;i<o.length;i++)o[i]=d[i*4]/255;return o}
function drawScroll(x){for(let k=-1;k<5;k++){const o=k*256;x.lineWidth=5;x.beginPath();for(let i=0;i<=64;i++){const u=i*4,y=64+26*Math.sin(u/256*TAU);i?x.lineTo(o+u,y):x.moveTo(o+u,y)}x.stroke();
  for(const[cx,cy,s,a0]of[[64,52,1,1.57],[192,76,-1,-1.57]]){x.lineWidth=4;x.beginPath();for(let i=0;i<=44;i++){const t=i/44,a=a0+s*t*TAU*1.6,r=34*(1-t*.86);x[i?'lineTo':'moveTo'](o+cx+Math.cos(a)*r,cy+Math.sin(a)*r)}x.stroke();x.beginPath();x.arc(o+cx+Math.cos(a0+s*10)*5,cy+Math.sin(a0+s*10)*5,5,0,TAU);x.fill()}
  for(const[u,v,a]of[[10,88,.6],[30,104,.1],[118,24,-.5],[100,20,-1.1],[138,40,2.6],[158,24,3],[246,104,3.7],[228,108,4.2]]){x.save();x.translate(o+u,v);x.rotate(a);x.beginPath();x.moveTo(-13,0);x.quadraticCurveTo(0,-9,14,0);x.quadraticCurveTo(0,9,-13,0);x.fill();x.restore()}}
 x.lineWidth=3;for(const y of[9,119]){x.beginPath();x.moveTo(0,y);x.lineTo(1024,y);x.stroke()}for(let i=0;i<64;i++)for(const y of[3,125]){x.beginPath();x.arc(i*16+8,y,2.6,0,TAU);x.fill()}}
function drawMotif(x){const L=(p,c)=>{x.beginPath();p.forEach((q,i)=>i?x.lineTo(...q):x.moveTo(...q));if(c)x.closePath();x.stroke()};
 for(let k=0;k<8;k++){x.save();x.beginPath();x.rect(k*128,0,128,128);x.clip();x.translate(k*128+64,64);x.lineWidth=4;
  if(k!==1){x.beginPath();x.arc(0,0,47,0,TAU);x.stroke();for(let i=0;i<24;i++){const a=i/24*TAU;x.beginPath();x.arc(Math.cos(a)*55,Math.sin(a)*55,3.2,0,TAU);x.fill()}}
  if(k===0){x.beginPath();x.moveTo(-22,-4);x.quadraticCurveTo(-20,26,0,36);x.quadraticCurveTo(20,26,22,-4);x.stroke();x.beginPath();x.ellipse(0,-9,27,13,0,0,TAU);x.stroke();for(let i=-3;i<4;i++){L([[i*8-6,-18],[i*8+6,0]]);L([[i*8+6,-18],[i*8-6,0]])}L([[0,-22],[5,-34]])}
  if(k===1){x.lineWidth=3;x.beginPath();x.arc(0,0,54,0,TAU);x.stroke();for(let i=0;i<=20;i++){const a=2.36+i/20*4.71,r=i%5?41:34;x.lineWidth=i%5?2.5:5;L([[Math.cos(a)*r,Math.sin(a)*r],[Math.cos(a)*49,Math.sin(a)*49]])}x.lineWidth=7;x.beginPath();x.arc(0,0,44,.05,.75);x.stroke()}
  if(k===2){x.lineWidth=5;x.beginPath();for(let i=0;i<=90;i++){const t=i/90,a=t*TAU*2.6,r=4+34*t;x[i?'lineTo':'moveTo'](Math.cos(a)*r,Math.sin(a)*r)}x.stroke();x.lineWidth=3;for(let i=0;i<24;i++){const a=i/24*TAU;L([[Math.cos(a)*28,Math.sin(a)*28],[Math.cos(a+.12)*38,Math.sin(a+.12)*38]])}}
  if(k===3){const s=(R,r)=>{const p=[];for(let i=0;i<10;i++){const a=i/10*TAU-1.571,q=i%2?r:R;p.push([Math.cos(a)*q,Math.sin(a)*q])}L(p,1)};s(38,16);s(22,9)}
  if(k===4)for(const a of[-1,0,1]){x.beginPath();x.moveTo(a*17-9,-32+Math.abs(a)*7);x.quadraticCurveTo(a*17+12,-6,a*17+3,34-Math.abs(a)*7);x.quadraticCurveTo(a*17+2,-2,a*17-9,-32+Math.abs(a)*7);x.fill()}
  if(k===5){x.beginPath();x.arc(-4,0,32,.75,5.53);x.stroke();x.beginPath();x.arc(10,0,25,1.05,5.23);x.stroke();for(const[a,b,r]of[[18,-8,4],[24,10,3],[10,4,2.5]]){x.beginPath();x.arc(a,b,r,0,TAU);x.fill()}}
  if(k===6)L([[10,-38],[-18,6],[-1,6],[-9,38],[20,-9],[3,-9]],1);
  if(k===7){for(const s of[1,.5]){x.beginPath();x.moveTo(0,34*s+(1-s)*18);x.bezierCurveTo(-36*s,30*s,-26*s,-6*s,-4*s,-38*s);x.bezierCurveTo(2*s,-14*s,30*s,-6*s,26*s,16*s);x.bezierCurveTo(24*s,28*s,12*s,34*s,0,34*s+(1-s)*18);x.stroke()}}
  x.restore()}}
function atlas(){if(TEX)return TEX;
 const R=rng(77),nt=new Float32Array(65536);for(let i=0;i<65536;i++)nt[i]=R();
 const tn=(x,y,px)=>{let i=Math.floor(x),j=Math.floor(y),f=x-i,g=y-j;f=f*f*(3-2*f);g=g*g*(3-2*g);let i1=(i+1)%px;i=((i%px)+px)%px;if(i1<0)i1+=px;j&=255;const a=j<<8,b=(j+1&255)<<8;return(nt[a+i]*(1-f)+nt[a+i1]*f)*(1-g)+(nt[b+i]*(1-f)+nt[b+i1]*f)*g};
 const sc=strokes(AW,128,drawScroll),mo=strokes(AW,128,drawMotif);
 const N=AW*AW,H=new Float32Array(N),col=new Uint8Array(N*4),dat=new Uint8Array(N*4),nrm=new Uint8Array(N*4),o=[0,0,0,0,0,0,0];
 const B={ // u,v in 0..1 -> [r,g,b,height,cavity,rough,wear]
  wood(u,v){const w=tn(u*5,v*3+9,5),w2=tn(u*12,v*8+40,12),ring=.5+.5*Math.sin((v*4.2+w*2.1+w2*.35)*TAU),fib=tn(u*46,v*110,46),fig=tn(u*38+v*3,v*2.5+60,38),pore=smooth(.72,.95,tn(u*34,v*96+31,34));
   const k=.62+.17*ring+.15*fib+.14*(fig-.5);o[0]=k-pore*.17;o[1]=k*.94-.03-pore*.19;o[2]=k*.86-.05-pore*.19;o[3]=ring*.12+fib*.35-pore*.9;o[4]=1-pore*.5;o[5]=.62+.2*fib+pore*.3;o[6]=tn(u*22,v*9+70,22)*.7+fib*.3},
  metal(u,v){const s=tn(u*10,v*60,10),d=tn(u*40,v*14+20,40),p=tn(u*14,v*5+90,14),sc=smooth(.86,.95,tn(u*24+v*9,v*30-u*0,24));const k=.9+.07*s-.05*smooth(.6,.9,p);o[0]=o[1]=o[2]=k;o[3]=s*.16-sc*.8-smooth(.8,.95,d)*.6;o[4]=1-sc*.3;o[5]=.5+.12*s+.2*smooth(.45,.85,p);o[6]=tn(u*30,v*10+50,30)},
  scroll(u,v,i){const g=sc[i],s=tn(u*20,v*50,20),p=tn(u*14,v*9+90,14);o[0]=o[1]=o[2]=(.92+.06*s)*(1-.62*g);o[3]=-g*3.4+s*.12;o[4]=1-g*.75;o[5]=.5+.15*s+.25*p+g*.4;o[6]=p},
  motif(u,v,i){const g=mo[i],s=tn(u*40,v*40,40),p=tn(u*24,v*9+20,24);o[0]=o[1]=o[2]=(.93+.06*s)*(1-.72*g);o[3]=-g*3.6+s*.1;o[4]=1-g*.8;o[5]=.48+.15*s+.2*p+g*.4;o[6]=p},
  leather(u,v){ // overlapping wrap: 8 turns per width, diagonal, stitched edges
   const t=(u*16+v*1)%1,a=smooth(0,.09,t)*smooth(1,.9,t),gr=tn(u*90,v*24,90),g2=tn(u*42,v*12+70,42),k=.52+.26*a+.16*gr+.12*g2,st=(Math.abs(t-.16)<.035&&((v*20)%1)<.55)?1:0;o[0]=k+st*.35;o[1]=k*.95+st*.35;o[2]=k*.88+st*.3;o[3]=a*3.2+t*1.2+gr*.6+st*1.2;o[4]=.35+.65*a;o[5]=.68+.2*gr;o[6]=.3+g2*.7},
  feather(u,v){const d=Math.abs(v-.5)*2,br=(u*84-d*7)%1,q=Math.sin((br<0?br+1:br)*Math.PI),n=tn(u*30,v*5,30),sh=smooth(.09,.03,d),bar=smooth(.35,.65,.5+.5*Math.sin((u*8-d*.6)*TAU));const k=(.55+.28*q+.14*n)*(1-.42*bar*smooth(.1,.4,d));o[0]=k+sh*.5;o[1]=k+sh*.45;o[2]=k+sh*.35;o[3]=q*.9+sh*3;o[4]=.75+.25*q;o[5]=.6;o[6]=.2},
  stone(u,v){const y=v*4;const a=tn(u*16,(y%4)*2,16)*.5+tn(u*34,v*18+40,34)*.3+tn(u*80,v*40+80,80)*.2,c=smooth(.055,.0,Math.abs(tn(u*9,v*4+120,9)-.5))*smooth(.35,.55,tn(u*12,v*5+150,12)),pit=smooth(.72,.85,tn(u*70,v*34,70));o[0]=.62+a*.5-c*.35-pit*.2;o[1]=.61+a*.49-c*.35-pit*.2;o[2]=.58+a*.48-c*.34-pit*.18;o[3]=a*2.6-c*2.2-pit*1.4;o[4]=1-c*.7-pit*.35;o[5]=.72+.15*a;o[6]=a*1.1},
  rope(u,v){const t=((u*22+v*1)%1+1)%1,q=Math.sin(t*Math.PI),f=tn(u*120+v*14,v*30,120),k=.42+.42*q+.18*f;o[0]=k;o[1]=k*.97;o[2]=k*.9;o[3]=q*4+f*.8;o[4]=.3+.7*q;o[5]=.8+.12*f;o[6]=0},
  horn(u,v){const g=tn(u*70,v*3+9,70),l=tn(u*5,v*26,5),c=smooth(.8,.95,tn(u*8,v*40+20,8)),k=.62+.2*g+.24*l-c*.25;o[0]=k;o[1]=k*.97;o[2]=k*.9;o[3]=g*1.1+l*.7-c*1.2;o[4]=1-c*.4-.2*(1-g);o[5]=.5+.25*g;o[6]=l}};
 for(const b in B){const[y0,h]=BAND[b],f=B[b];for(let y=0;y<h;y++){const v=(y-3.5)/(h-8);for(let x=0;x<AW;x++){f(x/AW,b==='scroll'||b==='motif'?v:v+2,y*AW+x);const i=(y0+y)*AW+x,j=i*4;H[i]=o[3];col[j]=clamp(o[0])*255;col[j+1]=clamp(o[1])*255;col[j+2]=clamp(o[2])*255;col[j+3]=255;dat[j]=clamp(o[4])*255;dat[j+1]=clamp(o[5])*255;dat[j+2]=clamp(o[6])*255;dat[j+3]=255}}}
 for(let y=0;y<AW;y++)for(let x=0;x<AW;x++){const i=y*AW+x,j=i*4,dx=(H[y*AW+(x+1&1023)]-H[y*AW+(x-1&1023)])*.42,dy=(H[Math.min(1023,y+1)*AW+x]-H[Math.max(0,y-1)*AW+x])*.42,q=1/Math.sqrt(dx*dx+dy*dy+1);nrm[j]=(-dx*q*.5+.5)*255;nrm[j+1]=(-dy*q*.5+.5)*255;nrm[j+2]=(q*.5+.5)*255;nrm[j+3]=255}
 const mk=(d,s)=>{const t=new T.DataTexture(d,AW,AW,T.RGBAFormat);t.wrapS=T.RepeatWrapping;t.magFilter=T.LinearFilter;t.minFilter=T.LinearMipmapLinearFilter;t.generateMipmaps=true;t.anisotropy=4;if(s)t.colorSpace=T.SRGBColorSpace;t.needsUpdate=true;return t};
 return TEX={map:mk(col,1),nrm:mk(nrm),dat:mk(dat)}}

// ───────── finishes: b band, c colour, m metal, r rough, k lacquer, w edge wear ─────────
const F=(b,c,m,r,k=0,w=1,rep=0)=>({b,c:new T.Color(c),m,r,k,w,rep});
const M={oak:F('feather',0x7fa03c,0,.8,.3,0),walnut:F('wood',0x98603a,0,.6,.9),dark:F('wood',0x66422c,0,.6,.85),honey:F('wood',0xd89c56,0,.55,.95,.6),cherry:F('wood',0xa6503a,0,.55,.95),night:F('wood',0x3a3f78,0,.5,1,.8),
 brass:F('metal',0xffbf60,1,.32),brassS:F('scroll',0xffbf60,1,.32),brassM:F('motif',0xffc86c,1,.32),copper:F('metal',0xe8936a,1,.36),copperS:F('scroll',0xe8936a,1,.36),steel:F('metal',0x8d8780,1,.4,0,1.3),steelS:F('scroll',0x9a948c,1,.4,0,1.3),iron:F('metal',0x625e58,1,.7,0,1.4),bright:F('metal',0xc4c8cc,1,.3,0,.3),silver:F('metal',0xcfd4e4,1,.26,0,.2),silverM:F('motif',0xcfd4e4,1,.3,0,.2),
 leather:F('leather',0x9c5a34,0,.95,.12,.5,1),leatherD:F('leather',0x5f3a28,0,.95,.12,.5,1),hide:F('leather',0xb0482e,0,.9,.15,.5,1),rope:F('rope',0xd8b47c,0,1,0,0,1),vine:F('rope',0x8a9a4c,0,1,.1,0,1),string:F('rope',0xf0e4c8,0,.9,0,0,1),
 teal:F('metal',0x1f8a8c,0,.5,1,.9),green:F('metal',0x2f6e4a,0,.62,1,1.2),blue:F('metal',0x2a5590,0,.62,1,1.2),cream:F('metal',0xf2e3c2,0,.6,.9,.8),dial:F('motif',0xf6ecd2,0,.6,.8,0),red:F('metal',0xc23a26,0,.5,1,.8),black:F('metal',0x14151a,.6,.8,0,0),bore:F('metal',0x08080a,0,1.4,0,0),
 stone:F('stone',0x9a938a,0,1.05,0,.7),fist:F('stone',0xa89d8c,0,1,.1,.9),bone:F('stone',0xc9b594,0,.85,.15,.7),horn:F('horn',0xe9d3a6,0,.7,.5,.5),hornD:F('horn',0x5a4636,0,.65,.6,.5),claw:F('horn',0x35302e,0,.5,.9,.6),
 fTeal:F('feather',0x2f9c98,0,.8,.1,0),fRust:F('feather',0xd8662c,0,.8,.1,0),fCream:F('feather',0xf0dcb0,0,.8,.1,0),fNight:F('feather',0x6a78c8,0,.8,.1,0),
 lens:F('metal',0x141c4a,0,.12,1,0),glow:F('metal',0xffffff,0,.8,0,0),moss:F('stone',0x6f8a3c,0,1.1,0,.2)};
const glow=(m,heat,en)=>({...m,g:[heat,en]});

// ───────── modelling kit ─────────
const v3=(x=0,y=0,z=0)=>new T.Vector3(x,y,z),_m=new T.Matrix4(),_q=new T.Quaternion(),_e=new T.Euler(),_a=v3(),_b=v3(),_c=v3(),_d=v3();
function round2(pts,b,closed,sg,crease=.62){const n=pts.length,o=[],S=[];for(let i=0;i<(closed?n:n-1);i++){const p=pts[i],q=pts[(i+1)%n],dx=q[0]-p[0],dy=q[1]-p[1],l=Math.hypot(dx,dy)||1e-9;S.push([-dy/l*sg,dx/l*sg,l,dx/l,dy/l])}
 for(let i=0;i<n;i++){const p=pts[i],A=S[closed?(i-1+n)%n:i-1],B=S[i];if(!A||!B){const s=A||B;o.push([p[0],p[1],s[0],s[1]]);continue}const c=A[0]*B[0]+A[1]*B[1];
  if(c<Math.cos(crease)){const a1=Math.min(b,A[2]*.45),b1=Math.min(b,B[2]*.45);o.push([p[0]-A[3]*a1,p[1]-A[4]*a1,A[0],A[1]],[p[0]+B[3]*b1,p[1]+B[4]*b1,B[0],B[1]])}
  else{let x=A[0]+B[0],y=A[1]+B[1],l=Math.hypot(x,y)||1;o.push([p[0],p[1],x/l,y/l])}}return o}
class Kit{
 constructor(){this.P=[];this.N=[];this.U=[];this.C=[];this.A=[];this.G=[];this.S=[];this.W=[];this.I=[];this.bones=[{n:'root',p:[0,0,0],u:-1}];this.id={root:0};this.cur=0;this.mt=M.brass;this.X=new T.Matrix4();this.stk=[];this.skin=null}
 bone(n,p,parent='root'){this.id[n]=this.bones.length;this.bones.push({n,p,u:this.id[parent]});return this}
 b(n='root'){this.cur=this.id[n];return this}
 m(m){this.mt=m;return this}
 at(p,e,s,f){this.stk.push(this.X.clone());_e.set(...(e||[0,0,0]));_q.setFromEuler(_e);const k=Array.isArray(s)?s:[s||1,s||1,s||1];this.X.multiply(_m.compose(_a.set(...(p||[0,0,0])),_q,_b.set(...k)));f(this);this.X=this.stk.pop();return this}
 both(f){f(this,1);this.at(null,null,[-1,1,1],()=>f(this,-1))} // +X copy, then its mirror image
 ring(n,r,f){for(let i=0;i<n;i++)this.at(null,[0,0,i/n*TAU],1,()=>this.at([r,0,0],null,1,()=>f(i)));return this}
 mesh(P,N,U,I,o={}){const base=this.P.length/3,X=this.X,nm=new T.Matrix3().getNormalMatrix(X),fl=X.determinant()<0,m=this.mt,c=m.c,g=m.g||[0,0];
  for(let i=0;i<P.length;i+=3){_a.set(P[i],P[i+1],P[i+2]).applyMatrix4(X);_b.set(N[i],N[i+1],N[i+2]).applyMatrix3(nm).normalize();this.P.push(_a.x,_a.y,_a.z);this.N.push(_b.x,_b.y,_b.z);
   const t=o.tint?o.tint(P[i],P[i+1],P[i+2]):null;if(t)this.C.push(t.r,t.g,t.b);else this.C.push(c.r,c.g,c.b);
   this.A.push(m.m,Math.min(1,m.r*.6),m.k,Math.min(1,m.w*.6));this.G.push(1,g[0],g[1],1);const s=this.skin?this.skin(_a.x,_a.y,_a.z):null;if(s){this.S.push(s[0],s[1],0,0);this.W.push(1-s[2],s[2],0,0)}else{this.S.push(this.cur,0,0,0);this.W.push(1,0,0,0)}}
  for(let i=0;i<U.length;i+=2)this.U.push(U[i],bv(m.b,U[i+1]));
  for(let i=0;i<I.length;i+=3)fl?this.I.push(base+I[i],base+I[i+2],base+I[i+1]):this.I.push(base+I[i],base+I[i+1],base+I[i+2]);return this}
 grid(P,rows,N,U,I0){ // smooth normals on a wrapped grid of rows x (N+1)
  const Nn=new Float32Array(P.length),w=N+1,g=(i,j,o)=>{const k=(i*w+((j%N)+N)%N)*3;return o.set(P[k],P[k+1],P[k+2])};
  for(let i=0;i<rows;i++)for(let j=0;j<=N;j++){g(i,j+1,_a).sub(g(i,j-1,_b));if(_a.lengthSq()<1e-14){const e=i>0?1:-1;g(e>0?i-1:i+1,0,_c);g(e>0?i-1:i+1,N>>1,_d);_c.lerp(_d,.5);g(i,0,_a).sub(_c)}else{g(Math.min(rows-1,i+1),j,_c).sub(g(Math.max(0,i-1),j,_b));_a.cross(_c)}_a.normalize();const k=(i*w+j)*3;Nn[k]=_a.x;Nn[k+1]=_a.y;Nn[k+2]=_a.z}
  const I=I0||[];for(let i=0;i<rows-1;i++)for(let j=0;j<N;j++){const a=i*w+j,b=a+1,c=a+w,d=c+1;I.push(a,b,d,a,d,c)}return[P,Nn,U,I]}
 vv(j,N){const r=this.mt.rep;return r?j/N*r:1-Math.abs(1-2*j/N)}
 // sweep a superellipse along [x,y,z,w,h,n] keys; smooth between keys
 sweep(K,N=10,o={}){const div=o.div||2,up=o.up||[0,1,0],S=[],n=K.length;const cr=(a,b,c,d,t)=>.5*((2*b)+(-a+c)*t+(2*a-5*b+4*c-d)*t*t+(-a+3*b-3*c+d)*t*t*t);
  for(let i=0;i<n-1;i++)for(let k=0;k<div;k++){const t=k/div,a=K[Math.max(0,i-1)],b=K[i],c=K[i+1],d=K[Math.min(n-1,i+2)],q=[];for(let e=0;e<6;e++){const f=x=>x[e]??(e===4?x[3]:2);q.push(o.lin?lerp(f(b),f(c),t):cr(f(a),f(b),f(c),f(d),t))}S.push(q)}
  const l=K[n-1];S.push([l[0],l[1],l[2],l[3],l[4]??l[3],l[5]??2]);const T0=S.map((s,i)=>{const a=S[Math.max(0,i-1)],b=S[Math.min(S.length-1,i+1)];return v3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize()});
  const R=[],cap=(s,t,sg)=>{const d=(o.round??.4)*Math.min(s[3],s[4]);return[[.84,.62],[0,1]].map(([k,z])=>[[s[0]+t.x*sg*d*z,s[1]+t.y*sg*d*z,s[2]+t.z*sg*d*z,s[3]*k,s[4]*k,s[5]],t])};
  if(o.c0!==0)R.push(...cap(S[0],T0[0],-1).reverse());S.forEach((s,i)=>R.push([s,T0[i]]));if(o.c1!==0)R.push(...cap(S[S.length-1],T0[S.length-1],1));
  const P=[],U=[];let u=o.u||0;const sd=v3(),uv=v3(),U0=v3(...up);R.forEach(([s,t],i)=>{if(i){const q=R[i-1][0];u+=Math.hypot(s[0]-q[0],s[1]-q[1],s[2]-q[2])*DENS}sd.crossVectors(U0,t).normalize();U0.copy(uv.crossVectors(t,sd));
   for(let j=0;j<=N;j++){const a=j/N*TAU-Math.PI/2,c=Math.cos(a),q=Math.sin(a),e=2/(s[5]||2),x=Math.sign(c)*Math.pow(Math.abs(c)<1e-6?0:Math.abs(c),e)*s[3],y=Math.sign(q)*Math.pow(Math.abs(q)<1e-6?0:Math.abs(q),e)*s[4];{const q=[s[0]+sd.x*x+uv.x*y,s[1]+sd.y*x+uv.y*y,s[2]+sd.z*x+uv.z*y];P.push(...(o.def?o.def(...q):q))}U.push(u,this.mt.b==='scroll'?.5+.5*Math.sign(q)*Math.pow(Math.abs(q)<1e-6?0:Math.abs(q),e):this.vv(j,N))}});
  return this.mesh(...this.grid(P,R.length,N,U),o)}
 ringTube(p,R,r,N=12,n=5){const a=[];for(let i=0;i<=N;i++){const t=i/N*TAU;a.push([p[0]+Math.cos(t)*R,p[1]+Math.sin(t)*R,p[2]])}return this.tube(a,r,n,{div:1,up:[0,0,1],c0:0,c1:0})}
 quadX(h,l){return this.mesh([0,-h/2,-l/2,0,h/2,-l/2,0,h/2,l/2,0,-h/2,l/2],[1,0,0,1,0,0,1,0,0,1,0,0],[0,.4,0,.6,.01,.6,.01,.4],[0,1,2,0,2,3])}
 // scalloped shield: cupped plate with a rolled metal rim
 frill(o,cup,face,rim){const P=[],U=[],Nn=[],I=[],n=o.length,rs=[.3,.62,.9,1];for(const s of[1,-1]){const b=P.length/3;for(const r of rs)for(const p of o){const x=p[0]*r,y=p[1]*r,q=cup(x,y,s*.004),e=.004,a=cup(x+e,y,0),c=cup(x,y+e,0),z=cup(x,y,0),nx=-(a[2]-z[2])/e,ny=-(c[2]-z[2])/e,l=Math.hypot(nx,ny,1);P.push(...q);Nn.push(nx/l*s,ny/l*s,s/l);U.push(p[0]*r*3,.5+p[1]*r*3.4)}
   for(let i=0;i<rs.length-1;i++)for(let j=0;j<n;j++){const k=(j+1)%n,A=b+i*n+j,B=b+i*n+k,C=b+(i+1)*n+j,D=b+(i+1)*n+k;s>0?I.push(A,C,D,A,D,B):I.push(A,D,C,A,B,D)}}
  this.m(face).mesh(P,Nn,U,I);const e=[...o,o[0]].map(p=>[...cup(p[0],p[1],0)]);return this.m(rim).tube(e,.0064,5,{div:1,up:[0,0,1],c0:0,c1:0})}
 tube(pts,r,N=6,o={}){return this.sweep(pts.map((p,i)=>[p[0],p[1],p[2],p[3]??r,p[3]??r,2]),N,{div:2,...o})}
 // lathe [[z,r],...] about Z, corners rounded with weighted normals so bevels read as polished edges
 lathe(prof,N=14,o={}){const q=round2(prof,o.bv??.0022,false,1,o.crease),P=[],Nn=[],U=[],I=[];let u=o.u||0;const f=o.mul;q.forEach((s,i)=>{if(i)u+=Math.hypot(s[0]-q[i-1][0],s[1]-q[i-1][1])*DENS;for(let j=0;j<=N;j++){const a=j/N*TAU-Math.PI/2,c=Math.cos(a),n=Math.sin(a),k=f?f(j%N,s[0]):1;P.push(c*s[1]*k,n*s[1]*k,s[0]);Nn.push(c*s[3],n*s[3],s[2]);U.push(u,o.v?lerp(o.v[0],o.v[1],i/(q.length-1)):this.vv(j,N))}});
  if(o.v)for(let i=0;i<q.length;i++)for(let j=0;j<=N;j++)U[(i*(N+1)+j)*2]=j/N*(o.wrap||1);
  const w=N+1;for(let i=0;i<q.length-1;i++)for(let j=0;j<N;j++){const a=i*w+j,b=a+1,c=a+w,d=c+1;if(q[i][1]>1e-6)I.push(a,b,d);if(q[i+1][1]>1e-6)I.push(a,d,c)}return this.mesh(P,Nn,U,I,o)}
 // extruded outline (CCW, x-y) centred on z; axis 'x' lays it in the z-y plane facing +-X, 'y' in x-z facing +-Y
 plate(pts,d,o={}){const b=o.nb?0:o.bv??.0022,q=o.nb?pts.map((c,i)=>{const m=pts.length,a=pts[(i+m-1)%m],e=pts[(i+1)%m],x=e[1]-a[1],y=a[0]-e[0],l=Math.hypot(x,y);return[c[0],c[1],x/l,y/l]}):round2(pts,o.cb??b,true,-1,o.crease),n=q.length,P=[],Nn=[],U=[],I=[];let x0=9,x1=-9,y0=9,y1=-9;for(const p of pts){x0=Math.min(x0,p[0]);x1=Math.max(x1,p[0]);y0=Math.min(y0,p[1]);y1=Math.max(y1,p[1])}
  const uf=(x,y)=>o.cell!==undefined?[(CELL[o.cell]+clamp((x-x0)/(x1-x0),.02,.98))/8,1-(y-y0)/(y1-y0)]:[(o.u||0)+x*DENS*(o.us||1),(y-y0)/(y1-y0)],ins=q.map(p=>[p[0]-p[2]*b,p[1]-p[3]*b]);
  const put=(x,y,z,nx,ny,nz,u,v)=>{P.push(x,y,z+(o.z||0));Nn.push(nx,ny,nz);U.push(u,v);return P.length/3-1};
  const tri=T.ShapeUtils.triangulateShape(ins.map(p=>new T.Vector2(p[0],p[1])),[]);
  for(const s of o.nk?[o.nk]:[1,-1]){if(o.nb){const a=q.map(p=>put(p[0],p[1],s*d/2,0,0,s,...uf(p[0],p[1])));for(const t of T.ShapeUtils.triangulateShape(q.map(p=>new T.Vector2(p[0],p[1])),[]))s>0?I.push(a[t[0]],a[t[1]],a[t[2]]):I.push(a[t[0]],a[t[2]],a[t[1]]);continue}const a=ins.map(p=>put(p[0],p[1],s*d/2,0,0,s,...uf(p[0],p[1]))),e=q.map(p=>put(p[0],p[1],s*(d/2-b),p[2],p[3],0,...uf(p[0],p[1])));for(const t of tri)s>0?I.push(a[t[0]],a[t[1]],a[t[2]]):I.push(a[t[0]],a[t[2]],a[t[1]]);
   for(let i=0;i<n;i++){const j=(i+1)%n;s>0?I.push(e[i],e[j],a[j],e[i],a[j],a[i]):I.push(e[i],a[j],e[j],e[i],a[i],a[j])}}
  let pr=0;for(let i=0;i<n;i++){const j=(i+1)%n,p=q[i],r=q[j],l=Math.hypot(p[0]-r[0],p[1]-r[1])*DENS;const a=put(p[0],p[1],-d/2+b,p[2],p[3],0,pr,.2),c=put(r[0],r[1],-d/2+b,r[2],r[3],0,pr+l,.2),e=put(p[0],p[1],d/2-b,p[2],p[3],0,pr,.8),f=put(r[0],r[1],d/2-b,r[2],r[3],0,pr+l,.8);I.push(a,c,f,a,f,e);pr+=l}
  if(o.axis){const go=()=>this.mesh(P,Nn,U,I,o);return this.stk.push(this.X.clone()),this.X.multiply(o.axis==='x'?_m.set(0,0,1,0, 0,1,0,0, 1,0,0,0, 0,0,0,1):_m.set(1,0,0,0, 0,0,1,0, 0,1,0,0, 0,0,0,1)),go(),this.X=this.stk.pop(),this}
  return this.mesh(P,Nn,U,I,o)}
 box(w,h,l,o={}){return this.plate([[-w/2,-h/2],[w/2,-h/2],[w/2,h/2],[-w/2,h/2]],l,o)}
 disc(r,d,n=16,o={}){const p=[];for(let i=0;i<n;i++){const a=i/n*TAU;p.push([Math.cos(a)*r,Math.sin(a)*r])}return this.plate(p,d,{crease:1,...o})}
 gear(r,t,n,d,o={}){const p=[];for(let i=0;i<n;i++)for(const[a,q]of[[-.3,r],[-.16,r+t],[.16,r+t],[.3,r]]){const g=(i+a)/n*TAU;p.push([Math.cos(g)*q,Math.sin(g)*q])}return this.plate(p,d,{bv:.0014,crease:4,...o})}
 ball(r,o={}){const m=o.M||6,p=[];for(let i=0;i<=m;i++){const a=(i/m-.5)*Math.PI;p.push([Math.sin(a)*r*(o.z||1),Math.max(0,Math.cos(a)*r)])}return this.lathe(p,o.N||10,{crease:1.5,...o})}
 blob(r,M1,N,f,o={}){const P=[],U=[];for(let i=0;i<=M1;i++){const t=(i/M1-.5)*Math.PI;for(let j=0;j<=N;j++){const a=(j%N)/N*TAU-Math.PI/2,c=Math.cos(t),x=Math.cos(a)*c,y=Math.sin(a)*c,z=Math.sin(t),k=r*(f?f(x,y,z):1);P.push(x*k,y*k,z*k);U.push(i/M1*r*3.1*DENS,this.vv(j,N))}}return this.mesh(...this.grid(P,M1+1,N,U),o)}
 bolt(r=.004,d){return this.lathe([[-.003,r],[r*.35,r],[r*.8,r*.55],[r*.9,0]],7,{crease:1.2,...(d||{})})}
 coil(r,wr,turns,z0,z1,N=5,o={}){const p=[],n=Math.ceil(turns*(o.seg||9));for(let i=0;i<=n;i++){const a=i/n*turns*TAU;p.push([Math.cos(a)*r,Math.sin(a)*r,lerp(z0,z1,i/n)])}return this.tube(p,wr,N,{div:1,up:[0,0,1],...o})}
 // two-sided leaf: feather, petal, wing. path [[x,y,z,w],...], side = width direction, cup raises the spine
 leaf(path,side,cup=.15,o={}){const n=path.length,sd=v3(...side).normalize();for(const s of[1,-1]){const P=[],Nn=[],U=[],I=[];let u=o.u||0;path.forEach((p,i)=>{const a=path[Math.max(0,i-1)],b=path[Math.min(n-1,i+1)];_c.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize();const nn=v3().crossVectors(_c,sd).normalize();if(i)u+=Math.hypot(p[0]-path[i-1][0],p[1]-path[i-1][1],p[2]-path[i-1][2])*DENS;
    for(const k of[-1,-.5,0,.5,1]){const h=p[3]*cup*(1-k*k)+s*(o.t||.0008);P.push(p[0]+sd.x*k*p[3]+nn.x*h,p[1]+sd.y*k*p[3]+nn.y*h,p[2]+sd.z*k*p[3]+nn.z*h);const q=nn.clone().addScaledVector(sd,k*cup*2).normalize();Nn.push(q.x*s,q.y*s,q.z*s);U.push(u,k*.5+.5)}});
   for(let i=0;i<n-1;i++)for(let j=0;j<4;j++){const a=i*5+j,b=a+1,c=a+5,d=c+1;s>0?I.push(a,d,b,a,c,d):I.push(a,b,d,a,d,c)}this.mesh(P,Nn,U,I,o)}return this}
 ao(){ // cheap crevice shading: voxelise the surface, march a few short rays from every vertex
  const P=this.P,I=this.I,s=.0075,lo=[9,9,9],hi=[-9,-9,-9];for(let i=0;i<P.length;i++){lo[i%3]=Math.min(lo[i%3],P[i]);hi[i%3]=Math.max(hi[i%3],P[i])}const D=[0,1,2].map(k=>Math.ceil((hi[k]-lo[k])/s)+3),V=new Uint8Array(D[0]*D[1]*D[2]),ix=(x,y,z)=>{const i=(x-lo[0])/s+1|0,j=(y-lo[1])/s+1|0,k=(z-lo[2])/s+1|0;return i<0||j<0||k<0||i>=D[0]||j>=D[1]||k>=D[2]?-1:i+D[0]*(j+D[1]*k)};
  for(let t=0;t<I.length;t+=3){const a=I[t]*3,b=I[t+1]*3,c=I[t+2]*3,L=Math.max(Math.hypot(P[a]-P[b],P[a+1]-P[b+1],P[a+2]-P[b+2]),Math.hypot(P[a]-P[c],P[a+1]-P[c+1],P[a+2]-P[c+2])),n=Math.min(40,Math.ceil(L/s*1.3));for(let i=0;i<=n;i++)for(let j=0;j<=n-i;j++){const u=i/n,v=j/n,w=1-u-v,k=ix(P[a]*w+P[b]*u+P[c]*v,P[a+1]*w+P[b+1]*u+P[c+1]*v,P[a+2]*w+P[b+2]*u+P[c+2]*v);if(k>=0)V[k]=1}}
  const dirs=[];for(let i=0;i<16;i++){const z=1-(i+.5)/8,r=Math.sqrt(Math.max(0,1-z*z)),a=i*2.4;dirs.push([Math.cos(a)*r,Math.sin(a)*r,z])}
  for(let i=0;i<P.length;i+=3){let oc=0,wt=0;const nx=this.N[i],ny=this.N[i+1],nz=this.N[i+2];for(const d of dirs){const c=d[0]*nx+d[1]*ny+d[2]*nz;if(c<.15)continue;wt+=c;for(let q=1;q<6;q++){const l=s*(.6+q*1.25),k=ix(P[i]+nx*s*1.1+d[0]*l,P[i+1]+ny*s*1.1+d[1]*l,P[i+2]+nz*s*1.1+d[2]*l);if(k>=0&&V[k]){oc+=c*(1-(q-1)/6);break}}}this.G[i/3*4]=clamp(1.12-oc/wt*1.05,.16,1)}}
 geo(){this.ao();const g=new T.BufferGeometry(),f=(n,a,s)=>g.setAttribute(n,new T.BufferAttribute(new Float32Array(a),s)),b=(n,a,s)=>g.setAttribute(n,new T.BufferAttribute(new Uint8Array(a.map(x=>clamp(x)*255+.5|0)),s,true));
  f('position',this.P,3);f('normal',this.N,3);f('uv',this.U,2);f('color',this.C,3);b('aM',this.A,4);b('aG',this.G,4);g.setAttribute('skinIndex',new T.BufferAttribute(new Uint8Array(this.S),4));f('skinWeight',this.W,4);g.setIndex(this.I);g.computeBoundingSphere();g.boundingSphere.radius*=1.6;return g}
}
// ───────── energy: soft sprites, fireflies, sparks and jittering arcs in one additive draw ─────────
class Glow{constructor(){this.p=[];this.c=[];this.k=[];this.a=[];this.i=[]}
 q(x,y,z,s,col,mode=0,amp=0,ph=Math.random()){const b=this.p.length/3;for(const[u,v]of[[-1,-1],[1,-1],[1,1],[-1,1]]){this.p.push(x,y,z);this.c.push(...col);this.k.push(u,v,s,mode);this.a.push(amp,ph,0)}this.i.push(b,b+1,b+2,b,b+2,b+3);return this}
 arc(A,B,n,w,col,amp,ph=0){const b0=this.p.length/3,d=v3(...B).sub(v3(...A)),s=v3(0,1,0).cross(d).normalize();if(s.lengthSq()<.1)s.set(1,0,0);const u=v3().crossVectors(d,s).normalize();for(let i=0;i<=n;i++){const t=i/n;for(let j=0;j<3;j++){const a=j/3*TAU,r=w*(1-Math.abs(t-.5));this.p.push(A[0]+d.x*t+(s.x*Math.cos(a)+u.x*Math.sin(a))*r,A[1]+d.y*t+(s.y*Math.cos(a)+u.y*Math.sin(a))*r,A[2]+d.z*t+(s.z*Math.cos(a)+u.z*Math.sin(a))*r);this.c.push(...col);this.k.push(0,0,0,3);this.a.push(amp*Math.sin(t*Math.PI),ph,i)}}
  for(let i=0;i<n;i++)for(let j=0;j<3;j++){const a=b0+i*3+j,b=b0+i*3+(j+1)%3;this.i.push(a,b,b+3,a,b+3,a+3)}return this}
 geo(){const g=new T.BufferGeometry(),f=(n,a,s)=>g.setAttribute(n,new T.BufferAttribute(new Float32Array(a),s));f('position',this.p,3);f('aC',this.c,3);f('aK',this.k,4);f('aA',this.a,3);g.setIndex(this.i);g.boundingSphere=new T.Sphere(v3(0,.05,.2),.9);return g}}
const EV=`attribute vec3 aC,aA;attribute vec4 aK;uniform float uT,uE;varying vec3 vC;varying vec2 vQ;varying float vS;
float h(float n){return fract(sin(n*12.9898)*43758.5453);}
void main(){vec3 p=position;float a=1.,m=aK.w,ph=aA.y,s=aK.z;
if(m>.5&&m<1.5){float t=uT*(.5+ph*.6)+ph*40.;p+=vec3(sin(t*1.7),sin(t*2.3+1.),cos(t*1.3+2.))*aA.x;a=.35+.65*pow(.5+.5*sin(uT*(2.+ph*2.)+ph*50.),2.);}
else if(m>1.5&&m<2.5){float t=fract(uT*(.5+ph*.5)+ph);p+=vec3(sin(t*7.+ph*30.)*.3,t,cos(t*6.+ph*20.)*.3)*aA.x;a=sin(t*3.14159);s*=1.-t*.5;}
else if(m>2.5&&m<3.5){float f=floor(uT*22.+ph*7.);vec3 r=vec3(h(f+aA.z*3.1+ph*9.),h(f*1.3+aA.z*5.7+4.),h(f*.7+aA.z*2.3+8.))-.5;p+=r*aA.x;a=step(.25,h(f+ph*13.))*1.;}
else if(m>3.5)s*=uE;
vec4 v=modelViewMatrix*vec4(p,1.);v.xy+=aK.xy*s;vQ=aK.xy;vS=step(.0001,aK.z);vC=aC*a*(m>3.5?1.:uE);gl_Position=projectionMatrix*v;}`;
const EF=`varying vec3 vC;varying vec2 vQ;varying float vS;void main(){float d=dot(vQ,vQ),g=vS>.5?(d>1.?0.:pow(1.-d,3.)*.75+pow(max(0.,1.-d*7.),2.)*1.4):1.;gl_FragColor=vec4(vC*g,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
// ───────── shared shader edits ─────────
function mainMat(enCol){const t=atlas(),U={uHE:{value:new T.Vector2(0,1)},uEC:{value:new T.Color(...enCol)}};
 const m=new T.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,map:t.map,normalMap:t.nrm,roughnessMap:t.dat,roughness:1,metalness:1,clearcoat:1,clearcoatRoughness:.14});m.normalScale.set(.9,.9);
 haze(m,{key:'weapon',uniforms:U,vHead:'attribute vec4 aM,aG;varying vec4 vPM,vPG;\n',fHead:'varying vec4 vPM,vPG;uniform vec2 uHE;uniform vec3 uEC;\n',edit(s){
  s.vertexShader=s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\nvPM=aM;vPG=aG;');
  s.fragmentShader=s.fragmentShader.replace('#include <metalnessmap_fragment>',`float metalnessFactor=vPM.x;roughnessFactor=clamp(vPM.y*1.667*texelRoughness.g*1.3,.05,1.);float coatK=vPM.z;
{vec3 cN=normalize(vNormal),cx=dFdx(cN),cy=dFdy(cN),px=dFdx(vViewPosition),py=dFdy(vViewPosition);float cv=-(dot(cx,px)+dot(cy,py))/(dot(px,px)+dot(py,py)+1e-9);
float wr=min(1.,smoothstep(42.,115.,cv)*smoothstep(.2,.55,texelRoughness.b)*vPM.w*2.),lm=dot(diffuseColor.rgb,vec3(.3,.6,.1));
vec3 wc=vPM.x>.5?mix(vec3(.72,.71,.69),diffuseColor.rgb*1.3+.12,smoothstep(.25,.45,lm)):diffuseColor.rgb*1.7+vec3(.07,.045,.02);
diffuseColor.rgb=mix(diffuseColor.rgb,wc,wr*.85);roughnessFactor=mix(roughnessFactor,vPM.x>.5?.24:.7,wr*.8);coatK*=1.-wr*.8;
float gr=(1.-vPG.x)*.55+(1.-texelRoughness.r)*.3;diffuseColor.rgb*=1.-gr;roughnessFactor=min(1.,roughnessFactor+gr*.3);coatK*=1.-gr*.5;}`)
  .replace('#include <emissivemap_fragment>',`{float ht=vPG.y*uHE.x;totalEmissiveRadiance+=(vec3(1.,.09,.01)*smoothstep(.05,.6,ht)*1.1+vec3(1.,.3,.03)*smoothstep(.45,1.,ht)*1.5);
float ek=texelRoughness.b*texelRoughness.b;totalEmissiveRadiance+=uEC*vPG.z*uHE.y*(uEC.r>1.2?mix(vec3(.35,.12,.05),vec3(1.,1.15,1.3),smoothstep(.12,.55,ek)):vec3(.9));}`)
  .replace('#include <lights_physical_fragment>','#include <lights_physical_fragment>\nmaterial.clearcoat=coatK;')
  .replace('#include <aomap_fragment>','float aoK=vPG.x*1.22;reflectedLight.indirectDiffuse*=aoK;reflectedLight.indirectSpecular*=aoK;clearcoatSpecularIndirect*=aoK;')}});
 return[m,U]}
let GLASS=null;
function glassMat(){if(GLASS)return GLASS;const m=GLASS=new T.MeshPhysicalMaterial({color:0xffffff,vertexColors:true,roughness:.05,metalness:0,clearcoat:1,clearcoatRoughness:.03,transparent:true,depthWrite:false,blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneMinusSrcAlphaFactor});
 return haze(m,{key:'weaponglass',edit(s){s.fragmentShader=s.fragmentShader.replace('#include <opaque_fragment>',`{float fr=pow(1.-abs(dot(normalize(vNormal),normalize(vViewPosition))),2.2);diffuseColor.a=.05+fr*.42;outgoingLight=(totalSpecular+clearcoatSpecularDirect+clearcoatSpecularIndirect)*(.3+fr*.7)+totalDiffuse*diffuseColor.a*.6;}
#include <opaque_fragment>`)}})}
// ───────── shared workshop parts ─────────
const grip=(k,wood=M.walnut,cap=M.brass)=>{k.m(wood).sweep([[0,.05,.014,.015,.021,2.6],[0,.02,.006,.0165,.022,2.5],[0,-.012,-.006,.017,.021,2.4],[0,-.045,-.016,.0185,.0235,2.4]],10,{up:[0,0,1],c0:0});
 k.m(cap).at([0,-.05,-.018],[Math.PI/2+.28,0,0],[1,1.24,1],()=>k.lathe([[-.006,.0195],[.004,.0205],[.011,.014],[.013,0]],10))};
const guard=(k,m=M.brass,z=0)=>{k.m(m).tube([[0,.046,.03+z],[0,.02,.036+z],[0,.008,.054+z],[0,.018,.076+z],[0,.046,.083+z]],.0034,4);k.m(M.bright).tube([[0,.046,.052+z],[0,.032,.049+z],[0,.02,.056+z]],.0032,5)};
const medal=(k,cell,r,x,y,z,m=M.brassM)=>k.both(()=>{k.at([x,y,z],null,1,()=>k.m({...m,b:'motif'}).disc(r,.006,15,{axis:'x',cell,bv:.0016,nk:1}))});
const acorn=(k,L=1)=>{k.m(M.honey).lathe([[-.004,.0118],[.008,.0128],[.02,.0108],[.028,.006],[.031,.002],[.037,0]].map(p=>[p[0]*L,p[1]]),7,{crease:1.5});k.m(M.leatherD).lathe([[-.017,.0025],[-.0135,.004],[-.0125,.0095],[-.006,.0146],[0,.0145],[.001,.011]].map(p=>[p[0]*L,p[1]]),7,{crease:1})};
const stock=(k,m,K,plate=M.brass)=>{k.m(m).sweep(K,12,{c1:0});if(plate){const b=K[0];k.m(plate).sweep([[b[0],b[1],b[2]-.008,b[3]*1.04,b[4]*1.05,3],[b[0],b[1],b[2]+.006,b[3]*1.09,b[4]*1.06,3]],12,{div:1,round:.25})}};
const band=(k,m,z0,z1,r,N=14,e=.003)=>k.m(m).lathe([[z0,r-e],[z0,r+e],[z1,r+e],[z1,r-e]],N);
const wrap=(k,m,z0,z1,r,o={})=>{const n=o.n||Math.round((z1-z0)/.0155),p=[[z0,r*.9]];for(let i=0;i<n;i++){const a=lerp(z0,z1,i/n),w=(z1-z0)/n;p.push([a+w*.08,r*.985],[a+w*.5,r*1.045],[a+w*.94,r*.985])}p.push([z1,r*.9]);return k.m(m).lathe(p,o.N||12,{crease:1.5})};

const seg=(r,a,b)=>smooth(a,b,r),hump=(r,a,b,c,d)=>smooth(a,b,r)*(1-smooth(c,d,r)); // staged motion helpers, both rest at 0 and 1
const cyc=(t,d,k=.22)=>{const p=t/d;return p>=1?0:p<k?smooth(0,k,p):1-smooth(k,1,p)};
const off=(b,x=0,y=0,z=0)=>b.position.set(b.r0.x+x,b.r0.y+y,b.r0.z+z);

// ───────── the models: build(k main, g glass, e energy) and anim(w, dt, s) ─────────
// Bore runs along +Z a little above the hand; the character's right side is -X.
const DEF={
rifle:{muz:[0,.086,.425],sup:[0,.044,.262],en:[1,.6,.2],rec:[.032,.085],build(k){
  k.bone('drop',[0,.062,.142]).bone('drum',[0,.012,.142],'drop').bone('bolt',[0,.09,.02]).bone('sight',[0,.106,-.02]);
  grip(k);guard(k);
  // carved squirrel-tail stock with a brass tip
  k.m(M.walnut).sweep([[0,.07,-.02,.0225,.026,3],[0,.058,-.06,.019,.0225,2.5],[0,.036,-.1,.019,.023,2.4],[0,.02,-.142,.0215,.0275,2.4],[0,.03,-.186,.0235,.029,2.4],[0,.07,-.202,.0225,.0265,2.4],[0,.1,-.182,.0185,.021,2.3],[0,.106,-.152,.0125,.014,2.2]],11,{c0:0,c1:0});
  k.m(M.brass).sweep([[0,.1055,-.158,.0148,.0165],[0,.103,-.143,.0125,.014],[0,.094,-.131,.004,.005]],10,{div:1,c0:0});
  k.at([0,.0465,-.082],[-.52,0,0],[.82,1,1],()=>wrap(k,M.leather,-.022,.022,.0262,{n:3}));
  k.m(M.green).at([0,.074,.022],null,1,()=>k.box(.044,.06,.13,{bv:.006,cb:.006}));
  k.both(()=>k.m(M.brassS).at([.0225,0,0],null,1,()=>k.plate([[-.036,.05],[.07,.05],[.078,.06],[.078,.09],[.066,.099],[-.03,.099],[-.038,.088],[-.038,.06]],.006,{axis:'x',bv:.0018})));
  medal(k,'acorn',.0205,.0265,.075,.012);k.both(()=>{for(const[z,y]of[[-.03,.058],[.071,.059],[.071,.091]])k.m(M.bright).at([.0258,y,z],[0,Math.PI/2,0],1,()=>k.bolt(.0026))});
  k.m(M.brass).at([0,.1065,.02],null,1,()=>k.box(.014,.008,.1,{bv:.002}));
  // stubby barrel, trumpet muzzle, acorn bead, a pair of enamel oak leaves
  k.at([0,.086,0],null,1,()=>{k.m(M.steel).lathe([[.05,0],[.05,.024],[.108,.024],[.116,.0195],[.36,.0175]],14);band(k,M.brass,.186,.198,.0195);band(k,M.brass,.316,.326,.0185);
   k.m(M.brass).lathe([[.335,.016],[.337,.0225],[.349,.0225],[.354,.019],[.37,.0205],[.392,.03],[.41,.0385],[.418,.0395],[.425,.0365],[.404,.0245],[.378,.0145],[.32,.013]],16,{crease:.5});k.m(M.bore).lathe([[.358,0],[.359,.0135]],10);
   k.m(M.honey).at([0,.028,.343],[-Math.PI/2,0,0],[.62,.62,.62],()=>acorn(k));
   k.both(()=>k.m(M.oak).leaf([[.012,.017,.338,.003],[.02,.024,.318,.0105],[.025,.03,.302,.0085],[.03,.034,.288,.0115],[.036,.036,.272,.0075],[.042,.036,.258,.0008]],[.75,-.65,0],.2,{t:.0012}))});
  k.m(M.walnut).sweep([[0,.062,.196,.0225,.02,2.8],[0,.06,.235,.0245,.0215,2.6],[0,.063,.285,.0215,.0195,2.6],[0,.072,.312,.0165,.0145,2.4]],11,{round:.6});
  k.at([0,.063,0],null,[1.02,1,1],()=>wrap(k,M.leather,.222,.286,.0248,{n:4}));
  k.m(M.brass).plate([[-.011,-.002],[.011,-.002],[.0145,.03],[.0175,.075],[-.0175,.075],[-.0145,.03]],.008,{bv:.0018,z:.19});
  // the acorn drum
  k.b('drum').at([0,.012,.142],null,1,()=>{k.m(M.brass).at([0,0,-.0425],null,1,()=>k.gear(.046,.0065,12,.009));k.at([0,0,.034],null,1,()=>k.m(M.brassM).disc(.028,.007,16,{cell:'star'}));k.m(M.steel).lathe([[-.054,0],[-.054,.009],[-.044,.0125],[.03,.0125],[.036,.007],[.044,.007],[.047,0]],10);k.ring(6,.0385,()=>k.at([0,0,-.014],[0,0,-Math.PI/2],1.28,()=>acorn(k)))});
  k.b('bolt').m(M.bright).tube([[-.018,.092,.02],[-.034,.091,.018],[-.046,.085,.012]],.0045,6);k.m(M.brass).at([-.052,.082,.009],null,1,()=>k.ball(.011,{M:5,N:8}));
  k.b('sight').m(M.brass).ringTube([0,.128,-.02],.0125,.003);k.m(M.brass).at([0,.111,-.02],null,1,()=>k.box(.008,.01,.006,{bv:.0015}));k.b()},
 anim(w,dt,s){// after MCRP 3-01A 3006: the drum comes out, a full one goes in and is tugged, and on an empty rifle the bolt waits at the rear for the bolt catch
  const r=s.reload,B=w.B,dry=w.dryR,on=r>0;w.da=(w.da||0)+((w.shots*TAU/6)-(w.da||0))*(1-Math.exp(-26*dt));B.drum.rotation.z=-w.da;
  let y=0,z=0,vis=true;if(on){const D=dry?[.10,.11,.28,.63,.66,.675,.71,.735]:[.40,.44,.50,.54,.60,.625,.66,.69],tug=.016*hump(r,D[4]+.01,D[5]+.02,D[6]-.01,D[7]);
   if(r<D[1])y=-.05*seg(r,D[0],D[1]);else if(r<D[2]){const q=(r-D[1])/(D[2]-D[1]);if(dry){y=-.05-.62*q*q;z=2.4*q}else vis=false}else if(r<D[4])vis=false;y-=tug}
  B.drop.scale.setScalar(vis?1:.001);off(B.drop,0,y,0);B.drop.rotation.x=z;
  const held=w.empty&&!(on&&r>.80)?1:w.empty&&r<=.82?1-seg(r,.80,.82):0,b=Math.max(cyc(w.since,.085),held);off(B.bolt,0,0,-.034*b);B.sight.rotation.x=(1-w.aim)*-1.35}},

shotgun:{muz:[0,.082,.452],sup:[0,.036,.215],en:[1,.6,.2],rec:[.075,.2],build(k,g){
  k.bone('brl',[0,.047,.068]).bone('pump',[0,.05,.22],'brl').bone('shell',[0,.082,.08],'brl').bone('needle',[0,.1335,-.0355]);
  grip(k,M.dark);guard(k,M.iron);
  k.m(M.dark).sweep([[0,.02,-.17,.0245,.05,2.8],[0,.03,-.13,.0255,.042,2.7],[0,.05,-.085,.0235,.03,2.4],[0,.072,-.045,.025,.028,2.4]],12,{c1:0});
  k.m(M.hide).sweep([[0,.0185,-.192,.024,.049,2.8],[0,.0195,-.168,.0275,.054,2.9]],12,{div:1,round:.45});k.at([0,.0505,-.088],[-.42,0,0],[.84,1.06,1],()=>wrap(k,M.rope,-.0215,.0215,.0325,{n:5}));
  k.at([0,.082,0],null,1,()=>{k.m(M.copperS).lathe([[-.052,0],[-.051,.016],[-.043,.032],[-.024,.0425],[.044,.0425],[.06,.037],[.066,.037],[.066,0]],18,{crease:.7});
   for(const z of[-.018,.042]){band(k,M.brass,z-.0065,z+.0065,.0425,18);k.at([0,0,z],null,1,()=>k.ring(8,.0452,()=>k.at(null,[0,Math.PI/2,0],1,()=>k.m(M.bright).lathe([[-.001,.0028],[.0008,.0022],[.0016,0]],6,{crease:1.4}))))}});
  medal(k,'flame',.017,.0425,.082,.012);
  // pressure gauge, facing the player
  k.m(M.brass).tube([[0,.112,-.02],[0,.128,-.024]],.007,8);
  k.at([0,.134,-.028],[Math.PI+.62,0,Math.PI],1,()=>{k.m(M.brass).lathe([[-.012,0],[-.011,.018],[-.004,.0245],[.007,.0245],[.0085,.023],[.0065,.0205],[.002,.0205]],16);k.m(M.dial).at([0,0,.001],null,1,()=>k.disc(.0208,.004,16,{cell:'gauge',bv:.0008}));k.b('needle').m(M.red).at([0,.006,.005],null,1,()=>k.box(.0024,.02,.0014,{bv:.0005}));k.m(M.brass).at([0,0,.005],null,1,()=>k.bolt(.0032));k.b();g.m(M.dial).lathe([[.0065,.0205],[.0105,.015],[.0125,.007],[.013,0]],14,{crease:1.5})});
  // barrel group hinges at the breech
  k.b('brl').at([0,.082,0],null,1,()=>{k.m(M.steel).lathe([[.07,.022],[.07,.0345],[.09,.0345],[.096,.029],[.33,.027]],16);band(k,M.brass,.072,.086,.0345,16);band(k,M.iron,.148,.158,.0285,16);
   k.m(M.brassS).lathe([[.322,.026],[.325,.0325],[.342,.0325],[.348,.0305],[.378,.0345],[.404,.045],[.424,.0585]],20,{bv:.003,crease:.75});k.m(M.brass).lathe([[.422,.057],[.426,.0635],[.436,.066],[.446,.0635],[.448,.058],[.43,.046],[.404,.033],[.366,.0235],[.30,.022]],20,{crease:.7});k.m(M.bore).lathe([[.334,0],[.335,.0228]],12);k.m(M.bore).lathe([[.0695,0],[.0705,.0225]],12)});
  k.at([0,.041,0],null,1,()=>{k.m(M.copper).lathe([[.076,0],[.076,.0125],[.325,.0125]],10);k.m(M.brass).lathe([[.316,.012],[.318,.0165],[.33,.0165],[.336,.012],[.344,.0085],[.348,0]],10);k.m(M.bright).coil(.0148,.0024,5,.285,.318,3,{seg:8})});
  k.m(M.brass).at([0,.047,.069],[0,Math.PI/2,0],1,()=>k.lathe([[-.03,0],[-.03,.0085],[-.024,.0105],[.024,.0105],[.03,.0085],[.03,0]],10));
  k.b('pump').at([0,.0535,0],null,[1.04,.92,1],()=>{k.m(M.cherry).lathe([[.152,.028],[.154,.034],[.162,.0365],[.172,.033],[.182,.0375],[.193,.0335],[.204,.0385],[.215,.0345],[.226,.0385],[.237,.0335],[.248,.0375],[.258,.033],[.267,.0365],[.275,.034],[.277,.028]],16,{crease:1.5});band(k,M.brass,.147,.153,.032,16,.002);band(k,M.brass,.276,.282,.032,16,.002)});
  k.b('shell').at([0,.082,.08],null,1,()=>{k.m(M.brass).lathe([[-.012,0],[-.012,.0225],[-.008,.0225],[-.008,.02],[.02,.02],[.022,.016]],12);k.m(M.stone).ring(4,.0085,i=>k.at([0,0,.02+i*.002],null,1,()=>k.blob(.0105,4,6)))});k.b()},
 anim(w,dt,s){const r=s.reload,B=w.B,h=hump(r,.02,.16,.6,.72),t=w.since;B.brl.rotation.x=.66*h;const p=Math.max(cyc((t-.2),.42,.42)*(t>.2),hump(r,.76,.84,.88,.97));off(B.pump,0,0,-.05*p);
  const q=seg(r,.5,.57);B.shell.scale.setScalar(r>.5&&r<.7?1:.001);off(B.shell,0,0,-.03*(1-q));
  w.nd=lerp(w.nd||0,1-Math.min(1,t/.7),1-Math.exp(-18*dt));B.needle.quaternion.setFromAxisAngle(w.ax,1.9-w.nd*3.6+Math.sin(w.t*31)*.03*(1+w.nd*3))},init(w){w.ax=v3(0,-Math.sin(Math.PI+.62),Math.cos(Math.PI+.62))}},

marble:{muz:[0,.084,.575],sup:[0,.048,.25],en:[.25,.55,1.3],rec:[.07,.15],build(k,g,e){
  k.bone('bolt',[0,.084,0]);for(let i=0;i<5;i++)k.bone('m'+i,[.048,.092,-.012+i*.0375]);
  grip(k);guard(k);
  // violin-scroll stock
  k.m(M.walnut).sweep([[0,.069,.36,.0165,.0135,2.4],[0,.064,.28,.0205,.0185,2.6],[0,.06,.18,.0225,.0225,3],[0,.06,.06,.024,.0245,3.2],[0,.06,-.03,.0215,.0235,2.8],[0,.054,-.085,.0185,.0215,2.4],[0,.042,-.135,.02,.027,2.4],[0,.012,-.186,.0215,.029,2.3],[0,-.026,-.186,.0215,.0235,2.2],[0,-.04,-.155,.0225,.0175,2.2],[0,-.022,-.133,.0235,.0125,2.1],[0,-.005,-.147,.0245,.008,2.1]],11,{div:2,c1:0});
  k.both(()=>k.at([.0225,-.0145,-.155],[0,Math.PI/2,0],1,()=>k.m(M.brassM).lathe([[-.002,.0125],[.003,.012],[.0055,.008],[.0065,0]],12)));
  k.at([0,.0835,-.112],[-.24,0,0],1,()=>k.m(M.leather).sweep([[0,0,-.036,.0185,.0105,2.6],[0,0,.034,.0185,.0105,2.6]],9,{div:2,round:.8}));
  k.m(M.brass).sweep([[0,.068,.352,.0185,.0155,2.4],[0,.07,.37,.0165,.0135,2.4]],10,{div:1,round:.5});k.at([0,.0615,0],null,[1.05,1.02,1],()=>wrap(k,M.leatherD,.214,.286,.0222,{n:4}));
  k.m(M.blue).at([0,.088,.045],null,1,()=>k.box(.038,.036,.16,{bv:.005,cb:.006}));k.at([-.0195,.089,.05],null,1,()=>k.m(M.brassS).plate([[-.06,-.012],[.06,-.012],[.068,0],[.06,.012],[-.06,.012],[-.068,0]],.004,{axis:'x',bv:.0014}));
  // spyglass barrel in three drawn sections, a brass marble-run spiral, bell crown
  k.at([0,.084,0],null,1,()=>{k.m(M.blue).lathe([[.12,0],[.12,.0215],[.27,.0205]],14);band(k,M.brassS,.255,.279,.0215,14,.0035);k.m(M.cherry).lathe([[.27,.0175],[.41,.017]],14);band(k,M.brassS,.398,.42,.0185,14,.0035);k.m(M.brass).lathe([[.415,.0145],[.53,.014]],14);
   k.m(M.brass).coil(.0222,.0028,4,.284,.396,3,{seg:9});
   k.m(M.brass).lathe([[.505,.013],[.508,.0205],[.52,.0215],[.526,.0175],[.538,.02],[.556,.0305],[.566,.0335],[.574,.032],[.575,.028],[.558,.019],[.535,.0125],[.5,.0115]],14,{crease:.5});k.m(M.bore).lathe([[.528,0],[.529,.0123]],10)});
  // telescope, proudly too big
  k.at([0,.156,0],null,1,()=>{k.m(M.brass).lathe([[-.1,.026],[-.098,.0335],[-.084,.0355],[-.062,.033],[-.054,.0235],[-.054,.021]],16,{crease:.7});k.m(M.brass).lathe([[-.056,.0228],[.112,.0222]],14);
   k.m(M.brassS).lathe([[.104,.0225],[.11,.026],[.126,.026],[.132,.0245],[.16,.0375],[.176,.0405]],16,{crease:.5});k.m(M.brass).lathe([[.176,.0395],[.178,.042],[.214,.042],[.222,.0465],[.232,.0445],[.23,.0385],[.206,.0375]],16,{crease:.5});
   wrap(k,M.leather,-.046,.032,.0245,{N:12,n:4});band(k,M.brass,.048,.09,.0255,16);
   k.m(M.lens).lathe([[-.096,0],[-.0955,.01],[-.091,.02],[-.088,.0275]],14,{crease:1.5});k.m(glow(M.lens,0,.05)).lathe([[.206,.0385],[.215,.028],[.2205,.015],[.222,0]],16,{crease:1.5});
   k.at([0,.0255,.069],[-Math.PI/2,0,0],1,()=>{k.m(M.brass).gear(.014,.0022,12,.016,{nb:1});k.at([0,0,.009],null,1,()=>k.m(M.brassM).disc(.0115,.004,12,{cell:'star'}))});k.at([-.0255,0,.069],[0,-Math.PI/2,0],1,()=>k.m(M.brass).gear(.0125,.0022,10,.014,{nb:1}))});
  for(const z of[.0,.118])k.m(M.blue).at([0,.119,z],null,1,()=>k.plate([[-.013,-.016],[.013,-.016],[.01,.017],[-.01,.017]],.014,{bv:.002}));
  // glass marble rail on the left, bolt with a marble knob on the right
  for(const[z,q]of[[-.038,0],[.165,Math.PI]])k.m(M.brass).at([.048,.092,z],[0,q,0],1,()=>k.lathe([[-.016,0],[-.014,.0065],[-.007,.0085],[-.004,.0195],[.0,.0232],[.006,.0232],[.007,.019]],9));for(const z of[-.034,.161])k.m(M.brass).at([.025,.088,z],null,1,()=>k.box(.02,.012,.009,{bv:.0015}));
  g.m(M.dial).at([.048,.092,0],null,1,()=>g.lathe([[-.032,.0202],[.159,.0202]],14));
  [0x4aa0ff,0xffb830,0x46d074,0xff5a44,0xa670ff].forEach((c,i)=>k.b('m'+i).m(glow(F('wood',c,0,.25,1,0,0),0,.0)).at([.048,.092,-.012+i*.0375],[.6*i,.9*i,0],1,()=>k.ball(.0178,{M:5,N:7})));
  k.b('bolt').m(M.bright).at([0,.084,0],null,1,()=>k.lathe([[-.07,0],[-.069,.008],[-.061,.0115],[-.03,.0115]],10));k.m(M.bright).tube([[-.012,.087,-.02],[-.034,.078,-.02],[-.047,.06,-.022]],.0045,6);k.m(F('wood',0x4aa0ff,0,.25,1,0,0)).at([-.05,.052,-.023],null,1,()=>k.ball(.014,{M:6,N:9}));k.b();
  e.q(.012,.17,.226,.05,[.55,.75,1.4],4)},
 anim(w,dt,s){const r=s.reload,B=w.B,t=w.since-.28,c=t>0?t/.62:1;const up=Math.max(c<1?hump(c,0,.2,.8,1):0,hump(r,.02,.1,.88,.98)),bk=Math.max(c<1?hump(c,.2,.45,.55,.8):0,hump(r,.1,.2,.76,.88));B.bolt.rotation.z=-up*1.0;off(B.bolt,0,0,-.052*bk);
  if(r>.2)w.n=5;for(let i=0;i<5;i++){const b=w.N.m[i],q=r>.2&&r<.8?seg(r,.24+i*.09,.32+i*.09):1,on=i<w.n;b.v=lerp(b.v??1,on?1:0,1-Math.exp(-14*dt));off(b,0,.05*(1-q),(r>.2&&r<.8?.0:0));b.scale.setScalar(Math.max(.001,b.v*(q>0?Math.min(1,q*3):0)));b.rotation.x=(1-q)*6+w.shots*.8}
  w.energy=.12+.9*w.aim*(.65+.35*Math.sin(w.t*2.1))}},

star:{muz:[0,.08,.352],sup:[0,.022,.205],en:[.28,.95,1.5],rec:[.022,.07],build(k,g,e){
  k.bone('crys',[0,.08,.108]);for(let i=0;i<3;i++){const a=[Math.PI/2,Math.PI/2+2.2,Math.PI/2-2.2][i];k.bone('p'+i,[Math.cos(a)*.047,.08+Math.sin(a)*.047,.034])}
  k.bone('spin',[0,.08,.23]);grip(k);guard(k);
  k.at([0,.08,0],null,1,()=>{k.m(M.teal).lathe([[-.078,.008],[-.07,.024],[-.05,.0395],[-.018,.0475],[.03,.0475],[.05,.0435],[.055,.036],[.055,0]],20,{crease:.7});
   band(k,M.brass,-.031,-.024,.046,20,.0025);band(k,M.brassS,.036,.053,.0465,20,.0035);k.m(M.brass).lathe([[-.096,0],[-.094,.008],[-.086,.0115],[-.08,.009],[-.076,.0165],[-.07,.0265],[-.064,.0275]],12,{crease:.8});
   // glass globe cage and nozzle
   k.m(M.brass).ring(4,0,()=>k.at(null,[0,0,Math.PI/4],1,()=>k.tube([[.041,0,.052],[.0505,0,.08],[.0505,0,.128],[.037,0,.158]],.0034,4,{div:3})));
   band(k,M.brassS,.15,.166,.0375,18,.004);k.m(M.cream).lathe([[.158,0],[.158,.034],[.17,.034],[.186,.027],[.24,.0205],[.29,.0165],[.296,0]],16,{crease:.4});
   for(const[z,r]of[[.196,.0455],[.226,.039],[.256,.0325]])k.m(M.brass).lathe([[z-.004,.02],[z-.0035,r*.8],[z-.0022,r-.004]],16);for(const[z,r]of[[.196,.0455],[.226,.039],[.256,.0325]]){k.m(glow(M.copper,.9,0)).lathe([[z-.0035,r-.006],[z-.003,r],[z+.003,r],[z+.0035,r-.006]],16);k.m(M.brass).lathe([[z+.0022,r-.004],[z+.0035,r*.8],[z+.004,.02]],16)}
   k.m(M.brass).lathe([[.284,.012],[.287,.0205],[.3,.0225],[.312,.0205],[.316,.017],[.338,.0145],[.342,.018],[.35,.0185],[.352,.015],[.345,.009],[.33,.008]],12);k.m(glow(M.glow,0,1.1)).lathe([[.336,.0088],[.34,.006],[.342,0]],10,{crease:1.5});
   g.m(M.dial).lathe([[.053,.0385],[.064,.0445],[.085,.0485],[.115,.0485],[.14,.0445],[.152,.0385]],16,{crease:1.5})});
  medal(k,'star',.02,.047,.08,.004);
  // three hinged vents: hot copper ribs under enamel petals
  [Math.PI/2,Math.PI/2+2.2,Math.PI/2-2.2].forEach((a,i)=>k.at([0,.08,0],[0,0,a],1,()=>{k.b();k.m(glow(M.copper,1,0)).at([.0465,0,.003],null,1,()=>k.box(.008,.024,.052,{bv:.002}));for(let j=0;j<3;j++)k.m(glow(M.iron,.35,0)).at([.0495,0,-.0145+j*.0165],null,1,()=>k.box(.007,.027,.0035,{bv:.001}));
   k.b('p'+i).m(M.teal).at([.0555,0,.004],null,1,()=>k.plate([[-.03,-.0165],[.03,-.0165],[.033,-.012],[.033,.012],[.03,.0165],[-.03,.0165],[-.038,0]],.005,{axis:'x',bv:.0018}));k.m(M.brass).at([.0585,0,-.004],null,1,()=>k.box(.004,.005,.04,{bv:.001}));k.at([.052,0,.036],[Math.PI/2,0,0],1,()=>k.lathe([[-.017,0],[-.017,.004],[.017,.004],[.017,0]],7))}));k.b();
  // wire shoulder rest with leather pad, turned foregrip
  k.m(M.brass).tube([[0,.096,-.066],[0,.106,-.1],[0,.1,-.15],[0,.06,-.168],[0,.022,-.158],[0,.02,-.11],[0,.05,-.062]],.0052,6,{div:3,up:[1,0,0]});k.at([0,.062,-.168],[Math.PI/2,0,0],1,()=>wrap(k,M.leather,-.034,.034,.0112,{N:9,n:5}));
  k.at([0,.056,.205],[Math.PI/2,0,0],1,()=>{k.m(M.walnut).lathe([[.0,.011],[.006,.0165],[.02,.0145],[.036,.0175],[.05,.0185],[.06,.0145],[.064,0]],11,{crease:1.2});band(k,M.brass,-.006,.004,.0135,11)});
  // the captive star
  const st=[];for(let i=0;i<10;i++){const a=i/10*TAU+Math.PI/2,r=i%2?.0125:.0275;st.push([Math.cos(a)*r,Math.sin(a)*r])}k.b('crys').m(glow({...M.glow,c:new T.Color(0x9fe8ff)},0,.75)).at([0,.08,.108],null,1,()=>k.plate(st,.014,{bv:.005,crease:.3}));k.b();
  e.q(0,.08,.108,.07,[.04,.2,.36],4);e.q(0,.08,.35,.03,[.12,.45,.8],4);for(let i=0;i<9;i++){const a=i*2.4;e.q(Math.cos(a)*.018,.08+Math.sin(a)*.018,.108,.0045,[.9,1.6,2],1,.02)}},
 anim(w,dt,s){const B=w.B,op=Math.max(smooth(.35,.9,w.heat),hump(s.reload,0,.12,.85,1));w.sp=lerp(w.sp||1,s.firing?13:1.2+w.heat*3,1-Math.exp(-5*dt));w.ca=(w.ca||0)+w.sp*dt;B.crys.rotation.set(0,w.ca,Math.sin(w.t*1.3)*.25);
  for(let i=0;i<3;i++){const q=[0,2.2,-2.2][i],b=w.N.p[i];b.quaternion.setFromAxisAngle(w.ax[i],-op*(.62+.04*Math.sin(w.t*40+i)))}w.energy=.75+.18*Math.sin(w.t*3)+(s.firing?.35:0)+cyc(w.since,.12)*1.2},init(w){w.ax=[0,2.2,-2.2].map(q=>{const a=Math.PI/2+q;return v3(-Math.sin(a),Math.cos(a),0)})}},

axe:{muz:[0,-.09,.36],sup:[0,0,-.06],en:[1,.7,.3],rec:[.02,.1],build(k){
  k.m(M.honey).sweep([[0,-.012,-.112,.0125,.021,2.4],[0,-.002,-.085,.012,.0165,2.3],[0,.002,-.03,.0125,.0165,2.3],[0,-.002,.05,.012,.0165,2.3],[0,-.006,.16,.0115,.0155,2.4],[0,-.001,.26,.0125,.017,2.6],[0,.002,.4,.0125,.0185,2.8]],10,{round:.8});
  k.at([0,.001,0],null,[.92,1.2,1],()=>wrap(k,M.leather,-.062,.066,.0158,{n:8}));k.m(M.brass).at([0,-.013,-.112],[.1,0,0],[.86,1.32,1],()=>k.lathe([[-.014,0],[-.012,.012],[-.006,.0178],[.004,.0175],[.008,.0155]],10));
  for(const z of[-.068,.07])k.m(M.brass).at([0,.001,z],null,[.9,1.18,1],()=>k.lathe([[-.005,.014],[-.0045,.0175],[.0045,.0175],[.005,.014]],10));
  const bend=(x,y,z)=>{const d=clamp((-.02-y)/.1),q=z-.352;return[x,y+(d*d)*q*q*7,z]};
  k.m(M.steelS).sweep([[0,.052,.352,.0165,.0235,5],[0,.03,.352,.0185,.0245,5],[0,.0,.352,.0205,.0265,4],[0,-.03,.352,.0165,.026,4],[0,-.062,.35,.0098,.034,4],[0,-.094,.347,.0055,.0515,4]],16,{up:[0,0,1],round:.35,c1:0,def:bend});
  k.m(M.bright).sweep([[0,-.0935,.347,.0054,.0513,4],[0,-.112,.345,.0032,.0615,4],[0,-.127,.344,.0007,.0675,4]],16,{up:[0,0,1],div:2,c0:0,round:.6,def:bend});
  k.m(M.brass).at([0,.055,.352],[-Math.PI/2,0,0],1,()=>k.box(.027,.038,.012,{bv:.003,cb:.004}));medal(k,'claw',.019,.0195,-.004,.352);
  k.m(M.brassS).at([0,.002,.398],null,1,()=>k.box(.031,.042,.012,{bv:.003,cb:.006}));k.m(M.brass).at([0,.002,.404],null,1,()=>k.bolt(.007));
  for(const[z,t]of[[.3,.34],[.3,-.34]])k.at([0,-.0005,z],[t,0,0],[.86,1.22,1],()=>k.m(M.rope).lathe([[-.007,.0125],[-.0058,.0158],[0,.0175],[.0058,.0158],[.007,.0125]],10,{crease:1.5}));
  k.m(M.fRust).leaf([[.012,-.012,.292,.002],[.02,-.03,.286,.0075],[.024,-.052,.278,.0085],[.025,-.072,.272,.0008]],[0,.1,1],.2);k.m(M.fCream).leaf([[.012,-.012,.3,.002],[.017,-.028,.304,.006],[.02,-.046,.306,.0065],[.02,-.06,.305,.0008]],[0,.1,1],.2)},
 anim(w){w.energy=0}},

hammer:{muz:[0,-.09,.352],sup:[0,0,-.06],en:[.35,1.3,.45],rec:[.02,.1],build(k,g,e){
  k.m(M.walnut).sweep([[0,0,-.112,.0145,.0195,2.6],[0,0,-.085,.0125,.016,2.4],[0,0,-.02,.0135,.0175,2.4],[0,0,.06,.0125,.0165,2.4],[0,0,.2,.0125,.0155,2.8],[0,0,.395,.0135,.0175,3]],10,{round:.7});
  k.at(null,null,[.94,1.18,1],()=>wrap(k,M.hide,-.06,.062,.0163,{n:8}));for(const z of[-.066,.067])k.m(M.brass).at([0,0,z],null,[.9,1.15,1],()=>k.lathe([[-.005,.014],[-.0045,.0178],[.0045,.0178],[.005,.014]],10));
  k.both(()=>{k.m(M.brass).at([.0125,0,.19],null,1,()=>k.box(.003,.016,.2,{bv:.001}));for(let i=0;i<13;i++)k.m(M.bore).at([.0141,i%4?-.0045:-.0025,.1+i*.015],null,1,()=>k.quadX(i%4?.0055:.0095,.0014))});
  k.at([0,0,.352],[Math.PI/2,0,0],1,()=>{k.m(M.cherry).lathe([[-.052,.0355],[-.03,.0405],[0,.042],[.03,.0405],[.052,.0355]],18,{crease:1});for(const s of[1,-1])k.at(null,[s>0?0:Math.PI,0,0],1,()=>{k.m(M.brass).lathe([[.046,.034],[.0465,.0405],[.06,.041],[.064,.0375],[.078,.0385],[.0835,.035],[.085,0]],18);k.m(s>0?M.steel:M.leatherD).lathe([[.083,.031],[.088,.0305],[.0905,.027],[.091,0]],16)});
   for(const z of[-.017,.017]){band(k,M.iron,z-.0045,z+.0045,.0415,18,.002)}});
  medal(k,'star',.0175,.0415,0,.352);k.m(M.brassS).at([0,0,.4],null,1,()=>k.box(.036,.052,.016,{bv:.003,cb:.006}));
  // spirit level across the nose
  k.m(M.brass).at([0,.0,.4125],null,1,()=>k.box(.05,.022,.01,{bv:.003,cb:.004}));k.at([0,0,.4185],[0,Math.PI/2,0],1,()=>{k.m(glow({...M.glow,c:new T.Color(0x7be05a)},0,.22)).lathe([[-.016,0],[-.016,.0052],[.016,.0052],[.016,0]],8);g.m(M.dial).lathe([[-.019,0],[-.018,.0066],[.018,.0066],[.019,0]],10)});k.m(M.cream).at([0,.0035,.4225],null,[1.6,1,1],()=>k.ball(.0028,{M:4,N:6}))},
 anim(w){w.energy=.7}},

net:{muz:[0,0,.42],sup:[0,0,-.05],en:[.6,1,.4],rec:[.02,.08],build(k){
  k.bone('bag',[0,0,.418]);k.m(M.honey).sweep([[0,.003,-.115,.0135,.0135],[0,0,-.06,.0125,.0125],[0,0,.05,.0125,.0125],[0,.002,.18,.0115,.0115],[0,0,.302,.0125,.0125]],9,{round:.9});
  wrap(k,M.leather,-.06,.06,.0148,{n:8});k.m(M.brass).lathe([[-.124,0],[-.122,.01],[-.115,.0158],[-.106,.0158],[-.102,.0135]],10);k.m(M.brassS).lathe([[.262,.0125],[.266,.0175],[.294,.0175],[.3,.0205],[.31,.0205],[.314,.013]],12);
  k.at([0,0,.21],null,1,()=>wrap(k,M.vine,-.022,.022,.0142,{n:5,N:9}));
  // bent-wood hoop, lashed with vine
  const H=.108,hp=[];for(let i=0;i<=18;i++){const a=-Math.PI/2+i/18*TAU;hp.push([Math.cos(a)*H,0,.418+Math.sin(a)*H])}k.m(M.honey).tube(hp,.0062,7,{div:1,up:[0,1,0]});for(let i=0;i<8;i++){const a=(i+.5)/8*TAU;k.at([Math.cos(a)*H,0,.418+Math.sin(a)*H],[0,-a,0],1,()=>k.m(i%2?M.vine:M.rope).lathe([[-.008,.006],[-.006,.0088],[.006,.0088],[.008,.006]],7,{crease:1.5}))}
  const D=.19,R=d=>H*Math.pow(Math.max(0,1-Math.pow(d,2.6)),.62)*(1-.12*Math.sin(d*Math.PI));k.skin=(x,y)=>[0,1,clamp(-y/D*1.15)];const n=12;
  for(let i=0;i<n;i++){const p=[];for(let j=0;j<=7;j++){const d=j/7*.97,a=(i+.5*0+d*.6)/n*TAU;p.push([Math.cos(a)*R(d),-d*D,.418+Math.sin(a)*R(d)])}k.m(i%3?M.vine:M.string).tube(p,.0021,3,{div:1,c0:0,c1:0,up:[.3,.2,1]})}
  for(let j=1;j<6;j++){const d=j/6.2,p=[],m=18;for(let i=0;i<=m;i++){const a=i/m*TAU;p.push([Math.cos(a)*R(d),-d*D-(i%2?.004:0),.418+Math.sin(a)*R(d)])}k.m(j%2?M.string:M.vine).tube(p,.002,3,{div:1,c0:0,c1:0,up:[0,1,0]})}
  k.m(M.stone).at([0,-D*1.0,.418],null,1,()=>k.blob(.013,5,8,(x,y,z)=>1+.12*Math.sin(x*5+y*3)));k.skin=null;
  for(const[s,z,a]of[[1,.24,.5],[-1,.222,.9],[1,.2,2.2]])k.m({...M.fTeal,c:new T.Color(0x86b04a)}).leaf([[s*.012,.006,z,.002],[s*.026,.018,z-.006,.0095],[s*.042,.022,z-.016,.009],[s*.056,.018,z-.026,.0006]],[.3,a*.2,1],.25)},
 anim(w,dt,s){const b=w.B.bag;w.sw=(w.sw||0)+(w.sv=(w.sv||0)+(-60*(w.sw||0)-5*(w.sv||0)+(s.swing>0?-26:0)+Math.sin(w.t*1.7)*1.2)*dt)*dt;w.sw=clamp(w.sw,-1,1);b.rotation.x=-w.sw*.9;b.rotation.z=Math.sin(w.t*1.3)*.05;off(b,0,Math.abs(w.sw)*.03,0)}},
galeclaw:{muz:[0,.094,.38],sup:[0,.042,.2],en:[.3,1.2,1.1],rec:[.035,.1],build(k,g,e){
  k.bone('L',[.03,.082,.285]).bone('R',[-.03,.082,.285]).bone('nock',[0,.082,.12]);for(let i=0;i<3;i++)k.bone('q'+i,[0,.1,.13]);k.bone('crank',[-.026,.066,.055]);
  grip(k,M.dark,M.claw);guard(k);
  k.m(M.dark).sweep([[0,.004,-.185,.013,.026,2.4],[0,.026,-.16,.0165,.037,2.5],[0,.05,-.1,.017,.0235,2.4],[0,.064,-.045,.02,.022,2.5],[0,.066,.03,.0235,.0245,3],[0,.066,.13,.0235,.021,3],[0,.066,.22,.021,.019,2.8],[0,.068,.3,.024,.021,2.8]],12,{round:.8});
  k.at([0,.0375,-.13],[-.3,0,0],[.72,1.1,1],()=>wrap(k,M.leatherD,-.024,.024,.0285));k.both(()=>k.m(M.brassS).at([.0232,0,0],null,1,()=>k.plate([[-.03,.05],[.15,.052],[.165,.066],[.15,.08],[-.03,.082],[-.042,.066]],.005,{axis:'x',bv:.0016})));medal(k,'claw',.0175,.0262,.066,.012);
  // fan deck: three grooves
  k.m(M.brass).at([0,.09,0],null,1,()=>k.plate([[-.021,-.02],[.021,-.02],[.024,.14],[.054,.31],[.03,.322],[0,.33],[-.03,.322],[-.054,.31],[-.024,.14]],.007,{axis:'y',bv:.002}));
  k.m(M.dark).at([0,.0945,0],null,1,()=>k.plate([[-.017,-.012],[.017,-.012],[.02,.14],[.047,.303],[-.047,.303],[-.02,.14]],.004,{axis:'y',bv:.001,us:.8}));
  // paired limbs: black horn, brass knuckles, raptor feathers
  k.both((_,s)=>{k.b(s>0?'L':'R');k.m(M.brass).at([.038,.082,.287],[0,Math.PI/2,0],1,()=>k.lathe([[-.02,.013],[-.018,.02],[.004,.0215],[.008,.018],[.012,.016]],12));
   for(const u of[1,-1]){const y=.082;k.m(M.claw).sweep([[.036,y+u*.006,.288,.0085,.0125],[.078,y+u*.026,.312,.0075,.0125],[.125,y+u*.05,.306,.0062,.0115],[.166,y+u*.068,.27,.005,.0095],[.186,y+u*.077,.222,.0036,.007],[.19,y+u*.081,.196,.0014,.0026]],8,{c0:0});
    k.m(M.brass).at([.079,y+u*.0265,.3115],[-u*.42,1.62,0],1,()=>k.lathe([[-.006,.0095],[-.005,.0148],[.005,.0148],[.006,.0095]],9));
    [[.07,.024,.306,.5,.098,M.fTeal],[.1,.04,.307,.62,.108,M.fTeal],[.13,.053,.3,.75,.1,M.fRust],[.155,.064,.28,.9,.078,M.fCream]].forEach(([x,yy,z,a,L,m],i)=>{const c=Math.sin(a),q=Math.cos(a),p=[];for(const[t,wd]of[[0,.003],[.2,.0105],[.48,.014],[.75,.0115],[.93,.005],[1,.0008]])p.push([x+c*L*t,y+u*(yy+.012+L*(.42*t+.1*t*t)),z-q*L*t,wd]);k.m(m).leaf(p,[q*.5,u*.75,c],.16)})}});
  k.b();
  // strings follow the limb tips and the nock
  const LI=k.id.L,RI=k.id.R,NI=k.id.nock;for(const u of[1,-1]){k.skin=x=>Math.abs(x)<.01?[NI,0,0]:x>0?[LI,0,0]:[RI,0,0];k.m(M.string).tube([[.187,.082+u*.078,.215],[0,.082+u*.007,.12],[-.187,.082+u*.078,.215]],.0018,4,{div:1,lin:1,c0:0,c1:0});k.skin=null}
  k.b('nock').m(M.steel).at([0,.088,.118],null,1,()=>k.box(.02,.026,.016,{bv:.003}));
  // three fanned bolts
  for(let i=0;i<3;i++){const a=(i-1)*.15;k.b('q'+i).at([0,.1015,.128],[0,a,0],1,()=>k.at([0,0,.008],null,1,()=>{k.m(M.honey).lathe([[0,0],[0,.0034],[.18,.0034]],6);k.m(glow(M.bright,0,.12)).sweep([[0,0,.176,.003,.003],[0,0,.19,.0085,.0042,2],[0,0,.206,.0055,.003],[0,0,.228,.0005,.0005]],6,{div:1,lin:1,c0:0,c1:0});k.m([M.fTeal,M.fRust,M.fTeal][i]);for(const s of[[1,0,0],[.5,.86,0],[-.5,.86,0]])k.leaf([[0,.001,.006,.0095],[0,.001,.034,.0085],[0,.001,.05,.002]],s,0)}))}
  // winding crank, prow claws
  k.b('crank').m(M.brass).at([-.03,.066,.055],[0,Math.PI/2,0],1,()=>k.gear(.014,.003,10,.006,{nb:1}));k.m(M.bright).tube([[-.03,.066,.055],[-.044,.066,.055],[-.047,.04,.055]],.0036,6);k.m(M.walnut).at([-.05,.038,.055],[0,Math.PI/2,0],1,()=>k.ball(.0085,{M:5,N:8}));k.b();
  k.both(()=>k.m(M.claw).sweep([[.012,.06,.305,.0085,.012],[.017,.05,.338,.008,.0115],[.02,.022,.362,.0062,.0085],[.019,-.008,.358,.0038,.005],[.017,-.024,.344,.0008,.001]],8,{c0:0,up:[1,0,0]}));k.m(M.brassS).at([0,.063,.3],null,1,()=>k.box(.052,.034,.018,{bv:.003,cb:.006}));
  for(const s of[-.5,0,.5])k.m([M.fRust,M.fCream,M.fTeal][s*2+1]).leaf([[s*.012,.068,-.03,.002],[s*.03,.078,-.062,.0095],[s*.044,.082,-.1,.0105],[s*.05,.08,-.135,.0008]],[1,-s*.6,0],.25);
  for(let i=0;i<5;i++)e.q((i-2)*.02,.115,.3,.006,[.4,1.3,1.1],2,.09)},
 anim(w,dt,s){const r=s.reload,B=w.B,t=w.since,rel=Math.max(t<.5?1-smooth(.12,.46,t):0,hump(r,0,.05,.12,.5)),fan=Math.max(t<.62?1-smooth(.44,.6,t):0,hump(r,0,.03,.5,.51)),tw=t<.3?Math.sin(t*120)*Math.exp(-t*16)*.1:0;
  B.L.rotation.y=-(rel*.34+tw);B.R.rotation.y=rel*.34+tw;off(B.nock,0,0,rel*.128);B.crank.rotation.x=(t<.5?-smooth(.12,.46,t)*TAU:0)-seg(r,.12,.5)*TAU*3;
  for(let i=0;i<3;i++){const b=w.N.q[i],q=r>.02&&r<.95?seg(r,.72+i*.06,.77+i*.06):1-fan;b.scale.setScalar(Math.max(.001,q));off(b,0,.03*(1-q),-.03*(1-q))}w.energy=.8+rel*1.4}},

duskbow:{muz:[.0125,.055,.3],sup:[0,0,-.1],supB:'nock',en:[.22,.36,1.25],rec:[.02,.05],build(k,g,e){
  k.bone('u1',[0,.1,.028]).bone('u2',[0,.205,.036],'u1').bone('l1',[0,-.1,.028]).bone('l2',[0,-.205,.036],'l1').bone('nock',[0,.055,-.1]).bone('arrow',[.0125,.055,-.1],'nock');
  k.m(M.night).sweep([[0,-.125,.036,.0125,.0125],[0,-.085,.022,.0135,.016],[0,-.045,.004,.0135,.0165],[0,0,0,.0145,.0175],[0,.045,.004,.0135,.0165],[0,.085,.022,.0135,.016],[0,.125,.036,.0125,.0125]],10,{up:[0,0,1],c0:0,c1:0});
  k.at([0,0,0],[-Math.PI/2,0,0],[1,1.22,1],()=>wrap(k,M.leatherD,-.036,.036,.0158,{n:6}));for(const u of[1,-1])k.at([0,u*.043,.0035],[-Math.PI/2+u*.25,0,0],[1,1.2,1],()=>k.m(M.silver).lathe([[-.004,.014],[-.0035,.0175],[.0035,.0175],[.004,.014]],12));
  // crescent moon cradle
  const mo=[],Rm=.082;for(let i=0;i<=18;i++){const a=lerp(-2.25,2.25,i/18);mo.push([Math.cos(a)*Rm+.0,Math.sin(a)*Rm])}for(let i=17;i>=1;i--){const a=lerp(-2.25,2.25,i/18);mo.push([Math.cos(a)*.0655-.021,Math.sin(a)*.0745])}
  k.at([0,.0,.022],null,1,()=>k.m(M.silver).plate(mo.map(p=>[p[0],p[1]]),.013,{axis:'x',bv:.0028,crease:.9}));k.both(()=>k.at([.0068,0,.0915],null,1,()=>k.m(M.silverM).disc(.012,.003,14,{axis:'x',cell:'moon',bv:.001})));
  k.m(M.brass).at([.0125,.0465,.014],null,1,()=>k.box(.014,.006,.032,{bv:.002}));
  // recurve limbs, skinned so they flex; a vein of moonlight runs up each back
  for(const u of[1,-1]){const a=u>0?'u':'l',i1=k.id[a+'1'],i2=k.id[a+'2'];k.skin=(x,y)=>[i1,i2,smooth(.17,.25,Math.abs(y))];
   const P=[[0,.1,.029],[0,.15,.0385],[0,.21,.036],[0,.265,.012],[0,.305,-.024],[0,.335,-.04],[0,.358,-.032],[0,.366,-.014]];
   k.m(M.night).sweep(P.map((p,i)=>[0,u*p[1],p[2],[.0135,.019,.0205,.0175,.0135,.01,.0075,.0035][i],[.0085,.0072,.0062,.0055,.005,.0048,.0045,.0025][i],2.6]),10,{up:[0,0,1],c0:0});
   k.m(glow({...M.silver,c:new T.Color(0x8fa6f0)},0,.8)).sweep(P.slice(0,6).map((p,i)=>[0,u*p[1],p[2]+[.0085,.0072,.0062,.0054,.0048,.0044][i],[.0045,.0065,.007,.0055,.0035,.0012][i],.0014]),5,{up:[0,0,1],c0:0,c1:0});
   for(const[y,z,r]of[[.128,.0355,.0148],[.288,-.0085,.0125]])k.at([0,u*y,z],[-Math.PI/2+(y>.2?.72:-.3)*u*1,0,0],[1.08,.72,1],()=>k.m(M.silver).lathe([[-.005,r-.002],[-.0045,r+.001],[.0045,r+.001],[.005,r-.002]],10));k.skin=null}
  k.b('u2');[[M.fNight,.1,0],[M.fCream,.078,.6],[M.fNight,.064,-.6]].forEach(([m,L,a])=>k.m(m).leaf([[0,.342,-.04,.002],[Math.sin(a)*L*.3,.342-L*.3,-.052,.0105],[Math.sin(a)*L*.55,.342-L*.65,-.056,.0115],[Math.sin(a)*L*.7,.342-L,-.052,.0008]],[.55,0,.85],.25));k.b();
  const U2=k.id.u2,L2=k.id.l2,NK=k.id.nock;k.skin=(x,y)=>y>.2?[U2,0,0]:y<-.2?[L2,0,0]:[NK,0,0];k.m(glow(M.string,0,.5)).tube([[0,.345,-.043],[0,.055,-.1],[0,-.345,-.043]],.0016,4,{div:1,lin:1,c0:0,c1:0});k.skin=null;
  // firefly jar
  k.m(M.brass).tube([[0,-.092,.03],[0,-.104,.062],[0,-.112,.072]],.0028,5);k.at([0,-.15,.074],[-Math.PI/2,0,0],1,()=>{k.m(M.brass).lathe([[.024,.011],[.0245,.0165],[.031,.0165],[.035,.01],[.041,.004],[.042,0]],12);k.m(M.brass).lathe([[-.0335,0],[-.033,.014],[-.028,.0175],[-.022,.0175],[-.021,.014]],12);g.m(M.dial).lathe([[-.024,.0145],[-.016,.021],[.006,.022],[.018,.0165],[.0245,.0125]],14,{crease:1.5})});
  for(let i=0;i<8;i++)e.q(0,-.147,.074,.0052,[1.5,1.25,.3],1,.0105);e.q(0,-.147,.074,.026,[.2,.15,.03],4);for(let i=0;i<6;i++)e.q(.0,(i-2.5)*.1,.03,.005,[1.3,1.15,.35],1,.085);
  // moon arrow
  k.b('arrow').at([.0125,.055,-.1],null,1,()=>{k.m(M.honey).lathe([[0,0],[0,.004],[.355,.0036]],7);k.m(glow(M.silver,0,.7)).sweep([[0,0,.35,.0042,.0042],[0,0,.366,.0045,.016,2],[0,0,.385,.0036,.0115,2],[0,0,.425,.0006,.0008]],8,{div:1,lin:1,c0:0,c1:0});k.m(M.silver).lathe([[.34,.0042],[.342,.0062],[.35,.0062],[.353,.0042]],8);k.m(M.fNight);for(const s of[[1,0,0],[.5,.86,0],[-.5,.86,0]])k.leaf([[0,0,.014,.012],[0,0,.055,.0105],[0,0,.075,.002]],s,0)});k.b()},
 anim(w,dt,s){const r=s.reload,B=w.B,c=clamp(s.charge||0),t=w.since,tw=t<.6?Math.sin(t*95)*Math.exp(-t*9):0;w.dr=lerp(w.dr||0,c,1-Math.exp(-(c>(w.dr||0)?22:60)*dt));const d=w.dr;
  off(B.nock,0,0,-.205*d+tw*.02);const f=d*.27-tw*.03;B.u1.rotation.x=-f;B.u2.rotation.x=-f*.95;B.l1.rotation.x=f;B.l2.rotation.x=f*.95;
  const show=(r>0&&r<1?seg(r,.74,.82):1)*(t<.34?0:smooth(.34,.5,t));B.arrow.scale.setScalar(Math.max(.001,show));off(B.arrow,0,.05*(1-show),-.05*(1-show));w.energy=.55+.12*Math.sin(w.t*1.9)+d*1.7+(t<.2?1-t*5:0)}},

stonefist:{muz:[0,.082,.5],sup:[0,.036,.2],en:[1,.6,.2],rec:[.085,.16],build(k){
  k.bone('fist',[0,.082,.34]).bone('spr',[0,.082,.165]).bone('crank',[-.05,.082,.04]);const ck=(x,y,z)=>1+.09*Math.sin(x*9+y*4)*Math.sin(y*8+z*5)+.05*Math.sin(z*17+x*11);
  grip(k,M.dark,M.iron);guard(k,M.iron);
  k.m(M.dark).sweep([[0,.012,-.172,.026,.05,3],[0,.026,-.13,.0265,.043,2.8],[0,.05,-.085,.025,.031,2.5],[0,.074,-.045,.03,.032,2.5]],12,{c1:0});k.m(M.leatherD).sweep([[0,.011,-.194,.0265,.05,3],[0,.0115,-.17,.0295,.0545,3]],12,{div:1,round:.4});k.at([0,.049,-.088],[-.4,0,0],[.9,1.1,1],()=>wrap(k,M.rope,-.024,.024,.031,{n:5}));
  // barrel-shaped spring housing: walnut staves, iron hoops, fossil medallions
  k.at([0,.082,0],null,1,()=>{k.m(M.walnut).lathe([[-.055,0],[-.055,.036],[-.05,.0415],[-.01,.0475],[.055,.049],[.115,.0465],[.15,.0405],[.155,.036],[.155,0]],16,{crease:.6});for(const[z,r]of[[-.047,.0425],[.02,.0488],[.092,.0482],[.146,.0422]])band(k,M.iron,z-.0065,z+.0065,r+.001,15,.0032);k.m(M.brass).lathe([[.15,.022],[.152,.031],[.164,.031],[.17,.024],[.17,.0165]],14);
   for(const z of[.02,.092])k.at([0,0,z],null,1,()=>k.ring(6,.0518,()=>k.at(null,[0,Math.PI/2,0],1,()=>k.m(M.bright).lathe([[-.001,.003],[.0012,.0022],[.002,0]],5,{crease:1.4}))))});
  medal(k,'swirl',.024,.0482,.082,.056,{...M.bone,w:.3});
  // osteoderm plates down the back
  [[-.016,.036,.024],[.045,.05,.029],[.105,.04,.024]].forEach(([z,h,w])=>k.both(()=>k.m(M.horn).sweep([[.016,.122,z,w*.62,.0095,2.4],[.021,.126+h*.4,z-.004,w*.52,.008,2.2],[.027,.126+h*.8,z-.013,w*.24,.0045,2],[.03,.126+h,z-.02,.001,.001,2]],7,{up:[1,0,.2],c0:0,div:2})));
  [[.0,.02],[.112,.018]].forEach(([z,w])=>k.both(()=>k.m(M.horn).sweep([[.044,.064,z,w*.62,.009],[.058,.058,z-.004,w*.4,.006],[.07,.053,z-.012,.001,.001]],7,{up:[0,1,.2],c0:0,div:2})));
  k.b('spr').at([0,.082,0],null,1,()=>k.m(M.bright).coil(.0215,.0042,5.5,.168,.33,3,{seg:9}));
  // the tail club
  k.b('fist').at([0,.082,0],null,1,()=>{k.m(M.steel).lathe([[.06,0],[.06,.0135],[.34,.0135]],10);band(k,M.brass,.318,.334,.019,12,.006);
   for(const z of[.342,.354,.366])k.m(M.rope).at([0,0,z],[.12,.1,0],1,()=>k.lathe([[-.0065,.019],[-.005,.0245],[0,.0265],[.005,.0245],[.0065,.019]],11,{crease:1.5}));
   k.m(M.fist).at([0,-.002,.418],null,[1.04,.86,.86],()=>k.blob(.068,8,13,ck));
   for(let i=0;i<4;i++){const x=(i-1.5)*.0345,s=1-Math.abs(i-1.7)*.05;k.at([x,.012,.462],[1.45,0,0],[.9*s,1.12*s,1.18*s],()=>k.blob(.0235,6,8,ck));k.at([x*.97,-.024,.459],[1.92,0,0],[.86*s,.95*s,.9*s],()=>k.blob(.0215,5,8,ck))}
   k.at([.045,-.046,.436],[.1,-.75,0],[.95,.8,1.75],()=>k.blob(.021,6,9,ck));
   k.both(()=>k.m(M.horn).sweep([[.062,.012,.4,.014,.013],[.086,.02,.398,.0095,.009],[.107,.032,.392,.001,.001]],7,{c0:0,div:2}));for(const[x,z,h]of[[0,.402,.042],[.026,.392,.03],[-.026,.392,.03]])k.m(M.horn).sweep([[x,.045,z,.0105,.0125],[x*1.15,.05+h*.5,z-.006,.0065,.007],[x*1.25,.05+h,z-.016,.001,.001]],6,{c0:0,div:1,up:[1,0,0]})});
  k.b('crank').m(M.brass).at([-.0515,.082,.056-.056+.02],[0,Math.PI/2,0],1,()=>k.gear(.0165,.0035,11,.007,{nb:1}));k.m(M.bright).tube([[-.052,.082,.02],[-.066,.082,.02],[-.069,.056,.02]],.0042,6);k.m(M.cherry).at([-.073,.053,.02],[0,Math.PI/2,0],1,()=>k.ball(.0105,{M:5,N:8}));k.b()},
 anim(w,dt,s){const r=s.reload,B=w.B,t=w.since;let x=t<.07?smooth(0,.05,t):t<.8?1-smooth(.16,.75,t):0;if(t<.3)x+=Math.sin(t*70)*Math.exp(-t*14)*.08;const p=x*.2-hump(r,.12,.6,.8,.95)*.035;off(B.fist,0,0,p);B.spr.scale.z=1+p/.165;B.fist.rotation.z=hump(r,.1,.5,.8,.95)*.12*Math.sin(r*60);B.crank.rotation.x=-seg(r,.08,.8)*TAU*4-(t<.8?smooth(.16,.75,t)*TAU:0);w.energy=0}},

thunderhorn:{muz:[0,.098,.64],sup:[0,.03,.165],en:[.35,.75,2],rec:[.045,.07],build(k,g,e){
  for(let i=0;i<4;i++)k.bone('c'+i,[0,.07,.14+i*.034]);grip(k,M.dark,M.copper);guard(k,M.copper);
  const ax=t=>[0,.066+.034*t*t,.09+t*.545],R=t=>.0435*(1-t)*(1-t*.12)+.0012;const main=[];for(let i=0;i<=11;i++){const t=i/11,a=ax(t);main.push([...a,R(t)*(1+.035*(i%2))])}
  const T1=new T.Color(0xe9d3a6),T2=new T.Color(0x4a3a34),tc=new T.Color();k.m(M.horn).sweep(main.map(p=>[p[0],p[1],p[2],p[3],p[3],2]),12,{div:2,c0:0,round:1.2,tint:(x,y,z)=>tc.copy(T1).lerp(T2,smooth(.3,.62,z))});
  // storm vein spiralling up the horn
  const vn=[];for(let i=0;i<=44;i++){const t=.27+i/44*.62,a=ax(t),q=i/44*TAU*2.6,r=R(t)*1.0+.0006;vn.push([a[0]+Math.cos(q)*r,a[1]+Math.sin(q)*r,a[2]])}k.m(glow({...M.glow,c:new T.Color(0x6a8cff)},0,1.2)).tube(vn,.0026,3,{div:1,up:[0,0,1]});
  // frill hand-guard
  const n=9,fr=[];for(let i=0;i<=n*3;i++){const a=lerp(-.62,Math.PI+.62,i/(n*3)),q=.114+.013*Math.abs(Math.sin(i/3*Math.PI));fr.push([Math.cos(a)*q,Math.sin(a)*q*1.02])}fr.push([-.05,-.052],[0,-.066],[.05,-.052]);
  const cup=(x,y,z)=>{const d=Math.hypot(x,y);return[x,y,z-d*d*3.2]};k.at([0,.07,.088],null,1,()=>{k.frill(fr,cup,M.bone,M.copper);k.m(M.copperS).lathe([[-.012,.02],[-.008,.05],[.004,.052],[.012,.047],[.016,.04]],16);k.m(M.horn);for(let i=0;i<n;i++){const a=lerp(-.62,Math.PI+.62,(i+.5)/n),q=.126,z=-q*q*3.2;k.sweep([[Math.cos(a)*q*.94,Math.sin(a)*q*.96,z+.004,.0095,.0085],[Math.cos(a)*q*1.1,Math.sin(a)*q*1.12,z,.006,.0055],[Math.cos(a)*q*1.2,Math.sin(a)*q*1.22,z+.006,.001,.001]],6,{c0:0,div:1,up:[0,0,1]})}});
  // brow horns: the two sparking prongs
  k.both(()=>{k.m(M.horn).sweep([[.05,.118,.085,.0175,.0175],[.062,.142,.13,.014,.014],[.066,.158,.18,.0105,.0105],[.06,.165,.232,.006,.006],[.054,.166,.262,.001,.001]],9,{c0:0,tint:(x,y,z)=>tc.copy(T1).lerp(T2,smooth(.15,.24,z))});k.at([.0555,.128,.1],[-.5,.22,0],1,()=>band(k,M.copper,-.006,.006,.0165,12,.0028))});
  // copper coil rings that ripple when it fires
  for(let i=0;i<4;i++){const z=.14+i*.034,t=(z-.09)/.545,a=ax(t);k.b('c'+i).at([0,a[1],z],null,1,()=>{const r=R(t);k.m(M.copper).lathe([[-.0085,r*.95],[-.0075,r+.006],[-.0035,r+.0085],[.0035,r+.0085],[.0075,r+.006],[.0085,r*.95]],12,{crease:.5});k.m(glow(M.copper,0,.3)).lathe([[-.0025,r+.008],[-.002,r+.0105],[.002,r+.0105],[.0025,r+.008]],13)})}k.b();
  // tail: walnut shaft and a storm jar
  k.at([0,.066,0],null,1,()=>{k.m(M.dark).lathe([[-.075,.0165],[-.06,.0195],[-.03,.0175],[.03,.0185],[.08,.024]],9,{crease:1});wrap(k,M.leather,-.052,.02,.0202,{n:5});k.m(M.copper).lathe([[-.092,.0145],[-.09,.0245],[-.08,.0265],[-.074,.024],[-.07,.0175]],14);k.m(M.copper).lathe([[-.186,0],[-.182,.007],[-.172,.0095],[-.166,.018],[-.162,.0245],[-.154,.0265],[-.148,.0245],[-.147,.016]],14);
   g.m(M.dial).lathe([[-.15,.0215],[-.14,.0252],[-.1,.0252],[-.09,.0215]],16,{crease:1});k.m(M.brass).lathe([[-.148,.003],[-.125,.003],[-.124,.0075],[-.116,.0075],[-.115,.003],[-.09,.003]],8)});
  e.arc([0,.066,-.147],[0,.066,-.092],7,.0022,[.8,1.4,3],.03,.1);e.q(0,.066,-.12,.05,[.1,.2,.6],4);
  e.arc([.055,.166,.258],[0,.081,.35],8,.002,[.7,1.2,2.8],.035,.3);e.arc([-.055,.166,.258],[0,.081,.35],8,.002,[.7,1.2,2.8],.035,.7);e.arc([.055,.166,.258],[-.055,.166,.258],9,.0022,[.7,1.2,2.8],.045,.5);
  for(const s of[1,-1])e.q(s*.055,.166,.26,.024,[.2,.4,1.1],4);e.q(0,.1,.636,.034,[.25,.5,1.3],4)},
 anim(w,dt,s){const B=w.B,t=w.since,h=hump(s.reload,0,.15,.8,1);for(let i=0;i<4;i++){const u=t-i*.045,p=cyc(u,.2,.35)*(u>0);const b=w.N.c[i];off(b,0,p*.004,p*.022+h*.01*Math.sin(w.t*9-i));const c=1+p*.16;b.scale.set(c,c,1)}w.energy=.42+.1*Math.sin(w.t*5)+(s.firing?.5:0)+cyc(t,.25)*1.4+(s.charge||0)*1.2+h*.4}},

emberheart:{muz:[0,.088,.442],sup:[0,.02,.225],en:[1.6,.42,.06],rec:[.07,.13],build(k,g,e){
  for(let i=0;i<6;i++){const a=(i+.5)/6*TAU;k.bone('p'+i,[Math.cos(a)*.036,.088+Math.sin(a)*.036,.325])}k.bone('bel',[0,.08,-.034]).bone('cap',[0,.196,.052]).bone('core',[0,.088,.095]);
  grip(k);guard(k);
  k.at([0,.088,0],null,1,()=>{ // furnace heart: ember core behind glass, brass ribs, engraved collars
   k.b('core').m(glow({...M.stone,c:new T.Color(0x5a2412)},0,1.5)).at([0,0,.095],[Math.PI/2,0,0],1,()=>k.blob(.049,8,12,(x,y,z)=>1+.1*Math.sin(x*7+z*5)*Math.sin(y*8)+.05*Math.sin(z*15)));k.b();
   g.m({...M.dial,c:new T.Color(0xffdcae)}).lathe([[.03,.0465],[.05,.0585],[.08,.0655],[.11,.0655],[.14,.0585],[.16,.0465]],16,{crease:1.5});
   k.ring(7,0,()=>k.m(M.brass).tube([[.047,0,.026],[.0625,0,.05],[.0695,0,.08],[.0695,0,.11],[.0625,0,.14],[.047,0,.164]],.0046,5,{div:2,c0:0,c1:0}));k.m(M.brass).lathe([[.0895,.0675],[.0895,.0735],[.1005,.0735],[.1005,.0675]],20);
   k.m(M.brassS).lathe([[-.03,0],[-.03,.034],[-.024,.039],[-.004,.0405],[.012,.049],[.026,.0535],[.033,.051],[.034,.044]],17,{crease:.6});k.m(M.brassS).lathe([[.156,.044],[.157,.051],[.164,.0535],[.178,.049],[.194,.0405],[.2,.034]],17,{crease:.6});
   k.m(M.iron).lathe([[.198,.03],[.198,.036],[.208,.036],[.212,.0305],[.29,.0275],[.296,.034],[.322,.036],[.33,.034],[.33,.025],[.27,.021]],15);band(k,M.brass,.24,.252,.0295,18);0});
  k.m(glow({...M.glow,c:new T.Color(0xffb060)},0,1.3)).at([0,.088,.306],null,1,()=>k.disc(.022,.002,14,{bv:.0005}));
  // iron flower muzzle: petals open as it breathes
  for(let i=0;i<6;i++){const a=(i+.5)/6*TAU;k.b('p'+i).at([0,.088,0],[0,0,a],1,()=>{k.m(M.brass).leaf([[.0365,0,.318,.0195],[.0475,0,.342,.0265],[.0535,0,.368,.0275],[.054,0,.394,.0215],[.058,0,.414,.012],[.068,0,.43,.0015]],[0,1,0],-.32,{t:.0018});k.m(glow(M.copper,.15,.22)).tube([[.0345,0,.326],[.0415,0,.35],[.0445,0,.376],[.0445,0,.402],[.049,0,.424]],.0028,3,{div:1});k.m(M.iron).at([.037,0,.326],[Math.PI/2,0,0],1,()=>k.lathe([[-.013,0],[-.013,.005],[.013,.005],[.013,0]],5))})}k.b();
  medal(k,'flame',.0185,.0395,.088,-.012);
  // bellows and walnut back board
  k.b('bel');const bl=[];const nb=5;for(let i=0;i<nb;i++){const z=-.036-i*.02;bl.push([0,.08,z,.027,.034,3.4],[0,.08,z-.01,.0345,.0435,3.4])}bl.push([0,.08,-.036-nb*.02,.027,.034,3.4]);k.m({...M.hide,rep:0,b:'horn',c:new T.Color(0x9c4430)}).sweep(bl.reverse(),12,{div:1,lin:1,c0:0,c1:0});
  k.m(M.walnut).sweep([[0,.066,-.158,.032,.053,3.6],[0,.07,-.138,.0355,.052,3.6]],14,{div:1,round:.3});k.m(M.brass).at([0,.078,-.166],[0,Math.PI,0],1,()=>k.lathe([[-.002,.018],[.002,.0175],[.004,.012],[.007,.008],[.009,0]],14));k.b();
  k.both(()=>k.m(M.brass).tube([[.031,.046,-.028],[.034,.034,-.09],[.03,.03,-.142]],.0036,4));
  // chimney with a flapping cap, rope carry handle, turned foregrip
  k.at([0,0,.052],null,1,()=>{k.at([0,.0,0],[-Math.PI/2,0,0],1,()=>{k.m(M.iron).lathe([[.142,.021],[.148,.0205],[.152,.0145],[.184,.0125],[.186,.0165],[.192,.0165],[.192,.0105],[.17,.0095]],10);k.m(glow(M.glow,0,.5)).lathe([[.171,.0098],[.1715,0]],8)});k.b('cap').m(M.brass).at([0,.196,0],[-Math.PI/2,0,0],1,()=>k.lathe([[0,0],[0,.0185],[.003,.019],[.008,.013],[.013,.0045],[.018,.004],[.021,0]],12,{crease:.7}));k.b()});
  k.m(M.brass).tube([[0,.147,.092],[0,.176,.1],[0,.186,.13],[0,.184,.175],[0,.17,.2],[0,.13,.206]],.0045,6,{div:3});k.m(M.rope).tube([[0,.183,.116],[0,.187,.135],[0,.187,.158],[0,.1825,.18]],.0085,8,{div:2});
  k.at([0,.062,.226],[Math.PI/2+.12,0,0],1,()=>{k.m(M.walnut).lathe([[.0,.012],[.01,.018],[.026,.0155],[.044,.0185],[.058,.0195],[.07,.0155],[.074,0]],11,{crease:1.2});band(k,M.brass,-.002,.008,.0155,11)});
  e.q(0,.088,.095,.12,[.26,.06,.008],4);e.q(0,.088,.33,.055,[.5,.15,.02],4);for(let i=0;i<9;i++)e.q((i%3-1)*.012,.088,.36+(i%2)*.02,.005,[2,.8,.15],2,.12);for(let i=0;i<6;i++)e.q(0,.2,.052,.0048,[2,.7,.12],2,.11);for(let i=0;i<8;i++)e.q(0,.088,.095,.005,[2,.9,.2],1,.046)},
 anim(w,dt,s){const B=w.B,t=w.since,r=s.reload,br=.5+.5*Math.sin(w.t*2.2),h=hump(r,.02,.15,.8,.97),op=-.1+.06*br+cyc(t,.5,.12)*.75-(s.charge||0)*.08+h*.6;for(let i=0;i<6;i++)w.N.p[i].quaternion.setFromAxisAngle(w.ax[i],op);
  const sq=Math.max(cyc(t,.55,.12),(.5-.5*Math.cos(seg(r,.12,.85)*TAU*3)));B.bel.scale.z=1-.52*sq-.03*br;B.cap.rotation.x=-(.1+.1*Math.abs(Math.sin(w.t*7))*(.3+sq)+cyc(t,.4,.1)*1.1+sq*.35);off(B.cap,0,.003*sq,0);const c=1+.035*br+.08*sq;B.core.scale.setScalar(c);B.core.rotation.y=w.t*.3;w.energy=.62+.2*br+sq*.7+(s.charge||0)*.8},
 init(w){w.ax=[];for(let i=0;i<6;i++){const a=(i+.5)/6*TAU;w.ax.push(v3(-Math.sin(a),Math.cos(a),0))}}}
};

// ───────── instances ─────────
const CACHE={};
function model(id){if(CACHE[id])return CACHE[id];const d=DEF[id],k=new Kit(),g=new Kit(),e=new Glow();Object.defineProperty(g,'X',{get:()=>k.X,set:x=>{k.X=x}});d.build(k,g,e);
 const c=CACHE[id]={d,bones:k.bones,geo:k.geo(),glass:null,glow:null};
 if(g.I.length){g.S=g.S.map(()=>0);c.glass=g.geo()}if(e.i.length)c.glow=e.geo();return c}
export const WEAPON_IDS=Object.keys(DEF);
const S0={firing:false,reload:0,aim:0,heat:0,charge:0,swing:0};
class Weapon{
 constructor(id){if(!DEF[id]){console.warn('unknown weapon',id);id='rifle'}const c=model(id),d=c.d;this.id=id;this.def=d;this.root=new T.Group();this.root.name='weapon:'+id;const inner=this.inner=new T.Group();this.root.add(inner);
  const L=c.bones.map(b=>{const o=new T.Bone();o.name=b.n;const u=b.u>=0?c.bones[b.u].p:[0,0,0];o.position.set(b.p[0]-u[0],b.p[1]-u[1],b.p[2]-u[2]);o.r0=o.position.clone();return o});c.bones.forEach((b,i)=>{if(b.u>=0)L[b.u].add(L[i])});this.B={};this.N={};L.forEach(o=>{this.B[o.name]=o;const q=/^([a-z])(\d)$/.exec(o.name);if(q)(this.N[q[1]]=this.N[q[1]]||[])[+q[2]]=o});
  const[m,U]=mainMat(d.en),sk=new T.Skeleton(L,c.bones.map(b=>new T.Matrix4().makeTranslation(-b.p[0],-b.p[1],-b.p[2]))),I=new T.Matrix4();this.U=U;this.mat=m;
  const mesh=this.mesh=new T.SkinnedMesh(c.geo,m);mesh.add(L[0]);mesh.bind(sk,I);mesh.boundingSphere=c.geo.boundingSphere;mesh.castShadow=true;mesh.receiveShadow=true;inner.add(mesh);
  if(c.glass){const q=new T.Mesh(c.glass,glassMat());q.renderOrder=2;inner.add(q)}
  this.eU={uT:{value:0},uE:{value:1}};if(c.glow){this.eMat=new T.ShaderMaterial({uniforms:this.eU,vertexShader:EV,fragmentShader:EF,transparent:true,depthWrite:false,blending:T.AdditiveBlending});const q=new T.Mesh(c.glow,this.eMat);q.renderOrder=3;inner.add(q)}
  const mk=(p,par)=>{const o=new T.Object3D();o.position.set(p[0],p[1],p[2]);(par||inner).add(o);return o};this.muzzle=mk(d.muz);this.muzzle.name='muzzle';if(d.supB){this.support=mk([0,0,0],this.B[d.supB])}else this.support=mk(d.sup);this.support.name='support';
  this.t=Math.random()*9;this.since=9;this.shots=0;this.aim=0;this.heat=0;this.ht=null;this.energy=1;this.n=5;this.x=this.v=this.p=this.pv=this.rz=this.rv=0;d.init?.(this);this.update(0,S0)}
 // one shot (or one swing impact): amount 1 = normal
 kick(a=1){this.shots++;this.since=0;this.n=Math.max(0,this.n-1);const r=this.def.rec;this.v-=r[0]*a*30;this.pv-=r[1]*a*30;this.rv+=(this.shots%2?1:-1)*r[1]*a*7;this.x-=r[0]*a*.35}
 setHeat(v){this.ht=v} // null hands control back to update({heat})
 update(dt,s=S0){dt=Math.min(dt,.05);this.t+=dt;this.since+=dt;const o=this.s||(this.s={...S0});o.firing=!!s.firing;o.reload=clamp(s.reload||0);o.charge=clamp(s.charge||0);o.swing=s.swing||0;o.aim=+s.aim||0;o.heat=this.ht??clamp(s.heat||0);
  this.aim=lerp(this.aim,clamp(o.aim),1-Math.exp(-14*dt));this.heat=lerp(this.heat,o.heat,1-Math.exp(-(o.heat>this.heat?14:5)*dt));o.heat=this.heat;
  const n=dt>.02?3:1,h=dt/n;for(let i=0;i<n;i++){this.v+=(-420*this.x-30*this.v)*h;this.x+=this.v*h;this.pv+=(-300*this.p-22*this.pv)*h;this.p+=this.pv*h;this.rv+=(-260*this.rz-18*this.rv)*h;this.rz+=this.rv*h}
  const I=this.inner;I.position.z=clamp(this.x,-.12,.05);I.rotation.x=clamp(this.p,-.5,.3);I.rotation.z=clamp(this.rz,-.3,.3);
  this.def.anim(this,dt,o);this.U.uHE.value.set(this.heat,this.energy);this.eU.uT.value=this.t;this.eU.uE.value=this.energy}
 dispose(){this.mat.dispose();this.eMat?.dispose();this.mesh.skeleton.dispose();this.root.removeFromParent()}
}
export const makeWeapon=id=>new Weapon(id);

// ───────── effects per weapon ─────────
// muzzleColor -> fx.muzzle(p,dir,col), tracerColor/tracerWidth -> fx.tracer(a,b,col,w), boltColor -> new Color(...boltColor) on a bolt mesh (HDR),
// shell: throws a spent shell, shake: suggested camera shake 0..1
const X=(muzzleColor,tracerColor,tracerWidth,boltColor,shell,shake)=>({muzzleColor,tracerColor,tracerWidth,boltColor,shell,shake});
export const WEAPON_FX={rifle:X([1,.75,.35],0xffd98a,.02,[2.6,1.6,.5],true,.05),shotgun:X([1,.62,.25],0xffc070,.014,[2.6,1.3,.4],true,.38),marble:X([.6,.85,1],0x9fd4ff,.034,[.8,1.8,3],false,.3),star:X([.35,.9,1.2],0x7fe6ff,.03,[.5,1.6,3],false,.05),
 axe:X([1,.8,.5],0xffe0b0,.02,[2,1.4,.7],false,.12),net:X([.6,.9,.4],0xb8e070,.02,[1,1.8,.6],false,.04),hammer:X([1,.8,.5],0xffe0b0,.02,[2,1.4,.7],false,.1),
 galeclaw:X([.45,1.1,.95],0x8ff0dc,.018,[.6,2.6,2.2],false,.14),duskbow:X([.55,.6,1.3],0xa9b4ff,.03,[1.2,1.3,3.2],false,.1),stonefist:X([.9,.75,.5],0xe8d0a0,.05,[1.8,1.4,.8],false,.6),thunderhorn:X([.5,.8,1.9],0x9fc0ff,.036,[1,1.8,4],false,.16),emberheart:X([1.3,.6,.18],0xffa040,.045,[3.4,1.3,.25],false,.34)};

// ───────── boss rewards: same shape as WEAPONS in items.js, plus `special` (one line) and `power` (its numbers) ─────────
export const LEGENDS={
 galeclaw:{name:'Galeclaw',desc:'Three feathered bolts in a fan. Dance in close.',dmg:27,pellets:3,fan:.13,rpm:105,mag:7,reload:1.7,spread:.5,bloom:.3,adsSpread:.3,kick:[.022,.008],snd:['w_twang'],vol:.75,fov:50,bolt:82,range:75,crit:1.7,ammo:'Quills',legend:1,special:'Tailwind: land all three bolts and Wren runs and dodges faster for 3 seconds.',power:{type:'tailwind',hits:3,speed:1.3,time:3}},
 duskbow:{name:'Duskbow',desc:'Hold to draw, let go to fly. Slow, quiet and far.',dmg:96,minDmg:26,charge:.9,rpm:75,mag:1,reload:.42,spread:1.6,bloom:0,adsSpread:.02,kick:[.02,.006],snd:['w_bow'],vol:.8,fov:28,bolt:150,range:320,crit:2.1,ammo:'Moon Arrows',legend:1,special:'Fireflies: a full draw covers the target in fireflies for 6 seconds, so it glows through cover and takes 20% more from everyone.',power:{type:'mark',time:6,mult:1.2,needCharge:.95}},
 stonefist:{name:'Stonefist',desc:'A tail club on a spring. Very short, very strong.',dmg:135,rpm:42,mag:4,reload:2.6,spread:0,bloom:0,adsSpread:0,kick:[.09,.02],snd:['w_stone'],vol:1,fov:54,range:9,crit:1.2,ammo:'Springs',legend:1,special:'Shockwave: the ground ripples 4 m around the hit, cracking armor and knocking dinos off their feet.',power:{type:'shockwave',radius:4,splash:.45,armor:2.5,stagger:1.2}},
 thunderhorn:{name:'Thunderhorn',desc:'Lightning that hops from dino to dino.',dmg:24,rpm:185,heat:.115,cool:.36,spread:.4,bloom:.12,adsSpread:.3,auto:1,kick:[.012,.006],snd:['w_zap'],vol:.6,fov:50,range:36,crit:1.3,legend:1,special:'Chain: each strike leaps to 3 more dinos within 8 m, a little weaker every hop.',power:{type:'chain',hops:3,radius:8,falloff:.65}},
 emberheart:{name:'Emberheart',desc:'Slow, glowing embers that burst with warmth.',dmg:66,rpm:72,mag:6,reload:2.4,spread:.9,bloom:.3,adsSpread:.35,kick:[.055,.016],snd:['w_ember'],vol:.9,fov:48,bolt:44,gravity:7,splash:3,range:110,crit:1.4,ammo:'Embers',legend:1,special:'Hearth glow: every ember leaves a warm patch for 4 seconds that heals friends standing in it and slows angry dinos.',power:{type:'hearth',radius:3,time:4,heal:6,slow:.7}}};

// ───────── sound recipes: [sample, volume, rate, delay s]. reload cues: [sample, volume, rate, at 0..1 of the reload] ─────────
// New samples to add to the list in audio.js; everything else is already loaded there.
export const WEAPON_SAMPLES='w_click w_sub w_tail w_rifle w_thump w_marble w_star w_twang w_bow w_draw w_ready w_stone w_zap w_arc w_ember w_emberhit w_drum w_breech w_marbles w_crank w_vent'.split(' ');
export const WEAPON_SND={
 rifle:{shot:[['w_rifle',.62,1,0],['rifle',.16,1.1,0]],tail:['w_tail',.18],reload:[['w_click',.55,.9,.42],['w_breech',.55,1.15,.595],['w_click',.4,1.4,.65],['w_drum',.3,1.3,.84]],reloadDry:[['w_click',.55,.9,.10],['w_drum',.35,1.1,.28],['w_breech',.55,1.15,.655],['w_click',.4,1.4,.70],['w_click',.9,.75,.81]]},
 shotgun:{shot:[['w_thump',.95,1,0],['shotgun',.32,.95,0],['pump',.5,1,.24]],tail:['w_tail',.5],reload:[['w_breech',.8,.9,.03],['wood',.6,1,.5],['w_click',.6,.7,.7],['pump',.6,1,.78]]},
 marble:{shot:[['w_marble',.9,1,0],['w_sub',.4,1.1,0],['w_click',.4,.8,.34]],tail:['w_tail',.6],reload:[['w_click',.6,.8,.05],['w_marbles',.8,1,.24],['w_click',.7,.9,.86]]},
 star:{shot:[['w_star',.55,1,0]],vent:['w_vent',.6],reload:[['w_vent',.7,1,.05],['w_click',.5,1.2,.9]]},
 axe:{shot:[['swing',.7,1,0]]},net:{shot:[['swing',.6,1.25,0]]},hammer:{shot:[['swing',.7,.85,0]]},
 galeclaw:{shot:[['w_twang',.8,1,0],['swing',.25,1.5,0],['w_crank',.35,1.3,.16]],reload:[['w_crank',.7,1,.12],['w_crank',.6,1.1,.34],['w_click',.5,1.3,.73],['w_click',.5,1.45,.79],['w_click',.5,1.6,.85]]},
 duskbow:{draw:['w_draw',.55],ready:['w_ready',.4],shot:[['w_bow',.85,1,0]],tail:['w_tail',.2],reload:[['w_click',.35,1.5,.7]]},
 stonefist:{shot:[['w_stone',1,1,0],['stomp',.4,.8,.055],['w_crank',.45,.9,.3]],tail:['w_tail',.45],reload:[['w_crank',.8,.8,.08],['w_crank',.8,.85,.34],['w_crank',.8,.9,.6],['w_click',.8,.6,.88]]},
 thunderhorn:{shot:[['w_zap',.62,1,0]],hop:['w_arc',.5],vent:['w_vent',.5]},
 emberheart:{shot:[['w_ember',.9,1,0],['w_sub',.35,.9,0]],hit:['w_emberhit',.8],tail:['w_tail',.3],reload:[['w_click',.5,.7,.05],['w_vent',.4,.7,.2],['w_ember',.25,1.3,.4],['w_ember',.3,1.4,.66],['w_click',.6,.8,.92]]}};
// plays a layered shot through the game's Sound: opts {at, v, tail}
export function playShot(sound,id,{at,v=1,tail=true}={}){const w=WEAPON_SND[id];if(!w)return;for(const l of w.shot)l[3]?setTimeout(()=>sound.play(l[0],{at,v:l[1]*v,r:l[2]}),l[3]*1000):sound.play(l[0],{at,v:l[1]*v,r:l[2]});if(tail&&w.tail)sound.play(w.tail[0],{at,v:w.tail[1]*v,gap:.22})}
// call every frame while reloading with last and current progress; fires each cue once
export function reloadCues(sound,id,r0,r1,at,dry){const w=WEAPON_SND[id];if(w?.reload)for(const c of(dry&&w.reloadDry)||w.reload)if(r0<c[3]&&r1>=c[3])sound.play(c[0],{at,v:c[1],r:c[2]})}

// ───────── reloads, played by both hands ─────────
// k: [when 0..1, where, x,y,z, grip 0..1]. where: s = the usual support spot, g = a point on the gun, b = a point beside the hips (the pouch).
// tilt: how the right hand presents the gun [pitch,yaw,roll]; hits: moments that jolt it; item: shown in the left hand between show[0] and show[1].
const turns=(a,b,n,x,y,z,q)=>{const o=[];for(let i=0;i<=n*6;i++){const t=i/(n*6),c=t*n*TAU;o.push([a+(b-a)*t,'g',x,y+Math.cos(c)*q,z+Math.sin(c)*q,.95,1])}return o};
const PZ=[.150,.015,.020];
export const RELOADS={
 // The two reloads of MCRP 3-01A, Rifle Marksmanship, para 3006 (U.S. Marine Corps, public domain), played with a drum of acorns.
 // Condition 1 reload: draw a full one, same hand takes the part-used one out, insert, tug, stow the part-used one.
 rifle:{tilt:[-.10,.14,.34],hits:[.6,.665],vis:(o,r)=>{o.children[0].visible=r>.17&&r<.60;o.children[0].position.z=.088*seg(r,.3,.4);o.children[1].visible=r>.44&&r<.84},k:[[0,'s'],[.11,'b',...PZ,.4],[.17,'b',...PZ,.95],[.30,'g',.06,-.10,.07,.95],[.37,'g',.02,-.105,.142,.9],[.41,'g',.012,-.046,.142,.75],[.44,'g',.012,-.046,.142,.95],[.50,'g',.02,-.135,.142,.95],[.54,'g',.012,-.12,.054,.95],[.60,'g',.012,-.036,.054,.95],[.63,'g',.012,-.036,.054,.95],[.655,'g',.012,-.052,.054,.95],[.69,'g',.012,-.044,.054,.9],[.82,'b',...PZ,.95],[.86,'b',...PZ,.4],[1,'s']]},
 // Dry reload: the empty one falls to the deck, insert a full one, tug, hit the bolt catch and watch the round go in.
 // Beats follow a Marine's real-time speed reload, last shot to back on target in about 2.0 s: release .10, empty clear .25, pouch .40,
 // full one out .50, into the well .60, seated and tugged .70, bolt catch .80, hand back on the fore-end .90. Stock stays up, eyes glance down only to seat it.
 rifle_dry:{tilt:[.05,.10,.44],drop:.62,eyes:[.50,.58,.70,.80],hits:[.10,.66,.81],vis:(o,r)=>{o.children[0].visible=r>.45&&r<.66;o.children[0].position.z=0;o.children[1].visible=false},k:[[0,'s'],[.09,'s'],[.24,'g',.10,-.11,.09,.35],[.39,'b',...PZ,.4],[.45,'b',...PZ,.95],[.50,'b',...PZ,.95],[.595,'g',.012,-.115,.142,.95],[.66,'g',.012,-.036,.142,.95],[.68,'g',.012,-.036,.142,.95],[.705,'g',.012,-.052,.142,.95],[.73,'g',.012,-.039,.142,.6],[.785,'g',.075,.055,.03,.3],[.81,'g',.045,.06,.025,.25],[.83,'g',.05,.058,.03,.3],[.90,'s'],[1,'s']]},
 shotgun:{tilt:[-.22,.16,.30],hits:[.12,.54,.72,.84],show:[.28,.51],k:[[0,'s'],[.1,'g',.02,.03,.2,.7],[.26,'b',...PZ,.5],[.33,'b',...PZ,.95],[.47,'g',.02,.115,.01,.95],[.54,'g',.012,.11,.05,.6],[.63,'g',.01,-.015,.2,.6],[.72,'g',.01,.03,.21,.8],[.77,'s'],[.84,'g',0,.036,.165,.9],[.92,'s'],[1,'s']]},
 marble:{tilt:[-.12,.18,.42],hits:[.08,.9],show:[.18,.72],k:[[0,'s'],[.16,'b',...PZ,.5],[.23,'b',...PZ,.95],[.34,'g',.07,.17,-.02,.9],[.66,'g',.07,.165,.14,.9,1],[.72,'g',.09,.14,.16,.7],[.84,'s'],[1,'s']]},
 galeclaw:{tilt:[-.12,.12,.15],hits:[.12,.5,.8],show:[.58,.86],k:[[0,'s'],[.09,'g',-.045,.09,.055,.8],...turns(.12,.48,3,-.045,.066,.055,.028),[.58,'b',...PZ,.95],[.71,'g',.012,.13,.12,.9],[.86,'g',.012,.12,.15,.6],[1,'s']]},
 duskbow:{tilt:[-.05,0,.05],hits:[.8],show:[.32,.76],k:[[0,'s'],[.32,'b',...PZ,.9],[.76,'s'],[1,'s']]},
 stonefist:{tilt:[-.12,.12,.12],hits:[.08,.88],k:[[0,'s'],[.07,'g',-.055,.11,.04,.9],...turns(.08,.8,4,-.055,.082,.04,.034),[.88,'g',.02,.13,.12,.4],[1,'s']]},
 emberheart:{tilt:[-.14,.16,.20],hits:[.4,.58,.76],show:[.12,.36],k:[[0,'s'],[.11,'b',...PZ,.5],[.17,'b',...PZ,.95],[.31,'g',.01,.25,.052,.9],[.37,'g',.01,.235,.052,.2],[.46,'g',.075,.09,-.02,.4],[.53,'g',.055,.09,.0,.9],[.60,'g',.075,.09,-.02,.4],[.67,'g',.055,.09,.0,.9],[.74,'g',.075,.09,-.02,.4],[.81,'g',.055,.09,.0,.9],[1,'s']]}};
const RM={},rm=(c,o={})=>RM[c]||(RM[c]=haze(new T.MeshStandardMaterial({color:c,roughness:.5,...o})));
export function reloadItem(id){const g=new T.Group(),add=(q,m,x=0,y=0,z=0,rx=0,rz=0)=>{const o=new T.Mesh(q,m);o.position.set(x,y,z);o.rotation.set(rx,0,rz);o.castShadow=true;g.add(o)};
 if(id==='rifle'){for(const full of[1,0]){const G=new T.Group(),ad=(q,m,x,y,z,rx=0,sz=1)=>{const o=new T.Mesh(q,m);o.position.set(x,y,z);o.rotation.x=rx;o.scale.z=sz;G.add(o)};for(const z of[-.036,.034])ad(new T.CylinderGeometry(.045,.045,.008,16),rm(0xb98a3c,{metalness:.8,roughness:.35}),0,0,z,Math.PI/2);ad(new T.CylinderGeometry(.011,.011,.086,8),rm(0x4a4f55,{metalness:.8,roughness:.4}),0,0,0,Math.PI/2);const a=new T.SphereGeometry(.0165,8,6),c=new T.SphereGeometry(.0172,8,4,0,TAU,0,1.5);for(let i=0;i<(full?6:2);i++){const x=Math.cos(i*TAU/6)*.0385,y=Math.sin(i*TAU/6)*.0385;ad(a,rm(0xb5722e),x,y,.002,0,1.7);ad(c,rm(0x5b3a1c,{roughness:.9}),x,y,-.004,-Math.PI/2)}g.add(G)}g.position.set(-.049,0,0);g.quaternion.set(-.050,.056,.661,.746).normalize();return g}
if(id==='shotgun'){add(new T.CylinderGeometry(.021,.021,.034,12),rm(0xc08a3a,{metalness:.8,roughness:.35}),0,0,0,Math.PI/2);const a=new T.DodecahedronGeometry(.0105);for(let i=0;i<4;i++)add(a,rm(0x8b867c,{roughness:.9}),Math.cos(i*1.57)*.009,Math.sin(i*1.57)*.009,.02)}
 else if(id==='marble'){add(new T.SphereGeometry(.034,12,9),rm(0x7a4a24,{roughness:.9}));add(new T.TorusGeometry(.017,.006,6,12),rm(0xd8b45a),0,.03,0,Math.PI/2);[0x4aa0ff,0xff5a44,0x46d074].forEach((c,i)=>add(new T.SphereGeometry(.013,8,6),rm(c,{roughness:.2}),Math.cos(i*2.1)*.011,.038,Math.sin(i*2.1)*.011))}
 else if(id==='galeclaw'||id==='duskbow'){const n=id==='duskbow'?1:3,len=n>1?.17:.36;for(let i=0;i<n;i++){const x=(i-(n-1)/2)*.014;add(new T.CylinderGeometry(.0032,.0032,len,6),rm(0x8a6236),x,0,len*.25,Math.PI/2);add(new T.ConeGeometry(.0085,.026,6),rm(0xcfd6dc,{metalness:.8,roughness:.3}),x,0,len*.75+.012,Math.PI/2);add(new T.ConeGeometry(.012,.04,4),rm(n>1?0x4fc7b4:0x8a6ae0),x,0,-len*.2,Math.PI/2)}}
 else if(id==='emberheart'){add(new T.IcosahedronGeometry(.024,1),rm(0xff7a1e,{emissive:0xff4a08,emissiveIntensity:2.2}))}
 g.position.set(.012,.0,.012);return g}
