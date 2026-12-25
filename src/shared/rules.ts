import { CARDS, CHEAPEST_RESPONSE, PLANETS, baseOf, recycled, type Ability, type Aim, type Card, type CardAction, type Cost, type PlanetId, type Trigger } from "./cards.js";
import { CHANNEL, HOLD_CAP, LAST_ROUND, LOOK_CARDS, MOONS, MOON_SLOTS, OPENING_HAND, PLANET_PILE, WIN_SCORE } from "./constants.js";

export type Seat = 0 | 1;
/** Where a monster stands: its owner's dock, or a moon's index (0 is the left one). */
export const DOCK = -1;

/** `look` is the condition of the copy it is, see `lookOf`. It changes nothing in the rules. Without one, a card looks new. */
export interface HandCard { id: number; card: string; look?: string; }

export interface Monster {
  id: number;
  owner: number;
  card: string;
  zone: number;
  /** Arrival order: the lowest takes damage first. */
  order: number;
  /** Boosts, less what it was weakened by. */
  bonus: number;
  grown: number;
  /** Extra Power until the end of this turn. */
  surge: number;
  /** Blocks the next damage. */
  shielded: boolean;
  /** Takes this much damage before the monster does. */
  armor: number;
  /** Deals no damage in clashes until the end of this turn. */
  dazed: boolean;
  /** What happens instead of, or after, being destroyed this turn: see `FATES`. */
  fate: number;
  gear: string;
  damage: number;
  /** Just played or exhausted, so it can't move before its owner's next turn. */
  tired: boolean;
  /** Moves made this turn. */
  used: number;
  /** Can't move until its owner's turn ends. */
  pinned: boolean;
  /** How often its Action was used this turn, and that of its Gear. */
  acts: number;
  gearActs: number;
  /** The condition of its card and of its Gear, see `HandCard`. */
  look?: string;
  gearLook?: string;
}

export interface Side {
  planets: PlanetId[];
  deck: string[];
  hand: HandCard[];
  /** Cards taken off the deck to pick one from, top first. Only their owner may see them. */
  looking: HandCard[];
  /** The card of the last monster it lost, "" for none. */
  lost: string;
  lostLook?: string;
  /** The last Trick it played, "" for none or if it's gone since. */
  spent: string;
  spentLook?: string;
  /** Tricks played this turn, for Encore. */
  tricks: number;
  /** How much less its next Showdown Trick costs, until its next turn. */
  brewed: number;
  /** Its next Trick this turn happens twice. */
  echo: boolean;
  /** The conditions of the cards still in the deck, by card. Which copy it is shows when it's drawn. */
  looks: Record<string, string[]>;
  /** Its energy deck: a card for each place on the table, sorted by color. */
  energies: string[];
  /** The places still face down in the energy deck, the next to flip first. The others are planets on the table. Clients get them sorted, because the order is a secret. */
  pile: number[];
  /** Refills to one for each planet face up. */
  energy: number;
  score: number;
}

export interface Moon {
  /** Seat that holds it, or -1. */
  holder: number;
  /** Who held it when this turn began: retaking that one gives no point. */
  heldAtStart: number;
  /** Bit per seat with Long Shadow here. */
  shadow: number;
}

/** A Trick or an Action waiting on the chain. The last one added resolves first. */
export interface ChainItem {
  id: number;
  seat: number;
  card: string;
  monster?: number;
  moon?: number;
  /** For an Action, the monster that uses it, or that wears the Gear. -1 for Tricks. */
  source: number;
  look?: string;
  /** Echo Chamber: it happens twice. */
  twice?: boolean;
}

/**
 * The fight for one moon, started by moving a monster onto enemies. Whoever has focus may start a chain with a
 * Trick; while there is a chain, priority goes back and forth to respond. Two passes in a row resolve the top
 * of the chain, or, with no chain, end the showdown with the clash. The attacker is always whose turn it is.
 */
export interface Showdown {
  moon: number;
  focus: number;
  priority: number;
  /** Passes in a row. */
  passes: number;
  /** Until the attacker first passes or plays a Trick, more of their monsters can join. */
  opening: boolean;
  /** Both passed: only the clash is left. */
  done: boolean;
  chain: ChainItem[];
}

export interface Match {
  round: number;
  turn: number;
  first: number;
  /** Tied on points and on moon Power after the last round: the next capture wins. */
  sudden: boolean;
  winner: number;
  /** Moon that gave the winning capture, or -1. */
  winMoon: number;
  sides: Side[];
  moons: Moon[];
  monsters: Monster[];
  showdown: Showdown | null;
  /** Bit per seat that played a Showdown Trick this turn, in a showdown or not. */
  cast: number;
  nextId: number;
}

export type Action =
  | { type: "play"; card: number; monster?: number; moon?: number }
  | { type: "move"; monster: number; to: number }
  | { type: "pick"; card: number }
  /** Uses the Action of a monster, or of the Gear it wears. `target` is what that's aimed at. */
  | { type: "activate"; monster: number; gear?: boolean; target?: number }
  | { type: "pass" };

/** Things that happened, for the client to show. The state already has the results. */
export type GameEvent =
  | { type: "play"; seat: number; card: string; look?: string; monster?: number; moon?: number }
  /** `ability` when it was a keyword's doing, not the card's own effect. */
  | { type: "trigger"; monster: number; seat: number; card: string; look?: string; trigger: Trigger; ability?: Ability }
  | { type: "damage"; monster: number; amount: number }
  /** A Shield took the damage. */
  | { type: "block"; monster: number }
  | { type: "showdown"; moon: number }
  /** `monster` uses its Action, or that of its Gear, the `card`. In a showdown it only goes on the chain. */
  | { type: "activate"; seat: number; card: string; look?: string; monster: number; target?: number; waits: boolean }
  /** A Trick or an Action (then with its `source`) left the chain. `fizzled` when its target was gone. */
  | { type: "resolve"; seat: number; card: string; look?: string; fizzled: boolean; monster?: number; moon?: number; source: number }
  | { type: "clash"; moon: number }
  /** A Trick happens for the second time, thanks to Echo Chamber. */
  | { type: "echo"; seat: number; card: string; monster?: number; moon?: number }
  /** Safety Net caught a monster: it's in its dock instead of destroyed. */
  | { type: "saved"; monster: number }
  /** Both sides survived the clash, so the attackers went back to their dock. */
  | { type: "standoff"; moon: number }
  | { type: "capture"; seat: number; moon: number }
  | { type: "hold"; seat: number; moon: number };

export const other = (seat: number) => 1 - seat;

/** Who can act now: in a showdown that can be the player whose turn it isn't. */
export const activeSeat = (match: Match) => match.showdown ? match.showdown.priority : match.turn;

/** A card that comes off the deck, as one of the copies that are left in it. */
const offDeck = (match: Match, side: Side, card: string): HandCard => ({ id: match.nextId++, card, look: side.looks[card]?.pop() ?? "" });

/** Puts the last monster a side lost in its hand. */
function returnLost(match: Match, side: Side) {
  side.hand.push({ id: match.nextId++, card: side.lost, look: side.lostLook });
  side.lost = "";
}

/** Tricks only come back while they cost this much energy or less, and Leftovers never do: so nothing goes on forever. */
const LEFT_OVER = 3;
/** Why the last Trick a side played can't come back to its hand, or null. */
const whyNotAgain = ({ spent }: Side) => !spent ? "There's no Trick to return" : spent === "nocthra-leftovers" ? "Leftovers can't be returned"
  : CARDS[spent].cost > LEFT_OVER ? `${CARDS[spent].name} costs more than ${LEFT_OVER} energy` : null;
function returnSpent(match: Match, side: Side) {
  side.hand.push({ id: match.nextId++, card: side.spent, look: side.spentLook });
  side.spent = "";
}

function draw(match: Match, seat: number): boolean {
  const side = match.sides[seat];
  const card = side.deck.pop();
  if (!card) { return false; }
  side.hand.push(offDeck(match, side, card));
  return true;
}

/** An energy deck of commons, half of each color, taking turns. */
const plainEnergies = (planets: PlanetId[]) => Array.from({ length: PLANET_PILE }, (_, i) => `${planets[i % planets.length]}-e1`);

/**
 * Decks and energy decks come in already shuffled: this file has no randomness. The last card is the top, but of energy decks the first.
 * A rematch goes on with the `nextId` of the match before: clients tell cards and monsters apart by their id.
 */
export function createMatch(planets: PlanetId[][], decks: string[][], first: number, shuffled: string[][] = planets.map(plainEnergies), looks: Record<string, string[]>[] = [{}, {}], nextId = 1): Match {
  // each energy card gets a place on the table, by color and with the rarest first
  const places = shuffled.map((cards, seat) => cards.map((_, i) => i)
    .sort((a, b) => planets[seat].indexOf(CARDS[cards[a]].planet) - planets[seat].indexOf(CARDS[cards[b]].planet) || (cards[a] < cards[b] ? 1 : -1)));
  const match: Match = {
    round: 1, turn: first, first, sudden: false, winner: -1, winMoon: -1, nextId, monsters: [], showdown: null, cast: 0,
    sides: decks.map((deck, seat) => ({
      planets: planets[seat], deck: [...deck], hand: [] as HandCard[], looking: [] as HandCard[], lost: "", spent: "", tricks: 0, brewed: 0, echo: false, looks: looks[seat], energy: 0, score: 0,
      energies: places[seat].map((i) => shuffled[seat][i]),
      pile: shuffled[seat].map((_, i) => places[seat].indexOf(i)).slice(seat === first ? 0 : 1), // going second is worth one more
    })),
    moons: Array.from({ length: MOONS }, () => ({ holder: -1, heldAtStart: -1, shadow: 0 })),
  };
  for (const seat of [0, 1]) {
    for (let i = 0; i < OPENING_HAND; i++) { draw(match, seat); }
  }
  return match;
}

/** The number of a monster's ability, 0 without it. Its own and its Gear's don't add up: the higher one counts. */
export const abilityOf = (m: Monster, ability: Ability) =>
  Math.max(CARDS[m.card].abilities?.[ability] ?? 0, m.gear ? CARDS[m.gear].abilities?.[ability] ?? 0 : 0);

export function powerOf(match: Match, m: Monster): number {
  let power = CARDS[m.card].power + m.bonus + m.grown + m.surge;
  if (m.gear) { power += CARDS[m.gear].power; }
  if (m.zone !== DOCK) {
    if (match.turn !== m.owner) { power += abilityOf(m, "shell"); }
    if (match.moons[m.zone].shadow & (1 << m.owner)) { power += 2; }
    const others = match.monsters.filter((o) => o !== m && o.owner === m.owner);
    const beside = others.filter((o) => o.zone === m.zone);
    if (beside.length > 0) { power += abilityOf(m, "formation"); }
    power += beside.filter((o) => o.card === "mosshara-marshal").length;
    if (m.card === "mosshara-bear") { power += others.length; }
  }
  if (m.gear === "mosshara-cozy" && match.sides[m.owner].energy >= 2) { power += 2; }
  return Math.max(0, power);
}

