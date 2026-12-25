/**
 * What the effects of Tricks and Gear are put together from, and what every common and uncommon one does: a gesture for each `Act`.
 * Rares have scenes of their own, in `spellScenes.ts`, made from the same blocks.
 */
import type { Mesh3D } from "@pixi/3d";
import type { Act, Look, World } from "./spellLooks.js";
import { TINTED, type Point, type ShapeId } from "./spellShapes.js";
import { LEAN, clamp, fast, smooth, spring, swell, type Prop, type Show } from "./spellStage.js";

const TAU = Math.PI * 2;
/** The colors of a planet's effects: its own, its light, the palest and the deepest. */
export const HUES: Record<World, { main: number; light: number; pale: number; deep: number }> = {
  cindra: { main: 0xff5a3c, light: 0xffa83c, pale: 0xffe9a8, deep: 0xa8243c }, vitrix: { main: 0x4da3ff, light: 0x8fe0ff, pale: 0xeafaff, deep: 0x2c4fc8 },
  mosshara: { main: 0x5fd068, light: 0xa8f060, pale: 0xf4ffc0, deep: 0x23804c }, nocthra: { main: 0x9b6bff, light: 0xd08aff, pale: 0xf0e0ff, deep: 0x4a22a0 },
  cafe: { main: 0xffb45e, light: 0xffd08a, pale: 0xfff3da, deep: 0xb0603a },
};
/** The same for the same numbers every time, so an effect looks as it did when it was judged. 0 to 1. */
export const chance = (i: number, seed = 0) => { const x = Math.sin(i * 127.1 + seed * 311.7 + 1.3) * 43758.5453; return x - Math.floor(x); };
/** A place in the plane that faces the camera: `x` to the right and `y` up the screen from `at`. */
export const facing = ([ax, ay, az]: Point, x: number, y: number): Point => [ax + x, ay + y * 0.645, az - y * 0.764];

// ---------------------------------------------------------------- blocks

