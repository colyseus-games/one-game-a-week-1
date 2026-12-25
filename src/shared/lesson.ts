import { CARDS } from "./cards.js";
import { HOLD_CAP, WIN_SCORE } from "./constants.js";
import { starterDeck } from "./collection.js";
import {
  DOCK, activeSeat, at, createMatch, other, powerOf, totalPower, whyNot, type Action, type HandCard, type Match, type Monster,
} from "./rules.js";

/**
 * The lesson at the tutorial table: the last turns of a match against Barista Bot, who explains them. The cards are always
 * the same, and three turns are enough to win. Nothing is forced: whatever the player does, `lessonHint` says what makes sense next.
 */
const RAY = "vitrix-m2", SOIL = "mosshara-t2";
/** What the player draws, first card first. The rest of the starter deck comes after it, without other Tricks. */
const DRAWS = ["cindra-m1", "cafe-m2", SOIL, "cafe-m5", "cafe-m3", "mosshara-m1"];
const LESSON_SCORES = [5, 4];

/** The player sits on seat 0 and begins, the bot has seat 1 and already holds the right moon. */
export function createLesson(nextId?: number): Match {
  const rest = starterDeck(["cindra", "mosshara"]).filter((id) => CARDS[id].type === "monster");
  // the bot starts with a Shadeling it can pay for, and no Boosts that would change what it says
  const bots = [...starterDeck(["vitrix", "nocthra"]).filter((id) => CARDS[id].type === "monster"), "nocthra-m1"];
  const decks = [[...rest, ...[...DRAWS].reverse()], bots];
  const match = createMatch([["cindra", "mosshara"], ["vitrix", "nocthra"]], decks, 0, undefined, undefined, nextId);
  match.sides.forEach((side, seat) => { side.score = LESSON_SCORES[seat]; });
  match.monsters.push({
    id: match.nextId, owner: 1, card: RAY, zone: 1, order: match.nextId, bonus: 0, grown: 0, surge: 0, shielded: false, armor: 0, dazed: false,
    fate: 0, gear: "", damage: 0, tired: false, used: 0, pinned: false, acts: 0, gearActs: 0,
  });
  match.nextId++;
  Object.assign(match.moons[1], { holder: 1, heldAtStart: 1 });
  return match;
}

/** Everything a side could do with its cards and monsters that `accept` agrees to. */
const allowed = (match: Match, seat: number, actions: Action[]) => actions.filter((action) => whyNot(match, seat, action) === null);

/** What the bot does in the lesson, or null to end its turn. It never attacks, and leaves the last point to the player. */
export function lessonBot(match: Match, seat: number): Action | null {
  if (match.showdown) { return { type: "pass" }; }
  const dock = at(match, DOCK, seat);
  const holds = match.moons.some((_, moon) => at(match, moon, seat).length > 0);
  if (!holds && match.sides[seat].score < HOLD_CAP) {
    const free = match.moons.flatMap((_, to) => at(match, to, other(seat)).length ? [] : dock.map((m): Action => ({ type: "move", monster: m.id, to })));
    const [move] = allowed(match, seat, free);
    if (move) { return move; }
  }
  if (dock.length > 0) { return null; }
  const cards = match.sides[seat].hand.filter(({ card }) => CARDS[card].type === "monster").sort((a, b) => CARDS[a.card].cost - CARDS[b.card].cost);
  return allowed(match, seat, cards.map(({ id }): Action => ({ type: "play", card: id })))[0] ?? null;
}

/** What to do next, in the bot's words, and the action it's about. `end` stands for the main button: ending the turn, or passing. */
export interface Hint { text: string; action: Action | "end" | null; }

const nameOf = ({ card }: Monster | HandCard) => CARDS[card].name;