export function movesLeft(m: Monster): number {
  if (m.tired || m.pinned) { return 0; }
  return Math.max(0, 1 + abilityOf(m, "drift") - m.used);
}

export const at = (match: Match, zone: number, seat: number) =>
  match.monsters.filter((m) => m.zone === zone && m.owner === seat).sort((a, b) => a.order - b.order);

/** What a side deals in a clash: the Power of all its monsters there but dazed ones. */
export const totalPower = (match: Match, moon: number, seat: number) =>
  at(match, moon, seat).reduce((sum, m) => sum + (m.dazed ? 0 : powerOf(match, m)), 0);

export const isContested = (match: Match, moon: number) =>
  at(match, moon, 0).length > 0 && at(match, moon, 1).length > 0;

/** The color of a planet, by its place on the table. */
export const planetAt = (side: Side, place: number) => CARDS[side.energies[place]].planet;

/** The places of a side's planets that lie face up, of one color or of all. */
export const flippedOf = (side: Side, planet?: PlanetId) =>
  Array.from({ length: PLANET_PILE }, (_, i) => i).filter((i) => !side.pile.includes(i) && (!planet || planetAt(side, i) === planet));

/** Which of them glow: one for each energy left. What color they have doesn't matter, dark ones still pay Power. */
export const glowing = (side: Side) => flippedOf(side).slice(0, side.energy);

/** Flips the next energy cards, or as many as there are. That alone gives no energy. Returns how many it were. */
function flip(side: Side, count: number): number {
  const before = side.pile.length;
  side.pile = side.pile.slice(count);
  return before - side.pile.length;
}

/** What a card costs its player right now. Only Showdown Tricks get cheaper, and never below 1 energy. */
export function costOf(match: Match, seat: number, card: Card): number {
  if (!card.showdown) { return card.cost; }
  const first = !(match.cast & (1 << seat)) && match.monsters.some((m) => m.owner === seat && m.gear === "vitrix-glass");
  return Math.max(Math.min(1, card.cost), card.cost - match.sides[seat].brewed - (first ? 1 : 0));
}

/** Why this side can't pay for a card, or null. Energy and Power are paid apart: the same planet can give both. */
export function whyNotPay(side: Side, card: Cost): string | null {
  for (const [planet, count] of recycled(card)) {
    if (flippedOf(side, planet).length < count) { return `It recycles ${count} ${PLANETS[planet].name} energy card${count > 1 ? "s" : ""}: you don't have enough`; }
  }
  return card.cost <= side.energy ? null : `Not enough energy: it costs ${card.cost}`;
}

/** Pays for a card: its energy, then its Power, which puts planets of that color at the bottom of the energy deck. They cost no energy. */
function pay(side: Side, card: Cost) {
  side.energy -= card.cost;
  for (const [planet, count] of recycled(card)) { side.pile = [...side.pile, ...flippedOf(side, planet).slice(-count)]; }
}

/** Why this card can't be played at all right now, whatever it's aimed at. */
export function whyNotCard(match: Match, seat: number, id: string): string | null {
  const card = CARDS[id];
  if (match.showdown && !card.showdown) { return "Only Showdown Tricks can be played now"; }
  if (id === "mosshara-deny" && !(match.cast & (1 << other(seat)))) { return "Your opponent hasn't played a Showdown Trick this turn"; }
  const cost = costOf(match, seat, card);
  if (id === "cindra-tank" && match.sides[seat].energy === cost) { return "Keep some energy: that's what deals the damage"; }
  return whyNotPay(match.sides[seat], { ...card, cost });
}

/** The Action of a monster, or of its Gear, with the card it's printed on. */
export const actionOf = (m: Monster, gear = false): { id: string; action: CardAction } | null => {
  const id = gear ? m.gear : m.card;
  return id && CARDS[id].action ? { id, action: CARDS[id].action } : null;
};
const hasAction = (m: Monster) => actionOf(m) !== null || actionOf(m, true) !== null;

/** Why this Action can't be used at all right now, whatever it's aimed at. */
export function whyNotUse(match: Match, seat: number, m: Monster, gear = false): string | null {
  const found = actionOf(m, gear);
  if (!found) { return "It has no Action"; }
  const { action } = found;
  if (match.showdown && !action.showdown) { return "Only Showdown Actions can be used now"; }
  if ((gear ? m.gearActs : m.acts) >= (action.times ?? 1)) { return "Already used this turn"; }
  const poor = whyNotPay(match.sides[seat], action);
  if (poor) { return poor; }
  if (action.exhaust && movesLeft(m) === 0) { return "It has to be able to move, to be exhausted"; }
  if (action.sacrifice === "other" && allOf(match, seat).length < 2) { return "You have no other monster to sacrifice"; }
  return null;
}

/** Stealth: whether a monster is out of reach for what `seat` targets, by hand or not. Only enemies hide, and only in their dock. */
export const hidden = (m: Monster, seat: number) => m.owner !== seat && m.zone === DOCK && abilityOf(m, "stealth") > 0;

/** Why a card or an Action can't be aimed at this monster, or null when it can. `self` is who uses the Action. */
function whyNotAim(seat: number, aim: Aim, target: Monster | undefined, self?: Monster): string | null {
  if (aim === "table" || aim === "moon") { return null; }
  const mine = aim === "ally" || aim === "other";
  if (!target || (target.owner === seat) !== mine) { return mine ? "Pick one of your monsters" : "Pick an enemy monster"; }
  if (aim === "enemyOnMoon" && target.zone === DOCK) { return "Pick an enemy on a moon"; }
  if (hidden(target, seat)) { return "Stealth: it can only be targeted on a moon"; }
  if (aim === "other" && target === self) { return "Pick another of your monsters"; }
  return null;
}

/** Every way to use this Action right now. */
export function usesOf(match: Match, seat: number, m: Monster, gear = false): Extract<Action, { type: "activate" }>[] {
  const found = actionOf(m, gear);
  if (!found || m.owner !== seat || whyNotUse(match, seat, m, gear)) { return []; }
  const use = { type: "activate" as const, monster: m.id, gear };
  return (found.action.aim === "table" ? [use] : match.monsters.map(({ id }) => ({ ...use, target: id }))).filter((action) => whyNot(match, seat, action) === null);
}

/** Why this action isn't allowed, in words for the player, or null when it is. */
export function whyNot(match: Match, seat: number, action: Action): string | null {
  if (match.winner !== -1) { return "The match is over"; }
  const { showdown } = match;
  if (showdown?.done) { return "The clash is starting"; }
  if (activeSeat(match) !== seat) { return showdown ? "Wait for them to respond or pass" : "Wait for your turn"; }
  if (action.type === "pass") { return showdown ? null : "There's no showdown to pass in"; }

  const side = match.sides[seat];
  if (action.type === "pick") {
    return side.looking.some((c) => c.id === action.card) ? null : "That isn't one of the cards";
  }
  if (side.looking.length > 0) { return "Pick a card to keep first"; }

  if (action.type === "move") {
    const m = match.monsters.find((m) => m.id === action.monster);
    if (!m || m.owner !== seat) { return "That isn't your monster"; }
    if (action.to !== DOCK && !match.moons[action.to]) { return "Drop it on a moon"; }
    if (showdown && seat !== match.turn) { return "Defenders can't move in a showdown"; }
    if (showdown && !showdown.opening) { return "It's too late to join this showdown"; }
    if (showdown && action.to !== showdown.moon) { return "Finish the showdown first"; }
    if (m.pinned) { return "Pinned: it can't move this turn"; }
    if (m.tired) { return "It's resting. It can move next turn"; }
    if (movesLeft(m) === 0) { return "It already moved this turn"; }
    if (m.zone === action.to) { return "It's already there"; }
    if (m.zone !== DOCK && action.to !== DOCK && !abilityOf(m, "warp")) { return "Monsters go back to the dock before changing moons"; }
    if (action.to !== DOCK && at(match, action.to, seat).length >= MOON_SLOTS) { return "That moon is full"; }
    return null;
  }

  if (action.type === "activate") {
    const m = match.monsters.find((m) => m.id === action.monster);
    if (!m || m.owner !== seat) { return "That isn't your monster"; }
    const target = match.monsters.find((m) => m.id === action.target);
    const reason = whyNotUse(match, seat, m, action.gear);
    if (reason) { return reason; }
    const { id, action: { aim } } = actionOf(m, action.gear);
    return whyNotAim(seat, aim, target, m) ?? ACTION_NEEDS[baseOf(id)]?.(match, seat, m, target) ?? null;
  }

  const held = side.hand.find((c) => c.id === action.card);
  const card = held && CARDS[held.card];
  if (!card) { return "That card isn't in your hand"; }
  const blocked = whyNotCard(match, seat, card.id);
  if (blocked) { return blocked; }

  if (card.aim === "moon") {
    if (!match.moons[action.moon]) { return "Drop it on a moon"; }
    const target = card.friendly ? seat : other(seat);
    if (at(match, action.moon, target).length === 0) {
      return target === seat ? "You have no monsters there" : "There are no enemies there";
    }
    return NEEDS[card.id]?.(match, seat, null, action.moon) ?? null;
  } else if (card.aim !== "table") {
    const m = match.monsters.find((m) => m.id === action.monster);
    const reason = whyNotAim(seat, card.aim, m);
    if (reason) { return reason; }
    if (card.type === "gear" && m.gear) { return "It already wears Gear"; }
    return NEEDS[card.id]?.(match, seat, m) ?? null;
  }
  return NEEDS[card.id]?.(match, seat, null) ?? null;
}

const someOnMoons = (match: Match) => match.monsters.some((m) => m.zone !== DOCK) ? null : "There are no monsters on the moons";
const unflipped = (match: Match, seat: number) => match.sides[seat].pile.length === 0 ? "All your energy cards are on the table" : null;

const deckLeft = (match: Match, seat: number) => match.sides[seat].deck.length > 0 ? null : "Your deck is empty";
const someFoe = (match: Match, seat: number) => foes(match, seat).length > 0 ? null : allOf(match, other(seat)).length > 0 ? "All enemies are hidden by Stealth" : "There are no enemies";
const inShowdown = (match: Match) => match.showdown ? null : "It only works in a showdown";
/** For Tricks aimed at someone in the showdown. */
const fighting = (match: Match, target: Monster) => inShowdown(match) ?? (target.zone === match.showdown.moon ? null : "Pick one in this showdown");
/** The enemy Trick or Action on top of the chain, if there is one to answer. */
const answered = (match: Match, seat: number) => { const top = match.showdown?.chain.at(-1); return top?.seat === other(seat) ? top : undefined; };

