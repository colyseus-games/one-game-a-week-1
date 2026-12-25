/**
 * What every Trick and Gear looks like as it's played, and whom that is about. Pure data and choices, without PixiJS, so tests can
 * read it. It's worked out from the card: its planet says what it's made of, its text what happens, its rarity how grand it is. So a new
 * card has an effect without anyone thinking of it, and a line in `OBJECTS` gives it a thing of its own. `spells.ts` shows it all.
 */
import { CARDS, baseOf, type Card, type PlanetId, type Rarity } from "../shared/cards.js";
import { DOCK, type GameEvent, type Match, type Monster } from "../shared/rules.js";
import type { ShapeId } from "./spellShapes.js";

export type World = PlanetId | "cafe";
/** 1 is a gesture, 2 has two beats, 3 is staged with a scene of its own, and 4 lights the whole table. */
export type Tier = 1 | 2 | 3 | 4;
export const TIER_OF: Record<Rarity, Tier> = { common: 1, uncommon: 2, rare: 3, super: 4 };

/** What is seen to happen. */
export type Act = "shot" | "fall" | "slash" | "erupt" | "rise" | "close" | "press" | "bind" | "gust" | "sprout" | "fan" | "charge" | "wither" | "cross" | "recall";
/** Whom or what it's about. The last five are places on the side of who played it, but for the middle of the table. */
export type Scope = "target" | "foes" | "friends" | "everyone" | "dockedFoes" | "dock" | "deck" | "energy" | "fight" | "middle";

/** Rares and super rares with a scene of their own, in `spellScenes.ts`. */
export const SCENES = [
  "cafe-lotus", "cafe-dose", "cafe-sword",
  "cindra-t3", "vitrix-t3", "mosshara-t3", "nocthra-t3", "cafe-t1", "vitrix-swap", "nocthra-invite", "cindra-chain", "mosshara-bloom", "vitrix-null", "nocthra-eclipse", "cindra-finale",
  "vitrix-sender", "vitrix-echo", "mosshara-net", "nocthra-shells", "cafe-door", "cindra-duel", "vitrix-cranes", "mosshara-doubles", "nocthra-bow",
  "cindra-skillet", "mosshara-acorn", "nocthra-mask",
] as const;
export type SceneId = (typeof SCENES)[number];
/** Shown by modules of their own since before this one: `denial.ts`, `thunder.ts` and `starlight()` in `scene.ts`. */
export const ELSEWHERE: ReadonlySet<string> = new Set(["mosshara-deny", "cafe-thunder", "vitrix-star"]);

/** What flies, falls or stands there, where it isn't what the planet is made of. For uncommons it's the thing on the card, and all Gear has one. */
export const OBJECTS: Record<string, ShapeId> = {
  "cindra-meteor": "rock", "cindra-sauce": "drop", "cindra-fry": "fry", "cindra-spit": "drop", "cindra-shuriken": "shuriken", "cindra-kiai": "spike", "vitrix-wrap": "bubble", "vitrix-plane": "plane", "vitrix-check": "drop",
  "vitrix-charts": "star", "vitrix-brew": "cube", "vitrix-order": "bar", "mosshara-party": "pennant", "mosshara-walnut": "nutshell", "mosshara-hug": "heart", "mosshara-bamboo": "bamboo",
  "nocthra-t2": "luna", "nocthra-roast": "bean", "nocthra-loan": "coin", "nocthra-needle": "needle", "nocthra-honor": "candle", "nocthra-dim": "shade", "nocthra-borrow": "coin",

  "cindra-bite": "cookie", "vitrix-zero": "popsicle", "mosshara-seeds": "seedbomb", "nocthra-echo": "horn", "cindra-back": "plank", "vitrix-tide": "wave", "nocthra-pact": "chalice", "cindra-double": "espresso", "vitrix-prints": "blueprint",
  "mosshara-feast": "cornucopia", "nocthra-seance": "crystalball", "cindra-call": "bell", "cindra-tank": "tank", "vitrix-whiteout": "snowglobe", "mosshara-behind": "stump", "mosshara-potluck": "pot", "nocthra-ticket": "ticket",
  "nocthra-oil": "oillamp", "cafe-tray": "tray", "cafe-cookie": "fortune", "vitrix-torii": "torii", "mosshara-petals": "blossom", "nocthra-parade": "parasol",

  "cindra-g": "kettle", "vitrix-g": "fins", "mosshara-g": "mantle", "nocthra-g": "obsidian", "vitrix-helm": "fishbowl", "mosshara-crown": "crown", "vitrix-belt": "belt", "cindra-grinder": "grinder", "vitrix-skates": "skates",
  "vitrix-umbrella": "umbrella", "mosshara-pot": "flowerpot", "nocthra-lantern": "lantern", "cafe-mug": "travelmug", "cindra-wand": "sparkler", "vitrix-glass": "hourglass", "mosshara-cozy": "cozy", "nocthra-hat": "witchhat",
  "cindra-naginata": "naginata", "vitrix-scarf": "scarf", "mosshara-bonsai": "bonsai", "nocthra-kabuto": "kabuto", "cindra-skillet": "skillet", "mosshara-acorn": "acorn", "nocthra-mask": "mask", "cafe-sword": "sword",
};
/** Where the text alone would lead to something else. */
export const ACTS: Record<string, Act> = {
  "cindra-meteor": "fall", "cindra-rain": "fall", "cindra-spit": "fall", "cindra-bite": "slash", "nocthra-oil": "fan", "nocthra-ticket": "close", "mosshara-path": "sprout", "nocthra-needle": "shot", "cindra-double": "rise", "nocthra-creep": "bind",
};

