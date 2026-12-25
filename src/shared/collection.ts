import { CARDS, PLANETS, PLANET_IDS, baseOf, totalCost, type Card, type PlanetId, type Rarity } from "./cards.js";
import { PLANET_PILE } from "./constants.js";
import { GRADE_WORTH, lookOf, newCopy, type Copy } from "./grading.js";

/** A deck someone built and saved. One with fewer than `DECK_MIN` cards can be saved, but not played. */
export interface Deck {
  /** Its place among the player's decks, from 1 to `MAX_DECKS`. */
  id: number;
  name: string;
  cards: string[];
  /** The energy deck that goes with it. `loadProfile` makes it fit whenever it's read, so it can always be played. */
  energy: string[];
}

/** What each player collects: cards, coins and decks made of the cards they own. The server keeps it, see `src/profiles.ts`. */
export interface Profile {
  coins: number;
  /** Has picked up the free starter deck. */
  starter: boolean;
  /** Copies owned, by card id. There's no limit. */
  cards: Record<string, number>;
  /** Each of those copies with its condition, by card id. Change both together, with `addCopy` and `takeCopy`. */
  copies: Record<string, Copy[]>;
  /** In the order of their ids. Each copy of a card is in one of them at most: `freeFor` has what's left for a deck. */
  decks: Deck[];
  /** The id of the deck they played or changed last. Read it with `currentDeck` or `deckToPlay`. */
  current: number;
  /** Finished matches since the last free booster. */
  stamps: number;
  /** Free boosters not opened yet. */
  packs: number;
  /** The booster paid for last, until its owner has turned over all its cards. They're in `cards` already. */
  unopened: Booster | null;
  /** The day, in UTC, of the last win that paid the daily bonus. */
  lastWin: string;
  /** The café's "First steps": which are done, and whether the list was put away. */
  guide: { done: Step[]; hidden: boolean };
  /** The lesson at the advanced table that comes next, from 0. */
  tactics: number;
}
/** What there is to do in the café, in the order a new guest is shown it. */
export const STEPS = ["lesson", "starter", "match", "booster", "deck", "grade", "coffee", "tactics"] as const;
export type Step = typeof STEPS[number];
export function finishStep(profile: Pick<Profile, "guide">, step: Step) {
  if (!profile.guide.done.includes(step)) { profile.guide.done.push(step); }
}
/** What the owner is told: `account` is the name they log in with, `discord` their name there. A guest has neither. */
export type OwnProfile = Profile & { account: string | null; discord: string | null };

/** The most copies of a card in a deck. More can be owned, and sold to the cashier. */
export const COPIES = 2;
export const DECK_MIN = 20, DECK_MAX = 25;
/** How many decks someone can have, and how long their names can be. */
export const MAX_DECKS = 6, DECK_NAME_LENGTH = 24;
export const BOOSTER_PRICE = 100;
/** A booster of three energy cards, from all planets. */
export const ENERGY_BOOSTER_PRICE = 50;
/** Enough for two boosters. */
export const START_COINS = BOOSTER_PRICE * 2;
/** Finished matches for a free booster. */
export const STAMPS = 5;
/** Coins for a finished match. People pay better than bots. */
export const COINS = { win: 50, botWin: 30, loss: 20, botLoss: 10, firstWin: 60 };
/** Cards played or monsters moved in a match before it pays, so sitting there isn't worth anything. */
export const MIN_ACTIONS = 3;
/** Buying the one card you're after, when the cashier has it: only cards that players sold. */
export const CARD_PRICE: Record<Rarity, number> = { common: 30, uncommon: 60, rare: 120, super: 500 };
/** What the cashier pays for a card without a grade, however it looks. A whole booster has to sell for less than its price. */
export const SELL_COINS: Record<Rarity, number> = { common: 10, uncommon: 20, rare: 30, super: 60 };
/** Coins for selling this copy to the cashier, and for buying one like it. */
export const sellPrice = (card: string, copy: Copy) => Math.round(SELL_COINS[CARDS[card].rarity] * (copy.graded ? GRADE_WORTH[copy.grade - 1] : 1));
export const buyPrice = (card: string, copy: Copy) => Math.round(CARD_PRICE[CARDS[card].rarity] * (copy.graded ? GRADE_WORTH[copy.grade - 1] : 1));
export const BOOSTER: Rarity[] = ["common", "common", "common", "uncommon", "rare"];
/** How often a booster's rare is a super rare instead. */
export const SUPER_CHANCE = 0.08;
/** How much likelier a booster holds a card you have fewer than `COPIES` of than one you have enough of. */
export const MISSING_WEIGHT = 3;
/** How likely an energy card is next to another card of its rarity, in any place of a booster. There's never more than one. */
export const ENERGY_WEIGHT = 0.5;

