import { Container, Graphics, Sprite, type Point, type Texture } from "pixi.js";
import { cardBack } from "./booster.js";
import { CARD_HEIGHT, CARD_WIDTH, type CardArt } from "./cardArt.js";
import { COLORS, label, sideColor } from "./theme.js";

/** How large a card is, how far apart they are at most, and how wide they all are together. */
const SCALE = 0.225, STEP = 25, WIDE = 168;
/** Seconds between two cards that are drawn at once, and until one that's played is gone. */
const GAP = 0.13, LEAVE = 0.45;

interface Held { node: Container; back: Sprite; wait: number; age: number; }

/** What the enemy holds, as you'd see it across a table: the backs of their cards, fanned out, and how many. */
export function createEnemyHand(art: CardArt) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = new Container({ eventMode: "none", visible: false }), fan = new Container();
  const badge = new Container(), count = label("", 19, { fontWeight: "900" });
  count.anchor.set(0.5);
  badge.addChild(new Graphics().circle(0, 0, 17).fill(COLORS.panel).circle(0, 0, 17).stroke({ width: 2.5, color: sideColor(false) }), count);
  root.addChild(fan, badge);
  let picture: Texture | null = null, cards: Held[] = [], leaving: (Held & { from: { x: number; y: number }; to: Point | null })[] = [];
  let time = 0, pop = 0, first = true;

  return {
    root,
    /** `drawn` is where their deck is and `played` where their cards go, in the interface's units. */
    set(amount: number, drawn: Point | null, played: Point | null) {
      picture ??= art.photo(cardBack(sideColor(false)), CARD_WIDTH, CARD_HEIGHT, 1);
      if (amount === cards.length) { first = false; return; }
      for (let i = 0; cards.length < amount; i++) {
        const back = new Sprite({ texture: picture, anchor: 0.5, scale: SCALE }), node = new Container();
        node.addChild(back);
        fan.addChild(node);
        // those they start with are just there
        if (drawn && !first && !calm) { node.position.copyFrom(root.toLocal(drawn, root.parent)); }
        cards.push({ node, back, wait: first ? 0 : i * GAP, age: first ? 9 : 0 });
      }
      while (cards.length > amount) {
        // from the middle, as if they had picked it
        const [gone] = cards.splice(Math.floor(cards.length / 2), 1);
        leaving.push({ ...gone, age: 0, from: { x: gone.node.x, y: gone.node.y }, to: played && root.toLocal(played, root.parent) });
      }
      first = false;
      pop = 1;
      count.text = String(amount);
    },
    clear() {
      for (const { node } of [...cards, ...leaving]) { node.destroy({ children: true }); }
      cards = [];
      leaving = [];
      count.text = "0";
      first = true;
    },
    tick(dt: number) {
      if (!root.visible) { return; }
      time += dt;
      pop = Math.max(0, pop - dt * 3);
      const step = Math.min(STEP, (WIDE - CARD_WIDTH * SCALE) / Math.max(1, cards.length - 1)), ease = 1 - Math.exp(-10 * dt);
      cards.forEach((card, i) => {
        const { node } = card, off = i - (cards.length - 1) / 2;
        if ((card.wait -= dt) > 0) { node.visible = false; return; }
        node.visible = true;
        // held from above, so the fan opens downward
        const x = off * step, y = -(Math.abs(off) ** 1.6) * 1.1 + (calm ? 0 : Math.sin(time * 1.4 + i * 0.7) * 1.2), turn = -off * Math.min(0.075, 0.5 / Math.max(1, cards.length));
        const slide = card.age > 5 ? 1 : ease;
        node.x += (x - node.x) * slide;
        node.y += (y - node.y) * slide;
        node.rotation += (turn - node.rotation) * slide;
        card.age += dt;
        if (card.age > 5 && card.age < 9) { card.age = 1; }
        fan.setChildIndex(node, Math.min(i, fan.children.length - 1));
      });
      leaving = leaving.filter((card) => {
        card.age += dt;
        const way = Math.min(1, card.age / LEAVE), fast = way * way;
        if (way >= 1) { card.node.destroy({ children: true }); return false; }
        const to = card.to ?? { x: card.from.x, y: card.from.y + 90 };
        if (!calm) { card.node.position.set(card.from.x + (to.x - card.from.x) * fast, card.from.y + (to.y - card.from.y) * fast); card.node.scale.set(1 + Math.sin(way * Math.PI) * 0.5); }
        card.node.alpha = 1 - way ** 3;
        return true;
      });
      badge.position.set(Math.max(0, cards.length - 1) / 2 * step + CARD_WIDTH * SCALE / 2 + 4, CARD_HEIGHT * SCALE / 2 - 10);
      badge.scale.set(1 + (calm ? 0 : Math.sin(pop * Math.PI) * 0.3));
    },
  };
}
