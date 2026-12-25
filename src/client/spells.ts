/**
 * Every Trick and every Gear as it's played. `spellLooks.ts` says what a card looks like and whom it's about. Commons are one gesture,
 * uncommons have two beats and the thing on their card, rares and super rares a scene of their own in `spellScenes.ts`. Nothing here
 * waits for anything or holds anything up: numbers and damage come from `index.ts` as always.
 */
import { Vector3 } from "@pixi/3d";
import { CARDS } from "../shared/cards.js";
import { GESTURES, HUES, column, pool, rays, ring, scatter, seal, shock, slash, thing, wind, type Gesture } from "./spellBlocks.js";
import { lookOf, type Cast, type Look } from "./spellLooks.js";
import { ACCENTS, SCENE } from "./spellScenes.js";
import type { Point, ShapeId } from "./spellShapes.js";
import { createStage, type Show, type Table } from "./spellStage.js";

/** Where things are on the table. */
export interface Places { moons: Vector3[]; dock: (near: number) => Vector3; deck: (near: number) => Vector3; energy: (near: number) => Vector3; }
/** The scenes that happen in one place, wherever their target goes. The others stay with whom they're about. */
const STAYS: ReadonlySet<string> = new Set(["nocthra-invite", "cafe-door", "mosshara-doubles"]);
/** How many at once are shown one by one: more than that are a crowd, and share one in the middle. */
const MOST = 6;
/** How many cards a Trick draws, or monsters it plants, at most. */
const countOf = (look: Look) => Math.min(3, Math.max(1, ...[...CARDS[look.card].effect.matchAll(/(?:Draw|Put|top) (\d)|up to (\d)/g)].map(([, a, b]) => Number(a ?? b))));

