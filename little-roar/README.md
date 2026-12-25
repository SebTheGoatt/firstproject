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