/**
 * An energy booster holds 2 commons and 1 uncommon, unless they're upgraded: how often one of the commons is something
 * better, and how often the uncommon is a rare. A whole one has to sell for less than its price (see the test).
 */
export const ENERGY_UPGRADES: { common: [Rarity, number][]; uncommon: [Rarity, number][] } = {
  common: [["super", 0.01], ["rare", 0.03], ["uncommon", 0.08]],
  uncommon: [["rare", 0.1]],
};

export const NAME_LENGTH = { min: 3, max: 20 }, PASSWORD_LENGTH = { min: 8, max: 100 };

export const freshProfile = (): Profile => ({ coins: START_COINS, starter: false, cards: {}, copies: {}, decks: [], current: 0, stamps: 0, packs: 0, unopened: null, lastWin: "", guide: { done: [], hidden: false }, tactics: 0 });

const all = Object.values(CARDS);
export const isCard = (id: unknown): id is string => typeof id === "string" && Object.hasOwn(CARDS, id);
export const isPlanet = (id: unknown): id is PlanetId => PLANET_IDS.includes(id as PlanetId);
/** The café's own monsters: everyone has them from the start, so no booster holds them. */
const isHouse = (card: Card) => !card.planet && card.rarity === "common";
export const isEnergy = (card: Card) => card.type === "energy";
/** The common energy cards: the café lends them to everyone, so nobody needs to own one to play it. */
export const isLent = (card: Card) => isEnergy(card) && card.rarity === "common";
/** How many copies of a card can be of use in a deck. */
const useful = (card: Card) => (isEnergy(card) && !isLent(card) ? PLANET_PILE : COPIES);

export function addCopy(profile: Pick<Profile, "cards" | "copies">, card: string, copy: Copy) {
  profile.cards[card] = (profile.cards[card] ?? 0) + 1;
  (profile.copies[card] ??= []).push(copy);
}
/** Takes a copy away from its owner, or returns undefined when they don't have it. */
export function takeCopy(profile: Pick<Profile, "cards" | "copies">, card: string, id: number): Copy | undefined {
  const i = profile.copies[card]?.findIndex((copy) => copy.id === id) ?? -1;
  if (i === -1) { return undefined; }
  const [copy] = profile.copies[card].splice(i, 1);
  if (--profile.cards[card] <= 0) { delete profile.cards[card]; delete profile.copies[card]; }
  return copy;
}
/** The copies of a card, the best first: those with a grade, then what looks best. */
const bestCopies = (profile: Pick<Profile, "copies">, card: string): Copy[] =>
  [...profile.copies[card] ?? []].sort((a, b) => Number(b.graded) - Number(a.graded) || b.grade - a.grade);
/** The copy to show for a card. */
export const bestCopy = (profile: Profile, card: string): Copy | null => bestCopies(profile, card)[0] ?? null;
/** How the cards of a deck look in a match, by card: it's played with your best copies. */
export const deckLooks = (profile: Pick<Profile, "copies">, deck: string[]): Record<string, string[]> =>
  Object.fromEntries([...new Set(deck)].map((id) => [id, bestCopies(profile, id).slice(0, copiesIn(deck, id)).map(lookOf)]));
/** The copies nobody misses: without a grade, the most worn first, as long as enough are left for a deck and for all they're in. */
export const spares = (profile: Profile, card: string): Copy[] =>
  (profile.copies[card] ?? []).filter((copy) => !copy.graded).sort((a, b) => a.grade - b.grade).slice(0, Math.max(0, Math.min(sellable(profile, card), (profile.cards[card] ?? 0) - useful(CARDS[card]))));

/** The free cards for two planets: two of each of their 1st century commons and of the café's. They're also a deck. */
export const starterDeck = (planets: PlanetId[]) =>
  all.filter((card) => card.rarity === "common" && card.century === 1 && (!card.planet || planets.includes(card.planet))).flatMap((card) => [card.id, card.id]);

