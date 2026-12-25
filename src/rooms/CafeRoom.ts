import { Room, type Client, type Delayed } from "colyseus";
import { CafeState, ChainState, MonsterState, MoonState, PlayState, SideState, type Phase } from "./schema/CafeState.js";
import { nextAction } from "../shared/bot.js";
import { discordName, loadProfile, updateProfile } from "../profiles.js";
import { CARDS, PLANET_IDS, type PlanetId } from "../shared/cards.js";
import { MIN_ACTIONS, autoEnergy, buildDeck, deckLooks, deckToPlay, finishStep, payMatch, planetsOf, starterDeck } from "../shared/collection.js";
import { BOT_WAIT_SECONDS, CHOOSE_SECONDS, FINISHER_SECONDS, MOONS, RECONNECT_SECONDS, SHOWDOWN_SECONDS, SPECTATORS, TURN_SECONDS } from "../shared/constants.js";
import { BOT_NAME, GUEST_NAMES, isNameOf, uniqueName } from "../shared/lobby.js";
import {
  act, activeSeat, clash, createMatch, finishTurn, mayRespond, startTurn, whyNot,
  type Action, type ChainItem, type GameEvent, type Match,
} from "../shared/rules.js";

/** A showdown never leaves less than this to finish the turn. */
const MIN_SECONDS_AFTER = 10;

function shuffle<T>(items: T[]): T[] {
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}

/** Fills whatever wasn't picked, or wasn't valid, with random planets. */
function choosePlanets(picked: unknown): PlanetId[] {
  const valid = PLANET_IDS.filter((id) => Array.isArray(picked) && picked.includes(id));
  return [...valid, ...shuffle(PLANET_IDS.filter((id) => !valid.includes(id)))].slice(0, 2);
}

const isId = (value: unknown): value is number => Number.isInteger(value);

/** Copies only the known fields of an action, or returns null when it isn't one. */
function readAction(data: any): Action | null {
  if (data?.type === "move" && isId(data.monster) && isId(data.to)) {
    return { type: "move", monster: data.monster, to: data.to };
  }
  if (data?.type === "pass") { return { type: "pass" }; }
  if (data?.type === "pick" && isId(data.card)) { return { type: "pick", card: data.card }; }
  if (data?.type === "activate" && isId(data.monster)) {
    return { type: "activate", monster: data.monster, gear: data.gear === true, target: isId(data.target) ? data.target : undefined };
  }
  if (data?.type === "play" && isId(data.card)) {
    return {
      type: "play", card: data.card,
      monster: isId(data.monster) ? data.monster : undefined,
      moon: isId(data.moon) ? data.moon : undefined,
    };
  }
  return null;
}

/**
 * One match. Whoever is in the room without a seat is a spectator: they get the same patches as the players,
 * which are encoded once for everyone. That only works while no field of the state uses `.view()`.
 */
export class CafeRoom extends Room<{ state: CafeState }> {
  /** Goes up once the match starts, so spectators can't take a player's place. */
  maxClients = 2;
  maxMessagesPerSecond = 30;
  /** Seconds to connect after getting a seat. A slow computer needs 10 or more. */
  seatReservationTimeout = 30;
  state = new CafeState();

  /** Multiplies every pause between steps. Tests lower it. */
  pace = 1;

  match: Match | null = null;
  /** Session id per seat, "" for a free seat or a bot. */
  private seats = ["", ""];
  /** Whose profile each seat plays with and earns for. "" for a bot. Never in the state: it works like a password. */
  protected players = ["", ""];
  /** The id of the deck each picked at the table, or 0. Nobody else is told. */
  private picked = [0, 0];
  /** Who chose to wait for a player, or -1. */
  private patientSeat = -1;
  /** Counts down until the match of two players starts. */
  private countdown: Delayed | null = null;
  protected decks: string[][] = [[], []];
  /** The energy deck that goes with each. */
  private energies: string[][] = [[], []];
  /** The conditions of the cards in each deck. Borrowed and bots' cards have none, so they look new. */
  private looks: Record<string, string[]>[] = [{}, {}];
  /** Cards and moves made in this match, per seat. */
  private actions = [0, 0];
  /** This match began with a bot, so it pays less. */
  private againstBot = false;
  /** The bot's next action, or an automatic pass. */
  private nextStep: Delayed | null = null;
  /** What was left of the turn when a showdown stopped its clock. */
  private turnSeconds = 0;
  private first = Math.random() < 0.5 ? 0 : 1;

