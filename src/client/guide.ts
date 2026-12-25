import { Container, Graphics, Rectangle } from "pixi.js";
import { START_COINS, BOOSTER_PRICE, STEPS, type OwnProfile, type Step } from "../shared/collection.js";
import { audio } from "./sound.js";
import { COLORS, frame, label } from "./theme.js";
import { Button, type Tooltip } from "./widgets.js";

const NAMES: Record<Step, [name: string, about: string]> = {
  lesson: ["Learn to play", "A short round with Barista Bot, who explains as you go. It takes about 2 minutes, and you can stop at any time."],
  starter: ["Get your starter deck", "20 cards of the two planets you like best, for free. The cashier has them."],
  match: ["Play a match", "Against whoever sits down with you, or a bot. Every match brings coins and a stamp, won or lost."],
  booster: ["Open a booster", `New cards from the cashier. You start with ${START_COINS} coins, and a booster costs ${BOOSTER_PRICE}.`],
  deck: ["Build a deck", "Put your new cards in one, or start another. A deck has 20 to 25 cards of up to two planets, and you can have 6."],
  grade: ["Have a card graded", "The owl on the left tells how well a card is kept. With a high grade it's worth much more."],
  tactics: ["Take the advanced lessons", "Five situations at the table with the exclamation mark, each won by one good idea. Best once you've played a few matches."],
  coffee: ["Get a free coffee", "The machine is left of the cashier. It does nothing for your matches, but it's hot."],
};
const WIDTH = 264, ROW = 33, TOP = 44;

/** The café's first steps as a small list. Each leads to its place, and the list can be put away and taken out again. */
export function createGuide(tooltip: Tooltip, actions: { go(step: Step): void; hide(hidden: boolean): void }) {
  const root = new Container({ visible: false });
  const list = new Container({ eventMode: "static" });
  list.on("pointerdown", (e) => e.stopPropagation());
  const back = new Graphics();
  const title = label("First steps", 20, { fontWeight: "900", fill: COLORS.lamp });
  title.position.set(16, 9);
  const close = new Button("", 34, 30, "quiet", () => { reopened = false; tooltip.hide(); actions.hide(true); });
  close.addChild(new Graphics().moveTo(12, 10).lineTo(22, 20).moveTo(22, 10).lineTo(12, 20).stroke({ width: 2.5, color: COLORS.text, cap: "round" }));
  close.position.set(WIDTH - 42, 8);
  close.hitArea = new Rectangle(-10, -10, 54, 48);
  const open = new Button("?", 46, 46, "quiet", () => { reopened = true; tooltip.hide(); actions.hide(false); });
  tooltip.attach(open, () => ({ title: "First steps", text: "What there is to do in the café, and where." }));
  list.addChild(back, title, close);
  root.addChild(list, open);
  /** Taken out again: then it stays, even with everything done. */
  let reopened = false;
  let done: Step[] = [], hidden = true, narrow = false;

  const rows = STEPS.map((step) => {
    const row = new Container({ cursor: "pointer" });
    const light = new Graphics(), mark = new Graphics({ x: 28, y: ROW / 2 });
    const text = label(NAMES[step][0], 17);
    text.anchor.set(0, 0.5);
    text.position.set(46, ROW / 2);
    row.addChild(light, mark, text);
    row.hitArea = new Rectangle(8, 0, WIDTH - 16, ROW);
    tooltip.attach(row, () => ({ title: NAMES[step][0], text: NAMES[step][1] }));
    let hovered = false;
    const draw = () => {
      const ticked = done.includes(step), next = step === upNext();
      light.clear();
      if (hovered || next) { light.roundRect(8, 1, WIDTH - 16, ROW - 2, 9).fill({ color: next ? COLORS.lamp : COLORS.hover, alpha: hovered ? (next ? 0.3 : 1) : 0.16 }); }
      mark.clear().circle(0, 0, 9).stroke({ width: 2, color: ticked ? COLORS.teal : next ? COLORS.lamp : COLORS.line });
      if (ticked) { mark.moveTo(-4.5, 0).lineTo(-1, 4).lineTo(5, -4).stroke({ width: 2.5, color: COLORS.teal, cap: "round", join: "round" }); }
      text.style.fill = ticked ? COLORS.muted : COLORS.text;
    };
    row.on("pointerover", () => { hovered = true; draw(); audio.play("hover"); });
    row.on("pointerout", () => { hovered = false; draw(); });
    row.on("pointertap", () => { audio.play("click"); tooltip.hide(); actions.go(step); });
    list.addChild(row);
    return { step, row, draw };
  });
  const upNext = () => STEPS.find((step) => !done.includes(step));

  let height = 0;
  function redraw() {
    const shown = !hidden && (reopened || upNext() !== undefined);
    list.visible = shown;
    open.visible = !shown;
    // phones only have room for the next one
    const visible = rows.filter(({ step }) => !narrow || upNext() === undefined || step === upNext());
    for (const { row, draw } of rows) { row.visible = false; draw(); }
    visible.forEach(({ row }, i) => { row.visible = true; row.y = TOP + i * ROW; });
    height = TOP + visible.length * ROW + 10;
    frame(back.clear(), 0, 0, WIDTH, height, 20, { alpha: 0.9 });
  }
  redraw();

  return {
    root,
    set({ guide }: OwnProfile) { done = guide.done; hidden = guide.hidden; redraw(); },
    /** Hasn't taken the lesson, and may still want to. */
    fresh: () => !hidden && !done.includes("lesson"),
    /** `right` and `bottom` are where its corner goes; on upright phones it hangs from `top` instead. `narrow` only shows the next step. */
    place(area: { width: number; right: number; bottom: number; top: number | null; zoom: number; narrow: boolean }) {
      root.scale.set(area.zoom);
      if (narrow !== area.narrow) { narrow = area.narrow; redraw(); }
      list.position.set(area.top !== null ? (area.width - WIDTH) / 2 : area.right - WIDTH, area.top ?? area.bottom - height);
      open.position.set(area.right - 46, area.top ?? area.bottom - 46);
    },
  };
}
