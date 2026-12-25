import { Container, Graphics, Mesh, MeshGeometry, Rectangle, type Texture } from "pixi.js";
import { sellPrice } from "../shared/collection.js";
import { PRIZED, TOP_GRADE, gradeName } from "../shared/grading.js";
import { CARD_HEIGHT, CARD_WIDTH, type CardArt } from "./cardArt.js";
import { split, through, type Dot } from "./cut.js";
import { ENVELOPE, MACHINE, SEAL_COLORS, createEnvelope, createMachine } from "./gradingMachine.js";
import { Leaf } from "./leaf.js";
import { audio } from "./sound.js";
import { createSparks, lightSprite } from "./sparks.js";
import { COLORS, label } from "./theme.js";
import { gradeColor } from "./wear.js";
import { touchZoom } from "./screen.js";
import { Button } from "./widgets.js";

/** What the server answers: the copy, what it was and what it is now. */
export interface Graded { card: string; id: number; from: number; grade: number; }

/** When what happens in the machine starts, in seconds: the card falls in, the lens goes over it, the shutter comes down, a stamp, and the envelope comes out and up. */
const FALL = 0.45, SCAN = 1.15, SHUT = 3.35, STAMP = 3.75, OUT = 4.2, RISE = 4.75, SEALED = 5.4;
/** Seconds until the flap is open and the card is out, and the same when it's ripped. */
const UNFOLD = 1.15, RIPPED = 0.6;
/** Seconds until the first lamp, for each lamp up to what the card looks like, to hold the breath, and for each lamp of luck. */
const LOOK = 0.55, LAMP = 0.13, HOLD = 0.9, LUCK = 0.6;
const LAMP_GAP = 46;
/** How large the card is behind the glass, and how much the lens magnifies it there. */
const SMALL = 0.78, LENS = { r: 56, zoom: 2.1 };
/** How much of the envelope's width a swipe has to go through: out on the other side, or when it's let go inside. */
const ENOUGH = { through: 0.4, inside: 0.55 };
/** Seconds a swipe stays visible, and how far a finger can move in a tap. */
const TRAIL = 0.17, TAP = 12;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** Past its goal and back. */
const spring = (x: number) => { const t = clamp(x) - 1; return 1 + t * t * (2.7 * t + 1.7); };

/**
 * A card gets its grade: it falls into the machine, which looks at it from all sides and hands it out in a sealed
 * envelope. A tap opens the flap, a swipe rips it. Then ten lamps light up one by one, and maybe go on.
 */
