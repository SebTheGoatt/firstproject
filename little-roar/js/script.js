// The spoken script of the cutscenes. A key is the caption a scene already shows; the lines after it are the monologue that follows.
// The storyteller ('narr') is Wren's mom. Nobody knows that until the last scene.
const N='narr',W='wren',B='bram',M='mom',K='tinwick';
export const SCENES={
 // opening
 'Long ago, a light on Cinderpeak guided every ship home.':[[N,'Fishermen. Traders. Mothers with salt in their hair. Whatever the dark had taken from them, the light gave them back the way home.']],
 'Then came the great storm. The light went out, and one ship did not return.':[[N,'Some said the island had gone cold. Some said the old beasts had won.']],
 'This is the story of the smallest explorer who went to light it again.':[[N,'Too small for the boots. Too small for the backpack. But nobody ever told that to the heart.']],
 // bosses
 'He does not roar. He has been waiting a long time.':[[N,'Some wounds close, and some only go quiet. He remembers the spear. He remembers the man who held it.']],
 'His right leg drags a little.':[[B,'I made you what you are, old friend. Let her be the one who ends it better.']],
 'The fire of the lighthouse is in there.':[[N,'He was hungry for a light of his own, so he swallowed one that belonged to everybody. It has burned him every day since.'],[W,'Give it back!']],
 'Three shapes. One drum.':[[N,'The Gale Sisters never learned to fight alone, because they never had to. Watch the one you cannot see.']],
 'Something in the dark opens its frill.':[[N,'The Dusk Mother does not hate the light. She has only forgotten that it can be kind.']],
 'That is not a hill.':[[N,'Older than the river. Older than the road. When it walks, the birds change their maps.']],
 'Six old stones, humming.':[[N,'Thunderhorn has never once stepped aside. Not for rain, not for lightning, and not for you.']],
 'Pebbles jump on the ground...':[[N,'Everything that ever hit Stonebelly is still there, stuck in his back. Be clever, little one. Strong will not be enough.']],
 // the toy gate
 'Click... clack... the old gate remembers how to turn.':[[N,'The toys did not cheer. Not at first. They had waited so long that they had forgotten what an open door looks like.'],[K,'Troops... that is the sky.']],
 // ending
 'The First Light remembered how to shine.':[[W,'Mama! Look up! I made it bright!']],
 'And far beyond the clouds, someone saw it.':[[N,'She had followed wrong stars over empty water. And every single night, she had called one name into the wind.']],
 '"I saw your light, my little roar. I followed it all the way home."':[[W,'Mama!'],[M,'How did you ever climb so high?'],[W,'Small steps.']],
 'Even Old Scar lifted his head to watch the sunrise.':[],'The mountain was quiet, and the morning was new.':[]};
// the reveal closes both endings
export const LAST=[[N,'And how do I know this story so well?'],[M,'Because I was on that ship. And I tell it every night, to the bravest explorer I know.'],[M,'Goodnight, my little roar.']];
// which voice speaks a caption, when it is not the storyteller
export const SPEAKER={'"I saw your light, my little roar. I followed it all the way home."':M};
// one of these at each campfire
export const REST=[
 [[N,'The fire crackles. The whole island takes a breath.'],[N,'Rest is not quitting, little one. Even the sun lies down.']],
 [[N,'Somewhere past the clouds, someone is looking at these same stars, and saying your name.']],
 [[N,'Your grandpa says courage is like a campfire. You do not find it. You feed it, one small stick at a time.']],
 [[N,'The dinosaurs sleep in a circle, with the big ones on the outside. That is how you know what strength is for.']],
 [[N,'The mountain is still there in the dark. It will be there tomorrow. And so will you.']]];
export const TAME=[[[W,'Easy now. No need to be scared.']],[[W,'I am small. You are big. We can be friends.']],[[W,'Hey. It is okay. I got you.']],[[W,'You hungry? Me too. We share.']]];
export const YUM=[[[W,'Yummy! So yummy!']],[[W,'So good!']],[[W,'More please!']]];
export const PRAY=[
 [[W,'Dear Jesus, thank you for today. Please keep Mama safe, and bring her home. Amen.']],
 [[W,'Dear Jesus, I feel little, and the mountain is big. Please walk with me. Amen.']],
 [[W,'Dear Jesus, thank you for Grandpa, and for my friends, and for tacos. Help me be kind. Amen.']]];
// single captions that are read out as they are
export const EXTRA=['The moonbells are asleep.','Thorns of storm glass glow on its legs and neck. They hurt.'].map(t=>[N,t]);
export const allLines=()=>{const o=[];for(const k in SCENES)o.push([SPEAKER[k]||N,k],...SCENES[k]);for(const l of[...REST,...TAME,...YUM,...PRAY,LAST,EXTRA,[[N,'Good morning, Wren.']]])o.push(...l);return o};
