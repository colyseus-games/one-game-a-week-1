import assert from "assert";
import { ACTS, ELSEWHERE, OBJECTS, SCENES, TIER_OF, castOf, lookOf, spellIn } from "../src/client/spellLooks.js";
import { SHAPES, TINTED, trianglesOf } from "../src/client/spellShapes.js";
import { CARDS } from "../src/shared/cards.js";
import { DOCK, type Match, type Monster } from "../src/shared/rules.js";

describe("Effects of Tricks and Gear", () => {
  const played = Object.values(CARDS).filter(({ type }) => type === "trick" || type === "gear");

  it("has one for every Trick and every Gear, as fancy as the card is rare", () => {
    assert.ok(played.length > 100, `${played.length}`);
    for (const { id, rarity } of played) {
      const look = lookOf(id);
      assert.ok(look, `${id} has no effect`);
      assert.strictEqual(look.tier, TIER_OF[rarity], id);
      assert.ok(look.object in SHAPES && look.matter in SHAPES, `${id} shows a shape that doesn't exist`);
    }
    assert.ok(TIER_OF.common < TIER_OF.uncommon && TIER_OF.uncommon < TIER_OF.rare && TIER_OF.rare < TIER_OF.super);
  });

  it("gives every rare and super rare a scene of its own", () => {
    const missing = played.filter(({ id }) => { const look = lookOf(id); return look.tier >= TIER_OF.rare && !look.scene && !look.elsewhere; }).map(({ id }) => id);
    assert.deepStrictEqual(missing, [], "Add a scene in src/client/spellScenes.ts and its id to SCENES");
  });

  it("only names cards that exist", () => {
    for (const id of [...SCENES, ...ELSEWHERE, ...Object.keys(OBJECTS), ...Object.keys(ACTS)]) { assert.ok(CARDS[id], id); }
  });

  it("has nothing for monsters and energy", () => {
    for (const { id } of Object.values(CARDS).filter(({ type }) => type !== "trick" && type !== "gear")) { assert.strictEqual(lookOf(id), null, id); }
    assert.strictEqual(lookOf("no-such-card"), null);
  });

  it("builds every shape from whole triangles", () => {
    for (const id of Object.keys(SHAPES) as (keyof typeof SHAPES)[]) {
      const { positions, colors } = trianglesOf(id);
      assert.ok(positions.length && positions.length % 9 === 0, id);
      assert.strictEqual((colors.length / 4), positions.length / 3, id);
      assert.ok(positions.every((n) => Number.isFinite(n)), `${id} has a point that's not a number`);
      assert.ok(positions.length / 9 <= 1500, `${id} has too many triangles for a phone: ${positions.length / 9}`);
    }
    for (const id of TINTED) { assert.ok(id in SHAPES, id); }
  });

  it("plays when a card takes effect, not when it only joins a showdown", () => {
    const play = { type: "play", seat: 0, card: "cindra-t2" } as const;
    assert.strictEqual(spellIn(play, false)?.card, "cindra-t2");
    assert.strictEqual(spellIn(play, true), null);
    assert.strictEqual(spellIn({ ...play, card: "cindra-g" }, true)?.kind, "gear");
    const resolve = { type: "resolve", seat: 0, card: "cindra-t2", source: -1 } as const;
    assert.strictEqual(spellIn({ ...resolve, fizzled: false } as never, true)?.card, "cindra-t2");
    assert.strictEqual(spellIn({ ...resolve, fizzled: true } as never, true), null);
  });

  it("finds whom it's about", () => {
    const monster = (id: number, owner: number, zone: number) => ({ id, owner, zone }) as Monster;
    const match = { monsters: [monster(1, 0, 0), monster(2, 1, 0), monster(3, 1, 1), monster(4, 1, DOCK)], showdown: null } as unknown as Match;
    const about = (card: string, event: { monster?: number; moon?: number }) => castOf(lookOf(card), { seat: 0, ...event }, [], match).ids;
    assert.deepStrictEqual(about("cindra-t2", { monster: 3 }), [3]);
    assert.deepStrictEqual(about("cindra-t2", { monster: 99 }), [], "It may be gone already");
    assert.deepStrictEqual(about("cindra-back", { moon: 0 }), [1, 2]);
    assert.deepStrictEqual(about("vitrix-zero", {}), [4]);
  });
});
