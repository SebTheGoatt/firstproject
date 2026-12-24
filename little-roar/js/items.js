// Everything Wren can carry, cook, craft and shoot. Numbers live here so balance is one file.
export const WEAPONS={
 rifle:{name:'Acorn Rifle',desc:'Fast and steady. Hold to spray, tap to snipe.',dmg:14,rpm:640,mag:32,reload:1.55,spread:.8,bloom:.22,adsSpread:.18,auto:1,kick:[.011,.0045],snd:['rifle','rifle2'],vol:.55,fov:44,range:170,crit:1.8,ammo:'Acorns'},
 shotgun:{name:'Thumper',desc:'Nine pebbles at once. Get close!',dmg:10,pellets:9,rpm:78,mag:6,reload:1.9,spread:3.3,bloom:.5,adsSpread:2.3,kick:[.05,.012],snd:['shotgun'],vol:.85,fov:50,range:46,crit:1.4,ammo:'Pebbles',pump:1},
 marble:{name:'Long Marble',desc:'One perfect shot. Aim for the head.',dmg:78,rpm:52,mag:5,reload:2.2,spread:2.4,bloom:.9,adsSpread:.01,kick:[.06,.01],snd:['marble'],vol:.9,fov:17,range:420,crit:2.4,ammo:'Marbles',scope:1},
 star:{name:'Star Blaster',desc:'Never runs out, but watch the heat.',dmg:21,rpm:400,heat:.085,cool:.42,spread:.7,bloom:.25,adsSpread:.25,auto:1,kick:[.008,.005],snd:['star'],vol:.5,fov:46,bolt:95,range:200,crit:1.6}};
export const FOOD={
 berries:{name:'Wild Berries',desc:'+20 health. Sweet and quick.',hp:20,kind:'eat'},
 lemonade:{name:'Lemonade',desc:'+30 health, stamina refilled.',hp:30,stam:1,kind:'drink',buff:['quick',40]},
 horchata:{name:'Horchata',desc:'+40 health and endless energy for a minute.',hp:40,stam:1,kind:'drink',buff:['quick',70]},
 pandulce:{name:'Pan Dulce',desc:'+45 health. A pink concha, still warm.',hp:45,kind:'eat'},
 elote:{name:'Elote',desc:'+50 health. Crema, chile and cheese.',hp:50,kind:'eat'},
 tacos:{name:'Tacos',desc:'+65 health and a bigger shield.',hp:65,shield:1,kind:'eat',buff:['tough',60]},
 menudo:{name:'Menudo',desc:'Full health, and you keep healing.',hp:999,kind:'eat',buff:['mend',60]},
 pozole:{name:'Pozole',desc:'Full health and a much bigger shield.',hp:999,shield:1,kind:'eat',buff:['tough',120]},
 brisket:{name:'Brisket',desc:'Full health and stronger shots.',hp:999,kind:'eat',buff:['strong',90]},
 bandage:{name:'Bandage',desc:'+55 health, even in a fight.',hp:55,kind:'wrap'}};
export const TOOLS={
 axe:{name:'Little Axe',desc:'Chop trees, crack rocks, bop dinos. (F)'},
 hammer:{name:'Builder Hammer',desc:'Place and remove blocks to build anything.'},
 net:{name:'Vine Net',desc:'Throw it to slow a dino so you can feed it.'},
 bomb:{name:'Boom Fruit',desc:'Toss it and run! (G)'},
 treat:{name:'Berry Treat',desc:'Plant eaters love it. Feed them to make friends.'},
 jerky:{name:'Jerky',desc:'Meat eaters love it. Feed them when they are dazed.'},
 blockw:{name:'Wood Block',desc:'Build with the hammer.'},blocks:{name:'Stone Block',desc:'Build with the hammer.'}};
export const MATS=['wood','stone','fiber','berry','grain','chile','meat'];
export const RECIPES=[
 {id:'treat',name:'Berry Treat',makes:2,need:{berry:1,fiber:1}},{id:'jerky',name:'Jerky',makes:2,need:{meat:1}},
 {id:'net',name:'Vine Net',makes:1,need:{fiber:3}},{id:'bomb',name:'Boom Fruit',makes:2,need:{stone:2,chile:1}},
 {id:'bandage',name:'Bandage',makes:1,need:{fiber:2}},{id:'ammo',name:'Refill Ammo',makes:1,need:{wood:1,stone:1}},
 {id:'blockw',name:'Wood Blocks',makes:6,need:{wood:1}},{id:'blocks',name:'Stone Blocks',makes:6,need:{stone:1}},
 {id:'lemonade',name:'Lemonade',makes:1,need:{berry:2},station:'campfire'},{id:'horchata',name:'Horchata',makes:1,need:{grain:2},station:'campfire'},
 {id:'pandulce',name:'Pan Dulce',makes:1,need:{grain:1,berry:1},station:'campfire'},{id:'elote',name:'Elote',makes:1,need:{grain:1,chile:1},station:'campfire'},
 {id:'tacos',name:'Tacos',makes:2,need:{grain:1,meat:1,chile:1},station:'campfire'},{id:'menudo',name:'Menudo',makes:1,need:{meat:1,chile:2},station:'campfire'},
 {id:'pozole',name:'Pozole',makes:1,need:{grain:2,meat:1,chile:1},station:'campfire'},{id:'brisket',name:'Brisket',makes:1,need:{meat:2,wood:2},station:'campfire'}];
export const NAMES='Churro Canela Nube Biscuit Luna Maple Chispa Tamal Clover Coco Pepper Miel Rocky Bubbles Taquito Hazel Thunder Paloma Peanut Sol'.split(' ');
export const BUFFS={quick:'Quick feet',tough:'Tough',mend:'Mending',strong:'Strong'};