/** The sign of a planet draws itself on the table, turns, and is wiped off again. */
export function seal(s: Show, shape: ShapeId, color: number, size: number, from: number, to: number, at: Point = [0, 0.036, 0], turn = 0.5) {
  s.put(shape, color, from, to, ({ node, material }, k) => {
    node.position.set(...at);
    node.rotation.set(-Math.PI / 2, 0, k * turn);
    const wide = size * (0.86 + 0.14 * fast(k / 0.4));
    node.scale.set(wide, wide, 1);
    material.data.reveal = [smooth((k - 0.7) / 0.3) * 1.1 - 0.06, smooth(k / 0.34) * 1.12 - 0.02, 1, 1];
  }, 1);
}
/** A soft pool of light on the table. */
export function pool(s: Show, color: number, size: number, from: number, to: number, [x, , z]: Point = [0, 0, 0], strength = 0.8) {
  s.pool(color, from, to, ({ node, material }, k) => {
    node.position.set(x, 0.03, z);
    const wide = size * (0.6 + 0.4 * fast(k / 0.5));
    node.scale.set(wide, wide, 1);
    material.alpha = strength * swell(k, 0.18, 0.45);
  });
}
/** A ring running out over the table. */
export function ring(s: Show, color: number, size: number, from: number, to: number, [x, y, z]: Point = [0, 0.04, 0]) {
  s.pool(color, from, to, ({ node, material }, k) => {
    node.position.set(x, y, z);
    const wide = Math.max(0.01, size * 1.4 * fast(k));
    node.scale.set(wide, wide, 1);
    material.alpha = 1 - k * k;
  }, 1, 0.045);
}
/** Light standing on the table, up into the air. */
export function column(s: Show, color: number, radius: number, high: number, from: number, to: number, [x, y, z]: Point = [0, 0.03, 0], strength = 0.85) {
  s.veil("wall", color, from, to, ({ node, material }, k) => {
    node.position.set(x, y, z);
    const wide = radius * (0.35 + 0.65 * spring(k / 0.4)) * (1 - 0.7 * smooth((k - 0.65) / 0.35));
    node.scale.set(wide, high * fast(k / 0.35), wide);
    node.rotation.y = k;
    material.alpha = strength * swell(k, 0.12, 0.5);
  });
}
/** A low wall of light pushed outward from where something lands. */
export function shock(s: Show, color: number, radius: number, from: number, to: number, [x, y, z]: Point = [0, 0.03, 0], high = 0.22) {
  s.veil("wall", color, from, to, ({ node, material }, k) => {
    node.position.set(x, y, z);
    const wide = radius * (0.2 + 0.8 * fast(k));
    node.scale.set(wide, high * (1 - k * 0.7), wide);
    material.alpha = 0.95 * (1 - k);
  });
}
/** Spikes of light standing out from a blow, in the plane that faces you. */
export function rays(s: Show, color: number, count: number, size: number, from: number, to: number, at: Point, seed = 0) {
  s.many("ray", color, count, from, to, (node, i, k) => {
    const angle = ((i + chance(i, seed) * 0.6) / count) * TAU, long = size * (0.45 + 0.4 * chance(i, seed + 3)), out = long * fast(k);
    node.position.set(...facing(at, -Math.sin(angle) * out * 0.7, Math.cos(angle) * out * 0.7));
    node.rotation.set(LEAN, 0, angle);
    node.scale.set(size * 1.4 * (1 - k), long * (1 - k) ** 0.6, 1);
  }, 0.4);
}
/** Pieces fly off in all directions and fall. */
export function scatter(s: Show, shape: ShapeId, color: number, count: number, from: number, to: number, at: Point, { speed = 1.3, size = 0.13, up = 1.5, seed = 0, glow = 0 } = {}) {
  const long = to - from;
  s.many(shape, color, count, from, to, (node, i, k) => {
    const angle = ((i + chance(i, seed)) / count) * TAU, power = speed * (0.55 + 0.45 * chance(i, seed + 1)), t = k * long, tall = up * (0.6 + 0.6 * chance(i, seed + 2));
    node.position.set(at[0] + Math.sin(angle) * power * t, Math.max(0.04, at[1] + tall * t - 2.6 * t * t), at[2] + Math.cos(angle) * power * t);
    node.rotation.set(LEAN + Math.sin(i * 3 + t * 6) * 0.7, t * (4 + i % 3), -angle + t * (i % 2 ? 5 : -5));
    node.scale = Math.max(0.001, size * (0.7 + 0.6 * chance(i, seed + 4)) * smooth(k / 0.12) * (1 - smooth((k - 0.55) / 0.45)));
  }, glow);
}
/** Pieces wind up around something, or down with `down`. */
export function wind(s: Show, shape: ShapeId, color: number, count: number, from: number, to: number, { radius = 0.36, high = 0.75, size = 0.14, turns = 0.8, down = false, at = [0, 0, 0] as Point, glow = 0, seed = 0 } = {}) {
  s.many(shape, color, count, from, to, (node, i, k) => {
    const late = chance(i, seed) * 0.35, way = clamp((k - late) / (1 - 0.35)), angle = (i / count) * TAU + way * turns * TAU, h = down ? 1 - way : way;
    const r = radius * (1 - 0.35 * h) * (0.85 + 0.3 * chance(i, seed + 1));
    node.position.set(at[0] + Math.sin(angle) * r, at[1] + 0.05 + h * high, at[2] + Math.cos(angle) * r);
    node.rotation.set(LEAN * 0.6, angle * 0.5, Math.sin(angle * 2 + i) * 0.5 + (down ? Math.PI : 0));
    node.scale = Math.max(0.001, size * (0.75 + 0.5 * chance(i, seed + 2)) * swell(way, 0.2, 0.6));
  }, glow);
}
/** Pieces fall from above and are gone as they touch the table. */
export function rain(s: Show, shape: ShapeId, color: number, count: number, from: number, to: number, { radius = 0.4, high = 1.3, size = 0.13, at = [0, 0, 0] as Point, sway = 0, glow = 0, seed = 0 } = {}) {
  s.many(shape, color, count, from, to, (node, i, k) => {
    const late = (i / count) * 0.5, way = clamp((k - late) / 0.5), r = radius * Math.sqrt(chance(i, seed)), a = chance(i, seed + 1) * TAU;
    node.position.set(at[0] + Math.cos(a) * r + Math.sin(way * 5 + i) * sway, at[1] + 0.04 + high * (1 - (sway ? way : way * way)), at[2] + Math.sin(a) * r * 0.8);
    node.rotation.set(LEAN * 0.5, sway ? way * 4 + i : 0, sway ? Math.sin(way * 6 + i) : 0);
    node.scale = Math.max(0.001, size * (0.75 + 0.5 * chance(i, seed + 2)) * smooth(way / 0.15) * (1 - smooth((way - 0.85) / 0.15)));
  }, glow);
}
/** Spikes grow out of the table in a circle, leaning out, and sink back. */
export function grow(s: Show, shape: ShapeId, color: number, count: number, from: number, to: number, { radius = 0.3, size = 0.34, lean = 0.4, at = [0, 0, 0] as Point, thin = 0.6, glow = 0, seed = 0 } = {}) {
  s.many(shape, color, count, from, to, (node, i, k) => {
    const angle = ((i + chance(i, seed) * 0.5) / count) * TAU, tall = size * (0.65 + 0.6 * chance(i, seed + 1)) * spring((k - (i % 4) * 0.05) / 0.3) * (1 - smooth((k - 0.62) / 0.38));
    node.visible &&= tall > 0.01;
    node.rotation.set(lean * Math.cos(angle), 0, -lean * Math.sin(angle));
    node.position.set(at[0] + Math.sin(angle) * radius, at[1] + tall * 0.42, at[2] + Math.cos(angle) * radius);
    node.scale.set(size * thin, Math.max(0.001, tall), size * thin);
  }, glow);
}
/** Wind around something: a ribbon that runs up and away. */
export function swirl(s: Show, color: number, from: number, to: number, { radius = 0.42, high = 0.7, turn = 0, at = [0, 0, 0] as Point, spinning = 2.4, shape = "swirl" as ShapeId, glow = 0.8 } = {}) {
  s.put(shape, color, from, to, ({ node, material }, k) => {
    node.position.set(at[0], at[1] + high * 0.5 + 0.04, at[2]);
    node.scale.set(radius * 2, high, radius * 2);
    node.rotation.y = turn - k * spinning;
    material.data.reveal = [smooth((k - 0.35) / 0.65) * 1.1 - 0.06, smooth(k / 0.55) * 1.1 - 0.04, glow, 1];
  }, glow);
}
/** The stroke of a blade across `at`, in the plane that faces you. `roll` turns it. */
export function slash(s: Show, color: number, size: number, from: number, to: number, at: Point, roll: number, wide = 1) {
  s.put("crescent", color, from, to, ({ node, material }, k) => {
    node.rotation.set(LEAN, 0, roll);
    // its middle is on the stroke, not at the center of its circle
    node.position.set(...facing(at, -Math.cos(roll) * size * 0.78, -Math.sin(roll) * size * 0.78));
    node.scale.set(size * wide * (1 + k * 0.1), size, 1);
    material.data.reveal = [smooth((k - 0.3) / 0.7) * 1.1 - 0.05, fast(k / 0.32) * 1.12, 1, 1];
  }, 1);
}
/** Arrows behind something, up or down: more Power, or less. */
export function arrows(s: Show, color: number, count: number, from: number, to: number, down = false, size = 0.34, high = 0.62) {
  s.many("chevron", color, count, from, to, (node, i, k) => {
    const way = clamp((k - i * 0.14) / (1 - (count - 1) * 0.14)), h = down ? 1 - way : way, wide = size * swell(way, 0.25, 0.55) * (1 - i * 0.12);
    node.position.set(0, 0.12 + h * high, -0.2);
    node.rotation.set(LEAN * 0.8, 0, down ? Math.PI : 0);
    node.scale = Math.max(0.001, wide);
  }, 0.9);
}
/** A thing comes in, stands there and dissolves into light from the bottom up. */
export function thing(s: Show, shape: ShapeId, from: number, to: number, at: Point, size: number, { enter = "grow" as "grow" | "drop" | "rise" | "none", turn = 0, sway = 0, lean = -0.35, color = 0xffffff, leave = 0.7, face = 0, glow = 0 } = {}): Prop {
  return s.put(shape, color, from, to, ({ node, material }, k) => {
    const come = clamp(k / 0.28), high = enter === "drop" ? (1 - come * come) * 1.1 : enter === "rise" ? (spring(come) - 1) * 0.5 : 0;
    node.position.set(at[0], at[1] + high, at[2]);
    node.rotation.set(lean, face + turn * k, Math.sin(k * 7) * sway);
    node.scale = Math.max(0.001, size * (enter === "grow" ? spring(come) : enter === "drop" ? 1 + 0.12 * Math.sin(clamp((k - 0.28) / 0.14) * Math.PI) : 1));
    material.data.reveal = [k > leave ? smooth((k - leave) / (1 - leave)) * 1.12 - 0.06 : -1, 2, glow, TINTED.has(shape) ? 1 : 0];
  }, glow);
}
/** Cards come off a deck, fan out and go to a hand, to the left (`side` -1) or right. */
export function cards(s: Show, count: number, from: number, to: number, near: number, size = 0.3, side = -1) {
  s.many("card", 0xffffff, count, from, to, (node, i, k) => {
    const way = clamp((k - i * 0.1) / (1 - (count - 1) * 0.1)), up = spring(way / 0.45), off = smooth((way - 0.6) / 0.4), aside = (i - (count - 1) / 2) * 0.27;
    node.position.set((0.42 * side + aside) * up + off * 0.5 * side, 0.2 + 0.42 * up, near * off * 0.55);
    node.rotation.set(LEAN, (1 - up) * 2.6, -aside * 0.55 * up);
    node.scale = Math.max(0.001, size * smooth(way / 0.2) * (1 - off));
  });
}
/** Things fly from one place to another over a hill, one after the other. */
export function fly(s: Show, shape: ShapeId, color: number, count: number, from: number, to: number, start: Point, end: Point, { size = 0.16, high = 0.5, spread = 0.2, spinning = 6, glow = 0, aim = false } = {}) {
  s.many(shape, color, count, from, to, (node, i, k) => {
    const late = count > 1 ? 0.4 : 0, way = clamp((k - (i / count) * late) / (1 - late)), t = way * way * (1.6 - 0.6 * way), side = (chance(i) - 0.5) * 2 * spread * Math.sin(t * Math.PI);
    const dx = end[0] - start[0], dz = end[2] - start[2], long = Math.hypot(dx, dz) || 1;
    node.position.set(start[0] + dx * t - (dz / long) * side, start[1] + (end[1] - start[1]) * t + Math.sin(t * Math.PI) * high * (0.8 + 0.4 * chance(i, 2)), start[2] + dz * t + (dx / long) * side);
    if (aim) { node.rotation.set(LEAN, 0, Math.atan2(-dx, -dz * 0.9) + Math.sin(way * spinning + i) * 0.15); } else { node.rotation.set(LEAN, way * spinning * 0.4, way * spinning + i); }
    node.scale = Math.max(0.001, size * smooth(way / 0.12) * (1 - smooth((way - 0.88) / 0.12)));
  }, glow);
}
/** An arc of light drawn from one place to another. */
export function bow(s: Show, color: number, from: number, to: number, start: Point, end: Point, high = 1, thick = 1) {
  s.put("bow", color, from, to, ({ node, material }, k) => {
    const x = end[0] - start[0], z = end[2] - start[2], long = Math.hypot(x, z);
    node.position.set(...start);
    node.rotation.set(0, Math.atan2(-z, x), 0);
    node.scale.set(long, long * high, thick);
    material.data.reveal = [smooth((k - 0.35) / 0.65) * 1.1 - 0.05, smooth(k / 0.5) * 1.1 - 0.04, 1, 1];
  }, 1);
}