/** What else a Trick needs besides its aim: why it can't be played, or null. Checked again as it leaves the chain. */
const NEEDS: Record<string, (match: Match, seat: number, target: Monster, moon?: number) => string | null> = {
  "nocthra-t2": (_match, _seat, target) => target.pinned ? "It's already pinned" : null,
  "mosshara-t3": unflipped,
  "cafe-lotus": unflipped,
  "cafe-t1": (match, seat) => match.sides[seat].deck.length === 0 ? "Your deck is empty" : null,
  "vitrix-star": someOnMoons,
  "vitrix-swap": someOnMoons,
  "vitrix-zero": (match, seat) => at(match, DOCK, other(seat)).some((m) => !m.pinned) ? null : "There's nobody to pin in their dock",
  "cindra-rain": (match, seat) => match.monsters.some((m) => m.owner !== seat) ? null : "There are no enemies",
  "cindra-bite": (_match, _seat, target) => target.damage > 0 ? null : "It isn't damaged",
  "mosshara-party": (match, seat) => match.monsters.some((m) => m.owner === seat) ? null : "You have no monsters",
  "mosshara-path": (match, seat) => match.monsters.some((m) => m.owner === seat && m.zone !== DOCK) ? null : "You have no monsters on a moon",
  "vitrix-check": (match) => match.showdown ? null : "It only works in a showdown",
  "vitrix-null": (match, seat) => {
    const top = match.showdown?.chain.at(-1);
    return top?.seat === other(seat) && top.source === -1 ? null : "It has to answer an enemy Trick";
  },
  "vitrix-prints": (match, seat) => allOf(match, seat).some(hasAction) ? null : "None of your monsters has an Action",
  "mosshara-feast": (match, seat) => allOf(match, seat).some(hasAction) ? null : "None of your monsters has an Action",
  "nocthra-seance": (match, seat) => match.sides[seat].lost ? null : "You haven't lost a monster yet",
  "nocthra-bargain": someFoe,
  "nocthra-eclipse": (match) => [0, 1].some((s) => allOf(match, s).length > 1) ? null : "Nobody has more than one monster",
  "nocthra-echo": (match, seat) => match.sides[seat].lost ? null : "You haven't lost a monster yet",
  "cindra-fan": (match, seat, target) => fighting(match, target) ?? (match.turn === seat ? null : "You aren't attacking"),
  "cindra-spit": inShowdown,
  "cindra-grease": (match, seat, target) => fighting(match, target) ?? (match.turn === seat ? "They aren't attacking" : null),
  "cindra-finale": someFoe,
  "vitrix-plane": (match, seat, target) => crossing(match, seat, target),
  "vitrix-freeze": (match, _seat, target) => fighting(match, target) ?? (target.dazed ? "It's dazed already" : null),
  "vitrix-order": (match, seat) => {
    const top = answered(match, seat);
    if (!top) { return "It has to answer an enemy Trick or Action"; }
    return (top.source === -1 ? CARDS[top.card] : CARDS[top.card].action).cost <= CHEAP_ORDER ? null : `That costs more than ${CHEAP_ORDER} energy`;
  },
  "vitrix-note": deckLeft,
  "vitrix-whiteout": inShowdown,
  "vitrix-sender": (match, seat, target) => {
    const top = answered(match, seat), aim = top?.source === -1 && CARDS[top.card].aim;
    if ((aim !== "enemy" && aim !== "enemyOnMoon") || match.monsters.find((m) => m.id === top.monster)?.owner !== seat) { return "It has to answer a Trick aimed at one of your monsters"; }
    return aim === "enemyOnMoon" && target.zone === DOCK ? "Pick an enemy on a moon" : NEEDS[top.card]?.(match, top.seat, target) ? "That Trick can't be turned onto it" : null;
  },
  "mosshara-popup": (match, seat, _target, moon) => at(match, moon, seat).length < MOON_SLOTS ? null : "That moon is full",
  "mosshara-behind": (_match, _seat, target) => target.zone === DOCK ? "Pick one on a moon" : null,
  "mosshara-potluck": (match, seat) => allOf(match, seat).length < 2 ? "You need 2 monsters" : deckLeft(match, seat),
  "nocthra-leftovers": (match, seat) => whyNotAgain(match.sides[seat]),
  "nocthra-goat": inShowdown,
  "nocthra-ticket": (_match, _seat, target) => target.fate === FATES.hand ? "It has a ticket already" : null,
  "nocthra-oil": deckLeft,
  "nocthra-shells": (match, seat, target) => fighting(match, target)
    ?? (at(match, target.zone, other(seat)).some((m) => powerOf(match, m) > powerOf(match, target)) ? null : "No enemy there has more Power"),
  "cafe-cookie": deckLeft,
  "cafe-door": (match, seat, target) => {
    if (!match.showdown) { return "It only works in a showdown"; }
    const { moon } = match.showdown;
    if (target.zone === moon) { return null; }
    return target.zone !== DOCK ? "Pick one in your dock or in this showdown" : target.pinned ? "It's pinned" : at(match, moon, seat).length >= MOON_SLOTS ? "That moon is full" : null;
  },
  "cindra-shuriken": (match, seat, target) => at(match, target.zone, seat).length > 0 ? null : "You have no monsters there",
  "cindra-duel": (match, seat) => allOf(match, seat).length > 0 ? null : "You have no monsters",
  "vitrix-vanish": (_match, _seat, target) => target.zone === DOCK ? "Pick one on a moon" : null,
  "vitrix-torii": (match, seat, _target, moon) => !at(match, moon, seat).some((m) => !m.pinned) ? "None of them can move"
    : at(match, 1 - moon, seat).length >= MOON_SLOTS ? "The other moon is full" : null,
  "vitrix-cranes": (match, seat) => match.monsters.some((m) => m.owner === seat && m.zone !== DOCK) ? null : "You have no monsters on a moon",
  "mosshara-tea": (match, seat) => allOf(match, seat).length > 0 ? null : "You have no monsters",
  "mosshara-doubles": (match, seat, target) => CARDS[target.card].cost > DOUBLED ? `It costs more than ${DOUBLED} energy`
    : at(match, DOCK, seat).length < DOCK_CROWD ? null : "Your dock is full",
  "nocthra-honor": (match, seat) => match.sides[seat].lost ? null : "You haven't lost a monster yet",
  "nocthra-parade": (match, seat) => at(match, DOCK, seat).length < DOCK_CROWD ? null : "Your dock is full",
  "nocthra-bow": (match, seat, target) => someFoe(match, seat) ?? (outmatched(match, seat, powerOf(match, target)) ? null : "All enemies have more Power"),
  "nocthra-invite": (match, _seat, target) => powerOf(match, target) - target.damage <= INVITED ? null : `It has more than ${INVITED} Power`,
};
/** Who falls to Final Bow: the strongest enemy with this much Power or less. */
const outmatched = (match: Match, seat: number, power: number): Monster | undefined => byPower(match, foes(match, seat).filter((m) => powerOf(match, m) <= power))[0];
type Need = (match: Match, seat: number, self: Monster, target: Monster) => string | null;
/** Why this monster can't go straight from its moon to the other one. */
const crossing = (match: Match, seat: number, target: Monster) => target.zone === DOCK ? "Pick one on a moon" : target.pinned ? "It's pinned"
  : at(match, 1 - target.zone, seat).length >= MOON_SLOTS ? "The other moon is full" : null;
const enemiesThere: Need = (match, seat, self) => self.zone !== DOCK && at(match, self.zone, other(seat)).length > 0 ? null : "There are no enemies with it on a moon";
const somethingToDraw: Need = (match, seat) => match.sides[seat].deck.length > 0 ? null : "Your deck is empty";
const unshielded: Need = (_match, _seat, self, target) => (target ?? self).shielded ? "It already has a Shield" : null;
/** The same for Actions: why not, or null. Checked again as they leave the chain. */
const ACTION_NEEDS: Record<string, Need> = {
  "cindra-goat": (_match, _seat, self) => self.pinned ? "It's pinned" : movesLeft(self) > 0 ? "It can move already" : null,
  "cindra-grinder": enemiesThere,
  "cindra-skillet": (_match, _seat, self, target) => target.zone === self.zone ? null : "Pick an enemy on its moon",
  "vitrix-penguin": (match, seat, _self, target) => crossing(match, seat, target),
  "vitrix-walrus": unshielded,
  "vitrix-umbrella": unshielded,
  "vitrix-dolphin": somethingToDraw,
  "vitrix-puffin": (match, _seat, _self, target) => powerOf(match, target) - target.damage <= PUFFED ? null : `It has more than ${PUFFED} Power`,
  "vitrix-skates": (_match, _seat, self) => self.zone === DOCK ? "It's in your dock already" : null,
  "vitrix-hermit": (_match, _seat, self, target) => target.zone === self.zone ? null : "Pick an enemy on its moon",
  "vitrix-octopus": (match, seat, self) => allOf(match, seat).some((m) => m !== self && !m.pinned && movesLeft(m) === 0) ? null : "All your others can move already",
  "vitrix-narwhal": (match, seat) => match.showdown?.chain.at(-1)?.seat === other(seat) ? null : "It has to answer an enemy Trick or Action",
  "mosshara-rabbit": (match, seat) => at(match, DOCK, seat).length < DOCK_CROWD ? null : "Your dock is full",
  "mosshara-goose": (match, seat, self) => self.zone !== DOCK && at(match, self.zone, seat).length > 1 ? null : "None of your others is with it on a moon",
  "mosshara-hive": (match, seat, self) => self.zone === DOCK ? "It has to be on a moon" : at(match, self.zone, seat).length < MOON_SLOTS ? null : "That moon is full",
  "mosshara-yak": (match, seat) => allOf(match, seat).length > 1 ? null : "You have no other monsters",
  "mosshara-sloth": (match, seat) => at(match, DOCK, seat).length < DOCK_CROWD ? null : "Your dock is full",
  "mosshara-acorn": (_match, _seat, self) => self.bonus > 0 ? null : "It has no Boosts yet",
  "nocthra-rat": somethingToDraw,
  "nocthra-gopher": (match, seat) => match.sides[seat].lost ? null : "You haven't lost a monster yet",
  "nocthra-lantern": enemiesThere,
  "nocthra-sheep": (_match, _seat, _self, target) => target.pinned ? "It's already pinned" : null,
  "nocthra-mask": enemiesThere,
  "cafe-mug": somethingToDraw,
  "cafe-turret": (_match, _seat, self, target) => target.zone === self.zone ? null : "Pick an enemy on its moon",
  "cafe-golem": unshielded,
  "cindra-wand": (_match, _seat, self) => self.surge > 0 ? null : "It has no Surge yet",
  "cindra-popcorn": (match, seat) => match.sides[seat].tricks > 0 ? null : "You haven't played a Trick this turn",
  "vitrix-glass": (_match, _seat, self, target) => target.zone !== self.zone ? "Pick an enemy on its moon" : target.dazed ? "It's dazed already" : null,
  "vitrix-crane": (_match, _seat, self) => self.zone === DOCK ? "It's in your dock already" : null,
  "nocthra-hat": (match, seat) => unflipped(match, seat),
  "nocthra-worm": (match, seat) => whyNotAgain(match.sides[seat]),
  "nocthra-shogun": enemiesThere,
};
/** The most energy a Trick or an Action may cost to be stopped by Wrong Order. */
const CHEAP_ORDER = 3;
/** What Empty the Tank can use at most. */
const TANK = 5;
/** How often Grand Finale strikes at most. */
const FINALE = 5;
/** The most energy a monster may cost to be copied by Seedling Doubles. */
const DOUBLED = 3;
/** The most Boosts Honor the Fallen gives. */
const HONORED = 4;
/** What a monster's `fate` can be: Safety Net takes it to its dock instead of being destroyed, Return Ticket to its owner's hand afterwards. */
const FATES = { none: 0, dock: 1, hand: 2 };
/** The most Power a monster can have to be sent home by Propeller Puffin. */
const PUFFED = 3;
/** The most Power a monster can have to be taken by Moonlit Invitation. */
const INVITED = 4;
/** Doubling again and again has to end somewhere: the state sends Boosts in one byte. */
const MOST_BOOSTS = 99;
/** No more new monsters are put into a dock this full. */
const DOCK_CROWD = 8;

