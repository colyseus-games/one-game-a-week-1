import assert from "assert";

import { loadProfile, playerOf, updateProfile } from "../src/profiles.js";
import type { CafeRoom } from "../src/rooms/CafeRoom.js";
import { CARDS, PLANET_IDS, type PlanetId } from "../src/shared/cards.js";
import {
  BOOSTER, BOOSTER_PRICE, CARD_PRICE, COINS, COPIES, DECK_MIN, ENERGY_BOOSTER_PRICE, ENERGY_UPGRADES, SELL_COINS, STAMPS, SUPER_CHANCE, START_COINS, addCopy, deckLooks, autoDeck, autoEnergy, boosterPool, buyPrice, changeEnergy, copiesIn, fitEnergy, freshProfile, isEnergy, openBooster, openEnergyBooster, payMatch,
  deckToPlay, freeFor, planetsOf, putDeck, sellPrice, sellable, spares, starterDeck, whyNotAdd, whyNotDeck, whyNotSave, type OwnProfile,
} from "../src/shared/collection.js";
import { PLANET_PILE } from "../src/shared/constants.js";
import { AGAIN_CHANCE, GRADE_WORTH, GRADING_FEE, NEW_GRADES, gradeAt, improveChance, newCopy, readLook, readWare, wareKey, type Copy } from "../src/shared/grading.js";
import { loadStock, restock, stock } from "../src/shop.js";
import { db, loadPlayer, savePlayer } from "../src/storage.js";
import { colyseus, until } from "./server.js";

const count = (deck: string[]) => deck.reduce<Record<string, number>>((all, id) => ({ ...all, [id]: (all[id] ?? 0) + 1 }), {});
const pairs = PLANET_IDS.flatMap((a) => PLANET_IDS.filter((b) => b !== a).map((b): PlanetId[] => [a, b]));

