import { isCard, sellable, type Profile } from "./collection.js";
import { newId, WEAR_LOOKS, type Copy } from "./grading.js";

/** Trading cards between two guests of the café. What a trade changes is saved by `swapCards` in `src/profiles.ts`. */

/** The most cards each side can put in one trade. */
export const TRADE_MAX = 6;
/** How long a guest can answer when they're asked to trade. */
export const TRADE_ASK_SECONDS = 20;
/** How long someone who said no is left alone by who asked. */
export const TRADE_NO_SECONDS = 30;
/** After any change nobody can agree for this long, so a card can't be swapped for another at the last moment. */
export const TRADE_PAUSE_MS = 1200;

/** One copy of a card, as its owner offers it. */
export interface Offered { card: string; id: number; }
/** The same as both sides see it. For the other side `id` only says how it's worn. */
export interface TradeCard { card: string; copy: Copy; }
/** What one of the two sees of their trade. `ready` is who agreed, themselves first. */
export interface TradeView {
  /** The other guest. */
  guest: string;
  name: string;
  /** Goes up with every change. Agreeing names it, so it's always about what was on the screen. */
  rev: number;
  mine: TradeCard[];
  theirs: TradeCard[];
  ready: [boolean, boolean];
  /** Something to tell them. */
  note?: string;
}
/** How it ended: with what changed hands, or why it didn't happen. */
export type TradeEnd = { got: TradeCard[]; gave: TradeCard[] } | { reason: string };

/** What a client says it offers, or null when that's nonsense. */
export function readOffer(data: unknown): Offered[] | null {
  if (!Array.isArray(data) || data.length > TRADE_MAX) { return null; }
  const offer = data.map((item) => ({ card: item?.card, id: item?.id }));
  if (!offer.every(({ card, id }) => isCard(card) && Number.isInteger(id))) { return null; }
  return new Set(offer.map(({ card, id }) => `${card}/${id}`)).size === offer.length ? offer : null;
}

/** The part of an offer its owner can really give away: copies they have, and not the ones their decks need. */
export function givable(profile: Profile, offer: Offered[]): TradeCard[] {
  const given: Record<string, Copy[]> = {};
  return offer.flatMap(({ card, id }) => {
    const copies = given[card] ??= [];
    const copy = isCard(card) && profile.copies[card]?.find((other) => other.id === id);
    if (!copy || copies.includes(copy) || copies.length >= sellable(profile, card)) { return []; }
    copies.push(copy);
    return [{ card, copy }];
  });
}

/** A copy for its new owner. It looks the same, and only gets another id when they have one with that id already. */
export function handOver(copy: Copy, owned: Copy[] | undefined, random: () => number): Copy {
  let { id } = copy;
  while (owned?.some((other) => other.id === id)) { id = Math.floor(newId(random) / WEAR_LOOKS) * WEAR_LOOKS + (copy.id % WEAR_LOOKS); }
  return { ...copy, id };
}
