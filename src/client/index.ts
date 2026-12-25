import { ColyseusSDK, type Room } from "@colyseus/sdk";
import { Container, Graphics, Point, Rectangle, Sprite, type Text } from "pixi.js";
import type { default as server } from "../app.config.js";
import type { CafeState } from "../rooms/schema/CafeState.js";
import type { LobbyState } from "../rooms/schema/LobbyState.js";
import { CARDS, KEYWORDS, PLANETS, PLANET_IDS, TRIGGERS, type PlanetId } from "../shared/cards.js";
import { MOONS } from "../shared/constants.js";
import {
  DOCK, at, movesLeft, powerOf, totalPower, activeSeat, actionOf, usesOf, whyNot, whyNotCard, whyNotUse, costOf,
  type Action, type GameEvent, type HandCard, type Match, type Monster, type Showdown, hidden,
} from "../shared/rules.js";
import { STAMPS, isCard, type BoosterKind, type OwnProfile, type Reward, type Step } from "../shared/collection.js";
import { readLook, readWare } from "../shared/grading.js";
import { lessonHint, type Hint } from "../shared/lesson.js";
import { TACTICS, tacticHint } from "../shared/tactics.js";
import { GUEST_NAMES, SIPS, type Drink } from "../shared/lobby.js";
import { createAccount } from "./account.js";
import { createActionPanel } from "./actions.js";
import { createBooster } from "./booster.js";
import { CARD_HEIGHT, CARD_WIDTH, createCardArt, type CardView } from "./cardArt.js";
import { CASE_EDGE } from "./wear.js";
import { createChat } from "./chat.js";
import { inDiscord } from "./discord.js";
import { createChoice } from "./choice.js";
import { createCoach } from "./coach.js";
import { endpoint, markConnected } from "./endpoint.js";
import { preload } from "./creatures.js";
import { createDeckView } from "./deckView.js";
import { createGrading, type Graded } from "./grading.js";
import { createGuide } from "./guide.js";
import { createHud } from "./hud.js";
import { createLoading } from "./loading.js";
import type { Target } from "./lobby.js";
import { createMenu } from "./menu.js";
import { createPlayedCards, type Spot } from "./played.js";
import { createPlayLog } from "./playLog.js";
import { createEnemyHand } from "./enemyHand.js";
import { createScene } from "./scene.js";
import { audio } from "./sound.js";
import { THEIRS, TIMER_SECONDS } from "./soundConfig.js";
import { createSoundPanel } from "./soundPanel.js";
import { createShowdownPanel } from "./showdown.js";
import { castOf, spellIn } from "./spellLooks.js";
import { ALARM_SECONDS, COLORS, frame, label, sideColor, explainGear, explainText, loadFont, termTags } from "./theme.js";
import { touchZoom } from "./screen.js";
import { createTrade, createTradeAsk } from "./trade.js";
import { TRADE_ASK_SECONDS, type TradeEnd, type TradeView } from "../shared/trading.js";
import { Button, createTooltip } from "./widgets.js";

const client = new ColyseusSDK<typeof server>(endpoint);
const loading = createLoading();
audio.allow();
const TOKEN = "moonhold-seat";
/** Hand cards on screen, before the window's own scale. */
const CARD_SCALE = 0.42;
/** A cost that's lower than printed. */
const CHEAPER = 0xa8f0a0;
/** The sign of monsters in Stealth. */
const STEALTH = 0x8f9cff;
/** The largest a card gets under a held finger. */
const TOUCH_SCALE = 1.6;
/** What a finger hides around its tip, in screen pixels. */
const FINGER = 60;

/** Storage can be blocked where the game is embedded; then a reload just loses the seat. */
function remember(token: string | null) {
  try {
    if (token) { sessionStorage.setItem(TOKEN, token); } else { sessionStorage.removeItem(TOKEN); }
  } catch { /* blocked */ }
}
function recall(): string | null {
  try { return sessionStorage.getItem(TOKEN); } catch { return null; }
}

/** What this browser keeps besides its key: the name in the café. Older versions kept two planets too. */
interface Regular { name?: string; planets?: PlanetId[]; }
const REGULAR = "moonhold-regular";
function loadRegular(): Regular {
  try { return JSON.parse(localStorage.getItem(REGULAR)) ?? {}; } catch { return {}; }
}
function saveRegular(regular: Regular) {
  try { localStorage.setItem(REGULAR, JSON.stringify(regular)); } catch { /* blocked */ }
}

/** The shared rules work on plain data: this is the match as this player may see it. */
function readMatch(state: CafeState, seat: number, hand: HandCard[], looking: HandCard[]): Match {
  return {
    round: state.round, turn: state.turn, first: state.first, sudden: state.sudden,
    winner: state.winner, winMoon: state.winMoon, cast: state.cast, nextId: 0,
    sides: [...state.sides].map((side, i) => ({
      planets: [...side.planets] as PlanetId[],
      deck: Array.from({ length: side.deck }, () => ""),
      hand: i === seat ? hand : [],
      looking: i === seat ? looking : [],
      energies: [...side.energies], pile: [...side.pile], energy: side.energy, score: side.score, lost: side.lost, spent: side.spent, tricks: side.tricks, brewed: side.brewed, echo: side.echo, looks: {},
    })),
    moons: [...state.moons].map(({ holder, heldAtStart, shadow }) => ({ holder, heldAtStart, shadow })),
    monsters: [...state.monsters.values()].map((m) => m.toJSON() as Monster),
    showdown: state.showdown.moon === -1 ? null : state.showdown.toJSON() as Showdown,
  };
}

interface HandSprite { id: number; card: string; look?: string; sprite: CardView; x: number; y: number; scale: number; price: { cost: number; node: Container } | null; }
type PlayAction = Extract<Action, { type: "play" }>;
/** `side` is how fast it flies sideways. Damage numbers do, and land with a pop. */
interface Floater { text: Text; life: number; side: number; pop: number; }
type Drag = { kind: "card"; card: HandSprite } | { kind: "monster"; id: number };

