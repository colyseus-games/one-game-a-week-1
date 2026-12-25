import { loadProfile, swapCards } from "./profiles.js";
import { TRADE_ASK_SECONDS, TRADE_NO_SECONDS, TRADE_PAUSE_MS, givable, readOffer, type Offered, type TradeCard, type TradeEnd, type TradeView } from "./shared/trading.js";
import { WEAR_LOOKS } from "./shared/grading.js";

/** What trades need from the café floor they're on. Guests are named by their session. */
export interface Floor {
  /** Whose profile a guest has, or undefined when they left. */
  player: (guest: string) => string | undefined;
  name: (guest: string) => string;
  /** Whether a guest walks around, so they can be asked. */
  free: (guest: string) => boolean;
  send: (guest: string, type: string, data: unknown) => void;
  /** Shows everyone on the floor who trades. */
  show: (guest: string, trading: boolean) => void;
  /** Tells a guest what they have now. */
  refresh: (guest: string) => void;
}

interface Side { guest: string; player: string; offer: Offered[]; ready: boolean; }
interface Trade { sides: [Side, Side]; rev: number; changedAt: number; }

/**
 * The trades of one floor. Nothing here owns a card: it only holds what each side says it offers. The cards stay in
 * their owner's profile until `swapCards` moves them all at once, so a trade that ends in any other way changes nothing.
 */
export class Trades {
  /** Who each guest asked last, and until when they can answer. */
  private asks = new Map<string, { to: string; until: number }>();
  /** Until when someone who said no can't be asked again, by who asked and who that was. */
  private refused = new Map<string, number>();
  private trades = new Map<string, Trade>();

  constructor(private floor: Floor) {}

  /** Asks another guest to trade. When they asked first, this is a yes. */
  ask(from: string, to: unknown, now: number) {
    const { floor } = this;
    if (typeof to !== "string" || from === to || !floor.free(from) || this.trades.has(from)) { return; }
    const no = (reason: string) => floor.send(from, "tradeRefused", { guest: to, reason });
    if (!floor.player(to)) { return no("They just left"); }
    if (!floor.free(to) || this.trades.has(to)) { return no(`${floor.name(to)} is busy right now`); }
    if (floor.player(from) === floor.player(to)) { return no("That's you, in another window"); }
    for (const guest of [from, to]) {
      const why = this.whyNot(floor.player(guest));
      if (why) { return no(guest === from ? `${why} first` : `${floor.name(to)} can't trade yet`); }
    }
    const theirs = this.asks.get(to);
    if (theirs?.to === from && theirs.until > now) { this.start(from, to, now); return; }
    if ((this.refused.get(`${from} ${to}`) ?? 0) > now) { return no(`${floor.name(to)} doesn't want to trade now`); }
    const mine = this.asks.get(from);
    if (mine && mine.until > now) {
      if (mine.to === to) { return; }
      floor.send(mine.to, "tradeAskOver", { guest: from });
    }
    this.asks.set(from, { to, until: now + TRADE_ASK_SECONDS * 1000 });
    floor.send(to, "tradeAsk", { guest: from, name: floor.name(from) });
  }

  /** The answer to someone who asked. */
  answer(guest: string, to: unknown, yes: boolean, now: number) {
    if (typeof to !== "string") { return; }
    const ask = this.asks.get(to);
    if (ask?.to !== guest || ask.until <= now) {
      if (yes) { this.floor.send(guest, "tradeRefused", { guest: to, reason: "That was too long ago. Ask them yourself" }); }
      return;
    }
    if (yes) { this.ask(guest, to, now); return; }
    this.asks.delete(to);
    this.refused.set(`${to} ${guest}`, now + TRADE_NO_SECONDS * 1000);
    this.floor.send(to, "tradeRefused", { guest, reason: `${this.floor.name(guest)} doesn't want to trade now` });
  }

  /** Puts these cards in, in place of the ones before. Then both have to agree again. */
  offer(guest: string, data: unknown, now: number) {
    const trade = this.trades.get(guest), offer = readOffer(data);
    if (!trade || !offer) { return; }
    const [mine] = this.sidesFor(trade, guest);
    mine.offer = this.real(mine, offer);
    this.changed(trade, now);
    this.tell(trade, mine.offer.length < offer.length ? { [guest]: "Cards in your deck stay with you" } : {});
  }