export const copiesIn = (deck: string[], id: string) => deck.filter((other) => other === id).length;
/** How many copies of a card a deck takes out of its owner's collection. The café lends common energy cards. */
export const takes = (deck: Deck, id: string) => (isLent(CARDS[id]) ? 0 : copiesIn(deck.cards, id) + copiesIn(deck.energy, id));
/** How many copies can be sold: all but those in a deck or an energy deck. */
export const sellable = (profile: Pick<Profile, "cards" | "decks">, id: string) => Math.max(0, (profile.cards[id] ?? 0) - profile.decks.reduce((sum, deck) => sum + takes(deck, id), 0));
/** The copies this deck can have, by card: all but those in the other decks. */
export const freeFor = (profile: Pick<Profile, "cards" | "decks">, deck: number): Record<string, number> => {
  const { cards } = profile, decks = profile.decks.filter(({ id }) => id !== deck);
  return Object.fromEntries(Object.keys(cards).map((id) => [id, isCard(id) ? sellable({ cards, decks }, id) : 0]));
};
/** The deck they played or changed last. */
export const currentDeck = (profile: Pick<Profile, "decks" | "current">): Deck | null => profile.decks.find(({ id }) => id === profile.current) ?? profile.decks[0] ?? null;
/** The decks that can be played. */
export const playable = (profile: Pick<Profile, "cards" | "decks">) => profile.decks.filter(({ id, cards }) => whyNotDeck(cards, freeFor(profile, id)) === null);
/** The deck for a match: the one they picked, else the last one, else any that can be played. With none of them it's null. */
export function deckToPlay(profile: Pick<Profile, "cards" | "decks" | "current">, picked = 0): Deck | null {
  const decks = playable(profile);
  return decks.find(({ id }) => id === picked) ?? decks.find(({ id }) => id === profile.current) ?? decks[0] ?? null;
}
/** The first place with no deck in it, or null when all are taken. */
export const freePlace = (decks: Deck[]): number | null => Array.from({ length: MAX_DECKS }, (_, i) => i + 1).find((id) => !decks.some((deck) => deck.id === id)) ?? null;
/** Adds a deck, or replaces the one with its id. It's the last one changed then. */
export function putDeck(profile: Pick<Profile, "decks" | "current">, deck: Deck) {
  profile.decks = [...profile.decks.filter(({ id }) => id !== deck.id), deck].sort((a, b) => a.id - b.id);
  profile.current = deck.id;
}
/** A name for a deck, on one line. The brackets would be read as marks for keywords. */
export const cleanDeckName = (name: unknown, id: number) =>
  [...(typeof name === "string" ? name.normalize("NFC").replace(/[\p{C}<>]/gu, "").replace(/\s+/g, " ").trim() : "")].slice(0, DECK_NAME_LENGTH).join("").trim() || `Deck ${id}`;
export const planetsOf = (deck: string[]) => PLANET_IDS.filter((id) => deck.some((card) => CARDS[card].planet === id));

/** The same with every picture of the card: an alternate one counts like the first. */
export const copiesOf = (deck: string[], id: string) => deck.filter((other) => baseOf(other) === baseOf(id)).length;
/** Why this deck can't be played, in words for the player, or null when it can. */
export const whyNotDeck = (deck: string[], owned: Record<string, number>): string | null =>
  whyNotSave(deck, owned) ?? (deck.length < DECK_MIN ? `A deck needs ${DECK_MIN} cards` : null);
/** Why it can't even be saved. A deck with too few cards can, to go on with it later. */
export function whyNotSave(deck: string[], owned: Record<string, number>): string | null {
  if (deck.some((id) => isEnergy(CARDS[id]))) { return "Energy cards go in the energy deck"; }
  if (planetsOf(deck).length > 2) { return "A deck holds cards of two planets at most"; }
  for (const id of new Set(deck)) {
    const count = copiesIn(deck, id);
    if (copiesOf(deck, id) > COPIES) { return `A deck holds ${COPIES} copies of a card at most`; }
    if (count > (owned[id] ?? 0)) { return `You don't own that many of ${CARDS[id].name}, or another deck has it`; }
  }
  if (deck.length > DECK_MAX) { return `A deck holds ${DECK_MAX} cards at most`; }
  return null;
}

