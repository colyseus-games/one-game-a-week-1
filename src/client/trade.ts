import { Container, Graphics, Rectangle } from "pixi.js";
import { CARDS, PLANETS, PLANET_IDS } from "../shared/cards.js";
import { copiesIn, freshProfile, isEnergy, isLent, sellable, type OwnProfile } from "../shared/collection.js";
import { gradeName, type Copy } from "../shared/grading.js";
import { TRADE_ASK_SECONDS, TRADE_MAX, TRADE_PAUSE_MS, type Offered, type TradeCard, type TradeEnd, type TradeView } from "../shared/trading.js";
import { CARD_HEIGHT, CARD_WIDTH, type CardArt, type CardView } from "./cardArt.js";
import { drawPlanet } from "./menu.js";
import { shapeOf, touchZoom } from "./screen.js";
import { audio } from "./sound.js";
import { createSparks } from "./sparks.js";
import { COLORS, frame, label, sideColor } from "./theme.js";
import { caseFit, gradeColor } from "./wear.js";
import { Button, tile } from "./widgets.js";

const RARITIES = ["super", "rare", "uncommon", "common"];
/** A finger resting this long on a card reads it instead of putting it in. */
const HOLD_SECONDS = 0.35;
/** Seconds for the cards to change sides once both agreed. */
const SWAP_SECONDS = 1.1;
type Filter = (typeof PLANET_IDS)[number] | "other" | null;
interface Box { x: number; y: number; width: number; height: number; }
/** A card in one of the offers or among those you could put in. It glides to its place. */
interface Piece { key: string; node: Container; face: CardView; x: number; y: number; scale: number; fresh: boolean; }

const keyOf = (card: string, id: number) => `${card}/${id}`;
const ease = (x: number) => { const t = Math.max(0, Math.min(1, x)); return t * t * (3 - 2 * t); };

/**
 * Trading cards with another guest: what each side puts in at the right, and your cards to choose from at the left
 * (on phones below). A tap puts a card in or takes it back. Everything shown is what the server last said, so both see
 * the same, and it's the server that swaps the cards.
 */
