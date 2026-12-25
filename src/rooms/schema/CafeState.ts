import { schema, t, type SchemaType } from "@colyseus/schema";

export const MonsterState = schema({
  id: t.uint16(),
  owner: t.uint8(),
  card: t.string(),
  zone: t.int8(),
  order: t.uint16(),
  bonus: t.int8(),
  grown: t.uint8(),
  /** Below 0 after a bad trade in Shell Game. */
  surge: t.int16(),
  shielded: t.boolean(),
  armor: t.uint8().default(0),
  dazed: t.boolean().default(false),
  fate: t.uint8().default(0),
  gear: t.string().default(""),
  damage: t.uint8(),
  tired: t.boolean(),
  used: t.uint8(),
  pinned: t.boolean(),
  acts: t.uint8().default(0),
  gearActs: t.uint8().default(0),
  /** The condition of its card and of its Gear, see `lookOf` in `src/shared/grading.ts`. */
  look: t.string().default(""),
  gearLook: t.string().default(""),
}, "MonsterState");
export type MonsterState = SchemaType<typeof MonsterState>;

export const MoonState = schema({
  holder: t.int8().default(-1),
  heldAtStart: t.int8().default(-1),
  shadow: t.uint8().default(0),
}, "MoonState");
export type MoonState = SchemaType<typeof MoonState>;

export const ChainState = schema({
  id: t.uint16(),
  seat: t.uint8(),
  card: t.string(),
  /** What it's aimed at, or -1. */
  monster: t.int32().default(-1),
  moon: t.int8().default(-1),
  /** Who uses it, when it's an Action. -1 for Tricks. */
  source: t.int32().default(-1),
  look: t.string().default(""),
}, "ChainState");
export type ChainState = SchemaType<typeof ChainState>;

/** A card that was played, or an Action that was used, for the log of the match. */
export const PlayState = schema({
  seat: t.uint8(),
  card: t.string(),
  look: t.string().default(""),
  round: t.uint8(),
  action: t.boolean().default(false),
  /** The card of the monster it was aimed at, or "". */
  onto: t.string().default(""),
  /** Its target was gone when it was its turn on the chain. */
  lost: t.boolean().default(false),
}, "PlayState");
export type PlayState = SchemaType<typeof PlayState>;

/** `Showdown` in the rules. There is one while `moon` isn't -1. */
export const ShowdownState = schema({
  moon: t.int8().default(-1),
  focus: t.uint8().default(0),
  priority: t.uint8().default(0),
  passes: t.uint8().default(0),
  opening: t.boolean().default(false),
  done: t.boolean().default(false),
  chain: t.array(ChainState),
}, "ShowdownState");
export type ShowdownState = SchemaType<typeof ShowdownState>;

/** One player, as everyone sees them. What's in a hand goes to its owner in a "hand" message. */
export const SideState = schema({
  name: t.string().default(""),
  bot: t.boolean().default(false),
  connected: t.boolean().default(true),
  rematch: t.boolean().default(false),
  planets: t.array("string"),
  hand: t.uint8().default(0),
  deck: t.uint8().default(0),
  /** The energy deck and what of it is face down, see `Side` in `src/shared/rules.ts`. The order is left out: nobody may know what flips next. */
  energies: t.array("string"),
  pile: t.array("uint8"),
  energy: t.uint8().default(0),
  score: t.uint8().default(0),
  lost: t.string().default(""),
  /** The last Trick played, how many there were this turn, and what waits for the next one: see `Side` in the rules. */
  spent: t.string().default(""),
  tricks: t.uint8().default(0),
  brewed: t.uint8().default(0),
  echo: t.boolean().default(false),
}, "SideState");
export type SideState = SchemaType<typeof SideState>;

/** `choosing` is while both players sit there and can still switch their deck. */
export type Phase = "waiting" | "choosing" | "playing" | "resolving" | "finisher" | "over";

export const CafeState = schema({
  phase: t.string<Phase>().default("waiting"),
  /** Seconds left in the turn, to respond in a showdown, until a bot sits down, or until the match starts. */
  seconds: t.uint8().default(0),
  round: t.uint8().default(1),
  turn: t.uint8().default(0),
  first: t.uint8().default(0),
  sudden: t.boolean().default(false),
  winner: t.int8().default(-1),
  winMoon: t.int8().default(-1),
  sides: t.array(SideState),
  moons: t.array(MoonState),
  monsters: t.map(MonsterState),
  showdown: ShowdownState,
  /** Everything played so far, the latest last. */
  plays: t.array(PlayState),
  /** Bit per seat that played a Showdown Trick this turn. */
  cast: t.uint8().default(0),
  /** The lesson at the tutorial table: no clock, and the bot explains. */
  lesson: t.boolean().default(false),
  /** The advanced table's lesson, from 1, or 0 for the first one. See `TACTICS` in `src/shared/tactics.ts`. */
  tactic: t.uint8().default(0),
  /** Whoever waits here wants a player: no bot sits down. */
  patient: t.boolean().default(false),
}, "CafeState");
export type CafeState = SchemaType<typeof CafeState>;
