import { Container, Graphics, type Point } from "pixi.js";
import { readLook } from "../shared/grading.js";
import { CARD_HEIGHT, CARD_WIDTH, type CardArt } from "./cardArt.js";
import { COLORS, label } from "./theme.js";
import { caseFit } from "./wear.js";

const SCALE = 0.7;
const WIDTH = CARD_WIDTH * SCALE, HEIGHT = CARD_HEIGHT * SCALE;
/** How much of an older card shows above the next one. */
const STEP = 40;
const MOST = 3;
/** Seconds a card stays, enough to read it. */
const LIFE = 3.5;
/** Space for the line that says why the card is shown. */
const CAPTION = 34;

/** Where on the table a card did something. `last` is where that was, in case it's gone by now. */
export interface Spot { monster?: number; moon?: number; last: Point | null; }
export interface Played { card: string; look?: string; caption: string; color: number; spot: Spot | null; }
interface Entry extends Played { root: Container; life: number; age: number; }

/** The cards behind what just happened on the table, at the left, the latest in front. */
export function createPlayedCards(art: CardArt) {
  const root = new Container({ eventMode: "none" });
  const why = label("", 20, { fontWeight: "900", stroke: { color: COLORS.space, width: 7 } });
  why.anchor.set(0.5, 1);
  const stack = new Container();
  root.addChild(stack, why);
  let entries: Entry[] = [];
  let onRight = false;
  const drop = (entry: Entry) => {
    entries = entries.filter((e) => e !== entry);
    entry.root.destroy({ children: true });
  };

  return {
    root,
    show(played: Played) {
      const card = new Container({ x: -WIDTH * 1.5 });
      const copy = readLook(played.look), face = art.view(played.card, copy);
      face.scale.set(SCALE * caseFit(copy));
      card.addChild(new Graphics().roundRect(-WIDTH / 2 - 6, -HEIGHT / 2 - 6, WIDTH + 12, HEIGHT + 12, 22).fill(played.color), face);
      stack.addChild(card);
      entries.push({ ...played, root: card, life: LIFE, age: 0 });
      if (entries.length > MOST) { drop(entries[0]); }
    },
    clear() { for (const entry of entries) { drop(entry); } },
    /** The card in front, how visible it is, and the middle of its edge towards the table. */
    front() {
      const entry = entries.at(-1);
      return entry && { spot: entry.spot, color: entry.color, alpha: entry.root.alpha, x: root.x + entry.root.x + (WIDTH / 2 + 6) * (onRight ? -1 : 1), y: root.y + entry.root.y };
    },
    /** `fight` is the moon of a showdown, which has to stay in view, or -1. `panelBottom` is the lower edge of the showdown panel, 0 without one.
     * `chat` is the area of the chat: the cards stay above it if they fit, and beside it while someone `writes`. */
    tick(dt: number, { width, height }: { width: number; height: number }, panelBottom: number, fight: number, chat: { top: number; right: number; writes: boolean }) {
      for (const entry of entries) {
        entry.life -= dt;
        entry.age += dt;
        if (entry.life <= 0) { drop(entry); }
      }
      const tall = CAPTION + (entries.length - 1) * STEP + HEIGHT;
      const below = !chat.writes && panelBottom + 12 + tall < height - 116;
      // an upright phone has the room under the table
      const tallPhone = width < 960;
      const top = tallPhone ? Math.max(118, (chat.writes ? height - 352 : chat.top) - tall - 14) : panelBottom === 0 ? Math.max(118, Math.min(height * 0.46 - tall / 2, chat.top - tall - 14)) : below ? panelBottom + 12 : 118;
      const beside = !tallPhone && (chat.writes || (panelBottom > 0 && !below));
      onRight = beside && fight === 0;
      root.position.set(onRight ? width - 330 : beside ? Math.max(360, chat.writes ? chat.right + WIDTH / 2 + 18 : 0) : 124, top);
      const ease = 1 - Math.exp(-12 * dt);
      entries.forEach((entry, i) => {
        const y = CAPTION + i * STEP + HEIGHT / 2;
        entry.root.y = entry.age <= dt ? y : entry.root.y + (y - entry.root.y) * ease;
        entry.root.x -= entry.root.x * ease;
        entry.root.alpha = Math.min(1, entry.life * 3);
      });
      const latest = entries.at(-1);
      root.visible = latest !== undefined;
      why.visible = latest !== undefined;
      if (!latest) { return; }
      why.text = latest.caption;
      why.style.fill = latest.color;
      why.scale.set(Math.min(1, (WIDTH + 12) / (why.width / why.scale.x)));
      why.position.set(0, CAPTION - 9);
      why.alpha = latest.root.alpha;
    },
  };
}