// ---------------------------------------------------------------- what each Act does

export interface Gesture {
  look: Look;
  from: number; to: number;
  /** Bigger and more of it for uncommons. */
  size: number; more: number;
  tall: number;
  /** 1 if it's played from the near side of the table, -1 from the far one. */
  near: number;
  /** How many cards are drawn, monsters planted and so on. */
  count: number;
  /** From here to where who played it sits, and to the middle of their dock. */
  hand: Point; dock: Point;
}

const upright = (node: Mesh3D, angle = 0) => node.rotation.set(LEAN, 0, angle);

export const GESTURES: Record<Act, (s: Show, g: Gesture) => void> = {
  shot(s, { look, from, to, size, more, tall, hand }) {
    const { main, light } = HUES[look.world], own = look.object !== look.matter, hit = from + (to - from) * 0.4, chest: Point = [0, tall * 0.55, 0.05];
    const count = look.object === "shuriken" ? 3 : look.object === "fry" ? 4 : 1;
    fly(s, look.object, look.object === "drop" ? main : light, count, from - 0.02, hit + (count > 1 ? 0.12 : 0.03), [hand[0] * 0.45, 0.5, hand[2] * 0.5], chest, { size: (count > 1 ? 0.22 : 0.36) * size, high: 0.22, spinning: look.object === "shuriken" ? 16 : 2, aim: look.object !== "shuriken" && look.object !== "fry", glow: own ? 0 : 0.6 });
    rays(s, light, 8 + more * 2, 0.6 * size, hit, hit + (to - hit) * 0.9, chest);
    ring(s, main, 0.8 * size, hit, to);
    scatter(s, look.matter, light, 8 + more * 4, hit, to, chest, { size: 0.17 * size });
  },
  fall(s, { look, from, to, size, more, tall }) {
    const { main, light, pale } = HUES[look.world], hit = from + (to - from) * 0.32;
    if (look.object === "rock") {
      s.put("rock", 0xffffff, from - 0.04, hit, ({ node }, k) => { node.position.set(0.75 * (1 - k), tall * 0.6 + 1.5 * (1 - k), -0.4 * (1 - k)); node.rotation.set(k * 5, k * 3, 0); node.scale = 0.34 * size; });
      s.many("flame", light, 4, from - 0.04, hit, (node, i, k) => { const back = 0.1 + i * 0.13; node.position.set(0.75 * (1 - k) + back * 0.42, tall * 0.6 + 1.5 * (1 - k) + back * 0.85, -0.4 * (1 - k) - 0.05); upright(node, -0.45); node.scale = (0.36 - i * 0.06) * size; }, 0.8);
      rays(s, pale, 9, 0.5 * size, hit, to, [0, tall * 0.5, 0.05]);
      shock(s, main, 0.6 * size, hit, to);
      scatter(s, "rock", light, 7, hit, to, [0, tall * 0.4, 0], { size: 0.11, speed: 1.5 });
      return;
    }
    rain(s, look.object, look.object === "drop" ? HUES.cafe.main : light, 5 + more * 3, from, to, { size: 0.19 * size, radius: 0.26, high: 1.1, glow: 0.6 });
    ring(s, main, 0.6 * size, hit, to);
    grow(s, look.matter, light, 5, hit, to, { radius: 0.24, size: 0.2 * size, glow: 0.6 });
  },
  slash(s, { look, from, to, size, tall, more }) {
    const { main, light, pale } = HUES[look.world], chest: Point = [0, tall * 0.55, 0.1], mid = from + (to - from) * 0.16;
    slash(s, main, 0.42 * size, from, from + (to - from) * 0.75, chest, -0.75);
    slash(s, light, 0.36 * size, mid, to, chest, Math.PI + 0.65);
    rays(s, pale, 6, 0.4 * size, mid, to, chest);
    scatter(s, look.matter, light, 4 + more * 3, mid, to, chest, { size: 0.12 * size });
  },
  erupt(s, { look, from, to, size, more }) {
    const { main, light, pale } = HUES[look.world];
    pool(s, main, 1.1 * size, from, to);
    grow(s, look.matter, main, 6 + more * 2, from, to, { radius: 0.3 * size, size: 0.42 * size, glow: 0.7 });
    grow(s, look.matter, light, 5 + more, from + 0.05, to, { radius: 0.2 * size, size: 0.3 * size, lean: 0.2, glow: 0.8, seed: 5 });
    scatter(s, "spike", pale, 5 + more * 2, from + 0.08, to, [0, 0.15, 0], { size: 0.09, speed: 0.7, up: 2.4, glow: 1 });
  },
  rise(s, { look, from, to, size, more }) {
    const { main, light, pale } = HUES[look.world], own = look.object !== look.matter;
    arrows(s, light, 1 + more, from, to, false, 0.32 * size, 0.6 * size);
    pool(s, main, 0.95 * size, from, to);
    wind(s, look.object, own ? 0xffffff : light, own ? 5 : 7 + more * 3, from, to, { size: (own ? 0.17 : 0.15) * size, glow: 0.4 });
    if (more) { wind(s, "petal", pale, 6, from + 0.08, to, { size: 0.1, radius: 0.46, turns: 1.1, seed: 9 }); }
  },
  close(s, { look, from, to, size, tall, more }) {
    const { main, light, pale } = HUES[look.world], hit = from + (to - from) * 0.42, own = !["shard", "leaf", "bean", "star", "flame"].includes(look.object) && look.tier === 1, shape = own ? look.object : "plate";
    const count = look.object === "nutshell" ? 2 : look.object === "bamboo" ? 9 : 6, tight = 0.3 + tall * 0.12;
    if (shape === "bubble") { // it's blown up around it instead
      s.many("bubble", main, 7, from, to, (node, i, k) => { const out = spring(k / 0.35), a = (i / 7) * TAU, gone = 1 - smooth((k - 0.7) / 0.3); node.position.set(Math.sin(a) * 0.3 * out, tall * (0.35 + 0.35 * (i % 3) * 0.5) + 0.05 * Math.sin(k * 6 + i), Math.cos(a) * 0.26 * out); node.rotation.set(-0.4, 0, a); node.scale = Math.max(0.001, (0.2 + 0.1 * (i % 3)) * out * gone); }, 0.6);
    } else {
      s.many(shape, own ? 0xffffff : light, count, from, to, (node, i, k) => {
        const t = clamp(k / 0.42), shut = t * t * (2.4 * t - 1.4), a = ((i + 0.5) / count) * TAU, r = 0.72 + (tight - 0.72) * shut, gone = 1 - smooth((k - 0.72) / 0.28), big = (look.object === "nutshell" ? 0.8 : look.object === "bamboo" ? 0.5 : 0.36) * size;
        node.position.set(Math.sin(a) * r, tall * 0.5 + 0.06, Math.cos(a) * r * 0.92);
        node.rotation.set(0, a, 0);
        node.scale = Math.max(0.001, big * smooth(k / 0.12) * gone * (1 + 0.12 * Math.sin(clamp((k - 0.42) / 0.15) * Math.PI)));
      });
    }
    ring(s, pale, 0.85 * size, hit, to);
    pool(s, main, 0.9 * size, hit - 0.05, to);
    if (more) { rays(s, pale, 8, 0.36 * size, hit, to, [0, tall * 0.6, 0.1]); }
  },
  press(s, { look, from, to, size, more, tall }) {
    const { main, light } = HUES[look.world], own = look.object !== look.matter;
    arrows(s, main, 1 + more, from, to, true, 0.34 * size, 0.7);
    pool(s, main, 1.1 * size, from, to, undefined, 1);
    if (own) { thing(s, look.object, from, to, [0, tall + 0.34, -0.05], 0.4 * size, { sway: 0.15, leave: 0.6 }); }
    wind(s, look.matter, light, 7 + more * 3, from, to, { down: true, size: 0.13 * size, turns: 0.5, high: 0.8 });
  },
  bind(s, { look, from, to, size, tall, more }) {
    const { main, light, deep } = HUES[look.world], hit = from + (to - from) * 0.35;
    if (look.world === "vitrix") {
      grow(s, "shard", light, 8 + more * 2, from, to, { radius: 0.27 * size, size: 0.42 * size, lean: -0.28, thin: 0.75 });
      grow(s, "shard", main, 6, from + 0.06, to, { radius: 0.36 * size, size: 0.26 * size, lean: 0.5, thin: 0.8, seed: 4 });
    } else {
      swirl(s, look.world === "nocthra" ? main : light, from, to, { shape: "vine", radius: 0.3 * size, high: tall * 0.9, spinning: 0.8, glow: 0.2 });
      swirl(s, look.world === "nocthra" ? deep : main, from + 0.04, to, { shape: "vine", radius: 0.34 * size, high: tall * 0.7, turn: Math.PI, spinning: 0.8, glow: 0.2 });
    }
    s.many("hoop", light, 2, from, to, (node, i, k) => { const shut = smooth(k / 0.35), wide = (1.15 - 0.5 * shut) * size * (1 - smooth((k - 0.75) / 0.25)); node.position.set(0, tall * (0.25 + i * 0.4) + (1 - shut) * 0.5, 0); node.rotation.set(0.12 * (i ? 1 : -1), 0, 0.1); node.scale.set(Math.max(0.001, wide), 1, Math.max(0.001, wide)); }, 0.9);
    if (look.object === "luna") { thing(s, "luna", from, to, [0.02, tall + 0.3, -0.12], 0.36, { sway: 0.2 }); }
    ring(s, light, 0.7 * size, hit, to);
  },
  gust(s, { look, from, to, size, more, dock }) {
    const { main, light } = HUES[look.world];
    swirl(s, light, from, to - 0.04, { radius: 0.42 * size, high: 0.62 * size });
    swirl(s, main, from + 0.04, to, { radius: 0.5 * size, high: 0.5 * size, turn: Math.PI });
    const long = Math.hypot(dock[0], dock[2]) || 1, away: Point = [(dock[0] / long) * 0.9, 0.3, (dock[2] / long) * 0.9];
    fly(s, more ? look.matter : look.object, look.object === "drop" ? main : light, look.object === "plane" ? 1 : 6 + more * 3, from + 0.04, to, [0, 0.25, 0], away, { size: (look.object === "plane" ? 0.4 : 0.15) * size, high: 0.35, spread: 0.45, aim: look.object === "plane", spinning: look.object === "plane" ? 3 : 7 });
    pool(s, light, 1 * size, from, to, undefined, 0.55);
  },
  sprout(s, { look, from, to, size, more, count }) {
    const { main, light, pale } = HUES[look.world], shape: ShapeId = look.world === "nocthra" ? "parasolghost" : "seedling";
    for (let i = 0; i < count; i++) {
      const at: Point = [(i - (count - 1) / 2) * 0.5, 0, 0], late = from + i * 0.07;
      pool(s, main, 0.8 * size, late, to, at);
      scatter(s, look.matter, light, 5 + more * 2, late + 0.06, to, [at[0], 0.08, 0], { speed: 0.9, size: 0.12 * size, up: 1.7, seed: i });
      grow(s, "leaf", main, 6, late, to, { at, radius: 0.18, size: 0.26 * size, lean: 0.8, thin: 0.9, seed: i });
      thing(s, shape, late, to, [at[0], 0.24 * size, 0], 0.42 * size, { enter: "rise", sway: 0.1, leave: 0.55 });
      ring(s, pale, 0.55 * size, late + 0.1, to, [at[0], 0.04, 0]);
    }
  },
  fan(s, { look, from, to, size, near, count, more, hand }) {
    const { main, light } = HUES[look.world], tinted = look.object === look.matter;
    pool(s, main, 1.1 * size, from, to);
    cards(s, count, from, to, near, 0.36 * size, hand[0] > 0 ? 1 : -1);
    wind(s, look.tier === 1 ? look.object : look.matter, tinted || look.tier > 1 ? light : look.object === "star" ? light : 0xffffff, 5 + more * 3, from, to, { radius: 0.42, high: 0.8, size: 0.14 * size, glow: 0.4 });
  },
  charge(s, { look, from, to, size, more, near }) {
    const { main, light, pale } = HUES[look.world], hit = from + (to - from) * 0.5;
    fly(s, look.object, look.object === look.matter ? light : 0xffffff, 6 + more * 2, from, hit + 0.12, [near * 1.3, 0.45, near * 0.15], [0, 0.1, 0], { size: 0.2 * size, high: 0.4, spread: 0.35 });
    column(s, light, 0.34 * size, 0.7 * size, hit, to);
    ring(s, pale, 0.9 * size, hit, to);
    pool(s, main, 1.2 * size, from, to);
  },
  wither(s, { look, from, to, size, more, tall }) {
    const { main, light, deep } = HUES[look.world];
    pool(s, deep, 1.3 * size, from, to, undefined, 1);
    swirl(s, main, from, to, { radius: 0.4 * size, high: tall + 0.2, spinning: -2.6 });
    wind(s, look.object, look.object === look.matter ? light : 0xffffff, 7 + more * 3, from, to, { down: true, radius: 0.5, size: 0.16 * size, turns: 1, high: 0.8 });
    grow(s, "thorn", main, 7, from, to, { radius: 0.32, size: 0.3 * size, lean: -0.35, thin: 0.9 });
  },
  cross(s, { look, from, to, size }) {
    const { light } = HUES[look.world], hit = from + (to - from) * 0.22, at: Point = [0, 0.42, 0.2], red = 0xf03048;
    s.many("bar", red, 2, from, to, (node, i, k) => {
      const t = clamp((k - i * 0.1) / 0.2), gone = smooth((k - 0.68) / 0.32);
      node.position.set(...facing(at, (i ? 1 : -1) * (1 - t) * 0.8, (1 - t) * 0.8));
      upright(node, i ? -0.78 : 0.78);
      node.scale.set(0.5 * size, Math.max(0.001, 0.86 * size * smooth(t / 0.5) * (1 - gone)), 0.6);
    }, 0.2);
    rays(s, light, 8, 0.6 * size, hit, to, at);
    scatter(s, "shard", light, 8, hit, to, at, { size: 0.13 });
    ring(s, light, 1.1, hit, to);
  },
  recall(s, { look, from, to, size, more, near }) {
    const { main, light, pale } = HUES[look.world];
    pool(s, main, 1.2 * size, from, to);
    swirl(s, light, from, to, { radius: 0.36 * size, high: 0.7 * size, spinning: 3.4 });
    fly(s, "card", 0xffffff, 1, from + 0.05, to, [-0.3, 0.05, 0], [-0.9, 0.5, near * 0.6], { size: 0.38 * size, high: 0.5, spinning: 6.28 });
    wind(s, look.matter, pale, 6 + more * 3, from, to, { size: 0.14 * size, radius: 0.4, high: 0.9, glow: 0.6 });
  },
};
