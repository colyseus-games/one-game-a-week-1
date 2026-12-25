import { CARDS, PLANET_IDS } from "./cards.js";
import { isCard, type Pull } from "./collection.js";
import { lookOf, readLook, type Copy } from "./grading.js";
import type { Match } from "./rules.js";

/** The walkable café: its layout, and how guests move in it. One unit is about one guest's height. */
export const GUEST_NAMES = [
  "Mochi", "Espresso", "Crumpet", "Biscotti", "Matcha", "Churro", "Truffle", "Cocoa", "Waffle", "Chai",
  "Latte", "Scone", "Macaron", "Nougat", "Pretzel", "Brioche", "Cannoli", "Tiramisu", "Muffin", "Praline",
  "Strudel", "Beignet", "Caramel", "Hazelnut", "Cinnamon", "Vanilla", "Marzipan", "Toffee", "Ginger", "Mocha",
];
export const BOT_NAME = "Barista Bot";
export const LOBBY_CLIENTS = 24;

const DISCORD_NAME_LENGTH = 20;
/** A Discord name as it fits over a head and in the score. */
export const cleanName = (name: unknown) => [...cleanChat(name)].slice(0, DISCORD_NAME_LENGTH).join("").trim() || "Discord guest";
/** `own`, with a number after it when someone here has that name already: tables tell people apart by name. */
export function uniqueName(own: string, taken: Iterable<string>): string {
  const names = new Set([BOT_NAME, ...taken]);
  let name = own;
  for (let i = 2; names.has(name); i++) { name = `${own} ${i}`; }
  return name;
}
/** Whether `name` is one `uniqueName` makes from `own`. */
export const isNameOf = (own: string, name: string) => name === own || (name.startsWith(`${own} `) && /^\d{1,2}$/.test(name.slice(own.length + 1)));

/** The longest thing a guest can say at once. */
export const CHAT_LENGTH = 80;
/** What a guest said as one tidy line, or "" when there's nothing to show. */
export function cleanChat(text: unknown): string {
  if (typeof text !== "string") { return ""; }
  const line = text.slice(0, CHAT_LENGTH * 4)
    .replace(/\s+/gu, " ")
    .replace(/[^\P{C}\u200d]/gu, "") // invisible and direction-changing characters, but not the joiner in emoji
    .replace(/(\p{M}{2})\p{M}+/gu, "$1") // piles of accents
    .trim();
  return /[\p{L}\p{N}\p{P}\p{S}]/u.test(line) ? [...line].slice(0, CHAT_LENGTH).join("").trim() : "";
}

/** Where a guest can stand. The counter is just past the far side. */
export const FLOOR = { x: 6.7, back: -2.2, front: 4 };
export const TABLES = [-0.4, 2.4].flatMap((z) => [-2, 2, -5, 5].map((x) => ({ x, z })));
/** Where you order. */
export const CASHIER = { x: 0, z: FLOOR.back };
/** Where cards get graded: the counter on the left. */
export const GRADER = { x: -5.25, z: FLOOR.back };
/** Whether someone stands at the grading counter. The table in front of it is close, so its reach is short. */
export const atGrader = ({ x, z }: Spot) => Math.abs(x - GRADER.x) < 1.5 && z < FLOOR.back + 0.5;
/** The tutorial table in front of the bench on the right, where Barista Bot teaches the game, and left of it the one with the advanced lessons. */
export const LESSON = { x: 6.3, z: -2.95 }, TACTICS_TABLE = { x: 4.1, z: -2.95 };
const atTeacher = (table: Spot) => ({ x, z }: Spot) => Math.abs(x - table.x) < 1.05 && z < FLOOR.back + 0.5;
export const atLesson = atTeacher(LESSON), atTactics = atTeacher(TACTICS_TABLE);
/** The coffee machine, left of the cashier, and its two spouts from its middle. */
export const COFFEE = { x: -1.8, z: FLOOR.back };
export const SPOUTS = [-0.28, 0.28];
/** Whether someone stands at the coffee machine. It's within the cashier's reach, so ask this first. */
export const atCoffee = ({ x, z }: Spot) => Math.abs(x - COFFEE.x) < 0.65 && z < FLOOR.back + 0.6;
/** What `coffee` of a guest is: 0 for none, 1 or 2 while it's made at that spout, or this with the cup in hand. */
export const CUP_IN_HAND = 3;
export const isBrewing = (coffee: number) => coffee > 0 && coffee < CUP_IN_HAND;
/** Seconds after ordering: the cup is full, it's in the guest's hand, and the first sip of an espresso. */
export const COFFEE_TIMES = { full: 3, taken: 3.4, sip: 4 };
/** What the machine makes. An espresso is drunk by itself, a cappuccino one sip per key press. */
export type Drink = "espresso" | "cappuccino";
export const SIPS: Record<Drink, number> = { espresso: 2, cappuccino: 20 };
/** How long one sip takes. */
export const SIP_SECONDS: Record<Drink, number> = { espresso: 2, cappuccino: 0.9 };
/** Where guests stand to throw their cup away: the trash can is between the coffee machine and the grading counter. */
export const BIN = { x: -3.3, z: FLOOR.back };
export const atBin = ({ x, z }: Spot) => Math.abs(x - BIN.x) < 0.45 && z < FLOOR.back + 0.7;
/** How long a cup lies on the floor before the cleaning robot comes for it. */
export const LITTER_SECONDS = 10;
/** With more cups than this on the floor the robot doesn't wait, and with `full` nobody can drop another. */
export const LITTER = { crowded: 30, full: 50 };
/** Where the cleaning robot waits, how close it has to be to eat a cup, how long it chews, and its speed next to a guest's. */
export const ROBOT = { x: 2.7, z: FLOOR.back, reach: 0.34, chew: 1.6, pace: 0.5 };
/** How long a guest holds up the super rare they pulled, once their booster is put away. */
export const PRIZE_SECONDS = 9;
/** A card someone pulled, as the others on the floor see it: "cindra-m1 7/3" is its id and how that copy looks. */
export const showPull = ({ card, copy }: Pull) => `${card} ${copy ? lookOf(copy) : ""}`;
export function readPull(text: string): { card: string; copy: Copy | null } | null {
  const [card, look] = text.split(" ");
  return isCard(card) ? { card, copy: readLook(look) } : null;
}
/** From a table's middle to a chair, and to where guests walk around it. */
export const CHAIR = 0.78;
export const TABLE_RADIUS = 1.15;
/** How close you are to a table, or the cashier, to use it. */
export const REACH = 1.6;
export const WALK_SPEED = 3.2;