  messages = {
    /** Sent once the client listens to messages, so it can't miss its first hand. */
    ready: (client: Client) => { this.sendDeck(client); this.sendHand(client); },
    act: (client: Client, data: unknown) => {
      const action = readAction(data);
      const seat = this.seats.indexOf(client.sessionId);
      if (!action || !this.canAct(seat)) { return; }
      const reason = whyNot(this.match, seat, action);
      if (reason) { return client.send("refused", reason); }
      if (action.type !== "pass") { this.actions[seat]++; }
      this.perform(seat, action);
    },
    endTurn: (client: Client) => {
      if (this.canAct(this.seats.indexOf(client.sessionId)) && !this.match.showdown) { this.resolveTurn(); }
    },
    /** While waiting for an opponent: `bot: false` keeps bots away until a player comes, `bot: true` asks one over right now. */
    wait: (client: Client, data: any) => {
      if (this.state.phase !== "waiting" || !this.seats.includes(client.sessionId) || typeof data?.bot !== "boolean") { return; }
      this.state.patient = !data.bot;
      this.patientSeat = this.seats.indexOf(client.sessionId);
      if (data.bot) { this.callBot(); }
    },
    /** Which of their decks to play with, as often as they like until the match starts. */
    pickDeck: (client: Client, data: any) => {
      const seat = this.seats.indexOf(client.sessionId);
      if (seat !== -1 && Number.isInteger(data?.id) && (this.state.phase === "waiting" || this.state.phase === "choosing")) { this.picked[seat] = data.id; }
    },
    rematch: (client: Client) => {
      const side = this.state.sides[this.seats.indexOf(client.sessionId)];
      if (this.state.phase !== "over" || !side) { return; }
      side.rematch = true;
      this.tryRematch();
    },
  };

  onCreate() {
    for (let i = 0; i < 2; i++) { this.state.sides.push(new SideState()); }
    for (let i = 0; i < MOONS; i++) { this.state.moons.push(new MoonState()); }
    this.state.seconds = BOT_WAIT_SECONDS;
    this.clock.setInterval(() => this.everySecond(), 1000);
  }

  onJoin(client: Client, options: any) {
    if (options?.spectate && this.match) { return; }
    const seat = this.seats.indexOf("");
    this.seats[seat] = client.sessionId;
    this.players[seat] = typeof options?.player === "string" ? options.player : "";
    const side = this.state.sides[seat];
    const taken = this.state.sides[1 - seat].name;
    const names = GUEST_NAMES.filter((name) => name !== taken);
    const own = discordName(this.players[seat]);
    // anyone can ask for a dessert, but a Discord name only for its owner
    const allowed = names.includes(options?.name) || (own && typeof options?.name === "string" && options.name !== taken && isNameOf(own, options.name));
    side.name = allowed ? options.name : own ? uniqueName(own, [taken]) : shuffle(names)[0];
    side.bot = false;
    side.connected = true;
    side.planets.clear();
    side.planets.push(...choosePlanets(options?.planets));
    if (!this.seats.includes("")) { this.chooseDecks(); }
  }

  /** Both players are there: a moment to switch decks, then the match starts. */
  private chooseDecks() {
    this.state.phase = "choosing";
    this.state.seconds = CHOOSE_SECONDS;
    this.countdown = this.clock.setInterval(() => { if (--this.state.seconds === 0) { this.startMatch(); } }, 1000 * this.pace);
  }

  onDrop(client: Client) {
    // Before and after a match there's nothing to come back to: free the seat at once.
    if (["waiting", "choosing", "over"].includes(this.state.phase)) { return; }
    const seat = this.seats.indexOf(client.sessionId);
    if (seat !== -1) { this.state.sides[seat].connected = false; }
    this.allowReconnection(client, RECONNECT_SECONDS).catch(() => {});
  }

