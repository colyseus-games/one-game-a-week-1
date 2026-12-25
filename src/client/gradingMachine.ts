import { Container, FillGradient, Graphics } from "pixi.js";
import { TOP_GRADE } from "../shared/grading.js";
import { PALETTE, mixColor } from "./style.js";
import { COLORS } from "./theme.js";

/** The machine around its middle: where the card falls in, the window in its belly, and the slot the envelope comes out of. */
export const MACHINE = { width: 500, height: 690, slot: -292, window: { x: -134, y: -196, width: 268, height: 352 }, tray: 262 };
/** Around its middle. The flap hangs from the top edge down to its tip. */
export const ENVELOPE = { width: 336, height: 456, tip: -40 };

const shade = (from: number, to: number) => new FillGradient({ type: "linear", start: { x: 0, y: 0 }, end: { x: 0, y: 1 }, textureSpace: "local", colorStops: [{ offset: 0, color: from }, { offset: 1, color: to }] });
const EYES = [-58, 58], EYE = { y: -246, r: 33 };
const LAMP = { y: 188, gap: 36 };
const WAX = 0xd8467f;

/** The grading machine: an owl made of dark metal, with the window in its belly. */
export function createMachine() {
  const root = new Container();
  const back = new Graphics(), inside = new Container(), body = new Graphics(), eyes = new Graphics(), lamps = new Graphics(), shutter = new Graphics(), hole = new Graphics();
  const { window: w } = MACHINE;

  // --- the window, behind the card ---
  back.roundRect(w.x - 4, w.y - 4, w.width + 8, w.height + 8, 24).fill(shade(0x0c0a18, 0x1c2140));
  for (let i = 1; i < 6; i++) { back.moveTo(w.x + (i * w.width) / 6, w.y).lineTo(w.x + (i * w.width) / 6, w.y + w.height); }
  for (let i = 1; i < 8; i++) { back.moveTo(w.x, w.y + (i * w.height) / 8).lineTo(w.x + w.width, w.y + (i * w.height) / 8); }
  back.stroke({ width: 1, color: COLORS.teal, alpha: 0.16 });

  // --- its body, from flat planes like everything in this world, lit from the top left ---
  const tones = (t: number) => mixColor(mixColor(PALETTE.space, PALETTE.plum, 0.7), mixColor(PALETTE.violet, PALETTE.pink, 0.3), t);
  const plane = (dots: number[], t: number) => { body.poly(dots).fill(tones(t)).poly(dots).stroke({ width: 1.2, color: tones(t + 0.16), alpha: 0.7, join: "round" }); };
  for (const s of [-1, 1]) {
    const light = s < 0 ? 0.14 : 0;
    // tufts of feathers
    plane([s * 200, -206, s * 232, -338, s * 150, -286], 0.24 + light);
    plane([s * 232, -338, s * 88, -290, s * 150, -286], 0.36 + light);
    body.poly([s * 220, -322, s * 194, -262, s * 146, -284]).fill({ color: PALETTE.pink, alpha: 0.42 });
    // wings, a feather over the next
    plane([s * 204, -130, s * 252, -44, s * 244, 60, s * 204, 40], 0.2 + light);
    for (const [y, t] of [[20, 0.26], [76, 0.18], [132, 0.1]]) { plane([s * 204, y - 26, s * 250, y - 34, s * 240, y + 30, s * 204, y + 58], t + light); }
    // feet
    body.poly([s * 96 - 54, 344, s * 96 - 40, 312, s * 96 + 40, 312, s * 96 + 54, 344]).fill(0x9c5a2a).poly([s * 96 - 40, 312, s * 96 + 40, 312, s * 96 + 46, 326, s * 96 - 46, 326]).fill(COLORS.lamp);
  }
  const [t0, t1, t2] = [MACHINE.slot, MACHINE.slot + 58, MACHINE.slot + 88];
  plane([-158, t0, 158, t0, 216, t1, 216, 266, 158, 324, -158, 324, -216, 266, -216, t1], 0.12);
  plane([-158, t0, 158, t0, 128, t2 - 40, -128, t2 - 40], 0.46);
  plane([-158, t0, -128, t2 - 40, -166, t2 + 10, -216, t1], 0.38);
  plane([158, t0, 216, t1, 166, t2 + 10, 128, t2 - 40], 0.2);
  plane([-216, t1, -166, t2 + 10, -166, 60, -216, 120], 0.27);
  plane([-216, 120, -166, 60, -166, 236, -216, 266], 0.2);
  plane([216, t1, 166, t2 + 10, 166, 110, 216, 40], 0.09);
  plane([216, 40, 166, 110, 166, 236, 216, 266], 0.04);
  plane([-166, 164, 166, 164, 166, 236, -166, 236], 0.17);
  plane([-216, 266, -166, 236, 166, 236, 216, 266, 158, 324, -158, 324], 0.07);
  // brushwork over the planes
  for (const [sx, sy, long, tilt, alpha] of [[-196, -170, 90, 0.05, 0.09], [-186, -60, 120, -0.03, 0.07], [-204, 60, 80, 0.04, 0.06], [-110, -280, 150, 0, 0.1], [-60, 300, 170, 0, 0.05], [188, -140, 110, 0.02, 0.05], [182, 130, 70, -0.04, 0.04]]) {
    const across = Math.abs(sy) > 250;
    body.poly(across ? [sx, sy, sx + long, sy + 2, sx + long - 14, sy + 8, sx + 10, sy + 9] : [sx, sy, sx + 7, sy + 8, sx + 8 + tilt * long, sy + long - 10, sx + tilt * long, sy + long]).fill({ color: 0xffd9f2, alpha });
  }
  // light of the café along its edges: cyan from the left, pink from the right
  body.moveTo(-158, t0).lineTo(-216, t1).lineTo(-216, 266).lineTo(-158, 324).stroke({ width: 3, color: PALETTE.cyan, alpha: 0.75, join: "round" });
  body.moveTo(158, t0).lineTo(216, t1).lineTo(216, 266).lineTo(158, 324).stroke({ width: 3, color: PALETTE.pink, alpha: 0.75, join: "round" });
  for (const [bx, by] of [[-191, -214], [191, -214], [-191, 246], [191, 246]]) { body.circle(bx, by, 7).fill(0x171028).circle(bx - 1, by - 1, 5).fill(COLORS.lampDeep).circle(bx - 2, by - 2, 2).fill(COLORS.lamp); }
  // the lip of the slot on its head
  body.roundRect(-160, MACHINE.slot - 12, 320, 22, 10).fill(0x120d20).stroke({ width: 2.5, color: COLORS.teal });
  // the belly
  body.roundRect(w.x - 16, w.y - 16, w.width + 32, w.height + 32, 32).fill(0x171028);
  // the slot at the bottom
  body.roundRect(-178, MACHINE.tray - 26, 356, 44, 16).fill(0x171028).stroke({ width: 2, color: COLORS.line });
  hole.roundRect(-164, MACHINE.tray - 14, 328, 16, 8).fill(0x05040a);

  const windowMask = new Graphics().roundRect(w.x, w.y, w.width, w.height, 20).fill(0xffffff);
  inside.mask = windowMask;
  const frames = new Graphics();
  frames.roundRect(w.x - 5, w.y - 5, w.width + 10, w.height + 10, 24).stroke({ width: 9, color: COLORS.teal, alpha: 0.18 }).roundRect(w.x - 5, w.y - 5, w.width + 10, w.height + 10, 24).stroke({ width: 3, color: COLORS.teal });
  frames.poly([w.x + 18, w.y + 4, w.x + 78, w.y + 4, w.x + 10, w.y + 150, w.x + 4, w.y + 150, w.x + 4, w.y + 34]).fill({ color: 0xffffff, alpha: 0.07 });
  // the beak
  frames.poly([-15, EYE.y + 4, 15, EYE.y + 4, 0, EYE.y + 34]).fill(COLORS.lamp).poly([0, EYE.y + 4, 15, EYE.y + 4, 0, EYE.y + 34]).fill(0xd98a3c);
  root.addChild(body, back, inside, windowMask, shutter, frames, eyes, lamps, hole);

  return {
    root,
    /** What goes behind the glass, from the machine's middle. */
    inside,
    /** `look` is where its eyes go, each way from -1 to 1, `shut` whether they're closed, `closed` how far the shutter is down, and `lit` how bright each lamp is. */
    draw(look: { x: number; y: number }, shut: boolean, closed: number, lit: (i: number) => number, happy = false) {
      eyes.clear();
      for (const x of EYES) {
        eyes.circle(x, EYE.y, EYE.r + 7).fill(0x171028).circle(x, EYE.y, EYE.r).fill(0xffcf86).circle(x, EYE.y, EYE.r - 5).fill(0xfff0cf);
        if (happy) { eyes.moveTo(x - 17, EYE.y + 6).quadraticCurveTo(x, EYE.y - 20, x + 17, EYE.y + 6).stroke({ width: 7, color: 0x1a1026, cap: "round" }); continue; }
        if (shut) { eyes.circle(x, EYE.y, EYE.r).fill(0x6a4a86).moveTo(x - 20, EYE.y + 4).quadraticCurveTo(x, EYE.y + 20, x + 20, EYE.y + 4).stroke({ width: 5, color: 0x1a1026, cap: "round" }); continue; }
        eyes.circle(x + look.x * 9, EYE.y + look.y * 9, 18).fill(0x1a1026).circle(x + look.x * 9 - 6, EYE.y + look.y * 9 - 7, 5.5).fill(0xffffff);
      }
      lamps.clear();
      for (let i = 0; i < TOP_GRADE; i++) {
        const x = (i - (TOP_GRADE - 1) / 2) * LAMP.gap, on = lit(i), color = i % 2 ? COLORS.teal : COLORS.lamp;
        if (on > 0.02) { lamps.circle(x, LAMP.y, 15).fill({ color, alpha: 0.28 * on }); }
        lamps.circle(x, LAMP.y, 8).fill(mixColor(COLORS.inset, color, on)).stroke({ width: 1.5, color: COLORS.line });
      }
      shutter.clear();
      if (closed > 0.001) {
        const h = w.height * closed, slats = 7, high = w.height / slats, top = w.y + h - w.height;
        for (let i = 0; i < slats; i++) {
          const y = Math.max(w.y, top + i * high), end = top + (i + 1) * high;
          if (end > w.y) { shutter.rect(w.x, y, w.width, end - y).fill(i % 2 ? 0x3a2a56 : 0x46336a).rect(w.x, end - 3, w.width, 3).fill({ color: 0x0c0a18, alpha: 0.7 }); }
        }
        shutter.rect(w.x, w.y + h - 7, w.width, 7).fill(COLORS.lamp);
      }
    },
  };
}

