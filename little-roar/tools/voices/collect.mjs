// Prints every spoken line of the game as JSON [[who,text],...]
import fs from 'node:fs';const J=new URL('../../js/',import.meta.url),rd=f=>fs.readFileSync(new URL(f,J),'utf8');
const mod=async s=>import('data:text/javascript;base64,'+Buffer.from(s).toString('base64'));
const st=await mod(rd('story.js').replace(/^import .*$/m,'const POI={};')),sc=await mod(rd('script.js')),out=[];
for(const s of st.STEPS)for(const m of typeof s.say==='function'?[true,false]:[0])out.push(...(typeof s.say==='function'?s.say({S:{flags:{mercy:m}}}):s.say||[]));
for(const m of rd('main.js').matchAll(/this\.person\('(\w+)',.*?,(\[(?:'(?:[^'\\]|\\.)*',?)+\])\)/g))for(const t of eval(m[2]))out.push([m[1],t]);
for(const k in st.TOWER_TIPS)out.push(['narr',st.TOWER_TIPS[k]]);out.push(...sc.allLines(),...(await mod(rd('lessons.js'))).allLessons());
const seen=new Set;console.log(JSON.stringify(out.filter(l=>!seen.has(l.join('|'))&&seen.add(l.join('|')))));
