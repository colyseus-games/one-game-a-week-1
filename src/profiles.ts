import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { NAME_LENGTH, PASSWORD_LENGTH, addCopy, fitEnergy, freeFor, freshProfile, isCard, takeCopy, type OwnProfile, type Profile } from "./shared/collection.js";
import { newCopy, type Copy } from "./shared/grading.js";
import { readDiscordTicket } from "./discord.js";
import { cleanName } from "./shared/lobby.js";
import { givable, handOver, type Offered, type TradeCard } from "./shared/trading.js";
import { atomically, db, loadPlayer, savePlayer } from "./storage.js";

/*
 * Everyone has a profile, saved under a player id that never leaves the server. The client holds a secret key:
 * a guest's is made by the browser, and an account's is handed out on login. Only hashes of keys are stored.
 * Creating an account gives the guest's own profile a name and a password, so nothing collected gets lost.
 * Signing in with Discord does the same without a password, and can be added to an account that has one.
 */
const accountByName = db.prepare("SELECT * FROM accounts WHERE key = ?");
const accountByPlayer = db.prepare("SELECT name FROM accounts WHERE player = ?");
const addAccount = db.prepare("INSERT INTO accounts (key, name, player, salt, hash) VALUES (?, ?, ?, ?, ?)");
const sessionPlayer = db.prepare("SELECT player FROM sessions WHERE key = ?");
const addSession = db.prepare("INSERT INTO sessions (key, player) VALUES (?, ?)");
const dropSession = db.prepare("DELETE FROM sessions WHERE key = ?");
/** An account stays logged in on its latest 10 browsers. */
const trimSessions = db.prepare("DELETE FROM sessions WHERE player = ?1 AND rowid NOT IN (SELECT rowid FROM sessions WHERE player = ?1 ORDER BY rowid DESC LIMIT 10)");

const discordById = db.prepare("SELECT player FROM discord WHERE id = ?");
const discordByPlayer = db.prepare("SELECT name FROM discord WHERE player = ?");
const addDiscord = db.prepare("INSERT INTO discord (id, player, name) VALUES (?, ?, ?)");
const renameDiscord = db.prepare("UPDATE discord SET name = ? WHERE id = ?");

const digest = (key: string) => createHash("sha256").update(key).digest("hex");

/** Whose key this is. One that isn't a login is a guest's. Without a key it's a guest nobody can come back as. */
export function playerOf(key: unknown): string {
  const hash = digest(typeof key === "string" && key.length >= 20 && key.length <= 100 ? key : randomBytes(24).toString("hex"));
  return (sessionPlayer.get(hash)?.player as string | undefined) ?? hash;
}

/** A copy from before there were grades. Its condition comes from whose it is, so it's the same until it's saved. */
function oldCopy(player: string, card: string, i: number): Copy {
  const hash = createHash("sha256").update(`${player}/${card}/${i}`).digest();
  let at = 0;
  return newCopy(() => hash.readUInt32LE(4 * at++) / 2 ** 32);
}

export function loadProfile(player: string): OwnProfile {
  // everyone had one deck before there were several
  const { deck: only, energy, ...saved } = loadPlayer<Partial<Profile> & { deck?: string[]; energy?: string[] }>(player) ?? {};
  const profile: Profile = { ...freshProfile(), ...saved };
  if (!saved.decks && only?.length) { Object.assign(profile, { decks: [{ id: 1, name: "My deck", cards: only, energy: energy ?? [] }], current: 1 }); }
  // regulars from before there was a list of first steps know their way around
  if (saved.starter && !saved.guide) { profile.guide = { done: ["starter"], hidden: true }; }
  for (const [card, count] of Object.entries(profile.cards)) {
    const copies = profile.copies[card] ?? [];
    if (copies.length !== count) { profile.copies[card] = Array.from({ length: count }, (_, i) => copies[i] ?? oldCopy(player, card, i)); }
  }
  // cards can be taken out of the game
  for (const deck of profile.decks) { deck.cards = deck.cards.filter(isCard); deck.energy = deck.energy.filter(isCard); }
  for (const deck of profile.decks) { deck.energy = fitEnergy(deck.energy, deck.cards, freeFor(profile, deck.id)); }
  if (!profile.unopened?.pulls.every(({ card }) => isCard(card))) { profile.unopened = null; }
  return { ...profile, account: (accountByPlayer.get(player)?.name as string | undefined) ?? null, discord: discordName(player) };
}

/** The Discord name of who signed in with it, which everyone in the café sees. */
export function discordName(player: string): string | null {
  return (discordByPlayer.get(player)?.name as string | undefined) ?? null;
}

/**
 * Changes a profile and saves it, all at once. Returns what `change` does. When that throws nothing is saved, and
 * neither is what it did to the cashier's stock.
 */
export function updateProfile<T>(player: string, change: (profile: Profile) => T): T {
  return atomically(() => {
    const { account, discord, ...profile } = loadProfile(player);
    const result = change(profile);
    savePlayer(player, profile);
    return result;
  });
}

/** One side of a trade: whose cards, and which copies they give away. */
export interface Trader { player: string; gives: Offered[]; }

/**
 * Swaps cards between two players, and returns what each of them got. Both profiles are read again, checked and saved in
 * one transaction, so every card has exactly one owner whenever the server stops. Returns null, with nothing changed,
 * when one of them can't give all of it anymore.
 */
