import { Container, FillGradient, Graphics, Mesh, MeshGeometry, Rectangle, type Sprite, type Texture } from "pixi.js";
import { CARDS, PLANETS, PLANET_IDS, colorOf, type Rarity } from "../shared/cards.js";
import type { BoosterKind, Pull } from "../shared/collection.js";
import type { Copy } from "../shared/grading.js";
import { CARD_HEIGHT, CARD_WIDTH, type CardArt, type CardView } from "./cardArt.js";
import { split, through, type Dot } from "./cut.js";
import { Leaf } from "./leaf.js";
import { drawPlanet } from "./menu.js";
import { audio } from "./sound.js";
import { createSparks, lightSprite } from "./sparks.js";
import { PALETTE, mixColor } from "./style.js";
import { COLORS, label } from "./theme.js";
import { shapeOf, touchZoom } from "./screen.js";
import { colorOfSuper, createWalkout } from "./walkout.js";
import { Button } from "./widgets.js";

const PACK = { width: 250, height: 350 };

const packColor = (kind: BoosterKind) => (kind === "energy" ? COLORS.lamp : PLANETS[kind].color);

/** The light of a card once you see it. */
const colorOfCard = (id: string) => (CARDS[id].rarity === "super" ? colorOfSuper(CARDS[id]) : colorOf(CARDS[id]));

const nights = new Map<number, FillGradient>();
/** Deep space that glows in one color towards the horizon. */
function night(color: number): FillGradient {
  if (!nights.has(color)) {
    nights.set(color, new FillGradient({
      type: "linear", start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, textureSpace: "local",
      colorStops: [[0, PALETTE.void], [0.45, mixColor(PALETTE.space, color, 0.22)], [0.78, mixColor(PALETTE.plum, color, 0.55)], [1, mixColor(PALETTE.void, color, 0.2)]].map(([offset, tone]) => ({ offset, color: tone })),
    }));
  }
  return nights.get(color);
}

/** A booster's wrapper, around its middle. */
export function drawPack(g: Graphics, kind: BoosterKind, scale = 1) {
  const color = packColor(kind);
  const w = PACK.width * scale, h = PACK.height * scale, crimp = 22 * scale;
  g.roundRect(-w / 2, -h / 2, w, h, 10 * scale).fill(COLORS.inset);
  g.rect(-w / 2, -h / 2 + crimp, w, h - crimp * 2).fill(night(color));
  // rocks at the bottom, lit from behind
  g.poly([-125, 153, -125, 92, -104, 70, -82, 96, -58, 84, -34, 112, 4, 122, 40, 104, 62, 78, 88, 98, 108, 64, 125, 86, 125, 153].map((v) => v * scale)).fill({ color: PALETTE.void, alpha: 0.82 });
  g.moveTo(-125 * scale, 92 * scale);
  for (const [x, y] of [[-104, 70], [-82, 96], [-58, 84], [-34, 112], [4, 122], [40, 104], [62, 78], [88, 98], [108, 64], [125, 86]]) { g.lineTo(x * scale, y * scale); }
  g.stroke({ width: 2 * scale, color, alpha: 0.7 });
  g.roundRect(-w / 2, -h / 2, w, h, 10 * scale).stroke({ width: 4 * scale, color });
  for (const y of [-h / 2 + crimp / 2, h / 2 - crimp / 2]) {
    for (let x = -w / 2 + 10 * scale; x < w / 2 - 4 * scale; x += 11 * scale) { g.rect(x, y - crimp * 0.32, 4 * scale, crimp * 0.64).fill({ color, alpha: 0.8 }); }
  }
  for (const [x, y, r] of [[-86, -96, 4], [78, -112, 6], [96, 40, 4], [-94, 62, 6], [-46, 118, 4], [60, 108, 5]]) { g.star(x * scale, y * scale, 4, r * 2 * scale, r * 0.7 * scale).fill(COLORS.text); }
  if (kind === "energy") {
    // all four planets around a spark
    g.circle(0, -8 * scale, 64 * scale).stroke({ width: 4 * scale, color, alpha: 0.7 });
    g.star(0, -8 * scale, 4, 46 * scale, 15 * scale).fill(color).star(0, -8 * scale, 4, 24 * scale, 9 * scale).fill(COLORS.text);
    PLANET_IDS.forEach((id, i) => drawPlanet(g, id, [-46, 46, -46, 46][i] * scale, ([-46, -46, 46, 46][i] - 8) * scale, 25 * scale, 4 * scale));
  } else {
    drawPlanet(g, kind, 0, -8 * scale, 66 * scale, 9 * scale);
  }
  g.poly([-w / 2 + 26 * scale, -h / 2 + crimp, -w / 2 + 66 * scale, -h / 2 + crimp, w / 2 - 80 * scale, h / 2 - crimp, w / 2 - 120 * scale, h / 2 - crimp]).fill({ color: 0xffffff, alpha: 0.09 });
}