  onReconnect(client: Client) {
    const seat = this.seats.indexOf(client.sessionId);
    if (seat === -1) { return; }
    this.state.sides[seat].connected = true;
    this.sendHand(client);
  }

  onLeave(client: Client) {
    const seat = this.seats.indexOf(client.sessionId);
    if (seat === -1) { return; }
    this.seats[seat] = "";
    this.players[seat] = "";
    this.picked[seat] = 0;
    if (this.state.phase === "waiting" || this.state.phase === "choosing") {
      this.countdown?.clear();
      if (this.state.phase === "choosing") { this.state.phase = "waiting"; this.state.seconds = BOT_WAIT_SECONDS; }
      this.state.sides[seat].name = "";
      if (this.patientSeat === seat) { this.state.patient = false; }
    } else {
      this.seatBot(seat);
      if (this.state.phase === "over") { this.tryRematch(); }
      if (this.state.phase === "playing" && activeSeat(this.match) === seat) { this.schedule(); }
    }
    // no bots playing each other for whoever still watches
    if (this.clients.length > 0 && !this.seats.some(Boolean)) { this.disconnect(); }
  }

  /** Where a player sits in this match, or -1. */
  seatOf(player: string) { return this.players.indexOf(player); }

  /** Whether turns and showdowns run out of time, and the game passes for who has nothing to respond with. */
  protected timed = true;

  private canAct(seat: number) {
    return this.match !== null && seat !== -1 && this.state.phase === "playing" && activeSeat(this.match) === seat;
  }

  protected seatBot(seat: number) {
    const side = this.state.sides[seat];
    side.name = BOT_NAME;
    side.bot = true;
    side.connected = true;
    if (side.planets.length === 0) { side.planets.push(...choosePlanets(null)); }
  }

  /** Nobody came: a bot takes the free seat, and the match starts. */
  private callBot() {
    this.seatBot(this.seats.indexOf(""));
    this.startMatch();
  }

  private everySecond() {
    const { state } = this;
    if (state.phase === "waiting" && this.clients.length === 1) {
      if (state.patient) { return; }
      if (state.seconds > 0) { state.seconds--; }
      if (state.seconds === 0) { this.callBot(); }
    } else if (state.phase === "playing" && this.timed) {
      if (state.seconds > 0) { state.seconds--; }
      if (state.seconds > 0) { return; }
      if (this.match.showdown) { this.perform(activeSeat(this.match), { type: "pass" }); } else { this.resolveTurn(); }
    }
  }

  protected startMatch() {
    this.countdown?.clear();
    this.lock();
    this.maxClients = 2 + SPECTATORS;
    for (const side of this.state.sides) { side.rematch = false; }
    this.againstBot = this.state.sides.some((side) => side.bot);
    this.actions = [0, 0];
    this.state.plays.clear();
    this.match = this.deal();
    this.match.sides.forEach(({ planets, energies }, seat) => {
      const side = this.state.sides[seat];
      side.planets.clear();
      side.planets.push(...planets);
      side.energies.clear();
      side.energies.push(...energies);
    });
    for (const client of this.clients) { this.sendDeck(client); }
    this.beginTurn();
  }

  /** A new match with both players' decks. */
  protected deal(): Match {
    this.seats.forEach((_, seat) => { [this.decks[seat], this.energies[seat], this.looks[seat]] = this.personalDecks(seat); });
    this.state.sides.forEach((side, seat) => {
      if (side.bot) {
        // a new player's starter deck meets another one, a real collection meets the best cards
        const strong = this.decks[1 - seat].filter((id) => ["rare", "super"].includes(CARDS[id].rarity)).length > 2;
        const planets = choosePlanets([...side.planets]);
        this.decks[seat] = strong ? buildDeck(planets, Math.random) : starterDeck(planets);
        this.energies[seat] = autoEnergy(this.decks[seat], {});
      }
    });
    const planets = this.decks.map((deck) => { const [one, two = one] = planetsOf(deck); return [one, two]; });
    return createMatch(planets, this.decks.map((deck) => shuffle([...deck])), this.first, this.energies.map((cards) => shuffle([...cards])),
      this.looks.map((looks) => Object.fromEntries(Object.entries(looks).map(([card, copies]) => [card, shuffle([...copies])]))), this.match?.nextId);
  }