/** `calm` is for people who asked their system for less motion: then only a sign of light comes and goes, larger for rarer cards. */
export function createSpells(table: Table, places: Places, calm: boolean) {
  const stage = createStage(table);
  const middle = new Vector3();

  function quiet(s: Show, { world, tier, scene }: Look) {
    const { main, light } = HUES[world], size = 0.42 + tier * 0.14, sign: ShapeId = scene === "cafe-lotus" ? "mandala" : `seal-${world}`;
    seal(s, sign, light, size, 0, 0.7 + tier * 0.25, undefined, 0);
    pool(s, main, size * 2, 0, 0.7 + tier * 0.25);
    if (tier > 2) { column(s, light, size * 0.6, 0.8, 0.1, 0.7 + tier * 0.25, undefined, 0.5); }
  }

  /** The thing on the card, before the second beat. It's above its target, beside one on the far side, where above is out of the picture, or in front of the moon if it's for several. */
  function firstBeat(s: Show, { world, object, kind }: Look, tall: number, place: "above" | "beside" | "moon" = "above") {
    const { main, light } = HUES[world];
    seal(s, `seal-${world}`, world === "vitrix" ? main : light, 0.6, 0, 1.05);
    s.lamp(main, 5, 0.1, 1.1);
    if (kind === "trick") { thing(s, object, 0, 0.95, place === "moon" ? [0, 0.38, 0.16] : place === "beside" ? [-0.42, 0.32, 0.1] : [0, tall + 0.24, -0.2], object === "wave" ? 0.62 : place === "above" ? 0.52 : 0.46, { sway: 0.1, leave: 0.62, face: object === "blossom" ? 0 : 0.25, turn: object === "blossom" || object === "tray" ? 2 : -0.4 }); }
  }

  /** Gear comes down, clicks on and turns into light. */
  function wear(s: Show, { world, tier, object, matter }: Look, tall: number) {
    const { main, light, pale } = HUES[world], hit = tier > 1 ? 0.36 : 0.24, long = tier > 1 ? 1.2 : 0.72, top: Point = [0, tall + (tier > 1 ? 0.2 : 0.14), 0.02];
    if (tier > 1) { firstBeat(s, { world, object, kind: "gear" } as Look, tall); }
    thing(s, object, 0, long, top, tier > 1 ? 0.5 : 0.42, { enter: "drop", turn: tier > 1 ? 1.2 : 0.5, leave: 0.52, face: -0.5 });
    s.many("hoop", light, tier, hit - 0.08, long - 0.05, (node, i, k) => { const shut = Math.min(1, k / 0.25), wide = (1.35 - 0.5 * shut) * (1 - k * k); node.position.set(0, tall * (0.3 + i * 0.45), 0); node.rotation.set(0.08, 0, 0); node.scale.set(Math.max(0.001, wide), 1, Math.max(0.001, wide)); }, 1);
    ring(s, pale, tier > 1 ? 1.15 : 0.8, hit, long);
    scatter(s, matter, light, tier > 1 ? 9 : 5, hit, long, top, { size: 0.12, speed: 0.9, up: 1.1 });
    if (tier > 1) {
      rays(s, pale, 9, 0.46, hit, hit + 0.45, top);
      shock(s, main, 0.65, hit, hit + 0.5);
      wind(s, matter, light, 8, hit, long, { size: 0.12, high: tall + 0.3 });
      s.cue(hit, () => stage.quake(0.18));
    }
  }

  /** Effects that start in so many seconds. */
  const waiting: { wait: number; run: () => void }[] = [];
  function play(look: Look, cast: Cast, near: number, later = 0) {
    if (look.elsewhere) { return; }
    if (later > 0) { waiting.push({ wait: later, run: () => play(look, cast, near) }); return; }
    const { ids, hits, moon } = cast;
    const { tier, act, scope, world } = look;
    const spots = ids.flatMap((id) => { const at = table.foot(id); return at ? [{ id, at }] : []; });
    const base = scope === "dock" ? places.dock(near) : scope === "deck" ? places.deck(near) : scope === "energy" ? places.energy(near) : moon >= 0 ? places.moons[moon] : middle;
    const seen = (at: Vector3, to: Vector3): Point => [to.x - at.x, 0, to.z - at.z];
    const one = scope === "target" && spots.length ? spots[0] : null, tall = one ? table.tall(one.id) : 0.42;

    // most scenes on the table are about all of it
    const site = one ? one.at : !look.scene || look.scene === "mosshara-t3" ? base : moon >= 0 ? places.moons[moon] : middle;

    if (calm) {
      for (const spot of one ? [one] : spots.length && spots.length <= MOST && tier < 3 ? spots : [null]) { stage.open(spot ? spot.at : site, (s) => quiet(s, look), spot && (() => table.foot(spot.id))); }
      return;
    }
    if (look.scene) {
      const at = site, points = (list: number[]) => list.flatMap((id) => { const foot = table.foot(id); return foot ? [seen(at, foot)] : []; });
      stage.open(at, (s) => SCENE[look.scene](s, {
        near, tall, ids: points(ids), hits: points(hits), middle: seen(at, middle), moons: places.moons.map((place) => seen(at, place)), dock: seen(at, places.dock(near)), energy: seen(at, places.energy(near)), quake: stage.quake,
      }), one && !STAYS.has(look.card) ? () => table.foot(one.id) : null);
      return;
    }
    if (look.kind === "gear") {
      if (one) { stage.open(one.at, (s) => wear(s, look, tall), () => table.foot(one.id)); }
      return;
    }

    const two = tier > 1, start = two ? 0.26 : 0, long = two ? 0.85 : 0.62;
    const gesture = (at: Vector3, high: number, size = 1): Gesture => ({ look, from: start, to: start + long, size: (two ? 1.18 : 1) * size, more: two ? 1 : 0, tall: high, near, count: countOf(look), hand: seen(at, new Vector3(0, 0, near * 1.7)), dock: seen(at, places.dock(near * (spots.length && scope !== "target" && scope !== "friends" ? -1 : 1))) });
    // those that befall several: everyone has their own, and a rarer one its sign in the middle
    if (spots.length && spots.length <= MOST) {
      if (two && spots.length > 1) { stage.open(moon >= 0 ? places.moons[moon] : middle.clone().set(0, 0, spots.reduce((sum, { at }) => sum + at.z / spots.length, 0)), (s) => { firstBeat(s, look, 0.42, moon >= 0 ? "moon" : spots[0].at.z < -0.3 ? "beside" : "above"); }); }
      spots.forEach(({ id, at }, i) => stage.open(at, (s) => {
        const high = table.tall(id), late = i * 0.045;
        if (two && spots.length === 1) { firstBeat(s, look, high, at.z < -0.3 ? "beside" : "above"); }
        const g = gesture(at, high, spots.length > 3 ? 0.86 : 1);
        GESTURES[act](s, { ...g, from: g.from + late, to: g.to + late });
        if (two) { s.cue(g.from + late + 0.16, () => stage.quake(0.16)); }
      }, act === "gust" ? null : () => table.foot(id)));
    } else {
      stage.open(base, (s) => { if (two) { firstBeat(s, look, 0.3); s.cue(start + 0.16, () => stage.quake(0.16)); } GESTURES[act](s, gesture(base, 0.42)); });
    }
    // whoever is given up strikes someone else
    if (act === "wither") {
      for (const id of hits.filter((id) => !ids.includes(id)).slice(0, 2)) {
        const at = table.foot(id), { main, light, pale } = HUES[world];
        if (at) { stage.open(at, (s) => { const chest: Point = [0, table.tall(id) * 0.55, 0.1]; slash(s, main, 0.46, 0.12, 0.6, chest, -0.75); slash(s, light, 0.4, 0.18, 0.66, chest, 3.8); rays(s, pale, 7, 0.4, 0.18, 0.6, chest); }, () => table.foot(id)); }
      }
    }
  }

  return {
    /** The effect of this card, for whom sits on the `near` side of the table (1) or the far one (-1), in `later` seconds. */
    play,
    /** Rare Gear flares up as its wearer attacks. `reach` is -1 or 1, toward the enemy. */
    attack(gear: string, id: number, reach: number) {
      const accent = !calm && ACCENTS[lookOf(gear)?.scene], at = accent && table.foot(id);
      if (at) { stage.open(at, (s) => accent(s, table.tall(id), reach), () => table.foot(id)); }
    },
    stop() { waiting.length = 0; stage.stop(); },
    update(dt: number) {
      for (let i = waiting.length - 1; i >= 0; i--) { if ((waiting[i].wait -= dt) <= 0) { waiting.splice(i, 1)[0].run(); } }
      stage.update(dt);
    },
  };
}