export function swapCards(traders: [Trader, Trader]): [TradeCard[], TradeCard[]] | null {
  const [a, b] = traders;
  if (a.player === b.player) { return null; } // one profile saved twice would lose a side
  return atomically(() => {
    const profiles = traders.map(({ player }) => {
      const { account, discord, ...profile } = loadProfile(player);
      return profile;
    });
    if (traders.some(({ gives }, i) => givable(profiles[i], gives).length !== gives.length)) { return null; }
    const taken = traders.map(({ gives }, i) => gives.map(({ card, id }) => ({ card, copy: takeCopy(profiles[i], card, id) })));
    const got = profiles.map((profile, i) => taken[1 - i].map(({ card, copy }) => {
      const own = handOver(copy, profile.copies[card], Math.random);
      addCopy(profile, card, own);
      return { card, copy: own };
    }));
    traders.forEach(({ player }, i) => savePlayer(player, profiles[i]));
    return [got[0], got[1]];
  });
}

// ---------------------------------------------------------------- accounts

/** Something to tell the player. */
export class AccountError extends Error {}

/** 16 MB and a fraction of a second each, so they're done one at a time. */
let hashing: Promise<unknown> = Promise.resolve();
let queued = 0;
function hashPassword(password: string, salt: Buffer): Promise<Buffer> {
  if (queued >= 20) { throw new AccountError("Too many people at the door. Try again in a moment"); }
  queued++;
  const job = hashing.then(() => new Promise<Buffer>((resolve, reject) => {
    scrypt(password.normalize("NFKC"), salt, 32, { N: 2 ** 14, r: 8, p: 5, maxmem: 2 ** 26 }, (e, hash) => { if (e) { reject(e); } else { resolve(hash); } });
  })).finally(() => { queued--; });
  hashing = job.catch(() => {});
  return job;
}

/** Wrong passwords per account name, and until when it takes no more. */
const failures = new Map<string, { count: number; until: number }>();
const MAX_FAILURES = 5, LOCK_MS = 60_000;

const nameKey = (name: string) => name.normalize("NFKC").toLowerCase();

function read(name: unknown, password: unknown): { name: string; password: string } {
  if (typeof name !== "string" || !/^[\p{L}\p{N}_-]+$/u.test(name.trim()) || name.trim().length < NAME_LENGTH.min || name.trim().length > NAME_LENGTH.max) {
    throw new AccountError(`A name has ${NAME_LENGTH.min} to ${NAME_LENGTH.max} letters or digits`);
  }
  if (typeof password !== "string" || password.length < PASSWORD_LENGTH.min || password.length > PASSWORD_LENGTH.max) {
    throw new AccountError(`A password has at least ${PASSWORD_LENGTH.min} characters`);
  }
  return { name: name.trim(), password };
}

/** Logs in this browser: the key it has to keep. */
function startSession(player: string): string {
  const key = randomBytes(32).toString("hex");
  addSession.run(digest(key), player);
  trimSessions.run(player);
  return key;
}

/** Turns a guest into an account, with everything they have. Returns their new key. */
export async function register(player: string, data: { name?: unknown; password?: unknown }): Promise<string> {
  const { name, password } = read(data.name, data.password);
  if (accountByPlayer.get(player)) { throw new AccountError("You're logged in already"); }
  if (accountByName.get(nameKey(name))) { throw new AccountError("That name is taken"); }
  const salt = randomBytes(16);
  const hash = await hashPassword(password, salt);
  try {
    addAccount.run(nameKey(name), name, player, salt.toString("hex"), hash.toString("hex"));
  } catch {
    throw new AccountError("That name was just taken"); // someone was faster
  }
  return startSession(player);
}

export async function login(data: { name?: unknown; password?: unknown }): Promise<{ player: string; key: string }> {
  const { name, password } = read(data.name, data.password);
  const id = nameKey(name);
  const failed = failures.get(id);
  if (failed && failed.count >= MAX_FAILURES) {
    if (Date.now() < failed.until) { throw new AccountError("Too many wrong passwords. Wait a minute"); }
    failures.delete(id);
  }
  // counted before the slow part, so many at once don't get around it
  if (failures.size > 5000) { failures.clear(); }
  failures.set(id, { count: (failures.get(id)?.count ?? 0) + 1, until: Date.now() + LOCK_MS });
  const account = accountByName.get(id);
  // a name that doesn't exist takes just as long
  const hash = await hashPassword(password, Buffer.from((account?.salt as string) ?? "00", "hex"));
  if (!account || !timingSafeEqual(hash, Buffer.from(account.hash as string, "hex"))) {
    throw new AccountError("That name and password don't match");
  }
  failures.delete(id);
  return { player: account.player as string, key: startSession(account.player as string) };
}

/**
 * Signs in whoever the ticket belongs to. The first time, what `player` has becomes theirs. `key` is the login this
 * browser has, kept when it's theirs. `claimed` says that a guest became this account.
 */
export function signInWithDiscord(player: string, data: { ticket?: unknown; key?: unknown }): { player: string; key: string; claimed: boolean } {
  const who = readDiscordTicket(data.ticket);
  if (!who) { throw new AccountError("Discord sign-in didn't work. Try again"); }
  const name = cleanName(who.name);
  const { account, discord } = loadProfile(player);
  let owner = discordById.get(who.id)?.player as string | undefined;
  let claimed = false;
  if (owner) {
    if (owner !== player && account && !discord) { throw new AccountError("That Discord account has its own collection here. Log out first to use it"); }
    renameDiscord.run(name, who.id);
  } else {
    // someone else's Discord account on this browser starts from nothing
    owner = discord === null ? player : randomBytes(32).toString("hex");
    claimed = discord === null && account === null;
    addDiscord.run(who.id, owner, name);
  }
  const { key } = data;
  const kept = typeof key === "string" && sessionPlayer.get(digest(key))?.player === owner;
  return { player: owner, key: kept ? key : startSession(owner), claimed };
}

export function logout(key: unknown) {
  if (typeof key === "string") { dropSession.run(digest(key)); }
}
