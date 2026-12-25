import { Assets, Container, FillGradient, Graphics, Mesh, Point, RenderTexture, Sprite, Text, Texture, type Application } from "pixi.js";
import { CARDS, PLANETS, TRIGGERS, abilitiesOf, colorOf, effectText, gearText, keywordName, recycled, type Card } from "../shared/cards.js";
import { TOP_GRADE, WEAR_LOOKS, type Copy } from "../shared/grading.js";
import { LEAN, createFoil, foilGeometry, hasFoil } from "./foil.js";
import { Leaf, half } from "./leaf.js";
import { drawSetSymbol } from "./setSymbol.js";
import { PALETTE, mixColor as mix } from "./style.js";
import { drawTiming, COLORS, label, term, termTags } from "./theme.js";
import { drawCase, drawWear } from "./wear.js";

/** Card pictures are drawn once at this size, then shown at any scale. */
export const CARD_WIDTH = 300;
export const CARD_HEIGHT = 416;

/** Where a rare card's figure stands: how wide it is, and how far above the middle. */
export const FIGURE = { size: 279, y: -66 };

const gradient = (colors: number[], diagonal = false) => new FillGradient({
  type: "linear", start: { x: 0, y: 0 }, end: { x: diagonal ? 1 : 0, y: 1 }, textureSpace: "local",
  colorStops: colors.map((color, i) => ({ offset: i / (colors.length - 1), color })),
});

export type CardArt = ReturnType<typeof createCardArt>;

/** The border of common cards, and where their picture ends. */
const BLACK = 0x050409, PLAIN_END = 235;
/** Where the text of a card starts, and how wide it may be. */
const LEFT = 22, READ = 256;
/** The sign of its century, in the bottom left corner: how wide it is, and its middle. */
const SIGN = { size: 22, x: LEFT + 11, y: 392 };

const spaced = (name: string) => term(name.replace(" ", "\u00a0"));
/** What a card or a Gear's slip says, in full lines. */
const sentence = (text: string, keyword: number) => label(text, 22, {
  fontWeight: "600", padding: 6, wordWrap: true, wordWrapWidth: READ, lineHeight: 25, tagStyles: { ...termTags(keyword), t: { fill: COLORS.lamp, fontWeight: "800" } },
});

/** Its keywords as labels, from `x` on. Returns where the next thing goes. */
function addKeywords(row: Container, card: Card, x: number): number {
  const color = colorOf(card);
  for (const [ability, value] of abilitiesOf(card)) {
    const text = label(keywordName(ability, value), 27, { fontWeight: "900" });
    const width = text.width + 36;
    text.anchor.set(0.5);
    text.position.set(x + width / 2, 22);
    row.addChild(new Graphics().roundRect(x, 0, width, 44, 16).fill(mix(color, COLORS.panel, 0.55)).stroke({ width: 3, color: mix(color, 0xffffff, 0.5) }), text);
    x += width + 8;
  }
  return x;
}

/** An Action's own price in a lamp-colored label, so it can't be taken for the card's. */
function addPrice(row: Container, { action }: Card, from: number) {
  const parts = new Container();
  let x = 16;
  const word = (text: string, fill: number) => {
    const node = label(text, 25, { fontWeight: "900", fill });
    node.anchor.set(0, 0.5);
    node.position.set(x, 22);
    parts.addChild(node);
    x += node.width + 9;
  };
  word(action.showdown ? "Showdown Action" : "Action", COLORS.lamp);
  if (action.cost) {
    const cost = label(String(action.cost), 25, { fontWeight: "900", fill: 0x2a1a20 });
    cost.anchor.set(0.5);
    cost.position.set(x + 16, 22);
    parts.addChild(new Graphics().circle(x + 16, 22, 17).fill(COLORS.lamp), cost);
    x += 41;
  }
  for (const [planet, count] of recycled(action)) {
    for (let i = 0; i < count; i++) {
      parts.addChild(new Graphics().circle(x + 14, 22, 14).fill(PLANETS[planet].color).stroke({ width: 2.5, color: mix(PLANETS[planet].color, 0xffffff, 0.6) }).circle(x + 9, 17, 4.5).fill({ color: 0xffffff, alpha: 0.7 }));
      x += 36;
    }
  }
  if (action.exhaust) { word("Exhaust", COLORS.text); }
  if (action.sacrifice) { word(action.sacrifice === "self" ? "Sacrifice this" : "Sacrifice another", COLORS.text); }
  parts.addChildAt(new Graphics().roundRect(0, 0, x + 7, 44, 16).fill(0x3a2a20).stroke({ width: 3, color: COLORS.lamp }), 0);
  parts.x = from;
  row.addChild(parts);
}