export function createTrade(art: CardArt, actions: { offer(cards: Offered[]): void; ready(rev: number, ready: boolean): void; leave(): void }) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = new Container({ visible: false, eventMode: "static" });
  root.on("pointerdown", (e) => e.stopPropagation());
  const dim = new Graphics(), back = new Graphics(), shelf = new Graphics();
  const title = label("", 28, { fontWeight: "900" });
  const leave = new Button("Leave", 110, 44, "quiet", () => { if (ended) { close(); } else { actions.leave(); } });
  const accept = new Button("", 320, 64, "primary", press);
  const status = label("", 17, { fill: COLORS.muted, fontWeight: "700", align: "center" });
  status.anchor.set(0.5);
  const heads = [0, 1].map((i) => label("", 19, { fontWeight: "800", fill: sideColor(i === 1) }));
  const signs = [0, 1].map(() => { const text = label("", 17, { fontWeight: "900" }); text.anchor.set(1, 0); return text; });
  const hints = [0, 1].map(() => { const text = label("", 17, { fill: COLORS.muted, align: "center", wordWrap: true, wordWrapWidth: 320 }); text.anchor.set(0.5); return text; });
  const empty = label("", 18, { fill: COLORS.muted, align: "center", wordWrap: true, wordWrapWidth: 360 });
  empty.anchor.set(0.5);
  const cards = new Container();
  const sparks = createSparks(calm);
  const big = new Container({ visible: false, eventMode: "none" }), bigCard = art.view();
  const bigNote = label("", 18, { fontWeight: "800", align: "center", stroke: { color: COLORS.space, width: 6 } });
  bigNote.anchor.set(0.5, 0);
  big.addChild(bigCard, bigNote);

  // --- which of your cards are shown ---
  let filter: Filter = null, sheet = 0, pages = 1;
  const chips = ([null, ...PLANET_IDS, "other"] as Filter[]).map((id) => {
    const node = new Container({ eventMode: "static", cursor: "pointer" }), box = new Graphics(), picture = new Graphics();
    node.addChild(box, picture);
    let hovered = false;
    if (id === null) { for (const [x, y] of [[-9, -9], [1, -9], [-9, 1], [1, 1]]) { picture.roundRect(x, y, 8, 8, 2).fill(COLORS.lamp); } }
    else if (id === "other") { picture.circle(7, 1, 5).stroke({ width: 3, color: COLORS.text }).roundRect(-9, -7, 16, 16, 4).fill(COLORS.text).ellipse(-1, -5, 6, 2).fill(0x4a2a1c); }
    else { drawPlanet(picture, id, 0, 0, 10, 1.5); }
    const redraw = (w = node.hitArea ? (node.hitArea as Rectangle).width : 48, h = 40) => {
      node.hitArea = new Rectangle(0, 0, w, h);
      tile(box.clear(), 0, 0, w, h, 12, filter === id ? (id === null || id === "other" ? COLORS.lamp : PLANETS[id].color) : null, hovered);
      picture.position.set(w / 2, h / 2);
    };
    node.on("pointerover", () => { hovered = true; redraw(); });
    node.on("pointerout", () => { hovered = false; redraw(); });
    node.on("pointertap", () => { audio.play("click"); filter = id; sheet = 0; arrange(); });
    return { node, redraw };
  });
  const previous = new Button("‹", 52, 40, "quiet", () => turnPage(-1)), next = new Button("›", 52, 40, "quiet", () => turnPage(1));
  const pageText = label("", 16, { fill: COLORS.muted });
  pageText.anchor.set(0.5);
  root.addChild(dim, back, title, leave, shelf, ...chips.map(({ node }) => node), previous, next, pageText, empty, ...heads, ...signs, ...hints, status, accept, cards, sparks.root, big);

  let view: TradeView | null = null, ended: TradeEnd | null = null;
  let profile: OwnProfile = { ...freshProfile(), account: null, discord: null };
  /** What you put in, before the server has answered. */
  let mine: Offered[] = [];
  /** Since the offers last changed, and since the cards changed hands. */
  let quiet = 0, since = 0, popped = false;
  let size = { width: 1280, height: 720 }, pixels = 1, zoom = 1, tall = false;
  let boxes: [Box, Box] = [{ x: 0, y: 0, width: 1, height: 1 }, { x: 0, y: 0, width: 1, height: 1 }], grid: Box = { x: 0, y: 0, width: 1, height: 1 };
  let pieces: Piece[] = [];
  let reading: { card: string; copy: Copy; x: number } | null = null, press0: { card: string; copy: Copy; x: number; time: number } | null = null;

  /** Your copies that can go in: all but those your decks need. The rarest first, then the best kept. */
  function choices(): TradeCard[] {
    const list = Object.keys(profile.cards).filter((card) => CARDS[card]).flatMap((card) => {
      const { planet } = CARDS[card];
      if (filter !== null && (filter === "other" ? planet : planet !== filter)) { return []; }
      const given = mine.filter((one) => one.card === card);
      if (given.length >= sellable(profile, card)) { return []; }
      return (profile.copies[card] ?? []).filter(({ id }) => !given.some((one) => one.id === id)).map((copy) => ({ card, copy }));
    });
    const rank = ({ card, copy }: TradeCard) => RARITIES.indexOf(CARDS[card].rarity) * 100 + (isLent(CARDS[card]) ? 1000 : 0) - (copy.graded ? 20 : 0) - copy.grade;
    return list.sort((a, b) => rank(a) - rank(b) || (a.card < b.card ? -1 : a.card > b.card ? 1 : a.copy.id - b.copy.id));
  }
  function turnPage(by: number) {
    const to = Math.max(0, Math.min(pages - 1, sheet + by));
    if (to === sheet) { return; }
    sheet = to;
    audio.play("cardFlip");
    arrange();
  }

  function put(card: string, copy: Copy) {
    if (ended || !view) { return; }
    const inside = mine.some((one) => one.card === card && one.id === copy.id);
    if (!inside && mine.length >= TRADE_MAX) { audio.play("error"); say(`${TRADE_MAX} cards each at most`, COLORS.danger); return; }
    mine = inside ? mine.filter((one) => one.card !== card || one.id !== copy.id) : [...mine, { card, id: copy.id }];
    audio.play(inside ? "cardDraw" : "cardPlay", { volume: 0.6 });
    quiet = 0;
    reading = null;
    actions.offer(mine);
    arrange();
  }

  function press() {
    if (ended) { return close(); }
    if (!view) { return; }
    actions.ready(view.rev, !view.ready[0]);
  }
  function close() { root.visible = false; clear(); }
  function clear() {
    for (const { node } of pieces) { node.destroy({ children: true }); }
    pieces = [];
    sparks.clear();
    reading = press0 = null;
    big.visible = false;
  }
  const say = (text: string, color: number) => { status.text = text; status.style.fill = color; };

  function piece(key: string, card: string, copy: Copy, tap: (() => void) | null, from?: { x: number; y: number; scale: number }): Piece {
    const old = pieces.find((one) => one.key === key);
    if (old) { return old; }
    const node = new Container({ eventMode: "static", cursor: "pointer", hitArea: new Rectangle(-CARD_WIDTH / 2, -CARD_HEIGHT / 2, CARD_WIDTH, CARD_HEIGHT) });
    const face = art.view(card, copy);
    face.scale.set(caseFit(copy));
    node.addChild(face);
    const made: Piece = { key, node, face, x: 0, y: 0, scale: 1, fresh: !from };
    if (from) { node.position.set(from.x, from.y); node.scale.set(from.scale); }
    const read = (x: number) => { reading = { card, copy, x }; };
    node.on("pointerover", (e) => { if (e.pointerType !== "touch") { read(node.x); audio.play("cardHover"); } });
    node.on("pointerout", () => { if (reading?.copy === copy) { reading = null; } });
    node.on("pointerdown", (e) => { press0 = e.pointerType === "touch" ? { card, copy, x: node.x, time: 0 } : null; });
    node.on("pointertap", (e) => {
      const held = press0 !== null && press0.time > HOLD_SECONDS;
      press0 = null;
      if (held) { reading = null; return; }
      if (tap) { tap(); } else if (e.pointerType === "touch") { reading = reading?.copy === copy ? null : { card, copy, x: node.x }; }
    });
    node.on("pointerupoutside", () => { press0 = null; });
    cards.addChild(node);
    pieces.push(made);
    return made;
  }

  /** Where the cards of an offer lie in its box: large while there are few. */
  function spread(box: Box, count: number) {
    const gap = 10, room = box.width - 24, high = box.height - 20;
    let best = { scale: 0, across: 1 };
    for (let across = 1; across <= Math.max(1, count); across++) {
      const rows = Math.ceil(count / across), scale = Math.min((room - gap * (across - 1)) / across / CARD_WIDTH, (high - gap * (rows - 1)) / rows / CARD_HEIGHT);
      if (scale > best.scale) { best = { scale, across }; }
    }
    const { scale, across } = best, rows = Math.ceil(count / across), w = CARD_WIDTH * scale + gap, h = CARD_HEIGHT * scale + gap;
    return Array.from({ length: count }, (_, i) => {
      const row = Math.floor(i / across), inRow = Math.min(across, count - row * across);
      return { x: box.x + box.width / 2 + ((i % across) - (inRow - 1) / 2) * w, y: box.y + box.height / 2 + (row - (rows - 1) / 2) * h, scale };
    });
  }

  /** How many of your cards fit beside and below each other. The size that leaves the least room below wins, with two rows if there's height for them. */
  function tiling() {
    const options = [4, 5, 6, 7, 8].map((across) => {
      const w = grid.width / across, scale = (w - 10) / CARD_WIDTH, h = CARD_HEIGHT * scale + 10, rows = Math.max(1, Math.floor((grid.height + 4) / h));
      return { across, rows, w, h, scale, rest: grid.height - rows * h };
    }).filter(({ w }, i) => i === 0 || w > 92);
    const pairs = options.filter(({ rows }) => rows > 1);
    return (pairs.length ? pairs : options).reduce((best, one) => (one.rest < best.rest - 12 ? one : best));
  }

  /** Puts every card where it belongs now, and writes what's up. */
  function arrange() {
    if (!root.visible || !view) { return; }
    const wanted = new Set<string>();
    const lay = (one: Piece, spot: { x: number; y: number; scale: number }) => {
      Object.assign(one, spot);
      if (one.fresh) { one.node.position.set(spot.x, spot.y); one.node.scale.set(spot.scale * 0.6); one.fresh = false; }
      wanted.add(one.key);
    };
    const over = ended && "got" in ended ? ended : null;
    const theirs = over ? over.got : view.theirs, ours = over ? over.gave : mine.map(({ card, id }) => ({ card, copy: profile.copies[card]?.find((copy) => copy.id === id) ?? view.mine.find((one) => one.card === card && one.copy.id === id)?.copy })).filter(({ copy }) => copy);
    const swapped = over && since > 0;
    spread(boxes[swapped ? 1 : 0], theirs.length).forEach((spot, i) => { const { card, copy } = theirs[i]; lay(piece(`t${i}/${keyOf(card, over ? copy.id % 6 : copy.id)}/${copy.grade}`, card, copy, null), spot); });
    spread(boxes[swapped ? 0 : 1], ours.length).forEach((spot, i) => { const { card, copy } = ours[i]; lay(piece(`m/${keyOf(card, copy.id)}`, card, copy, over ? null : () => put(card, copy)), spot); });

    const all = over ? [] : choices();
    const { across, rows, w, h, scale } = tiling(), per = across * rows;
    pages = Math.max(1, Math.ceil(all.length / per));
    sheet = Math.min(sheet, pages - 1);
    all.slice(sheet * per, (sheet + 1) * per).forEach(({ card, copy }, i) => {
      lay(piece(`m/${keyOf(card, copy.id)}`, card, copy, () => put(card, copy)), { x: grid.x + (i % across + 0.5) * w, y: grid.y + (Math.floor(i / across) + 0.5) * h, scale });
    });
    for (const one of pieces.filter(({ key }) => !wanted.has(key))) { one.node.destroy({ children: true }); }
    pieces = pieces.filter(({ key }) => wanted.has(key));

    for (const { node, redraw } of chips) { node.visible = !over; redraw(); }
    previous.visible = next.visible = pageText.visible = !over && pages > 1;
    previous.set("‹", sheet > 0);
    next.set("›", sheet < pages - 1);
    pageText.text = `${sheet + 1} of ${pages}`;
    empty.visible = !over && all.length === 0;
    empty.text = filter === null ? "You have no cards to spare. Those in your deck stay with you" : "None of these to spare";
    write();
  }
  function write() {
    if (!view) { return; }
    const over = ended && "got" in ended ? ended : null, { name } = view;
    const ready = over ? [true, true] : [view.ready[1], view.ready[0]];
    title.text = over ? "Traded!" : `Trade with ${name}`;
    heads[0].text = over ? `${name} got` : `${name} gives`;
    heads[1].text = over ? "Yours now" : "You give";
    boxes.forEach((_, i) => {
      signs[i].text = over ? "" : ready[i] ? "Agreed" : "";
      signs[i].style.fill = sideColor(i === 1);
    });
    hints[0].visible = !over && view.theirs.length === 0;
    hints[0].text = `${name} hasn't put anything in yet`;
    hints[1].visible = !over && mine.length === 0;
    hints[1].text = "Tap one of your cards to put it in";
    if (over) { hints.forEach((hint, i) => { hint.visible = (i ? over.got : over.gave).length === 0; hint.text = "Nothing"; }); }
    const waits = quiet < TRADE_PAUSE_MS / 1000, nothing = !mine.length && !view.theirs.length;
    if (over) { accept.set("Done", true, "primary"); } else if (view.ready[0]) { accept.set("Wait, not yet", true, "quiet"); } else {
      accept.set(!mine.length && view.theirs.length ? "Take the present" : mine.length && !view.theirs.length ? "Give it away for nothing" : "Agree to this trade", !waits && !nothing, "primary");
    }
    if (over) { say("Your cards are in your collection", COLORS.muted); return; }
    if (view.note) { say(view.note, COLORS.danger); return; }
    say(nothing ? "Up to 6 cards each" : view.ready[0] ? `Waiting for ${name} to agree` : view.ready[1] ? `${name} agrees. What about you?` : "The cards change hands when both agree", view.ready[1] ? COLORS.lamp : COLORS.muted);
  }

  function layout(width: number, height: number, scale = pixels) {
    size = { width, height };
    pixels = scale;
    if (!root.visible) { return; }
    zoom = touchZoom(width, height, scale);
    tall = shapeOf(width, height, scale) === "tall";
    root.hitArea = new Rectangle(0, 0, width, height);
    dim.clear().rect(0, 0, width, height).fill({ color: COLORS.space, alpha: 0.94 });
    const w = Math.min(width - 24, 1320), h = Math.min(height - 24, tall ? 1900 : 860), x = (width - w) / 2, y = (height - h) / 2, over = ended !== null;
    frame(back.clear(), x, y, w, h, 24, { alpha: 0.96 });
    title.scale.set(1);
    leave.scale.set(zoom);
    leave.position.set(x + w - 18 - 110 * zoom, y + 14);
    leave.visible = !over;
    title.position.set(x + 24, y + 16);
    title.scale.set(Math.min(1, (w - 170 * zoom - 30) / title.width));
    accept.scale.set(zoom);
    const top = y + 24 + Math.max(48, 44 * zoom);
    let side: Box;
    if (tall) {
      const each = Math.min(330, (h - 200 * zoom) * 0.26);
      side = { x: x + 18, y: top, width: w - 36, height: (each + 34) * 2 + 100 * zoom };
      boxes = [0, 1].map((i) => ({ x: side.x, y: top + 30 + i * (each + 38), width: side.width, height: each })) as [Box, Box];
      const below = side.y + side.height + 10;
      grid = { x: x + 22, y: below + 56, width: w - 44, height: y + h - below - 56 - 60 - 150 };
    } else {
      const left = over ? 0 : Math.round(w * 0.45);
      side = { x: x + left + 18, y: top, width: w - left - 36, height: y + h - top - 18 };
      const each = (side.height - 34 * 2 - 98 * zoom) / 2;
      boxes = [0, 1].map((i) => ({ x: side.x, y: top + 28 + i * (each + 36), width: side.width, height: each })) as [Box, Box];
      // the chat goes below, so you can talk about it
      grid = { x: x + 22, y: top + 54, width: left - 26, height: y + h - top - 54 - 52 - 104 };
    }
    boxes.forEach((box, i) => {
      heads[i].position.set(box.x + 4, box.y - 28);
      signs[i].position.set(box.x + box.width - 6, box.y - 26);
      hints[i].position.set(box.x + box.width / 2, box.y + box.height / 2);
    });
    const middle = side.x + side.width / 2, foot = boxes[1].y + boxes[1].height;
    status.scale.set(1);
    status.scale.set(Math.min(zoom, side.width / Math.max(1, status.width)));
    status.position.set(middle, foot + 16 * zoom);
    accept.position.set(middle - 160 * zoom, foot + 30 * zoom);
    const chip = Math.min(74, (grid.width - 5 * 8) / 6);
    chips.forEach(({ node, redraw }, i) => { node.position.set(grid.x + i * (chip + 8), grid.y - 50); redraw(chip); });
    const under = grid.y + grid.height + 8;
    previous.position.set(grid.x + grid.width / 2 - 110, under);
    next.position.set(grid.x + grid.width / 2 + 58, under);
    pageText.position.set(grid.x + grid.width / 2, under + 20);
    empty.position.set(grid.x + grid.width / 2, grid.y + grid.height * 0.4);
    empty.style.wordWrapWidth = grid.width - 30;
    arrange();
  }

  function drawBoxes(time: number) {
    if (!view) { return; }
    const over = ended !== null;
    shelf.clear();
    boxes.forEach((box, i) => {
      const agreed = over || view.ready[i ? 0 : 1], color = sideColor(i === 1);
      tile(shelf, box.x, box.y, box.width, box.height, 18, agreed ? color : null);
      if (agreed && !over) { shelf.roundRect(box.x - 4, box.y - 4, box.width + 8, box.height + 8, 18).stroke({ width: 2, color, alpha: 0.35 + 0.25 * Math.sin(time * 4) }); }
    });
  }

  let time = 0;
  return {
    root,
    isOpen: () => root.visible,
    /** Where the chat goes meanwhile: its left edge and its bottom from the bottom of the screen, and its width. */
    chatSpot: () => ({ left: (size.width - Math.min(size.width - 24, 1320)) / 2 + 22, bottom: (size.height - Math.min(size.height - 24, tall ? 1900 : 860)) / 2 + 16, width: Math.max(240, grid.width), logHeight: tall ? 84 : 52 }),
    setProfile(next: OwnProfile) { profile = next; if (!ended) { arrange(); } },
    /** What the server says is on the table. */
    show(nextView: TradeView) {
      const opening = !root.visible || ended !== null || view?.guest !== nextView.guest;
      if (opening) {
        clear();
        root.visible = true;
        ended = null;
        filter = null;
        sheet = 0;
        mine = [];
        audio.play("cardFlip");
      }
      if (opening || view.rev !== nextView.rev) { quiet = 0; }
      if (!opening && nextView.theirs.length > view.theirs.length) { audio.play("cardPlay", { volume: 0.5 }); }
      if (!opening && nextView.ready[1] && !view.ready[1]) { audio.play("revealUncommon"); }
      view = nextView;
      mine = view.mine.map(({ card, copy }) => ({ card, id: copy.id }));
      layout(size.width, size.height);
    },
    /** It's over. Returns what to tell the player when nothing was traded. */
    end(result: TradeEnd): string | null {
      if (!root.visible) { return "reason" in result ? result.reason : null; }
      if ("reason" in result) { close(); return result.reason; }
      ended = result;
      since = 0;
      popped = false;
      reading = null;
      audio.play("whirl");
      layout(size.width, size.height);
      return null;
    },
    /** The connection is gone, and the trade with it. */
    close,
    /** What Space does once the cards are swapped, and Escape at any time. */
    press() { if (ended) { close(); } },
    escape() { if (ended) { close(); } else { actions.leave(); } },
    layout,
    tick(dt: number) {
      if (!root.visible) { return; }
      time += dt;
      const before = quiet;
      quiet += dt;
      if (before < TRADE_PAUSE_MS / 1000 && quiet >= TRADE_PAUSE_MS / 1000) { write(); }
      drawBoxes(time);
      if (ended) {
        const first = since === 0;
        since += dt;
        if (first) { arrange(); }
        if (!popped && since > (calm ? 0.1 : SWAP_SECONDS)) {
          popped = true;
          audio.play("revealRare");
          for (const { key, node, scale } of pieces) {
            if (!key.startsWith("t")) { continue; }
            sparks.wave(node.x, node.y, COLORS.teal, CARD_WIDTH * scale * 3);
            sparks.burst(node.x, node.y, { colors: [COLORS.teal, COLORS.lamp, COLORS.text], count: 26, force: 460 });
          }
        }
      }
      if (press0) {
        press0.time += dt;
        if (press0.time > HOLD_SECONDS) { reading = press0; }
      } else if (reading && !pieces.some(({ node }) => !node.destroyed)) { reading = null; }
      const glide = 1 - Math.exp(-(ended ? 5 : 13) * dt);
      for (const one of pieces) {
        const { node } = one, hovered = reading !== null && node.x === reading.x && !tall;
        const far = Math.hypot(one.x - node.x, one.y - node.y);
        // on the way to the other side they rise, and pass each other in an arc
        const lift = ended && !calm ? Math.min(0.25, far / 900) : 0;
        node.position.set(node.x + (one.x - node.x) * glide, node.y + (one.y - node.y) * glide);
        node.scale.set(node.scale.x + (one.scale * (1 + lift) * (hovered ? 1.04 : 1) - node.scale.x) * glide);
        node.rotation = lift * (one.key.startsWith("t") ? 0.5 : -0.5) * ease(far / 200);
      }
      big.visible = reading !== null;
      if (reading) {
        const { card, copy, x } = reading, scale = Math.min(1.15, (size.height - 110) / CARD_HEIGHT, (size.width * (tall ? 0.8 : 0.42)) / CARD_WIDTH);
        bigCard.show(card, copy);
        bigCard.scale.set(scale * caseFit(copy));
        const owned = profile.cards[card] ?? 0;
        bigNote.text = `${copy.graded ? `Grade ${copy.grade}, ${gradeName(copy.grade)}` : "No grade yet"}\n${owned ? `You have ${owned}${copiesIn(isEnergy(CARDS[card]) ? profile.energy : profile.deck, card) ? ", in your deck too" : ""}` : "You don't have this card yet"}`;
        bigNote.style.fill = copy.graded ? gradeColor(copy.grade) : COLORS.text;
        bigNote.position.set(0, (CARD_HEIGHT * scale) / 2 + 12);
        const half = (CARD_WIDTH * scale) / 2 + 24;
        big.position.set(tall ? size.width / 2 : x < size.width / 2 ? Math.min(size.width - half, size.width * 0.73) : Math.max(half, size.width * 0.27), size.height / 2 - 20);
      }
      sparks.tick(dt);
    },
  };
}

