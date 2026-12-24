# Little Roar
A third-person open-world dinosaur adventure for the browser. No build step: serve this folder and open `index.html`.

    cd little-roar && python3 -m http.server 8201

You play Wren, a small explorer carrying the First Light across a Jurassic island: befriend and ride dinosaurs, cook, build, face great beasts, and stop to read the Bible at the little chapel.

- `CONTRACT.md` explains how the modules fit together. `js/main.js` is the game loop.
- `js/story.js` holds the chapters and dialogue, `js/items.js` the weapons, food and recipes.
- Rifle reloads follow the two procedures in MCRP 3-01A, *Rifle Marksmanship*, para 3006 (U.S. Marine Corps, public domain): Condition 1 reload and dry reload. The hand keyframes are `RELOADS` in `js/weapons.js`.
- `dev-*.html` are test pages for single modules.
- Licences of the models, sounds and textures: `assets/CREDITS.md`.