/** Returns false when there was nothing to do, so players aren't told about it. */
type MonsterEffect = (match: Match, self: Monster, events: GameEvent[]) => boolean;

// What the keywords in card texts do
const boost = (m: Monster, amount: number) => { m.bonus = Math.min(MOST_BOOSTS, m.bonus + amount); };
const pin = (m: Monster) => { m.pinned = true; };
const ready = (m: Monster) => { m.tired = false; m.used = 0; };
const surge = (m: Monster, amount: number) => { m.surge += amount; };
const weaken = (m: Monster, amount: number) => { m.bonus -= amount; };
const armor = (m: Monster, amount: number) => { m.armor = Math.min(MOST_BOOSTS, m.armor + amount); };
const daze = (m: Monster) => { m.dazed = true; };
/** Encore: another Trick was played this turn besides the one that asks. */
const encore = (match: Match, seat: number) => match.sides[seat].tricks > 1;
const actAgain = (m: Monster) => { m.acts = m.gearActs = 0; };

const byPower = (match: Match, monsters: Monster[]) => [...monsters].sort((a, b) => powerOf(match, b) - powerOf(match, a) || a.order - b.order);
const allOf = (match: Match, seat: number) => match.monsters.filter((m) => m.owner === seat);
/** The enemies an effect of `seat` can pick one from, "the strongest enemy" for example. What does something to all enemies uses `allOf`. */
const foes = (match: Match, seat: number) => match.monsters.filter((m) => m.owner !== seat && !hidden(m, seat));

/** A new monster in its owner's dock. Only its abilities work at once: On Play is for cards played from the hand. */
function summon(match: Match, owner: number, card: string, events: GameEvent[], look = ""): Monster {
  const id = match.nextId++;
  const monster: Monster = {
    id, owner, card, zone: DOCK, order: id, bonus: 0, grown: 0, surge: 0, shielded: false, armor: 0, dazed: false, fate: FATES.none, gear: "",
    damage: 0, tired: true, used: 0, pinned: false, acts: 0, gearActs: 0, look, gearLook: "",
  };
  match.monsters.push(monster);
  fireAbilities("played", monster, events);
  return monster;
}

/** Puts a new monster on the table, a Thornling if nothing else, where there's room. */
function sprout(match: Match, owner: number, events: GameEvent[], card = "mosshara-m1", zone = DOCK): boolean {
  if (at(match, zone, owner).length >= (zone === DOCK ? DOCK_CROWD : MOON_SLOTS)) { return false; }
  summon(match, owner, card, events).zone = zone;
  return true;
}

function look(match: Match, seat: number, count: number): boolean {
  const side = match.sides[seat], { deck, looking } = side;
  for (const all = looking.length + count; looking.length < all && deck.length > 0;) { looking.push(offDeck(match, side, deck.pop())); }
  return looking.length > 0;
}

function take(match: Match, target: Monster, seat: number) {
  target.owner = seat;
  target.tired = true;
  target.fate = FATES.none;
  sendTo(match, target, DOCK);
}

