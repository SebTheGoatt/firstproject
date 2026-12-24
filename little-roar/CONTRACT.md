# LITTLE ROAR: build contract
Browser game (three.js r170, plain ES modules, no build step, no bundler). Third-person open world for kids: toddler **Wren** and
retired titan hunter **Grandpa Bram** carry the First Light lantern to the top of Cinderpeak to guide Wren's mom's lost skyship home.
Runs from static files under a strict CSP: NO external requests of any kind, only files in this folder. No alert/confirm/prompt.
Serve the folder with `python3 -m http.server <port>` and test with Playwright (`require('playwright')`, `chromium.launch({args:['--use-angle=swiftshader','--enable-unsafe-swiftshader','--ignore-gpu-blocklist']})`), viewport 960x540 or less.
Software GL is slow and the box has 4 cores shared by the team: one browser at a time, close it, keep each script under ~60 s.
Read `js/util.js` (haze(), G uniforms, damp...), `js/assets.js`, `js/world.js` first. `dev-world.html` shows how to boot a scene.

Rules for everyone
- Only edit the files you own. Do not git commit or push. Put screenshots and scratch files in /tmp/claude-0/s/120967455171/scratchpad/<your-role>/.
- Every lit material must go through `haze(material)` from util.js (distance haze + sun warmth). No blood, gore or realistic military guns: weapons are chunky toy-like inventions with real punch. Defeated dinos topple and dissolve into light motes.
- Original designs only. Nothing recognisable from Paw Patrol, Toy Story, Jurassic Park/World, God of War, Kingdom Hearts or any other property (names, costumes, silhouettes, colour schemes, logos).
- Third-party assets only if CC0 / public domain / CC-BY, downloaded into the folder, and reported with author, source URL and licence.
- Smoothness beats detail: share geometries/materials, no per-frame allocations, no lights created at runtime, target 60 fps on a normal laptop and a playable phone.
- 1 unit = 1 m, +Y up, characters and dinos face +Z. Yaw = rotation.y. World API: world.h(x,z), world.floor(x,z,y), world.collide(pos,radius,y), world.normal(x,z), world.near(x,z), POI, sea level y=0.

## js/post.js (digital artist) + look of js/world.js
`export class Post{constructor(renderer,scene,camera,Q); setSize(w,h,pixelRatio); render(dt,s); dispose()}` s={night,dusk,weather,underwater,hurt,ads,health,flash,bars}(0..1 numbers). HDR target, bloom, sun shafts, filmic tonemap, colour grade, vignette, sharpening. Q.bloom=false (low tier) = straight render with renderer tone mapping.