async function main() {
  await loading.step("Switching on the neon…", 0.5);
  await loadFont();
  const scene = await createScene();
  const { app } = scene;
  const art = createCardArt(app);

  // The UI is laid out in units that keep one size on any window
  const ui = new Container();
  const labels = new Container({ eventMode: "none" });
  const lines = new Graphics({ eventMode: "none" });
  const aim = new Graphics({ eventMode: "none" });
  const handLayer = new Container({ eventMode: "none" });
  const preview = new Container({ eventMode: "none", visible: false });
  const previewCard = art.view();
  /** How far the case of a graded card sticks out on each side, 0 without one. */
  const caseEdge = (look: string | undefined, scale: number) => (readLook(look)?.graded ? CASE_EDGE * scale : 0);
  const showPreview = (id: string, look: string | undefined, scale: number) => {
    previewCard.show(id, readLook(look));
    previewCard.scale.set(scale);
    previewCard.position.set((CARD_WIDTH * scale) / 2, (CARD_HEIGHT * scale) / 2);
  };
  /** What the Gear of the enlarged monster gives it, tucked under its card. */
  let slip: ReturnType<typeof art.gearSlip> | null = null, slipOf = "";
  /** Shows it, or none for "". Returns how far it reaches below a card of this scale. */
  function showSlip(gear: string, look: string | undefined, scale: number): number {
    if (gear !== slipOf) {
      slip?.destroy({ children: true });
      slip = gear ? art.gearSlip(gear) : null;
      slipOf = gear;
      if (slip) { preview.addChildAt(slip, 0); }
    }
    if (!slip) { return 0; }
    slip.scale.set(scale);
    slip.position.set(0, CARD_HEIGHT * scale + caseEdge(look, scale));
    return slip.tall * scale;
  }
  const previewNote = label("", 17, { fontWeight: "700", wordWrap: true, wordWrapWidth: 230, lineHeight: 23, stroke: { color: COLORS.space, width: 6 } });
  preview.addChild(previewCard, previewNote);
  /** Next to an enlarged card: what its trigger and keyword mean. */
  const terms = new Container({ eventMode: "none", visible: false });
  const termsBack = new Graphics();
  const termsText = label("", 16, { fontWeight: "600", wordWrap: true, wordWrapWidth: 220, lineHeight: 21, tagStyles: termTags(COLORS.lamp) });
  termsText.position.set(14, 11);
  terms.addChild(termsBack, termsText);
  const played = createPlayedCards(art);
  const playLog = createPlayLog(art), enemyHand = createEnemyHand(art);
  const over = new Container();
  let size = { width: 1280, height: 720 };
  const tooltip = createTooltip(over, () => size);

  let room: Room<any, CafeState> | null = null;
  let seat = 0;
  let hand: HandCard[] = [];
  let looking: HandCard[] = [];
  let match: Match | null = null;
  let connecting = false;
  /** In the room, or on the way there, as a spectator. `seat` is then whoever is shown at the bottom. */
  let watching = false;
  /** At the tutorial table: the next step. */
  let hint: Hint | null = null;
  /** The café floor. It stays connected during a match, so others see who sits where. */
  let floor: Room<any, LobbyState> | null = null;
  /** Counts requests for a seat, so the answer to a cancelled one is recognized. */
  let ticket = 0;
  /** A table, null for whichever is free, while waiting for the floor to be connected. */
  let wanted: { table: number | null } | null = null;
  /** What to do on arriving somewhere. */
  let errand: Target | null = null;
  /** A pointer held on the floor keeps leading the way. */
  let leading = false, ledAt = 0;
  let hasWalked = false;
  /** What this player owns, as the server last told. */
  let profile: OwnProfile | null = null;
  /** The deck of this match. */
  let matchDeck: string[] = [];
  /** Asked for a booster, and waiting for it. */
  let opening = false;
  /** The booster on screen, or the last one that was, and whether all its cards are turned over. */
  let shownBooster = "", turnedOver = false;
  /** Just served at the cashier: what's next is playing, until you walk off. */
  let ordered = false;
  const keys = new Set<string>();
  const regular = loadRegular();
  let drag: Drag | null = null;
  let hovered: { card?: HandSprite; monster?: number } = {};
  let touch = matchMedia("(pointer: coarse)").matches;
  /** A finger that is down but not dragging yet, and where it landed (or slid onto another card). */
  let press: Point | null = null;
  /** The monster whose Actions are open beside it, or, once `aiming`, whose target is being picked. */
  let acting: { monster: number; gear: boolean; aiming: boolean } | null = null;
  /** The monster a press began on, which is a click if it ends there. */
  let clicked: { monster: number; x: number; y: number; time: number } | null = null;
  let lastPhase = "", lastTurn = -1, lastSeconds = -1;
  let time = 0;
  let dirty = false;
  /** Sent a pick, and waiting for the hand it brings. */
  let picked = false;
  /** When the last showdown ended: a late press of Pass must not end the turn. */
  let showdownEnd = -1;
  const pointer = new Point(-1, -1);
  const handSprites: HandSprite[] = [];
  /** Cards and moves sent but not confirmed yet, so nothing snaps back while the server answers. */
  const pendingCards = new Map<number, number>();
  const pendingMoves = new Map<number, { to: number; from: number; until: number }>();
  const floaters: Floater[] = [];
  /** `jolt` is 1 just after taking damage: the number jumps. */
  const powers = new Map<number, { root: Container; text: Text; note: Text; bolt: Graphics; armor: Container; sign: Graphics; jolt: number }>();
  /** Monsters a swarm is on its way to: their numbers don't change before it lands. */
  const struck = new Set<number>();
  const moonLabels = Array.from({ length: MOONS }, () => {
    const root = new Container({ visible: false });
    const back = new Graphics();
    const text = label("", 19, { fontWeight: "900" });
    text.anchor.set(0.5);
    root.addChild(back, text);
    labels.addChild(root);
    return { root, back, text, jolt: 0 };
  });
  /** The moon where monsters are clashing, until the damage arrives. */
  let clashing = -1;
  /** Who won the last clash, held back until the destroyed monsters have burst. */
  let verdict: { text: string; color: number; wait: number } | null = null;

  const sounds = createSoundPanel();
  const openSounds = () => { halt(); tooltip.hide(); sounds.open(); };
  const hud = createHud(tooltip, {
    sound: openSounds,
    endTurn: () => { tooltip.hide(); if (watching) { leaveTable(); } else { endTurn(); } },
    leave: leaveTable,
    rematch: () => room?.send("rematch"),
    browse: () => {
      if (!match) { return; }
      browse({ deck: matchDeck, left: match.sides[seat].deck.length, energy: match.sides[seat].energies });
      showTurn();
    },
  });
  const saved = Array.isArray(regular.planets) ? regular.planets.filter((id) => PLANET_IDS.includes(id)).slice(0, 2) : [];
  const menu = createMenu(tooltip, saved, {
    act: () => use(usable()),
    cappuccino: () => order("cappuccino"),
    sip: () => floor?.send("sip"),
    drop: () => floor?.send("drop"),
    browse: () => browse(null),
    trade: (view) => browse(null, "trade", view),
    starter: (planets) => {
      floor?.send("starter", { planets });
      scene.lobby.remark(`${planets.map((id) => PLANETS[id].name).join(" and ")}, enjoy!`);
    },
    booster: openBooster,
    account: () => { halt(); tooltip.hide(); account.open(); },
    sound: openSounds,
    cancel: leaveTable,
    wait: (bot) => { tooltip.hide(); room?.send("wait", { bot }); },
    pickDeck: (id) => room?.send("pickDeck", { id }),
  });
  const guide = createGuide(tooltip, {
    go: followStep,
    hide: (hidden) => {
      if (!profile) { return; }
      setProfile({ ...profile, guide: { ...profile.guide, hidden } });
      floor?.send("guide", { hidden });
    },
  });
  const coach = createCoach(leaveTable);
  hud.root.addChild(coach.root);
  const chat = createChat(app.canvas, {
    say: (text) => { floor?.send("chat", text); return floor !== null; },
    typing: (on) => floor?.send("typing", on),
    opened: () => { if (keys.size) { halt(); } tooltip.hide(); },
    stay: () => menu.root.visible,
  });
  /** Something else is open over the café or the match. */
  const covered = () => deckView.isOpen() || booster.isOpen() || grading.isOpen() || account.isOpen() || sounds.isOpen() || trade.isOpen();
  /** Always there, but under the screens that cover everything it only shows while you write. */
  function placeChat() {
    if (chat.isOpen() && account.isOpen()) { chat.close(); }
    const scale = ui.scale.x, playing = hud.root.visible;
    if (trade.isOpen() && !account.isOpen() && !sounds.isOpen()) {
      // you can talk about it meanwhile
      const { left, bottom, width, logHeight } = trade.chatSpot();
      chat.place({ left: left * scale, width: width * scale, bottom: touch && chat.isOpen() ? null : bottom * scale, logHeight: logHeight * scale, font: Math.max(13, 15 * scale), faint: false });
      return chat.show(true);
    }
    const left = 16 * scale, width = Math.min(app.screen.width - left * 2, playing ? Math.max(170, 212 * scale) : Math.max(240, 320 * scale));
    const bottom = playing ? hud.chatBottom(size.height) : menu.chatBottom((left + width) / scale);
    chat.place({
      left, width,
      bottom: touch && chat.isOpen() ? null : bottom * scale,
      logHeight: playing ? Math.max(52, 104 * scale) : Math.max(100, 170 * scale),
      font: playing ? Math.max(13, 15 * scale) : Math.max(14, 16 * scale),
      faint: playing, // your planets lie behind it
    });
    // a card shown large goes before it
    const box = chat.bounds();
    const behind = playing && [preview, terms, played.root].some((card) => {
      if (!card.visible) { return false; }
      const { left, right, top, bottom } = card.getBounds();
      return left < box.right && right > box.left && top < box.bottom && bottom > box.top;
    });
    chat.show(chat.isOpen() || (!covered() && !behind));
  }
  /** In the units of the interface. */
  const chatArea = () => {
    const { top, right } = chat.bounds();
    return { top: top / ui.scale.y, right: right / ui.scale.x, writes: chat.isOpen() };
  };
  function leaveTable() { const old = room; backToMenu(); old?.leave(); }
  const choice = createChoice(art, (card) => {
    send({ type: "pick", card });
  });
  const actionPanel = createActionPanel((gear) => {
    const { monster } = acting;
    const m = match.monsters.find((m) => m.id === monster);
    acting = null;
    dirty = true;
    if (!m) { return; }
    if (actionOf(m, gear).action.aim === "table") { send({ type: "activate", monster, gear }); } else { acting = { monster, gear, aiming: true }; }
    hovered = {};
  });
  /** Returns whether the server is there to hear it. */
  function tellFloor(type: "deck" | "deleteDeck", data: object): boolean {
    if (!floor) { say("Reconnecting… Try again in a moment", COLORS.danger); }
    floor?.send(type, data);
    return floor !== null;
  }
  const deckView = createDeckView(art, {
    save: (deck) => tellFloor("deck", deck),
    remove: (id) => tellFloor("deleteDeck", { id }),
    buy: (ware) => floor?.send("buy", { ware }),
    sell: (card, ids) => floor?.send("sell", { card, ids }),
    grade: (card, id) => floor?.send("grade", { card, id }),
    say: (text, color) => say(text, color),
  });
  const grading = createGrading(art);
  const booster = createBooster(art, {
    ripped: () => floor?.send("ripPack"),
    shown: (index) => floor?.send("turnCard", { index }),
    closed: () => floor?.send("putPackAway"),
    again: openBooster,
    turned: () => { turnedOver = true; floor?.send("opened", { id: shownBooster }); },
    done: () => { ordered = true; menu.showFloor(); say("Put your new cards in your deck", COLORS.teal); },
  });
  const trade = createTrade(art, {
    offer: (cards) => floor?.send("tradeOffer", { cards }),
    ready: (rev, ready) => floor?.send("tradeReady", { rev, ready }),
    leave: () => { if (floor) { floor.send("tradeLeave"); } else { trade.close(); } },
  });
  const tradeAsk = createTradeAsk({
    answer(guest, yes) {
      if (yes) { deckView.hide(); if (menu.ordering()) { menu.showFloor(); } halt(); }
      floor?.send("tradeAnswer", { guest, yes });
    },
  });
  /** The guest that was clicked, or null: then it's whoever stands next to you. And who was asked last, until when they can answer. */
  let tapped: string | null = null, asked: { guest: string; until: number } | null = null;
  const tradeButton = new Button("", 178, 44, "primary", () => askToTrade());
  tradeButton.visible = false;
  const partner = () => (tapped && scene.lobby.free(tapped) ? tapped : scene.lobby.neighbor());
  function askToTrade() {
    const guest = walking() && scene.lobby.free() ? partner() : null;
    if (!guest || asked) { return; }
    if (!profile?.starter) { return say("Get your free cards from the cashier first", COLORS.lamp); }
    asked = { guest, until: time + TRADE_ASK_SECONDS };
    floor?.send("tradeAsk", { guest });
  }
  /** The button over the head of someone you could trade with. */
  function placeTradeButton() {
    if (asked && time > asked.until) { say(`${scene.lobby.speaker(asked.guest)?.name ?? "They"} didn't answer`, COLORS.muted); asked = null; }
    const guest = walking() && scene.lobby.free() ? asked?.guest ?? partner() : null, at = guest && scene.lobby.overHead(guest);
    tradeButton.visible = !!at;
    if (!at) { return; }
    tradeButton.set(asked ? "Asked them…" : touch ? "Trade cards" : "Trade cards (F)", !asked);
    const zoom = touchZoom(size.width, size.height, ui.scale.x);
    tradeButton.scale.set(zoom);
    tradeButton.position.set(Math.max(8, Math.min(size.width - 186 * zoom, at.x - 89 * zoom)), Math.max(8, at.y - 48 * zoom));
  }
  function openBooster(planet: BoosterKind) {
    if (opening) { return; }
    if (!floor) { say("Reconnecting…", COLORS.danger); return; }
    opening = true;
    floor.send("booster", { planet, known: Object.keys(CARDS) });
  }
  /** Shows a booster that's paid for as soon as nothing is in the way: right away, or after a lost connection, a reload or a match. */
  function showUnopened() {
    const next = profile?.unopened;
    if (!next || next.id === shownBooster || !floor || room || connecting || loading.isOpen()) { return; }
    if (deckView.isOpen() || account.isOpen() || trade.isOpen() || (booster.isOpen() && !turnedOver)) { return; }
    if (booster.isOpen() && !opening) { return; } // bought elsewhere: it comes after "Done"
    if (!next.pulls.every(({ card }) => isCard(card))) { return; } // this page is older than the card
    halt();
    errand = null;
    tooltip.hide();
    if (opening) { audio.play("register"); }
    opening = false;
    turnedOver = false;
    shownBooster = next.id;
    floor.send("holdPack", { id: next.id }); // so the others can watch
    booster.show(next.planet, next.pulls, profile.cards, menu.canOpen(next.planet));
  }
  const account = createAccount((type, data) => {
    // who plays can't change during a match
    if (type === "discord" && (!floor || room || connecting)) { signInDue = inDiscord; return false; }
    floor?.send(type, data);
    return floor !== null;
  });
  /** Inside Discord, sign in as soon as you're on the floor. The loading screen waits a while for it. */
  let signInDue = inDiscord && account.signsInAlone();
  let signingIn = signInDue;
  async function signInAlone() {
    signInDue = false;
    if (!account.signsInAlone()) { signingIn = false; return; }
    if (loading.isOpen()) { loading.step("Signing in with Discord…", 0.95); }
    // the first time Discord asks a question, which may be left open
    setTimeout(() => { signingIn = false; }, 10_000);
    const problem = await account.signIn();
    if (problem && !signInDue) { signingIn = false; say(`${problem}. You're a guest for now`, COLORS.danger); }
  }
  /** The stock last shown, to notice when it changes. */
  let stockShown = "";
  function showStock(state: LobbyState) {
    const stock: Record<string, number> = {};
    state.stock?.forEach((count, id) => { if (isCard(readWare(id)?.card)) { stock[id] = count; } });
    const key = JSON.stringify(stock);
    if (key === stockShown) { return; }
    stockShown = key;
    scene.lobby.setStock(stock);
    deckView.setStock(stock);
  }
  function setProfile(next: OwnProfile) {
    profile = next;
    menu.setProfile(next);
    guide.set(next);
    deckView.setProfile(next);
    trade.setProfile(next);
    account.set(next);
    // the server missed that it was opened
    if (turnedOver && next.unopened?.id === shownBooster) { floor?.send("opened", { id: shownBooster }); }
  }
  function browse(...deck: Parameters<typeof deckView.show>) {
    halt();
    errand = null;
    drag = null;
    press = null;
    hovered = {};
    tooltip.hide();
    noticeTime = 0;
    deckView.show(...deck);
  }
  function showTurn() {
    const mine = canAct();
    deckView.setStatus(`${mine ? "Your move" : "Their move"}, ${room.state.seconds}s`, room.state.seconds < ALARM_SECONDS ? COLORS.danger : sideColor(mine));
  }
  scene.lobby.furnish(art);
  const showdownPanel = createShowdownPanel(tooltip, art);
  hud.root.addChildAt(showdownPanel.root, 0);
  ui.addChild(scene.lobby.labels, tradeButton, labels, choice.root, enemyHand.root, hud.root, playLog.root, handLayer, played.root, playLog.reader, preview, terms, actionPanel.root, menu.root, guide.root, deckView.root, grading.root, booster.root, trade.root, tradeAsk.root, over);
  app.stage.addChild(lines, ui, aim);

  function layout() {
    const { width, height } = app.screen;
    const scale = Math.max(0.5, Math.min(1.7, Math.min(width / 1180, height / 720)));
    ui.scale.set(scale);
    size = { width: width / scale, height: height / scale };
    app.stage.hitArea = new Rectangle(0, 0, width, height);
    menu.layout(size.width, size.height, scale);
    scene.lobby.layout(size.width, size.height, scale);
    hud.layout(size.width, size.height);
    deckView.layout(size.width, size.height, scale);
    booster.layout(size.width, size.height, scale);
    grading.layout(size.width, size.height, scale);
    trade.layout(size.width, size.height, scale);
    tradeAsk.place(size.width, size.height, scale);
    showdownPanel.root.position.set(16, size.width < 960 ? 192 : 112); // below the score on phones
    // the log goes between the buttons and the turn, the enemy's cards beside their name
    const zoom = touchZoom(size.width, size.height, scale), narrow = size.width < 960, spot = hud.handSpot(size.width), top = narrow ? spot.y + 70 : size.width < 1160 ? 122 : 74;
    playLog.layout(size.width - 20, top, (narrow ? size.height * 0.56 : size.height * 0.5) - 106 - top, zoom, size.width, size.height);
    enemyHand.root.position.copyFrom(spot);
    enemyHand.root.scale.set(narrow ? 1.35 : Math.min(1, (size.width - 1010) / 190));
  }
  layout();
  app.renderer.on("resize", layout);

  // ---------------------------------------------------------------- connection

  /** Joins the café floor, and again whenever the connection is lost for good. */
  async function joinFloor(matchId?: string) {
    for (;;) {
      try {
        const joined = await client.joinOrCreate("lobby", { name: regular.name, match: matchId, key: account.key() }) as Room<any, any>;
        floor = joined;
        if (loading.isOpen()) { loading.step("Saving you a seat…", 0.9); }
        joined.reconnection.minUptime = 0;
        joined.onStateChange((state: LobbyState) => {
          scene.lobby.sync(state, joined.sessionId);
          showStock(state);
          const { name } = state.guests.get(joined.sessionId) ?? {};
          if (GUEST_NAMES.includes(name) && name !== regular.name) { regular.name = name; saveRegular(regular); }
        });
        joined.onMessage("profile", setProfile);
        joined.onMessage("denied", (reason: string) => { opening = false; if (!room) { say(reason, COLORS.danger); } });
        joined.onMessage("graded", (graded: Graded) => { if (!room && !connecting) { grading.show(graded); } });
        joined.onMessage("tradeAsk", ({ guest, name }: { guest: string; name: string }) => { if (!room && !connecting) { tradeAsk.add(guest, name); } });
        joined.onMessage("tradeAskOver", ({ guest }: { guest: string }) => tradeAsk.remove(guest));
        joined.onMessage("tradeRefused", ({ guest, reason }: { guest: string; reason: string }) => {
          if (asked?.guest === guest) { asked = null; }
          tradeAsk.remove(guest);
          if (!room) { say(reason, COLORS.lamp); }
        });
        joined.onMessage("trade", (view: TradeView) => {
          asked = null;
          tapped = null;
          tradeAsk.clear();
          if (room || connecting) { joined.send("tradeLeave"); return; }
          if (!trade.isOpen()) { halt(); errand = null; tooltip.hide(); deckView.hide(); if (menu.ordering()) { menu.showFloor(); } }
          trade.show(view);
        });
        joined.onMessage("tradeEnd", (end: TradeEnd) => { const reason = trade.end(end); if (reason && !room) { say(reason, COLORS.lamp); } });
        joined.onDrop(() => { trade.close(); tradeAsk.clear(); asked = null; }); // the server ends it too
        joined.onMessage("account", (answer: { key?: string | null; profile?: OwnProfile; error?: string }) => {
          const text = account.answer(answer);
          signingIn = false;
          if (!text) {
            if (!account.isOpen() && !room) { say(answer.error, COLORS.danger); }
            return;
          }
          setProfile(answer.profile);
          if (!room) { say(text, COLORS.teal); }
        });
        joined.send("profile");
        joined.onMessage("seat", async (seat: { ticket: number; reservation: any }) => {
          try {
            const match = await client.consumeSeatReservation<CafeState>(seat.reservation);
            if (seat.ticket !== ticket || !connecting) { match.leave(); return; }
            connecting = false;
            enter(match);
          } catch (e) {
            console.warn(e);
            if (seat.ticket === ticket && connecting) { turnedAway("Couldn't sit down. Try again"); }
          }
        });
        joined.onMessage("refused", (refusal: { ticket: number; reason: string }) => {
          if (refusal.ticket === ticket && connecting) { turnedAway(refusal.reason); }
        });
        joined.onMessage("chat", ({ id, text }: { id: string; text: string }) => {
          const speaker = scene.lobby.speaker(id);
          if (speaker) { chat.add(speaker.name, speaker.color, text); }
          scene.lobby.say(id, text);
        });
        joined.onMessage("chatRefused", (reason: string) => say(reason, COLORS.danger));
        joined.onReconnect(() => {
          sendSteering();
          // an answer may have been lost
          opening = false;
          joined.send("profile");
        });
        joined.onLeave(() => {
          floor = null;
          opening = false;
          trade.close();
          tradeAsk.clear();
          asked = null;
          if (account.giveUp()) { signInDue = inDiscord; }
          scene.lobby.sync(null, "");
          if (connecting) { turnedAway("Connection lost"); }
          joinFloor(watching ? undefined : room?.roomId);
        });
        sendSteering();
        if (wanted) { requestSeat(); }
        return;
      } catch (e) {
        console.warn(e);
        if (loading.isOpen()) { loading.say("The café is closed. Trying again…"); }
        else if (!room) { say("The café is closed. Trying again…", COLORS.danger); }
        await new Promise((resolve) => setTimeout(resolve, 3000));
      }
    }
  }

  /** Sits down at a table, or at whichever is free. */
  function play(table: number | null) {
    if (connecting || room) { return; }
    connecting = true;
    errand = null;
    leading = false;
    ticket++;
    wanted = { table };
    menu.showWaiting("Finding a table…", "");
    if (floor) { requestSeat(); }
  }
  /** Follows the match at a table. Nothing of it is sent to anyone who doesn't. */
  function watch(table: number) {
    if (connecting || room || !floor) { return; }
    connecting = watching = true;
    errand = null;
    leading = false;
    ticket++;
    if (keys.size) { halt(); }
    menu.showWaiting("Taking a look…", "");
    floor.send("watch", { table, ticket });
  }
  /** A round at the tutorial table, or the lessons at the advanced one. */
  function learn(advanced = false) {
    if (connecting || room || !floor) { return; }
    connecting = true;
    errand = null;
    leading = false;
    ticket++;
    if (keys.size) { halt(); }
    menu.showWaiting("Taking a seat…", "");
    floor.send("learn", { ticket, advanced });
  }
  function requestSeat() {
    floor.send("sit", { ...wanted, ticket });
    wanted = null;
  }
  function turnedAway(reason: string) {
    backToMenu();
    say(reason, COLORS.danger);
  }

  function enter(joined: Room<any, any>) {
    room = joined;
    const current = () => room === joined;
    joined.reconnection.minUptime = 0;
    joined.onMessage("hand", (data: { seat: number; cards: HandCard[]; looking: HandCard[] }) => {
      if (!current()) { return; }
      seat = data.seat;
      hand = data.cards;
      looking = data.looking;
      picked = false;
      dirty = true;
    });
    joined.onMessage("deck", (cards: string[]) => { if (current()) { matchDeck = cards; preload(cards); hud.setReward(""); } });
    joined.onMessage("reward", ({ reward, profile }: { reward: Reward; profile: OwnProfile }) => {
      setProfile(profile);
      if (!current()) { return; }
      const { coins, firstWin, stamps, booster } = reward;
      hud.setReward(`+${coins + firstWin} coins${firstWin ? `, ${firstWin} of them for today's first win` : ""}\n${booster ? "Stamp card full: a free booster!" : `Stamp ${stamps} of ${STAMPS} for a free booster`}`);
    });
    joined.onMessage("events", (events: GameEvent[]) => { if (current()) { showSpells(events); showSevering(showDenial(showSwarm(events))).forEach(showEvent); showCauses(events); showClashResult(events); } });
    joined.onMessage("refused", (reason: string) => {
      audio.play("error");
      pendingCards.clear();
      pendingMoves.clear();
      picked = false;
      hud.refuse(reason);
      dirty = true;
    });
    joined.onStateChange(() => { dirty = true; markConnected(); });
    joined.onDrop(() => say("Reconnecting…", COLORS.danger));
    joined.onReconnect(() => { say("You're back", COLORS.teal); if (!watching) { remember(joined.reconnectionToken); } });
    joined.onLeave(() => {
      if (!current()) { return; }
      const [text, color] = watching ? ["They left the table", COLORS.lamp] : ["Connection lost", COLORS.danger];
      backToMenu();
      say(text, color);
    });
    if (watching) { return; }
    audio.play("chair");
    joined.send("ready");
    remember(joined.reconnectionToken);
  }

  function backToMenu() {
    if (room || connecting) { floor?.send("stand"); }
    if (room && !watching) { audio.play("chair"); }
    if (room && !watching) { floor?.send("profile"); } // a step done, or another deck played last
    audio.setScene("cafe");
    room = null;
    connecting = false;
    watching = false;
    wanted = null;
    match = null;
    hint = null;
    aim.clear(); // only drawn again in a match
    coach.show(null);
    hand = [];
    looking = [];
    choice.show([]);
    deckView.hide();
    hud.setReward("");
    drag = null;
    acting = null;
    clashing = -1;
    verdict = null;
    lastPhase = "";
    lastTurn = -1;
    remember(null);
    scene.clear();
    scene.setMode("lobby");
    for (const { root } of powers.values()) { root.destroy({ children: true }); }
    powers.clear();
    for (const { root } of moonLabels) { root.visible = false; }
    for (const { sprite } of handSprites) { sprite.destroy(); }
    handSprites.length = 0;
    pendingCards.clear();
    pendingMoves.clear();
    hovered = {};
    press = null;
    played.clear();
    playLog.clear();
    enemyHand.clear();
    hud.root.visible = false;
    menu.root.visible = true;
    menu.showFloor();
    halt();
    tooltip.hide();
  }

  // ---------------------------------------------------------------- the café floor

  const walking = () => menu.walking() && !covered() && !room && !connecting;

  /** What the primary button is about. */
  function usable(): Target | null {
    const near = scene.lobby.near();
    if (near?.kind !== "cashier" && near?.kind !== "grader") { ordered = false; }
    return ordered ? null : near;
  }

  function order(drink: Drink) {
    errand = null;
    if (!scene.lobby.cup()) { floor?.send("coffee", { drink }); }
  }

  /** Does what the primary button says: sit down here, order here, or find any table. */
  function use(target: Target | null) {
    errand = null;
    if (target?.kind === "coffee" || scene.lobby.cup()?.brewing) { return order("espresso"); }
    if (target?.kind === "bin") { floor?.send("drop"); return; }
    if (target?.kind === "cashier") {
      halt();
      return menu.showPicker();
    }
    if (target?.kind === "grader") {
      if (!profile?.starter) { return say("Get your free cards from the cashier first", COLORS.lamp); }
      ordered = true;
      return browse(null, "grade");
    }
    if (target?.kind === "lesson") { return learn(); }
    if (target?.kind === "tactics") { return learn(true); }
    play(target?.table ?? null);
  }
  /** Leads to where one of the first steps happens. */
  function followStep(step: Step) {
    if (!walking()) { return; }
    if (step === "match") { return play(null); }
    if (step === "deck") { return browse(null); }
    goTo({ kind: step === "lesson" || step === "tactics" ? step : step === "grade" ? "grader" : step === "coffee" ? "coffee" : "cashier" });
  }

  function walkTo(spot: { x: number; z: number }) {
    hasWalked = true;
    floor?.send("walk", scene.lobby.walkTo(spot));
  }
  function goTo(target: Target) {
    walkTo(scene.lobby.approach(target));
    errand = target;
  }
  const direction = () => ({
    dx: (keys.has("right") ? 1 : 0) - (keys.has("left") ? 1 : 0),
    dz: (keys.has("down") ? 1 : 0) - (keys.has("up") ? 1 : 0),
  });
  function sendSteering() {
    const { dx, dz } = direction();
    scene.lobby.steer(dx, dz);
    floor?.send("walk", { dx, dz });
  }
  function halt() {
    keys.clear();
    leading = false;
    sendSteering();
  }

  function lead() {
    const found = scene.lobby.under(pointer);
    if (found) { errand = null; ledAt = time; walkTo(found.spot); }
  }

  function updateFloor() {
    if (!walking()) { return; }
    const { lobby } = scene;
    if (leading && time - ledAt > 0.15) { lead(); }
    if (errand) { ordered = false; }
    const near = usable();
    if (errand && lobby.arrived()) {
      const target = errand;
      errand = null;
      // at the coffee machine there's a choice to make first
      if (near?.kind === target.kind && near.kind !== "coffee" && (near.kind !== "table" || near.table === (target as typeof near).table)) { return use(near); }
    }
    const sitter = near?.kind === "table" && lobby.sitter(near.table);
    const eye = !near && lobby.watchable() !== -1;
    const cup = lobby.cup();
    menu.serve(near?.kind === "coffee" && !cup, cup && !cup.brewing ? { sips: cup.drink === "cappuccino" ? cup.sips : null, keys: !touch } : null);
    if (cup?.brewing) { return menu.advise("Brewing…", `Your ${cup.drink} is on its way`); }
    if (near?.kind === "bin") { return menu.advise("Throw my cup away", cup?.sips ? "There's still coffee in it" : "Thanks for keeping the café tidy"); }
    if (near?.kind === "coffee") {
      return menu.advise(
        !cup ? "Espresso" : cup.sips ? "Enjoy!" : "Cup in hand",
        !cup ? (touch ? `An espresso is gone in ${SIPS.espresso} sips. A cappuccino has ${SIPS.cappuccino}, and you take them yourself` : "Space for an espresso, E for a cappuccino you sip yourself")
          : cup.sips ? (cup.drink === "cappuccino" ? `${touch ? "Tap Sip" : "Press E"} to drink your cappuccino, here or on a walk` : "You can walk around with it") : "Throw your cup away before you get another. The trash can is on the left",
      );
    }
    menu.advise(
      near?.kind === "cashier" ? (menu.offer() === "starter" ? "Get my starter deck" : "Shop") : near?.kind === "grader" ? "Grade my cards" : near?.kind === "lesson" ? "Learn to play" : near?.kind === "tactics" ? "Advanced lessons" : near ? (sitter ? `Play ${sitter}` : "Sit here") : "Play",
      !hasWalked ? `${guide.fresh() ? "Capture moons with monster cards. First to 8 points wins\n" : ""}${touch ? "Tap where you want to go" : "Walk with WASD, the arrow keys or a click"}`
        : eye ? `${touch ? "Tap" : "Click"} the eye to watch this match`
        : near?.kind === "cashier" ? (menu.offer() === "starter" ? "It's free, and you have coins for two boosters" : "Boosters, and single cards to buy and sell")
        : near?.kind === "grader" ? "Cards that look good are worth more with a grade"
        : near?.kind === "lesson" ? "A short round with Barista Bot, who explains it. Stop whenever you like"
        : near?.kind === "tactics" ? (profile?.tactics ? `${profile.tactics} of ${TACTICS.length} done. You go on where you stopped` : `${TACTICS.length} situations, each won by one good idea. For when you know how to play`)
        : near ? (sitter ? `${sitter} is waiting for an opponent` : "Sit down and someone can join you")
        : cup?.sips === 0 ? "Your cup is empty. The trash can is left of the coffee machine, or just drop it"
        : cup?.drink === "cappuccino" ? `${touch ? "Tap Sip" : "Press E"} to drink your cappuccino`
        : guide.fresh() ? "New here? Barista Bot teaches you to play, at the table in the back on the right"
        : menu.offer() === "starter" ? "Your free starter deck is waiting at the counter in the back"
        : menu.offer() === "free" ? "You have a free booster at the counter"
        : menu.offer() ? "You have enough coins for a booster at the counter"
        : "Sit at a table to play. Every match brings coins and a stamp",
    );
  }

  const KEYS: Record<string, string> = {
    KeyW: "up", ArrowUp: "up", KeyS: "down", ArrowDown: "down", KeyA: "left", ArrowLeft: "left", KeyD: "right", ArrowRight: "right",
  };
  addEventListener("keydown", (e) => {
    if (loading.isOpen()) { return; }
    if ((e.key === "Enter" || e.code === "KeyT") && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && !account.isOpen() && !sounds.isOpen()) {
      e.preventDefault(); // or the field starts with a "t"
      return chat.open();
    }
    if (e.code === "KeyF" && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && walking()) { return askToTrade(); }
    if ((e.code === "KeyE" || e.code === "KeyQ") && !e.repeat && !e.ctrlKey && !e.metaKey && !e.altKey && walking()) {
      if (e.code === "KeyQ") { floor?.send("drop"); } else if (scene.lobby.cup()) { floor?.send("sip"); } else if (usable()?.kind === "coffee") { order("cappuccino"); }
      return;
    }
    const key = KEYS[e.code];
    if (!key || e.ctrlKey || e.metaKey || e.altKey) { return; }
    e.preventDefault();
    if (e.repeat) { return; }
    if (booster.isOpen() || grading.isOpen() || account.isOpen() || sounds.isOpen() || trade.isOpen()) { return; }
    if (deckView.isOpen()) {
      if (key === "left" || key === "right") { deckView.turnPage(key === "left" ? -1 : 1); } else { deckView.turnGroup(key === "up" ? -1 : 1); }
      return;
    }
    if (menu.ordering()) { menu.showFloor(); }
    if (!walking()) { return; }
    hasWalked = true;
    errand = null;
    leading = false;
    keys.add(key);
    sendSteering();
  });
  addEventListener("keyup", (e) => { if (keys.delete(KEYS[e.code])) { sendSteering(); } });
  addEventListener("blur", () => { if (keys.size) { halt(); } });

  // ---------------------------------------------------------------- state

  const nameOf = (seat: number) => room.state.sides[seat].name;
  const canAct = () => !watching && match !== null && room !== null && room.state.phase === "playing" && activeSeat(match) === seat;

  const movable = (m: Monster) => canAct() && m.owner === seat
    && [DOCK, 0, 1].some((to) => whyNot(match, seat, { type: "move", monster: m.id, to }) === null);

  /** Stacked Coffee is waiting for a pick: nothing else can be done. */
  const choosing = () => canAct() && looking.length > 0;

  function refresh() {
    const { state } = room;
    if (state.sides?.length !== 2) { return; } // the hand can arrive before the first state
    if (state.phase === "waiting") {
      if (state.patient) { menu.showWaiting("Waiting for a player…", "Your chair is saved, and no bot will come", true); }
      else { menu.showWaiting("Finding an opponent…", `A bot sits down in ${state.seconds}s`, false); }
      return;
    }
    if (state.phase === "choosing") {
      menu.showWaiting("Choose your deck", `You play ${nameOf(1 - seat)}`, null, state.seconds);
      if (state.seconds !== lastSeconds) { lastSeconds = state.seconds; audio.play("timer"); }
      return;
    }
    // someone who plays a bot is the one to follow
    if (watching && !match) { seat = state.sides[0].bot && !state.sides[1].bot ? 1 : 0; }
    if (match?.showdown && state.showdown.moon === -1) { showdownEnd = time; }
    const before = match;
    match = readMatch(state, seat, hand, looking);
    for (const [id, move] of pendingMoves) {
      const m = match.monsters.find((m) => m.id === id);
      if (!m || m.zone !== move.from || time > move.until) { pendingMoves.delete(id); } else { m.zone = move.to; m.order = 60_000; m.used++; }
    }
    if (before && lastPhase !== "over") {
      const zones = new Map(before.monsters.map((m) => [m.id, m.zone]));
      if (match.monsters.some((m) => !zones.has(m.id))) { audio.play("creatureSpawn", { delay: 0.12 }); }
      if (match.monsters.some((m) => zones.has(m.id) && zones.get(m.id) !== m.zone)) { audio.play("creatureMove"); }
    }
    if (menu.root.visible) {
      menu.root.visible = false;
      hud.root.visible = true;
      scene.setMode("match");
      audio.setScene("match");
      tooltip.hide();
    }
    if (state.phase !== lastPhase || state.turn !== lastTurn) {
      if (state.phase === "playing") {
        if (lastPhase === "over") { scene.clear(); scene.setMode("match"); }
        if (state.turn !== lastTurn || lastPhase === "over") {
          say(state.turn === seat && !watching ? "Your turn" : `${nameOf(state.turn)}'s turn`, sideColor(state.turn === seat));
          audio.play("turn", { volume: state.turn === seat ? 1 : THEIRS });
        }
      }
      if (state.phase === "over" && lastPhase) { audio.play(watching || match.winner === seat ? "victory" : "defeat"); }
      if (state.phase !== "playing") { drag = null; press = null; if (touch) { hovered = {}; } }
    }
    scene.sync(match, seat, movable);
    showdownPanel.show(state.phase === "finisher" || state.phase === "over" ? null : match.showdown, seat, watching ? nameOf(seat) : "You", nameOf(1 - seat));
    if (state.phase === "finisher" && lastPhase !== "finisher") { scene.startFinisher(match); }
    lastPhase = state.phase;
    lastTurn = state.turn;
    if (state.seconds !== lastSeconds) {
      lastSeconds = state.seconds;
      if (state.phase === "playing" && lastSeconds > 0 && lastSeconds <= TIMER_SECONDS) { audio.play("timer", { volume: activeSeat(match) === seat ? 1 : THEIRS }); }
    }

    updateActing();
    const tactic = state.tactic ? TACTICS[state.tactic - 1] : null;
    const options = canAct() ? choices() : { cards: false, moves: false, uses: false };
    hud.update(match, {
      seat, names: [...state.sides].map((side) => side.name), seconds: state.seconds, phase: state.phase,
      connected: [...state.sides].map((side) => side.connected), hands: [...state.sides].map((side) => side.hand),
      choosing: choosing(), watching, lesson: state.lesson, tactic: tactic && { number: state.tactic, of: TACTICS.length, name: tactic.name, learned: tactic.learned, missed: tactic.missed },
    }, state.lesson ? "" : advise(options));
    // the hand comes a moment after the state
    if (state.lesson && state.phase === "playing" && (hand.length > 0 || state.sides[seat].hand === 0)) { hint = (tactic ? tacticHint(tactic, match) : lessonHint(match, seat)) ?? hint; }
    coach.show(state.lesson && state.phase !== "finisher" && state.phase !== "over" ? hint?.text ?? null : null);
    if (!tactic) { hud.setRematch(state.sides[seat].rematch ? state.sides[1 - seat].name : null); }
    choice.show(choosing() && !picked ? looking : []);
    if (choosing() || state.phase === "finisher" || state.phase === "over") { deckView.hide(); }
    if (deckView.isOpen()) { showTurn(); }
    syncHand();
    syncLabels();
    const running = state.phase !== "finisher" && state.phase !== "over", local = (x: number, y: number, z: number) => { const at = scene.pointOnScreen(x, y, z); return at && ui.toLocal(at); };
    enemyHand.root.visible = running;
    playLog.root.visible = running && !state.lesson; // the coach is there
    enemyHand.set(state.sides[1 - seat].hand, local(-1.74, 0.15, -1), local(0, 0.3, -1.02));
    playLog.set([...state.plays ?? []], seat, [...state.sides].map((side) => side.name), watching);
    if (!running) { playLog.close(); }
  }

  const usesOfBoth = (m: Monster) => [false, true].flatMap((gear) => usesOf(match, seat, m, gear));
  const acts = (m: Monster) => actionOf(m) !== null || actionOf(m, true) !== null;

  /** Keeps the open Actions up to date, and closes them when they make no sense any more. */
  function updateActing() {
    const m = acting && match.monsters.find((m) => m.id === acting.monster);
    if (!m || m.owner !== seat || choosing() || lastPhase === "finisher" || lastPhase === "over"
      || (acting.aiming && (!canAct() || usesOf(match, seat, m, acting.gear).length === 0))) { acting = null; return; }
    actionPanel.show([false, true].filter((gear) => actionOf(m, gear)).map((gear) => {
      const { id, action } = actionOf(m, gear);
      const problem = !canAct() ? waitReason() : whyNotUse(match, seat, m, gear) ?? (usesOf(match, seat, m, gear).length > 0 ? null
        : action.aim === "table" ? whyNot(match, seat, { type: "activate", monster: m.id, gear }) : "There's no target for it right now");
      return { gear, id, problem };
    }));
  }

  function choices() {
    const moves = match.monsters.some((m) => m.zone === DOCK && movable(m));
    const cards = hand.some((c) => !pendingCards.has(c.id) && playable(c));
    return { cards, moves, uses: match.monsters.some((m) => usesOfBoth(m).length > 0) };
  }

  /** One short line about what to do next. */
  function advise({ cards, moves, uses }: { cards: boolean; moves: boolean; uses: boolean }): string {
    if (watching) { return room.state.phase === "playing" ? `${nameOf(activeSeat(match))}'s move` : ""; }
    if (!canAct() || choosing()) { return ""; }
    if (acting?.aiming) { return "Pick a target for the Action"; }
    if (match.showdown) {
      if (moves) { return "Drag in more monsters, or pass"; }
      if (uses) { return cards ? "Play a Showdown Trick, use an Action, or pass" : "Click a monster for its Action, or pass"; }
      return cards ? "Play a Showdown Trick, or pass" : "No Trick to play. Pass";
    }
    if (moves) { return "Drag a glowing monster to a moon"; }
    if (cards) { return "Drag a card onto the table"; }
    if (uses) { return "Click a monster to use its Action"; }
    if (hand.length > 0 && hand.every(({ card }) => costOf(match, seat, CARDS[card]) > match.sides[seat].energy)) { return "Your cards cost more energy than you have. End your turn"; }
    return "Nothing left to do. End your turn";
  }

  /** Every way this card could be played right now. */
  function targets(card: HandCard): PlayAction[] {
    const play = { type: "play" as const, card: card.id };
    const { aim } = CARDS[card.card];
    const all: PlayAction[] = aim === "table" ? [play]
      : aim === "moon" ? match.moons.map((_, moon) => ({ ...play, moon }))
      : match.monsters.map((m) => ({ ...play, monster: m.id }));
    return all.filter((action) => whyNot(match, seat, action) === null);
  }
  const playable = (card: HandCard) => canAct() && targets(card).length > 0;

  /** Why a card can't be played right now, or null when it can. If it has nothing to be aimed at, it says so unless every try fails the same way. */
  function problemWith(card: HandCard): string | null {
    if (!canAct()) { return !match.showdown && CARDS[card.card].showdown ? "Wait for your turn, or for a showdown" : waitReason(); }
    const reason = whyNotCard(match, seat, card.card);
    if (reason || targets(card).length > 0) { return reason; }
    const play = { type: "play" as const, card: card.id };
    const { aim } = CARDS[card.card];
    if (aim === "table") { return whyNot(match, seat, play); }
    const tries = aim === "moon" ? match.moons.map((_, moon) => whyNot(match, seat, { ...play, moon }))
      : match.monsters.filter((m) => (m.owner === seat) === (aim === "ally")).map((m) => whyNot(match, seat, { ...play, monster: m.id }));
    return new Set(tries).size === 1 ? tries[0] : "There's no target for it right now";
  }

  /** Says why something can't be done. */
  function refuse(reason: string) { hud.refuse(reason); audio.play("error"); }

  function send(action: Action) {
    const reason = whyNot(match, seat, action);
    if (reason) { return refuse(reason); }
    if (action.type === "pick") {
      picked = true;
    } else if (action.type === "play") {
      pendingCards.set(action.card, time + 1);
    } else if (action.type === "move") {
      pendingMoves.set(action.monster, { to: action.to, from: match.monsters.find((m) => m.id === action.monster).zone, until: time + 1 });
    }
    room.send("act", action);
    dirty = true;
  }

  function endTurn() {
    if (choosing()) { return refuse("Pick a card to keep first"); }
    if (!canAct()) { return; }
    if (match.showdown) { return send({ type: "pass" }); }
    if (time - showdownEnd > 1) { room.send("endTurn"); }
  }

  const say = (text: string, color: number) => {
    if (color === COLORS.danger) { audio.play("error"); }
    if (hud.root.visible) { return hud.say(text, color); }
    notice.text = text;
    notice.style.fill = color;
    noticeTime = 3;
  };
  const notice = label("", 22, { stroke: { color: COLORS.space, width: 6 } });
  notice.anchor.set(0.5);
  let noticeTime = 0;
  over.addChild(notice);

  // ---------------------------------------------------------------- events

  function float(text: string, at: Point | null, color: number, fontSize = 34, hit = false) {
    if (!at) { return; }
    const node = label(text, fontSize, { fontWeight: "900", fill: color, stroke: { color: COLORS.space, width: 7 } });
    node.anchor.set(0.5);
    ui.toLocal(at, undefined, node.position);
    labels.addChild(node);
    floaters.push({ text: node, life: 1.3, side: hit ? (Math.random() - 0.5) * 90 : 0, pop: hit ? 1 : 0 });
  }

  function showDamage(id: number, amount: number) {
    const m = match.monsters.find((m) => m.id === id);
    if (m) { strike(m, amount, m.damage + amount >= powerOf(match, m)); }
  }

  function strike(m: Monster, amount: number, lethal: boolean) {
    const { id } = m;
    scene.hit(id, amount, lethal);
    float(`-${amount}`, scene.pieceOnScreen(id, 0.8), lethal ? COLORS.lamp : COLORS.danger, Math.min(62, 34 + amount * 3) + (lethal ? 6 : 0), true);
    if (powers.has(id)) { powers.get(id).jolt = 1; }
    if (m.zone !== DOCK) { moonLabels[m.zone].jolt = 1; }
  }

  /** As Deathskull in Space Wood is played, damage waits until its swarm lands. Returns the events to show at once. */
  function showSwarm(events: GameEvent[]): GameEvent[] {
    const play = events.find((e) => e.type === "play" && e.card === "cindra-skull");
    if (!match || play?.type !== "play") { return events; }
    const blows = new Map<number, (() => void)[]>(), taken = new Map<number, number>();
    for (const event of events) {
      const m = (event.type === "damage" || event.type === "block") && match.monsters.find((m) => m.id === event.monster);
      if (!m) { continue; }
      const all = blows.get(m.id) ?? [];
      if (event.type === "damage") {
        const damage = (taken.get(m.id) ?? m.damage) + event.amount, lethal = damage >= powerOf(match, m);
        taken.set(m.id, damage);
        all.push(() => strike(m, event.amount, lethal));
      } else {
        all.push(() => showEvent(event));
      }
      blows.set(m.id, all);
    }
    audio.play("swarm");
    scene.swarm(play.monster, [...blows].map(([id, all]) => {
      struck.add(id);
      return { id, land: () => { struck.delete(id); dirty = true; if (match) { for (const blow of all) { blow(); } } } };
    }));
    return events.filter((e) => e.type !== "damage" && e.type !== "block");
  }

  /** As Deny or Thunder Bolt destroys a monster, that waits until it's struck. Returns the events to show at once. */
  function showDenial(events: GameEvent[]): GameEvent[] {
    const deny = events.find((e) => ((e.type === "play" && !match?.showdown) || (e.type === "resolve" && !e.fizzled)) && (e.card === "mosshara-deny" || e.card === "cafe-thunder"));
    if (!match || (deny?.type !== "play" && deny?.type !== "resolve")) { return events; }
    const m = match.monsters.find((m) => m.id === deny.monster);
    if (!m) { return events; }
    const blows = events.filter((e) => e.type === "damage").filter((e) => e.monster === m.id);
    struck.add(m.id);
    const land = () => {
      struck.delete(m.id);
      dirty = true;
      if (match) { for (const blow of blows) { strike(m, blow.amount, true); } }
    };
    const thunder = deny.card === "cafe-thunder";
    audio.play(thunder ? "thunder" : "deny");
    if (thunder) { scene.thunder(m.id, land); } else { scene.deny(m.id, deny.seat, land); }
    return events.filter((e) => e.type !== "damage" || e.monster !== m.id);
  }

  /** As Horizon's Edge destroys monsters, that waits until its cut goes through. Returns the events to show at once. */
  function showSevering(events: GameEvent[]): GameEvent[] {
    const cut = events.findIndex((e) => e.type === "trigger" && e.card === "cafe-sword");
    if (cut === -1 || !match) { return events; }
    // the server says who it hit just before
    const blows = events.slice(events.slice(0, cut).findLastIndex((e) => e.type !== "damage") + 1, cut).filter((e) => e.type === "damage");
    const { monsters } = match, hit = blows.flatMap(({ monster, amount }) => { const m = monsters.find((m) => m.id === monster); return m ? [{ m, amount }] : []; });
    if (!hit.length) { return events; }
    audio.play("sever");
    for (const { m } of hit) { struck.add(m.id); }
    scene.sever(hit.map(({ m }) => m.id), () => {
      for (const { m } of hit) { struck.delete(m.id); }
      dirty = true;
      if (match) { for (const { m, amount } of hit) { strike(m, amount, true); } }
    });
    return events.filter((e) => e.type !== "damage" || !blows.includes(e));
  }

  /** Says who won the clash, and lets the winners cheer. The match still shows both sides as they went in. */
  function showClashResult(events: GameEvent[]) {
    if (clashing === -1 || !match || !events.some((e) => e.type === "damage" || e.type === "block")) { return; }
    // by who is left standing: Shields, Armor and Daze can turn it against the higher total
    const left = (who: number) => at(match, clashing, who).filter((m) => m.damage < powerOf(match, m)
      - events.reduce((sum, e) => sum + (e.type === "damage" && e.monster === m.id ? e.amount : 0), 0)).length > 0;
    const mine = left(seat), theirs = left(1 - seat);
    if (mine && theirs) {
      verdict = { text: "Both sides held! Attackers go home", color: COLORS.lamp, wait: 0.5 };
    } else if (!mine && !theirs) {
      verdict = { text: "Everyone's down!", color: COLORS.lamp, wait: 0.5 };
    } else {
      verdict = { text: watching ? `${nameOf(mine ? seat : 1 - seat)} wins the clash!` : mine ? "Clash won!" : "Clash lost", color: sideColor(mine), wait: 0.5 };
      for (const m of at(match, clashing, mine ? seat : 1 - seat)) { scene.cheer(m.id); }
    }
    clashing = -1;
  }

  /** What Tricks and Gear look like as they take effect. A Trick that happens twice is seen twice. */
  function showSpells(events: GameEvent[]) {
    if (!match) { return; }
    for (const event of events) {
      const look = spellIn(event, match.showdown !== null);
      if (look && "seat" in event) { scene.spell(look, castOf(look, event, events, match), event.type === "echo" ? 0.5 : 0); }
    }
  }

  function showEvent(event: GameEvent) {
    if (!match) { return; }
    if (event.type === "play") { audio.play("cardPlay"); }
    if (event.type === "play" && event.card === "vitrix-star") { scene.starlight(); }
    if (event.type === "showdown") {
      hud.say("Showdown!", COLORS.lamp);
    } else if (event.type === "resolve") {
      const about = event.monster ?? (event.source !== -1 ? event.source : undefined);
      const where = about !== undefined ? scene.pieceOnScreen(about, 2) : scene.moonOnScreen(event.moon ?? match.showdown?.moon ?? 0);
      float(CARDS[event.card].name, where, sideColor(event.seat === seat), 26);
      if (event.fizzled) { hud.refuse(`${CARDS[event.card].name} lost its target`); }
    } else if (event.type === "activate") {
      float("Action", scene.pieceOnScreen(event.monster, 1.6), COLORS.lamp, 24);
    } else if (event.type === "clash") {
      clashing = event.moon;
      scene.lunge(match, event.moon);
    } else if (event.type === "trigger") {
      if (event.trigger === "attacking") { scene.jab(event.monster); }
      float((event.ability ? KEYWORDS[event.ability] : TRIGGERS[event.trigger]).name, scene.pieceOnScreen(event.monster, 1.6), COLORS.lamp, 22);
    } else if (event.type === "damage") {
      showDamage(event.monster, event.amount);
    } else if (event.type === "block") {
      scene.block(event.monster);
      float("Blocked", scene.pieceOnScreen(event.monster, 0.8), COLORS.shield, 28);
    } else if (event.type === "echo") {
      float(`${CARDS[event.card].name} again`, event.monster !== undefined ? scene.pieceOnScreen(event.monster, 1.6) : scene.moonOnScreen(event.moon ?? match.showdown?.moon ?? 0), sideColor(event.seat === seat), 24);
    } else if (event.type === "saved") {
      float("Saved", scene.pieceOnScreen(event.monster, 1.2), COLORS.shield, 26);
    } else if (event.type === "capture") {
      scene.celebrate(event.moon, sideColor(event.seat === seat));
      float("Captured +1", scene.moonOnScreen(event.moon), sideColor(event.seat === seat));
    } else if (event.type === "hold") {
      float("Held +1", scene.moonOnScreen(event.moon), sideColor(event.seat === seat), 28);
    }
  }

  /** Shows the enemy's cards behind these events: what they played, and monsters whose effect went off. */
  function showCauses(events: GameEvent[]) {
    if (!match) { return; }
    const theirs = (who: number) => who !== seat || watching;
    const show = (event: { seat: number; card: string; look?: string; monster?: number; moon?: number }, caption: string) => {
      const { monster, moon } = event;
      const spot: Spot | null = monster === undefined && moon === undefined ? null
        : { monster, moon, last: (monster !== undefined ? scene.pieceOnScreen(monster, 0.3) : scene.moonOnScreen(moon))?.clone() ?? null };
      played.show({ card: event.card, look: event.look, caption, color: sideColor(event.seat === seat), spot });
    };
    const reacted = new Set<string>();
    for (const event of events) {
      // keywords only change the monster itself, and "On Play" comes with the card that was played
      if (event.type !== "trigger" || event.ability || event.trigger === "played" || !theirs(event.seat)) { continue; }
      const key = `${event.seat}/${event.card}/${event.trigger}`;
      if (!reacted.has(key)) { show(event, TRIGGERS[event.trigger].name); }
      reacted.add(key);
    }
    // last, so it's in front of the monsters that reacted to it
    for (const event of events) {
      if (event.type === "resolve" && theirs(event.seat)) {
        const action = event.source !== -1;
        show(action ? { ...event, monster: event.monster ?? event.source } : event, event.fizzled ? "Lost its target" : `${nameOf(event.seat)}'s ${action ? "Action" : "Trick"}`);
      } else if (event.type === "activate" && theirs(event.seat) && !event.waits) {
        show({ ...event, monster: event.target ?? event.monster }, `${nameOf(event.seat)}'s Action`);
      } else if (event.type === "play" && theirs(event.seat) && !match.showdown) { // the chain shows the others
        show(event, `${nameOf(event.seat)} plays`);
      }
    }
  }

  // ---------------------------------------------------------------- hand, labels and preview

  function syncHand() {
    const ids = new Set(hand.map((c) => c.id));
    for (const id of pendingCards.keys()) { if (!ids.has(id)) { pendingCards.delete(id); } }
    for (let i = handSprites.length - 1; i >= 0; i--) {
      if (!ids.has(handSprites[i].id)) {
        const [gone] = handSprites.splice(i, 1);
        if (hovered.card === gone) { hovered = {}; }
        if (drag?.kind === "card" && drag.card === gone) { drag = null; }
        gone.sprite.destroy();
      }
    }
    let drawn = 0;
    for (const { id, card, look } of hand) {
      if (handSprites.some((h) => h.id === id)) { continue; }
      audio.play("cardDraw", { delay: drawn++ * 0.12 });
      const sprite = art.view(card, readLook(look));
      sprite.position.set(size.width + 120, size.height);
      handLayer.addChild(sprite);
      handSprites.push({ id, card, look, sprite, x: 0, y: 0, scale: CARD_SCALE, price: null });
    }
    for (const h of handSprites) {
      h.sprite.tint = playable(h) ? 0xffffff : 0x8a8098;
      // a Trick that's cheaper right now shows that over its printed cost
      const card = CARDS[h.card], cost = watching ? card.cost : costOf(match, seat, card);
      if ((h.price?.cost ?? card.cost) === cost) { continue; }
      h.price?.node.destroy({ children: true });
      h.price = null;
      if (cost === card.cost) { continue; }
      const node = new Container({ x: 42 - CARD_WIDTH / 2, y: 42 - CARD_HEIGHT / 2 });
      const text = label(String(cost), 38, { fontWeight: "900", fill: COLORS.ink });
      text.anchor.set(0.5);
      node.addChild(new Graphics().circle(0, 0, 32).fill(COLORS.panel).circle(0, 0, 28).fill(CHEAPER), text);
      h.sprite.addChild(node);
      h.price = { cost, node };
    }
  }

  function syncLabels() {
    const alive = new Set(match.monsters.map((m) => m.id));
    for (const [id, { root }] of powers) {
      if (!alive.has(id) && !struck.has(id)) { root.destroy({ children: true }); powers.delete(id); }
    }
    for (const m of match.monsters) {
      let entry = powers.get(m.id);
      if (!entry) {
        const root = new Container();
        const text = label("", 32, { fontWeight: "900", stroke: { color: COLORS.space, width: 7 } });
        const note = label("", 14, { fill: COLORS.muted, stroke: { color: COLORS.space, width: 5 } });
        text.anchor.set(0.5);
        note.anchor.set(0.5);
        note.position.y = -24;
        const bolt = new Graphics({ x: 30, y: -6 });
        const armor = new Container({ x: -32, y: -2 });
        const plates = label("", 17, { fontWeight: "900", fill: COLORS.ink });
        plates.anchor.set(0.5);
        armor.addChild(new Graphics().poly([-14, -13, 0, -17, 14, -13, 13, 4, 0, 17, -13, 4]).fill(COLORS.shield).stroke({ width: 3, color: COLORS.space }), plates);
        // the hood of someone in Stealth
        const sign = new Graphics({ y: -4 }).circle(0, 0, 14).fill(COLORS.space).circle(0, 0, 12).fill(STEALTH).poly([9, 3, 17, 0, 15, 8]).fill(STEALTH)
          .roundRect(-9, -5, 18, 8, 4).fill(COLORS.text).circle(-4, -1, 2.2).circle(4, -1, 2.2).fill(COLORS.space);
        root.addChild(text, note, bolt, armor, sign);
        labels.addChild(root);
        entry = { root, text, note, bolt, armor, sign, jolt: 0 };
        powers.set(m.id, entry);
      }
      if (struck.has(m.id)) { continue; }
      const power = powerOf(match, m);
      entry.text.text = String(power - m.damage);
      entry.text.style.fill = m.damage > 0 ? COLORS.danger : power > CARDS[m.card].power ? 0xa8f0a0 : power < CARDS[m.card].power ? 0xc9a6ff : COLORS.text;
      // a spark for who has an Action, lit while it can be used
      entry.bolt.visible = acts(m);
      if (entry.bolt.visible) {
        const lit = m.owner === seat && canAct() && usesOfBoth(m).length > 0;
        entry.bolt.clear().circle(0, 0, 12).fill(lit ? COLORS.lamp : COLORS.panel).stroke({ width: 2, color: lit ? COLORS.text : COLORS.line })
          .poly([2, -9, -6, 2, -1, 2, -2, 9, 6, -2, 1, -2]).fill(lit ? COLORS.ink : COLORS.muted);
      }
      entry.note.text = m.dazed ? "dazed" : m.pinned ? "pinned" : m.tired ? "zzz" : "";
      entry.armor.visible = m.armor > 0;
      if (entry.armor.visible) { (entry.armor.children[1] as Text).text = String(m.armor); }
      entry.sign.visible = hidden(m, 1 - m.owner);
      entry.sign.x = entry.armor.visible ? -62 : -34;
    }
    match.moons.forEach((moon, i) => {
      const { root, back, text } = moonLabels[i];
      const mine = totalPower(match, i, seat), theirs = totalPower(match, i, 1 - seat);
      const contested = at(match, i, 0).length > 0 && at(match, i, 1).length > 0;
      root.visible = room.state.phase !== "finisher" && room.state.phase !== "over";
      const owner = moon.holder === -1 ? "" : watching ? nameOf(moon.holder) : moon.holder === seat ? "Yours" : "Theirs";
      text.text = contested ? `${mine} vs ${theirs}` : owner ? owner : at(match, i, seat).length || (watching && at(match, i, 1 - seat).length) ? "Capturing" : "Free";
      const color = contested ? (mine > theirs ? COLORS.teal : mine < theirs ? COLORS.pink : COLORS.lamp)
        : moon.holder !== -1 ? sideColor(moon.holder === seat) : COLORS.muted;
      text.style.fill = color;
      const width = text.width + 24;
      back.clear().roundRect(-width / 2, -15, width, 30, 15).fill({ color: COLORS.panel, alpha: 0.9 }).stroke({ width: 2, color });
    });
  }

  function describe(m: Monster): string {
    const notes: string[] = m.owner === seat && stateNote(m.card) ? [stateNote(m.card)] : [];
    if (m.grown) { notes.push(`Grow: +${m.grown} so far`); }
    if (m.bonus) { notes.push(m.bonus > 0 ? `Boost: +${m.bonus}` : `Weaken: ${m.bonus}`); }
    if (m.surge) { notes.push(`${m.surge > 0 ? "Surge: +" : ""}${m.surge} ${m.surge > 0 ? "" : "Power "}this turn`); }
    if (m.armor) { notes.push(`Armor: takes the next ${m.armor} damage`); }
    if (m.dazed) { notes.push("Dazed: deals no clash damage this turn"); }
    if (m.fate) { notes.push(m.fate === 1 ? "Safety Net: goes to its dock instead of being destroyed" : "Return Ticket: goes back to its owner's hand if it's destroyed"); }
    if (m.shielded) { notes.push("Shield: blocks the next damage"); }
    if (m.zone !== DOCK && match.moons[m.zone].shadow & (1 << m.owner)) { notes.push("Long Shadow +2"); }
    if (hidden(m, 1 - m.owner)) { notes.push(m.owner === seat ? "In Stealth: the enemy can't target it until it's on a moon. You can" : "In Stealth: you can't target it until it's on a moon"); }
    if (m.pinned) { notes.push("Pinned: can't move on its next turn"); }
    else if (m.owner === seat && match.turn === seat && !match.showdown) {
      notes.push(m.tired ? "Resting. Ready next turn" : movesLeft(m) > 0 ? "Ready to move" : "Already moved");
    }
    return notes.join("\n");
  }

  // ---------------------------------------------------------------- pointer

  function cardUnder(p: Point): HandSprite | undefined {
    const at = ui.toLocal(p);
    const inside = (h: HandSprite, scale: number) =>
      Math.abs(at.x - h.sprite.x) < (CARD_WIDTH * scale) / 2 && at.y > h.sprite.y - (CARD_HEIGHT * scale) / 2;
    if (hovered.card && inside(hovered.card, hovered.card.sprite.scale.x) && Math.abs(at.x - hovered.card.x) < CARD_WIDTH * CARD_SCALE * 0.55) { return hovered.card; }
    return handSprites.findLast((h) => !pendingCards.has(h.id) && inside(h, CARD_SCALE));
  }

  function monsterUnder(p: Point, accept: (id: number) => boolean = () => true): number | undefined {
    let best: number | undefined;
    let bestDistance = 46 * ui.scale.x;
    for (const id of scene.pieces.keys()) {
      const at = accept(id) && scene.pieceOnScreen(id, 0.45);
      const distance = at ? Math.hypot(at.x - p.x, at.y - p.y) : Infinity;
      if (distance < bestDistance) { best = id; bestDistance = distance; }
    }
    return best;
  }

  app.stage.eventMode = "static";
  app.stage.on("globalpointermove", (e) => {
    if (!e.isPrimary) { return; }
    pointer.copyFrom(e.global);
    if (!match || deckView.isOpen()) { return; }
    if (e.pointerType === "touch") { return slide(); }
    touch = false;
    if (!drag && match && !(acting && !acting.aiming)) { hovered = pick(); }
  });
  /** A held finger reads cards: sideways goes to the next card, up picks it up. */
  function slide() {
    if (!press || !match) { return; }
    const up = (press.y - pointer.y) / ui.scale.x, side = Math.abs(pointer.x - press.x) / ui.scale.x;
    if (hovered.card) {
      if (up > 50) { press = null; return startDrag(); }
      const next = side > up && cardUnder(pointer);
      if (next && next !== hovered.card) { hovered = { card: next }; press.copyFrom(pointer); }
    } else if (hovered.monster !== undefined && Math.hypot(up, side) > 24) {
      press = null;
      startDrag();
    }
  }
  const pick = () => {
    if (lastPhase === "over" || lastPhase === "finisher") { return {}; }
    const card = cardUnder(pointer);
    return card ? { card } : choosing() ? {} : { monster: monsterUnder(pointer) };
  };
  app.stage.on("pointerdown", (e) => {
    playLog.close();
    if (e.button !== 0 || !e.isPrimary) { return; }
    pointer.copyFrom(e.global);
    touch = e.pointerType === "touch";
    if (!match) {
      if (!walking()) { return; }
      const eye = scene.lobby.eyeUnder(pointer);
      if (eye !== -1) { return watch(eye); }
      const someone = scene.lobby.guestUnder(pointer);
      if (someone) { tapped = someone; return; }
      tapped = null;
      const target = scene.lobby.under(pointer)?.target;
      if (target) { goTo(target); } else { leading = true; lead(); }
      return;
    }
    if (acting?.aiming) {
      const user = match.monsters.find((m) => m.id === acting.monster);
      const uses = user ? usesOf(match, seat, user, acting.gear) : [];
      const target = monsterUnder(pointer, (id) => uses.some((use) => use.target === id));
      const use = target !== undefined && uses.find((use) => use.target === target);
      acting = null;
      dirty = true;
      if (use) { send(use); }
      return;
    }
    acting = null;
    hovered = pick();
    clicked = hovered.monster === undefined ? null : { monster: hovered.monster, x: pointer.x, y: pointer.y, time };
    if (touch && (hovered.card || hovered.monster !== undefined)) { press = pointer.clone(); return; }
    startDrag();
  });
  function startDrag() {
    if (watching) { return; }
    if (choosing()) { return refuse("Pick a card to keep first"); }
    if (hovered.card) {
      if (!canAct()) { return refuse(waitReason()); }
      const reason = whyNotCard(match, seat, hovered.card.card);
      if (reason) { return refuse(reason); }
      drag = { kind: "card", card: hovered.card };
      audio.play("cardDraw", { volume: 0.6 });
    } else if (hovered.monster !== undefined) {
      const m = match.monsters.find((m) => m.id === hovered.monster);
      if (!m || m.owner !== seat) { return; }
      const reason = whyNot(match, seat, { type: "move", monster: m.id, to: match.showdown?.moon ?? (m.zone === DOCK ? 0 : DOCK) });
      // a full left moon is no reason to refuse picking the monster up
      if (reason && (!canAct() || match.showdown || movesLeft(m) === 0)) {
        if (!acts(m)) { refuse(reason); } // a click opens its Actions, which say what's possible
        return;
      }
      drag = { kind: "monster", id: m.id };
    }
  }
  const waitReason = () => !match.showdown ? "Wait for your turn" : match.showdown.done ? "The clash is starting" : "Wait for them to respond or pass";
  const drop = () => {
    if (!drag || !match) { return; }
    const dropped = drag;
    drag = null;
    hovered = {};
    if (dropped.kind === "monster") {
      const to = scene.zoneAt(pointer);
      const m = match.monsters.find((m) => m.id === dropped.id);
      if (m && to !== null && to !== m.zone) { send({ type: "move", monster: m.id, to }); }
      return;
    }
    const action = aimAt(dropped.card);
    if (action) { return send(action); }
    if (ui.toLocal(pointer).y < size.height - 190) {
      const { aim } = CARDS[dropped.card.card];
      refuse(problemWith(dropped.card) ?? (aim === "moon" ? "Drop it on a moon" : aim === "ally" ? "Drop it on one of your monsters" : aim === "enemyOnMoon" ? "Drop it on an enemy on a moon" : "Drop it on an enemy"));
    }
  };
  const release = (e: { isPrimary: boolean }) => {
    if (!e.isPrimary) { return; }
    drop();
    letGo();
    const start = clicked;
    clicked = null;
    const m = start && match?.monsters.find((m) => m.id === start.monster);
    // holding a finger on it only reads it
    if (!m || watching || m.owner !== seat || !acts(m) || Math.hypot(pointer.x - start.x, pointer.y - start.y) > 12 || (touch && time - start.time > 0.6)) { return; }
    acting = { monster: m.id, gear: false, aiming: false };
    if (!touch) { hovered = { monster: m.id }; }
    dirty = true;
  };
  const letGo = () => {
    press = null;
    leading = false;
    if (touch) { hovered = {}; }
  };
  app.stage.on("pointerup", release);
  app.stage.on("pointerupoutside", release);
  // The phone took the touch away (a call, a system gesture): nothing gets played
  addEventListener("pointercancel", (e) => {
    if (!e.isPrimary) { return; }
    drag = null;
    choice.release();
    letGo();
  });
  app.canvas.addEventListener("contextmenu", (e) => { if (touch) { e.preventDefault(); } });

  /** What dropping the card here would do, or null. */
  function aimAt(card: HandSprite): PlayAction | null {
    const options = targets(card);
    if (ui.toLocal(pointer).y > size.height - 190) { return null; }
    const { aim } = CARDS[card.card];
    if (aim === "table") { return options[0] ?? null; }
    if (aim === "moon") {
      const zone = scene.zoneAt(pointer);
      return options.find((o) => o.moon === zone) ?? null;
    }
    const id = monsterUnder(pointer, (id) => options.some((o) => o.monster === id));
    return options.find((o) => o.monster === id) ?? null;
  }

  addEventListener("keydown", (e) => {
    if (loading.isOpen()) { return; }
    if (sounds.isOpen()) { if (e.code === "Escape") { sounds.close(); } return; }
    if (e.code === "Escape") {
      if (watching) { return leaveTable(); }
      if (acting) { acting = null; dirty = true; return; }
      if (grading.isOpen()) { return grading.press(); }
      if (trade.isOpen()) { return trade.escape(); }
      if (menu.ordering() && !covered()) { return menu.showFloor(); }
      if (account.isOpen()) { account.close(); } else { deckView.leave(); }
    }
    if (e.repeat || e.code !== "Space") { return; }
    e.preventDefault();
    if (account.isOpen()) { return; }
    if (grading.isOpen()) { grading.press(); }
    else if (trade.isOpen()) { trade.press(); }
    else if (booster.isOpen()) { booster.press(); }
    else if (deckView.isOpen()) { deckView.leave(); }
    else if (menu.root.visible) { audio.play("click"); menu.press(); }
    else if (lastPhase !== "over") { endTurn(); }
  });

  // ---------------------------------------------------------------- every frame

  /** Rings the moon being fought for, and what each waiting Trick is aimed at. */
  function drawShowdown() {
    if (!match?.showdown || lastPhase === "finisher" || lastPhase === "over") { return; }
    const scale = ui.scale.x;
    const ring = (p: Point | null, radius: number, color: number) => {
      if (p) { aim.ellipse(p.x, p.y, radius * scale, radius * 0.66 * scale).stroke({ width: 4 * scale, color, alpha: 0.75 + 0.25 * Math.sin(time * 5) }); }
    };
    ring(scene.moonOnScreen(match.showdown.moon), 128, COLORS.lamp);
    for (const { seat: owner, monster: target, moon, source } of match.showdown.chain) {
      const monster = target >= 0 ? target : source;
      ring(monster >= 0 ? scene.pieceOnScreen(monster, 0.3) : scene.moonOnScreen(moon >= 0 ? moon : match.showdown.moon), monster >= 0 ? 46 : 112, sideColor(owner === seat));
    }
  }

  /** Leads from the enemy's card to what it's about. */
  function drawCause() {
    const front = played.front();
    if (!front?.spot || deckView.isOpen()) { return; }
    const { monster, moon, last } = front.spot;
    const to = (monster !== undefined ? scene.pieceOnScreen(monster, 0.3) : scene.moonOnScreen(moon)) ?? last;
    if (!to) { return; }
    const scale = ui.scale.x;
    const from = ui.toGlobal({ x: front.x, y: front.y });
    const radius = (monster !== undefined ? 46 : 112) * scale;
    const bend = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 50 * scale };
    const length = Math.hypot(to.x - bend.x, (to.y - bend.y) / 0.66);
    const end = { x: to.x + ((bend.x - to.x) / length) * radius, y: to.y + ((bend.y - to.y) / length) * radius };
    aim.moveTo(from.x, from.y).quadraticCurveTo(bend.x, bend.y, end.x, end.y).stroke({ width: 5 * scale, color: front.color, alpha: 0.8 * front.alpha, cap: "round" });
    aim.ellipse(to.x, to.y, radius, radius * 0.66).stroke({ width: 4 * scale, color: front.color, alpha: front.alpha });
  }

  /** In the lesson: dots run from what to take to where it goes, or a frame pulsates around the main button. */
  function drawHint() {
    if (!hint?.action || !match || drag || acting || !canAct() || deckView.isOpen() || pendingCards.size || pendingMoves.size) { return; }
    const scale = ui.scale.x, pulse = 0.65 + 0.35 * Math.sin(time * 5), { action } = hint;
    if (action === "end") {
      const { x, y, width, height } = hud.endBounds(), out = (5 + pulse * 5) * scale;
      aim.roundRect(x - out, y - out, width + out * 2, height + out * 2, 22 * scale).stroke({ width: 4 * scale, color: COLORS.teal, alpha: pulse });
      return;
    }
    const home = scene.pointOnScreen(0, 0, 1.02)?.clone();
    let from: { x: number; y: number }, to: Point, radius: number;
    if (action.type === "move") {
      from = scene.pieceOnScreen(action.monster, 0.5)?.clone();
      to = action.to === DOCK ? home : scene.moonOnScreen(action.to)?.clone();
      radius = action.to === DOCK ? 200 : 118;
    } else if (action.type === "play") {
      const card = handSprites.find((h) => h.id === action.card);
      if (hovered.card || !card) { return; } // reading it
      from = ui.toGlobal({ x: card.sprite.x, y: card.sprite.y - CARD_HEIGHT * CARD_SCALE * 0.4 });
      to = action.monster === undefined ? home : scene.pieceOnScreen(action.monster, 0.3)?.clone();
      radius = action.monster === undefined ? 90 : 46;
    }
    if (!from || !to) { return; }
    aim.ellipse(to.x, to.y, radius * scale, radius * 0.66 * scale).stroke({ width: 4 * scale, color: COLORS.teal, alpha: pulse });
    const bend = { x: (from.x + to.x) / 2, y: Math.min(from.y, to.y) - 40 * scale };
    for (let i = 0; i < 9; i++) {
      const t = (i / 9 + time * 0.45) % 1, u = 1 - t;
      aim.circle(u * u * from.x + 2 * u * t * bend.x + t * t * to.x, u * u * from.y + 2 * u * t * bend.y + t * t * to.y, (3.5 + t * 3) * scale).fill({ color: COLORS.teal, alpha: Math.sin(t * Math.PI) });
    }
  }

  function drawAim() {
    aim.clear();
    if (tooltip.covers()) { return; }
    drawShowdown();
    drawCause();
    drawHint();
    if (!match || (!drag && !acting?.aiming)) { return; }
    const scale = ui.scale.x;
    const mark = (p: Point | null, radius: number, on: boolean) => {
      if (p) { aim.ellipse(p.x, p.y, radius * scale, radius * 0.66 * scale).stroke({ width: (on ? 5 : 3) * scale, color: on ? COLORS.lamp : COLORS.text, alpha: on ? 1 : 0.45 }); }
    };
    if (!drag) {
      const user = match.monsters.find((m) => m.id === acting.monster);
      const uses = user ? usesOf(match, seat, user, acting.gear) : [];
      const over = monsterUnder(pointer, (id) => uses.some(({ target }) => target === id));
      for (const { target } of uses) { mark(scene.pieceOnScreen(target, 0.3), 42, target === over); }
      return;
    }
    if (drag.kind === "monster") {
      const over = scene.zoneAt(pointer);
      const { id } = drag;
      for (const to of [0, 1]) {
        if (whyNot(match, seat, { type: "move", monster: id, to }) === null) { mark(scene.moonOnScreen(to), 118, over === to); }
      }
      if (whyNot(match, seat, { type: "move", monster: id, to: DOCK }) === null) { mark(scene.pointOnScreen(0, 0, 1.02), 200, over === DOCK); }
      return;
    }
    const chosen = aimAt(drag.card);
    const { aim: kind } = CARDS[drag.card.card];
    if (kind === "table") { return mark(scene.pointOnScreen(0, 0, 1.02), 230, chosen !== null); }
    for (const option of targets(drag.card)) {
      if (option.moon !== undefined) { mark(scene.moonOnScreen(option.moon), 118, chosen?.moon === option.moon); }
      else { mark(scene.pieceOnScreen(option.monster, 0.3), 42, chosen?.monster === option.monster); }
    }
  }

  function drawFinisher() {
    lines.clear();
    const strength = scene.finisherFreeze();
    if (strength === 0) { return; }
    const { width, height } = app.screen;
    const reach = Math.hypot(width, height);
    for (let i = 0; i < 64; i++) {
      const angle = (i / 64) * Math.PI * 2 + Math.sin(i * 12.9) * 0.05;
      const inner = reach * (0.25 + 0.09 * Math.sin(i * 7.7 + Math.floor(time * 18) * 1.7));
      const spread = 0.008 + 0.014 * Math.abs(Math.sin(i * 3.3));
      const x = width / 2, y = height * 0.5;
      lines.poly([
        x + Math.cos(angle) * inner, y + Math.sin(angle) * inner,
        x + Math.cos(angle - spread) * reach, y + Math.sin(angle - spread) * reach,
        x + Math.cos(angle + spread) * reach, y + Math.sin(angle + spread) * reach,
      ]).fill({ color: i % 3 ? COLORS.text : COLORS.lamp, alpha: 0.75 * strength });
    }
  }

  function placeHand(dt: number) {
    const ease = 1 - Math.exp(-14 * dt);
    const visible = handSprites.filter((h) => !pendingCards.has(h.id));
    const cardWidth = CARD_WIDTH * CARD_SCALE;
    // on an upright phone it starts beside the energy, or the cards would be slivers
    const narrow = size.width < 960, room = narrow ? size.width - 256 : Math.max(200, size.width - 500);
    const gap = Math.min(cardWidth + 8, (room - cardWidth) / Math.max(1, visible.length - 1));
    const hide = lastPhase === "finisher" || lastPhase === "over";
    for (const h of handSprites) {
      const i = visible.indexOf(h);
      h.sprite.visible = i !== -1;
      if (i === -1) { continue; }
      const middle = i - (visible.length - 1) / 2;
      h.x = (narrow ? 240 + room / 2 : size.width / 2) + middle * gap;
      h.y = size.height - 88 + Math.abs(middle) * 3 + (hide ? 260 : 0);
      h.scale = CARD_SCALE;
      let angle = middle * 0.02;
      const held = drag?.kind === "card" && drag.card === h;
      if (held) {
        const at = ui.toLocal(pointer);
        h.x = at.x;
        h.scale = 0.34;
        h.y = touch ? at.y - (CARD_HEIGHT * h.scale) / 2 - FINGER / 2 / ui.scale.x : at.y;
        angle = 0;
      } else if (hovered.card === h && !drag && touch) {
        h.y -= 36; // the readable one is next to the finger
      } else if (hovered.card === h && !drag) {
        h.scale = 0.84;
        h.y = size.height - (CARD_HEIGHT * h.scale) / 2 - 10 - caseEdge(h.look, h.scale) / 2;
        angle = 0;
      }
      h.sprite.zIndex = held || hovered.card === h ? 100 : i;
      const speed = held ? 1 : ease;
      h.sprite.x += (h.x - h.sprite.x) * speed;
      h.sprite.y += (h.y - h.sprite.y) * speed;
      h.sprite.rotation += (angle - h.sprite.rotation) * ease;
      h.sprite.scale.set(h.sprite.scale.x + (h.scale - h.sprite.scale.x) * ease);
      h.sprite.alpha = held ? 0.85 : 1;
    }
  }
  handLayer.sortableChildren = true;

  function placeTerms(id: string | null, left: number, right: number, bottom: number, note = "", gear = "") {
    const card = id !== null && CARDS[id];
    const text = [note, card ? explainText(card) : "", card && gear ? explainGear(CARDS[gear], card) : ""].filter(Boolean).join("\n");
    terms.visible = text !== "" && !actionPanel.root.visible; // the panel needs the room
    if (!terms.visible) { return; }
    if (termsText.text !== text) {
      termsText.text = text;
      frame(termsBack.clear(), 0, 0, 248, termsText.height + 22, 14, { alpha: 0.97 });
    }
    terms.position.set(right + 258 < size.width ? right + 10 : left - 258, bottom - termsText.height - 22);
  }

  /** A card as large as fits above, below or beside the finger, whichever is largest. */
  function placeTouchPreview(id: string, look: string | undefined, note: string, finger: { x: number; y: number }, gear = "") {
    const { width, height } = size;
    const at = ui.toLocal(finger);
    const rim = caseEdge(look, 1), gap = FINGER / ui.scale.x + rim, edge = 16 + rim;
    previewNote.visible = false; // it goes in the box beside the card
    const tall = CARD_HEIGHT + showSlip(gear, look, 1);
    const fit = (w: number, h: number) => Math.max(0.5, Math.min(TOUCH_SCALE, w / CARD_WIDTH, h / tall));
    const right = at.x < width / 2;
    const above = fit(width - edge * 2, at.y - gap - edge);
    const below = fit(width - edge * 2, height - at.y - gap - edge);
    const beside = fit((right ? width - at.x : at.x) - gap - edge, height - edge * 2);
    const scale = Math.max(above, below, beside);
    const w = CARD_WIDTH * scale, h = tall * scale;
    let x = right ? width - edge - w : edge;
    let y = Math.max(edge, Math.min(height - edge - h, at.y - h / 2));
    if (scale === above || scale === below) {
      // room for the explanation on its right
      x = Math.max(edge, Math.min(width - 262 - rim - w, at.x - w / 2));
      y = scale === above ? at.y - gap - h : at.y + gap;
    }
    preview.visible = true;
    preview.position.set(x, y);
    showPreview(id, look, scale);
    showSlip(gear, look, scale);
    placeTerms(id, x - rim, x + w + rim, y, note, gear);
    terms.y = y;
  }

  /** What a card on the table or in your hand depends on right now: the last monster you lost, or the last Trick you played. */
  function stateNote(id: string): string {
    const { lost, spent, tricks } = match.sides[seat];
    if (id === "nocthra-echo" || id === "nocthra-ferry") { return `The last one you lost: ${lost ? CARDS[lost].name : "none yet"}`; }
    if (id === "nocthra-leftovers" || id === "nocthra-worm") { return `Your last Trick: ${spent ? CARDS[spent].name : "none yet"}`; }
    if (CARDS[id].type === "trick" && CARDS[id].effect.includes("{encore}")) { return tricks > 0 ? "Encore is on" : ""; }
    if (id === "cindra-finale" || id === "cindra-popcorn") { return `Tricks you've played this turn: ${tricks}`; }
    return "";
  }

  /** The same for a card in your hand, after why it can't be played. */
  function handNote(card: HandCard): string {
    const problem = watching ? null : problemWith(card);
    return [problem && `<no>${problem}</no>`, stateNote(card.card)].filter(Boolean).join("\n");
  }

  function placePreview() {
    const reading = choice.reading();
    if (reading) { return placeTouchPreview(reading.card, reading.look, "", reading); }
    if (touch) {
      const m = match?.monsters.find((m) => m.id === hovered.monster);
      const id = hovered.card?.card ?? m?.card;
      if (press && id) { return placeTouchPreview(id, hovered.card ? hovered.card.look : m.look, m ? describe(m) : hovered.card ? handNote(hovered.card) : "", press, hovered.card ? "" : m.gear); }
      preview.visible = terms.visible = false;
      return;
    }
    const card = !drag && hovered.card;
    const m = !drag && !hovered.card && hovered.monster !== undefined && match?.monsters.find((m) => m.id === hovered.monster);
    preview.visible = !!m;
    if (!m) {
      const half = (CARD_WIDTH * 0.84) / 2 + (card ? caseEdge(card.look, 0.84) : 0);
      return placeTerms(card ? card.card : null, card ? card.x - half : 0, card ? card.x + half : 0, size.height - 24, card ? handNote(card) : "");
    }
    showPreview(m.card, m.look, 0.76);
    const rim = caseEdge(m.look, 0.76), below = showSlip(m.gear, m.look, 0.76);
    previewNote.visible = true;
    previewNote.text = describe(m);
    previewNote.position.set(0, CARD_HEIGHT * 0.76 + 10 + rim + below);
    const x = ui.toLocal(pointer).x;
    preview.position.set(x > size.width / 2 || room?.state?.lesson ? 24 : size.width - 252, 112);
    placeTerms(m.card, preview.x - rim, preview.x + CARD_WIDTH * 0.76 + rim, 112 + CARD_HEIGHT * 0.76, "", m.gear);
  }

  /** Shakes and swells a label that was just hit. */
  function jump(entry: { root: Container; jolt: number }, dt: number) {
    entry.jolt = Math.max(0, entry.jolt - dt * 2.2);
    const force = entry.jolt ** 2;
    entry.root.x += Math.sin(time * 75) * force * 7;
    entry.root.scale.set(1 + force * 0.5);
  }

  /** In a room with everything it shows: the match, or the café with your guest in it and what you own. */
  const arrived = () => match !== null
    || (!connecting && !signingIn && scene.lobby.joined() && profile !== null && (!room || room.state?.phase === "waiting" || room.state?.phase === "choosing"));
  /** The first frames are slow, so they pass behind the loading screen. */
  let framesLeft = 3;
  let lastHovered: HandSprite | undefined;
  function updateLoading() {
    if (!loading.isOpen() || !arrived() || framesLeft-- > 0) { return; }
    loading.finish();
    scene.arrive();
    document.documentElement.dataset.ready = "true";
  }

  app.ticker.add((ticker) => {
    updateLoading();
    const dt = Math.min(0.1, ticker.deltaMS / 1000);
    time += dt;
    for (const [id, until] of pendingCards) { if (time > until) { pendingCards.delete(id); dirty = true; } }
    for (const move of pendingMoves.values()) { if (time > move.until) { dirty = true; } }
    if (dirty && room) { dirty = false; refresh(); }
    if (signInDue && floor && !room && !connecting) { signInAlone(); }
    showUnopened();
    updateFloor();

    const held = drag?.kind === "monster" ? drag.id : null;
    if (hovered.card !== lastHovered) { lastHovered = hovered.card; if (lastHovered) { audio.play("cardHover"); } }
    if (held !== null) { scene.hold(held, pointer); }
    scene.update(dt, held);
    app.canvas.style.cursor = drag ? "grabbing" : "";
    const ware = scene.lobby.wareUnder(walking() && !touch ? pointer : null);
    app.stage.cursor = ware || (walking() && (scene.lobby.eyeUnder(pointer) !== -1 || scene.lobby.guestUnder(pointer) !== null)) ? "pointer" : drag ? "grabbing" : watching ? "default" : hovered.card || hovered.monster !== undefined ? "grab" : "default";

    const user = acting && !acting.aiming && match ? scene.pieceOnScreen(acting.monster, 0.6) : null;
    actionPanel.root.visible = user !== null;
    if (user) { actionPanel.place(ui.toLocal(user), size); }
    if (match) {
      const quiet = lastPhase === "finisher" || lastPhase === "over";
      for (const [id, entry] of powers) {
        const { root } = entry;
        const p = quiet ? null : scene.pieceOnScreen(id, 1.18);
        root.visible = p !== null;
        if (p) { ui.toLocal(p, undefined, root.position); }
        jump(entry, dt);
      }
      moonLabels.forEach((entry, i) => {
        ui.toLocal(scene.pointOnScreen(i ? 0.95 : -0.95, 0.3, 0), undefined, entry.root.position);
        jump(entry, dt);
      });
      placeHand(dt);
      if (quiet) { played.clear(); }
      played.tick(dt, size, showdownPanel.bottom(), match.showdown?.moon ?? -1, chatArea());
      choice.tick(dt, size);
      playLog.tick(dt);
      enemyHand.tick(dt);
      drawAim();
    }
    deckView.tick(dt, grading.isOpen() || booster.isOpen() || account.isOpen() || sounds.isOpen());
    booster.tick(dt);
    grading.tick(dt);
    trade.tick(dt);
    tradeAsk.tick(dt);
    placeTradeButton();
    drawFinisher();
    placePreview();
    for (let i = floaters.length - 1; i >= 0; i--) {
      const f = floaters[i];
      f.life -= dt;
      f.text.y -= (40 + f.pop * 130) * dt;
      f.text.x += f.side * dt;
      f.pop = Math.max(0, f.pop - dt * 5);
      f.text.scale.set(1 + f.pop ** 2 * 0.9);
      f.text.alpha = Math.min(1, f.life * 2);
      if (f.life <= 0) { f.text.destroy(); floaters.splice(i, 1); }
    }
    noticeTime = Math.max(0, noticeTime - dt);
    notice.alpha = Math.min(1, noticeTime * 2);
    notice.position.set(size.width / 2, size.height * 0.34);
    if (verdict && (verdict.wait -= dt) <= 0) { hud.say(verdict.text, verdict.color); verdict = null; }
    hud.tick(dt);
    coach.place(size, ...hud.coachSpot());
    coach.tick(dt);
    guide.root.visible = walking() && profile !== null;
    guide.place(menu.guideArea());
    placeChat();
  });

  // Back to the same seat after a page reload
  const token = recall();
  await loading.step(token ? "Finding your seat…" : "Walking in…", 0.75);
  if (token) {
    connecting = true;
    menu.showWaiting("Finding your seat…", "");
    try { enter(await client.reconnect(token)); connecting = false; } catch { backToMenu(); }
  }
  joinFloor(room?.roomId);
}

main().catch((e) => {
  console.error(e);
  loading.fail();
});