/** What monsters do when their card's trigger fires. */
const MONSTER_EFFECTS: Record<string, MonsterEffect> = {
  "cindra-m1": (match, self, events) => {
    const [target] = byPower(match, foes(match, self.owner));
    if (!target) { return false; }
    hit(target, 1, events);
    return true;
  },
  "vitrix-m1": (_match, self) => {
    if (!self.tired && self.used === 0) { return false; }
    ready(self);
    return true;
  },
  "mosshara-m1": (match, self) => {
    const target = byPower(match, allOf(match, self.owner)).at(-1);
    if (!target) { return false; }
    boost(target, 1);
    return true;
  },
  "nocthra-m1": (match, self) => {
    const [target] = byPower(match, foes(match, self.owner).filter((m) => m.zone === DOCK));
    if (!target || target.pinned) { return false; }
    pin(target);
    return true;
  },
  "cafe-m2": (match, self) => {
    const [target] = byPower(match, allOf(match, self.owner).filter((m) => m !== self));
    if (!target) { return false; }
    surge(target, 2);
    return true;
  },
  "cafe-m3": (match, self) => {
    const target = byPower(match, allOf(match, self.owner).filter((m) => m !== self)).at(-1);
    if (!target) { return false; }
    boost(target, 1);
    return true;
  },
  "cafe-m5": (_match, self) => { surge(self, 2); return true; },
  "cafe-m6": (match, self) => {
    const friends = allOf(match, self.owner);
    for (const m of friends) { boost(m, 1); }
    return friends.length > 0;
  },

  "cindra-m4": (match, self, events) => {
    const [first] = at(match, self.zone, other(self.owner));
    if (!first) { return false; }
    hit(first, 2, events);
    return true;
  },
  "vitrix-m4": (match, self) => draw(match, self.owner),
  "mosshara-m4": (_match, self) => { boost(self, 1); return true; },
  "mosshara-m4b": (match, self) => draw(match, self.owner),
  "nocthra-m4": (match, self) => draw(match, self.owner),

  "cindra-match": (_match, self) => { surge(self, 2); return true; },
  "cindra-toad": (match, self, events) => {
    const [target] = self.zone === DOCK ? [] : byPower(match, at(match, self.zone, other(self.owner)));
    if (!target) { return false; }
    hit(target, 2, events);
    return true;
  },
  "cindra-boar": (match, self) => { match.sides[self.owner].energy += 3; return true; },
  "cindra-rooster": (match, self) => { for (const m of allOf(match, self.owner)) { surge(m, 1); } return true; },
  "cindra-bull": (match, self, events) => {
    const [target] = byPower(match, foes(match, self.owner).filter((m) => m.zone === DOCK));
    if (!target) { return false; }
    hit(target, 3, events);
    return true;
  },
  "cindra-phoenix": (match, self) => {
    match.sides[self.owner].hand.push({ id: match.nextId++, card: self.card, look: self.look });
    return true;
  },
  "cindra-rhino": (match, self) => { for (const m of allOf(match, self.owner)) { ready(m); } return true; },

  "vitrix-shrimp": (_match, self) => { boost(self, 1); return true; },
  "vitrix-heron": (match, self) => look(match, self.owner, 2),
  "vitrix-eel": (match, self) => {
    const target = byPower(match, at(match, self.zone, other(self.owner))).at(-1);
    if (!target) { return false; }
    sendTo(match, target, DOCK);
    return true;
  },
  "vitrix-kraken": (match, self) => draw(match, self.owner),
  "vitrix-slime": (match, self) => draw(match, self.owner),

  "mosshara-slug": (match, self) => {
    const [target] = byPower(match, allOf(match, self.owner));
    if (!target) { return false; }
    boost(target, 2);
    return true;
  },
  "mosshara-squirrel": (match, self, events) => sprout(match, self.owner, events),
  "mosshara-newt": (match, self) => {
    const target = byPower(match, allOf(match, self.owner).filter((m) => m !== self)).at(-1);
    if (!target) { return false; }
    boost(target, 1);
    return true;
  },
  "mosshara-ladybug": (match, self) => { match.sides[self.owner].energy += 2; return true; },
  "mosshara-queen": (match, self, events) => sprout(match, self.owner, events),

  "nocthra-moth": (match, self) => {
    const [target] = byPower(match, foes(match, self.owner));
    if (!target) { return false; }
    weaken(target, 2);
    return true;
  },
  "nocthra-cat": (_match, self) => { boost(self, 1); return true; },
  "nocthra-bat": (match, self) => {
    const enemies = at(match, self.zone, other(self.owner));
    for (const m of enemies) { weaken(m, 1); }
    return enemies.length > 0;
  },
  "nocthra-angler": (match, self, events) => {
    const target = byPower(match, allOf(match, self.owner).filter((m) => m !== self)).at(-1);
    if (!target) { return false; }
    destroy(match, target, events);
    return true;
  },
  "nocthra-raccoon": (match, self) => { match.sides[self.owner].energy += 2; return true; },
  "nocthra-ferry": (match, self, events) => {
    const side = match.sides[self.owner];
    if (!side.lost) { return false; }
    summon(match, self.owner, side.lost, events, side.lostLook);
    side.lost = "";
    return true;
  },

  "cindra-ferret": (match, self, events) => {
    const target = byPower(match, at(match, self.zone, other(self.owner))).at(-1);
    if (!target) { return false; }
    hit(target, 2, events);
    return true;
  },
  "cindra-drone": (match, self, events) => {
    const target = byPower(match, foes(match, self.owner)).at(-1);
    if (!target) { return false; }
    hit(target, 2, events);
    return true;
  },
  "cafe-scout": (match, self) => look(match, self.owner, 2),
  "cafe-wraith": (match, self) => {
    const [target] = byPower(match, at(match, self.zone, other(self.owner)));
    if (!target) { return false; }
    weaken(target, 1);
    return true;
  },
  "cindra-mole": (_match, self) => { surge(self, 2); return true; },
  "cindra-lynx": (_match, self) => { boost(self, 2); return true; },
  "cindra-hyena": (match, self, events) => {
    const target = byPower(match, foes(match, self.owner)).at(-1);
    if (!target) { return false; }
    hit(target, 2, events);
    return true;
  },
  "cindra-newt": (match, self, events) => {
    const enemies = at(match, 1 - self.zone, other(self.owner));
    for (const m of enemies) { hit(m, 3, events); }
    return enemies.length > 0;
  },
  "cindra-wyvern": (match, self, events) => {
    const enemies = at(match, self.zone, other(self.owner));
    for (const m of enemies) { hit(m, 2, events); }
    return enemies.length > 0;
  },

  "cindra-skull": (match, self, events) => {
    const enemies = allOf(match, other(self.owner));
    for (const m of enemies) { hit(m, 1, events); }
    surge(self, enemies.length);
    return enemies.length > 0;
  },

  "mosshara-bee": (match, self) => {
    const [target] = byPower(match, allOf(match, self.owner).filter((m) => m !== self));
    if (!target) { return false; }
    boost(target, 1);
    return true;
  },
  "mosshara-badger": (match, self, events) => sprout(match, self.owner, events),
  "mosshara-keeper": (match, self, events) => sprout(match, self.owner, events),
  "mosshara-elk": (match, self) => {
    const landed = allOf(match, self.owner).filter((m) => m.zone !== DOCK);
    for (const m of landed) { boost(m, 1); }
    return landed.length > 0;
  },
  "mosshara-oak": (match, self, events) => {
    const [target] = byPower(match, allOf(match, self.owner).filter((m) => m !== self));
    return !!target && sprout(match, self.owner, events, target.card);
  },

  "vitrix-turtle": (_match, self) => {
    if (self.shielded) { return false; }
    self.shielded = true;
    return true;
  },
  "vitrix-squid": (match, self) => {
    const target = byPower(match, foes(match, self.owner).filter((m) => m.zone !== DOCK)).at(-1);
    if (!target) { return false; }
    sendTo(match, target, DOCK);
    return true;
  },
  "vitrix-ray": (match, self) => { for (const m of at(match, self.zone, self.owner)) { m.shielded = true; } return true; },
  "vitrix-manta": (match, self) => {
    const [target] = byPower(match, at(match, self.zone, other(self.owner)));
    if (!target) { return false; }
    sendTo(match, target, DOCK);
    pin(target);
    return true;
  },

  "nocthra-slime": (match, self, events) => sprout(match, self.owner, events, "nocthra-m1"),
  "nocthra-hedgehog": (match, self) => {
    const [target] = byPower(match, foes(match, self.owner));
    if (!target) { return false; }
    weaken(target, 1);
    return true;
  },
  "nocthra-jackal": (match, self) => draw(match, self.owner),
  "nocthra-spider": (match, self) => {
    const target = byPower(match, foes(match, self.owner)).at(-1);
    if (!target) { return false; }
    take(match, target, self.owner);
    return true;
  },
  "nocthra-moose": (match, self) => {
    const [target] = byPower(match, foes(match, self.owner));
    if (!target) { return false; }
    weaken(target, 2);
    return true;
  },
  "nocthra-empress": (match, self, events) => sprout(match, self.owner, events, "nocthra-m1"),

  "cindra-wand": (_match, self) => { surge(self, 1); return true; },
  "cindra-popcorn": (match, self, events) => {
    const target = byPower(match, foes(match, self.owner).filter((m) => m.damage < powerOf(match, m))).at(-1);
    if (!target) { return false; }
    hit(target, 1, events);
    return true;
  },
  "vitrix-crane": (match, self) => {
    const friends = at(match, match.showdown.moon, self.owner);
    for (const m of friends) { armor(m, 1); }
    return friends.length > 0;
  },
  "mosshara-elephant": (match, self) => {
    const target = byPower(match, allOf(match, self.owner).filter((m) => m !== self)).at(-1);
    if (!target) { return false; }
    boost(target, 1);
    return true;
  },
  "nocthra-hat": (match, self) => {
    const [target] = self.zone === DOCK ? [] : byPower(match, at(match, self.zone, other(self.owner)));
    if (!target) { return false; }
    weaken(target, 1);
    return true;
  },
  "nocthra-worm": (match, self) => { match.sides[self.owner].energy++; return true; },

  "cindra-hamster": (_match, self) => { surge(self, 2); return true; },
  "cindra-akita": (match, self) => draw(match, self.owner),
  "cindra-macaque": (match, self, events) => {
    const [target] = byPower(match, foes(match, self.owner));
    if (!target) { return false; }
    hit(target, 1, events);
    return true;
  },
  "cindra-ninja": (match, self, events) => strike(match, self, 2, events),
  "cindra-ronin": (match, self, events) => strike(match, self, 4, events),
  "cindra-oni": (match, self) => {
    const friends = at(match, self.zone, self.owner).filter((m) => m !== self);
    for (const m of friends) { surge(m, 2); }
    return friends.length > 0;
  },
  "cindra-naginata": (_match, self) => { ready(self); return true; },
  "vitrix-rabbit": (match, self) => draw(match, self.owner),
  "vitrix-koi": (_match, self) => { armor(self, 1); return true; },
  "vitrix-kappa": (match, self) => {
    const [target] = byPower(match, at(match, match.showdown.moon, other(self.owner)).filter((m) => !m.dazed));
    if (!target) { return false; }
    daze(target);
    return true;
  },
  "vitrix-ninja": (match, self) => {
    const drew = draw(match, self.owner);
    draw(match, self.owner);
    return drew;
  },
  "vitrix-kunoichi": (match, self) => {
    const enemies = at(match, self.zone, other(self.owner));
    for (const m of enemies) { daze(m); }
    return enemies.length > 0;
  },
  "mosshara-panda": (_match, self) => { armor(self, 1); return true; },
  "mosshara-tanuki": (match, self, events) => sprout(match, self.owner, events),
  "mosshara-kodama": (match, self) => {
    const [target] = byPower(match, allOf(match, self.owner).filter((m) => m !== self));
    if (!target) { return false; }
    armor(target, 1);
    return true;
  },
  "mosshara-bonsai": (_match, self) => { boost(self, 1); return true; },
  "mosshara-ryu": (match, self) => {
    const friends = allOf(match, self.owner).filter((m) => m !== self);
    for (const m of friends) {
      boost(m, 1);
      armor(m, 1);
    }
    return friends.length > 0;
  },
  "nocthra-kitten": (match, self) => {
    const target = byPower(match, at(match, self.zone, other(self.owner))).at(-1);
    if (!target) { return false; }
    weaken(target, 1);
    return true;
  },
  "nocthra-yokai": (match, self) => flip(match.sides[self.owner], 1) > 0,
  "nocthra-tengu": (match, self) => {
    const side = match.sides[self.owner];
    if (!side.lost) { return false; }
    returnLost(match, side);
    return true;
  },
  "nocthra-shinobi": (match, self) => {
    const [target] = byPower(match, foes(match, self.owner));
    if (!target) { return false; }
    weaken(target, 3);
    return true;
  },
  "nocthra-kabuto": (_match, self) => { weaken(self, 1); return true; },
  "nocthra-shogun": (match, self) => {
    const enemies = allOf(match, other(self.owner));
    for (const m of enemies) { weaken(m, 2); }
    return enemies.length > 0;
  },
  "cindra-mofu": (_match, self) => { boost(self, 2); return true; },
  "vitrix-mofu": (_match, self) => { armor(self, 1); return true; },
  "mosshara-mofu": (match, self, events) => sprout(match, self.owner, events, self.card),
  "nocthra-mofu": (match, self) => {
    const enemies = self.zone === DOCK ? [] : at(match, self.zone, other(self.owner));
    for (const m of enemies) { weaken(m, 1); }
    return enemies.length > 0;
  },
  "cafe-sword": (match, self, events) => {
    const enemies = at(match, self.zone, other(self.owner));
    for (const m of enemies) { destroy(match, m, events); }
    return enemies.length > 0;
  },
};

/** Damage to the strongest enemy on this monster's moon. */
function strike(match: Match, self: Monster, amount: number, events: GameEvent[]): boolean {
  const [target] = byPower(match, at(match, self.zone, other(self.owner)));
  if (!target) { return false; }
  hit(target, amount, events);
  return true;
}

/** Abilities that happen at a moment. Drift, Shell and Formation last, so `movesLeft` and `powerOf` handle them. */
const ABILITY_EFFECTS: { ability: Ability; trigger: Trigger; run: (self: Monster, value: number) => boolean }[] = [
  {
    ability: "ambush", trigger: "played",
    run: (self) => {
      if (!self.tired) { return false; }
      self.tired = false;
      return true;
    },
  },
  {
    ability: "shield", trigger: "played",
    run: (self) => {
      if (self.shielded) { return false; }
      self.shielded = true;
      return true;
    },
  },
  {
    ability: "grow", trigger: "turnStart",
    run: (self, value) => {
      if (self.grown >= value) { return false; }
      self.grown++;
      return true;
    },
  },
];

function hit(m: Monster, amount: number, events: GameEvent[]) {
  if (m.shielded) {
    m.shielded = false;
    events.push({ type: "block", monster: m.id });
    return;
  }
  if (m.armor > 0) {
    const taken = Math.min(m.armor, amount);
    m.armor -= taken;
    amount -= taken;
    if (amount === 0) { events.push({ type: "block", monster: m.id }); return; }
  }
  m.damage += amount;
  events.push({ type: "damage", monster: m.id, amount });
}

/** Takes all the Power a monster has left. Shields and Armor don't help. */
function destroy(match: Match, m: Monster, events: GameEvent[]) {
  m.shielded = false;
  m.armor = 0;
  hit(m, powerOf(match, m) - m.damage, events);
}

/** Runs everything a monster does at this moment: its card's own effect, and its abilities, from Gear too. */
function fire(match: Match, trigger: Trigger, self: Monster, events: GameEvent[]) {
  fireOwn(match, trigger, self, events);
  fireAbilities(trigger, self, events);
}

function fireOwn(match: Match, trigger: Trigger, self: Monster, events: GameEvent[]) {
  if (CARDS[self.card].trigger === trigger && MONSTER_EFFECTS[baseOf(self.card)]?.(match, self, events)) {
    events.push({ type: "trigger", monster: self.id, seat: self.owner, card: self.card, look: self.look, trigger });
  }
  if (self.gear && CARDS[self.gear].trigger === trigger && MONSTER_EFFECTS[self.gear]?.(match, self, events)) {
    events.push({ type: "trigger", monster: self.id, seat: self.owner, card: self.gear, look: self.gearLook, trigger });
  }
}

/** `from` is Gear just put on: then only what it brings counts. */
function fireAbilities(trigger: Trigger, self: Monster, events: GameEvent[], from = "") {
  for (const { ability, trigger: when, run } of ABILITY_EFFECTS) {
    const value = from ? CARDS[from].abilities?.[ability] ?? 0 : abilityOf(self, ability);
    if (when === trigger && value > 0 && run(self, value)) { events.push({ type: "trigger", monster: self.id, seat: self.owner, card: self.card, look: self.look, trigger, ability }); }
  }
}

/** Removes what died, and frees moons nobody of the holder's stands on. */
function cleanup(match: Match, events: GameEvent[]) {
  // what one does as it dies can destroy others
  for (let dead: Monster[]; (dead = match.monsters.filter((m) => m.damage >= powerOf(match, m))).length > 0;) {
    // whoever is caught only counts as dead if there's nothing left of its Power, and is caught once
    for (const m of dead.filter((m) => m.fate === FATES.dock && powerOf(match, m) > 0)) {
      dead = dead.filter((o) => o !== m);
      m.fate = FATES.none;
      m.damage = 0;
      sendTo(match, m, DOCK);
      events.push({ type: "saved", monster: m.id });
    }
    match.monsters = match.monsters.filter((m) => !dead.includes(m));
    for (const m of dead) {
      const back = m.fate === FATES.hand && m.card !== "cindra-phoenix"; // that one comes back by itself
      match.sides[m.owner].lost = back || m.card === "cindra-phoenix" ? "" : m.card; // what comes back isn't lost
      match.sides[m.owner].lostLook = m.look;
      if (back) { match.sides[m.owner].hand.push({ id: match.nextId++, card: m.card, look: m.look }); }
      fire(match, "destroyed", m, events);
      for (const friend of allOf(match, m.owner)) { fire(match, "mourning", friend, events); }
    }
  }
  match.moons.forEach((moon, i) => {
    if (moon.holder !== -1 && at(match, i, moon.holder).length === 0) { moon.holder = -1; }
  });
}

