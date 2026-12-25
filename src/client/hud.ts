import { Container, Graphics } from "pixi.js";
import { PLANETS } from "../shared/cards.js";
import { HOLD_CAP, LAST_ROUND, PLANET_PILE, SHOWDOWN_SECONDS, TURN_SECONDS, WIN_SCORE } from "../shared/constants.js";
import { activeSeat, flippedOf, glowing, planetAt, type Match, type Side } from "../shared/rules.js";
import { ALARM_SECONDS, COLORS, frame, label, sideColor } from "./theme.js";
import { Button, panel, soundButton, type Tooltip } from "./widgets.js";

export interface Seating {
  seat: number;
  names: string[];
  /** Seconds left in the turn. */
  seconds: number;
  phase: string;
  connected: boolean[];
  /** Cards in each hand. */
  hands: number[];
  /** Not one of the players: `seat` is just who's shown at the bottom. */
  watching: boolean;
  /** At the tutorial table: no clock, and the coach says what's next. */
  lesson: boolean;
  /** At the advanced table: which lesson of how many, and what to say when it's over. */
  tactic: { number: number; of: number; name: string; learned: string; missed: string } | null;
  /** Picking one of the cards from Stacked Coffee. */
  choosing: boolean;
}

const CALM = matchMedia("(prefers-reduced-motion: reduce)").matches;

const HOW_TO = [
  "Drag a monster card onto the table. It can move next turn.",
  "Drag a ready monster (glowing base) to a moon. End your turn alone there to capture it: +1 point.",
  "A moon you keep gives +1 at the start of each of your turns.",
  "Moving onto a moon with enemies starts a showdown. Drag in more monsters to attack together, then pass.",
  "In a showdown you both can play Showdown Tricks: the ones with a bright bolt in their corner. Tricks with a clock wait for your own turn. When both pass, total Power clashes with total Power and the stronger side stays. Then the turn goes on.",
  "Cards use keywords, like Drift, and say when they work, like \"On Attack\". Hover a card, or hold your finger on it, to read what that means. All of them are listed in Deck, under Keywords.",
  "Many monsters and Gear have an Action: click the monster, then pay for it. Once per turn, and it can wait on the chain in a showdown if the card says so.",
  "At the start of your turn 2 of the 12 cards in your energy deck flip and become planets next to your dock. Each one gives 1 energy every turn, whatever its color: it goes dark when that's spent and glows again on your next turn.",
  "Colored planets under a card's cost are its Power cost. After the energy is paid, that many of your planets of that color are recycled, dark ones too: they go to the bottom of your energy deck.",
  "The 8th point must come from a capture.",
].map((line) => `• ${line}`).join("\n");