/** Where the two circles of the crescent on a card back meet, and the angles they meet at. */
const MOON = { x: 48.06, y: 56.27, out: 0.864, in: 1.326 };
/** The back of every card, with an edge in one color. */
export function cardBack(color: number) {
  const g = new Graphics();
  g.roundRect(-CARD_WIDTH / 2, -CARD_HEIGHT / 2, CARD_WIDTH, CARD_HEIGHT, 24).fill(night(COLORS.violet)).roundRect(-CARD_WIDTH / 2, -CARD_HEIGHT / 2, CARD_WIDTH, CARD_HEIGHT, 24).stroke({ width: 7, color, alignment: 1 });
  for (const [x, y, r] of [[-92, -140, 4], [84, -118, 6], [104, 62, 4], [-100, 88, 6], [-42, 146, 4], [66, 132, 5]]) { g.star(x, y, 4, r * 2, r * 0.6).fill({ color: COLORS.text, alpha: 0.7 }); }
  g.roundRect(-CARD_WIDTH / 2 + 24, -CARD_HEIGHT / 2 + 24, CARD_WIDTH - 48, CARD_HEIGHT - 48, 14).stroke({ width: 3, color: COLORS.line });
  for (const [r, alpha] of [[116, 0.05], [98, 0.08], [84, 0.12]]) { g.circle(0, 0, r).fill({ color: COLORS.lamp, alpha }); }
  g.moveTo(MOON.x, -MOON.y).arc(0, 0, 74, -MOON.out, MOON.out, true).arc(34, 0, 58, MOON.in, -MOON.in).fill(COLORS.lamp).star(40, 0, 5, 20, 9).fill(COLORS.lamp);
  return g;
}

/** Turning a card over, in seconds, and how many whole turns it makes on top. The rarer, the longer it's in the air. */
const FLIP: Record<Rarity, { seconds: number; turns: number }> = { common: { seconds: 0.52, turns: 0 }, uncommon: { seconds: 0.68, turns: 1 }, rare: { seconds: 1, turns: 2 }, super: { seconds: 0.9, turns: 0 } };
/** The wrapper stands still for a moment as the cut goes through, then the cards wait in the light and are dealt one by one. */
const HOLD = 0.11, DEAL = 0.62, DEAL_GAP = 0.09, DEAL_SECONDS = 0.45;
/** How much of the wrapper's width a swipe has to go through: out on the other side, or when it's let go inside. */
const ENOUGH = { through: 0.45, inside: 0.6 };
/** Seconds a swipe stays visible. */
const TRAIL = 0.17;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };

interface Slot {
  card: string; copy: Copy; note: string; root: Container; body: Container; shadow: Sprite; glow: Sprite; rays: Sprite; back: Leaf; front: CardView; shine: Leaf; badge: Container;
  /** In the wrapper, on the table, in the air, becoming light (a super rare), on stage, and turned over. */
  state: "packed" | "down" | "flying" | "charging" | "stage" | "up";
  /** Seconds in this state. */
  time: number;
  /** Which way it turns: -1 or 1, by where it was touched. */
  way: number;
  home: { x: number; y: number }; crooked: number;
  /** Pushed aside as another one lands, and how fast. */
  push: { x: number; y: number; vx: number; vy: number };
  hovered: boolean; pressed: boolean; lean: { x: number; y: number }; phase: number;
}
/** Half of the wrapper, flying off. */
interface Half { node: Container; vx: number; vy: number; spin: number; }

