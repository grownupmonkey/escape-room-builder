# Escape Room Builder · Créateur d'escape game · Creador de salas de escape

A no-code, browser-based escape room maker. Build point-and-click escape rooms in **English, French and Spanish**, play-test them instantly, and share them as a link or a single self-contained HTML file.

**Live:** https://grownupmonkey.github.io/escape-room-builder/ (enable GitHub Pages → *Deploy from branch* → `main` / root)

## Features
- **Trilingual everything**: the builder interface (EN/FR/ES), the player interface, and every piece of game text. Switch the *editing language* in the top bar; players choose a language on the start screen. The **Translations** tab shows every string side by side, flags anything missing, and can copy English into empty fields.
- **Rooms → scenes** with drag-to-reorder, right-click rename, a starting scene, and a **visual scene map** that draws navigation arrows and flags dead ends.
- **Scene editor**: drag, resize and layer objects; navigation arrows; invisible hotspots; 10 illustrated background presets (classroom, lab, castle, library, spaceship, crypt, Egyptian tomb, office, forest, studio) or your own uploads.
- **Art library**: shaded SVG props (door, chest, safe, bookshelf, desk, lamp, key, note, potion, computer, painting, clock, plant, crate, keypad, mug, statue, torch), ~150 emoji, and your uploaded images. Every floor object gets a soft contact shadow.
- **15 puzzle types**: combination lock, word lock, directional lock, image / multiple choice, pattern match, sequence (Simon-style), wires, jigsaw, slider lock, pipe rotation, memory match, item slots, cipher wheel, safe dial, lights out. Each has a visual editor and a *Test puzzle* button. Answers can differ per language.
- **No-code event system**: objects have a condition (holds item / flag set / flag not set / puzzle solved), a blocked message, and a chain of actions (message, go to scene, open puzzle, give/remove item, set/clear flag, dialogue, sound, add/remove time, win). Puzzles have *on solve* actions; scenes have *on first enter* actions; objects can show/hide by flag.
- **Inventory** with item descriptions and **item combinations**.
- **Dialogue** with a live 3D guide portrait, narrator lines, and other characters with their own icon.
- **3D guide character** (Three.js): sculpted lathe/extruded body, tapered tube hair and scarf, canvas-drawn anime face with blinking, a nested bone hierarchy with idle breathing and hair sway, 3-point lighting with soft shadows and ACES tone mapping, a diorama pedestal (cobblestones, tech platform, mossy stone) with floating particles, and orbit controls. Customise name and colours in the *Guide character* tab.
- **Player**: 7 themes (Midnight, Obsidian, Forest, Crimson, Ocean, Slate, Parchment), countdown or stopwatch timer, hints with time penalty, 5 scene transitions (fade, slide, iris, pixelate, none), synthesized sound effects, victory/time-up screens and a local high-score table.
- **Game Wizard** builds a starter game from a setting, scene count and puzzle mix; a full trilingual sample game (*Escape the Classroom*) is included.
- **Sharing**: copy a share link (the whole game is compressed into the URL), export one playable `.html` file (works offline except the 3D guide, which loads Three.js from a CDN), or download/import the `.json` game file.

Games are saved automatically in your browser (localStorage). Export the `.json` to back up or move a game to another computer.

## Files
| File | Purpose |
|---|---|
| `index.html` | Builder |
| `play.html` | Player (`#g=` share links, `?file=game.json`, `?lang=fr`) |
| `js/i18n.js` | Interface strings in EN/FR/ES |
| `js/art.js` | Backgrounds and props (SVG) |
| `js/puzzles.js` | The 15 puzzle types |
| `js/engine.js` | Game runtime |
| `js/guide3d.js` | 3D guide character (ES module, Three.js r160) |
| `js/sample.js` | Sample game and Game Wizard |
| `js/builder.js` | Editor UI |

No build step: it is plain HTML, CSS and JavaScript.
