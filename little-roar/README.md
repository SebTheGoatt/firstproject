# Little Roar
A third-person open-world dinosaur adventure for the browser. No build step: serve this folder and open `index.html`.

    cd little-roar && python3 -m http.server 8201

You play Wren, a small explorer carrying the First Light across a Jurassic island: befriend and ride dinosaurs, cook, build, face great beasts, and stop to read the Bible at the little chapel.

- `CONTRACT.md` explains how the modules fit together. `js/main.js` is the game loop.
- Voices: cutscene monologues live in `js/script.js`, dialogue in `js/story.js`. After changing a line run `tools/voices/make_voices.py` (see its header); it records only what is missing. To recast someone, edit `CAST` there, delete their clips in `tools/voices/clips` (made on the first run) and run it again. A line without a recording stays silent and keeps its caption.
- `js/story.js` holds the chapters and dialogue, `js/items.js` the weapons, food and recipes.
- Rifle reloads follow the two procedures in MCRP 3-01A, *Rifle Marksmanship*, para 3006 (U.S. Marine Corps, public domain): Condition 1 reload and dry reload. The hand keyframes are `RELOADS` in `js/weapons.js`.
- `dev-*.html` are test pages for single modules.
- Licences of the models, sounds and textures: `assets/CREDITS.md`.

## Learning (the heart of the game)
`js/lessons.js` holds what is taught (26 letters, numbers 1 to 10, 10 colors) and every spoken sentence; `js/learn.js` runs it.
- **Where:** bubbles to walk into or pop, stars to count, chest questions, the first letter of each new dinosaur friend, colors at the Toybox gate, spelling WREN at the beacon. Pods, eggs and gears are counted out loud.
- **Memory:** each item sits in a box 0 to 5. A right first try moves it up and it returns later and later (time away counts); a miss brings it back soon. New items wait until fewer than three are still shaky. Look-alikes (B/D, 6/9, red/orange) are kept apart at first.
- **Reward:** berries and healing each time, food for remembering, stars in the ABC 123 book, +5 health for every three items known.
- **Grown-ups:** the ABC 123 page lists what is remembered and practiced; a first name typed there puts its letters first. It stays on the device and survives New game.
- New sentences: add them to `allLessons()` and run `tools/voices/make_voices.py`. Toy weapon sounds: `tools/sounds/make_toys.py`.

## Little Explorer (about 2 to 4)
`js/tot.js`: a second game on the title screen with its own save (`little-roar-explorer-1`) and the same learning book. Touch the ground to walk
(hold to lead), one big button (roar, hug, ride, get down), the camera turns by itself. No fighting, no bosses, no meat-eaters, nobody is shy, `hurt()` does
nothing, and `fence()` turns her around before deep water or 88 m from camp. Lessons start with four colors and counting to 3, two bubbles at
most; after 9 seconds or a miss the right bubble bounces and Pip runs to it. The pause button needs a long press, so small hands stay in the game.
