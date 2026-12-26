/* Every cell of the IRS printed 2026 tables: node irs-tables.js i1040gi.txt (pdftotext -layout of irs.gov/pub/irs-dft/i1040gi--dft.pdf) */
const fs=require('fs');const SRC=require('path').join(__dirname,'..','index.html');const ENGINE=fs.readFileSync(SRC,'utf8').split('/*ENGINE-START')[1].split('/*ENGINE-END*/')[0].replace(/^[^\n]*\n/,'').replace(/^const /gm,'var ');
const num=v=>{const n=parseFloat(String(v??'').replace(/,/g,''));return isFinite(n)?n:0};let YEAR='2026';const TY=()=>Y26;
eval(ENGINE+';globalThis.E={tableTax,eicAt,tax,Y26,Y27}');
let nt=0,bt=[],ne=0,be=[];
const N=s=>(s.match(/\d[\d,]*/g)||[]).map(num);
// EIC table: rows of 10 numbers (lo hi 4 + 4)
const full=fs.readFileSync(process.argv[2],'utf8').split('\n');let mode='';
for(const l of full){if(/Earned Income Credit \(EIC\) Table/.test(l))mode='e';if(/2026 Tax Table/.test(l)&&!/\. \./.test(l))mode='t';if(mode==='t'&&/Tax Computation Worksheet/.test(l))mode='';
 const v=N(l);
 if(mode==='e'){for(let i=0;i+9<v.length;i++){if(v[i+1]-v[i]===50&&v[i]%50===0&&v[i+2]<=9000&&v.slice(i+2,i+10).every(c=>c<9000)){const c=v.slice(i+2,i+10);for(let k=0;k<8;k++){ne++;const g=E.eicAt(v[i]+1,k%4,k>3,E.Y26);if(g!==c[k])be.push([v[i],k,c[k],g])}i+=9}}}
 if(mode==='t'){for(let i=0;i+5<v.length;i++){const d=v[i+1]-v[i];if([10,25,50].includes(d)&&v[i+2]<=v[i]){['single','mfj','mfs','hoh'].forEach((st,k)=>{nt++;const g=E.tableTax(v[i]+1,st,E.Y26);if(g!==v[i+2+k])bt.push([v[i],st,v[i+2+k],g])});i+=5}}}}
console.log('Tax Table cells',nt,'mismatch',bt.length,bt.slice(0,8));console.log('EIC cells',ne,'mismatch',be.length,JSON.stringify(be.slice(0,12)));