  /** Whether it's over without a winner, as a turn ends. Only lessons can be missed. */
  protected isMissed() { return false; }

  /** What a bot does next, or null to end its turn. */
  protected think(seat: number): Action | null { return nextAction(this.match, seat); }

  /** The deck a player picked or played last, its energy deck and how its cards look, or borrowed ones when they have none. */
  private personalDecks(seat: number): [deck: string[], energy: string[], looks: Record<string, string[]>] {
    if (this.players[seat]) {
      const profile = loadProfile(this.players[seat]), deck = deckToPlay(profile, this.picked[seat]);
      if (deck) {
        if (profile.current !== deck.id) { updateProfile(this.players[seat], (saved) => { saved.current = deck.id; }); }
        return [deck.cards, deck.energy, deckLooks(profile, deck.cards)];
      }
    }
    const deck = starterDeck(choosePlanets([...this.state.sides[seat].planets]));
    return [deck, autoEnergy(deck, {}), {}];
  }

  /** Coins and a stamp for who stayed until the end and took part. */
  protected pay() {
    // two windows of the same player
    if (this.players[0] === this.players[1]) { return; }
    this.players.forEach((player, seat) => {
      if (!player || this.actions[seat] < MIN_ACTIONS) { return; }
      const today = new Date().toISOString().slice(0, 10);
      const reward = updateProfile(player, (profile) => { finishStep(profile, "match"); return payMatch(profile, this.match.winner === seat, this.againstBot, today); });
      this.clients.getById(this.seats[seat])?.send("reward", { reward, profile: loadProfile(player) });
    });
  }

  private tryRematch() {
    const { sides } = this.state;
    if (sides.every((side) => side.bot || side.rematch) && sides.some((side) => side.rematch)) {
      this.first = 1 - this.first;
      this.startMatch();
    }
  }

  private beginTurn() {
    const events = startTurn(this.match);
    this.state.phase = "playing";
    this.state.seconds = TURN_SECONDS;
    this.publish(events);
    this.schedule();
  }

  /** Applies an allowed action, then moves the match along: into, through or out of a showdown. */
  private perform(seat: number, action: Action) {
    const { match, state } = this;
    if (!match.showdown) { this.turnSeconds = state.seconds; }
    const before = match.showdown;
    this.publish(act(match, seat, action));
    if (match.showdown?.done) { return this.resolveClash(); }
    if (match.showdown) { state.seconds = SHOWDOWN_SECONDS; } else if (before) { this.resumeTurn(); }
    this.schedule();
  }

  private resumeTurn() {
    this.state.seconds = Math.max(this.turnSeconds, MIN_SECONDS_AFTER);
  }

  /** Lets a bot act, or passes for a player who, as everyone can see, has nothing to respond with. */
  private schedule() {
    this.nextStep?.clear();
    const { match, state } = this;
    const seat = activeSeat(match);
    if (state.sides[seat].bot) {
      this.nextStep = this.wait(1300, () => {
        const action = this.think(seat);
        if (action) { this.perform(seat, action); } else { this.resolveTurn(); }
      });
    } else if (this.timed && match.showdown && !mayRespond(match)) {
      this.nextStep = this.wait(1000, () => this.perform(seat, { type: "pass" }));
    }
  }

  private wait(ms: number, next: () => void) {
    return this.clock.setTimeout(next, ms * this.pace);
  }

  /** Both passed: the clash, with pauses so players can follow it. Then the turn goes on. */
  private resolveClash() {
    this.nextStep?.clear();
    this.state.phase = "resolving";
    const { moon } = this.match.showdown;
    this.wait(400, () => {
      this.broadcast("events", [{ type: "clash", moon }] satisfies GameEvent[]);
      this.wait(500, () => {
        this.publish(clash(this.match, moon));
        this.wait(900, () => {
          this.state.phase = "playing";
          this.resumeTurn();
          this.schedule();
        });
      });
    });
  }