function sendTo(match: Match, m: Monster, zone: number) {
  m.zone = zone;
  m.order = match.nextId++;
}

/** Keeps one of the cards being looked at. The others go to the bottom of the deck. */
function pick(side: Side, id: number) {
  side.hand.push(side.looking.find((c) => c.id === id));
  for (const { id: other, card, look } of side.looking) {
    if (other === id) { continue; }
    side.deck.unshift(card);
    if (look) { (side.looks[card] ??= []).unshift(look); }
  }
  side.looking = [];
}

/** What Tricks do when played. */
const TRICKS: Record<string, (match: Match, seat: number, target: Monster, moon: number, events: GameEvent[]) => void> = {
  "cindra-t2": (_match, _seat, target, _moon, events) => hit(target, 3, events),
  "cindra-t3": (match, seat, _target, moon, events) => {
    for (const m of at(match, moon, other(seat))) { hit(m, 2, events); }
  },
  "vitrix-t2": (match, _seat, target) => sendTo(match, target, DOCK),
  "vitrix-t3": (match, seat, target) => {
    const second = match.monsters
      .filter((m) => m.owner === seat && m !== target && !m.pinned && movesLeft(m) === 0)
      .sort((a, b) => powerOf(match, b) - powerOf(match, a))[0];
    for (const m of [target, second]) {
      if (m) { ready(m); }
    }
  },
  "vitrix-star": (match, _seat, _target, _moon, events) => {
    for (const m of match.monsters) {
      if (m.zone !== DOCK) { destroy(match, m, events); }
    }
  },
  "mosshara-t2": (_match, _seat, target) => boost(target, 2),
  "mosshara-t3": (match, seat) => {
    match.sides[seat].energy += flip(match.sides[seat], 2);
  },
  "cafe-lotus": (match, seat) => { flip(match.sides[seat], 2); }, // its energy comes next turn
  "nocthra-t2": (_match, _seat, target) => pin(target),
  "cafe-t1": (match, seat) => { look(match, seat, LOOK_CARDS); },
  "nocthra-t3": (match, seat, _target, moon) => { match.moons[moon].shadow |= 1 << seat; },

  "cindra-heat": (_match, _seat, target) => surge(target, 3),
  "cindra-rain": (match, seat, _target, _moon, events) => { for (const m of allOf(match, other(seat))) { hit(m, 1, events); } },
  "cindra-bite": (match, _seat, target, _moon, events) => destroy(match, target, events),
  "vitrix-slip": (match, _seat, target) => {
    if (target.zone !== DOCK) { sendTo(match, target, DOCK); }
    ready(target);
  },
  "vitrix-wrap": (match, seat, target) => {
    target.shielded = true;
    draw(match, seat);
  },
  "vitrix-zero": (match, seat) => { for (const m of at(match, DOCK, other(seat))) { pin(m); } },
  "vitrix-swap": (match) => {
    for (const m of match.monsters) {
      if (m.zone !== DOCK) { m.zone = 1 - m.zone; }
    }
  },
  "mosshara-party": (match, seat) => { for (const m of allOf(match, seat)) { boost(m, 1); } },
  "mosshara-seeds": (match, seat, _target, _moon, events) => {
    sprout(match, seat, events);
    sprout(match, seat, events);
  },
  "nocthra-roast": (match, seat, target, _moon, events) => {
    destroy(match, target, events);
    draw(match, seat);
    draw(match, seat);
  },
  "nocthra-dim": (_match, _seat, target) => weaken(target, 2),
  "nocthra-echo": (match, seat) => {
    returnLost(match, match.sides[seat]);
  },
  "nocthra-invite": (match, seat, target) => take(match, target, seat),

  "cindra-meteor": (_match, _seat, target, _moon, events) => hit(target, 4, events),
  "cindra-flash": (match, seat, _target, moon) => { for (const m of at(match, moon, seat)) { surge(m, 2); } },
  "cindra-back": (match, _seat, _target, moon, events) => { for (const m of match.monsters) { if (m.zone === moon) { hit(m, 4, events); } } },
  "cindra-chain": (match, seat, target, _moon, events) => {
    const standing = (m: Monster) => m.damage < powerOf(match, m);
    for (let next = target; next;) {
      hit(next, 4, events);
      next = standing(next) ? undefined : byPower(match, foes(match, seat).filter(standing))[0];
    }
  },
  "mosshara-regrow": (match, seat, _target, moon) => {
    for (const m of at(match, moon, seat)) {
      m.damage = 0;
      boost(m, 1);
    }
  },
  "mosshara-path": (match, seat, _target, _moon, events) => {
    match.moons.forEach((_, i) => { if (at(match, i, seat).length > 0) { sprout(match, seat, events, undefined, i); } });
  },
  "mosshara-bloom": (match, _seat, target) => boost(target, powerOf(match, target)),
  "vitrix-check": (match) => { for (const m of at(match, match.showdown.moon, match.turn)) { sendTo(match, m, DOCK); } },
  "vitrix-charts": (match, seat) => {
    draw(match, seat);
    draw(match, seat);
  },
  "vitrix-tide": (match, seat, _target, moon) => { for (const m of at(match, moon, other(seat))) { sendTo(match, m, DOCK); } },
  "vitrix-null": (match, seat) => {
    const { card, look } = match.showdown.chain.pop();
    match.sides[other(seat)].spent = "";
    match.sides[seat].hand.push({ id: match.nextId++, card, look });
  },
  "nocthra-bargain": (match, seat, target, _moon, events) => {
    const power = powerOf(match, target);
    destroy(match, target, events);
    hit(byPower(match, foes(match, seat))[0], power, events);
  },
  "cindra-double": (_match, _seat, target) => {
    surge(target, 2);
    actAgain(target);
  },
  "cafe-dose": (match, seat, target) => {
    surge(target, 4);
    weaken(target, 1);
    ready(target);
    draw(match, seat);
  },
  "vitrix-prints": (match, seat) => { for (const _ of allOf(match, seat).filter(hasAction).slice(0, 3)) { draw(match, seat); } },
  "mosshara-feast": (match, seat) => { for (const m of allOf(match, seat).filter(hasAction)) { boost(m, 2); } },
  "mosshara-deny": (match, _seat, target, _moon, events) => destroy(match, target, events),
  "nocthra-seance": (match, seat, _target, _moon, events) => {
    const side = match.sides[seat];
    ready(summon(match, seat, side.lost, events, side.lostLook));
    side.lost = "";
  },
  "nocthra-creep": (match, seat, _target, moon) => { for (const m of at(match, moon, other(seat))) { weaken(m, 2); } },
  "nocthra-pact": (match, seat, target, _moon, events) => {
    const power = powerOf(match, target);
    destroy(match, target, events);
    match.sides[seat].energy += power;
  },
  "nocthra-eclipse": (match, _seat, _target, _moon, events) => {
    const doomed = [0, 1].flatMap((s) => byPower(match, allOf(match, s)).slice(1));
    for (const m of doomed) { destroy(match, m, events); }
  },

  "cindra-sauce": (match, seat, target, _moon, events) => hit(target, encore(match, seat) ? 4 : 2, events),
  "cindra-fry": (match, seat, target, _moon, events) => {
    hit(target, 1, events);
    draw(match, seat);
  },
  "cindra-fan": (_match, _seat, target) => surge(target, 3),
  "cindra-spit": (match, seat, _target, _moon, events) => { for (const m of at(match, match.showdown.moon, other(seat))) { hit(m, encore(match, seat) ? 2 : 1, events); } },
  "cindra-grease": (_match, _seat, target, _moon, events) => hit(target, 3, events),
  "cindra-call": (match, seat, target) => {
    ready(target);
    if (encore(match, seat)) { surge(target, 2); }
  },
  "cindra-tank": (match, seat, target, _moon, events) => {
    const side = match.sides[seat], amount = Math.min(TANK, side.energy);
    side.energy -= amount;
    if (amount > 0) { hit(target, amount, events); }
  },
  "cindra-finale": (match, seat, _target, _moon, events) => {
    for (let i = Math.min(FINALE, match.sides[seat].tricks); i > 0; i--) {
      const target = byPower(match, foes(match, seat).filter((m) => m.damage < powerOf(match, m))).at(-1);
      if (target) { hit(target, 2, events); }
    }
  },
  "vitrix-plane": (match, seat, target, _moon, events) => {
    draw(match, seat);
    travel(match, target, 1 - target.zone, events);
  },
  "vitrix-brew": (match, seat) => {
    draw(match, seat);
    match.sides[seat].brewed += 2;
  },
  "vitrix-freeze": (_match, _seat, target) => daze(target),
  "vitrix-order": (match) => { match.showdown.chain.pop(); },
  "vitrix-note": (match, seat) => {
    draw(match, seat);
    if (encore(match, seat)) { draw(match, seat); }
  },
  "vitrix-whiteout": (match, seat) => { for (const m of at(match, match.showdown.moon, other(seat))) { daze(m); } },
  "vitrix-sender": (match, _seat, target) => { match.showdown.chain.at(-1).monster = target.id; },
  "vitrix-echo": (match, seat) => { match.sides[seat].echo = true; },
  "mosshara-walnut": (_match, _seat, target) => armor(target, 3),
  "mosshara-hug": (match, seat, _target, moon) => { for (const m of at(match, moon, seat)) { armor(m, 2); } },
  "mosshara-compost": (match, seat) => {
    flip(match.sides[seat], 1);
    draw(match, seat);
  },
  "mosshara-spurt": (match, seat, target) => boost(target, encore(match, seat) ? 3 : 1),
  "mosshara-popup": (match, seat, _target, moon, events) => { sprout(match, seat, events, undefined, moon); },
  "mosshara-behind": (match, seat, target) => {
    armor(target, 3);
    // the same places in line, given out again with this one first
    const line = at(match, target.zone, seat), places = line.map((m) => m.order);
    [target, ...line.filter((m) => m !== target)].forEach((m, i) => { m.order = places[i]; });
  },
  "mosshara-potluck": (match, seat) => { for (let i = Math.min(3, Math.floor(allOf(match, seat).length / 2)); i > 0; i--) { draw(match, seat); } },
  "mosshara-net": (match, seat, _target, moon) => { for (const m of at(match, moon, seat)) { m.fate = FATES.dock; } },
  "nocthra-leftovers": (match, seat) => {
    returnSpent(match, match.sides[seat]);
    match.sides[seat].spent = "nocthra-leftovers";
  },
  "nocthra-borrow": (_match, _seat, target) => {
    surge(target, 3);
    weaken(target, 2);
  },
  "nocthra-fright": (match, seat, target) => weaken(target, encore(match, seat) ? 3 : 1),
  "nocthra-loan": (match, seat) => { match.sides[seat].energy += 4; },
  "nocthra-goat": (match, seat, target, _moon, events) => {
    const [enemy] = byPower(match, at(match, match.showdown.moon, other(seat)).filter((m) => !m.dazed));
    destroy(match, target, events);
    if (enemy) { daze(enemy); }
  },
  "nocthra-ticket": (_match, _seat, target) => { target.fate = FATES.hand; },
  "nocthra-oil": (match, seat, target) => {
    weaken(target, 1);
    for (let i = 0; i < 3; i++) { draw(match, seat); }
  },
  "nocthra-shells": (match, seat, target) => {
    const [enemy] = byPower(match, at(match, match.showdown.moon, other(seat)));
    if (!enemy) { return; }
    const more = powerOf(match, enemy) - powerOf(match, target);
    surge(target, more);
    surge(enemy, -more);
  },
  "cafe-tray": (match, seat, target) => {
    armor(target, 2);
    draw(match, seat);
  },
  "cafe-cookie": (match, seat) => {
    look(match, seat, 2);
    if (encore(match, seat)) { draw(match, seat); }
  },
  "cafe-door": (match, _seat, target) => sendTo(match, target, target.zone === DOCK ? match.showdown.moon : DOCK),

  "cindra-shuriken": (match, seat, target, _moon, events) => hit(target, at(match, target.zone, seat).length, events),
  "cafe-thunder": (match, _seat, target, _moon, events) => destroy(match, target, events),
  "cindra-kiai": (match, seat, target) => {
    surge(target, 2);
    draw(match, seat);
  },
  "cindra-duel": (match, seat, target, _moon, events) => {
    const [mine] = byPower(match, allOf(match, seat)), theirs = powerOf(match, target);
    hit(target, powerOf(match, mine), events);
    hit(mine, theirs, events);
  },
  "vitrix-vanish": (match, seat, target) => {
    sendTo(match, target, DOCK);
    draw(match, seat);
  },
  "vitrix-parry": (match, seat, target) => {
    armor(target, 2);
    if (encore(match, seat)) { draw(match, seat); }
  },
  "vitrix-torii": (match, seat, _target, moon, events) => {
    for (const m of at(match, moon, seat)) {
      if (!m.pinned && at(match, 1 - moon, seat).length < MOON_SLOTS) { travel(match, m, 1 - moon, events); }
    }
  },
  "vitrix-cranes": (match, seat) => {
    const landed = allOf(match, seat).filter((m) => m.zone !== DOCK);
    for (const m of landed) { m.shielded = true; }
    for (const _ of landed.slice(0, 3)) { draw(match, seat); }
  },
  "mosshara-tea": (match, seat) => {
    for (const m of allOf(match, seat)) {
      m.damage = 0;
      armor(m, 1);
    }
  },
  "mosshara-bamboo": (_match, _seat, target) => {
    boost(target, 1);
    armor(target, 2);
  },
  "mosshara-petals": (match, seat, _target, moon) => {
    const friends = at(match, moon, seat);
    for (const m of friends) { boost(m, friends.length >= 3 ? 2 : 1); }
  },
  "mosshara-doubles": (match, seat, target, _moon, events) => {
    sprout(match, seat, events, target.card);
    sprout(match, seat, events, target.card);
  },
  "nocthra-needle": (_match, _seat, target) => {
    weaken(target, 1);
    pin(target);
  },
  "nocthra-honor": (match, seat, target) => boost(target, Math.min(HONORED, CARDS[match.sides[seat].lost].power)),
  "nocthra-parade": (match, seat, _target, _moon, events) => {
    for (let i = encore(match, seat) ? 3 : 2; i > 0; i--) { sprout(match, seat, events, "nocthra-m1"); }
  },
  "nocthra-bow": (match, seat, target, _moon, events) => {
    const enemy = outmatched(match, seat, powerOf(match, target));
    destroy(match, target, events);
    if (enemy) { destroy(match, enemy, events); }
  },
};