/** A crescent moon around its middle. */
const moon = (g: Graphics, x: number, y: number, r: number) => g.moveTo(x + r * 0.65, y - r * 0.76).arc(x, y, r, -0.864, 0.864, true).arc(x + r * 0.46, y, r * 0.784, 1.326, -1.326);

/** The sealed envelope a graded card comes in, in the parts that move as it opens. */
export function createEnvelope() {
  const { width, height, tip } = ENVELOPE, x = -width / 2, y = -height / 2;
  const back = new Graphics(), front = new Graphics(), flap = new Container({ y }), outside = new Graphics(), lining = new Graphics({ visible: false }), seal = new Graphics({ y: tip - 6 });
  // its inside is lined with the night
  back.roundRect(x, y, width, height, 14).fill(shade(0x7a3f8f, 0x2b1a4a)).roundRect(x, y, width, height, 14).stroke({ width: 3, color: COLORS.lamp, alignment: 1 });
  for (const [dx, dy, r] of [[-110, 26, 6], [-40, 48, 4], [36, 22, 7], [104, 50, 5]]) { back.star(dx, y + dy, 4, r, r * 0.35).fill({ color: 0xffe9c4, alpha: 0.8 }); }

  // the pocket, open in a V at the top
  const pocket = [x, y + 4, 0, tip - 24, -x, y + 4, -x, -y - 10, -x - 10, -y, x + 10, -y, x, -y - 10];
  front.poly(pocket).fill(shade(mixColor(PALETTE.plum, PALETTE.violet, 0.34), mixColor(PALETTE.space, PALETTE.plum, 0.5)));
  front.poly([x, -y - 4, 0, 34, -x, -y - 4]).fill({ color: 0xffffff, alpha: 0.05 }).moveTo(x + 2, -y - 4).lineTo(0, 34).lineTo(-x - 2, -y - 4).stroke({ width: 2, color: COLORS.lamp, alpha: 0.5 });
  front.poly(pocket).stroke({ width: 3, color: COLORS.lamp, alignment: 1 });
  for (const [dx, dy, r] of [[-126, 40, 5], [122, 74, 6], [-104, 152, 4], [96, 168, 5], [-134, 98, 3]]) { front.star(dx, dy, 4, r * 1.6, r * 0.5).fill({ color: 0xffe9c4, alpha: 0.5 }); }
  moon(front, 0, 148, 40).fill({ color: COLORS.lamp, alpha: 0.9 }).star(22, 148, 5, 12, 5).fill({ color: COLORS.lamp, alpha: 0.9 });

  const triangle = [x + 2, 0, -x - 2, 0, 16, tip - y - 10, 0, tip - y, -16, tip - y - 10];
  outside.poly(triangle).fill(shade(mixColor(PALETTE.plum, PALETTE.violet, 0.62), mixColor(PALETTE.plum, PALETTE.violet, 0.36))).poly([x + 2, 0, -40, 0, -10, tip - y - 8, -16, tip - y - 10]).fill({ color: 0xffffff, alpha: 0.07 }).poly(triangle).stroke({ width: 3, color: COLORS.lamp, alignment: 1, join: "round" });
  lining.poly(triangle).fill(shade(0x7a3f8f, 0x5b2f78)).poly(triangle).stroke({ width: 3, color: COLORS.lamp, alignment: 1, join: "round" });
  flap.addChild(outside, lining);

  // wax, pressed with a moon
  const rim = Array.from({ length: 18 }, (_, i) => { const a = (i / 18) * Math.PI * 2, r = 39 + 3.4 * Math.sin(i * 2.7) + 2 * Math.cos(i * 1.3); return [Math.cos(a) * r, Math.sin(a) * r]; }).flat();
  seal.poly(rim.map((v, i) => v + (i % 2 ? 4 : 0))).fill({ color: 0x000000, alpha: 0.35 }).poly(rim).fill(WAX).circle(0, 0, 29).fill(mixColor(WAX, 0x2a0a24, 0.28)).circle(0, 0, 29).stroke({ width: 2, color: mixColor(WAX, 0xffffff, 0.35), alpha: 0.7 });
  moon(seal, 0, 0, 18).fill(mixColor(WAX, 0xffffff, 0.45)).star(9.5, 0, 5, 6, 2.6).fill(mixColor(WAX, 0xffffff, 0.45)).ellipse(-16, -22, 9, 4).fill({ color: 0xffffff, alpha: 0.4 });

  return {
    back, front, flap, seal,
    /** 0 is closed, 1 is wide open. */
    open(way: number) {
      const turned = Math.cos(way * Math.PI);
      flap.scale.y = Math.abs(turned) < 0.01 ? 0.01 : turned;
      outside.visible = turned > 0;
      lining.visible = turned <= 0;
      flap.tint = mixColor(0xffffff, 0x8a7fb0, Math.sin(way * Math.PI) * 0.8);
    },
  };
}
export const SEAL_COLORS = [WAX, COLORS.lamp, 0xffffff];
