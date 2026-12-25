// What Little Roar teaches: letters, numbers and colors, and every sentence that is spoken about them. No imports, so the voice recorder can read it.
const N='narr',W='wren';
// two words that start with the letter's own sound (X is heard at the end)
export const LETTERS={A:['Allosaurus','avocado'],B:['Brachiosaurus','burrito'],C:['campfire','corn'],D:['dinosaur','dig'],E:['egg','elote'],F:['fish','fire'],G:['Grandpa','gear'],H:['heart','hug'],I:['insect','inch'],J:['Juniper','jump'],K:['kite','kind'],L:['lantern','lemonade'],M:['Moose','Mama'],N:['nest','night'],O:['octopus','olive'],P:['Pip','pozole'],Q:['Quill','quack'],R:['raptor','river'],S:['Stegosaurus','star'],T:['Triceratops','taco'],U:['umbrella','up'],V:['volcano','Velociraptor'],W:['Wren','water'],X:['box','fox'],Y:['yellow','yummy'],Z:['zigzag','zoom']};
export const NUMS=['','One','Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten'];
export const COLORS={red:['#e02a26','a chile pepper'],blue:['#1f63dc','the sea'],yellow:['#ffd21c','sweet corn'],green:['#23943a','the jungle'],orange:['#f57c12','a juicy mango'],purple:['#7d37c4','a bunch of grapes'],pink:['#ff7fb6','a flamingo'],brown:['#74451f','hot chocolate'],black:['#17171a','the night sky'],white:['#ffffff','a fluffy cloud']};
// Wren's own letters come first, then letters that are common and easy to tell apart
export const ORDER={l:[...'WRENSOTAMBPDCLFHIKGJUVYQXZ'],n:Object.keys(NUMS).slice(1),c:Object.keys(COLORS)};
// things that look alike are never shown together until the child is sure of the answer
export const ALIKE=['BDPR','MNW','EF','ILJT','OQCGD','UVYW','KX','NZ'].map(s=>[...s]).concat([['6','9'],['1','7'],['red','orange','pink'],['yellow','orange'],['yellow','white'],['purple','blue'],['purple','pink'],['brown','black'],['brown','red']]);
export const SPECIES_NAME={raptor:'Velociraptor',dilo:'Dilophosaurus',allo:'Allosaurus',trex:'Tyrannosaurus',trike:'Triceratops',stego:'Stegosaurus',anky:'Ankylosaurus',bronto:'Brachiosaurus'};
// item ids: 'l:B', 'n:3', 'c:red'
export const split=id=>[id[0],id.slice(2)];
export const nameOf=id=>{const[k,v]=split(id);return k==='l'?'the letter '+v:k==='n'?'the number '+v:'the color '+v};
export const find=id=>[N,`Can you find ${nameOf(id)}?`];
export const isA=id=>{const[k,v]=split(id);return[N,`That one is ${v}.`]};
export const yes=id=>{const[k,v]=split(id);return[N,k==='l'?v==='X'?'X! You can hear X at the end of box and fox.':`${v}! ${v} is for ${LETTERS[v][0]} and ${LETTERS[v][1]}.`:k==='n'?v==='1'?'One! Just one.':`${NUMS[v]}! ${NUMS.slice(1,+v+1).join(', ').replace(/, (\w)/g,(m,c)=>', '+c.toLowerCase())}.`:`${v[0].toUpperCase()+v.slice(1)}! ${v[0].toUpperCase()+v.slice(1)} like ${COLORS[v][1]}.`]};
export const count=n=>[N,NUMS[n]+'!'];
export const countTo=n=>[N,`Let us count to ${n}. Touch every star!`];
export const HOWMANY=[N,'How many stars did you count?'];
export const starts=k=>[N,`What letter does ${SPECIES_NAME[k]} start with?`];
export const KEEP=[N,'You remembered!'],HEART=[N,'You know it by heart. A new star for your book!'],GROW=[N,'Your light is growing stronger!'],AGAIN=[N,'Good try. Let us look again.'];
export const LOCK={chest:[N,'This chest opens for someone who remembers.'],gate:[N,'The gate is asleep. Wake it up with its colors!'],beacon:[N,'The light needs a name. Spell Wren!'],done:[W,'I did it!']};
// Little Explorer
export const TOT={hello:[N,'Hello, little explorer! Touch where you want to go.'],touch:[N,'Touch the ground, and Wren will walk there.'],look:[N,'Look! A dinosaur! Go and say hello.'],friend:[N,'You made a new friend!'],ride:[N,'Hop on! Let us go for a ride.'],edge:[N,'That is far enough. Let us play over here.'],roar:[W,'Roar!']};
export const allLessons=()=>{const o=[];for(const k in ORDER)for(const v of ORDER[k]){const id=k+':'+v;o.push(find(id),yes(id),isA(id))}for(let n=1;n<=10;n++)o.push(count(n));for(let n=2;n<=10;n++)o.push(countTo(n));for(const k in SPECIES_NAME)o.push(starts(k));o.push(HOWMANY,KEEP,HEART,GROW,AGAIN,...Object.values(LOCK),...Object.values(TOT));return o};