export function createGrading(art: CardArt) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches, touch = matchMedia("(pointer: coarse)").matches;
  const root = new Container({ visible: false, eventMode: "static" });
  const dim = new Graphics();
  const title = label("", 34, { fontWeight: "900" });
  title.anchor.set(0.5);
  const detail = label("", 19, { align: "center", lineHeight: 26 });
  detail.anchor.set(0.5, 0);
  const skip = label("", 16, { fill: COLORS.muted });
  skip.anchor.set(0.5);
  /** All that shakes. */
  const stage = new Container();
  const aura = lightSprite("glow", COLORS.violet), rays = lightSprite("rays", 0xffffff);
  const outside = new Container(), machine = createMachine(), lens = new Container(), lensMask = new Graphics(), beam = new Graphics();
  const view = art.view(), magnified = art.view();
  const envelope = createEnvelope(), behind = new Container(), before = new Container(), wrap = new Container(), halves = new Container();
  const lamps = new Graphics(), trail = new Graphics(), slit = new Graphics();
  const under = createSparks(calm), sparks = createSparks(calm);
  const done = new Button("Done", 220, 58, "primary", hide);
  lens.addChild(magnified, lensMask);
  magnified.mask = lensMask;
  behind.addChild(envelope.back);
  before.addChild(envelope.front, envelope.flap, envelope.seal);
  stage.addChild(aura, rays, under.root, outside, machine.root, behind, before, wrap, halves, lamps, sparks.root);
  root.addChild(dim, stage, title, detail, skip, trail, done);
  for (const each of [stage, lens, trail]) { each.eventMode = "none"; }

  type Phase = "machine" | "sealed" | "unfolding" | "ripped" | "lamps" | "done";
  let phase: Phase = "done", result: Graded = null;
  /** Seconds in the phase, and altogether. */
  let time = 0, clock = 0, lit = 0, flash = 0, quake = 0, wobble = 0, pop = 0, beat = 0;
  let size = { width: 1280, height: 720 }, pixels = 1, scale = 0.7, zoom = 1, fit = 0.8, paperFit = 0.9;
  let home = { x: 640, y: 300 }, middle = { x: 640, y: 340 };
  /** The closed envelope as one picture. */
  let paper: { picture: Texture; leaf: Leaf } | null = null;
  let pieces: { node: Container; vx: number; vy: number; spin: number }[] = [];
  let swipe: { id: number; dots: { x: number; y: number; time: number }[]; entry: Dot | null; far: number } | null = null, pointer: Dot | null = null;

  const shake = (force: number) => { if (!calm) { quake = Math.max(quake, force); } };
  const say = (text: string, color: number = COLORS.text) => { title.text = text; title.style.fill = color; pop = 1; fitTitle(); };
  const lampFit = () => Math.min(zoom, (size.width - 40) / (LAMP_GAP * 10));
  const lampAt = (i: number) => ({ x: size.width / 2 + (i - 4.5) * LAMP_GAP * lampFit(), y: home.y + (CARD_HEIGHT / 2) * scale + 48 * zoom });

  function go(next: Phase) {
    phase = next;
    time = 0;
    beat = 0;
    machine.root.visible = next === "machine";
    outside.visible = next === "machine";
    behind.visible = before.visible = next === "unfolding";
    wrap.visible = next === "machine" || next === "sealed";
    skip.visible = next === "machine" || next === "lamps";
    skip.text = next === "machine" ? (touch ? "Tap to skip" : "Click to skip") : touch ? "Tap to see the grade right away" : "Click to see the grade right away";
    if (next === "sealed") { say(touch ? "Tap it to open it, or swipe to rip it!" : "Click it to open it, or swipe to rip it!"); }
    if (next === "unfolding") { stage.addChildAt(view, stage.getChildIndex(before)); audio.play("gradeCase", { volume: 0.7 }); say(""); }
    if (next === "ripped") { stage.addChildAt(view, stage.getChildIndex(halves)); }
    if (next === "lamps") { say("And the grade is…"); }
    layout(size.width, size.height);
  }

  // ---- opening it ----

  function open() {
    if (phase !== "sealed") { return; }
    swipe = null;
    slit.clear();
    go("unfolding");
    // the seal breaks
    const { x, y } = middle, at = y + (ENVELOPE.tip - 6) * paperFit;
    sparks.burst(x, at, { colors: SEAL_COLORS, count: 26, force: 480, foil: true, seconds: 1 });
    sparks.burst(x, at, { colors: SEAL_COLORS, count: 16, force: 420 });
    sparks.wave(x, at, COLORS.lamp, 300, 0.4);
    shake(0.25);
  }
  /** It falls apart along a cut, given in its own place. */
  function tear(from: Dot, to: Dot) {
    const cut = split(from, to, ENVELOPE.width, ENVELOPE.height, 7, Math.random);
    if (phase !== "sealed" || !cut) { return; }
    swipe = null;
    slit.clear();
    const { leaf, picture } = paper, along = Math.atan2(to.y - from.y, to.x - from.x) + wrap.rotation;
    go("ripped");
    audio.play("foilRip");
    shake(0.6);
    say("");
    cut.pieces.forEach((outline, i) => {
      const center = { x: outline.reduce((sum, { x }) => sum + x, 0) / outline.length, y: outline.reduce((sum, { y }) => sum + y, 0) / outline.length };
      const dots = [center, ...outline], count = outline.length;
      const positions = new Float32Array(dots.flatMap(({ x, y }) => [x - center.x, y - center.y])), uvs = new Float32Array(dots.flatMap(({ x, y }) => [x / ENVELOPE.width + 0.5, y / ENVELOPE.height + 0.5]));
      const indices = new Uint32Array(Array.from({ length: count }, (_, n) => [0, n + 1, ((n + 1) % count) + 1]).flat());
      const node = new Container(), rim = new Graphics();
      // torn paper is lighter along its edge
      for (const [width, color, alpha] of [[15, COLORS.lamp, 0.3], [7, 0xe9d8f5, 1], [2.5, 0xffffff, 1]]) {
        rim.moveTo(cut.edge[0].x - center.x, cut.edge[0].y - center.y);
        for (const { x, y } of cut.edge) { rim.lineTo(x - center.x, y - center.y); }
        rim.stroke({ width, color, alpha, join: "round" });
      }
      node.addChild(new Mesh({ geometry: new MeshGeometry({ positions, uvs, indices }), texture: picture }), rim);
      node.scale.copyFrom(wrap.scale);
      node.rotation = wrap.rotation;
      node.position.copyFrom(stage.toLocal(center, wrap));
      halves.addChild(node);
      const sign = i ? 1 : -1, x = -Math.sin(along), y = Math.cos(along);
      pieces.push({ node, vx: sign * x * 620 + Math.cos(along) * 170, vy: sign * y * 620 + Math.sin(along) * 170 - 160, spin: sign * (1.6 + Math.random() * 1.8) });
    });
    for (const [i, dot] of cut.edge.entries()) {
      if (i % 2) { continue; }
      const { x, y } = stage.toLocal(dot, wrap);
      sparks.burst(x, y, { colors: [0xe9d8f5, COLORS.lamp, COLORS.violet], count: 7, force: 640, foil: true, seconds: 1.3 });
      for (const side of [-1, 1]) { sparks.burst(x, y, { colors: [COLORS.text, COLORS.lamp], count: 5, force: 780, angle: along + (side * Math.PI) / 2, spread: 0.5 }); }
    }
    sparks.wave(middle.x, middle.y, COLORS.lamp, 780, 0.6);
    leaf.visible = false;
  }

  function moveSwipe(x: number, y: number) {
    const last = swipe?.dots.at(-1);
    if (!last) { return; }
    swipe.dots.push({ x, y, time: clock });
    swipe.far = Math.max(swipe.far, Math.hypot(x - swipe.dots[0].x, y - swipe.dots[0].y));
    if (phase !== "sealed" || swipe.far <= TAP) { return; }
    const from = wrap.toLocal({ x: last.x, y: last.y }, root), to = wrap.toLocal({ x, y }, root), part = through(from, to, ENVELOPE.width, ENVELOPE.height);
    if (!part) { return; }
    if (!swipe.entry) { swipe.entry = part[0]; audio.play("slash"); }
    const [, exit] = part, { entry } = swipe, long = Math.hypot(exit.x - entry.x, exit.y - entry.y);
    slit.clear().moveTo(entry.x, entry.y).lineTo(exit.x, exit.y).stroke({ width: 13, color: COLORS.lamp, alpha: 0.55, cap: "round" }).moveTo(entry.x, entry.y).lineTo(exit.x, exit.y).stroke({ width: 4, color: 0xffffff, cap: "round" });
    slit.alpha = 1;
    const at = stage.toLocal(exit, wrap);
    sparks.burst(at.x, at.y, { colors: [COLORS.text, COLORS.lamp], count: 6, force: 430, angle: Math.atan2(y - last.y, x - last.x), spread: 0.9 });
    const left = exit.x !== to.x || exit.y !== to.y;
    if (left && long > ENVELOPE.width * ENOUGH.through) { tear(entry, exit); } else if (left) { swipe.entry = null; miss(); }
  }
  function endSwipe() {
    if (!swipe) { return; }
    const { entry, dots, far } = swipe, { x, y } = dots.at(-1);
    swipe = null;
    if (phase !== "sealed") { return; }
    if (far <= TAP) { return open(); }
    const to = wrap.toLocal({ x, y }, root);
    if (entry && Math.hypot(to.x - entry.x, to.y - entry.y) > ENVELOPE.width * ENOUGH.inside) { tear(entry, to); } else if (entry) { miss(); }
  }
  /** Too short a swipe. */
  function miss() {
    wobble = 1;
    audio.play("cardHover");
    say("Swipe all the way through it!");
  }
  root.on("pointerdown", (e) => {
    e.stopPropagation();
    if (swipe || phase !== "sealed") { return; }
    const { x, y } = root.toLocal(e.global);
    swipe = { id: e.pointerId, dots: [{ x, y, time: clock }], entry: null, far: 0 };
  });
  root.on("globalpointermove", (e) => {
    if (!root.visible) { return; }
    const { x, y } = root.toLocal(e.global);
    pointer = e.pointerType === "touch" ? null : { x, y };
    if (swipe?.id === e.pointerId) { moveSwipe(x, y); }
  });
  /** The tap that opened it mustn't skip the lamps as well. */
  let used = false;
  for (const type of ["pointerup", "pointerupoutside", "pointercancel"] as const) { root.on(type, (e) => { used = swipe !== null; if (swipe?.id === e.pointerId) { endSwipe(); } }); }
  // anywhere, because on a phone the card is most of the screen
  root.on("pointertap", () => { if (used) { used = false; return; } if (phase === "machine" || phase === "lamps") { press(); } });

  // ---- the lamps ----

  /** When the lamps that luck adds start, whether there are any or not. */
  const luckAt = () => LOOK + result.from * LAMP + HOLD;
  function reached(): number {
    if (time < luckAt()) { return Math.max(0, Math.min(result.from, Math.floor((time - LOOK) / LAMP))); }
    return Math.min(result.grade, result.from + 1 + Math.floor((time - luckAt()) / LUCK));
  }
  function finish() {
    const { card, id, from, grade } = result, color = gradeColor(grade), copy = { id, grade, graded: true };
    go("done");
    audio.play("gradeCase");
    if (grade === TOP_GRADE) { audio.play("revealSuper"); } else if (grade >= PRIZED) { audio.play("revealRare"); }
    lit = grade;
    view.show(card, copy);
    say(`Grade ${grade}: ${gradeName(grade)}${grade >= PRIZED ? "!" : ""}`, color);
    detail.text = `${grade > from ? `Better than it looked: up from ${from}!` : "Just what it looked like."} It keeps this grade forever\nThe cashier pays ${sellPrice(card, copy)} coins for it`;
    done.visible = true;
    layout(size.width, size.height);
    flash = 1;
    const { x, y } = home, top = grade === TOP_GRADE, prized = grade >= PRIZED;
    sparks.burst(x, y, { colors: [color, COLORS.text, COLORS.lamp], count: top ? 170 : prized ? 90 : 24, force: top ? 1300 : prized ? 900 : 480, seconds: top ? 1.5 : 1 });
    under.wave(x, y, color, prized ? 1100 : 600, 0.7);
    if (prized) { sparks.burst(x, y, { colors: [color, COLORS.text], count: top ? 110 : 40, force: 1000, foil: true, seconds: 2 }); }
    if (top) { under.wave(x, y, COLORS.lamp, 1700, 1); }
    shake(top ? 0.9 : prized ? 0.6 : 0.3);
  }
  function clear() {
    for (const child of halves.removeChildren()) { child.destroy({ children: true }); }
    pieces = [];
    slit.removeFromParent();
    paper?.leaf.destroy();
    paper?.picture.destroy(true);
    paper = null;
    swipe = null;
    sparks.clear();
    under.clear();
    trail.clear();
    slit.clear();
  }
  function hide() { root.visible = false; clear(); }
  function press() {
    if (phase === "machine") { ready(); } else if (phase === "sealed") { open(); } else if (phase === "lamps") { finish(); } else if (phase === "done") { hide(); }
  }
  /** The envelope lies there, sealed. */
  function ready() { go("sealed"); sparks.wave(middle.x, middle.y, COLORS.violet, 620, 0.5); }

  // nothing shines through, because the screen below knows the grade already
  function fitTitle() { title.scale.set(1); title.scale.set(Math.min(zoom, (size.width - 32) / Math.max(1, title.width))); }
  function layout(width: number, height: number, perUnit = pixels) {
    size = { width, height };
    pixels = perUnit;
    if (!root.visible) { return; }
    root.hitArea = new Rectangle(0, 0, width, height);
    dim.clear().rect(0, 0, width, height).fill(COLORS.space);
    zoom = touchZoom(width, height, perUnit);
    // its case and the number on top need room below the title
    scale = Math.min(0.95 * zoom, (width * 0.74) / CARD_WIDTH, (height - 304 * zoom) / (CARD_HEIGHT + 44));
    const top = 50 * zoom, free = height - 90 * zoom - (top + 22 * zoom + (CARD_HEIGHT + 44) * scale + (48 + 34 + 62) * zoom), down = Math.max(0, free * 0.42);
    home = { x: width / 2, y: top + 22 * zoom + down + (CARD_HEIGHT / 2 + 44) * scale };
    middle = { x: width / 2, y: (height + 70 - 60 * zoom) / 2 };
    fit = Math.min(1.15 * zoom, (width - 24) / MACHINE.width, (height - 90 - 60 * zoom) / MACHINE.height);
    paperFit = Math.min(1.1 * zoom, (width * 0.74) / ENVELOPE.width, (height - 200 * zoom) / ENVELOPE.height);
    title.position.set(width / 2, phase === "lamps" || phase === "done" ? top + down : Math.max(top, middle.y - (phase === "machine" ? (MACHINE.height / 2) * fit : (ENVELOPE.height / 2) * paperFit) - 44 * zoom));
    fitTitle();
    detail.position.set(width / 2, lampAt(0).y + 34 * zoom);
    detail.scale.set(1);
    detail.scale.set(Math.min(zoom, (width - 32) / Math.max(1, detail.width)));
    for (const each of [skip, done]) { each.scale.set(zoom); }
    done.position.set(width / 2 - 110 * zoom, height - 78 * zoom);
    skip.position.set(width / 2, height - (phase === "machine" ? 24 : 49) * zoom);
  }

  // ---- what happens in the machine ----

  function runMachine(dt: number) {
    const { window: glass, slot, tray } = MACHINE, height = CARD_HEIGHT * SMALL, center = { x: glass.x + glass.width / 2, y: glass.y + glass.height / 2 };
    const at = (moment: number) => { const passed = beat < moment && time >= moment; return passed; };
    const place = { x: middle.x, y: middle.y };
    const humming = time > SCAN && time < SHUT ? 0.12 : time >= STAMP && time < OUT ? 0.25 : 0;
    const arrives = calm ? 1 : spring(time / 0.5), leaves = smooth((time - RISE) / 0.5);
    machine.root.position.set(place.x + (calm ? 0 : Math.sin(clock * 71) * humming * 5), place.y + (1 - arrives) * size.height + leaves * 60 + (calm ? 0 : Math.sin(clock * 93) * humming * 4));
    // it squats as the stamp comes down inside
    const thump = calm ? 0 : Math.max(0, 1 - Math.abs(time - STAMP - 0.05) / 0.13);
    machine.root.scale.set(fit * (1 + thump * 0.035), fit * (1 - thump * 0.05));
    machine.root.alpha = 1 - leaves;
    outside.position.copyFrom(machine.root.position);
    outside.scale.copyFrom(machine.root.scale);

    // the card: up above the slot, down behind the front, and into the window
    const fall = clamp((time - FALL) / 0.5), inside = time > FALL + 0.3;
    if (inside) {
      if (view.parent !== machine.inside) { machine.inside.addChild(view, beam, lens); }
      const land = calm ? 1 : spring((time - FALL - 0.3) / 0.42);
      view.position.set(center.x, center.y - (1 - land) * glass.height);
      view.rotation = 0;
      view.scale.set(SMALL);
    } else {
      if (view.parent !== outside) { outside.addChild(view); }
      const above = slot - height / 2 - 14, rise = smooth(time / FALL);
      view.position.set(0, mix(above - 260, above, rise) + fall * fall * (height + 40) * 2.2);
      view.rotation = (1 - rise) * -0.3;
      view.scale.set(SMALL);
    }

    // the lens looks at each corner, then at the middle, while a line of light goes down and up
    const scan = clamp((time - SCAN) / (SHUT - SCAN)), scanning = scan > 0 && scan < 1;
    const x = glass.width / 2 - 62, y = glass.height / 2 - 68;
    const stops: [number, number][] = [[0, 0], [-x, -y], [x, -y], [x, y], [-x, y], [0, 0]], step = scan * (stops.length - 1), i = Math.min(stops.length - 2, Math.floor(step)), way = smooth((step - i) * 1.5);
    const eye = { x: mix(stops[i][0], stops[i + 1][0], way), y: mix(stops[i][1], stops[i + 1][1], way) };
    beam.clear();
    lens.visible = scanning;
    if (scanning) {
      const up = Math.sin(clamp(scan * 12) * Math.PI / 2) * Math.min(1, (1 - scan) * 12), r = LENS.r * up;
      lensMask.clear().circle(center.x + eye.x, center.y + eye.y, r).fill(0xffffff);
      // what is under its middle stays there
      magnified.position.set(center.x + eye.x * (1 - LENS.zoom), center.y + eye.y * (1 - LENS.zoom));
      magnified.scale.set(SMALL * LENS.zoom);
      const line = center.y - Math.cos(scan * Math.PI * 4) * (height / 2), w = glass.width / 2;
      beam.rect(center.x - w, line - 26, w * 2, 52).fill({ color: COLORS.teal, alpha: 0.12 }).rect(center.x - w, line - 9, w * 2, 18).fill({ color: COLORS.teal, alpha: 0.28 }).rect(center.x - w, line - 1.5, w * 2, 3).fill(0xe8fffb);
      // where it has looked, brackets stay
      const cw = (CARD_WIDTH * SMALL) / 2 + 5, ch = height / 2 + 5;
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([sx, sy], n) => { if (step > n + 0.7) { beam.moveTo(center.x + sx * cw, center.y + sy * (ch - 28)).lineTo(center.x + sx * cw, center.y + sy * ch).lineTo(center.x + sx * (cw - 28), center.y + sy * ch).stroke({ width: 4, color: COLORS.lamp, cap: "round", join: "round" }); } });
      ring.clear().circle(center.x + eye.x, center.y + eye.y, r + 3).stroke({ width: 9, color: COLORS.teal, alpha: 0.3 }).circle(center.x + eye.x, center.y + eye.y, r).stroke({ width: 4, color: 0xd9fff8 }).moveTo(center.x + eye.x + Math.cos(-2.6) * r * 0.8, center.y + eye.y + Math.sin(-2.6) * r * 0.8).arc(center.x + eye.x, center.y + eye.y, r * 0.8, -2.6, -1.9).stroke({ width: 3, color: 0xffffff, alpha: 0.8, cap: "round" });
      if (!calm && Math.random() < dt * 40) { const spot = stage.toLocal({ x: center.x + (Math.random() - 0.5) * glass.width, y: line }, machine.root); sparks.burst(spot.x, spot.y, { colors: [COLORS.teal, COLORS.text], count: 1, force: 90, size: 0.5, seconds: 0.5, fall: -60 }); }
    } else { ring.clear(); }

    const closed = clamp((time - SHUT) / 0.24), blink = !scanning && Math.sin(clock * 1.9 + 2) > 0.985;
    const look = time < SCAN ? { x: 0, y: time < FALL + 0.35 ? -1 : 0.6 } : scanning ? { x: eye.x / x, y: 0.55 + (eye.y / y) * 0.45 } : { x: 0, y: 1 };
    machine.draw(look, (time >= STAMP && time < STAMP + 0.25) || blink, closed ** 1.6, (n) => (scanning ? 0.5 + 0.5 * Math.sin(clock * 9 - n * 1.1) : time >= SHUT && time < OUT ? (Math.sin(clock * 26 + n * 2.3) > 0 ? 1 : 0.1) : time >= OUT ? 1 : 0.15 + 0.1 * Math.sin(clock * 2 + n)), time >= OUT + 0.1);

    machine.inside.visible = closed < 1;

    // the envelope is pushed out lying flat, then stands up and comes to you
    const out = smooth((time - OUT) / 0.45), rise = calm ? clamp((time - RISE) / 0.2) : smooth((time - RISE) / (SEALED - RISE)), flat = mix(0.02, 0.24, out);
    wrap.visible = time >= OUT;
    const tall = mix(flat, 1, rise), grown = mix(fit * 0.93, paperFit, rise), from = machine.root.y + (tray - 4 + (ENVELOPE.height * flat * 0.93) / 2) * fit;
    wrap.scale.set(grown, grown * tall);
    wrap.position.set(middle.x, mix(from, middle.y, rise) - Math.sin(rise * Math.PI) * 40);
    wrap.rotation = 0;
    paper.leaf.turn(calm ? 0 : (1 - (1 - rise) ** 2) * Math.PI * 2);

    if (at(FALL)) { audio.play("cardDraw"); }
    if (at(FALL + 0.62)) { audio.play("cardPlay", { volume: 0.6 }); shake(0.15); }
    if (at(SCAN)) { say("Let's have a look…"); audio.play("gradeScan"); }
    if (at(SCAN + 1.1)) { audio.play("gradeScan", { pitch: 1.12 }); }
    if (at(SHUT + 0.2)) { audio.play("gradeCase"); shake(0.2); }
    if (at(STAMP)) {
      audio.play("gradeStamp");
      say("Signed and sealed!");
      shake(0.55);
      // steam from both sides
      for (const side of [-1, 1]) { const spot = stage.toLocal({ x: side * 236, y: 40 }, machine.root); sparks.burst(spot.x, spot.y, { colors: [0xb5a8cc, COLORS.text], count: 22, force: 420, angle: side > 0 ? -0.35 : Math.PI + 0.35, spread: 0.5, fall: -120, size: 1.2 }); }
    }
    if (at(OUT)) { audio.play("cardFlip"); }
    if (at(RISE)) { audio.play("whirl", { pitch: 1.05 }); }
    beat = time;
    if (time >= SEALED) { ready(); }
  }
  const ring = new Graphics();
  lens.addChild(ring);

  /** The way of a swipe as a blade of light, thin at its end. */
  function drawTrail() {
    trail.clear();
    if (!swipe || swipe.far <= TAP) { return; }
    swipe.dots = swipe.dots.filter((dot, i, all) => i === 0 || clock - dot.time < TRAIL || i === all.length - 1);
    const dots = swipe.dots.filter((dot, i, all) => clock - dot.time < TRAIL || i === all.length - 1);
    for (let i = 1; i < dots.length; i++) {
      const thick = (i / (dots.length - 1)) * clamp(1 - (clock - dots[i].time) / TRAIL);
      for (const [width, color, alpha] of [[22, COLORS.lamp, 0.4], [6, 0xffffff, 1]]) { trail.moveTo(dots[i - 1].x, dots[i - 1].y).lineTo(dots[i].x, dots[i].y).stroke({ width: Math.max(0.5, width * thick), color, alpha, cap: "round" }); }
    }
  }

  return {
    root,
    isOpen: () => root.visible,
    show(next: Graded) {
      clear();
      result = next;
      clock = lit = flash = quake = wobble = 0;
      const copy = { id: next.id, grade: next.from, graded: false };
      view.show(next.card, copy);
      view.turn(0);
      view.rotation = 0;
      magnified.show(next.card, copy);
      const drawn = createEnvelope(), node = new Container();
      node.addChild(drawn.back, drawn.front, drawn.flap, drawn.seal);
      const picture = art.photo(node, ENVELOPE.width, ENVELOPE.height, 2);
      paper = { picture, leaf: new Leaf(picture, ENVELOPE.width, ENVELOPE.height) };
      wrap.addChild(paper.leaf, slit);
      detail.text = "";
      done.visible = false;
      root.visible = true;
      go("machine");
      say("In you go!");
      layout(size.width, size.height);
      this.tick(0);
    },
    /** What Space and Escape do: skip the machine, open the envelope, straight to the grade, then close. */
    press,
    layout,
    tick(dt: number) {
      if (!root.visible) { return; }
      time += dt;
      clock += dt;
      if (phase === "machine") { runMachine(dt); }
      if (phase === "sealed") {
        wobble = Math.max(0, wobble - dt * 2.4);
        const over = pointer && !calm ? { x: (pointer.x - middle.x) / size.width, y: (pointer.y - middle.y) / size.height } : { x: 0, y: 0 }, eased = smooth(time / 0.4);
        paper.leaf.turn(eased * ((calm ? 0 : Math.sin(clock * 1.1) * 0.2) + over.x * 0.9), eased * ((calm ? 0 : Math.sin(clock * 0.8) * 0.08) + over.y * 0.6));
        wrap.position.copyFrom(middle);
        // whatever is in there wants out
        const shiver = calm ? 0 : Math.max(0, Math.sin(clock * 1.6)) ** 8;
        wrap.rotation = calm ? 0 : Math.sin(clock * 1.7) * 0.025 * eased + Math.sin(wobble * 26) * wobble * 0.09 + Math.sin(clock * 42) * 0.018 * shiver;
        wrap.scale.set(paperFit * (1 + (calm ? 0 : Math.sin(clock * 3) * 0.012 * eased)));
        slit.alpha = swipe?.entry ? 1 : Math.max(0, slit.alpha - dt * 5);
      }
      if (phase === "unfolding") {
        const seal = clamp(time / 0.14), flap = smooth((time - 0.08) / 0.34), up = smooth((time - 0.36) / 0.38), gone = smooth((time - 0.62) / 0.4);
        envelope.seal.alpha = 1 - seal;
        envelope.seal.scale.set(1 + seal * 0.5);
        envelope.open(flap);
        // once it's open the flap is behind the card
        if (flap > 0.5 && envelope.flap.parent !== behind) { behind.addChild(envelope.flap); } else if (flap <= 0.5 && envelope.flap.parent !== before) { before.addChild(envelope.flap, envelope.seal); }
        const drop = gone * size.height * 0.75;
        for (const each of [behind, before]) { each.position.set(middle.x, middle.y + drop); each.scale.set(paperFit); each.alpha = 1 - gone * 0.6; }
        view.position.set(middle.x, mix(mix(middle.y + 8 * paperFit, Math.max(middle.y - 210 * paperFit, (CARD_HEIGHT / 2) * paperFit * 0.96 + 12), up), home.y, gone));
        view.scale.set(mix(paperFit * 0.96, scale, gone));
        if (beat < 0.36 && time >= 0.36) { audio.play("cardDraw"); }
        beat = time;
        if (time >= UNFOLD) { go("lamps"); }
      }
      if (phase === "ripped") {
        const way = clamp(time / RIPPED), landed = calm ? 1 : spring(way);
        view.position.set(home.x, mix(middle.y, home.y, smooth(way)));
        view.scale.set(mix(paperFit * 0.9, scale, landed));
        if (time >= RIPPED + 0.1) { go("lamps"); }
      }
      pieces = pieces.filter((piece) => {
        const { node } = piece;
        node.x += piece.vx * dt; node.y += piece.vy * dt;
        piece.vy += 1500 * dt;
        node.rotation += piece.spin * dt;
        if (node.y < size.height * 1.6) { return true; }
        node.destroy({ children: true });
        return false;
      });

      if (phase === "lamps") {
        const now = reached();
        if (now > lit) {
          lit = now;
          const lamp = lampAt(lit - 1), lucky = lit > result.from;
          sparks.burst(lamp.x, lamp.y, { colors: [gradeColor(lit), COLORS.text], count: lucky ? 50 : 6, force: lucky ? 620 : 200 });
          audio.play("cardFlip", { pitch: 0.8 + lit * 0.07, volume: lucky ? 0.9 : 0.5 });
          if (lucky) { say("It's even better!", gradeColor(lit)); sparks.wave(lamp.x, lamp.y, gradeColor(lit), 320, 0.5); shake(0.35); audio.play("revealUncommon", { pitch: 1 + (lit - result.from) * 0.06 }); } else if (lit === result.from) { say("And…"); }
        }
        if (time > luckAt() + (result.grade - result.from) * LUCK) { finish(); }
      }
      flash = Math.max(0, flash - dt * 2);
      if (phase === "lamps" || phase === "done") {
        view.position.copyFrom(home);
        view.scale.set(scale * (1 + (calm ? 0 : Math.sin(flash * Math.PI) * 0.1)));
      }
      lamps.clear();
      if (phase === "lamps" || phase === "done") {
        const large = lampFit(), shown = large * (phase === "done" ? 1 : smooth(time / 0.3));
        for (let i = 0; i < TOP_GRADE; i++) {
          const { x, y } = lampAt(i), on = i < lit, color = gradeColor(i + 1);
          if (on) { lamps.circle(x, y, 19 * large).fill({ color, alpha: 0.25 }); }
          if (i === TOP_GRADE - 1) { lamps.star(x, y, 5, 17 * shown, 8 * shown); } else { lamps.circle(x, y, 11 * shown); }
          lamps.fill(on ? color : COLORS.inset).stroke({ width: 2, color: on ? COLORS.text : COLORS.line });
        }
      }

      // light behind it all
      const prized = phase === "done" && result.grade >= PRIZED, core = phase === "lamps" || phase === "done" ? home : middle;
      aura.position.copyFrom(core);
      aura.tint = phase === "done" ? gradeColor(result.grade) : phase === "machine" ? COLORS.violet : COLORS.lamp;
      aura.scale.set((phase === "machine" ? 9 : 7) * Math.max(0.6, zoom));
      aura.alpha = phase === "done" ? 0.5 + flash * 0.4 : phase === "machine" ? 0.35 : phase === "lamps" ? 0.28 : 0.45 + (calm ? 0 : 0.08 * Math.sin(clock * 3));
      rays.visible = prized || phase === "ripped" || phase === "unfolding" || phase === "sealed";
      rays.position.copyFrom(core);
      rays.tint = prized ? gradeColor(result.grade) : COLORS.lamp;
      rays.rotation = calm ? 0 : clock * 0.25;
      rays.scale.set((prized ? 1.1 + (1 - flash) * (result.grade === TOP_GRADE ? 1.2 : 0.6) : 1.5) * Math.max(0.7, zoom));
      rays.alpha = prized ? (result.grade === TOP_GRADE ? 1 : 0.6) : 0.35;
      if (prized && result.grade === TOP_GRADE && !calm && Math.random() < dt * 14) { sparks.burst(core.x + (Math.random() - 0.5) * size.width * 0.8, -10, { colors: [gradeColor(TOP_GRADE), COLORS.text], count: 1, force: 60, foil: true, seconds: 3, fall: 200 }); }

      sparks.tick(dt);
      under.tick(dt);
      drawTrail();
      pop = Math.max(0, pop - dt * 5);
      quake = Math.max(0, quake - dt * 3);
      const rough = quake * quake * 14;
      stage.position.set(Math.sin(clock * 81) * rough, Math.sin(clock * 95 + 1) * rough);
    },
  };
}