## js/chars.js (character artist)
Every actor: `{root:Group(feet at y=0), height, update(dt,s)}`; procedural animation, smooth blends.
- `makeToddler(A)` also has `hand` (Object3D, right-hand grip; weapons' +Z = barrel), `head`, `back`. ~1.0 m tall. s={speed(m/s),grounded,vy,crouch,swim,glide,aim,pitch(rad),reload,swing,roll,ride (all 0..1 unless noted),talk,pose} pose = null|'sit'|'eat'|'drink'|'sleep'|'pray'|'read'|'pet'|'cheer'|'hold' (lantern up). In 'read' the open Bible is in both hands on the lap; expose `turnPage()`; in 'eat'/'drink' `setFood(group|null)` attaches food to the hand.
- `makeBram(A)`, `makeMom(A)`; `makePup('juniper'|'pip'|'moose',A)` (Burrow Brigade: trail pups. Juniper old sheepdog guide, Pip small quick scout, Moose big gentle digger); `makeToy('tinwick'|'buttons'|'quill',A)` (living toys: wind-up tin knight, patchwork elephant, wooden pull-along duck). s={speed,talk,sit,happy,pose}.
- `makeWeapon(id)` -> {root (grip at origin, barrel +Z), muzzle:Object3D, kick(amount)}: rifle "Acorn Rifle", shotgun "Thumper", marble "Long Marble" (scoped), star "Star Blaster" (energy, glowing heat vents; `setHeat(0..1)`), axe, net, hammer.
- `makeFood(id)` -> Group ~0.25 m: horchata lemonade elote tacos pandulce pozole menudo brisket berries bandage jam.
- `makeProp(id)` -> Group with `userData.solids=[{x,z,r,top}]` (local): hut, tent, campfire (`userData.update(dt,t)`), table, burrow, toyboxgate (`userData.open(0..1)`), gear, egg, nest, tower (climbable look, 9 m, with bell), chest (`userData.open`), beacon (`userData.lit(0..1)`), target, skyship, lantern, chapel (small open-air stone chapel with a wooden cross), bible, banner.

## js/dino.js (creature animator + AI)
`export const SPECIES` {raptor,dilo,allo,trex,trike,stego,anky,bronto}: {name,fact,diet:'plants'|'meat',hp,speed,dmg,food,ride:{y,z},baseLen,...}
`export class Dinos{constructor(world,scene,A,sound); list; spawn(kind,{x,z,scale,baby,boss,name,tint,herd}); update(dt,ctx); ray(origin,dir,max)->{d,t,point,crit}|null; nearest(pos,max,filter); remove(d)}`
Dino d: {kind,sp,root,pos(Vector3),yaw,hp,maxHp,scale,state,tame,trust(0..1),netted(s),boss,dead,head(out Vector3), hurt(dmg,{from,crit,by}), setState(name,time), freeze (cutscene owns it), look(Vector3|null), roar(), seat(outVec3)}.
States: idle graze wander alert flee stalk charge attack stagger down(dazed, tamable) follow guard ridden sleep dead. Riding: main sets d.drive={x,z,run} (desired world move), dino does the moving.
ctx={player:{pos,vel,crouch,riding,down,hurt(dmg,fromVec3,knock)},time,night,camera,onHit(d,dmg,crit),onDeath(d),onStep(d,power),pause}

## js/ui.js, css/style.css, js/bible.js, assets/bible/ (interface designer)
See the brief given to that role; `export class UI{constructor(root,cb)}`.

## js/main.js, combat.js, story.js, cutscene.js (lead)

## Game object `g` (js/main.js, lead) passed to boss.js, activities.js, cutscene.js
g.scene camera A(assets) C(chars.js exports) W(weapons.js exports) world dinos fx sound ui cine S(save state: {inv,stash,mats,flags,boss,act,tames...}) time(s) night(0..1)
g.player {pos,vel,yaw,hp,maxHp,shield,maxShield,stam,grounded,crouch,riding(Dino|null),down,pose,a(actor),hurt(dmg,fromVec3,knock)}; dodge gives ~0.35 s of invulnerability, handled inside hurt() (returns false when avoided)
g.give(itemId,n) g.mat(matId,n) g.food(id,n) g.unlock(weaponId) g.reward(title,{id:n}) g.toast(text,icon) g.ev(type,id,n) (feeds quests) g.save()
g.say([[who,line],...]) -> Promise  g.busy (true during cutscene/dialogue/menus)  g.lock(bool) (take player control for a minigame)
g.addInteract({id,x,z,y,r,text,hold(s),cond(),act()}) -> {remove()}; g.mark(id,{x,z,kind,label}) / g.unmark(id)
g.input {move:{x,y},fire,aim,jump,dodge,interact,...} plus g.input.hit(name) edge-triggered
g.fx: burst puff ring(p,r,t,color,fill) motes hearts boom bolt tracer shake (see fx.js). Telegraph danger with ring(..., fill=1) at least 0.6 s ahead.
g.sound.play(name,opts) .tone .chime .play_music('explore'|'battle'|'sad'|'title')
g.arena = {x,z,r,h?} while a boss fight runs: main keeps the player inside, blocks fast travel/campfires, and on player down calls g.bosses.wipe().

## js/boss.js (boss designer): `export class Bosses{constructor(g); update(dt); start(id); wipe(); active; list}`
NO RESPAWNS rule: entering a boss gate opens g.ui.loadout(...). What you carry in is all you have. If Wren goes down the carried food, ammo, bombs and tools are lost for good, carried weapons except the Acorn Rifle break (repair at camp costs materials), the boss heals. The rest is safe in S.stash. Winning returns everything plus a unique reward.
## js/weapons.js (weapon artist): `makeWeapon(id)` as specified above, plus effects helpers. chars.js no longer makes weapons.
## js/activities.js (activity designer): `export class Activities{constructor(g); update(dt); list}`
## ui.js additions
- loadout(data) -> Promise<{go:boolean,take:{id:n}}>: data={boss:{name,title,hint,danger 1-5,portraitColor},items:[{id,cat,name,have}],slots:number}. Big tactile picker, "NO RESPAWNS" stamped clearly, short child-friendly warning, Enter / Not yet.
- bossBar({name,title,hp0to1,phase,phases,armor0to1}|null); noRespawn(on) (small persistent badge); defeat({title,lost:[{id,name,n}],tip}) -> Promise; victory({title,rewards}) -> Promise; minigame({title,score,time,hint}|null) (small top panel)

## js/abilities.js (dinosaur animator): signature powers, used by wild adults, bosses AND the player's ridden/tamed dinos
`export const ABILITIES={kind:{id,name,desc,cd,range,telegraph}}`, `export class Abilities{constructor({scene,world,fx,sound,dinos,player}); cast(dino,{x,y,z}|null target,{power=1,byPlayer=false}) -> boolean; melee(dino,target); update(dt); clear()}`
main.js calls update(dt), casts on X (dodge) while riding, melee on F or left mouse with no gun out, and shows cooldown from d.abT (seconds left) / ABILITIES[kind].cd.
- raptor "Gale Pounce": wind-lit dash leap, slicing gust. dilo "Glow Venom": frill flares, arcing glowing globs leave a slowing puddle. allo "Rift Claw": ground slash that races forward as a crack.
- trex "Lava Roar": throat glows, roar, then a sweeping stream of molten lava from the MOUTH; leaves glowing pools that cool to black rock. trike "Thunder Charge": horns arc with lightning, charge ends in a chain bolt.
- stego "Sunplate Barrage": plates charge like embers then launch in a fan. anky "Quake Slam": tail slam, rolling ring and rising stone spikes. bronto "Earthsong": deep hum, giant stomp ring; when tame it also heals friends.
Rules: glowing telegraph at least 0.7 s (1.1 s for the big ones), always dodgeable, no gore, no damage to friends/babies/NPCs, pooled effects, at most 6 extra draw calls in total. Babies have a cute harmless version (baby trex coughs a spark).
