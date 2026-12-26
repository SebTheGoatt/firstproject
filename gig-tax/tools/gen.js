/* Made-up households through the app's own tax engine: node gen.js <year> f <part>. compare.py runs the same ones through PolicyEngine US. */
const fs=require('fs');const SRC=require('path').join(__dirname,'..','index.html');const ENGINE=fs.readFileSync(SRC,'utf8').split('/*ENGINE-START')[1].split('/*ENGINE-END*/')[0].replace(/^[^\n]*\n/,'').replace(/^const /gm,'var ');
const YR=+process.argv[2]||2026,EX=process.argv[3]!=='t';let seed=YR+7*(+process.argv[4]||0);const r=()=>(seed=(seed*16807)%2147483647)/2147483647,pick=a=>a[Math.floor(r()*a.length)],amt=(p,lo,hi)=>r()<p?Math.round(lo+r()*(hi-lo)):0;
const num=v=>+v||0;eval(ENGINE.replace('tipsDed*bt/(bt+wt)','0*tipsDed*bt/(bt+wt)')+';globalThis.E={tax,Y26,Y27}');
const H=[];for(let i=0;i<175;i++){const st=pick(['single','single','mfj','mfj','hoh','mfs']),J=st==='mfj',kids=st==='single'?0:st==='mfs'?0:Math.floor(r()*4)+(st==='hoh'?1:0);
 const hi=r()<.15;const s={status:st,kids:Math.min(kids,4),w2:amt(.5,3000,hi?260000:70000),w2sp:J?amt(.5,3000,60000):0,spSE:J?amt(.2,1000,30000):0,age:pick(['under25','25','25','50','65']),spAge:pick(['25','25','65']),
  unemp:amt(.1,500,12000),ss:0,pension:amt(.1,1000,30000),int:amt(.2,50,14000),ltg:amt(.15,100,40000),sli:amt(.2,100,3500),hsa:0,char:amt(.3,50,9000),mort:amt(.2,3000,24000),salt:amt(.3,500,48000),
  tips:true,ot:0,care:0,careKids:0};
 if(s.age==='65')s.ss=amt(.7,6000,34000);if(s.kids&&r()<.4){s.careKids=Math.min(s.kids,pick([1,2]));s.care=amt(1,500,9000)}
 const profit=amt(.92,200,hi?150000:60000),x={profit,tips:Math.min(profit,amt(.6,100,12000)),health:amt(.25,500,9000)};x.carInt=amt(.25,100,12000);s.ot=amt(.2,100,16000);s.ot=Math.min(s.ot,s.w2);s.hsa=amt(.15,100,4000);s.blind=r()<.05;
 const e=r();if(st!=='mfs'&&e<.12){s.aotc=amt(1,300,6000);s.aotcN=1}else if(st!=='mfs'&&e<.24)s.llc=amt(1,300,12000);s.ret=amt(.25,100,3000);s.milRet=amt(.08,5000,30000);H.push({s,x,yr:YR})}
const out=H.map(h=>{const R=E.tax(h.s,h.x,YR===2027?E.Y27:E.Y26,true);const hf=E.tax({...h.s,spSE:0},{...h.x},YR===2027?E.Y27:E.Y26,true).half;return {...h,R,tcap:Math.min(h.x.tips,Math.max(0,h.x.profit-hf-R.healthDed))}});fs.writeFileSync('/tmp/hh'+YR+(process.argv[4]||'')+'.json',JSON.stringify(out));
