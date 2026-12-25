// Takes pictures of the real game in its important states, for looking at them side by side with the ones in
// Documentation/ArtDirection/images: node scripts/art/gallery/states.mjs <folder> [cafe] [decks] [trade] [grade] [match]
// Two browsers play on a server of their own, whose database lies in a temporary folder, with coins and cards to look at.
import { createHash } from "node:crypto";
import { existsSync, mkdirSync, mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { chromium } from "playwright-core";
import { createServer } from "vite";
import { matchMaker } from "colyseus";

const [out = ".smoke/states", ...only] = process.argv.slice(2);
const wants = (part) => only.length === 0 || only.includes(part);
mkdirSync(out, { recursive: true });
const state = mkdtempSync(join(tmpdir(), "moonhold-"));
process.env.STATE_DIRECTORY = state;

const SANDBOX_CHROMIUM = "/opt/pw-browsers/chromium";
const BROWSER = existsSync(SANDBOX_CHROMIUM) ? { executablePath: SANDBOX_CHROMIUM } : { channel: "chrome" };
const WIDTH = 1280, HEIGHT = 720;

const server = await createServer({ server: { port: 0, hmr: false }, logLevel: "error" });
await server.listen();
const { port } = server.httpServer.address();
const { CARDS } = await server.ssrLoadModule("/src/shared/cards.ts");
const { freshProfile, starterDeck, addCopy, putDeck } = await server.ssrLoadModule("/src/shared/collection.ts");

/** A guest with a starter deck, coins, and one or two of most cards, some of them worn and some graded. */
function guest(key, planets, change = () => {}) {
  const profile = { ...freshProfile(), starter: true, coins: 5000, packs: 2, stamps: 3 };
  Object.keys(CARDS).forEach((id, i) => {
    if (i % 5 === 4) { return; }
    for (let n = 0; n <= i % 2; n++) { addCopy(profile, id, { id: i * 10 + n, grade: 1 + ((i * 7 + n * 3) % 10), graded: i % 3 === 0 }); }
  });
  const cards = starterDeck(planets);
  putDeck(profile, { id: 1, name: "Starter deck", cards, energy: [] });
  for (const id of cards) { while ((profile.cards[id] ?? 0) < 2) { addCopy(profile, id, { id: 9000 + Math.floor(Math.random() * 1000), grade: 8, graded: false }); } }
  change(profile);
  const db = new DatabaseSync(join(state, "game.db"));
  db.exec("PRAGMA busy_timeout = 4000");
  db.prepare("INSERT OR REPLACE INTO players VALUES (?, ?)").run(createHash("sha256").update(key).digest("hex"), JSON.stringify(profile));
  db.close();
}
await server.ssrLoadModule("/src/storage.ts").catch(() => {});

const browser = await chromium.launch({ ...BROWSER, args: ["--enable-unsafe-swiftshader", "--enable-gpu", "--use-angle=metal", "--mute-audio"] });
const problems = [];
async function open(n, planets, change, phone) {
  const key = String(n).repeat(48);
  guest(key, planets, change);
  const context = await browser.newContext(phone ? { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 } : { viewport: { width: WIDTH, height: HEIGHT } });
  await context.addInitScript((guest) => localStorage.setItem("moonhold-key", JSON.stringify({ guest })), key);
  const page = await context.newPage();
  page.on("pageerror", (err) => problems.push(`${n}: ${err.message}`));
  page.on("console", (msg) => { if (msg.type() === "error" && !msg.location().url.includes("favicon")) { problems.push(`${n}: ${msg.text()} ${msg.location().url}`); } });
  await page.goto(`http://localhost:${port}/`);
  await page.waitForSelector("html[data-ready=true]", { state: "attached", timeout: 120_000 });
  await page.waitForTimeout(1500);
  return page;
}
const shot = async (page, name) => { await page.screenshot({ path: join(out, `${name}.png`) }); console.log("Saved", name); };
/** The café floor and who stands on it, in the order they came. */
const floor = () => {
  const room = matchMaker.getLocalRoomById([...matchMaker.driver.rooms ?? []].find(({ name }) => name === "lobby")?.roomId);
  return { room, stand(...places) { room.clients.forEach(({ sessionId }, i) => { if (places[i]) { const [x, z] = places[i]; Object.assign(room.walkers.get(sessionId), { x, z }); Object.assign(room.state.guests.get(sessionId), { x, z }); } }); } };
};
const hold = async (page, key, ms) => { await page.keyboard.down(key); await page.waitForTimeout(ms); await page.keyboard.up(key); await page.waitForTimeout(400); };
const drag = async (page, from, to) => {
  await page.mouse.move(...from);
  await page.mouse.down();
  await page.mouse.move((from[0] + to[0]) / 2, (from[1] + to[1]) / 2, { steps: 4 });
  await page.mouse.move(...to, { steps: 4 });
  await page.mouse.up();
};

try {
  if (wants("cafe")) {
    const loading = await browser.newPage({ viewport: { width: WIDTH, height: HEIGHT } });
    await loading.goto(`http://localhost:${port}/`, { waitUntil: "commit" });
    await loading.waitForTimeout(500);
    await shot(loading, "loading");
    await loading.close();
    const page = await open(1, ["vitrix", "cindra"]);
    await shot(page, "cafe");
    await page.mouse.click(WIDTH - 145, HEIGHT - 49);
    await page.waitForTimeout(2500);
    await shot(page, "collection");
    await page.mouse.click(420, 330);
    await page.waitForTimeout(1000);
    await shot(page, "collection-card");
    await page.keyboard.press("Escape");
    await page.mouse.click(WIDTH - 360, 44);
    await page.waitForTimeout(700);
    await shot(page, "account");
    await page.keyboard.press("Escape");
    await page.mouse.click(WIDTH - 471, 44);
    await page.waitForTimeout(500);
    await shot(page, "sound");
    await page.keyboard.press("Escape");
    await hold(page, "KeyW", 2600);
    await shot(page, "cashier");
    await page.keyboard.press("Space");
    await page.waitForTimeout(900);
    await shot(page, "boosters");
    await page.keyboard.press("Space");
    await page.waitForTimeout(2200);
    await shot(page, "booster-closed");
    await page.keyboard.press("Space");
    await page.waitForTimeout(1500);
    await page.keyboard.press("Space");
    await page.waitForTimeout(2500);
    await shot(page, "booster-open");
    await page.close();
  }
  if (wants("decks")) {
    const more = (profile) => {
      const rares = Object.values(CARDS).filter((card) => card.type !== "energy" && !card.altOf && (!card.planet || ["mosshara", "nocthra"].includes(card.planet)) && profile.cards[card.id] && !profile.decks[0].cards.includes(card.id));
      putDeck(profile, { id: 2, name: "Moss & Moonlight", cards: rares.slice(-23).map(({ id }) => id), energy: [] });
      putDeck(profile, { id: 3, name: "An unfinished idea", cards: ["vitrix-ninja", "vitrix-koi"].filter((id) => profile.cards[id]), energy: [] });
      profile.current = 2;
    };
    const page = await open(1, ["vitrix", "cindra"], more), phone = await open(2, ["vitrix", "cindra"], more, true);
    await page.mouse.click(WIDTH - 145, HEIGHT - 49);
    await page.waitForTimeout(2500);
    await shot(page, "decks");
    await page.mouse.click(600, 250);
    await page.waitForTimeout(2500);
    await shot(page, "decks-open");
    await page.mouse.click(1106, 597); // Edit deck
    await page.waitForTimeout(3000);
    await shot(page, "decks-editor");
    await page.mouse.move(1080, 230);
    await page.waitForTimeout(500);
    await shot(page, "decks-editor-list");
    await page.mouse.move(100, 260);
    await page.waitForTimeout(500);
    await shot(page, "decks-editor-card");
    await page.mouse.click(1226, 167); // one card less
    await page.waitForTimeout(400);
    await page.keyboard.press("Escape");
    await page.waitForTimeout(400);
    await shot(page, "decks-guard");
    await page.keyboard.press("Escape");
    await page.mouse.click(1130, 126); // its energy
    await page.waitForTimeout(1500);
    await shot(page, "decks-editor-energy");
    const taps = [["decks-phone", 195, 754], ["decks-phone-open", 290, 180], ["decks-phone-editor", 270, 800], ["decks-phone-list", 270, 32]];
    for (const [name, x, y] of taps) { await phone.touchscreen.tap(x, y); await phone.waitForTimeout(2000); await shot(phone, name); }
  }
  if (wants("trade")) {
    // one opens a booster with a super rare in it while the other two watch, then two of them trade
    const pulls = ["vitrix-m1", "vitrix-m2", "vitrix-m4", "vitrix-m6", "cafe-sword"].map((card, i) => ({ card, copy: { id: 50 + i, grade: 9 - i, graded: false } }));
    const page = await open(4, ["vitrix", "cindra"], (profile) => { for (const { card, copy } of pulls) { addCopy(profile, card, copy); } });
    const other = await open(5, ["mosshara", "nocthra"]), phone = await open(6, ["mosshara", "cindra"], undefined, true);
    const puller = await open(7, ["vitrix", "cindra"], (profile) => { profile.unopened = { id: "shown", planet: "vitrix", pulls }; for (const { card, copy } of pulls) { addCopy(profile, card, copy); } });
    // so nobody stands in front of the one with the booster
    floor().stand([-1.1, 2.5], [-0.2, 2.9], [0.75, 2.6], [0.2, 0.9]);
    await page.waitForTimeout(900);
    await shot(page, "pack-held");
    await puller.keyboard.press("Space");
    await page.waitForTimeout(700);
    await shot(page, "pack-ripped");
    await page.waitForTimeout(1500);
    for (let i = 0; i < 4; i++) { await puller.keyboard.press("Space"); await page.waitForTimeout(1200); if (i === 1) { await shot(page, "pack-cards"); } }
    await puller.keyboard.press("Space");
    await page.waitForTimeout(1500);
    for (let i = 0; i < 4; i++) { await puller.keyboard.press("Space"); await page.waitForTimeout(700); }
    for (let i = 0; i < 4; i++) { await page.waitForTimeout(350); await shot(page, `pack-super-${i}`); }
    await shot(phone, "pack-super-phone");
    await puller.keyboard.press("Space");
    await puller.waitForTimeout(500);
    await shot(puller, "pack-super-own");
    await page.waitForTimeout(500);
    await puller.close();
    await page.waitForTimeout(800);
    await shot(page, "trade-button");
    // whoever is closest gets asked
    await page.keyboard.press("KeyF");
    await page.waitForTimeout(700);
    await shot(page, "trade-asked");
    for (const [one, name] of [[other, "other"], [phone, "phone"]]) { await shot(one, `trade-ask-${name}`); }
    await other.keyboard.press("KeyF");
    await page.waitForTimeout(1200);
    // both put cards in, one agrees, then the other
    for (const [x, y] of [[90, 215], [200, 215], [310, 215]]) { await page.mouse.click(x, y); await page.waitForTimeout(350); }
    for (const [x, y] of [[200, 215], [90, 215]]) { await other.mouse.click(x, y); await other.waitForTimeout(350); }
    await page.mouse.move(640, 20);
    await page.waitForTimeout(1500);
    await shot(page, "trade-offers");
    await other.mouse.click(922, 652);
    await page.waitForTimeout(500);
    await shot(page, "trade-agreed");
    await page.mouse.move(800, 220);
    await page.waitForTimeout(400);
    await shot(page, "trade-reading");
    await page.mouse.click(922, 652);
    await page.waitForTimeout(550);
    await shot(page, "trade-swap");
    await page.waitForTimeout(1500);
    await shot(page, "trade-done");
    await other.keyboard.press("Space");
    await page.keyboard.press("Space");
    floor().stand([-2.6, 2.6], [0.4, 2.6], [-0.4, 2.6]);
    await phone.waitForTimeout(600);
    await phone.keyboard.press("KeyF");
    await phone.waitForTimeout(700);
    await other.keyboard.press("KeyF");
    await phone.waitForTimeout(1200);
    await other.mouse.click(90, 215);
    await phone.waitForTimeout(500);
    await shot(phone, "trade-phone");
  }
  if (wants("grade")) {
    // the server says what it graded, as it does at the counter
    const page = await open(8, ["vitrix", "cindra"]), phone = await open(9, ["mosshara", "cindra"], undefined, true);
    const grade = (n, graded) => floor().room.clients.at(n).send("graded", graded);
    const frames = async (one, name, moments) => { let at = 0; for (const [moment, what] of moments) { await one.waitForTimeout(Math.max(0, moment - at)); at = moment; const start = Date.now(); await shot(one, `${name}-${what}`); at += Date.now() - start; } };
    await Promise.all([
      (async () => {
        grade(-2, { card: "vitrix-ninja", id: 7, from: 9, grade: 10 });
        await frames(page, "grade", [[350, "in"], [800, "fall"], [1700, "scan-1"], [2600, "scan-2"], [3500, "shut"], [4500, "out"], [5000, "rise"], [6400, "sealed"]]);
        await page.mouse.click(WIDTH / 2, HEIGHT / 2);
        await frames(page, "grade", [[200, "flap"], [650, "slide"], [2600, "lamps"], [6500, "ten"]]);
        await page.keyboard.press("Space");
      })(),
      (async () => {
        grade(-1, { card: "cindra-m1", id: 8, from: 4, grade: 4 });
        await frames(phone, "grade-phone", [[2300, "scan"], [6300, "sealed"]]);
        await drag(phone, [90, 520], [310, 360]);
        await frames(phone, "grade-phone", [[60, "ripped"], [4000, "done"]]);
      })(),
    ]);
  }
  if (wants("match")) {
    const pages = [await open(2, ["vitrix", "cindra"]), await open(3, ["mosshara", "nocthra"])];
    for (const page of pages) { await page.keyboard.press("Space"); await page.waitForTimeout(900); }
    await Promise.all(pages.map((page) => page.waitForSelector("html[data-connected=true]", { state: "attached", timeout: 60_000 })));
    await shot(pages[0], "match-choose");
    await pages[0].waitForTimeout(9000);
    await shot(pages[0], "match-start");
    // both try to play every card and to move onto every moon, whoever's turn it is: what isn't allowed is refused
    for (let round = 0; round < 4; round++) {
      for (const page of pages) {
        for (const x of [480, 560, 640, 720, 800]) { await drag(page, [x, HEIGHT - 60], [x, HEIGHT * 0.6]); await page.waitForTimeout(120); }
        await page.waitForTimeout(500);
        for (const x of [500, 570, 640, 710, 780]) { await drag(page, [x, HEIGHT * 0.66], [x < 640 ? 460 : 820, HEIGHT * 0.46]); await page.waitForTimeout(120); }
        await page.waitForTimeout(700);
        if (round > 0) { await shot(page, `match-${round}-${pages.indexOf(page) + 1}`); }
        await page.keyboard.press("Space");
        await page.waitForTimeout(500);
      }
      for (const page of pages) { await page.keyboard.press("Space"); await page.waitForTimeout(700); }
    }
    await pages[0].mouse.move(640, HEIGHT - 60);
    await pages[0].waitForTimeout(500);
    await shot(pages[0], "match-hand");
    await pages[0].mouse.move(WIDTH - 60, 118);
    await pages[0].waitForTimeout(500);
    await shot(pages[0], "match-log");
    await pages[1].setViewportSize({ width: 390, height: 844 });
    await pages[1].waitForTimeout(1200);
    await shot(pages[1], "match-tall");
  }
} catch (err) { problems.push(err.message); } finally {
  await browser.close();
  await server.close();
  rmSync(state, { recursive: true, force: true });
}
if (problems.length) { console.error([...new Set(problems)].join("\n")); }
process.exit(problems.length ? 1 : 0);
