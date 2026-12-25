/**
 * What each rare and super rare does as it's played, one scene for each, after the picture on its card. They're put together from the
 * blocks in `spellBlocks.ts`, and staged the same way: a sign or a thing gathers, it strikes about 0.4 seconds in, and leaves something
 * behind. The table darkens and takes the scene's color meanwhile.
 */
import { HUES, arrows, bow, chance, column, facing, fly, grow, pool, rain, rays, ring, scatter, seal, shock, slash, swirl, thing, wind } from "./spellBlocks.js";
import type { SceneId } from "./spellLooks.js";
import type { Point, ShapeId } from "./spellShapes.js";
import { LEAN, clamp, fast, hueOf, smooth, spring, swell, type Show } from "./spellStage.js";

export interface Setting {
  /** 1 if it's played from the near side of the table, -1 from the far one. */
  near: number;
  /** How tall the target is. */
  tall: number;
  /** Where whom it's about stands, seen from the scene, and whom it hurts. */
  ids: Point[]; hits: Point[];
  /** Places, seen from the scene: the middle of the table, both moons, and of who played it the dock and the planets that pay. */
  middle: Point; moons: Point[]; dock: Point; energy: Point;
  quake: (force: number) => void;
}
type Scene = (s: Show, c: Setting) => void;

const TAU = Math.PI * 2;
const { cindra: FIRE, vitrix: ICE, mosshara: GREEN, nocthra: NIGHT, cafe: WARM } = HUES;
const GOLD = 0xffcf6b, ROSE = 0xff7ab8, BLOOD = 0xff4a3c;
const VIOLET_WORLD = hueOf(0xc8b0ff), BLUE_WORLD = hueOf(0x9cd8ff);
const up = ([x, y, z]: Point, high: number): Point => [x, y + high, z];
const ground = ([x, , z]: Point): Point => [x, 0.036, z];

/** Lands on whoever it hurts, a moment apart. */
const strikes = (s: Show, places: Point[], from: number, apart: number, hit: (at: Point, when: number, i: number) => void) => places.slice(0, 6).forEach((at, i) => hit(at, from + i * apart, i));