/** The next step for `seat`, or null to leave the last one up. Works on what that player may see. */
export function lessonHint(match: Match, seat: number): Hint | null {
  const enemy = other(seat), side = match.sides[seat];
  if (match.winner !== -1) { return null; }
  if (activeSeat(match) !== seat) {
    if (match.showdown) { return null; }
    const holds = match.moons.some(({ holder }) => holder === enemy);
    return { action: null, text: holds ? "My turn! I still hold my moon, so I got 1 point as my turn began." : "My turn! Let's see what I can do." };
  }
  const strongest = (a: Monster, b: Monster) => powerOf(match, b) - powerOf(match, a);
  const ready = (to: number) => at(match, DOCK, seat).sort(strongest).filter((m) => whyNot(match, seat, { type: "move", monster: m.id, to }) === null);
  const sum = (monsters: Monster[]) => monsters.reduce((total, m) => total + powerOf(match, m), 0);
  const soil = side.hand.find(({ card }) => card === SOIL);

  if (match.showdown) {
    const { moon, chain } = match.showdown;
    if (chain.length > 0) { return { action: "end", text: "Your Trick is waiting. Pass, and it happens." }; }
    const mine = totalPower(match, moon, seat), theirs = totalPower(match, moon, enemy);
    if (mine > theirs) { return { action: "end", text: `${mine} Power against ${theirs}: you're stronger! Pass. When we both pass, our monsters clash.` }; }
    const short = `${mine} Power against ${theirs}: ${mine === theirs ? "both would fall" : "you'd lose"}.`;
    const friend = at(match, moon, seat).sort(strongest)[0];
    const trick: Action | null = soil && friend ? { type: "play", card: soil.id, monster: friend.id } : null;
    if (trick && whyNot(match, seat, trick) === null) {
      return { action: trick, text: `A showdown! ${short} Tricks with a bright bolt work now. Drop ${CARDS[SOIL].name} on ${nameOf(friend)}.` };
    }
    const [help] = ready(moon);
    if (help) { return { action: { type: "move", monster: help.id, to: moon }, text: `A showdown! ${short} Drag in ${nameOf(help)} too.` }; }
    return { action: "end", text: `${short} Nothing to add this time, so pass.` };
  }

  const captures = match.moons.some((moon, i) => moon.heldAtStart !== seat && at(match, i, seat).length > 0 && at(match, i, enemy).length === 0);
  if (captures && side.score >= HOLD_CAP) { return { action: "end", text: `The moon is yours if you end your turn there. That's point ${WIN_SCORE}, and the match!` }; }
  const last = side.score >= HOLD_CAP;
  const empty = (moon: number) => at(match, moon, seat).length === 0 && at(match, moon, enemy).length === 0;
  for (const moon of match.moons.keys()) {
    const [scout] = ready(moon);
    // the last point can't come from a moon that was yours as the turn began
    if (scout && empty(moon) && !(last && match.moons[moon].heldAtStart === seat)) {
      return { action: { type: "move", monster: scout.id, to: moon }, text: `${nameOf(scout)} is rested now. Drag it onto the free moon.` };
    }
  }
  const boost = soil && side.energy >= CARDS[SOIL].cost ? 2 : 0;
  for (const moon of match.moons.keys()) {
    const team = ready(moon), guards = totalPower(match, moon, enemy);
    if (guards === 0 || team.length === 0 || sum(team) + boost <= guards) { continue; }
    const points = last ? `${HOLD_CAP} points! Holding moons can't bring the last one, only a capture can.` : "I'm on that moon, but you can take it.";
    return { action: { type: "move", monster: team[0].id, to: moon }, text: `${points} Drag ${nameOf(team[0])} onto my moon to attack.` };
  }
  if (last && match.moons.every((_, i) => at(match, i, seat).length > 0)) {
    // the moon that's quicker to clear, if everyone there can still move
    const homes = match.moons.map((_, i) => at(match, i, seat)).sort((a, b) => a.length - b.length);
    const [leaver] = homes.find((team) => team.every((m) => whyNot(match, seat, { type: "move", monster: m.id, to: DOCK }) === null)) ?? [];
    if (leaver) { return { action: { type: "move", monster: leaver.id, to: DOCK }, text: `Both moons are yours, but the last point has to be a capture. Drag ${nameOf(leaver)} home, and retake that moon next turn.` }; }
  }
  if (last && match.moons.some((moon, i) => moon.heldAtStart === seat && empty(i))) { return { action: "end", text: "That moon is free again. End your turn, and capture it on the next one." }; }
  const monsters = side.hand.filter(({ card }) => CARDS[card].type === "monster").sort((a, b) => CARDS[b.card].power - CARDS[a.card].power);
  const [play] = allowed(match, seat, monsters.map(({ id }): Action => ({ type: "play", card: id })));
  if (play?.type === "play") {
    const name = nameOf(side.hand.find(({ id }) => id === play.card));
    return { action: play, text: match.round === 1
      ? `Hi! Moons give points, and ${WIN_SCORE} points win. A card costs the energy in its top left corner. Drag ${name} onto the table.`
      : match.round === 2 ? `You get 2 more energy every turn. Now it's enough for ${name}: drag it onto the table.`
      : `You have ${side.energy} energy left. That's enough for ${name}.` };
  }
  if (captures) { return { action: "end", text: "You're alone on that moon. End your turn there to capture it: 1 point!" }; }
  return { action: "end", text: match.monsters.some((m) => m.owner === seat && m.tired) ? "New monsters rest until your next turn. End this one." : "Nothing left to do. End your turn." };
}