  private resolveTurn() {
    this.nextStep?.clear();
    const events = finishTurn(this.match);
    const won = this.match.winner !== -1, missed = !won && this.isMissed();
    this.state.phase = won ? "finisher" : "resolving";
    this.publish(events);
    if (missed) {
      this.wait(1200, () => { this.state.phase = "over"; });
    } else if (won) {
      this.pay();
      this.wait(FINISHER_SECONDS * 1000, () => { this.state.phase = "over"; });
    } else {
      this.wait(events.length > 0 ? 900 : 200, () => this.beginTurn());
    }
  }

  /** In order, so it doesn't tell what comes next. */
  private sendDeck(client: Client) {
    const seat = this.seats.indexOf(client.sessionId);
    if (seat !== -1 && this.match) { client.send("deck", [...this.decks[seat]].sort()); }
  }

  private sendHand(client: Client) {
    const seat = this.seats.indexOf(client.sessionId);
    if (seat === -1) { return; }
    const side = this.match?.sides[seat];
    client.send("hand", { seat, cards: side?.hand ?? [], looking: side?.looking ?? [] });
  }

  /** Writes down what was played. The state still has the monsters from before, also those it destroyed. */
  private log(events: GameEvent[]) {
    const { plays, monsters } = this.state;
    for (const event of events) {
      if (event.type === "play" || event.type === "activate") {
        const { type, seat, card, look = "" } = event, target = type === "play" ? event.monster : event.target;
        plays.push(new PlayState({ seat, card, look, round: this.match.round, action: type === "activate", onto: monsters.get(String(target))?.card ?? "" }));
      } else if (event.type === "resolve" && event.fizzled) {
        const play = [...plays].reverse().find(({ seat, card, lost }) => seat === event.seat && card === event.card && !lost);
        if (play) { play.lost = true; }
      }
    }
  }

  /** Copies the match into the synchronized state, and tells clients what happened. */
  private publish(events: GameEvent[]) {
    const { match, state } = this;
    this.log(events);
    state.round = match.round;
    state.turn = match.turn;
    state.first = match.first;
    state.sudden = match.sudden;
    state.winner = match.winner;
    state.winMoon = match.winMoon;
    state.cast = match.cast;
    match.sides.forEach((side, seat) => {
      const { energy, score, lost, spent, tricks, brewed, echo } = side;
      const pile = [...side.pile].sort((a, b) => a - b);
      const shown = state.sides[seat].pile;
      if (shown.join() !== pile.join()) { shown.clear(); shown.push(...pile); }
      Object.assign(state.sides[seat], { energy, score, lost, spent, tricks, brewed, echo, hand: side.hand.length, deck: side.deck.length });
    });
    match.moons.forEach((moon, i) => Object.assign(state.moons[i], moon));
    const alive = new Set(match.monsters.map((m) => String(m.id)));
    for (const id of [...state.monsters.keys()]) {
      if (!alive.has(id)) { state.monsters.delete(id); }
    }
    for (const m of match.monsters) {
      const id = String(m.id);
      const known = state.monsters.get(id);
      if (known) { Object.assign(known, m); } else { state.monsters.set(id, new MonsterState(m)); }
    }
    const { chain, ...showdown } = match.showdown ?? { moon: -1, opening: false, done: false, chain: [] as ChainItem[] };
    Object.assign(state.showdown, showdown);
    // Tricks and Actions are only ever added to and taken from the end
    while (state.showdown.chain.length > chain.length) { state.showdown.chain.pop(); }
    for (const { id, seat, card, monster = -1, moon = -1, source, look = "" } of chain.slice(state.showdown.chain.length)) {
      state.showdown.chain.push(new ChainState({ id, seat, card, monster, moon, source, look }));
    }
    if (events.length > 0) { this.broadcast("events", events); }
    for (const client of this.clients) { this.sendHand(client); }
  }
}

export type { Phase };