/** A Trick happens, or happens twice. The second time only if it still could be played like that. */
function perform(match: Match, seat: number, id: string, target: Monster | undefined, moon: number, twice: boolean, events: GameEvent[]) {
  const { showdown } = match;
  TRICKS[id](match, seat, target, moon, events);
  if (!twice) { return; }
  cleanup(match, events);
  const { aim } = CARDS[id];
  if (match.showdown !== showdown || (target && (!match.monsters.includes(target) || whyNotAim(seat, aim, target))) || NEEDS[id]?.(match, seat, target, moon)) { return; }
  events.push({ type: "echo", seat, card: id, monster: target?.id, moon });
  TRICKS[id](match, seat, target, moon, events);
}

/**
 * What Actions do once they're paid for. `self` is the monster that uses it, or wears the Gear, gone if it was
 * sacrificed itself. `worth` is the Power that a sacrificed one had.
 */
const ACTIONS: Record<string, (match: Match, self: Monster, target: Monster, events: GameEvent[], worth: number) => void> = {
  "cindra-gecko": (_match, _self, target, events) => hit(target, 1, events),
  "cindra-wombat": (_match, self) => surge(self, 2),
  "cindra-crab": (_match, _self, target, events) => hit(target, 4, events),
  "cindra-goat": (_match, self) => ready(self),
  "cindra-grinder": (match, self, _target, events) => { for (const m of at(match, self.zone, other(self.owner))) { hit(m, 1, events); } },
  "cindra-stoat": (_match, _self, target, events) => hit(target, 2, events),
  "cindra-buffalo": (match, self) => { for (const m of allOf(match, self.owner)) { surge(m, 1); } },
  "cindra-hydra": (_match, _self, target, events) => hit(target, 2, events),
  "cindra-skillet": (match, self, target, events) => hit(target, powerOf(match, self), events),

  "vitrix-penguin": (match, _self, target, events) => travel(match, target, 1 - target.zone, events),
  "vitrix-walrus": (_match, _self, target) => { target.shielded = true; },
  "vitrix-dolphin": (match, self) => { look(match, self.owner, 2); },
  "vitrix-puffin": (match, _self, target) => sendTo(match, target, DOCK),
  "vitrix-skates": (match, self) => {
    sendTo(match, self, DOCK);
    ready(self);
  },
  "vitrix-hermit": (match, _self, target) => sendTo(match, target, DOCK),
  "vitrix-umbrella": (_match, self) => { self.shielded = true; },
  "vitrix-octopus": (match, self) => { for (const m of allOf(match, self.owner)) { if (m !== self) { ready(m); } } },
  "vitrix-narwhal": (match) => { match.showdown.chain.pop(); },

  "mosshara-wren": (_match, _self, target) => boost(target, 1),
  "mosshara-capybara": (_match, _self, target) => {
    target.damage = 0;
    boost(target, 1);
  },
  "mosshara-rabbit": (match, self, _target, events) => { sprout(match, self.owner, events); },
  "mosshara-goose": (match, self) => { for (const m of at(match, self.zone, self.owner)) { if (m !== self) { boost(m, 1); } } },
  "mosshara-pot": (_match, self) => boost(self, 2),
  "mosshara-hive": (match, self, _target, events) => { sprout(match, self.owner, events, undefined, self.zone); },
  "mosshara-yak": (match, self) => surge(self, allOf(match, self.owner).length - 1),
  "mosshara-sloth": (match, self, target, events) => { sprout(match, self.owner, events, target.card); },
  "mosshara-acorn": (_match, self) => boost(self, self.bonus),

  "nocthra-rat": (match, self) => { draw(match, self.owner); },
  "nocthra-possum": (match, self) => { match.sides[self.owner].energy += 3; },
  "nocthra-hen": (_match, _self, target) => weaken(target, 1),
  "nocthra-gopher": (match, self) => {
    returnLost(match, match.sides[self.owner]);
  },
  "nocthra-lantern": (match, self) => {
    weaken(byPower(match, at(match, self.zone, other(self.owner)))[0], 1);
    boost(self, 1);
  },
  "nocthra-sheep": (_match, _self, target) => pin(target),
  "nocthra-vole": (_match, self, _target, _events, worth) => boost(self, worth),
  "nocthra-magpie": (match, self, target) => {
    const seat = self.owner;
    take(match, target, seat);
    take(match, self, other(seat));
  },
  "nocthra-mask": (match, self) => { for (const m of at(match, self.zone, other(self.owner))) { weaken(m, 2); } },

  "vitrix-drone": (_match, _self, target, events) => hit(target, 1, events),
  "cafe-turret": (_match, _self, target, events) => hit(target, 1, events),
  "cafe-golem": (_match, self) => { self.shielded = true; },
  "cafe-mug": (match, self) => { draw(match, self.owner); },
  "cafe-barista": (_match, _self, target) => {
    ready(target);
    actAgain(target);
  },

  "cindra-wand": (_match, self) => surge(self, self.surge),
  "cindra-popcorn": (match, self) => surge(self, match.sides[self.owner].tricks),
  "vitrix-glass": (_match, _self, target) => daze(target),
  "vitrix-crane": (match, self) => sendTo(match, self, DOCK),
  "mosshara-cozy": (_match, self) => armor(self, 2),
  "mosshara-elephant": (_match, _self, target) => armor(target, 2),
  "nocthra-hat": (match, self) => { flip(match.sides[self.owner], 1); },
  "nocthra-worm": (match, self) => returnSpent(match, match.sides[self.owner]),
  "cindra-ronin": (_match, self) => surge(self, 3),
  "nocthra-shogun": (match, self) => weaken(byPower(match, at(match, self.zone, other(self.owner)))[0], 2),
};

/** Pays for an Action and uses it, or puts it on the chain of a showdown. The price is gone even if it then does nothing. */
function activate(match: Match, seat: number, self: Monster, gear: boolean, target: Monster | undefined, events: GameEvent[]) {
  const { id, action } = actionOf(self, gear);
  const { showdown } = match, look = gear ? self.gearLook : self.look;
  events.push({ type: "activate", seat, card: id, look, monster: self.id, target: target?.id, waits: showdown !== null });
  if (gear) { self.gearActs++; } else { self.acts++; }
  pay(match.sides[seat], action);
  if (action.exhaust) { self.tired = true; }
  if (action.recycle) { for (const m of allOf(match, seat)) { if (m !== self) { fire(match, "recycling", m, events); } } }
  const victim = action.sacrifice && (action.sacrifice === "self" ? self : target);
  const worth = victim ? powerOf(match, victim) : 0;
  if (victim) {
    destroy(match, victim, events);
    cleanup(match, events);
  }
  if (showdown) {
    showdown.chain.push({ id: match.nextId++, seat, card: id, monster: victim === target ? undefined : target?.id, source: self.id, look });
    respond(match, seat);
  } else if (action.sacrifice === "self" || match.monsters.includes(self)) {
    ACTIONS[baseOf(id)](match, self, target, events, worth);
  }
}