/** Someone asks to trade: a note at the top of the screen with a yes, a no, and how long there's time. */
export function createTradeAsk(actions: { answer(guest: string, yes: boolean): void }) {
  const root = new Container({ visible: false, eventMode: "static" });
  root.on("pointerdown", (e) => e.stopPropagation());
  const back = new Graphics(), left = new Graphics();
  const text = label("", 21, { fontWeight: "800" });
  text.anchor.set(0.5);
  const yes = new Button("Trade", 170, 52, "primary", () => reply(true)), no = new Button("Not now", 130, 52, "quiet", () => reply(false));
  root.addChild(back, left, text, yes, no);
  const WIDTH = 380;
  frame(back, 0, 0, WIDTH, 132, 20, { alpha: 0.97, line: COLORS.lamp });
  text.position.set(WIDTH / 2, 32);
  yes.position.set(34, 60);
  no.position.set(216, 60);
  let asks: { guest: string; name: string; time: number }[] = [];
  function reply(to: boolean) { const ask = asks.shift(); if (ask) { actions.answer(ask.guest, to); } show(); }
  function show() {
    root.visible = asks.length > 0;
    if (!asks.length) { return; }
    text.text = `${asks[0].name} wants to trade cards`;
    text.scale.set(1);
    text.scale.set(Math.min(1, (WIDTH - 36) / text.width));
  }
  return {
    root,
    add(guest: string, name: string) { asks = [...asks.filter((ask) => ask.guest !== guest), { guest, name, time: TRADE_ASK_SECONDS }]; audio.play("revealUncommon"); show(); },
    /** They took it back, or left. */
    remove(guest: string) { asks = asks.filter((ask) => ask.guest !== guest); show(); },
    clear() { asks = []; show(); },
    place(width: number, height: number, scale: number) {
      const zoom = Math.min(touchZoom(width, height, scale), (width - 24) / WIDTH);
      root.scale.set(zoom);
      root.position.set((width - WIDTH * zoom) / 2, 78 * Math.max(1, zoom));
    },
    tick(dt: number) {
      if (!asks.length) { return; }
      for (const ask of asks) { ask.time -= dt; }
      if (asks.some(({ time }) => time <= 0)) { asks = asks.filter(({ time }) => time > 0); show(); }
      if (asks.length) { left.clear().roundRect(20, 118, Math.max(6, (WIDTH - 40) * (asks[0].time / TRADE_ASK_SECONDS)), 5, 2.5).fill(COLORS.lamp); }
    },
  };
}
