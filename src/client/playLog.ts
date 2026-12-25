import { Container, Graphics, Rectangle, Sprite } from "pixi.js";
import type { PlayState } from "../rooms/schema/CafeState.js";
import { CARDS } from "../shared/cards.js";
import { readLook } from "../shared/grading.js";
import { CARD_HEIGHT, CARD_WIDTH, type CardArt } from "./cardArt.js";
import { COLORS, label, sideColor } from "./theme.js";
import { caseFit } from "./wear.js";

const ROW = { width: 184, height: 27, gap: 4 };
/** How large the card is that you read. */
const BIG = 0.78;

interface Row { node: Container; play: PlayState; key: string; y: number; age: number; }

/** The cards played in this match, the latest on top: a small picture and the name, in the color of who played it. Point at one, or tap it, to read it. */
export function createPlayLog(art: CardArt) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = new Container({ visible: false }), list = new Container();
  const reader = new Container({ visible: false, eventMode: "none" }), face = art.view(), rim = new Graphics();
  const note = label("", 18, { fontWeight: "800", align: "center", stroke: { color: COLORS.space, width: 6 }, wordWrap: true, wordWrapWidth: 270 });
  note.anchor.set(0.5, 0);
  reader.addChild(rim, face, note);
  root.addChild(list);
  let rows: Row[] = [], shown = 0, most = 6, reading: Row | null = null;
  let seat = 0, names: string[] = ["", ""], watching = false;
  let place = { x: 0, y: 0, zoom: 1, width: 1280, height: 720 };

  function draw(play: PlayState): Container {
    const card = CARDS[play.card], color = sideColor(play.seat === seat), h = ROW.height;
    const node = new Container({ eventMode: "static", cursor: "pointer" });
    const name = label(card.name, 14, { fontWeight: "800", fill: play.lost ? COLORS.muted : COLORS.text });
    name.anchor.set(1, 0.5);
    name.scale.set(Math.min(1, (ROW.width - h - 26) / name.width));
    const width = name.width + h + 26, back = new Graphics();
    back.roundRect(-width, 0, width, h, h / 2).fill({ color: COLORS.panel, alpha: 0.88 }).roundRect(-width, 0, width, h, h / 2).stroke({ width: 1.5, color, alpha: 0.75 });
    // a round look at what stands in its window
    const r = h / 2 - 1.5, mask = new Graphics().circle(0, 0, r).fill(0xffffff), view = new Container({ x: -h / 2, y: h / 2 });
    const picture = art.window(play.card, r * 2);
    picture.mask = mask;
    view.addChild(new Graphics().circle(0, 0, r).fill(COLORS.inset), picture, mask, new Graphics().circle(0, 0, r).stroke({ width: 2, color }));
    name.position.set(-h - 6, h / 2);
    node.addChild(back, name, view);
    // a small arrow for an Action, which is something a monster on the table does
    if (play.action) { node.addChild(new Graphics({ x: -width + 13, y: h / 2 }).poly([-3, -5, 4, 0, -3, 5]).fill(COLORS.lamp)); } else { node.addChild(new Graphics({ x: -width + 13, y: h / 2 }).roundRect(-3, -4.5, 6.5, 9, 1.5).fill(color)); }
    if (play.lost) { node.addChild(new Graphics().moveTo(-h - 6 - name.width, h / 2 + 1).lineTo(-h - 6, h / 2 + 1).stroke({ width: 1.5, color: COLORS.muted })); }
    node.hitArea = new Rectangle(-ROW.width, -ROW.gap / 2, ROW.width, h + ROW.gap);
    return node;
  }
  function read(row: Row | null) {
    reading = row;
    reader.visible = row !== null;
    if (!row) { return; }
    const { play } = row, copy = readLook(play.look), color = sideColor(play.seat === seat), w = CARD_WIDTH * BIG, h = CARD_HEIGHT * BIG;
    face.show(play.card, copy);
    face.scale.set(BIG * caseFit(copy));
    rim.clear().roundRect(-w / 2 - 6, -h / 2 - 6, w + 12, h + 12, 24).fill(color);
    const who = play.seat === seat && !watching ? "You" : names[play.seat];
    note.text = `${who}, round ${play.round}${play.action ? "\nused its Action" : ""}${play.onto ? `${play.action ? " on" : "\non"} ${CARDS[play.onto].name}` : ""}${play.lost ? "\nIts target was gone" : ""}`;
    note.position.set(0, h / 2 + 12);
    placeReader();
  }
  function placeReader() {
    if (!reading) { return; }
    const { x, y, zoom, width, height } = place, half = (CARD_WIDTH * BIG * zoom) / 2 + 8, tall = (CARD_HEIGHT * BIG * zoom) / 2 + 8;
    reader.scale.set(zoom);
    reader.position.set(Math.max(half + 8, Math.min(width - half - 8, x - ROW.width * zoom - half - 14)), Math.max(tall + 8, Math.min(height - tall - 90 * zoom, y + reading.y * zoom + tall - 30)));
  }
  function add(play: PlayState, fresh: boolean) {
    const row: Row = { node: draw(play), play, key: `${play.lost}`, y: 0, age: fresh ? 0 : 9 };
    row.node.on("pointerover", (e) => { if (e.pointerType !== "touch") { read(row); } });
    row.node.on("pointerout", (e) => { if (e.pointerType !== "touch" && reading === row) { read(null); } });
    row.node.on("pointertap", (e) => { if (e.pointerType === "touch") { read(reading === row ? null : row); } });
    row.node.on("pointerdown", (e) => e.stopPropagation());
    list.addChild(row.node);
    rows.unshift(row);
  }
  function drop(row: Row) {
    if (reading === row) { read(null); }
    row.node.destroy({ children: true });
  }
  function clear() { for (const row of rows) { drop(row); } rows = []; shown = 0; }

  return {
    root,
    /** Goes above the rest of the interface. */
    reader,
    /** Everything that was played, the latest last. */
    set(plays: PlayState[], bottom: number, players: string[], watched: boolean) {
      names = players;
      watching = watched;
      if (plays.length < shown || bottom !== seat) { clear(); }
      seat = bottom;
      const known = shown > 0 || plays.length < 2;
      for (const play of plays.slice(Math.max(shown, plays.length - 12))) { if (CARDS[play.card]) { add(play, known); } }
      shown = plays.length;
      while (rows.length > 12) { drop(rows.pop()); }
      for (const row of rows) {
        if (row.key === `${row.play.lost}`) { continue; }
        const { node } = row, made = draw(row.play);
        row.key = `${row.play.lost}`;
        node.removeChildren().forEach((child) => child.destroy({ children: true }));
        node.addChild(...made.removeChildren());
        made.destroy();
      }
    },
    /** Its top right corner, and how much height there is. */
    layout(x: number, y: number, high: number, zoom: number, width: number, height: number) {
      place = { x, y, zoom, width, height };
      root.position.set(x, y);
      root.scale.set(zoom);
      most = Math.max(3, Math.min(8, Math.floor(high / zoom / (ROW.height + ROW.gap))));
      placeReader();
    },
    clear,
    /** A tap anywhere else puts the card away. */
    close() { if (reading) { read(null); } },
    tick(dt: number) {
      const ease = 1 - Math.exp(-14 * dt);
      rows.forEach((row, i) => {
        const { node } = row, y = i * (ROW.height + ROW.gap);
        const fresh = row.age === 0;
        row.age += dt;
        row.y = fresh || calm ? y : row.y + (y - row.y) * ease;
        node.visible = i < most;
        const come = calm ? 1 : Math.min(1, row.age / 0.28);
        node.position.set((1 - come) ** 2 * 60, row.y);
        node.alpha = come * (reading === row ? 1 : Math.max(0.5, 1 - i * 0.09));
      });
    },
  };
}