/** Why one more of this card can't go into an unfinished deck, or null when it can. */
export function whyNotAdd(deck: string[], id: string, owned: Record<string, number>): string | null {
  const planets = planetsOf(deck);
  const { planet } = CARDS[id];
  if (isEnergy(CARDS[id])) { return "Energy cards go in the energy deck"; }
  if (!owned[id]) { return "You don't have this card yet"; }
  if (copiesOf(deck, id) >= COPIES) { return `${COPIES} copies at most`; }
  if (copiesIn(deck, id) >= owned[id]) { return "You only have one of it"; }
  if (deck.length >= DECK_MAX) { return `The deck is full: ${DECK_MAX} cards`; }
  if (planet && planets.length === 2 && !planets.includes(planet)) { return `Two planets at most: ${planets.map((p) => PLANETS[p].name).join(" and ")} are in`; }
  return null;
}

/** The two planets this player has the most of, those of the deck first. */
export function mainPlanets(owned: Record<string, number>, deck: string[]): PlanetId[] {
  const count = (id: PlanetId) => all.reduce((sum, card) => sum + (card.planet === id ? owned[card.id] ?? 0 : 0), 0);
  const chosen = planetsOf(deck).slice(0, 2);
  return [...chosen, ...PLANET_IDS.filter((id) => !chosen.includes(id)).sort((a, b) => count(b) - count(a))].slice(0, 2);
}

const cheapFirst = (a: Card, b: Card) => RARITIES.indexOf(b.rarity) - RARITIES.indexOf(a.rarity);
const energyOf = (planet: PlanetId) => all.filter((card) => isEnergy(card) && card.planet === planet);

/** How many energy cards of each of its planets suit a deck: by the Power its cards cost, but at least 4 of each. */
function energySplit(deck: string[]): Map<PlanetId, number> {
  const planets = planetsOf(deck);
  if (planets.length < 2) { return new Map(planets.map((planet) => [planet, PLANET_PILE])); }
  // one more for each, so a deck with little Power stays near half and half
  const [a, b] = planets.map((planet) => deck.reduce((sum, id) => sum + (CARDS[id].recycle?.[planet] ?? 0) + (CARDS[id].action?.recycle?.[planet] ?? 0), 2));
  const first = Math.max(4, Math.min(PLANET_PILE - 4, Math.round((PLANET_PILE * a) / (a + b))));
  return new Map([[planets[0], first], [planets[1], PLANET_PILE - first]]);
}

/** The energy deck someone chose, made to go with this deck: only its colors, both of them, only cards they own, and filled up with the café's. */
export function fitEnergy(chosen: string[], deck: string[], owned: Record<string, number>): string[] {
  const split = energySplit(deck);
  const used: Record<string, number> = {};
  let energy = chosen.filter((id) => isCard(id) && isEnergy(CARDS[id]) && split.has(CARDS[id].planet)
    && (isLent(CARDS[id]) || (used[id] = (used[id] ?? 0) + 1) <= (owned[id] ?? 0))).slice(0, PLANET_PILE);
  const count = (planet: PlanetId) => energy.filter((id) => CARDS[id].planet === planet).length;
  // a color is new in the deck: make room for it
  if ([...split.keys()].some((planet) => count(planet) === 0)) {
    energy = [...split].flatMap(([planet, most]) => energy.filter((id) => CARDS[id].planet === planet).sort((a, b) => cheapFirst(CARDS[b], CARDS[a])).slice(0, most));
  }
  while (split.size > 0 && energy.length < PLANET_PILE) {
    const [[planet]] = [...split].sort((a, b) => b[1] - count(b[0]) - (a[1] - count(a[0])));
    energy.push(energyOf(planet).find(isLent).id);
  }
  return energy;
}

/** The energy deck that suits a deck best, with the rarest cards someone owns. */
export const autoEnergy = (deck: string[], owned: Record<string, number>): string[] =>
  [...energySplit(deck)].flatMap(([planet, most]) => energyOf(planet).sort((a, b) => cheapFirst(b, a))
    .flatMap((card) => Array<string>(isLent(card) ? PLANET_PILE : Math.min(PLANET_PILE, owned[card.id] ?? 0)).fill(card.id)).slice(0, most));

/**
 * Puts one more or one less of an energy card into an energy deck. It always stays full: another card makes room,
 * the plainest one of the same color if there is a plainer one. Returns why not, in words, when it can't.
 */