export interface Spot { x: number; z: number; }
/** `dx` and `dz` are the direction held on the keyboard. Otherwise it walks to its goal, if it has one. */
export interface Walker extends Spot { dx: number; dz: number; goal: Spot | null; }

const clamp = (value: number, low: number, high: number) => Math.max(low, Math.min(high, value));
export const distance = (a: Spot, b: Spot) => Math.hypot(a.x - b.x, a.z - b.z);

/** The nearest place someone can stand. */
export function clearSpot({ x, z }: Spot): Spot {
  x = clamp(x, -FLOOR.x, FLOOR.x);
  z = clamp(z, FLOOR.back, FLOOR.front);
  const table = TABLES.find((t) => distance(t, { x, z }) < TABLE_RADIUS);
  if (!table) { return { x, z }; }
  const d = distance(table, { x, z });
  const [nx, nz] = d > 0.01 ? [(x - table.x) / d, (z - table.z) / d] : [0, 1];
  return { x: table.x + nx * TABLE_RADIUS, z: table.z + nz * TABLE_RADIUS };
}

export const chairSpot = (table: number, chair: number): Spot =>
  ({ x: TABLES[table].x + (chair ? CHAIR : -CHAIR), z: TABLES[table].z });

/** What a match looks like from across the room. Sides are chairs, not seats. */
export interface Preview {
  /** Cards in hand, by chair. */
  hands: number[];
  /** The chair holding each moon, or -1. */
  moons: number[];
  /** `zone` is a moon, or -1 for the dock. `planet` is one past the last for café monsters. */
  pieces: { chair: number; zone: number; planet: number; cost: number }[];
}

/** Packs a preview in a few characters: 2 for hands, 2 for moons and 3 per monster. */
export function writePreview({ sides, moons, monsters }: Match, chairOf: (seat: number) => number): string {
  const hands = [0, 1].map((chair) => Math.min(9, sides[chairOf(0) === chair ? 0 : 1].hand.length));
  return [
    ...hands,
    ...moons.map(({ holder }) => holder === -1 ? 0 : chairOf(holder) + 1),
    ...monsters.flatMap((m) => [chairOf(m.owner) * 3 + m.zone + 1, CARDS[m.card].planet ? PLANET_IDS.indexOf(CARDS[m.card].planet) : PLANET_IDS.length, CARDS[m.card].cost]),
  ].join("");
}

export function readPreview(text: string): Preview | null {
  if (!text) { return null; }
  const [a, b, left, right, ...rest] = [...text].map(Number);
  const pieces: Preview["pieces"] = [];
  for (let i = 0; i < rest.length; i += 3) {
    pieces.push({ chair: Math.floor(rest[i] / 3), zone: (rest[i] % 3) - 1, planet: rest[i + 1], cost: rest[i + 2] });
  }
  return { hands: [a, b], moons: [left - 1, right - 1], pieces };
}

/** Walks for `dt` seconds, around tables rather than into them. */
export function step(w: Walker, dt: number) {
  const length = WALK_SPEED * dt;
  let { dx, dz } = w;
  if (dx || dz) {
    w.goal = null;
    const size = Math.hypot(dx, dz);
    dx /= size;
    dz /= size;
  } else if (w.goal) {
    const left = distance(w, w.goal);
    if (left <= length + 0.02) {
      w.x = w.goal.x;
      w.z = w.goal.z;
      w.goal = null;
      return;
    }
    dx = (w.goal.x - w.x) / left;
    dz = (w.goal.z - w.z) / left;
  } else {
    return;
  }
  let next = { x: w.x + dx * length, z: w.z + dz * length };
  const table = TABLES.find((t) => distance(t, next) < TABLE_RADIUS);
  if (table) {
    const d = Math.max(0.01, distance(table, w));
    const tx = -(w.z - table.z) / d, tz = (w.x - table.x) / d;
    const way = dx * tx + dz * tz < -0.001 ? -1 : 1;
    next = { x: w.x + tx * way * length, z: w.z + tz * way * length };
  }
  Object.assign(w, clearSpot(next));
}