/** Read from top to bottom: the first that fits the text of a Trick is what it does. */
const READS: [RegExp, Act][] = [
  [/Stop the enemy/, "cross"], [/Destroy 1 of your/, "wither"], [/Destroy/, "slash"], [/Deal .*(all|attacker)/, "erupt"], [/Deal/, "shot"], [/\{(pin|daze)\}/, "bind"], [/\{(armor|shield)/, "close"], [/\{(boost|surge)|Boosts|Power/, "rise"],
  [/\{weaken/, "press"], [/^Put \d|Put the last/, "sprout"], [/^Return|^If/, "recall"], [/Send|Move|Swap|Take|Turn|\{ready\}/, "gust"], [/energy/, "charge"], [/Draw|Look/, "fan"],
];
const actOf = (card: Card): Act => ACTS[card.id] ?? READS.find(([words]) => words.test(card.effect))?.[1] ?? "rise";

function scopeOf({ aim, friendly, effect }: Card, act: Act): Scope {
  if (aim === "moon") { return friendly ? "friends" : /yours too/.test(effect) ? "everyone" : "foes"; }
  if (aim !== "table") { return "target"; }
  if (/enemies in their dock/.test(effect)) { return "dockedFoes"; }
  if (/all (enemies|attackers)/.test(effect)) { return "foes"; }
  if (/all your monsters|on each moon|monsters on moons/.test(effect)) { return "friends"; }
  if (act === "cross") { return "fight"; }
  if (act === "sprout") { return "dock"; }
  return act === "charge" ? "energy" : act === "fan" || act === "recall" ? "deck" : "middle";
}

/** What the planets' effects are made of. */
const MATTER: Record<World, ShapeId> = { cindra: "flame", vitrix: "shard", mosshara: "leaf", nocthra: "star", cafe: "bean" };

export interface Look {
  card: string; kind: "trick" | "gear"; world: World; tier: Tier; act: Act; scope: Scope;
  /** The thing itself, or what flies around. */
  object: ShapeId;
  /** What else there is a lot of. */
  matter: ShapeId;
  scene: SceneId | null;
  /** Another module shows it. */
  elsewhere: boolean;
}

const looks = new Map<string, Look | null>();
/** Null for cards that aren't a Trick or Gear. */
export function lookOf(id: string): Look | null {
  if (!looks.has(id)) {
    const card = CARDS[CARDS[id] ? baseOf(id) : id];
    if (card?.type !== "trick" && card?.type !== "gear") { looks.set(id, null); return null; }
    const world = card.planet ?? "cafe", gear = card.type === "gear", act = gear ? "close" : actOf(card);
    looks.set(id, {
      card: card.id, kind: card.type, world, tier: TIER_OF[card.rarity], act, scope: gear ? "target" : scopeOf(card, act), matter: MATTER[world], object: OBJECTS[card.id] ?? MATTER[world],
      scene: SCENES.find((scene) => scene === card.id) ?? null, elsewhere: ELSEWHERE.has(card.id),
    });
  }
  return looks.get(id);
}

/** Whom an effect is about: monsters, those it hurts, and the moon if it's about one. */
export interface Cast { seat: number; ids: number[]; hits: number[]; moon: number; }

/** The Trick or Gear that takes effect with this event, or null. Those that only go on the chain of a showdown wait until they leave it. */
export function spellIn(event: GameEvent, inShowdown: boolean): Look | null {
  if (event.type === "play") { const look = lookOf(event.card); return look && (look.kind === "gear" || !inShowdown) ? look : null; }
  if (event.type === "resolve") { return event.fizzled || event.source !== -1 ? null : lookOf(event.card); }
  return event.type === "echo" ? lookOf(event.card) : null;
}

/** Works out from the match as it was before whom this is about. `events` came with it, and say who was hurt. */
export function castOf(look: Look, event: { seat: number; monster?: number; moon?: number }, events: GameEvent[], match: Match): Cast {
  const { seat } = event, moon = event.moon ?? match.showdown?.moon ?? -1;
  const there = (m: Monster) => (moon === -1 ? true : m.zone === moon);
  const all: Partial<Record<Scope, (m: Monster) => boolean>> = {
    target: (m) => m.id === event.monster, foes: (m) => m.owner !== seat && (look.card === "cindra-rain" || there(m)), friends: (m) => m.owner === seat && (event.moon === undefined || there(m)), everyone: there,
    dockedFoes: (m) => m.owner !== seat && m.zone === DOCK,
  };
  const picked = all[look.scope];
  const hits = [...new Set(events.flatMap((e) => (e.type === "damage" || e.type === "block" ? [e.monster] : [])))];
  let ids = picked ? match.monsters.filter(picked).map((m) => m.id) : [];
  if (look.card === "vitrix-cranes") { ids = ids.filter((id) => match.monsters.find((m) => m.id === id).zone !== DOCK); }
  return { seat, ids, hits, moon };
}