export function changeEnergy(energy: string[], id: string, by: 1 | -1, deck: string[], owned: Record<string, number>): string[] | string {
  const card = CARDS[id], planets = planetsOf(deck);
  const color = (other: string) => CARDS[other].planet;
  if (!planets.includes(card.planet)) { return planets.length ? `Your deck has no ${PLANETS[card.planet].name} cards` : "Build your deck first"; }
  const sorted = [...energy].sort((a, b) => cheapFirst(CARDS[a], CARDS[b]));
  const elsewhere = planets.find((planet) => planet !== card.planet);
  if (by > 0) {
    if (!isLent(card) && copiesIn(energy, id) >= (owned[id] ?? 0)) { return owned[id] ? "You don't have more of it" : "You don't have this card yet"; }
    const out = sorted.find((other) => color(other) === card.planet && cheapFirst(CARDS[other], card) < 0)
      ?? (energy.filter((other) => color(other) === elsewhere).length > 1 ? sorted.find((other) => color(other) === elsewhere) : undefined);
    if (!out) { return elsewhere ? `Your deck needs ${PLANETS[elsewhere].name} energy too` : "All of them are as rare already"; }
    return energy.with(energy.indexOf(out), id);
  }
  if (!energy.includes(id)) { return "It isn't in there"; }
  if (isLent(card) && !elsewhere) { return `An energy deck has ${PLANET_PILE} cards`; }
  if (isLent(card) && energy.filter((other) => color(other) === card.planet).length === 1) { return `Your deck needs ${PLANETS[card.planet].name} energy too`; }
  return energy.with(energy.indexOf(id), energyOf(isLent(card) ? elsewhere : card.planet).find(isLent).id);
}

/** How many cards up to each cost, Power included, make a deck that has something to play every turn, and how many of all may be Tricks or Gear. */
const CURVE: [cost: number, count: number][] = [[2, 4], [4, 7], [6, 5], [8, 5], [Infinity, 4]];
const SUPPORT = 6;

/** The first cards of a list that make a full deck with a good curve. */
function pickDeck(ids: string[]): string[] {
  const room = CURVE.map(([, count]) => count);
  let support = SUPPORT;
  const deck: string[] = [], rest: string[] = [];
  for (const id of ids) {
    const { type } = CARDS[id], size = CURVE.findIndex(([cost]) => totalCost(CARDS[id]) <= cost);
    if (room[size] > 0 && (type === "monster" || support > 0)) {
      deck.push(id);
      room[size]--;
      if (type !== "monster") { support--; }
    } else {
      rest.push(id);
    }
  }
  return [...deck, ...rest].slice(0, DECK_MAX);
}

/** A full deck of any cards of two planets, for bots and balance runs. The café's own monsters are only in it with "house". Super rares are only for who finds them. */
export function buildDeck(planets: PlanetId[], random: () => number, house = false): string[] {
  const pool = all.filter((card) => (house || !isHouse(card)) && !isEnergy(card) && card.rarity !== "super" && (!card.planet || planets.includes(card.planet))).flatMap((card) => [card.id, card.id]);
  for (let i = pool.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [pool[i], pool[j]] = [pool[j], pool[i]];
  }
  return pickDeck(pool);
}

const RARITIES: Rarity[] = ["super", "rare", "uncommon", "common"];

/** A good deck of two planets from the cards someone owns, the rarest first, filled up with café monsters where it's short. */
export function autoDeck(owned: Record<string, number>, planets: PlanetId[]): string[] {
  const usable = all.filter((card) => !isEnergy(card) && (!card.planet || planets.includes(card.planet))).sort((a, b) => RARITIES.indexOf(a.rarity) - RARITIES.indexOf(b.rarity) || a.cost - b.cost);
  // an alternate picture takes the place of the first one
  const alternates = (card: Card) => usable.reduce((sum, other) => sum + (other.altOf === card.id ? owned[other.id] ?? 0 : 0), 0);
  const have = (card: Card) => Math.min(Math.max(0, COPIES - alternates(card)), owned[card.id] ?? 0);
  const own = usable.filter((card) => !isHouse(card) && have(card) > 0);
  const [monsters, support] = [own.filter((card) => card.type === "monster"), own.filter((card) => card.type !== "monster")];
  const deck = pickDeck([
    ...support.slice(0, 7).map((card) => card.id), ...monsters.flatMap((card) => Array<string>(have(card)).fill(card.id)),
    // more Tricks and Gear only if there's room
    ...support.slice(7).map((card) => card.id), ...support.filter((card) => have(card) > 1).map((card) => card.id),
  ]);
  for (const card of usable.filter(isHouse)) {
    while (deck.length < DECK_MIN && copiesIn(deck, card.id) < have(card)) { deck.push(card.id); }
  }
  return deck;
}