export const SCENE: Record<SceneId, Scene> = {
  // ---------------------------------------------------------------- super rares

  // a black lotus opens in the middle of the table, petal by petal, and two seeds of light fly from it to the planets that pay
  "cafe-lotus"(s, { near, energy, quake }) {
    const at: Point = [0, 0.05, near * 0.02];
    s.dusk(0.95, 0, 2.3);
    s.lamp(0xb070ff, 11, 0, 2.3, [0, 1.1, at[2] + 0.3]);
    seal(s, "mandala", 0xe8a83c, 1.2, 0.05, 2.2, [0, 0.036, at[2]], 0.7);
    column(s, 0xb070ff, 0.5, 1.7, 0.45, 2.1, at, 0.45);
    s.put("lotus", 0xffffff, 0.12, 2.2, ({ node, material }, k) => {
      const open = spring(k / 0.42), close = smooth((k - 0.82) / 0.18);
      node.position.set(at[0], at[1] + 0.05 + 0.05 * Math.sin(k * 9), at[2]);
      node.rotation.set(0.25, k * 0.9, 0);
      node.scale.set(0.52 * open * (1 - close), 0.62 * (1.5 - 0.5 * open) * (1 - close * 0.4) * clamp(k * 14), 0.52 * open * (1 - close));
      material.data.reveal = [-1, 0.12 + 1.1 * smooth(k / 0.4), 0, 0];
    });
    s.cue(0.62, () => { quake(0.8); });
    rays(s, GOLD, 14, 1.3, 0.62, 1.25, up(at, 0.3));
    shock(s, 0xb070ff, 1.7, 0.62, 1.3, at, 0.3);
    ring(s, GOLD, 2.6, 0.64, 1.4, ground(at));
    wind(s, "petal", 0xc060ff, 16, 0.5, 2.1, { at, radius: 0.85, high: 1.25, size: 0.17, turns: 0.9, glow: 0.4 });
    wind(s, "star", GOLD, 12, 0.6, 2.2, { at, radius: 1.15, high: 0.9, size: 0.12, turns: -0.6, glow: 1, seed: 5 });
    for (const i of [0, 1]) {
      const end: Point = [energy[0] + i * 0.18, 0.08, energy[2]];
      fly(s, "star", i ? 0xffe9b0 : 0xe0a0ff, 5, 1.05 + i * 0.12, 1.75 + i * 0.12, up(at, 0.4), end, { size: 0.24, high: 0.7, glow: 1, spread: 0.1 });
      column(s, GOLD, 0.2, 0.6, 1.62 + i * 0.12, 2.25, end);
    }
  },

  // a flask tips over it, the table turns into a spiral, and it's pulled out of shape by ribbons of three colors
  "cafe-dose"(s, { tall, quake }) {
    s.dusk(0.9, 0, 1.95);
    s.lamp(0xff4fc8, 10, 0.1, 1.95, [0, 0.9, 0.35]);
    s.put("spiral", 0xe84aac, 0.1, 1.95, ({ node, material }, k) => { node.position.set(0, 0.037, 0); node.rotation.set(-Math.PI / 2, 0, k * 7); const wide = 0.62 * spring(k / 0.3) * (1 + 0.05 * Math.sin(k * 24)); node.scale.set(wide, wide, 1); material.data.reveal = [smooth((k - 0.75) / 0.25) * 1.1 - 0.05, smooth(k / 0.3) * 1.1, 1, 1]; }, 1);
    s.put("spiral", 0x2cb8b8, 0.16, 1.9, ({ node, material }, k) => { node.position.set(0, 0.034, 0); node.rotation.set(-Math.PI / 2, 0, k * 7 + 1.05); const wide = 0.7 * spring(k / 0.3); node.scale.set(wide, wide, 1); material.data.reveal = [smooth((k - 0.7) / 0.3) * 1.1 - 0.05, smooth(k / 0.3) * 1.1, 0.7, 1]; }, 1);
    s.put("flask", 0xffffff, 0, 0.8, ({ node, material }, k) => { const tip = smooth((k - 0.25) / 0.35); node.position.set(0.32 - tip * 0.1, tall + 0.62 + 0.3 * (1 - spring(k / 0.25)), 0); node.rotation.set(-0.3, 0, tip * 2.2); node.scale = 0.5 * spring(k / 0.25); material.data.reveal = [k > 0.8 ? smooth((k - 0.8) / 0.2) * 1.1 : -1, 2, 0, 0]; });
    rain(s, "drop", 0xff4fad, 12, 0.32, 0.95, { radius: 0.13, high: tall + 0.5, size: 0.16, glow: 0.7 });
    s.cue(0.6, () => { quake(0.75); });
    shock(s, 0xff4fad, 1.2, 0.6, 1.2);
    ring(s, GOLD, 1.9, 0.6, 1.3);
    rays(s, 0xffb84a, 11, 0.7, 0.6, 1.15, [0, tall * 0.6, 0.05]);
    [0xe84aac, 0x2cb8b8, GOLD].forEach((color, i) => swirl(s, color, 0.5 + i * 0.09, 1.8, { radius: 0.36 + i * 0.07, high: 0.72 + i * 0.1, turn: i * 2.1, spinning: 6, glow: 0.5 }));
    column(s, 0xff7ad0, 0.4, 1.2, 0.6, 1.8);
    arrows(s, 0xffb84a, 3, 0.75, 1.9, false, 0.38, 0.75);
    scatter(s, "drop", 0xe84aac, 14, 0.6, 1.3, [0, tall * 0.6, 0], { size: 0.13, speed: 1.6, up: 2.2, glow: 0.6 });
  },

  // the sky is cut open over the wearer and the blade falls out of it, stands in the table behind them, and small worlds go around its edge
  "cafe-sword"(s, { tall, quake }) {
    const back: Point = [0, 0, -0.26];
    s.dusk(1, 0, 2.05);
    s.lamp(0x9fc8ff, 12, 0.25, 2.05, [0, 1, 0.3]);
    slash(s, 0x9a5cff, 0.55, 0, 0.6, [0, tall + 0.85, -0.3], 1.45);
    slash(s, 0x9fe8ff, 0.44, 0.06, 0.62, [0, tall + 0.85, -0.29], 1.45);
    s.put("sword", 0xffffff, 0.2, 1.95, ({ node, material }, k) => {
      const t = clamp(k / 0.13), fall = t * t;
      node.position.set(back[0], 0.66 + 1.6 * (1 - fall) + 0.02 * Math.sin(k * 60) * (1 - smooth((k - 0.13) / 0.12)), back[2]);
      node.rotation.set(-0.3, (1 - fall) * 5, Math.PI);
      node.scale = 1.12;
      material.data.reveal = [k > 0.78 ? smooth((k - 0.78) / 0.22) * 1.12 - 0.05 : -1, 2, 0.15, 0];
    });
    s.cue(0.42, () => { quake(1); });
    shock(s, 0x9a5cff, 1.5, 0.42, 1.05, back, 0.4);
    ring(s, 0x9fe8ff, 2.3, 0.42, 1.15, ground(back));
    ring(s, GOLD, 1.5, 0.5, 1.3, ground(back));
    rays(s, 0x9fd8ff, 13, 0.95, 0.42, 0.95, [0, 0.3, -0.2]);
    scatter(s, "shard", 0x9fe8ff, 12, 0.42, 1.2, [0, 0.1, -0.2], { speed: 1.7, up: 2.3, size: 0.16 });
    // the horizon: thin orbits around the blade
    for (const i of [0, 1]) {
      s.put("hoop", i ? GOLD : 0x9fe8ff, 0.5 + i * 0.1, 1.95, ({ node }, k) => { const wide = (1.0 + i * 0.3) * spring(k / 0.3) * (1 - smooth((k - 0.75) / 0.25)); node.position.set(0, 0.55, -0.2); node.rotation.set(0.35 - i * 0.5, 0, i ? -0.3 : 0.25); node.scale.set(Math.max(0.001, wide), 0.7, Math.max(0.001, wide)); }, 1);
    }
    s.many("moon", 0xffffff, 3, 0.6, 1.95, (node, i, k) => { const a = (i / 3) * TAU + k * 5, r = 0.62 * spring(k / 0.3); node.position.set(Math.cos(a) * r, 0.55 + Math.sin(a) * 0.2, -0.2 + Math.sin(a) * r * 0.9); node.scale = Math.max(0.001, 0.2 * (1 - smooth((k - 0.7) / 0.3))); });
    column(s, 0x7aa8ff, 0.3, 1.8, 0.42, 1.5, back, 0.7);
  },

  // ---------------------------------------------------------------- Cindra

  // a cauldron tips over the moon, lava runs down it and bursts out of the ground under everyone it burns
  "cindra-t3"(s, { near, ids, quake }) {
    s.dusk(0.7, 0, 1.5);
    s.lamp(0xff6a2c, 11, 0.1, 1.5, [0, 0.7, 0.3 - near * 0.3]);
    s.put("kettlepot", 0xffffff, 0, 1.05, ({ node, material }, k) => { const tip = smooth((k - 0.15) / 0.25); node.position.set(-0.42, 0.95 + 0.25 * (1 - spring(k / 0.18)), -0.08); node.rotation.set(-0.25, 0, -tip * 1.75); node.scale = 0.58 * spring(k / 0.18); material.data.reveal = [k > 0.78 ? smooth((k - 0.78) / 0.22) * 1.1 : -1, 2, 0, 0]; });
    s.many("drop", FIRE.light, 11, 0.24, 0.95, (node, i, k) => { const way = clamp((k - i * 0.045) / 0.45); node.position.set(-0.12 + way * 0.14, 0.95 - way * way * 0.62, 0.02); node.rotation.set(0, i, 0.2); node.scale = Math.max(0.001, (0.26 - 0.06 * chance(i)) * smooth(way / 0.1) * (1 - smooth((way - 0.85) / 0.15))); }, 0.9);
    seal(s, "seal-cindra", FIRE.main, 0.82, 0.05, 1.5);
    pool(s, 0xff5a1c, 1.9, 0.25, 1.5, undefined, 1);
    s.cue(0.4, () => { quake(0.45); });
    shock(s, FIRE.light, 0.95, 0.4, 0.95);
    grow(s, "flame", FIRE.main, 12, 0.36, 1.45, { radius: 0.5, size: 0.42, lean: 0.35, glow: 0.8 });
    strikes(s, ids, 0.38, 0.06, (at, when, i) => {
      grow(s, "flame", FIRE.light, 5, when, when + 0.85, { at: ground(at), radius: 0.2, size: 0.4, glow: 0.8, seed: i });
      scatter(s, "rock", 0xffffff, 4, when, when + 0.7, up(at, 0.15), { size: 0.12, up: 2.2, seed: i });
    });
  },

  // three bombs on a chain: the first goes off on the target, and each next one on whoever it jumps to
  "cindra-chain"(s, { tall, hits, quake }) {
    const all: Point[] = hits.length ? hits : [[0, 0, 0]];
    s.dusk(0.65, 0, 1.6);
    s.lamp(0xff7a2c, 12, 0.18, 1.5, [0, 0.8, 0.3]);
    strikes(s, all, 0.24, 0.24, (at, when, i) => {
      const chest = up(at, tall * 0.5), next = all[i + 1];
      thing(s, "bomb", when - 0.24, when + 0.02, up(at, tall + 0.18), 0.4, { enter: "drop", leave: 1.1, sway: 0.2 });
      rays(s, FIRE.light, 11, 0.75, when, when + 0.5, chest, i);
      grow(s, "flame", FIRE.main, 8, when, when + 0.75, { at: ground(at), radius: 0.28, size: 0.46, glow: 0.7, seed: i });
      shock(s, FIRE.light, 0.8, when, when + 0.5, ground(at), 0.3);
      scatter(s, "flame", FIRE.light, 8, when, when + 0.75, chest, { size: 0.17, speed: 1.8, seed: i, glow: 0.7 });
      pool(s, FIRE.main, 1.4, when, when + 0.9, at, 1);
      s.cue(when, () => { quake(i ? 0.4 : 0.6); });
      if (next) {
        const steps = 9;
        s.many("link", 0xffb45e, steps, when, when + 0.75, (node, n, k) => { const t = (n + 0.5) / steps, here = spring((k * 2.2 - t) / 0.3) * (1 - smooth((k * 1.6 - 0.55 - t) / 0.3)); node.position.set(at[0] + (next[0] - at[0]) * t, tall * 0.5 + Math.sin(t * Math.PI) * 0.3, at[2] + (next[2] - at[2]) * t); node.rotation.set(LEAN + (n % 2 ? 1.2 : 0), 0, Math.atan2(-(next[0] - at[0]), (at[2] - next[2]) * 0.9)); node.scale = Math.max(0.001, 0.17 * here); }, 0.5);
      }
    });
  },

  // rockets go up from the player's side and burst over the weakest, one color after the other
  "cindra-finale"(s, { near, hits, middle, dock, quake }) {
    const aim = hits.length ? hits : [middle], count = 5, tones = [BLOOD, 0xffc24a, 0xff7ad0, 0x6ac8ff, 0xfff0b0];
    s.dusk(0.85, 0, 1.8);
    for (let i = 0; i < count; i++) {
      const under = aim[i % aim.length], when = 0.3 + i * 0.17, start: Point = [dock[0] + (i - 2) * 0.42, 0.05, dock[2] * 0.85], end: Point = [under[0] + (chance(i, 4) - 0.5) * 0.8, 0.85 + (i % 2) * 0.22, under[2] - 0.05 + (chance(i, 6) - 0.5) * 0.35];
      s.put("rocket", 0xffffff, when - 0.3, when, ({ node }, k) => { const t = k * k * 0.4 + k * 0.6; node.position.set(start[0] + (end[0] - start[0]) * t, start[1] + (end[1] - start[1]) * Math.sin(t * Math.PI / 2), start[2] + (end[2] - start[2]) * t); node.rotation.set(near > 0 ? LEAN * 0.7 : 0.3, 0, -(end[0] - start[0]) * 0.5); node.scale = 0.36; });
      s.lamp(tones[i], 8, when, when + 0.5, up(end, 0));
      rays(s, tones[i], 12, 0.62, when, when + 0.55, end, i);
      rays(s, 0xfffbe8, 7, 0.34, when, when + 0.4, end, i + 9);
      // the stars hang in the air a moment, then sink
      s.many("star", tones[i], 9, when, when + 0.85, (node, n, k) => { const a = (n / 9) * TAU + i, r = 0.46 * fast(k / 0.5); node.position.set(...facing([end[0], end[1] - k * k * 0.35, end[2]], Math.cos(a) * r, Math.sin(a) * r)); node.rotation.set(LEAN, 0, k * 3 + n); node.scale = Math.max(0.001, 0.17 * (1 - smooth((k - 0.45) / 0.55))); }, 1);
      s.cue(when, () => { quake(0.22 + i * 0.05); });
    }
    strikes(s, hits, 0.38, 0.1, (at, when) => { ring(s, 0xffc24a, 0.9, when, when + 0.6, ground(at)); pool(s, FIRE.main, 1, when, when + 0.8, at); });
  },

  // the sun comes up behind them, two swords cross, and both strokes are seen at once
  "cindra-duel"(s, { tall, hits, quake }) {
    const other = hits.find(([x, , z]) => Math.hypot(x, z) > 0.1), chest: Point = [0, tall * 0.55, 0.1];
    s.dusk(0.8, 0, 1.55);
    s.lamp(0xff8a4c, 10, 0.05, 1.5, [0, 0.8, 0.4]);
    s.put("sun", 0xffffff, 0, 1.5, ({ node, material }, k) => { node.position.set(0, 0.2 + 0.34 * spring(k / 0.32), -0.42); node.rotation.set(LEAN * 0.6, 0, 0); node.scale = 0.9; material.data.reveal = [k > 0.7 ? smooth((k - 0.7) / 0.3) * 1.1 - 0.05 : -1, 2, 0.5, 0]; });
    rays(s, 0xffc26a, 16, 1, 0.12, 1.1, [0, 0.62, -0.45], 3);
    for (const side of [-1, 1]) {
      s.put("katana", 0xffffff, 0.05, 0.95, ({ node, material }, k) => { const t = clamp(k / 0.33); node.position.set(...facing([0, tall * 0.55, 0.14], side * (0.7 - 0.62 * t * t), 0.04)); node.rotation.set(LEAN, 0, side * (1.9 - 1.15 * t * t)); node.scale = 0.72; material.data.reveal = [k > 0.65 ? smooth((k - 0.65) / 0.35) * 1.1 : -1, 2, 0.2, 0]; });
    }
    s.cue(0.35, () => { quake(0.6); });
    slash(s, 0xff7a3c, 0.62, 0.32, 0.85, chest, -0.8);
    slash(s, 0xbfe4ff, 0.62, 0.38, 0.92, chest, Math.PI + 0.8);
    rays(s, 0xfffbe8, 10, 0.75, 0.36, 0.8, chest);
    scatter(s, "petal", 0xff9a7a, 11, 0.36, 1.4, chest, { size: 0.14, speed: 1.2, up: 1.7 });
    ring(s, 0xffa84a, 1.6, 0.36, 1);
    if (other) {
      slash(s, 0xffc26a, 0.5, 0.42, 0.95, up(other, tall * 0.55), -0.8);
      slash(s, 0xffffff, 0.42, 0.46, 0.95, up(other, tall * 0.55), Math.PI + 0.8);
      ring(s, 0xffa84a, 1, 0.42, 1, ground(other));
    }
  },

  // ---------------------------------------------------------------- Vitrix

  // a pinwheel turns faster and faster behind it, until the wind lifts it
  "vitrix-t3"(s, { tall, quake }) {
    s.dusk(0.55, 0, 1.4);
    s.lamp(0x8fe0ff, 9, 0.1, 1.4, [0, 0.8, 0.3]);
    seal(s, "seal-vitrix", ICE.main, 0.68, 0, 1.4, undefined, 2.4);
    s.put("pinwheel", 0xffffff, 0, 1.35, ({ node, material }, k) => { node.position.set(0, tall + 0.36, -0.34); node.rotation.set(LEAN * 0.8, 0, -k * k * 26); node.scale = 0.66 * spring(k / 0.25); material.data.reveal = [k > 0.75 ? smooth((k - 0.75) / 0.25) * 1.1 - 0.05 : -1, 2, 0.15, 0]; });
    [ICE.light, ICE.main, 0x7a8cff].forEach((color, i) => swirl(s, color, 0.3 + i * 0.1, 1.15 + i * 0.1, { radius: 0.46 + i * 0.1, high: 0.75 + i * 0.15, turn: i * 2.1, spinning: 4.5 }));
    s.cue(0.45, () => { quake(0.25); });
    ring(s, ICE.pale, 1.7, 0.42, 1.05);
    wind(s, "petal", ICE.light, 13, 0.3, 1.4, { radius: 0.5, high: 1.05, size: 0.15, turns: 1.3 });
    arrows(s, ICE.pale, 2, 0.5, 1.35, false, 0.38);
  },

  // two small worlds trade places along two arcs, over both moons
  "vitrix-swap"(s, { moons, quake }) {
    const [a, b] = moons;
    s.dusk(0.75, 0, 1.6);
    s.lamp(0x7ac0ff, 10, 0.1, 1.6, [0, 1, 0.4]);
    moons.forEach((at, i) => { seal(s, "seal-vitrix", i ? ICE.main : 0x8a6cf0, 0.72, 0.02, 1.55, ground(at), i ? 2.6 : -2.6); column(s, i ? ICE.light : 0xa08aff, 0.52, 0.8, 0.1, 1.35, ground(at), 0.6); });
    for (const [n, [from, to]] of [[a, b], [b, a]].entries()) {
      const bend = n ? 0.62 : -0.62, tone = n ? 0xa08aff : ICE.light;
      const at = (t: number): Point => [from[0] + (to[0] - from[0]) * t, 0.35 + Math.sin(t * Math.PI) * 0.4, from[2] + Math.sin(t * Math.PI) * bend];
      s.put("moon", 0xffffff, 0.12, 1.3, ({ node, material }, k) => { const t = smooth((k - 0.1) / 0.72); node.position.set(...at(t)); node.rotation.set(0, k * 6, 0.3); node.scale = 0.95 * spring(k / 0.2); material.data.hue = n ? VIOLET_WORLD : BLUE_WORLD; material.data.reveal = [k > 0.85 ? smooth((k - 0.85) / 0.15) * 1.1 : -1, 2, 0.4, 0]; });
      s.put("hoop", GOLD, 0.12, 1.25, ({ node }, k) => { const t = smooth((k - 0.1) / 0.72); node.position.set(...at(t)); node.rotation.set(0.5, 0, n ? 0.4 : -0.4); node.scale.set(0.62 * spring(k / 0.2), 0.62, 0.62 * spring(k / 0.2)); }, 0.7);
      // what they leave in the air
      s.many("star", tone, 12, 0.2, 1.5, (node, i, k) => { const t = (i + 0.5) / 12, here = swell(clamp((k * 1.25 - t * 0.72) / 0.4), 0.2, 0.4); node.position.set(...at(t)); node.rotation.set(LEAN, 0, i + k * 2); node.scale = Math.max(0.001, 0.2 * here); }, 1);
    }
    s.cue(1.02, () => { quake(0.35); });
    for (const at of moons) { ring(s, ICE.pale, 1.7, 1, 1.6, ground(at)); }
  },

  // a dish hears the Trick, its waves come in high, and are cut to one flat line that falls to pieces
  "vitrix-null"(s, { quake }) {
    const at: Point = [0, 0.5, 0.25], count = 17;
    s.dusk(0.75, 0, 1.4);
    s.lamp(0x6cb4ff, 9, 0, 1.3, [0, 0.8, 0.5]);
    thing(s, "dish", 0, 1.35, [0, 0.62, -0.62], 0.62, { enter: "rise", sway: 0.04, leave: 0.75 });
    for (let i = 0; i < 3; i++) { s.put("hoop", ICE.light, 0.05 + i * 0.09, 0.42 + i * 0.09, ({ node }, k) => { const wide = 0.5 + (1 - k) * 1; node.position.set(0, 0.62 + 0.25 * (1 - k), -0.3 + 0.45 * (1 - k)); node.rotation.set(1.1, 0, 0); node.scale.set(wide, 1, wide); }, 1); }
    s.many("bar", ICE.main, count, 0.08, 1.1, (node, i, k) => {
      const flat = smooth((k - 0.38) / 0.06), wave = 0.12 + 0.46 * Math.abs(Math.sin(i * 1.9 + Math.floor(k * 22) * 0.7)) * Math.exp(-(((i - 8) / 7) ** 2)), gone = smooth((k - 0.82) / 0.18);
      node.position.set(...facing(at, (i - (count - 1) / 2) * 0.095, 0));
      node.rotation.set(LEAN, 0, 0);
      node.scale.set(0.36 * (1 - gone), Math.max(0.001, (wave * (1 - flat) + 0.035) * smooth(k / 0.08) * (1 - gone)), 0.4);
    }, 0.4);
    s.cue(0.48, () => { quake(0.4); });
    s.put("bar", 0xff5a6a, 0.4, 0.95, ({ node }, k) => { node.position.set(...facing(at, 0, 0.02)); node.rotation.set(LEAN, 0, Math.PI / 2); node.scale.set(0.16 * (1 - smooth((k - 0.5) / 0.5)), 2 * fast(k / 0.25), 0.5); }, 1);
    s.many("block", ICE.main, 16, 0.48, 1.35, (node, i, k) => { const x = (chance(i) - 0.5) * 1.7, t = k * 0.85; node.position.set(...facing([at[0], Math.max(-0.4, 0.5 * t * (chance(i, 2) + 0.4) - 1.1 * t * t), at[2]], x * (1 + k * 0.3), 0.6 + (chance(i, 3) - 0.5) * 0.4)); node.rotation.set(LEAN, 0, 0); const size = 0.13 * (0.5 + chance(i, 5)) * (Math.floor(k * 14 + i) % 4 ? 1 : 0.45) * (1 - k); node.scale.set(size * 1.5, size, size); }, 0.4);
    ring(s, ICE.light, 1.7, 0.48, 1.1);
  },

  // the letter flies in from their side, turns around on its own wake, and hits the one it's sent to
  "vitrix-sender"(s, { near, tall, middle, quake }) {
    const turn: Point = [middle[0] - (middle[0] ? Math.sign(middle[0]) * 0.1 : 0.4), 0.62, near * 0.85], chest: Point = [0, tall * 0.55, 0.05];
    s.dusk(0.6, 0, 1.45);
    s.lamp(0x8fe0ff, 9, 0.3, 1.45, [0, 0.8, 0.3]);
    s.put("letterwings", 0xffffff, 0, 0.62, ({ node }, k) => {
      const back = smooth((k - 0.42) / 0.58) ** 1.4, out = smooth(k / 0.42), start: Point = [turn[0] + 0.7, 0.9, turn[2] - near * 1.2];
      node.position.set(back ? turn[0] + (chest[0] - turn[0]) * back : start[0] + (turn[0] - start[0]) * out, (back ? turn[1] + (chest[1] - turn[1]) * back : start[1] + (turn[1] - start[1]) * out) + 0.12 * Math.sin(k * Math.PI), back ? turn[2] + (chest[2] - turn[2]) * back : start[2] + (turn[2] - start[2]) * out);
      node.rotation.set(LEAN * 0.8, smooth((k - 0.34) / 0.2) * TAU, (1 - out) * 0.5 - back * 0.3);
      node.scale = 0.5 * spring(k / 0.15) * (1 - 0.35 * back);
    });
    bow(s, ICE.light, 0.26, 1.05, turn, chest, 0.8, 1.4);
    bow(s, ICE.main, 0.32, 1.12, turn, up(chest, 0.05), 1.3, 0.9);
    rays(s, ICE.light, 8, 0.45, 0.24, 0.62, turn);
    grow(s, "shard", ICE.light, 9, 0.6, 1.4, { radius: 0.3, size: 0.42, lean: 0.5, thin: 0.7 });
    rays(s, ICE.light, 11, 0.7, 0.6, 1.05, chest);
    s.cue(0.6, () => { quake(0.5); });
    shock(s, ICE.main, 0.85, 0.6, 1.1);
    seal(s, "seal-vitrix", ICE.main, 0.62, 0.55, 1.45);
    scatter(s, "petal", ICE.pale, 9, 0.6, 1.4, chest, { size: 0.13, up: 1.8 });
  },

  // a shell sounds, and everything it sends out is answered by a second one, in violet
  "vitrix-echo"(s, { near, quake }) {
    const at: Point = [0, 0.36, 0];
    s.dusk(0.7, 0, 1.6);
    s.lamp(0x9ab8ff, 9, 0.1, 1.55, [0, 0.8, 0.4]);
    seal(s, "seal-vitrix", ICE.main, 0.8, 0, 1.55, [0, 0.036, 0], 0.8);
    s.put("shell", 0xffffff, 0, 1.5, ({ node, material }, k) => { const beat = Math.exp(-((k - 0.27) ** 2) * 900) + Math.exp(-((k - 0.56) ** 2) * 900); node.position.set(...at); node.rotation.set(-0.45, 0.12 * Math.sin(k * 9), 0); node.scale = 0.58 * spring(k / 0.2) * (1 + 0.18 * beat); material.data.reveal = [k > 0.78 ? smooth((k - 0.78) / 0.22) * 1.1 : -1, 2, 0.1, 0]; });
    [[0.38, ICE.light], [0.82, 0xc48aff]].forEach(([when, color], n) => {
      s.cue(when, () => { quake(n ? 0.25 : 0.4); });
      for (let i = 0; i < 3; i++) { s.put("hoop", color, when + i * 0.08, when + 0.6 + i * 0.08, ({ node }, k) => { const wide = 0.5 + fast(k) * (1.6 + i * 0.15); node.position.set(0, at[1] + 0.1, 0.1 + k * 0.1); node.rotation.set(0.7, 0, 0); node.scale.set(wide * (1 - 0.15 * k), 1.3 * (1 - k) + 0.1, wide * (1 - 0.15 * k)); }, 1); }
      ring(s, color, 2.4 - n * 0.4, when, when + 0.7);
      rays(s, color, 10, 0.75, when, when + 0.45, up(at, 0.1), n);
    });
    fly(s, "card", 0xffffff, 2, 0.9, 1.6, up(at, 0.1), [0, 0.4, near * 0.8], { size: 0.32, spread: 0.6, spinning: 6.28 });
  },

  // a flock of paper cranes comes from the player's side, circles the moons, and leaves a feather of light on everyone it guards
  "vitrix-cranes"(s, { near, ids, moons, quake }) {
    const count = 18;
    s.dusk(0.6, 0, 1.7);
    s.lamp(0x9fd0ff, 9, 0.1, 1.7, [0, 1, 0.3]);
    s.many("crane", 0xffffff, count, 0, 1.65, (node, i, k) => {
      const way = clamp((k - (i / count) * 0.22) / 0.78), moon = moons[i % moons.length], turn = (i / count) * TAU * 2 + way * 5.2 * (i % 2 ? 1 : -1), r = 0.5 + 0.28 * chance(i), out = smooth(way / 0.3), gone = smooth((way - 0.72) / 0.28);
      const x = moon[0] + Math.cos(turn) * r, z = moon[2] + Math.sin(turn) * r * 0.75, high = 0.55 + 0.35 * chance(i, 3);
      node.position.set((i - count / 2) * 0.16 * (1 - out) + x * out, 0.15 + (high - 0.15) * out + gone * 0.9, near * 1.4 * (1 - out) + z * out);
      const ahead = turn + (i % 2 ? Math.PI / 2 : -Math.PI / 2);
      node.rotation.set(-0.25, out < 0.6 ? (near > 0 ? Math.PI : 0) : Math.atan2(Math.cos(ahead), Math.sin(ahead)), 0.25 * Math.sin(way * 9 + i));
      const size = 0.36 * smooth(way / 0.08) * (1 - gone);
      // wings beat
      node.scale.set(Math.max(0.001, size), Math.max(0.001, size * (0.5 + 1.5 * Math.sin(way * 40 + i))) , Math.max(0.001, size));
    });
    for (const at of moons) { ring(s, ICE.light, 1.7, 0.45, 1.2, ground(at)); pool(s, ICE.main, 1.7, 0.2, 1.6, at, 0.6); }
    s.cue(0.55, () => { quake(0.2); });
    strikes(s, ids, 0.5, 0.07, (at, when, i) => {
      s.many("plate", ICE.light, 5, when, when + 0.75, (node, n, k) => { const a = ((n + 0.5) / 5) * TAU, shut = fast(k / 0.4), r = 0.7 - 0.36 * shut; node.position.set(at[0] + Math.sin(a) * r, 0.3, at[2] + Math.cos(a) * r); node.rotation.set(0, a, 0); node.scale = Math.max(0.001, 0.34 * smooth(k / 0.15) * (1 - smooth((k - 0.6) / 0.4))); });
      wind(s, "petal", ICE.pale, 5, when, when + 0.9, { at, size: 0.12, seed: i, down: true });
    });
  },

  // ---------------------------------------------------------------- Mosshara

  // a peony with the moon in its heart opens beside the player's planets, and lights two of them
  "mosshara-t3"(s, { near, quake }) {
    const at: Point = [near * 0.62, 0.05, -near * 0.1];
    s.dusk(0.65, 0, 1.6);
    s.lamp(0xffb8e0, 10, 0.2, 1.6, [at[0], 0.9, at[2] + 0.3]);
    seal(s, "seal-mosshara", 0xe85a9c, 0.7, 0, 1.55, ground(at), 0.6);
    grow(s, "leaf", GREEN.main, 9, 0, 1.5, { at: ground(at), radius: 0.34, size: 0.4, lean: 1.05, thin: 0.9 });
    s.put("peony", 0xffffff, 0.08, 1.5, ({ node, material }, k) => { const open = spring(k / 0.45), close = smooth((k - 0.84) / 0.16); node.position.set(at[0], 0.1, at[2]); node.rotation.set(0.3, k * 0.7, 0); node.scale.set(0.6 * open * (1 - close), 0.62 * (1.4 - 0.4 * open) * (1 - close) * clamp(k * 14), 0.6 * open * (1 - close)); material.data.reveal = [-1, 0.15 + 1.1 * smooth(k / 0.4), 0.15, 0]; });
    s.put("moon", 0xfff4d8, 0.42, 1.5, ({ node }, k) => { node.position.set(at[0], 0.26 + 0.42 * spring(k / 0.4), at[2]); node.rotation.set(-0.5, 0, k); node.scale = 0.56 * spring(k / 0.3) * (1 - smooth((k - 0.8) / 0.2)); }, 0.1);
    column(s, 0xffa8d8, 0.4, 1.2, 0.45, 1.45, ground(at), 0.4);
    s.cue(0.5, () => { quake(0.3); });
    ring(s, 0xffd0e8, 1.8, 0.48, 1.15, ground(at));
    wind(s, "petal", ROSE, 13, 0.35, 1.55, { at, radius: 0.7, high: 1, size: 0.17, turns: 0.7 });
    for (const i of [0, 1]) {
      const home: Point = [-i * near * 0.19, 0.08, 0];
      fly(s, "star", 0xfff0c8, 4, 0.6 + i * 0.1, 1.15 + i * 0.1, up(at, 0.6), home, { size: 0.24, high: 0.35, glow: 1, spread: 0.08 });
      column(s, 0xfff0c8, 0.18, 0.55, 1.05 + i * 0.1, 1.6, home);
    }
  },

  // a flower opens under it, ring after ring, larger than it should be
  "mosshara-bloom"(s, { tall, quake }) {
    s.dusk(0.65, 0, 1.65);
    s.lamp(0xffa85c, 10, 0.2, 1.65, [0, 0.8, 0.35]);
    seal(s, "seal-mosshara", GREEN.main, 0.8, 0, 1.6, undefined, 0.7);
    grow(s, "leaf", GREEN.main, 11, 0, 1.55, { radius: 0.42, size: 0.4, lean: 1.1, thin: 0.95 });
    s.put("overbloom", 0xffffff, 0.05, 1.6, ({ node, material }, k) => { const open = spring(k / 0.55), close = smooth((k - 0.85) / 0.15), wide = 0.6 * (0.35 + 0.65 * open) * (1 - close); node.position.set(0, 0.02, -0.02); node.rotation.set(0.12, k * 1.1, 0); node.scale.set(wide, 0.4 * (1 - close) * clamp(k * 12), wide); material.data.reveal = [-1, 0.06 + 1.15 * smooth(k / 0.55), 0.1, 0]; });
    [0.25, 0.42, 0.59].forEach((when, i) => { ring(s, [0xff8a6a, 0xffb86a, 0xffe0a0][i], 1 + i * 0.5, when, when + 0.6); s.cue(when, () => { quake(0.18 + i * 0.14); }); });
    arrows(s, 0xffb84a, 3, 0.55, 1.6, false, 0.4, 0.8);
    column(s, 0xffc87a, 0.42, 1.1, 0.55, 1.5, undefined, 0.6);
    wind(s, "petal", 0xff8a6a, 16, 0.5, 1.65, { radius: 0.62, high: 1.05, size: 0.18, turns: 0.9 });
    scatter(s, "star", 0xffe08a, 9, 0.6, 1.4, [0, tall * 0.5, 0], { size: 0.13, up: 2.2, glow: 1 });
  },

  // mushrooms come up beside the moon and a net of vines is thrown over those who stand there
  "mosshara-net"(s, { near, quake }) {
    const at: Point = [0, 0.03, near * 0.47];
    s.dusk(0.55, 0, 1.55);
    s.lamp(0x9af07a, 9, 0.15, 1.55, [0, 0.8, at[2] + 0.2]);
    pool(s, GREEN.main, 1.9, 0, 1.5, at, 0.8);
    for (const side of [-1, 1]) { thing(s, "mushroom", 0, 1.5, [side * 0.72, 0.24, at[2]], 0.52, { leave: 0.8 }); }
    s.put("net", GREEN.light, 0.1, 1.5, ({ node, material }, k) => { const down = fast(k / 0.3), pull = 1 - 0.05 * Math.sin(clamp((k - 0.3) / 0.2) * TAU); node.position.set(0, at[1] + (1 - down) * 0.55, at[2]); node.rotation.set(0, k * 0.4, 0); node.scale.set(0.68 * pull, 0.64 * down + 0.05, 0.44 * pull); material.data.reveal = [smooth((k - 0.74) / 0.26) * 1.1 - 0.06, smooth(k / 0.28) * 1.1, 0.7, 1]; }, 0.7);
    s.cue(0.42, () => { quake(0.25); });
    ring(s, GREEN.pale, 1.8, 0.42, 1.05, ground(at));
    s.many("leaf", GREEN.light, 10, 0.35, 1.5, (node, i, k) => { const a = (i / 10) * TAU; node.position.set(Math.sin(a) * 0.7, 0.07 + 0.03 * Math.sin(k * 8 + i), at[2] + Math.cos(a) * 0.46); node.rotation.set(-0.9, a, 0); node.scale = Math.max(0.001, 0.22 * spring((k - i * 0.02) / 0.25) * (1 - smooth((k - 0.72) / 0.28))); });
    wind(s, "star", GREEN.pale, 9, 0.45, 1.5, { at, radius: 0.55, high: 0.7, size: 0.12, glow: 1 });
  },

  // two shoots leave it to the left and right, and each grows into the same seedling
  "mosshara-doubles"(s, { dock, quake }) {
    s.dusk(0.55, 0, 1.55);
    s.lamp(0xa8f060, 9, 0.2, 1.55, [0, 0.8, 0.3]);
    seal(s, "seal-mosshara", GREEN.main, 0.6, 0, 1.2, undefined, 1.2);
    swirl(s, GREEN.light, 0, 0.9, { shape: "vine", radius: 0.32, high: 0.62, spinning: 2 });
    for (const side of [-1, 1]) {
      const at: Point = [dock[0] + side * 0.55, 0, dock[2]], late = side > 0 ? 0.08 : 0;
      bow(s, GREEN.light, 0.1 + late, 0.95 + late, [0, 0.2, 0], up(at, 0.05), 1.1, 1.8);
      fly(s, "leaf", GREEN.light, 5, 0.12 + late, 0.62 + late, [0, 0.2, 0], up(at, 0.05), { size: 0.17, high: 0.45, spread: 0.12 });
      pool(s, GREEN.main, 1.1, 0.45 + late, 1.55, at, 1);
      grow(s, "leaf", GREEN.main, 8, 0.5 + late, 1.5, { at, radius: 0.24, size: 0.4, lean: 0.95, thin: 0.95 });
      thing(s, "seedling", 0.48 + late, 1.5, [at[0], 0.32, at[2]], 0.66, { sway: 0.12, leave: 0.72 });
      column(s, GREEN.pale, 0.28, 0.85, 0.5 + late, 1.35, ground(at), 0.7);
      ring(s, GREEN.pale, 1, 0.52 + late, 1.15, ground(at));
      scatter(s, "star", GREEN.pale, 6, 0.52 + late, 1.25, up(at, 0.2), { size: 0.12, up: 2, glow: 1 });
    }
    s.cue(0.55, () => { quake(0.3); });
  },

  // ---------------------------------------------------------------- Nocthra

  // the shadow of a jackal stands up behind the moon, twice as tall as anything there, and its claws reach over the table
  "nocthra-t3"(s, { near, quake }) {
    const at: Point = [0, 0, near * 0.47];
    s.dusk(1, 0, 1.6);
    s.lamp(0x9a5cff, 10, 0.1, 1.6, [0, 0.8, 0.5]);
    seal(s, "seal-nocthra", NIGHT.main, 0.85, 0, 1.55, undefined, 0.4);
    column(s, NIGHT.main, 0.5, 1, 0.1, 1.5, [0, 0.03, -0.6], 0.3);
    s.put("jackal", 0x5a30b8, 0.05, 1.55, ({ node, material }, k) => { const tall = spring(k / 0.35) * (1 - smooth((k - 0.78) / 0.22)); node.position.set(0.02 * Math.sin(k * 8), 0.36 * tall, -0.6); node.rotation.set(-0.5, 0, 0); node.scale.set(1.15, Math.max(0.001, 0.82 * tall), 1); material.data.reveal = [-1, 2, 0.35, 1]; });
    // long shadows on the ground, away from the player
    s.many("thorn", NIGHT.deep, 9, 0.22, 1.5, (node, i, k) => { const a = ((i - 4) / 9) * 2.6 + (near > 0 ? Math.PI : 0), long = 0.95 * (0.7 + 0.4 * chance(i)) * spring((k - 0.02 * i) / 0.35) * (1 - smooth((k - 0.7) / 0.3)); node.position.set(Math.sin(a) * (0.3 + long * 0.4), 0.05, at[2] * 0.4 + Math.cos(a) * (0.3 + long * 0.4)); node.rotation.set(Math.PI / 2, 0, -a + Math.PI); node.scale.set(0.6, Math.max(0.001, long), 0.25); }, 0.2);
    s.cue(0.4, () => { quake(0.45); });
    ring(s, NIGHT.light, 2, 0.4, 1.1);
    pool(s, NIGHT.main, 1.6, 0.3, 1.55, at, 0.9);
    wind(s, "star", NIGHT.pale, 12, 0.35, 1.55, { at, radius: 0.55, high: 0.85, size: 0.14, glow: 1 });
    s.many("chevron", NIGHT.light, 3, 0.45, 1.45, (node, i, k) => { node.position.set((i - 1) * 0.42, 0.15 + 0.5 * k, at[2] - 0.12); node.rotation.set(LEAN * 0.8, 0, 0); node.scale = Math.max(0.001, 0.3 * swell(k, 0.25, 0.55)); }, 0.9);
  },

  // a letter with a moon in its seal opens over the enemy, and moonlight lays a path to the dock of who sent it
  "nocthra-invite"(s, { tall, dock, quake }) {
    const steps = 7;
    s.dusk(0.85, 0, 1.75);
    s.lamp(0xd8c8ff, 9, 0.2, 1.7, [0, 1, 0.3]);
    seal(s, "seal-nocthra", NIGHT.light, 0.62, 0.05, 1.6, undefined, 0.6);
    thing(s, "letter", 0, 1.05, [-0.36, tall + 0.12, 0.05], 0.46, { enter: "drop", sway: 0.08, leave: 0.75 });
    s.put("luna", 0xf4e0b0, 0.28, 1.65, ({ node, material }, k) => { const rise = spring(k / 0.3); node.position.set(0.32, tall - 0.12 + 0.28 * rise, -0.05); node.rotation.set(LEAN * 0.7, 0, 0.5 - 0.15 * Math.sin(k * 5)); node.scale = 0.42 * rise; material.data.reveal = [k > 0.76 ? smooth((k - 0.76) / 0.24) * 1.1 : -1, 2, 0.1, 0]; });
    column(s, 0xe8dcff, 0.36, tall + 0.75, 0.35, 1.6, undefined, 0.5);
    s.cue(0.42, () => { quake(0.3); });
    ring(s, NIGHT.pale, 1.4, 0.42, 1.05);
    s.many("disc", 0xa888f0, steps, 0.4, 1.7, (node, i, k) => { const t = (i + 1) / (steps + 0.5), here = spring((k - t * 0.35) / 0.2) * (1 - smooth((k - 0.55 - t * 0.2) / 0.22)); node.position.set(dock[0] * t + Math.sin(t * Math.PI) * 0.12 * (i % 2 ? 1 : -1), 0.045, dock[2] * t); node.rotation.set(-Math.PI / 2, 0, i); const wide = Math.max(0.001, 0.12 * here); node.scale.set(wide, wide, 1); }, 1);
    fly(s, "star", NIGHT.pale, 10, 0.5, 1.65, [0, 0.35, 0], up(dock, 0.15), { size: 0.17, high: 0.35, spread: 0.25, glow: 1 });
    wind(s, "petal", NIGHT.light, 8, 0.4, 1.5, { size: 0.14, turns: 1 });
  },

  // a black sun comes up over the table and everything loses its light but the edge of it
  "nocthra-eclipse"(s, { quake }) {
    const at: Point = [0, 0.92, -0.25];
    s.dusk(1, 0, 1.75);
    s.dusk(0.7, 0.1, 1.5);
    s.lamp(0xffa04c, 9, 0.35, 1.75, [0, 1.1, 0.5]);
    s.put("corona", 0xffb04a, 0.2, 1.65, ({ node, material }, k) => { const flare = 1 + 0.35 * Math.exp(-(((k - 0.12) * 9) ** 2)); node.position.set(...at); node.rotation.set(LEAN * 0.9, 0, k * 0.6); node.scale = 0.38 * flare * spring(k / 0.12) * (1 - smooth((k - 0.85) / 0.15)); material.data.reveal = [-1, 0.25 + 0.9 * smooth(k / 0.15) - smooth((k - 0.7) / 0.3), 1, 1]; }, 1);
    s.put("corona", 0xa06bff, 0.24, 1.65, ({ node }, k) => { node.position.set(at[0], at[1] - 0.01, at[2] - 0.02); node.rotation.set(LEAN * 0.9, 0, -k * 0.9 + 0.2); node.scale = Math.max(0.001, 0.46 * spring(k / 0.2) * (1 - smooth((k - 0.7) / 0.3))); }, 0.8);
    s.put("disc", 0x140a26, 0, 1.7, ({ node }, k) => { const over = fast(k / 0.17); node.position.set(...facing([at[0], at[1] + 0.03, at[2] + 0.03], (1 - over) * 0.9, (1 - over) * 0.35)); node.rotation.set(LEAN * 0.9, 0, 0); node.scale = Math.max(0.001, 0.385 * spring(k / 0.12) * (1 - smooth((k - 0.86) / 0.14))); });
    s.cue(0.34, () => { quake(0.85); });
    rays(s, 0xffd08a, 18, 1.25, 0.32, 1, at);
    ring(s, 0xffb04a, 3.6, 0.34, 1.25);
    ring(s, NIGHT.main, 2.6, 0.46, 1.35);
    shock(s, NIGHT.main, 2.1, 0.34, 1.1, [0, 0.03, 0], 0.3);
    s.many("star", NIGHT.light, 16, 0.35, 1.7, (node, i, k) => { const a = (i / 16) * TAU + k * 0.7, r = 0.8 + 0.9 * chance(i); node.position.set(Math.cos(a) * r * 1.1, 0.15 + 0.6 * chance(i, 2) + k * 0.2, Math.sin(a) * r * 0.7); node.rotation.set(LEAN, 0, k * 3 + i); node.scale = Math.max(0.001, 0.15 * swell(k, 0.2, 0.5)); }, 1);
  },

  // three barrels drop around it, trade places too fast to follow, and lift: the star is under another one
  "nocthra-shells"(s, { tall, quake }) {
    const shapes: ShapeId[] = ["barrelpink", "barrelviolet", "barrelblue"], r = 0.52;
    s.dusk(0.7, 0, 1.7);
    s.lamp(0xc48aff, 9, 0.05, 1.7, [0, 0.9, 0.4]);
    seal(s, "seal-nocthra", NIGHT.main, 0.8, 0, 1.65, undefined, 1.6);
    shapes.forEach((shape, i) => s.put(shape, 0xffffff, 0, 1.65, ({ node, material }, k) => {
      const a = (i / 3) * TAU + smooth((k - 0.16) / 0.5) * TAU * 1.67, down = fast(k / 0.12), lift = smooth((k - 0.68) / 0.1), jump = Math.abs(Math.sin(clamp((k - 0.16) / 0.5) * Math.PI * 5)) * 0.07;
      node.position.set(Math.sin(a) * r, 0.2 + (1 - down) * 0.7 + jump + lift * 0.4, Math.cos(a) * r * 0.85);
      node.rotation.set(-0.1 - lift * 0.5, a, 0.12 * Math.sin(k * 40 + i) * (1 - lift));
      node.scale = 0.46 * spring(k / 0.08);
      material.data.reveal = [k > 0.82 ? smooth((k - 0.82) / 0.18) * 1.1 : -1, 2, 0, 0];
    }));
    // wakes of the shuffling
    [NIGHT.light, ROSE].forEach((color, i) => swirl(s, color, 0.28, 1.15 + i * 0.05, { radius: r + 0.05, high: 0.16, turn: i * Math.PI, spinning: 9, glow: 1 }));
    s.cue(1.14, () => { quake(0.3); });
    s.many("star", GOLD, 3, 1.1, 1.68, (node, i, k) => { const a = (i / 3) * TAU + TAU * 1.67; node.position.set(Math.sin(a) * r, 0.14 + 0.3 * k, Math.cos(a) * r * 0.85); node.rotation.set(LEAN, 0, k * 3); node.scale = Math.max(0.001, (i ? 0.2 : 0.42) * swell(k, 0.2, 0.55)); }, 1);
    rays(s, 0xffe9b0, 9, 0.5, 1.14, 1.6, [0, tall * 0.6, 0.05]);
    ring(s, GOLD, 1.5, 1.14, 1.68);
  },

  // curtains close behind it in a spotlight, roses fall, it bows, and one last sword goes to the strongest that's left
  "nocthra-bow"(s, { tall, hits, quake }) {
    const foe = hits.find(([x, , z]) => Math.hypot(x, z) > 0.1);
    s.dusk(0.95, 0, 1.75);
    s.lamp(0xffe0c0, 9, 0.05, 1.5, [0, 1, 0.3]);
    column(s, 0xfff0d8, 0.42, tall + 1, 0.05, 1.5, undefined, 0.5);
    pool(s, 0xffe8c8, 1.1, 0.02, 1.5, undefined, 0.6);
    for (const side of [-1, 1]) {
      s.put("cloth", 0xb02c78, 0, 1.55, ({ node, material }, k) => { const shut = spring(k / 0.3), open = smooth((k - 0.72) / 0.28); node.position.set(side * (0.95 - 0.6 * shut + 0.5 * open), 0.6, -0.42); node.rotation.set(-0.3, 0, side * 0.05 * Math.sin(k * 8)); node.scale.set(0.66 * (0.55 + 0.45 * shut) * (1 - open * 0.6), 1.3, 1); material.data.reveal = [open * 1.1 - 0.06, 2, 0.1, 1]; });
    }
    s.put("bar", GOLD, 0, 1.5, ({ node }, k) => { const wide = 1.55 * spring(k / 0.2) * (1 - smooth((k - 0.82) / 0.18)); node.position.set(0, 1.22, -0.56); node.rotation.set(0, 0, Math.PI / 2); node.scale.set(0.3, Math.max(0.001, wide), 0.4); }, 0.3);
    rain(s, "rose", 0xffffff, 8, 0.15, 1.25, { radius: 0.45, high: 1.25, size: 0.27, sway: 0.05 });
    s.many("petal", 0xff4f7e, 14, 0.3, 1.7, (node, i, k) => { const way = clamp((k - chance(i) * 0.3) / 0.7); node.position.set((chance(i, 1) - 0.5) * 1.2 + 0.1 * Math.sin(way * 9 + i), 1.2 * (1 - way) + 0.04, (chance(i, 2) - 0.5) * 0.8); node.rotation.set(way * 6 + i, way * 4, i); node.scale = Math.max(0.001, 0.15 * swell(way, 0.1, 0.8)); });
    s.cue(0.42, () => { quake(0.35); });
    ring(s, ROSE, 1.4, 0.42, 1);
    if (foe) {
      const chest = up(foe, 0.25);
      s.put("sword", 0xffffff, 0.3, 0.98, ({ node, material }, k) => { const t = clamp(k / 0.4); node.position.set(foe[0], 0.42 + 1.2 * (1 - t * t), foe[2] + 0.02); node.rotation.set(-0.2, 0, Math.PI); node.scale = 0.72; material.data.reveal = [k > 0.6 ? smooth((k - 0.6) / 0.4) * 1.1 : -1, 2, 0.2, 0]; });
      rays(s, 0xffd0e4, 11, 0.7, 0.57, 1, chest);
      scatter(s, "petal", 0xff4f7e, 10, 0.57, 1.45, chest, { size: 0.16, up: 1.9 });
      ring(s, ROSE, 1.3, 0.57, 1.15, ground(foe));
      s.cue(0.57, () => { quake(0.45); });
    }
  },

  // ---------------------------------------------------------------- the café

  // three cups drop onto each other, coffee splashes, and the steam deals three cards
  "cafe-t1"(s, { near, quake }) {
    const shapes: ShapeId[] = ["cupteal", "cupred", "cupgold"];
    s.dusk(0.55, 0, 1.6);
    s.lamp(0xffb45e, 10, 0.1, 1.6, [0, 0.9, 0.4]);
    seal(s, "seal-cafe", WARM.main, 0.72, 0, 1.55, undefined, 0.5);
    shapes.forEach((shape, i) => {
      const land = 0.16 + i * 0.16;
      s.put(shape, 0xffffff, land - 0.14, 1.5, ({ node, material }, k, t) => { const fall = clamp((t - land + 0.14) / 0.14), hop = Math.sin(clamp((t - land) / 0.16) * Math.PI); node.position.set(0.05 * Math.sin(i * 2.4) + 0.02 * Math.sin(t * 9 + i), 0.18 + i * 0.27 + 0.9 * (1 - fall * fall), 0); node.rotation.set(-0.12, i * 0.9 + 0.3, 0.06 * Math.sin(t * 11 + i * 2)); node.scale.set(0.62 + hop * 0.08, 0.62 - hop * 0.1, 0.62 + hop * 0.08); material.data.reveal = [t > 1.18 ? smooth((t - 1.18) / 0.3) * 1.1 : -1, 2, 0, 0]; });
      ring(s, WARM.light, 0.8 + i * 0.3, land, land + 0.5);
      scatter(s, i === 1 ? "bean" : "drop", i === 1 ? 0xffffff : 0x8a4a24, 5, land, land + 0.7, [0, 0.2 + i * 0.27, 0], { size: 0.13, up: 1.8, speed: 1.1, seed: i });
      s.cue(land, () => { quake(0.14 + i * 0.08); });
    });
    [WARM.pale, 0xffd8b8].forEach((color, i) => swirl(s, color, 0.52 + i * 0.12, 1.55, { radius: 0.16 + i * 0.08, high: 0.8, turn: i * 3, at: [0, 0.86, 0], spinning: 3, glow: 0.6 }));
    s.many("card", 0xffffff, 3, 0.6, 1.6, (node, i, k) => { const out = spring((k - i * 0.06) / 0.35), off = smooth((k - 0.7) / 0.3); node.position.set((i - 1) * 0.52 * out, 0.62 + 0.3 * out - Math.abs(i - 1) * 0.06, 0.15 + near * off * 0.8); node.rotation.set(LEAN, (1 - out) * 3, -(i - 1) * 0.2); node.scale = Math.max(0.001, 0.42 * smooth(k / 0.1) * (1 - off)); });
  },

  // a revolving door of amber glass comes down around it, turns, and lets it out somewhere else
  "cafe-door"(s, { tall, quake }) {
    s.dusk(0.6, 0, 1.45);
    s.lamp(0xffb45e, 11, 0.05, 1.45, [0, 0.8, 0.4]);
    seal(s, "seal-cafe", WARM.main, 0.72, 0, 1.4, undefined, 3);
    s.put("door", 0xffffff, 0, 1.3, ({ node, material }, k) => { const down = fast(k / 0.18); node.position.set(0, 0.39 + (1 - down) * 0.7, 0); node.rotation.set(0, smooth((k - 0.1) / 0.75) * 11, 0); node.scale.set(0.7, 0.78, 0.7); material.data.reveal = [k > 0.55 ? smooth((k - 0.55) / 0.45) * 1.1 - 0.05 : -1, 2, 0.15, 0]; });
    [WARM.pale, WARM.main].forEach((color, i) => swirl(s, color, 0.2 + i * 0.1, 1.1 + i * 0.1, { radius: 0.6, high: 0.5, turn: i * Math.PI, spinning: 7 }));
    s.cue(0.22, () => { quake(0.3); });
    ring(s, WARM.light, 1.5, 0.22, 0.85);
    column(s, WARM.light, 0.5, tall + 0.5, 0.15, 1.35, undefined, 0.55);
    wind(s, "star", WARM.pale, 9, 0.3, 1.4, { radius: 0.62, high: 0.8, size: 0.13, turns: 1.6, glow: 1 });
    pool(s, WARM.main, 1.4, 0.1, 1.4);
  },

  // ---------------------------------------------------------------- Gear

  // a comet comes down on it, and rings like a pan
  "cindra-skillet"(s, { tall, quake }) {
    const top = tall + 0.26, start: Point = [1, 1.35, -0.75], when = 0.34;
    s.dusk(0.6, 0, 1.4);
    s.lamp(0xff8a3c, 11, 0.12, 1.35, [0, 0.9, 0.3]);
    s.put("skillet", 0xffffff, 0, 1.35, ({ node, material }, _k, t) => { const w = clamp(t / when), way = w * w, bang = Math.exp(-(t - when) * 7) * (t > when ? 1 : 0); node.position.set(start[0] * (1 - way), top + start[1] * (1 - way) + 0.06 * bang * Math.sin((t - when) * 40), start[2] * (1 - way) - 0.06); node.rotation.set(-0.35 + 0.25 * bang * Math.sin((t - when) * 32), (1 - way) * 6, 0.2 * bang * Math.sin((t - when) * 38)); node.scale = 0.62; material.data.reveal = [t > 1.02 ? smooth((t - 1.02) / 0.33) * 1.1 : -1, 2, 0.15, 0]; });
    s.many("flame", FIRE.light, 9, 0, when + 0.18, (node, i, k) => { const t = k * (when + 0.18) - i * 0.022, way = clamp(t / when) ** 2; node.position.set(start[0] * (1 - way), top + 0.1 + start[1] * (1 - way), start[2] * (1 - way) - 0.08); node.rotation.set(LEAN, 0, -0.62); node.scale = Math.max(0.001, (0.44 - i * 0.034) * (t > 0 ? 1 : 0) * (1 - smooth((k - 0.65) / 0.35))); }, 0.8);
    s.cue(when, () => { quake(0.5); });
    // it rings
    for (let i = 0; i < 3; i++) { s.put("hoop", i % 2 ? FIRE.main : GOLD, when + i * 0.07, when + 0.55 + i * 0.07, ({ node }, k) => { const wide = 0.5 + 1.1 * fast(k); node.position.set(0, top - 0.02, 0); node.rotation.set(0.08, 0, 0); node.scale.set(wide, 1 * (1 - k), wide); }, 1); }
    rays(s, FIRE.light, 11, 0.7, when, when + 0.5, [0, top, 0.05]);
    ring(s, FIRE.light, 1.5, when, when + 0.7);
    scatter(s, "flame", FIRE.light, 10, when, 1.2, [0, top, 0], { size: 0.16, speed: 1.6, up: 1.3, glow: 0.8 });
    seal(s, "seal-cindra", FIRE.main, 0.62, 0.2, 1.4);
  },

  // the acorn sinks in a beam of sun, its shell breaks with light, and a crown of golden leaves goes up
  "mosshara-acorn"(s, { tall, quake }) {
    const top = tall + 0.3;
    s.dusk(0.55, 0, 1.55);
    s.lamp(0xffd45c, 11, 0.1, 1.55, [0, 0.9, 0.3]);
    column(s, 0xffe89a, 0.36, 1.7, 0, 1.45, undefined, 0.6);
    seal(s, "seal-mosshara", GOLD, 0.64, 0.05, 1.5);
    s.put("acorn", 0xffffff, 0, 1.4, ({ node, material }, k) => { const down = smooth(k / 0.3); node.position.set(0, top + 0.9 * (1 - down) - 0.03 * Math.sin(clamp((k - 0.3) / 0.15) * Math.PI), -0.05); node.rotation.set(-0.3, k * 5, 0.08 * Math.sin(k * 12)); node.scale = 0.52 * spring(k / 0.12); material.data.reveal = [k > 0.72 ? smooth((k - 0.72) / 0.28) * 1.1 : -1, 2, 0.35, 0]; });
    s.cue(0.44, () => { quake(0.25); });
    rays(s, 0xffc84a, 11, 0.75, 0.44, 1.05, [0, top, -0.02]);
    ring(s, GOLD, 1.5, 0.44, 1.1);
    wind(s, "leaf", 0xffc83c, 14, 0.35, 1.55, { radius: 0.5, high: 0.95, size: 0.19, turns: 0.9, glow: 0.3 });
    grow(s, "leaf", GREEN.light, 9, 0.42, 1.5, { radius: 0.32, size: 0.34, lean: 0.85, thin: 0.9 });
    scatter(s, "star", 0xffe89a, 8, 0.44, 1.2, [0, top, 0], { size: 0.13, up: 1.6, glow: 1 });
  },

  // a mask with half the sun on it slides out of its own eclipse and closes over the face
  "nocthra-mask"(s, { tall, quake }) {
    const top = tall + 0.22;
    s.dusk(0.9, 0, 1.5);
    s.lamp(0xb070ff, 10, 0.1, 1.5, [0, 0.9, 0.4]);
    seal(s, "seal-nocthra", NIGHT.main, 0.66, 0, 1.45);
    s.put("corona", GOLD, 0.05, 1.35, ({ node }, k) => { node.position.set(0, top + 0.12, -0.3); node.rotation.set(LEAN * 0.8, 0, k * 0.8); node.scale = Math.max(0.001, 0.31 * spring(k / 0.25) * (1 - smooth((k - 0.7) / 0.3))); }, 1);
    s.put("disc", 0x140a26, 0, 1.35, ({ node }, k) => { node.position.set(0, top + 0.14, -0.27); node.rotation.set(LEAN * 0.8, 0, 0); node.scale = Math.max(0.001, 0.315 * spring(k / 0.2) * (1 - smooth((k - 0.72) / 0.28))); });
    s.put("mask", 0xffffff, 0.12, 1.4, ({ node, material }, k) => { const come = smooth(k / 0.32); node.position.set(0, top + 0.12 - 0.12 * come, -0.2 + 0.32 * come); node.rotation.set(-0.45, (1 - come) * Math.PI, 0); node.scale = 0.56 * spring(k / 0.2); material.data.reveal = [k > 0.7 ? smooth((k - 0.7) / 0.3) * 1.1 : -1, smooth(k / 0.2) * 1.2, 0.1, 0]; });
    s.cue(0.5, () => { quake(0.35); });
    [NIGHT.light, ROSE].forEach((color, i) => swirl(s, color, 0.3 + i * 0.1, 1.35, { radius: 0.4 + i * 0.08, high: tall + 0.3, turn: i * 3, spinning: 3.4 }));
    rays(s, NIGHT.light, 10, 0.65, 0.5, 1, [0, top, 0.1]);
    ring(s, NIGHT.light, 1.5, 0.5, 1.15);
    wind(s, "star", NIGHT.pale, 10, 0.4, 1.5, { size: 0.13, radius: 0.5, high: 0.9, glow: 1 });
  },
};