/** Opening a booster: swipe through the pack, then turn its cards over one by one, the rare last. `ripped`, `shown` and `closed` say what the others on the floor get to see. */
export function createBooster(art: CardArt, actions: { again(kind: BoosterKind): void; turned(): void; done(): void; ripped?(): void; shown?(index: number): void; closed?(): void }) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const root = new Container({ visible: false, eventMode: "static" });
  const dim = new Graphics();
  const title = label("", 32, { fontWeight: "900" });
  title.anchor.set(0.5);
  /** All that shakes. */
  const table = new Container();
  const aura = lightSprite("glow", 0xffffff), beams = lightSprite("rays", 0xffffff);
  const cards = new Container(), veil = new Graphics({ eventMode: "none" }), above = new Container();
  const pack = new Container({ eventMode: "none" }), slit = new Graphics(), halves = new Container({ eventMode: "none" });
  const under = createSparks(calm), sparks = createSparks(calm), trail = new Graphics({ eventMode: "none" });
  const again = new Button("Open another", 260, 60, "primary", () => { if (kind) { actions.again(kind); } });
  const done = new Button("Done", 180, 48, "quiet", () => { hide(); actions.done(); });
  const walkout = createWalkout(art, backOnTable);
  table.addChild(aura, beams, under.root, cards, pack, halves, veil, above, sparks.root);
  root.addChild(dim, table, title, trail, again, done, walkout.root);

  let kind: BoosterKind | null = null;
  let slots: Slot[] = [], pieces: Half[] = [];
  let sealed = true, more = false, reported = false;
  let time = 0, opened = 0, quake = 0, wobble = 0, pop = 0, dealt = 0;
  let size = { width: 1280, height: 720 }, pixels = 1, fit = 0.7, wide = 1;
  /** The wrapper as one picture, and the back of its cards. */
  let wrapper: { picture: Texture; leaf: Leaf } = null, backPicture: Texture = null;
  /** A finger or the mouse, where it has just been, and where it went into the wrapper. */
  let swipe: { id: number; dots: { x: number; y: number; time: number }[]; entry: Dot | null } | null = null;
  /** Space swipes by itself, from 0 to 1. */
  let ghost = -1;
  let pointer: Dot | null = null;

  const shake = (force: number) => { if (!calm) { quake = Math.max(quake, force); } };
  const say = (text: string) => { title.text = text; pop = 1; fitTitle(); };
  const colorOfPack = () => packColor(kind);
  const landed = () => slots.every(({ state }) => state === "up");
  const next = () => slots.find(({ state }) => state === "down");

  // ---- the swipe ----

  function moveSwipe(x: number, y: number) {
    if (!swipe) { return; }
    const last = swipe.dots.at(-1);
    swipe.dots.push({ x, y, time });
    if (!sealed || !last) { return; }
    const from = pack.toLocal({ x: last.x, y: last.y }, root), to = pack.toLocal({ x, y }, root);
    const part = through(from, to, PACK.width, PACK.height);
    if (!part) { return; }
    if (!swipe.entry) { swipe.entry = part[0]; audio.play("slash"); }
    const [, exit] = part, { entry } = swipe, long = Math.hypot(exit.x - entry.x, exit.y - entry.y);
    slit.clear().moveTo(entry.x, entry.y).lineTo(exit.x, exit.y).stroke({ width: 13, color: colorOfPack(), alpha: 0.55, cap: "round" }).moveTo(entry.x, entry.y).lineTo(exit.x, exit.y).stroke({ width: 4, color: 0xffffff, cap: "round" });
    slit.alpha = 1;
    const at = table.toLocal(exit, pack);
    sparks.burst(at.x, at.y, { colors: [COLORS.text, colorOfPack(), COLORS.lamp], count: 7, force: 430, angle: Math.atan2(y - last.y, x - last.x), spread: 0.9 });
    const left = exit.x !== to.x || exit.y !== to.y;
    if (left && long > PACK.width * ENOUGH.through) { tear(entry, exit); } else if (left) { swipe.entry = null; miss(); }
  }
  function endSwipe() {
    if (!swipe) { return; }
    const { entry, dots } = swipe, { x, y } = dots.at(-1);
    swipe = null;
    if (!sealed) { return; }
    const to = pack.toLocal({ x, y }, root);
    if (entry && Math.hypot(to.x - entry.x, to.y - entry.y) > PACK.width * ENOUGH.inside) { tear(entry, to); } else if (entry || through(to, { x: to.x + 0.01, y: to.y }, PACK.width, PACK.height)) { miss(); }
  }
  /** A tap, or too short a swipe. */
  function miss() {
    wobble = 1;
    audio.play("cardHover");
    say("Swipe all the way through it!");
  }
  root.on("pointerdown", (e) => {
    e.stopPropagation();
    if (swipe || walkout.isOpen() || ghost >= 0) { return; }
    const { x, y } = root.toLocal(e.global);
    swipe = { id: e.pointerId, dots: [{ x, y, time }], entry: null };
  });
  root.on("globalpointermove", (e) => {
    if (!root.visible) { return; }
    const at = root.toLocal(e.global);
    pointer = e.pointerType === "touch" ? null : { x: at.x, y: at.y };
    if (swipe?.id === e.pointerId) { moveSwipe(at.x, at.y); }
  });
  for (const type of ["pointerup", "pointerupoutside", "pointercancel"] as const) { root.on(type, (e) => { if (swipe?.id === e.pointerId) { endSwipe(); } }); }

  /** The wrapper falls apart along a cut, given in its own place. */
  function tear(from: Dot, to: Dot) {
    const cut = split(from, to, PACK.width, PACK.height, 6, Math.random);
    if (!sealed || !cut) { return; }
    sealed = false;
    actions.ripped?.();
    opened = 0;
    swipe = null;
    pack.visible = false;
    slit.clear();
    audio.play("foilRip");
    shake(0.55);
    say("");
    const along = Math.atan2(to.y - from.y, to.x - from.x), { x: cos, y: sin } = { x: Math.cos(pack.rotation), y: Math.sin(pack.rotation) };
    cut.pieces.forEach((outline, i) => {
      const middle = { x: outline.reduce((sum, { x }) => sum + x, 0) / outline.length, y: outline.reduce((sum, { y }) => sum + y, 0) / outline.length };
      const dots = [middle, ...outline], count = outline.length;
      const positions = new Float32Array(dots.flatMap(({ x, y }) => [x - middle.x, y - middle.y])), uvs = new Float32Array(dots.flatMap(({ x, y }) => [x / PACK.width + 0.5, y / PACK.height + 0.5]));
      const indices = new Uint32Array(Array.from({ length: count }, (_, n) => [0, n + 1, ((n + 1) % count) + 1]).flat());
      const node = new Container();
      // bare foil shows along the tear, and shines
      const rim = new Graphics();
      for (const [width, color, alpha] of [[16, colorOfPack(), 0.35], [7, 0xcfc8e6, 1], [2.5, 0xffffff, 1]]) {
        rim.moveTo(cut.edge[0].x - middle.x, cut.edge[0].y - middle.y);
        for (const { x, y } of cut.edge) { rim.lineTo(x - middle.x, y - middle.y); }
        rim.stroke({ width, color, alpha, join: "round" });
      }
      node.addChild(new Mesh({ geometry: new MeshGeometry({ positions, uvs, indices }), texture: wrapper.picture }), rim);
      node.scale.copyFrom(pack.scale);
      node.rotation = pack.rotation;
      halves.addChild(node);
      node.position.copyFrom(halves.toLocal(middle, pack));
      const sign = i ? 1 : -1, x = cut.normal.x * cos - cut.normal.y * sin, y = cut.normal.x * sin + cut.normal.y * cos;
      pieces.push({ node, vx: sign * x * 560 + Math.cos(along) * 170, vy: sign * y * 560 + Math.sin(along) * 170 - 120, spin: sign * (1.6 + Math.random() * 1.6) });
    });
    // foil and light fly out along the whole cut
    for (const [i, dot] of cut.edge.entries()) {
      if (i % 2) { continue; }
      const { x, y } = table.toLocal(dot, pack), turn = along + pack.rotation;
      sparks.burst(x, y, { colors: [colorOfPack(), COLORS.text, 0xcfc8e6], count: 7, force: 620, foil: true, seconds: 1.3 });
      for (const side of [-1, 1]) { sparks.burst(x, y, { colors: [COLORS.text, colorOfPack(), COLORS.lamp], count: 5, force: 780, angle: turn + (side * Math.PI) / 2, spread: 0.5 }); }
    }
    const { x, y } = pack.position;
    sparks.wave(x, y, colorOfPack(), 760, 0.6);
  }

  // ---- the cards ----

  function turn(slot: Slot, x = Math.random() - 0.5) {
    if (slot.state !== "down" || walkout.isOpen() || slots.some(({ state }) => state === "charging")) { return; }
    const { rarity } = CARDS[slot.card];
    slot.way = x < 0 ? -1 : 1;
    slot.time = 0;
    slot.pressed = false;
    if (rarity === "super") {
      slot.state = "charging";
      audio.play("charge");
      say("");
    } else {
      slot.state = "flying";
      audio.play("cardFlip");
      if (rarity !== "common") { audio.play("whirl", { pitch: rarity === "rare" ? 0.9 : 1.1 }); }
    }
    above.addChild(slot.root);
    if (!reported && !next()) { reported = true; actions.turned(); }
  }
  /** It comes down on the table: the others feel it. */
  function land(slot: Slot) {
    const { rarity } = CARDS[slot.card], { x, y } = slot.home, color = colorOfCard(slot.card), force = { common: 0.4, uncommon: 0.65, rare: 1.1, super: 1.2 }[rarity];
    slot.state = "up";
    actions.shown?.(slots.indexOf(slot));
    slot.time = 0;
    cards.addChild(slot.root);
    // each one a little higher than the one before
    const count = slots.filter(({ state }) => state === "up").length;
    audio.play("cardPlay", { pitch: 0.94 + count * 0.05, volume: 0.6 + force * 0.35 });
    if (rarity === "uncommon") { audio.play("revealUncommon"); } else if (rarity === "rare") { audio.play("revealRare"); say("A rare!"); }
    shake(rarity === "common" ? 0.12 : force * 0.6);
    const reach = CARD_WIDTH * fit;
    if (rarity !== "super") { under.wave(x, y, rarity === "common" ? COLORS.muted : color, reach * (1.6 + force), 0.45); }
    if (rarity === "rare") { under.wave(x, y, COLORS.lamp, reach * 4, 0.6); }
    // dust from under its edges
    for (let i = 0; i < 12; i++) {
      const angle = (i / 12) * Math.PI * 2;
      sparks.burst(x + Math.cos(angle) * reach * 0.45, y + Math.sin(angle) * reach * 0.62, { colors: rarity === "common" ? [COLORS.muted, COLORS.text] : [color, COLORS.text, COLORS.lamp], count: 1 + Math.round(force * 5), force: 170 + force * 380, angle, spread: 0.4, seconds: 0.5 + force * 0.35, size: 0.7 + force * 0.4 });
    }
    if (rarity === "rare") { sparks.burst(x, y, { colors: [color, COLORS.lamp, COLORS.text], count: 46, force: 760, foil: true, seconds: 1.5 }); }
    for (const other of slots) {
      const dx = other.home.x - x, dy = other.home.y - y, far = Math.hypot(dx, dy);
      if (far > 1) { const kick = (force * 620 * reach) / (far + reach * 0.5) / 1.4; other.push.vx += (dx / far) * kick; other.push.vy += (dy / far) * kick; }
    }
    if (landed()) {
      if (!slots.some(({ card }) => CARDS[card].rarity === "super")) { say("Yours! Does one look good enough to be graded?"); } else { say("A super rare! What a pack"); }
      buttons();
    }
  }
  function goOnStage(slot: Slot) {
    slot.state = "stage";
    slot.root.visible = false;
    say("");
    const spare = slot.note === "New!" ? "A new super rare!" : slot.note.startsWith("Copy") ? `Super rare, ${slot.note.toLowerCase()}` : slot.note;
    walkout.show({ card: slot.card, copy: slot.copy, back: backPicture, note: spare, noteColor: slot.note === "New!" ? COLORS.teal : COLORS.lamp });
  }
  /** From the stage to its place among the others. */
  function backOnTable() {
    const slot = slots.find(({ state }) => state === "stage");
    if (!slot) { return; }
    slot.root.visible = true;
    slot.state = "flying";
    slot.time = 0;
    audio.play("whirl");
  }

  function buttons() {
    const all = !sealed && landed();
    again.visible = all && more;
    done.visible = all;
    done.set("Done", true, more ? "quiet" : "primary");
    layout(size.width, size.height);
  }
  function hide() { root.visible = false; clear(); actions.closed?.(); }
  function fitTitle() { wide = Math.min(1, (size.width - 32) / Math.max(1, title.width / title.scale.x)); }
  function clear() {
    for (const layer of [cards, above, halves]) { for (const child of layer.removeChildren()) { child.destroy({ children: true }); } }
    wrapper?.leaf.destroy();
    wrapper?.picture.destroy(true);
    backPicture?.destroy(true);
    wrapper = backPicture = null;
    slots = [];
    pieces = [];
    swipe = null;
    ghost = -1;
    sparks.clear();
    under.clear();
    slit.clear();
  }

  function layout(width: number, height: number, scale = pixels) {
    size = { width, height };
    pixels = scale;
    if (!root.visible) { return; }
    root.hitArea = new Rectangle(0, 0, width, height);
    dim.clear().rect(0, 0, width, height).fill({ color: COLORS.space, alpha: 0.9 });
    veil.clear().rect(-60, -60, width + 120, height + 120).fill(COLORS.space);
    title.position.set(width / 2, Math.max(36, height * 0.09));
    pack.position.set(width / 2, height * 0.48);
    // all in a row, or three over two (two over one) where it's narrow
    const top = Math.ceil(slots.length / 2);
    const rows = width > height ? [slots.length] : [top, slots.length - top];
    const room = height * 0.7 - 20;
    fit = Math.min(0.72, (width - 40) / rows[0] / (CARD_WIDTH + 26), room / rows.length / (CARD_HEIGHT + 60));
    let i = 0;
    rows.forEach((count, row) => {
      for (let n = 0; n < count; n++, i++) {
        if (slots[i]) { slots[i].home = { x: width / 2 + (n - (count - 1) / 2) * (CARD_WIDTH + 26) * fit, y: height * 0.46 + (row - (rows.length - 1) / 2) * (CARD_HEIGHT + 60) * fit }; }
      }
    });
    const zoom = touchZoom(width, height, scale);
    for (const button of [again, done]) { button.scale.set(zoom); }
    // beside each other where there's no height for both
    const beside = shapeOf(width, height, scale) === "flat" && again.visible;
    again.position.set(width / 2 - (beside ? 226 : 130) * zoom, height - (beside ? 72 : 128) * zoom);
    done.position.set(width / 2 + (beside ? 46 : -90) * zoom, height - (beside ? 66 : 60) * zoom);
    fitTitle();
    walkout.layout(width, height, scale);
  }

  function createSlot({ card, coins, copy: pulled }: Pull, copies: number): Slot {
    const { rarity } = CARDS[card], shiny = rarity === "rare" || rarity === "super", tone = colorOfCard(card);
    const node = new Container({ eventMode: "static", cursor: "pointer", hitArea: new Rectangle(-CARD_WIDTH / 2, -CARD_HEIGHT / 2, CARD_WIDTH, CARD_HEIGHT) });
    const body = new Container({ eventMode: "none" }), shadow = lightSprite("glow", 0x000000), glow = lightSprite("glow", COLORS.lamp), rays = lightSprite("rays", tone);
    shadow.blendMode = "normal";
    rays.visible = false;
    glow.visible = shiny;
    const back = new Leaf(backPicture, CARD_WIDTH, CARD_HEIGHT), front = art.view(card, pulled), shine = new Leaf(backPicture, CARD_WIDTH, CARD_HEIGHT);
    front.visible = false;
    shine.blendMode = "add";
    shine.paint(rarity === "super" ? 0xffffff : tone, 1);
    body.addChild(back, front, shine);
    const badge = new Container({ visible: false, position: { x: 0, y: CARD_HEIGHT / 2 + 26 } });
    const note = coins ? `Spare: +${coins} coins` : copies > 1 ? `Copy ${copies}` : "New!";
    const text = label(note, 30, { fontWeight: "900", fill: coins ? COLORS.lamp : copies > 1 ? COLORS.text : COLORS.teal });
    text.anchor.set(0.5);
    badge.addChild(new Graphics().roundRect(-text.width / 2 - 20, -24, text.width + 40, 48, 24).fill(COLORS.panel).stroke({ width: 3, color: COLORS.line }), text);
    node.addChild(shadow, rays, glow, body, badge);
    const slot: Slot = {
      card, copy: pulled, note, root: node, body, shadow, glow, rays, back, front, shine, badge, state: "packed", time: 0, way: 1, home: { x: 0, y: 0 }, crooked: (Math.random() - 0.5) * 1.3,
      push: { x: 0, y: 0, vx: 0, vy: 0 }, hovered: false, pressed: false, lean: { x: 0, y: 0 }, phase: Math.random() * 6,
    };
    node.on("pointerdown", () => { slot.pressed = slot.state === "down"; });
    node.on("pointertap", (e) => turn(slot, node.toLocal(e.global).x));
    node.on("pointerover", () => { slot.hovered = true; if (slot.state === "down") { audio.play("cardHover"); } if (slot.state === "up") { cards.addChild(node); } });
    node.on("pointerout", () => { slot.hovered = slot.pressed = false; });
    node.on("pointerupoutside", () => { slot.pressed = false; });
    cards.addChild(node);
    return slot;
  }

  /** Moves one card. `dt` is in seconds. */
  function tickSlot(slot: Slot, index: number, dt: number) {
    const { root: node, body, back, front, shine, shadow, glow, rays, badge, push, lean, home } = slot, { rarity } = CARDS[slot.card];
    slot.time += dt;
    const middle = pack.position;
    let x = home.x, y = home.y, large = 1, lift = 0, yaw = Math.PI, pitch = 0, roll = 0, bright = 0;
    if (slot.state === "packed") {
      const start = DEAL + index * DEAL_GAP, way = clamp((opened - start) / DEAL_SECONDS), flown = 1 - (1 - way) ** 3;
      // they rise a little out of the open wrapper, then fly to their places
      const out = calm ? 0 : smooth((opened - HOLD) / (DEAL - HOLD));
      x = middle.x + (home.x - middle.x) * flown + Math.sin(out * Math.PI) * (index - slots.length / 2) * 5 * (1 - flown);
      y = middle.y + (home.y - middle.y) * flown - Math.sin(way * Math.PI) * 70 - out * 26 * (1 - flown) - index * 2.5 * (1 - flown);
      lift = Math.sin(way * Math.PI);
      roll = (1 - flown) * (index - (slots.length - 1) / 2) * 0.09 * out + Math.sin(way * Math.PI) * slot.crooked * 0.5;
      large = 0.92 / 0.72 * Math.min(1, 0.72 / fit) * (1 - flown) * 0.76 + flown;
      if (opened >= start && index >= dealt) { dealt = index + 1; audio.play("cardDraw", { pitch: 1 + index * 0.05 }); }
      if (way >= 1) { slot.state = "down"; slot.time = 0; if (slots.every(({ state }) => state !== "packed")) { say("Turn them over"); } }
    } else if (slot.state === "down") {
      const hover = slot.hovered && !swipe?.entry;
      lift = calm ? 0 : 0.1 + 0.06 * Math.sin(time * 1.9 + slot.phase) + Math.exp(-slot.time * 7) * 0.2;
      large = slot.pressed ? 0.94 : hover ? 1.06 : 1;
    } else if (slot.state === "flying") {
      const { seconds, turns } = CARDS[slot.card].rarity === "super" ? { seconds: 0.55, turns: 0 } : calm ? { seconds: 0.4, turns: 0 } : FLIP[rarity], way = clamp(slot.time / seconds);
      if (rarity === "super") {
        // from the stage, with its face to you
        const from = walkout.card(), gone = smooth(way);
        x = from.x + (home.x - from.x) * gone;
        y = from.y + (home.y - from.y) * gone;
        large = (from.scale / fit) * (1 - gone) + gone;
        yaw = calm ? 0 : gone * Math.PI * 2;
      } else {
        // a breath backwards, a whirl that slows down, and down onto the table
        const wound = 0.13, spun = way < wound ? -0.045 * Math.sin((way / wound) * Math.PI * 0.5) : -0.045 + 1.045 * (1 - (1 - clamp((way - wound) / (0.9 - wound))) ** 2.4);
        yaw = (1 - spun) * Math.PI * (1 + turns * 2);
        pitch = Math.sin(way * Math.PI) * 0.3;
        lift = smooth(way / 0.32) * (1 - clamp((way - 0.72) / 0.28) ** 2.2) * (rarity === "rare" ? 1.7 : rarity === "uncommon" ? 1.2 : 1);
        roll = Math.sin(way * Math.PI) * 0.07 * slot.way;
        // it glows as its face comes round for good
        bright = rarity === "common" ? 0 : Math.exp(-(((way - 0.62) / 0.17) ** 2)) * (rarity === "rare" ? 0.85 : 0.5);
      }
      if (way >= 1) { land(slot); }
    } else if (slot.state === "charging") {
      const way = clamp(slot.time / FLIP.super.seconds), drawn = smooth(way / 0.55);
      x = home.x + (size.width / 2 - home.x) * drawn;
      y = home.y + (size.height * 0.5 - home.y) * drawn;
      large = 1 + drawn * 0.5 + way ** 4 * 0.9;
      lift = drawn;
      yaw = Math.PI + (calm ? 0 : way ** 2.6 * Math.PI * 9);
      bright = way ** 2;
      if (!calm && Math.random() < dt * 60 * way) { const a = Math.random() * Math.PI * 2, far = 330 - way * 90; sparks.burst(x + Math.cos(a) * far, y + Math.sin(a) * far, { colors: [colorOfCard(slot.card), COLORS.text], count: 2, force: 800, angle: a + Math.PI, spread: 0.1, seconds: 0.4, fall: 0 }); }
      shake(way * 0.4);
      if (way >= 1) { goOnStage(slot); return; }
    } else if (slot.state === "up") {
      const since = slot.time, ring = calm ? 0 : Math.exp(-since * 6) * Math.sin(since * 21), heavy = { common: 0.5, uncommon: 0.75, rare: 1, super: 1 }[rarity];
      yaw = ring * 0.4 * heavy * slot.way;
      pitch = ring * 0.18 * heavy;
      large = (slot.hovered ? 1.05 : 1) * (1 - (calm ? 0 : 0.09 * heavy * Math.exp(-since * 10) * Math.cos(since * 26)));
      bright = rarity === "common" ? 0 : Math.exp(-since * 6) * 0.35 * heavy;
      badge.visible = since > 0.08;
      const grown = clamp((since - 0.08) / 0.16);
      badge.scale.set(1 + (1 - grown) * 0.9 * (calm ? 0 : 1));
      badge.alpha = grown;
    } else { return; }

    // a spring back to its place
    if (dt > 0) {
      const steps = Math.ceil(dt / 0.012), h = dt / steps;
      for (let i = 0; i < steps; i++) {
        push.vx += (-push.x * 300 - push.vx * 17) * h; push.vy += (-push.y * 300 - push.vy * 17) * h;
        push.x += push.vx * h; push.y += push.vy * h;
      }
    }
    // cards lying face down lean towards the mouse
    const near = slot.state === "down" && slot.hovered && pointer && !calm, ease = 1 - Math.exp(-14 * dt);
    lean.x += ((near ? (pointer.x - x) / (CARD_WIDTH * fit) : 0) * 0.85 - lean.x) * ease;
    lean.y += ((near ? (pointer.y - y) / (CARD_HEIGHT * fit) : 0) * 0.7 - lean.y) * ease;

    node.position.set(x + (calm ? 0 : push.x), y + (calm ? 0 : push.y));
    const now = fit * large * (1 + lift * 0.2), ease2 = slot.state === "down" || slot.state === "up" ? 1 - Math.exp(-26 * dt) : 1;
    node.scale.set(node.scale.x + (now - node.scale.x) * ease2);
    node.rotation = roll;
    body.y = -lift * 46;
    const angle = yaw * (slot.state === "up" ? 1 : slot.way) + lean.x, faces = Math.cos(angle) > 0 && slot.state !== "charging"
      // while it whirls both sides are its back: you see what it is on the last half turn
      && (slot.state !== "flying" || rarity === "super" || Math.abs(yaw) < Math.PI / 2);
    front.visible = faces;
    back.visible = !faces;
    if (faces) { front.turn(angle, pitch); } else { back.turn(Math.cos(angle) > 0 ? angle : angle - Math.PI, pitch - lean.y); }
    shine.visible = bright > 0.01;
    shine.alpha = bright;
    const seen = faces ? front.facing() : { yaw: angle, pitch };
    shine.turn(seen.yaw, seen.pitch);
    shadow.scale.set(2.9 + lift * 0.9, 3.9 + lift * 0.9);
    shadow.position.set(lift * 14, 8 + lift * 44);
    shadow.alpha = 0.75 - lift * 0.2;
    if (glow.visible) {
      const up = slot.state === "up";
      glow.tint = up || slot.state === "charging" ? colorOfCard(slot.card) : COLORS.lamp;
      glow.scale.set((5.6 + bright * 3) * (1 + (calm ? 0 : 0.05 * Math.sin(time * 3 + slot.phase))), (7 + bright * 3) * (1 + (calm ? 0 : 0.05 * Math.sin(time * 3 + slot.phase))));
      glow.alpha = up ? 0.75 : slot.state === "packed" ? 0 : 0.6 + 0.2 * Math.sin(time * 3 + slot.phase) + bright;
      rays.visible = up;
      rays.rotation = calm ? 0 : time * 0.22;
      rays.scale.set((rarity === "super" ? 2 : 1.6) * clamp(slot.time / 0.25));
      rays.alpha = rarity === "super" ? 0.8 : 0.5;
    }
  }

  /** The way of a swipe as a blade of light, thin at its end. */
  function drawTrail() {
    trail.clear();
    if (!swipe) { return; }
    swipe.dots = swipe.dots.filter((dot, i, all) => time - dot.time < TRAIL || i === all.length - 1);
    const { dots } = swipe;
    if (dots.length < 2) { return; }
    for (const [width, color, alpha] of [[26, colorOfPack(), 0.28], [14, colorOfPack(), 0.7], [6.5, 0xffffff, 1]]) {
      const left: number[] = [], right: number[] = [];
      dots.forEach((dot, i) => {
        const before = dots[Math.max(0, i - 1)], after = dots[Math.min(dots.length - 1, i + 1)], dx = after.x - before.x, dy = after.y - before.y, long = Math.hypot(dx, dy) || 1;
        const thick = (width / 2) * clamp(1 - (time - dot.time) / TRAIL) * (i / (dots.length - 1)) ** 0.7 * (i === dots.length - 1 ? 0.55 : 1);
        left.push(dot.x - (dy / long) * thick, dot.y + (dx / long) * thick);
        right.unshift(dot.x + (dy / long) * thick, dot.y - (dx / long) * thick);
      });
      const pairs = right.length / 2, back = Array.from({ length: pairs }, (_, i) => [right[i * 2], right[i * 2 + 1]]).flat();
      trail.poly([...left, ...back]).fill({ color, alpha });
    }
  }

  /** Once in a while a light shows how: across the wrapper, from side to side. */
  function drawHint() {
    const way = ((time * 0.62) % 1.5) / 0.55;
    if (!sealed || swipe || ghost >= 0 || way > 1.25) { return; }
    const at = (s: number) => table.toLocal({ x: (s - 0.5) * PACK.width * 1.45, y: (0.5 - s) * PACK.width * 0.62 }, pack);
    for (let i = 0; i < 14; i++) {
      const s = way - i * 0.028;
      if (s < 0 || s > 1) { continue; }
      const { x, y } = at(smooth(s));
      trail.circle(x, y, 7 * (1 - i / 15)).fill({ color: i < 2 ? 0xffffff : COLORS.lamp, alpha: 0.75 * (1 - i / 14) * Math.sin(s * Math.PI) });
    }
  }

  return {
    root,
    isOpen: () => root.visible,
    show(from: BoosterKind, pulls: Pull[], owned: Record<string, number>, canOpenMore: boolean) {
      clear();
      kind = from;
      more = canOpenMore;
      sealed = true;
      reported = false;
      opened = quake = wobble = dealt = 0;
      const paper = new Graphics();
      drawPack(paper, from);
      const picture = art.photo(paper, PACK.width + 8, PACK.height + 8, 2);
      // the border is half outside
      wrapper = { picture, leaf: new Leaf(picture, PACK.width, PACK.height) };
      pack.addChild(wrapper.leaf, slit);
      backPicture = art.photo(cardBack(packColor(from)), CARD_WIDTH, CARD_HEIGHT, 1.5);
      slots = pulls.map((pull, i) => {
        // the same card can come twice in one booster
        const later = pulls.slice(i + 1).filter(({ card, coins }) => card === pull.card && !coins).length;
        return createSlot(pull, (owned[pull.card] ?? 0) - later);
      });
      // the first one is on top
      for (const slot of [...slots].reverse()) { cards.addChild(slot.root); }
      // everything that needs a shader is drawn once now, so nothing stutters when it matters
      const all = new Container();
      all.addChild(...pulls.map(({ card, copy }) => art.view(card, copy)));
      if (pulls.some(({ card }) => CARDS[card].rarity === "super")) { all.addChild(walkout.warmUp()); }
      art.photo(all, 8, 8).destroy(true);
      pack.visible = true;
      root.visible = true;
      buttons();
      say(from === "energy" ? "Energy booster: swipe to rip it open" : `${PLANETS[from].name} booster: swipe to rip it open`);
      this.tick(0);
    },
    hide,
    /** What Space does: open it, turn the next card, then the main button. */
    press() {
      if (walkout.isOpen()) { return walkout.press(); }
      if (sealed) {
        if (ghost < 0) { swipe = { id: -1, dots: [], entry: null }; ghost = 0; moveSwipe(pack.position.x - 260, pack.position.y + 125); }
        return;
      }
      const card = next();
      if (card) { turn(card); } else if (!landed()) { return; } else if (more) { actions.again(kind); } else { hide(); actions.done(); }
    },
    layout,
    tick(dt: number) {
      if (!root.visible) { return; }
      time += dt;
      walkout.tick(dt);
      const onStage = walkout.isOpen();
      for (const each of [dim, table, title, trail]) { each.visible = !onStage; }
      if (onStage) { return; }
      const middle = pack.position;
      if (ghost >= 0) {
        // Space cuts it from the lower left to the upper right
        ghost = Math.min(1, ghost + dt / 0.16);
        moveSwipe(middle.x + (ghost - 0.5) * 520, middle.y - (ghost - 0.5) * 250);
        if (ghost >= 1 || !sealed) { ghost = -1; endSwipe(); }
      }
      if (sealed) {
        wobble = Math.max(0, wobble - dt * 2.4);
        const over = pointer && !calm ? { x: (pointer.x - middle.x) / size.width, y: (pointer.y - middle.y) / size.height } : { x: 0, y: 0 };
        wrapper.leaf.turn((calm ? 0 : Math.sin(time * 1.1) * 0.22) + over.x * 0.9, (calm ? 0 : Math.sin(time * 0.8) * 0.08) + over.y * 0.6);
        pack.rotation = calm ? 0 : Math.sin(time * 1.7) * 0.025 + Math.sin(wobble * 26) * wobble * 0.09;
        pack.scale.set(Math.min(1.25 * touchZoom(size.width, size.height, pixels), (size.height * 0.62) / PACK.height, (size.width * 0.62) / PACK.width) * (1 + (calm ? 0 : Math.sin(time * 3) * 0.012)));
        slit.alpha = swipe?.entry ? 1 : Math.max(0, slit.alpha - dt * 5);
      } else { opened += dt; }

      // light out of the open wrapper
      const lit = sealed ? 0.35 + 0.08 * Math.sin(time * 2) : smooth(opened / HOLD) * (1 - smooth((opened - DEAL) / 0.7));
      for (const each of [aura, beams]) { each.position.copyFrom(middle); each.tint = sealed ? colorOfPack() : mixColor(colorOfPack(), 0xffffff, 0.45); }
      aura.scale.set(sealed ? 6.4 : 6 + 4 * lit);
      aura.alpha = lit * (calm ? 0.6 : 1);
      beams.visible = !sealed && lit > 0.01;
      beams.scale.set(1 + 2 * smooth(opened / 0.5));
      beams.rotation = time * 0.5;
      beams.alpha = lit * 0.9;

      const held = opened < HOLD ? 0.12 : 1;
      pieces = pieces.filter((piece) => {
        const { node } = piece, h = dt * held;
        node.x += piece.vx * h; node.y += piece.vy * h;
        piece.vy += 1500 * h;
        node.rotation += piece.spin * h;
        node.alpha = 1 - smooth((opened - 0.75) / 0.35);
        if (node.alpha > 0) { return true; }
        node.destroy({ children: true });
        return false;
      });
      cards.visible = !sealed;
      const charging = slots.find(({ state }) => state === "charging");
      veil.alpha += ((charging ? 0.82 : 0) - veil.alpha) * (1 - Math.exp(-9 * dt));
      veil.visible = veil.alpha > 0.01;
      if (!sealed) { slots.forEach((slot, i) => tickSlot(slot, i, dt)); }
      sparks.tick(dt);
      under.tick(dt);
      drawTrail();
      drawHint();
      pop = Math.max(0, pop - dt * 5);
      title.scale.set(wide * (1 + (calm ? 0 : pop * 0.18)));
      quake = Math.max(0, quake - dt * 3);
      const rough = quake * quake * 14;
      table.position.set(Math.sin(time * 81) * rough, Math.sin(time * 95 + 1) * rough);
    },
  };
}