export function createCardArt(app: Application) {
  /** Whole cards, and for rares only what's printed on top: the rest is a shader. */
  const cards = new Map<string, Texture>();
  const views = new Set<CardView>();

  /*
   * The paintings are files, made by `scripts/art/` (see Documentation/ArtDirection/CARD_ILLUSTRATION_GUIDE.md), and
   * loaded when a card is first shown. Until one arrives the card has only its planet's light.
   */
  const paintings = new Map<string, Promise<unknown>>();
  const load = (name: string) => Assets.load<Texture>({ src: new URL(`assets/cards/${name}.webp`, document.baseURI).href, data: { autoGenerateMipmaps: true } });
  const warn = (id: string) => (err: unknown) => { console.warn(`No picture for ${id}`, err); };

  /** What stands in the window of a rare card: its figure, how close each point of it is, and the world behind. */
  const subjects = new Map<string, { figure: RenderTexture; depth: RenderTexture; back: RenderTexture }>();
  function subjectOf(id: string) {
    let subject = subjects.get(id);
    if (!subject) {
      const empty = (width: number, height: number) => RenderTexture.create({ width, height, autoGenerateMipmaps: true });
      subject = { figure: empty(512, 512), depth: empty(128, 128), back: empty(360, 499) };
      const { figure, depth, back } = subject;
      const fill = (target: RenderTexture, container: Container, clearColor: [number, number, number, number]) => {
        app.renderer.render({ container, target, clearColor });
        target.source.updateMipmaps();
      };
      const { planet } = CARDS[id];
      const [r, g, b] = [16, 8, 0].map((shift) => ((mix(planet ? PLANETS[planet].color : COLORS.lamp, PALETTE.void, 0.8) >> shift) & 255) / 255);
      fill(figure, new Container(), [0, 0, 0, 0]);
      fill(depth, new Container(), [0, 0, 0, 1]);
      fill(back, new Container(), [r, g, b, 1]);
      paintings.set(id, Promise.all([load(id), load(`${id}-z`), load(`${id}-back`)]).then((loaded) => {
        [figure, depth, back].forEach((target, i) => { fill(target, new Sprite(loaded[i]), [0, 0, 0, i ? 1 : 0]); });
        void Assets.unload(loaded.map((texture) => texture.label)).catch(() => {});
      }).catch(warn(id)));
      subjects.set(id, subject);
    }
    return subject;
  }

  /** The framed picture of a card without a shader. It melts into the panel, or ends in a straight line if it's `plain`. */
  function drawPicture(color: number, painting: Texture | null, plain: boolean): Container[] {
    const box = { x: 11, y: 11, w: CARD_WIDTH - 22, h: 229, r: 15 };
    const mask = new Graphics().roundRect(box.x, box.y, box.w, box.h, box.r).fill(0xffffff);
    if (plain) { mask.clear().roundRect(box.x, box.y, box.w, 60, box.r).rect(box.x, box.y + 30, box.w, PLAIN_END - box.y - 30).fill(0xffffff); }
    const art = new Container({ mask });
    art.addChild(new Graphics().rect(box.x, box.y, box.w, box.h).fill(gradient([mix(color, PALETTE.void, 0.86), mix(color, PALETTE.void, 0.62), COLORS.panel])));
    if (painting) {
      const picture = new Sprite({ texture: painting, anchor: 0.5, x: box.x + box.w / 2, y: box.y + box.h / 2 });
      picture.scale.set(Math.max(box.w / painting.width, box.h / painting.height));
      art.addChild(picture);
    }
    if (plain) { return [mask, art, new Graphics().rect(10, PLAIN_END, CARD_WIDTH - 20, 5).fill(BLACK)]; }
    art.addChild(new Graphics().rect(box.x, 186, box.w, 55).fill(new FillGradient({
      type: "linear", start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, textureSpace: "local",
      colorStops: [{ offset: 0, color: "rgba(23,18,38,0)" }, { offset: 1, color: "rgba(23,18,38,1)" }],
    })));
    return [mask, art];
  }

  function draw(card: Card, painting: Texture | null = null): Container {
    const root = new Container();
    const { color, name: planetName } = card.planet ? PLANETS[card.planet] : { color: COLORS.lamp, name: "Café" };
    if (card.rarity === "super") {
      // no panel: the picture goes on underneath and only darkens, inside the gold lines
      root.addChild(new Graphics().roundRect(14, 222, CARD_WIDTH - 28, CARD_HEIGHT - 236, 14).fill(new FillGradient({
        type: "linear", start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, textureSpace: "local",
        colorStops: [{ offset: 0, color: "rgba(8,4,20,0)" }, { offset: 0.17, color: "rgba(8,4,20,0.74)" }, { offset: 1, color: "rgba(8,4,20,0.8)" }],
      })));
    } else if (hasFoil(card.id)) {
      // nearly full art: the picture goes on behind the text, darker, without an edge
      root.addChild(new Graphics().roundRect(9, 200, CARD_WIDTH - 18, CARD_HEIGHT - 209, 17).fill(new FillGradient({
        type: "linear", start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, textureSpace: "local",
        colorStops: [{ offset: 0, color: "rgba(17,12,30,0)" }, { offset: 0.2, color: "rgba(17,12,30,0.66)" }, { offset: 0.45, color: "rgba(17,12,30,0.74)" }, { offset: 1, color: "rgba(17,12,30,0.66)" }],
      })));
    } else {
      const common = card.rarity === "common", inside = new Graphics().roundRect(10, 10, CARD_WIDTH - 20, CARD_HEIGHT - 20, 16).fill(COLORS.panel);
      const outside = new Graphics().roundRect(0, 0, CARD_WIDTH, CARD_HEIGHT, 24).fill(common ? BLACK : mix(color, PALETTE.void, 0.86));
      // commons are plain printed cards: a black border, and a picture with a straight end. Uncommons have a line of silver,
      // their planet's color around the picture, and the picture melts into the text
      if (!common) { outside.roundRect(2, 2, CARD_WIDTH - 4, CARD_HEIGHT - 4, 22).stroke({ width: 4.5, fill: gradient([0xf4f0ff, 0x8f86b8, 0xe6deff, 0x6e6596, 0xd8d0f8], true) }); }
      root.addChild(outside, inside, ...drawPicture(color, painting, common));
      if (!common) { root.addChild(new Graphics().roundRect(10, 10, CARD_WIDTH - 20, CARD_HEIGHT - 20, 16).stroke({ width: 1.5, color: mix(color, PALETTE.plum, 0.45), alpha: 0.8 })); }
    }

    const add = (text: string, size: number, x: number, y: number, options = {}) => {
      const node = label(text, size, { align: "center", ...options });
      node.anchor.set(0.5);
      node.position.set(x, y);
      root.addChild(node);
      return node;
    };
    // everything you read starts at the same left edge
    const write = (text: string, size: number, y: number, options = {}) => {
      const node = add(text, size, LEFT, y, options);
      node.anchor.set(0, 0.5);
      node.scale.set(Math.min(1, READ / node.width));
    };
    write(card.name, 30, 259, { fontWeight: "800" });
    const type = card.type === "monster" ? "Monster" : card.type === "gear" ? "Gear" : card.type === "energy" ? "Energy" : card.showdown ? "Showdown Trick" : "Trick";
    // only what it is: which planet it's from shows in its colors
    write(type, 18, 283, { fill: mix(color, 0xffffff, 0.5) });
    // what's below that shares the room down to the edge: keywords as labels, then the text
    const keyword = mix(color, 0xffffff, 0.5);
    const lines: Container[] = [];
    /** Labels next to each other, as wide as the card at most. */
    const addRow = (row: Container) => {
      row.scale.set(Math.min(1, READ / row.width));
      const holder = new Container();
      holder.addChild(row);
      lines.push(holder);
    };
    const pills = (card.type === "monster" || card.action) && card.abilities;
    if (pills || card.action) {
      const row = new Container();
      const x = pills ? addKeywords(row, card, 0) : 0;
      if (card.action) { addPrice(row, card, x); }
      addRow(row);
    }
    if (card.action) { lines.push(sentence(effectText(card.action.effect, spaced), keyword)); }
    // Always the same two parts: when it happens, then what happens
    if (card.trigger) { lines.push(sentence(`<t>${TRIGGERS[card.trigger].name}:</t> ${effectText(card.effect, spaced)}`, keyword)); }
    if (card.type === "energy") {
      for (const line of [`<t>Each turn:</t> ${term("1 energy")}`, `<t>Recycle:</t> ${term(`1 ${planetName} Power`)}`]) {
        lines.push(label(line, 20, { fontWeight: "600", padding: 6, tagStyles: { ...termTags(keyword), t: { fill: COLORS.lamp, fontWeight: "800" } } }));
      }
    }
    const room = 79, gap = 5;
    /** How tall it all is at the scale `k`. Smaller text gets longer lines, so it always uses the whole width. */
    const tall = (k: number) => {
      for (const line of lines) { if (line instanceof Text && line.style.wordWrap) { line.style.wordWrapWidth = READ / k; } }
      return (lines.reduce((sum, line) => sum + line.height + gap, -gap)) * k;
    };
    let fit = 1;
    while (tall(fit) > room && fit > 0.5) { fit -= 0.03; }
    const total = tall(fit);
    let y = 296 + Math.min(5, (room - total) / 2);
    for (const line of lines) {
      const { height } = line;
      line.scale.set(fit);
      line.position.set(LEFT, y);
      y += (height + gap) * fit;
      root.addChild(line);
    }

    root.addChild(drawSetSymbol(new Graphics(), card.century, SIGN.x, SIGN.y, SIGN.size, keyword, COLORS.panel));
    if (card.type === "energy") { return root; }
    root.addChild(new Graphics().circle(42, 42, 31).fill(COLORS.panel).circle(42, 42, 27).fill(COLORS.lamp));
    add(String(card.cost), 38, 42, 42, { fill: 0x2a1a20, fontWeight: "900" });
    // its Power cost: a planet for each, in a column so they show when cards overlap in the hand
    const powers = recycled(card).flatMap(([planet, count]) => Array.from({ length: count }, () => PLANETS[planet].color));
    if (powers.length) {
      const g = new Graphics().roundRect(21, 66, 42, 12 + powers.length * 38, 21).fill(COLORS.panel);
      powers.forEach((tone, i) => {
        const y = 94 + i * 37;
        g.circle(42, y, 15).fill(tone).circle(37, y - 5, 5).fill({ color: 0xffffff, alpha: 0.7 }).circle(42, y, 16).stroke({ width: 2.5, color: mix(tone, 0xffffff, 0.6) });
      });
      // back over the column
      g.circle(42, 42, 27).fill(COLORS.lamp);
      root.addChildAt(g, root.children.length - 1);
    }
    if (card.type !== "trick") {
      root.addChild(new Graphics().roundRect(227, 11, 62, 62, 18).fill(COLORS.panel).roundRect(231, 15, 54, 54, 15).fill(color));
      add(card.type === "gear" ? `+${card.power}` : String(card.power), card.type === "gear" ? 30 : 36, 258, 42, { fill: 0xffffff, fontWeight: "900", stroke: { color: 0x1a1326, width: 5 } });
    } else {
      const badge = drawTiming(new Graphics(), card.showdown);
      badge.position.set(258, 42);
      root.addChild(badge);
    }
    return root;
  }

  function cardTexture(id: string): Texture {
    let texture = cards.get(id);
    if (!texture) {
      const target = RenderTexture.create({ width: CARD_WIDTH, height: CARD_HEIGHT, resolution: 1.5, antialias: true, autoGenerateMipmaps: true });
      const print = (painting: Texture | null) => {
        const picture = draw(CARDS[id], painting);
        app.renderer.render({ container: picture, target, clearColor: [0, 0, 0, 0] });
        target.source.updateMipmaps(); // without this the small sizes are blank
        picture.destroy({ children: true });
      };
      print(null);
      if (!hasFoil(id)) {
        paintings.set(id, load(id).then((painting) => {
          print(painting);
          void Assets.unload(painting.label).catch(() => {});
        }).catch(warn(id)));
      }
      texture = target;
      cards.set(id, texture);
    }
    return texture;
  }

  /**
   * What a Gear gives its wearer, on a slip that looks out from under the wearer's card: its Power, its keywords and what it
   * can do, and nothing else. Its top left corner is where the card ends, and its upper edge lies behind it.
   */
  function gearSlip(id: string): Container & { tall: number } {
    const card = CARDS[id], color = colorOf(card), keyword = mix(color, 0xffffff, 0.5);
    const root = new Container(), row = new Container(), lines: Container[] = [row];
    // a round look at the Gear itself says which one it is
    const picture = hasFoil(id) ? new Sprite({ texture: subjectOf(id).figure, anchor: 0.5, width: 66, height: 66 }) : new Sprite(cardTexture(id));
    const view = new Container({ x: 25, y: 22 }), mask = new Graphics().circle(0, 0, 25).fill(0xffffff);
    if (!hasFoil(id)) { picture.scale.set(0.3); picture.position.set(-CARD_WIDTH * 0.15, -125 * 0.3); }
    picture.mask = mask;
    view.addChild(new Graphics().circle(0, 0, 25).fill(mix(color, PALETTE.void, 0.72)), picture, mask, new Graphics().circle(0, 0, 25).stroke({ width: 3, color: keyword }));
    const power = label(`+${card.power}`, 30, { fontWeight: "900", stroke: { color: 0x1a1326, width: 5 } });
    power.anchor.set(0.5);
    power.position.set(87, 22);
    row.addChild(view, new Graphics().roundRect(60, -2, 54, 48, 14).fill(color), power);
    addKeywords(row, card, 124);
    const words = gearText(card);
    if (words) { lines.push(sentence(`${card.trigger === "worn" ? "" : `<t>${TRIGGERS[card.trigger].name}:</t> `}${effectText(words, spaced)}`, keyword)); }
    if (card.action) {
      const price = new Container();
      addPrice(price, card, 0);
      lines.push(price, sentence(effectText(card.action.effect, spaced), keyword));
    }
    let y = 14;
    for (const line of lines) {
      if (!(line instanceof Text)) { line.scale.set(Math.min(0.86, READ / line.width)); }
      line.position.set(LEFT, y);
      y += line.height + 7;
      root.addChild(line);
    }
    const tall = y + 6, back = new Graphics();
    back.roundRect(7, -40, CARD_WIDTH - 14, tall + 40, 22).fill(mix(color, PALETTE.void, 0.8)).stroke({ width: 4, color: mix(color, PALETTE.plum, 0.25) });
    back.roundRect(12, -40, CARD_WIDTH - 24, tall + 35, 17).stroke({ width: 1.5, color: keyword, alpha: 0.3 });
    // the card above throws a shadow on it
    for (let i = 0; i < 5; i++) { back.rect(9, 0, CARD_WIDTH - 18, 2 + i * 2.5).fill({ color: PALETTE.void, alpha: 0.16 }); }
    root.addChildAt(back, 0);
    return Object.assign(root, { tall });
  }

  const wears = new Map<string, Texture>();
  /** The wear of a copy, to lay over its card. Copies share a few looks per grade. */
  function wearTexture({ id, grade }: Copy): Texture {
    const key = `${grade}/${id % WEAR_LOOKS}`;
    let texture = wears.get(key);
    if (!texture) {
      const wear = drawWear(grade, id % WEAR_LOOKS);
      texture = RenderTexture.create({ width: CARD_WIDTH, height: CARD_HEIGHT, resolution: 1.5, autoGenerateMipmaps: true });
      app.renderer.render({ container: wear, target: texture as RenderTexture, clearColor: [0, 0, 0, 0] });
      texture.source.updateMipmaps();
      wear.shader?.destroy();
      wear.destroy();
      wears.set(key, texture);
    }
    return texture;
  }

  let time = 0;
  /** Where the mouse is. Null on touchscreens: rares only sway there. */
  let mouse: Point | null = null;
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  /** A card on screen, around its middle. Rares lean with the mouse and sway a little by themselves. */
  class CardView extends Container {
    private look = "";
    private foil: ReturnType<typeof createFoil> | null = null;
    private tilt = { x: 0, y: 0 };
    private phase = Math.random() * 6;
    /** How far it's turned over, in radians. */
    private turned = { yaw: 0, pitch: 0 };

    constructor(id?: string, copy?: Copy) {
      super();
      views.add(this);
      if (id) { this.show(id, copy); }
    }

    /** With a copy it's shown as worn as that is, and in its case if it's graded. Else it's like new. */
    show(id: string, copy: Copy | null = null) {
      const look = `${id}/${copy ? `${copy.id}/${copy.grade}/${copy.graded}` : ""}`;
      if (look === this.look) { return; }
      this.look = look;
      this.clear();
      const texture = cardTexture(id);
      const wear = copy && copy.grade < TOP_GRADE ? wearTexture(copy) : null;
      if (hasFoil(id)) {
        this.foil = createFoil(id, subjectOf(id), texture, wear ?? Texture.EMPTY);
        this.addChild(new Mesh({ geometry: foilGeometry, shader: this.foil.shader }));
      } else {
        this.addChild(new Sprite({ texture, anchor: 0.5 }));
        if (wear) { this.addChild(new Sprite({ texture: wear, anchor: 0.5 })); }
      }
      if (copy?.graded) { this.addChild(drawCase(copy)); }
    }

    /** Turns it in space, in radians. Show something else while its back is to you. */
    turn(yaw: number, pitch = 0) {
      this.turned = { yaw: half(yaw), pitch: half(pitch) };
      if (this.foil) { this.place(); return; }
      for (const [i, child] of [...this.children].entries()) {
        // flat cards are sprites until they turn for the first time
        if (child instanceof Sprite && (yaw || pitch)) {
          this.addChildAt(new Leaf(child.texture, CARD_WIDTH, CARD_HEIGHT), i);
          child.destroy();
        }
      }
      for (const child of this.children) { if (child instanceof Leaf) { child.turn(yaw, pitch); } }
    }

    /** How far it's turned now, in radians, with its own swaying. */
    facing() { return { yaw: this.turned.yaw + this.tilt.x * LEAN, pitch: this.turned.pitch + this.tilt.y * LEAN }; }

    private place() {
      const { uniforms } = this.foil;
      uniforms.uTilt[0] = this.tilt.x + this.turned.yaw / LEAN;
      uniforms.uTilt[1] = this.tilt.y + this.turned.pitch / LEAN;
    }

    private clear() {
      for (const child of this.removeChildren()) { child.destroy({ children: true }); }
      this.foil?.shader.destroy();
      this.foil = null;
    }

    private onScreen() {
      for (let node: Container = this; node.visible; node = node.parent) {
        if (node === app.stage) { return true; }
        if (!node.parent) { return false; }
      }
      return false;
    }

    /** Leans the card, if it can and is on screen. */
    lean(dt: number) {
      if (!this.foil || !this.onScreen()) { return; }
      const { a, b, tx, ty } = this.worldTransform;
      const size = Math.hypot(a, b);
      let x = 0, y = 0;
      if (mouse && size > 0) {
        x = (mouse.x - tx) / (size * CARD_WIDTH * 0.5);
        y = (mouse.y - ty) / (size * CARD_HEIGHT * 0.5);
        // most with the mouse at the card's edge, less from farther away
        const far = Math.max(1, Math.hypot(x, y)) ** 1.6;
        x /= far;
        y /= far;
      }
      const sway = (calm ? 0.12 : 0.6) * (1 - 0.8 * Math.min(1, Math.hypot(x, y)));
      x += Math.sin(time * 0.9 + this.phase) * sway;
      y += Math.sin(time * 0.67 + this.phase * 1.3) * sway * 0.7;
      const ease = 1 - Math.exp(-9 * dt);
      this.tilt.x += (x - this.tilt.x) * ease;
      this.tilt.y += (y - this.tilt.y) * ease;
      this.place();
      this.foil.uniforms.uTime = calm ? time * 0.4 : time;
    }

    override destroy(options?: Parameters<Container["destroy"]>[0]) {
      views.delete(this);
      this.clear();
      super.destroy(options);
    }
  }

  addEventListener("pointermove", (e) => {
    if (e.pointerType === "touch") { mouse = null; return; }
    app.renderer.events.mapPositionToPoint(mouse ??= new Point(), e.clientX, e.clientY);
  });
  app.ticker.add(({ deltaMS }) => {
    const dt = Math.min(0.1, deltaMS / 1000);
    time += dt;
    for (const view of views) { view.lean(dt); }
  });

  return {
    /** A still picture of something drawn around its middle, which is destroyed after. For the 3D scene. */
    photo(node: Container, width: number, height: number, resolution = 1): Texture {
      const texture = RenderTexture.create({ width, height, resolution, antialias: true, autoGenerateMipmaps: true });
      const holder = new Container();
      node.position.set(width / 2, height / 2);
      holder.addChild(node);
      app.renderer.render({ container: holder, target: texture, clearColor: [0, 0, 0, 0] });
      texture.source.updateMipmaps();
      holder.destroy({ children: true });
      return texture;
    },
    gearSlip,
    /** What a card shows, in a square `size` wide around its middle, to be cut round. */
    window(id: string, size: number): Sprite {
      if (hasFoil(id)) { return new Sprite({ texture: subjectOf(id).figure, anchor: 0.5, width: size * 1.3, height: size * 1.3 }); }
      const picture = new Sprite({ texture: cardTexture(id), scale: size / 190 });
      picture.position.set((-CARD_WIDTH / 2) * picture.scale.x, -125 * picture.scale.x);
      return picture;
    },
    /** What stands in the window of a rare card, alone. It's square, and `FIGURE` says where it is on the card. */
    figure: (id: string): Texture => subjectOf(id).figure,
    /** Waits until the paintings of these cards are there. */
    ready: (ids: string[]) => Promise.all(ids.map((id) => { cardTexture(id); if (hasFoil(id)) { subjectOf(id); } return paintings.get(id); })),
    /** Whether its picture is already drawn. */
    has: (id: string) => cards.has(id),
    /** A card to put on screen. Destroy it with its parent, or it stays in memory. */
    view: (id?: string, copy?: Copy) => new CardView(id, copy),
  };
}

export type CardView = ReturnType<CardArt["view"]>;