export function createHud(tooltip: Tooltip, actions: { endTurn(): void; leave(): void; rematch(): void; browse(): void; sound(): void }) {
  const root = new Container({ visible: false });

  // --- score, top center ---
  const score = new Container();
  const pips = new Graphics();
  const numbers = [0, 1].map((i) => {
    const text = label("0", 40, { fontWeight: "900", fill: sideColor(i === 0) });
    text.anchor.set(0.5);
    text.position.set(i === 0 ? 236 : 304, 34);
    return text;
  });
  const names = [0, 1].map((i) => {
    const text = label("", 17, { fontWeight: "800" });
    text.anchor.set(i === 0 ? 1 : 0, 0.5);
    text.position.set(i === 0 ? 204 : 336, 22);
    return text;
  });
  const dash = label("–", 30, { fill: COLORS.muted });
  dash.anchor.set(0.5);
  dash.position.set(270, 32);
  score.addChild(panel(540, 66), pips, ...numbers, ...names, dash);
  tooltip.attach(score, () => ({
    title: `First to ${WIN_SCORE} points`,
    text: `Capturing a moon gives 1 point. Each moon you still hold gives 1 more at the start of your turn, but only up to ${HOLD_CAP}: the last point must be a capture.\nAfter round ${LAST_ROUND} the leader wins. Ties go to more Power on the moons, then to the next capture.`,
  }));

  // --- turn, right side ---
  const turn = new Container();
  const endTurn = new Button("End turn", 184, 62, "primary", actions.endTurn);
  // around its middle, so it grows evenly when it pulsates
  const timer = new Container({ x: 92, y: 119 });
  const timerBack = frame(new Graphics(), -92, -43, 184, 86, 24, { alpha: 0.92 });
  const alarm = new Graphics().roundRect(-92, -43, 184, 86, 24).fill(COLORS.alarm);
  const timeLeft = new Graphics();
  const clock = label("", 54, { fontWeight: "900" });
  clock.anchor.set(0.5);
  clock.position.set(0, -10);
  timer.addChild(timerBack, alarm, timeLeft, clock);
  let urgent = false, shownSeconds = 0, sinceSecond = 0;
  const round = label("", 15, { fill: COLORS.muted, stroke: { color: COLORS.space, width: 5 } });
  round.anchor.set(0.5);
  round.position.set(92, 178);
  const advice = label("", 18, { align: "center", wordWrap: true, wordWrapWidth: 190, lineHeight: 23, stroke: { color: COLORS.space, width: 6 } });
  advice.anchor.set(0.5, 1);
  advice.position.set(92, -14);
  turn.addChild(advice, endTurn, timer, round);
  let inShowdown = false, watching = false;
  tooltip.attach(endTurn, () => watching ? { title: "Stop watching (Escape)", text: "Back to the café. The match goes on without you." } : inShowdown
    ? { title: "Pass (Space)", text: "Do nothing more for now. If they pass too, the next Trick happens, or the monsters clash when none is waiting." }
    : { title: "End turn (Space)", text: "You capture every moon you stand on. Energy you kept can pay for Tricks in showdowns on their turn." });

  // --- energy, bottom left ---
  const energy = new Container();
  const energyPips = new Graphics();
  const energyText = label("", 34, { fontWeight: "900", fill: COLORS.lamp });
  energyText.position.set(18, 12);
  const energyLabel = label("energy", 15, { fill: COLORS.muted });
  energy.addChild(panel(212, 92), energyText, energyLabel, energyPips);
  tooltip.attach(energy, () => ({
    title: "Energy",
    text: "Each of your planets gives 1 energy per turn, whatever its color, and 2 more flip from your energy deck each turn. Some cards cost Power too, the colored planets under their cost: that recycles as many of your planets of that color, dark or glowing, and you keep the energy they gave this turn. What you don't spend can pay for Showdown Tricks on their turn.",
  }));
  const deck = label("", 15, { fill: COLORS.muted, lineHeight: 20, stroke: { color: COLORS.space, width: 5 } });
  deck.anchor.set(0, 1);

  // --- corner buttons ---
  const help = new Button("?", 44, 44, "quiet", () => {});
  tooltip.attach(help, () => ({ title: "How to play", text: HOW_TO }));
  const cards = new Button("Deck", 80, 44, "quiet", actions.browse);
  tooltip.attach(cards, () => ({ title: "Your deck", text: "Look through your deck and your collection. The turn's clock keeps running." }));
  const sound = soundButton(44, actions.sound);
  tooltip.attach(sound, () => ({ title: "Sound", text: "Volumes and mute." }));
  let leaveArmed = 0;
  const leave = new Button("Leave", 92, 44, "quiet", () => {
    if (leaveArmed > 0) { leaveArmed = 0; leave.set("Leave"); actions.leave(); } else { leaveArmed = 3; leave.set("Sure?"); }
  });
  const theirs = label("", 15, { fill: COLORS.muted, lineHeight: 21, stroke: { color: COLORS.space, width: 5 } });
  const theirPips = new Graphics();
  /** A dot per planet: bright with a halo while it glows, an empty ring once it's spent. */
  function drawPips(g: Graphics, side: Side, x: number, y: number, step: number, r: number) {
    const up = flippedOf(side), bright = glowing(side);
    g.clear();
    for (let n = 0; n < PLANET_PILE; n++) {
      const { color } = PLANETS[planetAt(side, n)], at = x + n * step;
      if (bright.includes(n)) { g.circle(at, y, r * 1.4).fill({ color, alpha: 0.35 }).circle(at, y, r).fill(color).circle(at - r * 0.3, y - r * 0.3, r * 0.3).fill({ color: 0xffffff, alpha: 0.75 }); }
      else if (up.includes(n)) { g.circle(at, y, r * 0.85).fill(COLORS.inset).stroke({ width: 1.5, color, alpha: 0.6 }); }
      else { g.circle(at, y, r * 0.4).fill(COLORS.off); }
    }
  }

  // --- messages ---
  const banner = label("", 58, { fontWeight: "900", stroke: { color: COLORS.space, width: 10 } });
  banner.anchor.set(0.5);
  let bannerTime = 0;
  const refusal = label("", 21, { fill: COLORS.danger, stroke: { color: COLORS.space, width: 7 } });
  refusal.anchor.set(0.5);
  let refusalTime = 0;

  // --- result ---
  const result = new Container({ visible: false });
  const verdict = label("", 48, { fontWeight: "900" });
  const reason = label("", 19, { fill: COLORS.muted });
  for (const [text, y] of [[verdict, 60], [reason, 108]] as const) {
    text.anchor.set(0.5);
    text.position.set(230, y);
  }
  const rematch = new Button("Rematch", 260, 64, "primary", actions.rematch);
  /** What the match paid. */
  const reward = label("", 18, { fill: COLORS.lamp, fontWeight: "800", align: "center", lineHeight: 25 });
  reward.anchor.set(0.5);
  reward.position.set(230, 158);
  rematch.position.set(100, 196);
  const change = new Button("Back to the café", 180, 44, "quiet", actions.leave);
  change.position.set(140, 276);
  result.addChild(panel(460, 344), verdict, reason, reward, rematch, change);

  root.addChild(score, turn, energy, deck, theirs, theirPips, cards, help, sound, leave, refusal, banner, result);

  return {
    root,
    layout(w: number, h: number) {
      const narrow = w < 960;
      score.scale.set(narrow ? Math.min(1, (w - 24) / 540) : 1);
      score.position.set((w - 540 * score.scale.x) / 2, narrow ? 66 : 12);
      turn.position.set(w - 204, narrow ? h * 0.56 : h * 0.5);
      energy.position.set(16, h - 108);
      deck.position.set(20, h - 114);
      theirs.position.set(18, 16);
      leave.position.set(w - 108, 14);
      help.position.set(w - 160, 14);
      cards.position.set(w - 248, 14);
      // under the others where the score needs the room
      sound.position.set(w < 1160 ? w - 60 : w - 300, w < 1160 ? 66 : 14);
      refusal.position.set(w / 2, h - 214);
      banner.position.set(w / 2, h * 0.36);
      result.position.set(narrow ? (w - 460) / 2 : w - 500, narrow ? Math.min(h * 0.5, h - 360) : (h - 344) / 2);
    },

    update(match: Match, info: Seating, advise: string) {
      const { seat } = info;
      watching = info.watching;
      const mine = match.sides[seat];
      const them = match.sides[1 - seat];
      const myTurn = activeSeat(match) === seat && info.phase === "playing";
      const { showdown } = match;
      inShowdown = showdown !== null;
      const over = info.phase === "finisher" || info.phase === "over";

      numbers[0].text = String(mine.score);
      numbers[1].text = String(them.score);
      names[0].text = watching ? info.names[seat] : "You";
      names[1].text = info.names[1 - seat];
      round.text = match.sudden ? "Tied: next capture wins" : `Round ${match.round} of ${LAST_ROUND}`;
      pips.clear();
      [mine, them].forEach((side, i) => {
        for (let n = 0; n < WIN_SCORE; n++) {
          const x = i === 0 ? 198 - n * 22 : 342 + n * 22;
          const last = n === WIN_SCORE - 1;
          if (last) { pips.star(x, 47, 5, 10, 5); } else { pips.circle(x, 47, 7); }
          pips.fill(n < side.score ? sideColor(i === 0) : COLORS.off);
          if (last && n >= side.score) { pips.stroke({ width: 1.5, color: COLORS.lamp }); }
        }
      });

      turn.visible = energy.visible = deck.visible = !over;
      timer.visible = round.visible = !info.lesson;
      cards.visible = !over && !watching && !info.lesson;
      leave.visible = !watching && !info.lesson; // the coach has a button for it
      help.x = leave.x + (leave.visible ? -52 : 48);
      if (watching) { endTurn.set("Stop watching"); } else { endTurn.set(info.choosing ? "Pick a card" : info.phase === "resolving" ? "Resolving…"
        : showdown ? (!myTurn ? "Waiting…" : info.lesson ? "Pass" : showdown.chain.length > 0 ? "Pass priority" : "Pass focus")
        : myTurn ? "End turn" : "Their turn", myTurn && !info.choosing); }
      const running = info.phase === "playing";
      urgent = running && info.seconds < ALARM_SECONDS;
      if (info.seconds !== shownSeconds) { shownSeconds = info.seconds; sinceSecond = 0; }
      const timeColor = urgent ? COLORS.text : sideColor(activeSeat(match) === seat);
      timer.alpha = running ? 1 : 0.5;
      clock.text = String(info.seconds);
      clock.style.fill = timeColor;
      timeLeft.clear().roundRect(-76, 22, 152, 10, 5).fill(urgent ? 0x6a1428 : COLORS.off);
      if (info.seconds > 0) {
        timeLeft.roundRect(-76, 22, Math.max(10, 152 * Math.min(1, info.seconds / (showdown ? SHOWDOWN_SECONDS : TURN_SECONDS))), 10, 5).fill(timeColor);
      }

      energyText.text = `${mine.energy}/${flippedOf(mine).length}`;
      energyLabel.position.set(energyText.x + energyText.width + 9, 29);
      const extra = mine.energy - glowing(mine).length;
      energyLabel.text = extra > 0 ? `energy (${extra} extra)` : "energy";
      drawPips(energyPips, mine, 21, 70, 15.5, 6.5);
      deck.text = watching ? `${info.connected[seat] ? "" : "Disconnected\n"}${info.hands[seat]} cards\nDeck ${mine.deck.length}` : `Deck ${mine.deck.length}`;
      theirs.text = `${info.names[1 - seat]}\n${[...new Set(them.planets)].map((id) => PLANETS[id].name).join(" + ")}\n${them.energy}/${flippedOf(them).length} energy`
        + (info.connected[1 - seat] ? "" : "\nDisconnected. A bot steps in soon");
      drawPips(theirPips, them, 25, theirs.y + theirs.height + 12, 14, 5.5);
      advice.text = advise;

      result.visible = info.phase === "over";
      if (result.visible) {
        const won = match.winner === seat, { tactic } = info;
        const winner = won && !watching ? "You" : info.names[match.winner];
        verdict.text = watching ? `${winner} wins!` : won ? "You win!" : "You lose";
        rematch.visible = !watching && !info.lesson;
        change.set("Back to the café", true, rematch.visible ? "quiet" : "primary");
        if (info.lesson && won) { reward.text = "That's all you need to know.\nReal matches start at 0 and have a clock."; }
        verdict.style.fill = won || watching ? COLORS.lamp : COLORS.text;
        reason.text = match.winMoon !== -1 ? `${winner} captured the last moon, ${mine.score} to ${them.score}`
          : mine.score !== them.score ? `Ahead after round ${LAST_ROUND}, ${mine.score} to ${them.score}`
          : `Tied at ${mine.score}, decided by Power on the moons`;
        reward.position.y = 158;
        reward.style.wordWrap = false;
        if (tactic) {
          verdict.text = won ? "That's it!" : "Not this time";
          reason.text = `Lesson ${tactic.number} of ${tactic.of}: ${tactic.name}`;
          reward.style.wordWrap = true;
          reward.style.wordWrapWidth = 412;
          reward.text = won ? tactic.learned : tactic.missed;
          rematch.visible = true;
          rematch.set(!won ? "Try again" : tactic.number < tactic.of ? "Next lesson" : "Start over");
          change.set("Back to the café", true, "quiet");
        }
      }
    },
    setRematch(waitingFor: string | null) {
      rematch.set(waitingFor ? `Waiting for ${waitingFor}…` : "Rematch", !waitingFor);
    },
    setReward(text: string) { reward.text = text; },
    say(text: string, color: number) {
      banner.text = text;
      banner.style.fill = color;
      bannerTime = 1.5;
    },
    /** The main button on screen, and where the coach fits: above it, or under the score. */
    endBounds: () => endTurn.getBounds(),
    /** Between what's said about the enemy and the score, or below the score where that's narrow. */
    handSpot: (w: number) => (w < 960 ? { x: w * 0.36, y: score.y + 66 * score.scale.y + 78 } : { x: (Math.max(150, theirs.x + theirs.width) + 10 + score.x) / 2 - 8, y: 44 }),
    coachSpot: () => [turn.y, score.y + 66 * score.scale.y] as const,
    /** How far from the bottom the chat goes: above the energy, or beside or above the result. */
    chatBottom(h: number) {
      if (energy.visible) { return 178; }
      return result.visible && result.x < 400 && h < 1000 ? h - result.y + 12 : 24;
    },
    refuse(text: string) { refusal.text = text; refusalTime = 2.4; },
    tick(dt: number) {
      // one beat per second, as the number changes
      sinceSecond += dt;
      const beat = urgent ? Math.max(0, 1 - sinceSecond / 0.8) ** 2 : 0;
      alarm.alpha = urgent ? 0.45 + 0.55 * beat : 0;
      timer.scale.set(CALM ? 1 : 1 + 0.16 * beat);
      bannerTime = Math.max(0, bannerTime - dt);
      banner.alpha = Math.min(1, bannerTime * 3);
      banner.scale.set(1 + Math.max(0, bannerTime - 1.3) * 1.5);
      refusalTime = Math.max(0, refusalTime - dt);
      refusal.alpha = Math.min(1, refusalTime * 3);
      if (leaveArmed > 0) { leaveArmed -= dt; if (leaveArmed <= 0) { leave.set("Leave"); } }
    },
  };
}