/** One card from a booster. `coins` is only in boosters saved by older versions, which turned third copies into coins. */
export interface Pull { card: string; coins?: number; copy?: Copy; }
/** The boosters the cashier sells: one per planet, and the one with energy cards. */
export type BoosterKind = PlanetId | "energy";
export interface Booster { id: string; planet: BoosterKind; pulls: Pull[]; }
export const boosterPrice = (kind: BoosterKind) => (kind === "energy" ? ENERGY_BOOSTER_PRICE : BOOSTER_PRICE);
/** Stamp cards give planet boosters, so an energy booster always costs coins. */
export const isFree = (kind: BoosterKind, profile: Profile) => kind !== "energy" && profile.packs > 0;

/** What a planet's booster can hold. The café's rare and super rare are in all of them. */
export const boosterPool = (planet: PlanetId, rarity: Rarity) =>
  all.filter((card) => card.rarity === rarity && !isEnergy(card) && (card.planet === planet || (!card.planet && !isHouse(card))));

/** Opens a booster: adds its cards to the profile, rarest last. Any card of the planet can come up again, but missing ones are likelier. */
export function openBooster(planet: PlanetId, profile: Pick<Profile, "cards" | "copies">, random: () => number): Pull[] {
  const weight = (card: Card) => ((profile.cards[card.id] ?? 0) < COPIES ? MISSING_WEIGHT : 1) * (isEnergy(card) ? ENERGY_WEIGHT : 1);
  let charged = false;
  return BOOSTER.map((slot) => {
    const rarity = slot === "rare" && random() < SUPER_CHANCE ? "super" : slot;
    const pool = [...(charged ? [] : energyOf(planet).filter((card) => card.rarity === rarity)), ...boosterPool(planet, rarity)];
    let roll = random() * pool.reduce((sum, card) => sum + weight(card), 0);
    const { id } = pool.find((card) => (roll -= weight(card)) < 0) ?? pool.at(-1);
    charged ||= isEnergy(CARDS[id]);
    const copy = newCopy(random);
    addCopy(profile, id, copy);
    return { card: id, copy };
  });
}

/** Opens an energy booster: adds its cards to the profile, rarest last. Each is from any planet. */
export function openEnergyBooster(profile: Pick<Profile, "cards" | "copies">, random: () => number): Pull[] {
  const upgrade = (slot: "common" | "uncommon"): Rarity => {
    let roll = random();
    return ENERGY_UPGRADES[slot].find(([, chance]) => (roll -= chance) < 0)?.[0] ?? slot;
  };
  const rarities: Rarity[] = ["common", upgrade("common"), upgrade("uncommon")];
  return rarities.sort((a, b) => RARITIES.indexOf(b) - RARITIES.indexOf(a)).map((rarity) => {
    const pool = all.filter((card) => isEnergy(card) && card.rarity === rarity);
    const { id } = pool[Math.floor(random() * pool.length)];
    const copy = newCopy(random);
    addCopy(profile, id, copy);
    return { card: id, copy };
  });
}

/** What a finished match gave. */
export interface Reward { coins: number; firstWin: number; stamps: number; booster: boolean; }

/** Pays for a finished match. `today` is the date in UTC. */
export function payMatch(profile: Profile, won: boolean, bot: boolean, today: string): Reward {
  const coins = won ? (bot ? COINS.botWin : COINS.win) : bot ? COINS.botLoss : COINS.loss;
  const firstWin = won && profile.lastWin !== today ? COINS.firstWin : 0;
  if (firstWin) { profile.lastWin = today; }
  profile.coins += coins + firstWin;
  profile.stamps++;
  const booster = profile.stamps >= STAMPS;
  if (booster) { profile.stamps = 0; profile.packs++; }
  return { coins, firstWin, stamps: booster ? STAMPS : profile.stamps, booster };
}