describe("collecting", () => {
  it("starts everyone with a playable deck of commons and coins for two boosters", () => {
    assert.strictEqual(START_COINS, BOOSTER_PRICE * 2);
    for (const pair of pairs) {
      const deck = starterDeck(pair);
      assert.ok(deck.every((id) => CARDS[id].rarity === "common"));
      assert.strictEqual(whyNotDeck(deck, count(deck)), null);
      assert.strictEqual(whyNotDeck(autoDeck(count(deck), pair), count(deck)), null);
    }
  });

  it("fills boosters with the planet's cards, without a limit and missing ones more often", () => {
    const profile = freshProfile(), owned = profile.cards;
    let energies = 0;
    for (let i = 0; i < 300; i++) {
      const pulls = openBooster("mosshara", profile, Math.random);
      const charged = pulls.filter(({ card }) => isEnergy(CARDS[card])).length;
      assert.ok(charged <= 1, "one energy card at most");
      energies += charged;
      assert.deepStrictEqual(pulls.map(({ card }) => CARDS[card].rarity === "super" ? "rare" : CARDS[card].rarity), BOOSTER);
      assert.ok(pulls.every(({ card }) => [undefined, "mosshara"].includes(CARDS[card].planet)));
    }
    assert.ok(energies > 10 && energies < 90, `${energies} energy cards in 300 boosters`);
    assert.strictEqual(Object.values(owned).reduce((sum, count) => sum + count), 300 * BOOSTER.length);
    assert.ok(Object.values(owned).some((count) => count > COPIES));
    // the one that's missing takes as much of the roll as three others, and the energy card before them half of that
    const pool = boosterPool("cindra", "uncommon");
    const most = Object.fromEntries(pool.slice(0, -1).map((card) => [card.id, COPIES]));
    const at = (random: number) => openBooster("cindra", { cards: { ...most }, copies: {} }, () => random)[3].card;
    assert.strictEqual(at((pool.length + 0.5) / (pool.length + 3.5) + 0.01), pool.at(-1).id);
    assert.ok(BOOSTER.reduce((sum, rarity) => sum + SELL_COINS[rarity], 0) < BOOSTER_PRICE, "opening boosters to sell doesn't pay");
    for (const rarity of BOOSTER) { assert.ok(SELL_COINS[rarity] < CARD_PRICE[rarity]); }
  });

  it("fills energy boosters with 2 commons and 1 uncommon of any planet, or better", () => {
    const seen: Record<string, number> = {}, planets = new Set<string>();
    const profile = freshProfile();
    for (let i = 0; i < 5000; i++) {
      const pulls = openEnergyBooster(profile, Math.random).map(({ card }) => CARDS[card]);
      assert.ok(pulls.every(isEnergy));
      for (const { planet } of pulls) { planets.add(planet); }
      const rarities = pulls.map(({ rarity }) => rarity).join();
      seen[rarities] = (seen[rarities] ?? 0) + 1;
    }
    assert.strictEqual(planets.size, PLANET_IDS.length);
    assert.deepStrictEqual(Object.keys(seen).sort(), ["common,common,rare", "common,common,uncommon", "common,rare,rare", "common,rare,super", "common,uncommon,rare", "common,uncommon,super", "common,uncommon,uncommon"].filter((key) => seen[key]).sort());
    assert.ok(seen["common,common,uncommon"] > 3700 && seen["common,common,uncommon"] < 4200, "upgrades are luck");
    assert.strictEqual(Object.values(profile.copies).flat().length, 15_000, "each has a condition");
    const best = openEnergyBooster(freshProfile(), () => 0).map(({ card }) => CARDS[card].rarity);
    assert.deepStrictEqual(best, ["common", "rare", "super"], "one common stays, and the uncommon goes up by one");
  });

  it("puts a super rare in a booster with luck", () => {
    const profile = freshProfile(), owned = profile.cards;
    const last = (random: number) => openBooster("cindra", profile, () => random).at(-1).card;
    assert.strictEqual(CARDS[last(SUPER_CHANCE)].rarity, "rare");
    assert.deepStrictEqual([last(0), last(0), last(0)], ["cafe-lotus", "cafe-lotus", "cafe-lotus"]);
    assert.strictEqual(owned["cafe-lotus"], 3);
  });

  it("only takes decks of owned cards, two planets and two copies", () => {
    const deck = starterDeck(["cindra", "vitrix"]);
    const owned = { ...count(deck), "nocthra-m1": 2 };
    assert.match(whyNotDeck(deck.slice(1), owned), /needs/);
    assert.match(whyNotDeck([...deck.slice(1), "cindra-m6"], owned), /own/);
    assert.match(whyNotDeck([...deck.slice(1), "nocthra-m1"], owned), /two planets/);
    assert.match(whyNotDeck([...deck, deck[0]], { ...owned, [deck[0]]: 9 }), /copies/);
    assert.ok(whyNotAdd(deck, "nocthra-m1", owned));
    assert.strictEqual(whyNotAdd(deck.slice(1), deck[0], owned), null);
  });

  it("has an energy card of each rarity per planet, which don't go in a deck", () => {
    for (const planet of PLANET_IDS) {
      assert.deepStrictEqual(Object.values(CARDS).filter((card) => isEnergy(card) && card.planet === planet).map(({ rarity }) => rarity), ["common", "uncommon", "rare", "super"]);
    }
    const deck = starterDeck(["cindra", "vitrix"]);
    assert.match(whyNotDeck([...deck, "cindra-e2"], { ...count(deck), "cindra-e2": 1 }), /energy deck/);
    assert.match(whyNotAdd(deck, "cindra-e2", { "cindra-e2": 1 }), /energy deck/);
  });

  it("always has an energy deck that goes with the deck", () => {
    const deck = starterDeck(["cindra", "vitrix"]);
    const colors = (energy: string[]) => count(energy.map((id) => CARDS[id].planet));
    const plain = fitEnergy([], deck, {});
    assert.deepStrictEqual(colors(plain), { cindra: 6, vitrix: 6 });
    assert.deepStrictEqual(colors(fitEnergy(plain, starterDeck(["cindra", "nocthra"]), {})), { cindra: 6, nocthra: 6 }, "a new color gets its place");
    assert.deepStrictEqual(colors(fitEnergy(Array(PLANET_PILE).fill("cindra-e1"), deck, {})), { cindra: 6, vitrix: 6 });
    assert.deepStrictEqual(fitEnergy(["cindra-e4", "cindra-e4", "gone", "cindra-m1"], deck, { "cindra-e4": 1 }).sort(), autoEnergy(deck, { "cindra-e4": 1 }).sort(), "only what they own");
    assert.strictEqual(fitEnergy([], [], {}).length, 0);
    const heavy = [...deck, "cindra-wyvern", "cindra-wyvern", "cindra-chain", "cindra-chain"];
    assert.ok(colors(autoEnergy(heavy, {})).cindra > 6, "more of the color that costs more Power");

    const owned = { "vitrix-e3": 1 };
    let energy = changeEnergy(plain, "vitrix-e3", 1, deck, owned) as string[];
    assert.deepStrictEqual([colors(energy), copiesIn(energy, "vitrix-e3")], [{ cindra: 6, vitrix: 6 }, 1], "it takes the place of a plain one");
    assert.match(changeEnergy(energy, "vitrix-e3", 1, deck, owned) as string, /more of it/);
    assert.match(changeEnergy(energy, "vitrix-e4", 1, deck, owned) as string, /yet/);
    assert.match(changeEnergy(energy, "nocthra-e1", 1, deck, owned) as string, /Nocthra/);
    energy = changeEnergy(energy, "cindra-e1", 1, deck, owned) as string[];
    assert.deepStrictEqual(colors(energy), { cindra: 7, vitrix: 5 });
    for (let next: string[] | string = energy; typeof next !== "string"; next = changeEnergy(energy, "vitrix-e1", -1, deck, owned)) { energy = next; }
    assert.deepStrictEqual([energy.length, copiesIn(energy, "vitrix-e3")], [PLANET_PILE, 1], "the rare one stays, alone");
    assert.match(changeEnergy(energy, "cindra-e1", 1, deck, owned) as string, /needs Vitrix/);
  });

  it("pays for matches, once a day more, with a free booster for a full stamp card", () => {
    const profile = freshProfile();
    assert.strictEqual(payMatch(profile, true, false, "2026-12-22").firstWin, COINS.firstWin);
    assert.strictEqual(payMatch(profile, true, true, "2026-12-22").firstWin, 0);
    assert.strictEqual(profile.coins, START_COINS + COINS.win + COINS.firstWin + COINS.botWin);
    for (let i = 2; i < STAMPS; i++) { payMatch(profile, false, false, "2026-12-22"); }
    assert.strictEqual(profile.packs, 1);
    assert.strictEqual(profile.stamps, 0);
  });

  it("makes high grades rare and worth more, and never gives a card less than it looks like", () => {
    const many = Array.from({ length: 20_000 }, () => newCopy(Math.random).grade);
    assert.deepStrictEqual([...new Set(many)].sort((a, b) => a - b), [1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    assert.strictEqual(Math.min(...NEW_GRADES), NEW_GRADES[9]);
    for (let grade = 1; grade <= 10; grade++) {
      assert.strictEqual(gradeAt(grade, () => 0.999), grade);
      assert.strictEqual(gradeAt(grade, () => 0), 10, "every card can become a 10");
      if (grade > 1) { assert.ok(GRADE_WORTH[grade - 1] > GRADE_WORTH[grade - 2]); }
      if (grade > 1 && grade < 10) { assert.ok(improveChance(grade) > improveChance(grade - 1)); }
    }
    assert.ok(improveChance(1) * AGAIN_CHANCE ** 8 < 1 / 10_000);
  });

  it("can't make coins out of boosters, even when only the right cards are graded", () => {
    /** The chance that a card that looks like `from` gets `to`. */
    const chance = (from: number, to: number) => to < from ? 0 : to === from ? 1 - improveChance(from)
      : improveChance(from) * AGAIN_CHANCE ** (to - from - 1) * (to === 10 ? 1 : 1 - AGAIN_CHANCE);
    const value = (rarity: keyof typeof SELL_COINS) => NEW_GRADES.reduce((sum, share, i) => {
      const graded = GRADE_WORTH.reduce((all, worth, j) => all + chance(i + 1, j + 1) * worth, 0) * SELL_COINS[rarity] - GRADING_FEE[rarity];
      return sum + (share / 100) * Math.max(SELL_COINS[rarity], graded);
    }, 0);
    const booster = BOOSTER.reduce((sum, rarity) => sum + (rarity === "rare" ? SUPER_CHANCE * value("super") + (1 - SUPER_CHANCE) * value("rare") : value(rarity)), 0);
    assert.ok(booster > 85 && booster < BOOSTER_PRICE, `a booster is worth ${booster}`);
    const slot = (from: "common" | "uncommon") => ENERGY_UPGRADES[from].reduce((sum, [to, share]) => sum + share * (value(to) - value(from)), value(from));
    const energy = value("common") + slot("common") + slot("uncommon");
    assert.ok(energy > 40 && energy < ENERGY_BOOSTER_PRICE, `an energy booster is worth ${energy}`);
    for (const id of ["cindra-m1", "cindra-m6", "cafe-lotus"]) {
      for (let grade = 1; grade <= 10; grade++) { for (const graded of [true, false]) { assert.ok(sellPrice(id, { id: 1, grade, graded }) < buyPrice(id, { id: 1, grade, graded })); } }
    }
  });

  it("offers only worn copies without a grade as spares", () => {
    const profile = freshProfile();
    const grades: [number, boolean][] = [[2, true], [9, false], [3, false], [10, true], [5, false]];
    grades.forEach(([grade, graded], id) => addCopy(profile, "cindra-m1", { id, grade, graded }));
    assert.deepStrictEqual(spares(profile, "cindra-m1").map(({ grade }) => grade), [3, 5, 9]);
    const copy: Copy = { id: 0, grade: 10, graded: true };
    assert.deepStrictEqual(readWare(wareKey("cafe-lotus", copy)), { card: "cafe-lotus", copy });
    assert.strictEqual(readWare("cindra-m1"), null);
  });

  it("plays a deck with its owner's best copies", () => {
    const profile = { ...freshProfile(), cards: {}, copies: {} };
    ([[2, true], [9, false], [3, false], [10, true]] as [number, boolean][]).forEach(([grade, graded], id) => addCopy(profile, "cindra-m1", { id, grade, graded }));
    assert.deepStrictEqual(deckLooks(profile, ["cindra-m1", "cindra-m1", "vitrix-m1"]), { "cindra-m1": ["10g/3", "2g/0"], "vitrix-m1": [] });
    assert.deepStrictEqual(readLook("10g/3"), { id: 3, grade: 10, graded: true });
    assert.strictEqual(readLook(""), null);
  });

  it("gives cards from before there were grades a condition, and keeps it", () => {
    const player = playerOf("another old key of 24 letters");
    savePlayer(player, { cards: { "cindra-m1": 3 } });
    const { copies } = loadProfile(player);
    assert.strictEqual(copies["cindra-m1"].length, 3);
    assert.deepStrictEqual(loadProfile(player).copies, copies);
    updateProfile(player, (profile) => { profile.coins++; });
    assert.deepStrictEqual(loadProfile(player).copies, copies);

    db.prepare("INSERT INTO stock VALUES (?, ?)").run("cindra-m2", 4);
    loadStock();
    const total = () => [...stock].reduce((sum, [key, count]) => sum + (readWare(key).card === "cindra-m2" ? count : 0), 0);
    assert.strictEqual(total(), 4);
    loadStock();
    assert.strictEqual(total(), 4, "only once");
    for (const key of [...stock.keys()]) { restock(key, -stock.get(key)); }
  });

  it("reads profiles saved by older versions", () => {
    const player = playerOf("an old key of 24 letters");
    savePlayer(player, { coins: 5, deck: ["gone", "cindra-m1"] });
    assert.deepStrictEqual(loadProfile(player), { ...freshProfile(), coins: 5, decks: [{ id: 1, name: "My deck", cards: ["cindra-m1"], energy: Array(PLANET_PILE).fill("cindra-e1") }], current: 1, account: null, discord: null });
    updateProfile(player, (profile) => { profile.coins++; });
    assert.ok(!("deck" in loadPlayer<object>(player)), "it's only saved the new way");
    assert.strictEqual(loadProfile(player).decks.length, 1);
  });

  it("lets each copy of a card be in one deck only", () => {
    const profile = { ...freshProfile(), cards: {}, copies: {} };
    for (let id = 0; id < 3; id++) { addCopy(profile, "cindra-m1", { id, grade: 5, graded: false }); addCopy(profile, "cindra-e4", { id, grade: 5, graded: false }); }
    putDeck(profile, { id: 1, name: "One", cards: ["cindra-m1"], energy: ["cindra-e4", "cindra-e1"] });
    assert.deepStrictEqual(freeFor(profile, 2), { "cindra-m1": 2, "cindra-e4": 2 });
    assert.deepStrictEqual(freeFor(profile, 1), { "cindra-m1": 3, "cindra-e4": 3 }, "its own copies are its own");
    putDeck(profile, { id: 2, name: "Two", cards: ["cindra-m1", "cindra-m1"], energy: [] });
    assert.strictEqual(sellable(profile, "cindra-m1"), 0);
    assert.deepStrictEqual(spares(profile, "cindra-m1"), [], "a third copy isn't a spare while a deck has it");
    assert.match(whyNotSave(["cindra-m1"], freeFor(profile, 3)), /another deck/);
    assert.strictEqual(whyNotSave(["cindra-m1"], freeFor(profile, 1)), null, "too few cards can be saved");
    assert.strictEqual(profile.current, 2);
    assert.strictEqual(deckToPlay(profile), null, "but not played");
  });
});

describe("collecting in the café", () => {
  beforeEach(async () => { await colyseus.cleanup(); });
  let people = 0;
  const known = Object.keys(CARDS);
  const newKey = () => `a secret key for tests ${people++} ${Math.random()}`;

  async function enter(key = newKey()) {
    const room = await colyseus.createRoom("lobby", {});
    const lobby = await colyseus.connectTo(room as any, { key }) as any;
    const got = { profile: null as OwnProfile, denied: [] as string[], accounts: [] as any[], seats: [] as any[] };
    lobby.onMessage("profile", (profile: OwnProfile) => { got.profile = profile; });
    lobby.onMessage("denied", (reason: string) => { got.denied.push(reason); });
    lobby.onMessage("seat", (seat: any) => { got.seats.push(seat); });
    lobby.onMessage("account", (answer: any) => { got.accounts.push(answer); if (answer.profile) { got.profile = answer.profile; } });
    lobby.send("profile");
    await until("the profile arrives", () => got.profile);
    const ask = async (type: "register" | "login" | "logout", data: object) => {
      const before = got.accounts.length;
      lobby.send(type, data);
      await until("the door answers", () => got.accounts.length > before);
      return got.accounts[before];
    };
    return { lobby, got, key, ask };
  }

  it("gives one starter deck, sells two boosters, and keeps it all for next time", async () => {
    const { lobby, got, key } = await enter();
    lobby.send("booster", { planet: "cindra", known });
    await until("no booster before the starter deck", () => got.denied.length === 1);
    lobby.send("starter", { planets: ["cindra", "cindra"] });
    lobby.send("starter", { planets: ["cindra", "nocthra"] });
    lobby.send("starter", { planets: ["vitrix", "mosshara"] });
    await until("a second one is refused", () => got.denied.length === 2);
    assert.deepStrictEqual(planetsOf(got.profile.decks[0].cards), ["cindra", "nocthra"]);
    lobby.send("booster", { planet: "nonsense", known });
    for (let i = 0; i < 2; i++) {
      lobby.send("booster", { planet: "vitrix", known });
      await until("the booster is there", () => got.profile.unopened);
      lobby.send("opened", { id: got.profile.unopened.id });
      await until("it's opened", () => !got.profile.unopened);
    }
    lobby.send("booster", { planet: "vitrix", known });
    await until("two boosters are all it can pay", () => got.denied.length === 3);
    assert.ok(got.profile.coins < BOOSTER_PRICE);
    await lobby.leave();
    const again = await enter(key);
    assert.deepStrictEqual(again.got.profile, got.profile);
  });

  it("keeps a booster that's paid for until it's opened, and charges once", async () => {
    const { lobby, got, key } = await enter();
    lobby.send("starter", { planets: ["cindra", "nocthra"] });
    await until("the deck is there", () => got.profile.starter);
    lobby.send("booster", { planet: "vitrix", known: known.slice(1) });
    await until("a page that lacks a card is refused", () => got.denied.length === 1);
    assert.strictEqual(got.profile.coins, START_COINS);
    lobby.send("booster", { planet: "vitrix", known });
    await until("the booster is there", () => got.profile.unopened);
    const { unopened, coins, cards } = got.profile;
    assert.strictEqual(coins, START_COINS - BOOSTER_PRICE);
    await lobby.leave();

    const again = await enter(key);
    assert.deepStrictEqual(again.got.profile.unopened, unopened);
    again.lobby.send("booster", { planet: "cindra", known });
    again.lobby.send("opened", { id: "another" });
    again.lobby.send("starter", { planets: ["cindra", "nocthra"] });
    await until("all of it is handled", () => again.got.denied.length === 1);
    assert.deepStrictEqual(loadProfile(playerOf(key)).unopened, unopened);
    assert.deepStrictEqual(loadProfile(playerOf(key)).cards, cards);
    assert.strictEqual(loadProfile(playerOf(key)).coins, coins);
    again.lobby.send("opened", { id: unopened.id });
    await until("it's opened", () => !loadProfile(playerOf(key)).unopened);
  });

  it("buys spare cards from players, and sells only those", async () => {
    const seller = await enter(), buyer = await enter();
    for (const { lobby, got } of [seller, buyer]) {
      lobby.send("starter", { planets: ["cindra", "nocthra"] });
      await until("the deck is there", () => got.profile.starter);
    }
    const card = "vitrix-m6";
    const ware = `${card}/3`, prized = `${card}/9g`;
    buyer.lobby.send("buy", { ware });
    await until("nobody sold one yet", () => buyer.got.denied.length === 1);
    buyer.lobby.send("buy", { card });
    await until("old pages are told", () => buyer.got.denied.some((reason) => /Reload/.test(reason)));
    updateProfile(playerOf(seller.key), (profile) => { for (let id = 1; id <= 5; id++) { addCopy(profile, card, id === 5 ? { id, grade: 9, graded: true } : { id, grade: 3, graded: false }); } });
    seller.lobby.send("sell", { card, ids: [1, 1, 77] });
    await until("one they don't have is refused", () => seller.got.denied.length === 1);
    const [own] = seller.got.profile.decks[0].cards;
    seller.lobby.send("sell", { card: own, ids: [seller.got.profile.copies[own][0].id] });
    await until("cards in the deck stay", () => seller.got.denied.length === 2);
    seller.lobby.send("sell", { card, ids: [1, 2, 3, 5] });
    await until("the shelf shows them", () => buyer.lobby.state.stock.get(ware) === 3 && buyer.lobby.state.stock.get(prized) === 1 && seller.got.profile.cards[card] === 1);
    assert.deepStrictEqual(seller.got.profile.copies[card], [{ id: 4, grade: 3, graded: false }]);
    assert.strictEqual(seller.got.profile.coins, START_COINS + SELL_COINS.rare * 3 + SELL_COINS.rare * GRADE_WORTH[8]);
    buyer.lobby.send("buy", { ware });
    await until("one is bought", () => buyer.got.profile.cards[card] === 1 && buyer.lobby.state.stock.get(ware) === 2);
    assert.strictEqual(buyer.got.profile.coins, START_COINS - CARD_PRICE.rare);
    assert.strictEqual(db.prepare("SELECT count FROM stock WHERE card = ?").get(ware).count, 2, "it's saved");
    updateProfile(playerOf(buyer.key), (profile) => { profile.coins = 1000; });
    buyer.lobby.send("buy", { ware: prized });
    await until("the graded one is bought", () => buyer.got.profile.copies[card].some((copy) => copy.graded && copy.grade === 9));
    assert.strictEqual(buyer.got.profile.coins, 1000 - CARD_PRICE.rare * GRADE_WORTH[8]);
    const refused = buyer.got.denied.length;
    for (let i = 0; i < 3; i++) { buyer.lobby.send("buy", { ware }); }
    await until("it's sold out", () => buyer.got.denied.length === refused + 1 && !buyer.lobby.state.stock.has(ware));
    assert.strictEqual(buyer.got.profile.cards[card], 4, "more than two can be owned");
    assert.strictEqual(sellable(buyer.got.profile, card), 4);
  });

  it("grades a card once, for a fee, and for good", async () => {
    const { lobby, got, key } = await enter();
    const results: any[] = [];
    lobby.onMessage("graded", (result: any) => { results.push(result); });
    const card = "cindra-m6";
    updateProfile(playerOf(key), (profile) => {
      profile.starter = true;
      profile.coins = GRADING_FEE.rare;
      addCopy(profile, card, { id: 1, grade: 4, graded: false });
      addCopy(profile, card, { id: 2, grade: 4, graded: false });
    });
    lobby.send("grade", { card, id: 1 });
    await until("it's graded", () => results.length === 1);
    const saved = loadProfile(playerOf(key));
    assert.strictEqual(saved.coins, 0);
    assert.deepStrictEqual(saved.copies[card], [{ id: 1, grade: results[0].grade, graded: true }, { id: 2, grade: 4, graded: false }]);
    assert.ok(results[0].from === 4 && results[0].grade >= 4);
    lobby.send("grade", { card, id: 1 });
    lobby.send("grade", { card, id: 2 });
    lobby.send("grade", { card, id: 3 });
    await until("a second time, without coins, or one that's not there is refused", () => got.denied.length === 3);
    assert.deepStrictEqual(loadProfile(playerOf(key)), saved);
  });

  it("sells energy boosters for coins only, and grades what's in them", async () => {
    const { lobby, got, key } = await enter();
    const results: any[] = [];
    lobby.onMessage("graded", (result: any) => { results.push(result); });
    lobby.send("starter", { planets: ["cindra", "nocthra"] });
    await until("the deck is there", () => got.profile.starter);
    updateProfile(playerOf(key), (profile) => { profile.packs = 1; });
    lobby.send("booster", { planet: "energy", known });
    await until("the booster is there", () => got.profile.unopened);
    assert.deepStrictEqual([got.profile.coins, got.profile.packs], [START_COINS - ENERGY_BOOSTER_PRICE, 1], "the free one is for planet boosters");
    const { id, pulls } = got.profile.unopened;
    assert.strictEqual(pulls.length, 3);
    lobby.send("opened", { id });
    const [{ card, copy }] = pulls;
    lobby.send("grade", { card, id: copy.id });
    await until("a common energy card is graded", () => results.length === 1 && got.profile.copies[card].some((own) => own.id === copy.id && own.graded));
    assert.strictEqual(got.profile.coins, START_COINS - ENERGY_BOOSTER_PRICE - GRADING_FEE.common);
    updateProfile(playerOf(key), (profile) => { profile.coins = ENERGY_BOOSTER_PRICE - 1; });
    lobby.send("booster", { planet: "energy", known });
    await until("it isn't given away", () => got.denied.length === 1);
  });

  it("saves an energy deck, and keeps its cards from being sold", async () => {
    const { lobby, got, key } = await enter();
    lobby.send("starter", { planets: ["cindra", "nocthra"] });
    await until("the energy deck comes with the deck", () => got.profile.decks[0]?.energy.length === PLANET_PILE);
    const [deck] = got.profile.decks;
    updateProfile(playerOf(key), (profile) => { addCopy(profile, "cindra-e4", { id: 7, grade: 5, graded: false }); });
    lobby.send("deck", { ...deck, energy: ["cindra-e4", "cindra-e4", ...deck.energy.slice(0, 10)] });
    await until("it's saved, with the one they own", () => copiesIn(got.profile.decks[0].energy, "cindra-e4") === 1 && got.profile.decks[0].energy.length === PLANET_PILE);
    lobby.send("sell", { card: "cindra-e4", ids: [7] });
    await until("it stays", () => got.denied.length === 1);
    assert.strictEqual(loadProfile(playerOf(key)).cards["cindra-e4"], 1);
  });

  it("sells single cards, and saves only decks of owned cards", async () => {
    const { lobby, got } = await enter();
    lobby.send("starter", { planets: ["cindra", "nocthra"] });
    await until("the deck is there", () => got.profile.starter);
    const { coins, decks: [{ cards, energy }] } = got.profile;
    const better = [...cards.slice(0, DECK_MIN - 1), "cindra-m6"];
    lobby.send("deck", { id: 1, name: "Better", cards: better, energy });
    await until("a card they don't own is refused", () => got.denied.length === 1);
    restock("cindra-m6/5", 1);
    lobby.send("buy", { ware: "constructor/5" });
    lobby.send("buy", { ware: "cindra-m6/5" });
    await until("the card is bought", () => got.profile.cards["cindra-m6"] === 1);
    assert.strictEqual(got.profile.coins, coins - CARD_PRICE.rare);
    lobby.send("deck", { id: 1, name: "  Better <k>\n", cards: better, energy });
    await until("the deck is saved", () => got.profile.decks[0].cards.includes("cindra-m6"));
    assert.strictEqual(got.profile.decks[0].name, "Better k");
  });

  it("saves up to 6 decks, never the same copy in two, and takes them apart again", async () => {
    const { lobby, got } = await enter();
    lobby.send("starter", { planets: ["cindra", "nocthra"] });
    await until("the deck is there", () => got.profile.starter);
    const [{ cards }] = got.profile.decks, [card] = cards;
    lobby.send("deck", { id: 2, name: "Second", cards: [card], energy: [] });
    await until("both copies are in the first deck", () => got.denied.length === 1);
    lobby.send("deck", { id: 1, name: "First", cards: cards.slice(1), energy: [] });
    lobby.send("deck", { id: 2, name: "Second", cards: [card], energy: [] });
    await until("one copy each", () => got.profile.decks.length === 2);
    assert.strictEqual(got.profile.current, 2);
    lobby.send("sell", { card, ids: [got.profile.copies[card][0].id] });
    await until("neither can be sold", () => got.denied.length === 2);
    for (const id of [0, 7, 1.5, "3"]) { lobby.send("deck", { id, name: "Nowhere", cards: [], energy: [] }); }
    for (let id = 3; id <= 6; id++) { lobby.send("deck", { id, name: "", cards: [], energy: [] }); }
    await until("there are six", () => got.profile.decks.length === 6);
    assert.deepStrictEqual(got.profile.decks.map(({ name }) => name), ["First", "Second", "Deck 3", "Deck 4", "Deck 5", "Deck 6"]);
    lobby.send("deleteDeck", { id: 2 });
    lobby.send("deck", { id: 1, name: "First", cards, energy: [] });
    await until("its card is free again", () => got.profile.decks.length === 5 && got.profile.decks[0].cards.length === cards.length);
    assert.strictEqual(got.denied.length, 2);
  });

  it("turns a guest into an account that works from another browser, and logs out", async () => {
    const name = `Tester${Date.now() % 1e6}`, password = "correct horse";
    const a = await enter();
    a.lobby.send("starter", { planets: ["cindra", "nocthra"] });
    await until("the deck is there", () => a.got.profile.starter);
    assert.ok((await a.ask("register", { name: "x", password })).error);
    assert.ok((await a.ask("register", { name, password: "short" })).error);
    const { key, profile } = await a.ask("register", { name, password });
    assert.strictEqual(profile.account, name);
    assert.ok(profile.starter, "what the guest had is still there");

    const b = await enter();
    assert.ok((await b.ask("register", { name: name.toUpperCase(), password })).error, "the name is taken");
    assert.ok((await b.ask("login", { name, password: "wrong horse" })).error);
    const login = await b.ask("login", { name: name.toLowerCase(), password });
    assert.deepStrictEqual(login.profile, profile);
    assert.notStrictEqual(login.key, key);
    assert.strictEqual((await enter(key)).got.profile.account, name, "the key logs in the next time");
    assert.ok(!JSON.stringify(b.lobby.state.toJSON()).includes(name), "nobody else sees the name");

    const out = await b.ask("logout", { key: login.key, guest: b.key });
    assert.strictEqual(out.profile.account, null);
    assert.strictEqual((await enter(login.key)).got.profile.account, null, "the old key is worth nothing");
  });

  it("stops guessing passwords", async () => {
    const { ask } = await enter();
    const data = { name: `Nobody${Date.now() % 1e6}`, password: "not this one" };
    for (let i = 0; i < 5; i++) { assert.match((await ask("login", data)).error, /match/); }
    assert.match((await ask("login", data)).error, /Wait/);
  });

  it("plays with the deck someone built, and pays when the match ends", async () => {
    const { lobby, got, key } = await enter();
    lobby.send("starter", { planets: ["vitrix", "nocthra"] });
    await until("the deck is there", () => got.profile.starter);
    lobby.send("sit", { ticket: 1 });
    await until("a seat is given", () => got.seats.length);
    const match = await colyseus.sdk.consumeSeatReservation<any>(got.seats[0].reservation);
    let deck: string[], reward: any;
    for (const type of ["hand", "events", "refused"]) { match.onMessage(type, () => {}); }
    match.onMessage("deck", (cards: string[]) => { deck = cards; });
    match.onMessage("reward", (answer: any) => { reward = answer; });
    const cafe = colyseus.getRoomById(match.roomId) as unknown as CafeRoom;
    cafe.pace = 0.002;
    cafe.state.seconds = 1;
    await until("the deck is dealt", () => deck);
    assert.deepStrictEqual(deck, [...got.profile.decks[0].cards].sort());
    assert.ok(!JSON.stringify(match.state.toJSON()).includes(playerOf(key)));
    (cafe as any).actions[0] = 3; // took part
    await until("the match ends", () => {
      if (cafe.state.phase === "playing" && cafe.match.turn === 0) { match.send("endTurn"); }
      return reward;
    });
    assert.strictEqual(reward.reward.coins, COINS.botLoss);
    assert.strictEqual(reward.profile.coins, START_COINS + COINS.botLoss);
    assert.strictEqual(loadProfile(playerOf(key)).stamps, 1);
  });

  it("saves nothing when a change is refused", async () => {
    const { lobby, got, key } = await enter();
    updateProfile(playerOf(key), (profile) => { profile.starter = true; profile.coins = 10; });
    lobby.send("booster", { planet: "cindra", known });
    await until("it's refused", () => got.denied.length === 1);
    assert.strictEqual(loadProfile(playerOf(key)).coins, 10);
  });
});
