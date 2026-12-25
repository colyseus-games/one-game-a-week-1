# Working on this game

A multiplayer browser game the Colyseus community builds in one week, one Discord request at a time.
Each request is a fresh session: what isn't written down here, in `GAME.md` or in `LOG.md` is forgotten.

## Every task
1. Read `GAME.md` (what the game is) and `LOG.md` (what was done, and what was learned).
2. Make the change. Keep the game playable by two or more people at every commit.
3. Run `pnpm typecheck`, `pnpm test` and `pnpm smoke`. Add or update a test when the rules of the game change.
   In tests, wait until the state shows the change, not for one patch or tick: a flaky test blocks the deploy.
4. Look at `.smoke/screenshot.png`: does it look right, and does it fit the art direction?
5. Update `GAME.md` if the design changed. Don't edit `LOG.md`: give its new line to `finish_task`, which adds it.
6. Commit everything as one commit and push to the branch you're on, never to `main`. Other requests may be built at
   the same time, so keep to what yours needs. Your branch goes on `main` when it's its turn, and that deploys the game.

## Rules
- The server decides. Clients send inputs, never results.
- Monsters in Stealth can't be picked by the enemy in their dock: `hidden()` in `rules.ts`. A card that is only another picture has `altOf`: look its effects up with `baseOf()`.
- What a card costs right now is `costOf()` in `rules.ts`, not `card.cost`: some cards make Tricks cheaper.
- `src/shared/` runs on both sides. Keep it pure: no clocks, no randomness, no DOM.
- Read `.claude/skills/colyseus` before writing room, schema or SDK code: the APIs changed in 0.18.
- Asset URLs must be relative (`assets/x.glb`, not `/assets/x.glb`), or they 404 on itch.io.
- Call `markConnected()` once the first state has arrived. The smoke test waits for it.
- The server runs in a sandbox: 300 MB of memory, no network, one process. Keep the default WebSocket
  transport and port. Every push restarts it, which ends the matches being played.
- Save what has to last (scores, coins, unlocks) with `src/storage.ts`, a SQLite file that survives deploys.
  Nothing else on disk is writable. Save when it changes, not on shutdown.
  - Real players' data is in there: new code has to read what older versions saved. Never drop or reset it.
  - Everyone has a profile (coins, cards, decks), read and changed only through `src/profiles.ts`. The client's key in
    `localStorage` works like a password and so does the player id made from it: never put either in the room state,
    a message to others or a log. Accounts are a name and a password, hashed. Never ask for an email or other personal data.
  - What touches two profiles, or a profile and the cashier's stock, happens in one `atomically()` (`src/storage.ts`), as `updateProfile()` does. Cards go from one player to another only with `swapCards()` in `src/profiles.ts`: never with two saves, or a crash in between doubles or loses cards. `src/trades.ts` is the server's side of a trade, `src/shared/trading.ts` its rules.
  - Each copy of a card has a condition (`profile.copies`, rules in `src/shared/grading.ts`). `profile.cards` is how many there are: change both with `addCopy()` and `takeCopy()`.
  - Decks are `profile.decks`, up to 6. A copy of a card can be in one of them only: `freeFor()` is what a deck can have, `sellable()` what no deck has. Change them with `putDeck()`, and read the one to play with `deckToPlay()`.
  - The cashier's stock of single cards is in `src/shop.ts`, counted by card and condition (`wareKey`). `src/client/lobby.ts` puts it on the shelf.
  - What a new guest is shown in the café is `STEPS` in `src/shared/collection.ts`. A new feature there can be one more step: call `finishStep()` where it happens, and name it in `src/client/guide.ts`.
  - New fields go in `freshProfile()` in `src/shared/collection.ts`: older profiles get its default.
- Don't commit secrets, and don't make the server call other services or run what players send it.
- Discord is allowed for the game itself, only to sign players in: `discordTicket()` in `src/client/discord.ts` gets a
  ticket and `readDiscordTicket()` in `src/discord.ts` checks it on the server. Leave those two files as they are, and
  add nothing about Discord servers or the community. It can't work in development, so test with a made-up ticket as in
  `test/discord.test.ts`. Save the `id` with the player's account, and keep signing in optional.
- Files in `.github/workflows` can't be changed from here; a push that touches them is rejected.

## Rendering
The client draws with **PixiJS 3D** (`@pixi/3d`), and `pixi.js` for the HUD and menus on the same canvas.
- Read `node_modules/@pixi/3d/skills/pixijs-3d/SKILL.md` and the reference for your job before writing any
  of it (run `pnpm install` first). The library is new, and unlike both Three.js and the old `pixi3d` package.
