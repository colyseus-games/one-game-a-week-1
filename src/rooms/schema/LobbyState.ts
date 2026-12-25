import { schema, t, type SchemaType } from "@colyseus/schema";
import type { BoosterKind } from "../../shared/collection.js";
import { ROBOT, TABLES, type Drink } from "../../shared/lobby.js";

export const GuestState = schema({
  name: t.string(),
  x: t.float32(),
  z: t.float32(),
  /** The table they sit at, or -1, and on which of its two chairs. */
  table: t.int8().default(-1),
  chair: t.uint8().default(0),
  /** In a match that isn't at one of these tables, because all were taken. */
  away: t.boolean().default(false),
  /** Writing something to say. */
  typing: t.boolean().default(false),
  /** Their coffee: 0 for none, 1 or 2 while it's made at that spout, 3 with the cup in hand. */
  coffee: t.uint8().default(0),
  /** What's in their cup, and how many sips are left: 0 is an empty cup. One is taken off as a sip starts. */
  drink: t.string<Drink>().default("espresso"),
  sips: t.uint8().default(0),
  /** Is trading cards with another guest. What's in the trade only the two of them see. */
  trading: t.boolean().default(false),
  /** The kind of booster in their hands, "" for none, and once it's ripped the cards they turned over: see `showPull`. */
  pack: t.string<BoosterKind | "">().default(""),
  ripped: t.boolean().default(false),
  pulled: t.array("string"),
  /** The super rare they just pulled and hold up, as in `pulled`. "" for none. */
  prize: t.string().default(""),
}, "GuestState");
export type GuestState = SchemaType<typeof GuestState>;

/** A cup someone dropped on the floor. */
export const LitterState = schema({
  x: t.float32(),
  z: t.float32(),
  drink: t.string<Drink>(),
  /** It wasn't empty. */
  spilled: t.boolean().default(false),
}, "LitterState");
export type LitterState = SchemaType<typeof LitterState>;

/** The robot that eats cups off the floor. */
export const RobotState = schema({
  x: t.float32().default(ROBOT.x),
  z: t.float32().default(ROBOT.z),
}, "RobotState");
export type RobotState = SchemaType<typeof RobotState>;

export type TableStatus = "free" | "waiting" | "playing";

export const TableState = schema({
  status: t.string<TableStatus>().default("free"),
  /** A bot sits on the chair no guest is on. */
  bot: t.boolean().default(false),
  /** What to write above it: who waits, or the score. */
  text: t.string().default(""),
  /** The chair whose move it is, or -1. */
  turn: t.int8().default(-1),
  /** The match in miniature, every few seconds: see `writePreview`. */
  preview: t.string().default(""),
}, "TableState");
export type TableState = SchemaType<typeof TableState>;

export const LobbyState = schema({
  guests: t.map(GuestState),
  tables: t.array(TableState),
  /** How many of each single card the cashier has, by card and condition: see `wareKey`. */
  stock: t.map("uint32"),
  litter: t.map(LitterState),
  robot: t.ref(RobotState),
}, "LobbyState");
export type LobbyState = SchemaType<typeof LobbyState>;

export function createLobbyState() {
  const state = new LobbyState();
  state.robot = new RobotState();
  for (const _ of TABLES) { state.tables.push(new TableState()); }
  return state;
}