/** What rare Gear does for a moment as its wearer attacks. `reach` is toward the enemy. */
export const ACCENTS: Partial<Record<SceneId, (s: Show, tall: number, reach: number) => void>> = {
  "cindra-skillet"(s, tall, reach) {
    const chest: Point = [0, tall * 0.6, reach * 0.22];
    slash(s, FIRE.light, 0.42, 0.34, 0.75, chest, reach < 0 ? 1.57 : -1.57);
    s.many("flame", FIRE.light, 5, 0.3, 0.75, (node, i, k) => { node.position.set((i - 2) * 0.07, tall * 0.6, reach * (0.24 * k - i * 0.03) - reach * 0.12); node.rotation.set(LEAN, 0, 0); node.scale = Math.max(0.001, 0.24 * swell(k, 0.2, 0.5)); }, 0.8);
  },
  "mosshara-acorn"(s, tall, reach) { ring(s, GOLD, 0.9, 0.4, 0.85); scatter(s, "leaf", 0xffc83c, 7, 0.42, 0.95, [0, tall * 0.6, reach * 0.2], { size: 0.14, glow: 0.3 }); },
  // gone before the wearer leaps: it would be in front of them
  "nocthra-mask"(s, tall) {
    s.put("corona", GOLD, 0.08, 0.6, ({ node }, k) => { node.position.set(0, tall * 0.7, -0.2); node.rotation.set(LEAN * 0.8, 0, k); node.scale = Math.max(0.001, 0.17 * swell(k, 0.3, 0.55)); }, 1);
    s.put("disc", 0x140a26, 0.08, 0.6, ({ node }, k) => { node.position.set(0, tall * 0.7 + 0.01, -0.18); node.rotation.set(LEAN * 0.8, 0, 0); node.scale = Math.max(0.001, 0.172 * swell(k, 0.3, 0.55)); });
  },
};