- `src/client/lobby.ts` is the walkable café (its room is `LobbyRoom`, its layout and walking `src/shared/lobby.ts`),
  `scene.ts` the 3D match table and the camera, `swarm.ts` Deathskull in Space Wood's entrance, `denial.ts` what Deny looks like as it resolves, `severing.ts` how Horizon's Edge strikes, `thunder.ts` how Thunder Bolt does, `spells.ts` the effects of all other Tricks and Gear (`spellLooks.ts` works out from the card what it looks like and whom it's about, `spellBlocks.ts` has the gestures of commons and uncommons, `spellScenes.ts` a scene for each rare, `spellShapes.ts` and `spellStage.ts` what they're made of and how they're timed), `parts.ts` what things on the table are made of (`cafeParts.ts` for the café), `models.ts` shows them and the creatures, which `creatures.ts` loads, `style.ts` the palette and finishes, `artDirection.ts` the shaders of surfaces and light, `lights.ts` the light presets, `cardArt.ts` puts cards together, `setSymbol.ts` the symbol of each century (a new one needs its own), `foil.ts` the shaders of rare cards (the 7th century's in `foilSeventh.ts`), `hud.ts`,
  `menu.ts` (with the cashier's boosters), `played.ts` (the enemy's cards behind what just happened), `enemyHand.ts` (the backs of their cards), `playLog.ts` (what was played, from `plays` in the state), `choice.ts` (pick a card), `trade.ts` (trading with another guest), `deckView.ts` (decks and collection, the cashier's single cards, and picking one to grade), with `deckTiles.ts` (all decks), `deckList.ts` (the list in the deck editor) and `dialog.ts` (a question with buttons), `searchField.ts` its text fields (page elements over the canvas), `screen.ts` tells phones from larger screens (`layoutPhone()`, which keeps clear of the bar Discord's phone app lays over the top, and `layoutWide()` in `deckView.ts`), `grading.ts` (the machine, the envelope and the moment it gets its grade, drawn in `gradingMachine.ts`) and `booster.ts` (opening one: `packShow.ts` what others in the café see of it, `cut.ts` is the geometry of the rip, `leaf.ts` a flat picture that turns in space, `sparks.ts` sparks and light for the interface, `walkout.ts` the show for a super rare) the screens, `wear.ts` what a card's condition looks like, `account.ts` the login form, `chat.ts` the chat's log and text field (page elements over the canvas), `sound.ts` plays the sounds (`audio.play("click")`), `soundConfig.ts` lists them all with their files and volumes, `ambience.ts` decides when the background sounds play, `ships.ts` the spaceships outside the window, `soundPanel.ts` the volumes players set, `loading.ts` the loading screen (drawn in `index.html`; it goes once `arrived()` in `index.ts` is true), and `index.ts` connects them to the room and handles dragging.
- A new common or uncommon Trick or Gear has an effect by itself: give it its own thing in `OBJECTS` in `spellLooks.ts`. A new rare or super rare needs a scene in `spellScenes.ts` and its id in `SCENES`, or `pnpm test` fails. Look at them with `node scripts/art/gallery/spells.mjs <out.png> <ids>`.
- Use another renderer only if the design in `GAME.md` says so. A 2D game can use `pixi.js` alone.
- The tutorial table: `src/shared/lesson.ts` has its cards, its bot and what it says, `src/rooms/LessonRoom.ts` its room, `src/client/coach.ts` the panel. The advanced table next to it has the lessons in `src/shared/tactics.ts` and the room `src/rooms/TacticsRoom.ts`. `src/client/guide.ts` is the list of first steps in the café.

## Art
The community chose the art direction on day 1. It's in `GAME.md` under "Art direction", and it wins over
your own taste: new things should look like they belong with what's there.

- `Documentation/ArtDirection/README.md` says how each kind of art is made and checked. Read it and the guide for your job first.
- Every creature is a file in `scripts/creatures/roster/`, every object on a Trick, Gear or energy card one in `scripts/creatures/objects/`: read `Documentation/CreatureArt/README.md`.
  Then `pnpm creatures <id>` (Blender, and the Python and npm packages from `3D_ASSET_PIPELINE.md` there, which stay out of `package.json`) and `pnpm creatures:check`. Models are in `public/assets/creatures/`, loaded by `src/client/creatures.ts`. Every new card needs a painting:
  `pnpm art:cards <id>` (Blender, and Python with numpy, scipy and pillow). `pnpm test` fails while one is missing. `pnpm art:look` takes
  pictures without a server, and `node scripts/art/gallery/states.mjs <folder> [cafe] [decks] [trade] [grade] [match]` pictures of the real game with several players. `pnpm art:models` rebuilds what stands on the table and in the café.
- Any source is fine: existing models and textures, procedural ones made in code, or your own made and
  baked in Blender. Pick what fits the direction.
- **Existing art** needs a license that allows redistribution (CC0 is simplest). Add each source to
  `CREDITS.md` with its author, link and license. No art, characters or logos from other games or brands.
- **Blender** runs without a window through its Python package, `bpy`, which needs Python 3.13:
  `uv run --python 3.13 --with bpy scripts/art/<name>.py`. Commit the script next to the file it exports,
  so a later task can change the model instead of starting over. Render with Cycles on the CPU.
- Look at what you made: render or screenshot it, and compare it with the art direction.
- Commit exported files (`.glb`, `.webp`, `.png`) to `public/assets/`. Keep the whole folder under 20 MB
  so the game loads quickly.
- **Sounds** are in `public/assets/sound/`, made by `scripts/audio/bake.py` from CC0 recordings and synthesis, all equally loud. Add a line
  there and one in `src/client/soundConfig.ts`, and keep them soft: nothing harsh, nothing louder than the cards.
- **The cover** is `cover.png`: 630×500 rendered at 2x, for itch.io and Discord. Stage it, don't screenshot the game:
  two or three of its characters or objects, large, in a scene that says what the game is, with its name in big
  letters and no HUD. Build it in `scripts/cover/index.html` from the game's own models, set
  `document.documentElement.dataset.ready = "true"` once it's drawn, and run `node scripts/cover/shoot.mjs`. Look at
  it: nothing covered, cut off or floating, and still readable at 315×250. Only remake it when asked to.
- **The itch.io page's text** is `ITCH.md`: `## ` headings for Title, Short description (one sentence), Description,
  Genre and Tags (up to 10). In the description: what you do and how you win, 3 to 5 bullets on what makes it fun, the
  controls, then that the Colyseus community built it in a week, with a link to this repo. Write for players and only
  about what's in the game now. Only change it when asked to.
- Kenney's CC0 packs, measured and with working code, are in https://github.com/colyseus/one-prompt-assets.
