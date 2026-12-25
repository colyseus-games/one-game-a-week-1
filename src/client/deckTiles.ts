import { Container, Graphics } from "pixi.js";
import { CARDS, PLANETS } from "../shared/cards.js";
import { DECK_MAX, DECK_MIN, MAX_DECKS, bestCopy, planetsOf, playable, type Deck, type Profile } from "../shared/collection.js";
import type { Copy } from "../shared/grading.js";
import { CARD_HEIGHT, CARD_WIDTH, type CardArt, type CardView } from "./cardArt.js";
import { drawPlanet } from "./menu.js";
import { audio } from "./sound.js";
import { COLORS, label } from "./theme.js";
import { tile } from "./widgets.js";

const RARITIES = ["super", "rare", "uncommon", "common"];
/** From this width on a tile has room for three of the deck's cards. */
const WITH_CARDS = 330;

/** Every deck you saved as a tile, and one more to start another while there's room for it. */
export function createDeckTiles(art: CardArt, actions: { open(id: number): void; create(): void }) {
  const root = new Container();
  /** Card pictures that are still to come: drawing one for the first time takes a moment. */
  let waiting: { sprite: CardView; card: string; copy: Copy | null }[] = [];
  let shown = "";

  function base(width: number, height: number, color: number | null, press: () => void) {
    const node = new Container({ eventMode: "static", cursor: "pointer" });
    const back = new Graphics();
    const draw = (hovered: boolean) => { tile(back.clear(), 0, 0, width, height, 20, color, hovered); if (hovered && color !== null) { back.roundRect(0, 0, width, height, 14).fill({ color: 0xffffff, alpha: 0.05 }); } };
    draw(false);
    node.addChild(back);
    node.on("pointerover", () => { draw(true); audio.play("hover"); });
    node.on("pointerout", () => draw(false));
    node.on("pointertap", () => { audio.play("cardFlip"); press(); });
    return node;
  }

  function deckTile(deck: Deck, profile: Profile, width: number, height: number, ready: boolean, last: boolean): Container {
    const planets = planetsOf(deck.cards), wide = width >= WITH_CARDS;
    const node = base(width, height, last ? COLORS.teal : null, () => actions.open(deck.id));
    // its colors as a band along the bottom
    const band = new Graphics(), part = (width - 32) / Math.max(1, planets.length);
    planets.forEach((id, i) => band.roundRect(16 + i * part, height - 13, part - (planets.length > 1 ? 4 : 0), 5, 2.5).fill(PLANETS[id].color));
    node.addChild(band);
    let x = 18;
    if (wide) {
      const best = [...new Set(deck.cards)].sort((a, b) => RARITIES.indexOf(CARDS[a].rarity) - RARITIES.indexOf(CARDS[b].rarity) || CARDS[b].cost - CARDS[a].cost).slice(0, 3);
      const scale = Math.min(0.34, (height - 60) / CARD_HEIGHT), step = CARD_WIDTH * scale * 0.34;
      const from = 20 + (CARD_WIDTH * scale) / 2;
      for (const i of best.map((_, i) => i).reverse()) {
        const sprite = art.view();
        sprite.scale.set(scale);
        sprite.position.set(from + i * step, height / 2 - 6 + i * 5);
        sprite.rotation = (i - 1) * 0.09;
        sprite.visible = false;
        node.addChild(sprite);
        waiting.push({ sprite, card: best[i], copy: bestCopy(profile, best[i]) });
      }
      x = 40 + CARD_WIDTH * scale + step * 2;
    }
    const room = width - x - 14;
    const fit = (text: ReturnType<typeof label>, y: number) => { text.position.set(x, y); text.scale.set(Math.min(1, room / text.width)); node.addChild(text); };
    fit(label(deck.name, 23, { fontWeight: "900" }), 14);
    const size = Math.min(14, height * 0.075), top = 58;
    const dots = new Graphics({ x, y: top });
    node.addChild(dots);
    planets.forEach((id, i) => {
      const y = i * (size * 2 + 9) + size;
      drawPlanet(dots, id, size + 4, y, size, 2);
      const name = label(PLANETS[id].name, 17, { fontWeight: "800", fill: PLANETS[id].color });
      name.anchor.set(0, 0.5);
      name.position.set(x + size * 2 + 16, top + y);
      node.addChild(name);
    });
    if (!planets.length) { fit(label(deck.cards.length ? "Café only" : "Empty", 17, { fill: COLORS.muted }), top); }
    const count = label(`${deck.cards.length} / ${DECK_MAX}`, 24, { fontWeight: "900", fill: ready ? COLORS.text : COLORS.danger });
    const note = label(ready ? (last ? "Used last" : "Ready to play") : deck.cards.length < DECK_MIN ? `Needs ${DECK_MIN - deck.cards.length} more` : "Can't be played", 15, { fill: ready ? (last ? COLORS.teal : COLORS.muted) : COLORS.danger });
    fit(count, height - 78);
    fit(note, height - 44);
    return node;
  }

  function newTile(width: number, height: number): Container {
    const node = base(width, height, null, actions.create);
    const text = label("Create new deck", 19, { fontWeight: "800", fill: COLORS.lamp });
    text.anchor.set(0.5);
    text.position.set(width / 2, height / 2 + 42);
    text.scale.set(Math.min(1, (width - 24) / text.width));
    node.addChild(new Graphics({ x: width / 2, y: height / 2 - 14 }).circle(0, 0, 30).fill(COLORS.hover).stroke({ width: 2, color: COLORS.lamp })
      .moveTo(-13, 0).lineTo(13, 0).moveTo(0, -13).lineTo(0, 13).stroke({ width: 5, color: COLORS.lamp, cap: "round" }), text);
    return node;
  }

  return {
    root,
    /** Fills this area. Every place has the same size, however many decks there are. */
    show(profile: Profile, x: number, y: number, width: number, height: number, columns: number) {
      root.position.set(x, y);
      const key = JSON.stringify([profile.decks, profile.current, width, height, columns]);
      if (key === shown) { return; }
      shown = key;
      waiting = [];
      for (const child of root.removeChildren()) { child.destroy({ children: true }); }
      const gap = 16, rows = Math.ceil(MAX_DECKS / columns);
      const w = (width - gap * (columns - 1)) / columns, h = Math.min(260, (height - gap * (rows - 1)) / rows);
      const ready = playable(profile);
      const tiles = profile.decks.map((deck) => deckTile(deck, profile, w, h, ready.includes(deck), deck.id === profile.current));
      if (tiles.length < MAX_DECKS) { tiles.push(newTile(w, h)); }
      tiles.forEach((node, i) => { node.position.set((i % columns) * (w + gap), Math.floor(i / columns) * (h + gap)); root.addChild(node); });
    },
    tick() {
      let drawn = false;
      waiting = waiting.filter(({ sprite, card, copy }) => {
        if (drawn && !art.has(card)) { return true; }
        drawn ||= !art.has(card);
        sprite.show(card, copy);
        sprite.visible = true;
        return false;
      });
    },
  };
}
