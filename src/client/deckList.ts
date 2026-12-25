import { Container, Graphics, type Point, type Text } from "pixi.js";
import { PLANETS, type Card } from "../shared/cards.js";
import { audio } from "./sound.js";
import { COLORS, label } from "./theme.js";

/** A card in the deck: how many of it are in, whether another one could be, and what to say about its copies. */
export interface Line { card: Card; used: number; more: boolean; note: string; }

/** The cards of the deck being built, a row for each. It scrolls when there are more than fit. */
export function createDeckList(actions: { read(card: Card): void; change(card: Card, by: 1 | -1): void }) {
  const root = new Container();
  const window = new Graphics(), content = new Container(), bar = new Graphics();
  const empty = label("", 16, { fill: COLORS.muted, align: "center", wordWrap: true, lineHeight: 22 });
  empty.anchor.set(0.5);
  content.mask = window;
  root.addChild(window, content, bar, empty);
  let area = { width: 0, height: 0, row: 30 }, offset = 0, total = 0, chosen = "", shown: Line[] = [];
  const rows = new Map<string, ReturnType<typeof createRow>>();

  function sign(by: 1 | -1, press: () => void) {
    const g = new Graphics({ eventMode: "static" });
    let on = true, hovered = false, size = 0;
    const draw = () => {
      g.clear().roundRect(0, 0, size, size, size * 0.28).fill(hovered && on ? COLORS.hover : COLORS.panel).stroke({ width: 1.5, color: hovered && on ? COLORS.lamp : COLORS.line });
      const c = size / 2, r = size * 0.2;
      g.moveTo(c - r, c).lineTo(c + r, c);
      if (by > 0) { g.moveTo(c, c - r).lineTo(c, c + r); }
      g.stroke({ width: 2.5, color: COLORS.text, cap: "round" });
      g.alpha = on ? 1 : 0.35;
    };
    g.on("pointerover", () => { hovered = true; draw(); });
    g.on("pointerout", () => { hovered = false; draw(); });
    g.on("pointertap", () => { audio.play(on ? "click" : "error"); press(); });
    return { g, set(next: boolean, pixels: number) { if (on === next && size === pixels) { return; } on = next; size = pixels; draw(); } };
  }

  function createRow(card: Card) {
    const node = new Container({ eventMode: "static", cursor: "pointer" });
    const back = new Graphics(), color = card.planet ? PLANETS[card.planet].color : COLORS.muted;
    const cost = label(card.type === "energy" ? "" : String(card.cost), 15, { fontWeight: "900" });
    const name = label(card.name, 16, { fontWeight: "800" }), count = label("", 16, { fontWeight: "900" }), note = label("", 12, { fill: COLORS.muted });
    cost.anchor.set(0.5);
    count.anchor.set(0.5);
    name.anchor.set(0, 0.5);
    note.anchor.set(0, 0.5);
    const less = sign(-1, () => actions.change(card, -1)), more = sign(1, () => actions.change(card, 1));
    node.addChild(back, cost, name, note, less.g, count, more.g);
    node.on("pointerover", () => actions.read(card));
    node.on("pointertap", () => actions.read(card));
    content.addChild(node);
    let drawn = "";
    return {
      node,
      set(line: Line, y: number) {
        const { width, row } = area, lit = chosen === card.id, h = row - 4, button = Math.min(h - 4, 38);
        node.y = y;
        count.text = String(line.used);
        note.text = line.note;
        less.set(line.used > 0, button);
        more.set(line.more, button);
        const key = [width, row, lit, line.note !== ""].join();
        if (key === drawn) { return; }
        drawn = key;
        back.clear().roundRect(0, 0, width, h, 8).fill({ color: lit ? COLORS.hover : COLORS.inset, alpha: 0.95 }).roundRect(0, 0, 5, h, 2.5).fill(color).circle(24, h / 2, Math.min(12, h / 2 - 2)).fill(COLORS.panel);
        if (lit) { back.roundRect(0, 0, width, h, 8).stroke({ width: 1.5, color: COLORS.lamp }); }
        cost.position.set(24, h / 2);
        more.g.position.set(width - button - 3, (h - button) / 2);
        count.position.set(width - button - 17, h / 2);
        less.g.position.set(width - button * 2 - 31, (h - button) / 2);
        const room = less.g.x - 48;
        name.position.set(42, line.note ? h * 0.34 : h / 2);
        note.position.set(42, h * 0.78);
        for (const text of [name, note] as Text[]) { text.scale.set(1); text.scale.set(Math.min(1, room / text.width)); }
      },
    };
  }

  function slide() {
    offset = Math.max(0, Math.min(total - area.height, offset));
    content.y = -offset;
    bar.clear();
    if (total <= area.height) { return; }
    const tall = Math.max(24, (area.height * area.height) / total);
    bar.roundRect(area.width + 4, ((area.height - tall) * offset) / (total - area.height), 4, tall, 2).fill(COLORS.line);
  }

  function fill() {
    if (!area.width) { return; } // it has no place yet
    shown.forEach((line, i) => rows.get(line.card.id).set(line, i * area.row));
    total = shown.length * area.row;
    slide();
  }

  return {
    root,
    /** `row` is how tall each one is. */
    place(x: number, y: number, width: number, height: number, row: number) {
      root.position.set(x, y);
      area = { width: width - 8, height, row };
      window.clear().rect(-2, 0, width, height).fill(0xffffff);
      empty.style.wordWrapWidth = width - 40;
      empty.position.set(width / 2, height / 2);
      fill();
    },
    show(lines: Line[], selected: string, whenEmpty: string) {
      chosen = selected;
      for (const [id, { node }] of rows) { if (!lines.some(({ card }) => card.id === id)) { node.destroy({ children: true }); rows.delete(id); } }
      for (const { card } of lines) { if (!rows.has(card.id)) { rows.set(card.id, createRow(card)); } }
      shown = lines;
      empty.text = lines.length ? "" : whenEmpty;
      fill();
    },
    top() { offset = 0; slide(); },
    scroll(by: number) { offset += by; slide(); },
    has(at: Point | { x: number; y: number }) {
      if (!root.visible) { return false; }
      const { x, y } = root.toLocal(at);
      return x >= 0 && x <= area.width + 8 && y >= 0 && y <= area.height;
    },
  };
}