/** Something new is on the chain: the other player may answer it. */
function respond({ showdown }: Match, seat: number) {
  showdown.opening = false;
  showdown.priority = other(seat);
  showdown.passes = 1; // playing it counts as being fine with it resolving
}

/** Its owner, or their Action, moves a monster. Onto enemies that's an attack. */
function travel(match: Match, m: Monster, to: number, events: GameEvent[]) {
  sendTo(match, m, to);
  fire(match, "moving", m, events);
  if (to === DOCK || !isContested(match, to)) { return; }
  if (!match.showdown) {
    match.showdown = { moon: to, focus: m.owner, priority: m.owner, passes: 0, opening: true, done: false, chain: [] };
    events.push({ type: "showdown", moon: to });
  }
  fire(match, "attacking", m, events);
}

/** Whether the active player could do more than pass in this showdown, as far as anyone at the table can tell. */
export function mayRespond(match: Match): boolean {
  const { opening, moon } = match.showdown;
  const seat = activeSeat(match);
  const { hand, energy } = match.sides[seat];
  if (hand.length > 0 && energy >= CHEAPEST_RESPONSE) { return true; }
  if (match.monsters.some((m) => [false, true].some((gear) => usesOf(match, seat, m, gear).length > 0))) { return true; }
  return opening && match.monsters.some((m) => whyNot(match, seat, { type: "move", monster: m.id, to: moon }) === null);
}

function resolveTop(match: Match, events: GameEvent[]) {
  const { seat, card, look, monster, moon, source, twice = false } = match.showdown.chain.pop();
  const target = match.monsters.find((m) => m.id === monster);
  if (source !== -1) {
    const { action } = CARDS[card];
    const self = match.monsters.find((m) => m.id === source);
    // what was sacrificed is gone already
    const fizzled = (!self && action.sacrifice !== "self") || (action.sacrifice !== "other" && whyNotAim(seat, action.aim, target, self) !== null)
      || !!ACTION_NEEDS[baseOf(card)]?.(match, seat, self, target);
    events.push({ type: "resolve", seat, card, look, fizzled, monster, moon, source });
    if (!fizzled) { ACTIONS[baseOf(card)](match, self, target, events, 0); }
    return;
  }
  const { aim } = CARDS[card];
  const gone = aim !== "moon" && aim !== "table" && (!target || (aim === "enemyOnMoon" && target.zone === DOCK) || hidden(target, seat));
  const fizzled = gone || !!NEEDS[card]?.(match, seat, target, moon);
  events.push({ type: "resolve", seat, card, look, fizzled, monster, moon, source });
  if (!fizzled) { perform(match, seat, card, target, moon, twice, events); }
}

function pass(match: Match, events: GameEvent[]) {
  const { showdown } = match;
  showdown.opening = false;
  showdown.passes++;
  if (showdown.passes < 2) {
    showdown.priority = other(showdown.priority);
    if (showdown.chain.length === 0) { showdown.focus = showdown.priority; }
    return;
  }
  if (showdown.chain.length === 0) { showdown.done = true; return; }
  resolveTop(match, events);
  showdown.passes = 0;
  if (showdown.chain.length > 0) {
    showdown.priority = showdown.chain.at(-1).seat;
  } else {
    showdown.focus = showdown.priority = other(showdown.focus);
  }
}

/** Applies an action that `whyNot` allows. When it leaves a showdown `done`, `clash` comes next. */
export function act(match: Match, seat: number, action: Action): GameEvent[] {
  const events: GameEvent[] = [];
  if (action.type === "pick") {
    pick(match.sides[seat], action.card);
    return events;
  }
  if (action.type === "pass") {
    pass(match, events);
    settle(match, events);
    return events;
  }
  const target = match.monsters.find((m) => m.id === action.monster);
  if (action.type === "move") {
    target.used++;
    travel(match, target, action.to, events);
  } else if (action.type === "activate") {
    activate(match, seat, target, action.gear === true, match.monsters.find((m) => m.id === action.target), events);
  } else {
    const side = match.sides[seat];
    const index = side.hand.findIndex((c) => c.id === action.card);
    const [{ card: id, look }] = side.hand.splice(index, 1);
    const card = CARDS[id];
    pay(side, { ...card, cost: costOf(match, seat, card) });
    const fires: GameEvent[] = [];
    if (card.recycle) { for (const m of allOf(match, seat)) { fire(match, "recycling", m, fires); } }
    if (card.type === "monster") {
      const abilities: GameEvent[] = [];
      const monster = summon(match, seat, id, abilities, look);
      events.push({ type: "play", seat, card: id, look, monster: monster.id }, ...fires, ...abilities);
      fireOwn(match, "played", monster, events);
    } else {
      events.push({ type: "play", seat, card: id, look, monster: target?.id, moon: action.moon }, ...fires);
      if (card.type === "gear") {
        target.gear = id;
        target.gearLook = look;
        fireAbilities("played", target, events, id);
      } else {
        if (card.showdown) {
          match.cast |= 1 << seat;
          side.brewed = 0;
        }
        side.tricks++;
        if (id !== "nocthra-leftovers") {
          side.spent = id;
          side.spentLook = look;
        }
        const twice = side.echo;
        side.echo = false;
        for (const m of allOf(match, seat)) { fire(match, "casting", m, events); }
        const { showdown } = match;
        if (showdown) { for (const m of allOf(match, seat)) { fire(match, "reacting", m, events); } }
        if (showdown) {
          showdown.chain.push({ id: action.card, seat, card: id, monster: target?.id, moon: card.aim === "moon" ? action.moon : undefined, source: -1, look, twice });
          respond(match, seat);
        } else {
          perform(match, seat, id, target, action.moon, twice && id !== "vitrix-echo", events);
        }
      }
    }
  }
  settle(match, events);
  return events;
}

/** Cleans up, and calls the showdown off once the chain is empty and only one side is left on the moon. */
function settle(match: Match, events: GameEvent[]) {
  cleanup(match, events);
  const { showdown } = match;
  if (showdown && showdown.chain.length === 0 && !isContested(match, showdown.moon)) { match.showdown = null; }
}

function takeHits(match: Match, monsters: Monster[], total: number, events: GameEvent[]) {
  for (const m of monsters) {
    if (total <= 0) { break; }
    const amount = Math.min(total, powerOf(match, m) - m.damage + m.armor);
    hit(m, amount, events);
    total -= amount;
  }
}

/**
 * Ends the showdown on this moon. Power is both the damage a monster deals and what it takes to destroy it,
 * so the side with less in total is always wiped out, and equal sides both are. Only Shield, Armor and Daze can leave
 * both standing: then the attackers go back to their dock.
 */
export function clash(match: Match, moon: number): GameEvent[] {
  const events: GameEvent[] = [];
  const attackers = at(match, moon, match.turn);
  const defenders = at(match, moon, other(match.turn));
  const offense = totalPower(match, moon, match.turn);
  const defense = totalPower(match, moon, other(match.turn));
  takeHits(match, defenders, offense, events);
  takeHits(match, attackers, defense, events);
  cleanup(match, events);
  for (const [side, enemies] of [[attackers, defenders], [defenders, attackers]]) {
    if (enemies.every((m) => match.monsters.includes(m))) { continue; }
    for (const m of side) {
      if (match.monsters.includes(m)) { fire(match, "killing", m, events); }
    }
  }
  cleanup(match, events);
  if (isContested(match, moon)) {
    for (const m of at(match, moon, match.turn)) { sendTo(match, m, DOCK); }
    events.push({ type: "standoff", moon });
  }
  match.showdown = null;
  return events;
}

/** Ends the turn: captures, healing, and the win. */
export function finishTurn(match: Match): GameEvent[] {
  const events: GameEvent[] = [];
  const seat = match.turn;
  const side = match.sides[seat];
  if (side.looking.length > 0) { pick(side, side.looking[0].id); } // time ran out before they picked
  match.moons.forEach((moon, i) => {
    if (match.winner !== -1 || at(match, i, seat).length === 0) { return; }
    moon.holder = seat;
    if (moon.heldAtStart === seat) { return; }
    side.score++;
    events.push({ type: "capture", seat, moon: i });
    for (const m of at(match, i, seat)) { fire(match, "capturing", m, events); }
    if (side.score >= WIN_SCORE || match.sudden) {
      match.winner = seat;
      match.winMoon = i;
    }
  });
  cleanup(match, events); // damage done by capturing, before survivors heal
  if (match.winner === -1) {
    for (const m of allOf(match, seat)) { fire(match, "turnEnd", m, events); }
  }
  for (const m of match.monsters) {
    m.damage = 0;
    m.surge = 0;
    m.dazed = false;
    m.fate = FATES.none;
    if (m.owner === seat) { m.pinned = false; }
  }
  cleanup(match, events); // a Surge may have been all that kept a weakened monster going
  if (match.winner === -1 && match.round >= LAST_ROUND && seat !== match.first) {
    // A 7-7 standoff with a moon each is safe for both to sit on forever, so Power on the moons breaks ties.
    const strength = (s: number) => match.moons.reduce((sum, _, i) => sum + totalPower(match, i, s), 0);
    const lead = match.sides[0].score - match.sides[1].score || strength(0) - strength(1);
    if (lead === 0) { match.sudden = true; } else { match.winner = lead > 0 ? 0 : 1; }
  }
  if (match.winner === -1) {
    match.turn = other(seat);
    if (match.turn === match.first) { match.round++; }
  }
  return events;
}

export function startTurn(match: Match): GameEvent[] {
  const events: GameEvent[] = [];
  const seat = match.turn;
  const side = match.sides[seat];
  match.cast = 0;
  for (const s of match.sides) {
    s.tricks = 0;
    s.echo = false;
  }
  side.brewed = 0;
  match.moons.forEach((moon, i) => {
    moon.heldAtStart = moon.holder;
    moon.shadow &= ~(1 << seat);
    if (moon.holder === seat && side.score < HOLD_CAP && !match.sudden) {
      side.score++;
      events.push({ type: "hold", seat, moon: i });
    }
  });
  flip(side, CHANNEL);
  side.energy = flippedOf(side).length;
  for (const m of match.monsters) {
    actAgain(m); // on either player's turn, so a showdown Action works once in each
    if (m.owner !== seat) { continue; }
    m.tired = false;
    m.used = 0;
    fire(match, "turnStart", m, events);
  }
  draw(match, seat);
  cleanup(match, events); // the same for Shell and Long Shadow
  return events;
}

/** Plays out a showdown as if nobody did anything but pass. */
export function passThrough(match: Match) {
  while (match.showdown) {
    if (match.showdown.done) { clash(match, match.showdown.moon); } else { act(match, match.showdown.priority, { type: "pass" }); }
  }
}