  /** Agrees to what's there at `rev`, or takes that back. With both agreed the cards change hands. */
  ready(guest: string, data: any, now: number) {
    const trade = this.trades.get(guest);
    if (!trade) { return; }
    const [mine, theirs] = this.sidesFor(trade, guest);
    const yes = data?.ready === true;
    // agreeing to something that changed in the meantime doesn't count
    const counts = !yes || (data.rev === trade.rev && now - trade.changedAt >= TRADE_PAUSE_MS && mine.offer.length + theirs.offer.length > 0);
    if (counts) { mine.ready = yes; }
    if (mine.ready && theirs.ready) { this.swap(trade, now); } else { this.tell(trade); }
  }

  /** Ends a guest's trade, and forgets who they asked and who asked them. */
  leave(guest: string, reason = "The trade was called off") {
    for (const [from, { to }] of this.asks) {
      if (from !== guest && to !== guest) { continue; }
      this.asks.delete(from);
      if (from === guest) { this.floor.send(to, "tradeAskOver", { guest }); } else { this.floor.send(from, "tradeRefused", { guest, reason: `${this.floor.name(guest)} is busy right now` }); }
    }
    const trade = this.trades.get(guest);
    if (trade) { this.end(trade, () => ({ reason })); }
  }

  /** Someone is gone for good. */
  forget(guest: string, reason: string) {
    this.leave(guest, reason);
    for (const pair of this.refused.keys()) { if (pair.split(" ").includes(guest)) { this.refused.delete(pair); } }
  }

  private whyNot(player: string): string | null {
    const { starter, unopened } = loadProfile(player);
    return !starter ? "Take your free starter deck" : unopened ? "Open your booster" : null;
  }

  private start(a: string, b: string, now: number) {
    const side = (guest: string): Side => ({ guest, player: this.floor.player(guest), offer: [], ready: false });
    // whoever else waits for one of them hears that they're busy
    this.asks.delete(a);
    this.asks.delete(b);
    this.leave(a);
    this.leave(b);
    const trade: Trade = { sides: [side(a), side(b)], rev: 1, changedAt: now };
    for (const guest of [a, b]) { this.trades.set(guest, trade); this.floor.show(guest, true); }
    this.tell(trade);
  }

  private sidesFor({ sides }: Trade, guest: string): [Side, Side] {
    return sides[0].guest === guest ? sides : [sides[1], sides[0]];
  }

  /** What of an offer they really have to give. */
  private real({ player }: Side, offer: Offered[]): Offered[] {
    return givable(loadProfile(player), offer).map(({ card, copy }) => ({ card, id: copy.id }));
  }

  private changed(trade: Trade, now: number) {
    trade.rev++;
    trade.changedAt = now;
    for (const side of trade.sides) { side.ready = false; }
  }

  private swap(trade: Trade, now: number) {
    const [a, b] = trade.sides;
    // who someone is can only change by ending the trade, but cards are at stake
    const same = trade.sides.every(({ guest, player }) => this.floor.player(guest) === player);
    const got = same && swapCards([{ player: a.player, gives: a.offer }, { player: b.player, gives: b.offer }]);
    if (!got) {
      // sold or put in a deck meanwhile, in another window
      for (const side of trade.sides) { side.offer = this.real(side, side.offer); }
      this.changed(trade, now);
      this.tell(trade, Object.fromEntries(trade.sides.map(({ guest }) => [guest, "A card isn't there anymore. Look again"])));
      return;
    }
    for (const { guest } of trade.sides) { this.floor.refresh(guest); }
    this.end(trade, ({ guest }) => (guest === a.guest ? { got: got[0], gave: got[1] } : { got: got[1], gave: got[0] }));
  }

  private end(trade: Trade, how: (side: Side) => TradeEnd) {
    for (const side of trade.sides) { this.trades.delete(side.guest); }
    for (const side of trade.sides) {
      this.floor.show(side.guest, false);
      this.floor.send(side.guest, "tradeEnd", how(side));
    }
  }

  /** Shows both what's on the table now. */
  private tell(trade: Trade, notes: Record<string, string> = {}) {
    const [a, b] = trade.sides.map(({ player, offer }) => givable(loadProfile(player), offer));
    const hide = (cards: TradeCard[]) => cards.map(({ card, copy }) => ({ card, copy: { ...copy, id: copy.id % WEAR_LOOKS } }));
    trade.sides.forEach(({ guest }, i) => {
      const other = trade.sides[1 - i];
      const view: TradeView = {
        guest: other.guest, name: this.floor.name(other.guest), rev: trade.rev, mine: i ? b : a, theirs: hide(i ? a : b),
        ready: [trade.sides[i].ready, other.ready], note: notes[guest],
      };
      this.floor.send(guest, "trade", view);
    });
  }
}
