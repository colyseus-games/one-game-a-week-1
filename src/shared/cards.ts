export type PlanetId = "cindra" | "vitrix" | "mosshara" | "nocthra";
/** Keywords a monster has, by itself or from its Gear. */
export type Ability = "ambush" | "drift" | "grow" | "shell" | "formation" | "shield" | "warp" | "stealth";
/** With the ones that are done to monsters. */
export type Keyword = Ability | "boost" | "surge" | "weaken" | "pin" | "ready" | "armor" | "daze" | "encore" | "action" | "exhaust" | "sacrifice";
/** Energy cards make up a deck of their own, see "collection.ts". They're never in a hand. */
export type CardType = "monster" | "trick" | "gear" | "energy";
export type Rarity = "common" | "uncommon" | "rare" | "super";
/** What a card is dropped on. "table" needs no aim. "other" is only for Actions: another of your monsters. */
export type Aim = "table" | "ally" | "other" | "enemy" | "enemyOnMoon" | "moon";

export interface Planet {
  id: PlanetId; name: string; color: number;
  /** What its monsters and Gear do, and the number that goes with it. */
  ability: Ability; value: number; style: string;
}

/** When a card came to the café: the game's editions. A new set of cards gets the next one. */
export const CENTURIES = [{ id: 1, name: "1st century" }, { id: 2, name: "2nd century" }, { id: 3, name: "3rd century" }, { id: 4, name: "4th century" }, { id: 5, name: "5th century" }, { id: 6, name: "6th century" }, { id: 7, name: "7th century" }] as const;
export type Century = (typeof CENTURIES)[number]["id"];

/** Energy, and Power by color: what a card costs to play, or an Action to use. */
export interface Cost {
  /** Energy, from planets of any color. */
  cost: number;
  /** Its Power cost: how many of its player's energy cards of which color it recycles, dark or not, besides its energy. */
  recycle?: Partial<Record<PlanetId, number>>;
}

/** What a monster, or who wears a Gear, can do again and again, for a price of its own. `rules.ts` has the effects. */
export interface CardAction extends Cost {
  /** It can't move any more this turn, so it has to be able to. */
  exhaust?: true;
  /** What's destroyed to pay for it: the monster itself, or another one, which is then what it's aimed at. */
  sacrifice?: "self" | "other";
  /** How often it can be used each turn. Once if left out. */
  times?: number;
  aim: Exclude<Aim, "moon">;
  /** Can also be used in a showdown, by either player. It waits on the chain, like a Trick. */
  showdown?: true;
  /** Written like the effects of cards. */
  effect: string;
}

export interface Card extends Cost {
  id: string;
  name: string;
  century: Century;
  /** None for café cards, which go with every planet. */
  planet?: PlanetId;
  type: CardType;
  rarity: Rarity;
  aim: Aim;
  /** When the effect happens. None for cards without one. */
  trigger?: Trigger;
  /** What happens then. Keywords in it are written {pin} or {boost:2}: see `effectText`. */
  effect: string;
  /** Base Power for monsters, bonus Power for gear, 0 for tricks. */
  power: number;
  /** The keywords it has, or gives as Gear, each with its number (1 for those without). */
  abilities?: Partial<Record<Ability, number>>;
  /** Tricks that can also be played in a showdown, by either player. */
  showdown?: boolean;
  /** With `aim: "moon"`: for a moon where you have monsters, instead of enemies. */
  friendly?: boolean;
  /** Only on monsters and Gear. */
  action?: CardAction;
  /** The card this one is another picture of. Everything else about them is the same: see `baseOf`. */
  altOf?: string;
  /** A joke that changes nothing, shown beside the enlarged card. */
  flavor?: string;
}

export const PLANET_IDS: PlanetId[] = ["cindra", "vitrix", "mosshara", "nocthra"];

export const PLANETS: Record<PlanetId, Planet> = {
  cindra: { id: "cindra", name: "Cindra", color: 0xff5a3c, ability: "ambush", value: 1, style: "Fast and fiery. Strike before they settle in." },
  vitrix: { id: "vitrix", name: "Vitrix", color: 0x4da3ff, ability: "drift", value: 1, style: "Slippery and quick. Always where it matters." },
  mosshara: { id: "mosshara", name: "Mosshara", color: 0x5fd068, ability: "grow", value: 3, style: "Patient and huge. Wins the long game." },
  nocthra: { id: "nocthra", name: "Nocthra", color: 0x9b6bff, ability: "shell", value: 2, style: "Tough and sneaky. Hard to push off a moon." },
};

/**
 * The moments a card can act on. Every effect that isn't a keyword names one of these, and the card shows it as
 * "<name>: <effect>." `rules.ts` fires them; the last two are lasting effects rather than moments.
 */
export const TRIGGERS = {
  played: { name: "On Play", meaning: "Once, as soon as you play the card." },
  turnStart: { name: "Start of Turn", meaning: "At the start of each of your turns, on a moon or in the dock." },
  moving: { name: "On Move", meaning: "Each time you move it, onto a moon or back to your dock. Being sent away by a Trick doesn't count." },
  attacking: { name: "On Attack", meaning: "As it moves onto a moon with enemies, before anyone can respond." },
  capturing: { name: "On Capture", meaning: "When it's on a moon as you capture it. Keeping a moon you already hold doesn't count." },
  casting: { name: "On Trick", meaning: "Each time you play a Trick, on either player's turn, before the Trick does anything." },
  reacting: { name: "On Reaction", meaning: "Each time you play a Trick in a showdown, on either player's turn, before the Trick does anything." },
  recycling: { name: "On Recycle", meaning: "Each time you pay Power for another card or its Action, on either player's turn, before that does anything." },
  killing: { name: "On Kill", meaning: "When it's still standing after a clash that destroyed an enemy, on either player's turn." },
  destroyed: { name: "On Death", meaning: "When it's destroyed or its Power is used up, on either player's turn." },
  mourning: { name: "On Loss", meaning: "Each time another of your monsters is destroyed, on either player's turn." },
  turnEnd: { name: "End of Turn", meaning: "At the end of each of your turns, after moons are captured, on a moon or in the dock." },
  standing: { name: "On a Moon", meaning: "For as long as it stands on a moon." },
  worn: { name: "While Worn", meaning: "For as long as the monster wearing it is on the table." },
} as const;
export type Trigger = keyof typeof TRIGGERS;

/**
 * Every keyword's one definition: cards, tooltips and the glossary all read it from here. X is the number after
 * the name, on keywords that have one. Abilities are printed on monsters and Gear; the others are used in texts.
 */
export const KEYWORDS: Record<Keyword, { name: string; numbered?: true; meaning: string }> = {
  ambush: { name: "Ambush", meaning: "Doesn't rest on the turn it's played: it can move and attack at once." },
  drift: { name: "Drift", meaning: "Can move one more time each turn. A second Drift adds nothing." },
  grow: { name: "Grow", numbered: true, meaning: "Gets +1 Power at the start of each of your turns, up to +X in all." },
  shell: { name: "Shell", numbered: true, meaning: "Has +X Power on a moon during the enemy's turn." },
  formation: { name: "Formation", numbered: true, meaning: "Has +X Power while another of your monsters is on the same moon." },
  shield: { name: "Shield", meaning: "Blocks the next damage it takes, all of it, and is then used up. Doesn't stop Destroy or Weaken." },
  warp: { name: "Warp", meaning: "Can move from one moon straight to the other, without going back to the dock first." },
  stealth: { name: "Stealth", meaning: "The enemy can't target it in its dock, only on a moon. You always can." },
  boost: { name: "Boost", numbered: true, meaning: "+X Power for as long as the monster lives. Boosts add up." },
  surge: { name: "Surge", numbered: true, meaning: "+X Power until the end of this turn. Surges add up." },
  weaken: { name: "Weaken", numbered: true, meaning: "-X Power for as long as the monster lives. It adds up, and a monster with no Power left is destroyed." },
  pin: { name: "Pin", meaning: "A pinned monster can't move until its owner's next turn is over." },
  ready: { name: "Ready", meaning: "It can move again this turn, even if it just arrived. Doesn't undo Pin." },
  armor: { name: "Armor", numbered: true, meaning: "Takes the next X damage in the monster's place, and is used up by it. Armor adds up. Doesn't stop Destroy or Weaken." },
  daze: { name: "Daze", meaning: "A dazed monster deals no damage in clashes until the end of this turn. It takes damage as always." },
  encore: { name: "Encore", meaning: "What follows happens if you've played another Trick this turn, before this one or after it on the chain." },
  action: { name: "Action", meaning: "Click the monster, or who wears the Gear, to pay this price and use it. Once per turn, from the turn it's played." },
  exhaust: { name: "Exhaust", meaning: "Part of a price: it can't move any more this turn. Only a monster that can still move can pay it." },
  sacrifice: { name: "Sacrifice", meaning: "Part of a price: the monster is destroyed first. On Death and On Loss work." },
};

/** As printed: "Drift", "Shell 2". */
export const keywordName = (keyword: Keyword, value: number | string) =>
  KEYWORDS[keyword].numbered ? `${KEYWORDS[keyword].name} ${value}` : KEYWORDS[keyword].name;

export interface Term { name: string; meaning: string; }
export const keywordTerm = (keyword: Keyword, value: number | string = "X"): Term =>
  ({ name: keywordName(keyword, value), meaning: KEYWORDS[keyword].meaning.replace(/\bX\b/, String(value)) });

/** Effects name keywords as {pin} or {boost:2}. */
const IN_TEXT = /\{(\w+)(?::(\d+))?\}/g;

/** An effect as players read it. `mark` can make its keywords stand out. */
export const effectText = (effect: string, mark = (name: string) => name) =>
  effect.replace(IN_TEXT, (_, keyword: Keyword, value) => mark(keywordName(keyword, value)));

/** What a Gear does besides giving its Power and keywords, which are told by themselves next to its wearer. "" for nothing more. */
export const gearText = (card: Card) => /^Gives \+\d+ Power( and \{[^}]+\})?\.$/.test(card.effect) ? "" : card.effect;

export const abilitiesOf = (card: Card) => Object.entries(card.abilities ?? {}) as [Ability, number][];

/** Every keyword on a card with its number: its abilities, then those its texts name, and what its Action costs. */
export const keywordsOn = (card: Card): [Keyword, number][] => [
  ...abilitiesOf(card),
  ...(card.action ? [["action", 1]] as [Keyword, number][] : []),
  ...(card.action?.exhaust ? [["exhaust", 1]] as [Keyword, number][] : []),
  ...(card.action?.sacrifice ? [["sacrifice", 1]] as [Keyword, number][] : []),
  ...[...`${card.effect} ${card.action?.effect ?? ""}`.matchAll(IN_TEXT)].map(([, keyword, value]): [Keyword, number] => [keyword as Keyword, Number(value ?? 1)])
    .filter(([keyword]) => !(keyword in (card.abilities ?? {}))),
];

/** What an Action costs, in words: "2 energy + 1 Cindra Power + exhaust". */
export const actionPrice = (action: CardAction) => [
  ...(action.cost ? [`${action.cost} energy`] : []),
  ...recycled(action).map(([planet, count]) => `${count} ${PLANETS[planet].name} Power`),
  ...(action.exhaust ? ["exhaust"] : []),
  ...(action.sacrifice ? [`sacrifice ${action.sacrifice === "self" ? "itself" : "another"}`] : []),
].join(" + ");

/** A Power cost, color by color. */
export const recycled = (card: Cost) => Object.entries(card.recycle ?? {}) as [PlanetId, number][];
/** How big a card is: its energy and its Power cost together. */
export const totalCost = (card: Card) => recycled(card).reduce((sum, [, count]) => sum + count, card.cost);

const ENERGY_TERMS = (name: string): Term[] => [
  { name: "Energy", meaning: "As a planet it gives 1 energy each turn, for any color." },
  { name: "Recycle", meaning: `Pays 1 ${name} Power, then goes under your energy deck.` },
  { name: "Rarity", meaning: "Only for looks, on the table too." },
];

/** What its Power cost and each keyword and trigger on a card mean. */
export const explain = (card: Card): Term[] => card.type === "energy" ? ENERGY_TERMS(PLANETS[card.planet].name) : [
  ...recycled(card).map(([planet, count]) => ({
    name: `${count} ${PLANETS[planet].name} Power`,
    meaning: `Besides its energy, it recycles ${count} of your ${PLANETS[planet].name} energy cards on the table, dark ones too: they go to the bottom of your energy deck.`,
  })),
  ...keywordsOn(card).map(([keyword, value]) => keywordTerm(keyword, value)),
  ...(card.trigger ? [TRIGGERS[card.trigger]] : []),
  ...(card.type === "gear" && !card.trigger ? [{ name: "Gear", meaning: `Gives +${card.power} Power to the monster wearing it.` }] : []),
];

const list: Card[] = [];

/** What a card costs: energy, then Power of its color. Bots played for these numbers: see "scripts/balance.ts". */
type Price = [energy: number, power?: number];
const priced = (planet: PlanetId, [cost, power]: Price) => ({ cost, ...(power ? { recycle: { [planet]: power } } : {}) });

/** Four sizes, called 1, 2, 4 and 6 in their ids. The 2 and the 6 have the planet's ability, the 1 and the 4 something of their own. */
function monsters(planet: PlanetId, cards: [name: string, ...Price][], small: Partial<Card>, trigger: Trigger, effect: string) {
  const sizes = [1, 2, 4, 6];
  const powers = [2, 3, 5, 8];
  cards.forEach(([name, ...price], i) => {
    const { ability, value } = PLANETS[planet];
    list.push({
      id: `${planet}-m${sizes[i]}`, name, century: 1, planet, type: "monster", ...priced(planet, price), power: powers[i],
      rarity: i === 3 ? "rare" : i === 1 ? "uncommon" : "common", aim: "table",
      abilities: i === 1 || i === 3 ? { [ability]: value } : undefined,
      trigger: i === 2 ? trigger : undefined, effect: i === 2 ? effect : "",
      ...(i === 0 ? small : {}),
    });
  });
}

/** Two of each planet, called 2 and 3 in their ids. The 3 is rare. */
function trick(planet: PlanetId, size: 2 | 3, price: Price, name: string, aim: Aim, effect: string, showdown = false) {
  list.push({
    id: `${planet}-t${size}`, name, century: 1, planet, type: "trick", ...priced(planet, price), power: 0, rarity: size === 3 ? "rare" : "common", aim,
    trigger: "played", effect, showdown,
  });
}

function gear(planet: PlanetId, price: Price, name: string) {
  const { ability, value } = PLANETS[planet];
  list.push({
    id: `${planet}-g`, name, century: 1, planet, type: "gear", ...priced(planet, price), power: 2, abilities: { [ability]: value }, rarity: "uncommon", aim: "ally",
    trigger: "worn", effect: `Gives +2 Power and {${ability}:${value}}.`,
  });
}

monsters("cindra", [["Cinder Chick", 2], ["Chili Fox", 5], ["Oven Golem", 6, 1], ["Kiln Drake", 10, 1]], { trigger: "played", effect: "Deal 1 damage to the strongest enemy." }, "attacking", "Deal 2 damage to the enemy that arrived first.");
trick("cindra", 2, [5], "Flare Shot", "enemy", "Deal 3 damage to 1 enemy.", true);
trick("cindra", 3, [5, 1], "Lava Spill", "moon", "Deal 2 damage to all enemies on 1 moon.", true);
gear("cindra", [2], "Rocket Kettle");

monsters("vitrix", [["Boba Wisp", 2], ["Glider Ray", 4], ["Storm Jelly", 5, 1], ["Tempest Leviathan", 8, 1]], { trigger: "casting", effect: "{ready} this monster." }, "capturing", "Draw 1 card.");
trick("vitrix", 2, [2], "Cold Gust", "enemyOnMoon", "Send 1 enemy on a moon to its dock.", true);
trick("vitrix", 3, [3, 1], "Second Wind", "ally", "{ready} 1 of your monsters and your strongest other one that can't move.");
list.push({
  id: "vitrix-star", name: "Dying Starlight", century: 1, planet: "vitrix", type: "trick", ...priced("vitrix", [10, 2]), power: 0, rarity: "rare", aim: "table",
  trigger: "played", effect: "Destroy all monsters on the moons, yours too.",
});
gear("vitrix", [2], "Drift Fins");

monsters("mosshara", [["Thornling", 3], ["Flowerpot Snail", 5], ["Fern Stag", 6, 1], ["Canopy Titan", 9, 1]], { trigger: "destroyed", effect: "Give your weakest monster {boost:1}." }, "capturing", "Give this monster {boost:1}.");
list.push({
  id: "mosshara-m4b", name: "Space Unicorn", century: 1, planet: "mosshara", type: "monster", ...priced("mosshara", [5]), power: 3, rarity: "uncommon", aim: "table",
  trigger: "moving", effect: "Draw 1 card.",
});
trick("mosshara", 2, [3], "Rich Soil", "ally", "Give 1 of your monsters {boost:2}.", true);
trick("mosshara", 3, [4], "Moonbloom", "table", "Flip 2 extra energy cards and gain their energy now.");
gear("mosshara", [3], "Vine Mantle");

monsters("nocthra", [["Shadeling", 3], ["Moon Crab", 5], ["Night Owl", 6, 1], ["Eclipse Tortoise", 8, 1]], { trigger: "destroyed", effect: "{pin} the strongest enemy in their dock." }, "destroyed", "Draw 1 card.");
trick("nocthra", 2, [3], "Hush", "enemy", "{pin} 1 enemy.");
trick("nocthra", 3, [4, 1], "Long Shadow", "moon", "Give your monsters on 1 moon +2 Power until your next turn.", true);
list.at(-1).friendly = true;
gear("nocthra", [3], "Obsidian Shell");

list.push({
  id: "cafe-t1", name: "Stacked Coffee", century: 1, type: "trick", cost: 1, power: 0, rarity: "rare", aim: "table",
  trigger: "played", effect: "Look at your top 3 cards. Keep 1, the others go to the bottom.",
});

list.push({
  id: "cafe-lotus", name: "Dark Space Lotus", century: 1, type: "trick", cost: 2, power: 0, rarity: "super", aim: "table",
  trigger: "played", effect: "Flip 2 extra energy cards. They give energy from your next turn.",
});

/** The café's own monsters. Everyone starts with two of each, to fill the gaps until better cards come. */
for (const [size, cost, power, name, trigger, effect] of [
  [2, 4, 3, "Espresso Cat", "played", "Give your strongest other monster {surge:2}."],
  [3, 5, 4, "Kettle Hound", "played", "Give your weakest other monster {boost:1}."],
  [5, 8, 6, "Croissant Ram", "attacking", "Give this monster {surge:2}."],
  [6, 9, 7, "Torte Colossus", "destroyed", "Give all your monsters {boost:1}."],
] as const) {
  list.push({ id: `cafe-m${size}`, name, century: 1, type: "monster", cost, power, rarity: "common", aim: "table", trigger, effect });
}

/** The 2nd century: ten more cards for each planet, 5 commons, 3 uncommons and 2 rares. */
function second(planet: PlanetId, id: string, type: CardType, rarity: Rarity, cost: number, recycle: number, power: number, name: string, rest: Partial<Card>) {
  list.push({ id: `${planet}-${id}`, name, century: 2, planet, type, ...priced(planet, [cost, recycle]), power, rarity, aim: "table", effect: "", ...rest });
}

// Red attacks: Surge, damage, and more for every enemy that falls
second("cindra", "match", "monster", "common", 3, 0, 1, "Matchbox Mimic", { trigger: "attacking", effect: "Give this monster {surge:2}." });
second("cindra", "toad", "monster", "common", 4, 0, 2, "Kaboom Toad", { trigger: "destroyed", effect: "Deal 2 damage to the strongest enemy on its moon." });
second("cindra", "boar", "monster", "common", 5, 0, 4, "Grill Boar", { trigger: "killing", effect: "Gain 3 energy." });
second("cindra", "heat", "trick", "common", 4, 0, 0, "Overheat", { trigger: "played", aim: "ally", showdown: true, effect: "Give 1 of your monsters {surge:3}." });
second("cindra", "rain", "trick", "common", 3, 0, 0, "Ember Rain", { trigger: "played", showdown: true, effect: "Deal 1 damage to all enemies, in the dock too." });
second("cindra", "rooster", "monster", "uncommon", 5, 0, 3, "Pepper Rooster", { trigger: "attacking", effect: "Give all your monsters {surge:1}." });
second("cindra", "bite", "trick", "uncommon", 4, 0, 0, "Last Bite", { trigger: "played", aim: "enemy", showdown: true, effect: "Destroy 1 damaged enemy." });
second("cindra", "bull", "monster", "uncommon", 8, 0, 6, "Caldera Bull", { trigger: "killing", effect: "Deal 3 damage to the strongest enemy in their dock." });
second("cindra", "phoenix", "monster", "rare", 8, 1, 5, "Comet Phoenix", { abilities: { ambush: 1 }, trigger: "destroyed", effect: "Return this card to your hand." });
second("cindra", "rhino", "monster", "rare", 7, 1, 6, "Solar Rhino", { trigger: "killing", effect: "{ready} all your monsters." });

// Blue controls: Shields, better cards, and monsters that aren't where they were
second("vitrix", "shrimp", "monster", "common", 2, 0, 1, "Lightbulb Shrimp", { trigger: "casting", effect: "Give this monster {boost:1}." });
second("vitrix", "seal", "monster", "common", 4, 0, 2, "Snow Globe Seal", { abilities: { shield: 1 } });
second("vitrix", "heron", "monster", "common", 4, 0, 3, "Telescope Heron", { trigger: "played", effect: "Look at your top 2 cards. Keep 1, the other goes to the bottom." });
second("vitrix", "slip", "trick", "common", 2, 0, 0, "Slipstream", { trigger: "played", aim: "ally", showdown: true, effect: "Send 1 of your monsters to your dock and {ready} it." });
second("vitrix", "wrap", "trick", "common", 2, 0, 0, "Bubble Wrap", { trigger: "played", aim: "ally", showdown: true, effect: "Give 1 of your monsters {shield}. Draw 1 card." });
second("vitrix", "helm", "gear", "uncommon", 3, 0, 1, "Bubble Helmet", { trigger: "worn", aim: "ally", abilities: { shield: 1 }, effect: "Gives +1 Power and {shield}." });
second("vitrix", "zero", "trick", "uncommon", 7, 0, 0, "Absolute Zero", { trigger: "played", effect: "{pin} all enemies in their dock." });
second("vitrix", "eel", "monster", "uncommon", 8, 0, 4, "Faucet Eel", { trigger: "attacking", effect: "Send the weakest enemy there to its dock." });
second("vitrix", "swap", "trick", "rare", 3, 1, 0, "Orbit Swap", { trigger: "played", effect: "Swap the monsters of both moons, yours and theirs." });
second("vitrix", "kraken", "monster", "rare", 6, 1, 5, "Library Kraken", { trigger: "casting", effect: "Draw 1 card." });

// Green grows: many monsters that make each other bigger
second("mosshara", "cub", "monster", "common", 2, 0, 1, "Clover Cub", { abilities: { formation: 2 } });
second("mosshara", "slug", "monster", "common", 4, 0, 2, "Blossom Slug", { trigger: "destroyed", effect: "Give your strongest monster {boost:2}." });
second("mosshara", "squirrel", "monster", "common", 5, 0, 2, "Acorn Squirrel", { trigger: "played", effect: "Put 1 Thornling in your dock." });
second("mosshara", "newt", "monster", "common", 6, 0, 3, "Sprinkler Axolotl", { trigger: "turnEnd", effect: "Give your weakest other monster {boost:1}." });
second("mosshara", "party", "trick", "common", 4, 0, 0, "Garden Party", { trigger: "played", effect: "Give all your monsters {boost:1}." });
second("mosshara", "seeds", "trick", "uncommon", 5, 0, 0, "Seed Bomb", { trigger: "played", effect: "Put 2 Thornlings in your dock." });
second("mosshara", "ladybug", "monster", "uncommon", 4, 0, 2, "Solar Ladybug", { trigger: "turnStart", effect: "Gain 2 energy." });
second("mosshara", "marshal", "monster", "uncommon", 5, 0, 4, "Hedgehog Marshal", { trigger: "standing", effect: "Gives your other monsters there +1 Power." });
second("mosshara", "queen", "monster", "rare", 8, 1, 4, "Mushroom Queen", { trigger: "turnEnd", effect: "Put 1 Thornling in your dock." });
second("mosshara", "bear", "monster", "rare", 8, 1, 4, "Great Grove Bear", { trigger: "standing", effect: "Has +1 Power for each of your other monsters." });

// Violet trades: Weaken, and monsters worth more once they're gone
second("nocthra", "moth", "monster", "common", 3, 0, 1, "Lampshade Moth", { trigger: "destroyed", effect: "Give the strongest enemy {weaken:2}." });
second("nocthra", "cat", "monster", "common", 3, 0, 2, "Umbra Cat", { trigger: "mourning", effect: "Give this monster {boost:1}." });
second("nocthra", "bat", "monster", "common", 5, 0, 3, "Juicebox Bat", { trigger: "attacking", effect: "Give all enemies there {weaken:1}." });
second("nocthra", "roast", "trick", "common", 2, 0, 0, "Dark Roast", { trigger: "played", aim: "ally", effect: "Destroy 1 of your monsters. Draw 2 cards." });
second("nocthra", "dim", "trick", "common", 4, 0, 0, "Dim the Lights", { trigger: "played", aim: "enemy", showdown: true, effect: "Give 1 enemy {weaken:2}." });
second("nocthra", "echo", "trick", "uncommon", 2, 0, 0, "Night Echo", { trigger: "played", effect: "Return the last monster you lost to your hand." });
second("nocthra", "angler", "monster", "uncommon", 5, 0, 5, "Abyss Angler", { trigger: "played", effect: "Destroy your weakest other monster." });
second("nocthra", "raccoon", "monster", "uncommon", 4, 0, 3, "Trashcan Raccoon", { trigger: "mourning", effect: "Gain 2 energy." });
second("nocthra", "invite", "trick", "rare", 9, 1, 0, "Moonlit Invitation", { trigger: "played", aim: "enemy", effect: "Take 1 enemy with 4 Power or less into your dock." });
second("nocthra", "ferry", "monster", "rare", 8, 1, 5, "Nebula Ferryman", { trigger: "played", effect: "Put the last monster you lost into your dock." });

/** The 3rd century: ten more for each planet, stronger ones, that all cost Power of its color besides energy. */
function third(planet: PlanetId, id: string, type: CardType, rarity: Rarity, cost: number, recycle: number, power: number, name: string, rest: Partial<Card>) {
  list.push({ id: `${planet}-${id}`, name, century: 3, planet, type, ...priced(planet, [cost, recycle]), power, rarity, aim: "table", effect: "", ...rest });
}

// Red destroys: damage as it attacks, and fires that set off the next one
third("cindra", "ferret", "monster", "common", 3, 1, 3, "Fuse Weasel", { trigger: "attacking", effect: "Deal 2 damage to the weakest enemy there." });
third("cindra", "mole", "monster", "common", 4, 1, 4, "Drill Mole", { trigger: "recycling", effect: "Give this monster {surge:2}." });
third("cindra", "lynx", "monster", "common", 6, 1, 4, "Lava Lynx", { abilities: { ambush: 1 }, trigger: "killing", effect: "Give this monster {boost:2}." });
third("cindra", "meteor", "trick", "common", 5, 1, 0, "Pocket Meteor", { trigger: "played", aim: "enemy", showdown: true, effect: "Deal 4 damage to 1 enemy." });
third("cindra", "flash", "trick", "common", 4, 1, 0, "Flashover", { trigger: "played", aim: "moon", friendly: true, showdown: true, effect: "Give your monsters on 1 moon {surge:2}." });
third("cindra", "hyena", "monster", "uncommon", 2, 2, 4, "Salsa Hyena", { trigger: "recycling", effect: "Deal 2 damage to the weakest enemy." });
third("cindra", "back", "trick", "uncommon", 2, 2, 0, "Backdraft", { trigger: "played", aim: "moon", showdown: true, effect: "Deal 4 damage to all monsters on 1 moon, yours too." });
third("cindra", "newt", "monster", "uncommon", 6, 2, 7, "Siege Salamander", { trigger: "capturing", effect: "Deal 3 damage to all enemies on the other moon." });
third("cindra", "wyvern", "monster", "rare", 8, 3, 7, "Nova Wyvern", { abilities: { ambush: 1 }, trigger: "attacking", effect: "Deal 2 damage to all enemies there." });
third("cindra", "chain", "trick", "rare", 5, 3, 0, "Chain Reaction", { trigger: "played", aim: "enemy", effect: "Deal 4 damage to 1 enemy. If that destroys it, repeat this on the strongest one left." });

// The swarm: a super rare, on top of the ten
third("cindra", "skull", "monster", "super", 6, 2, 5, "Deathskull in Space Wood", { abilities: { ambush: 1 }, trigger: "played", effect: "Deal 1 damage to all enemies. Give this monster {surge:1} for each." });

// Green spreads: Thornlings on the moons themselves, and a table that keeps growing
third("mosshara", "bee", "monster", "common", 3, 1, 3, "Honeydipper Bee", { trigger: "moving", effect: "Give your strongest other monster {boost:1}." });
third("mosshara", "badger", "monster", "common", 5, 1, 4, "Turnip Badger", { trigger: "capturing", effect: "Put 1 Thornling in your dock." });
third("mosshara", "ram", "monster", "common", 6, 1, 4, "Topiary Ram", { abilities: { grow: 2, formation: 2 } });
third("mosshara", "regrow", "trick", "common", 2, 1, 0, "Regrowth", { trigger: "played", aim: "moon", friendly: true, showdown: true, effect: "Heal your monsters on 1 moon and give them {boost:1}." });
third("mosshara", "path", "trick", "common", 2, 1, 0, "Garden Path", { trigger: "played", effect: "Put 1 Thornling on each moon where you have monsters." });
third("mosshara", "keeper", "monster", "uncommon", 4, 2, 4, "Scarecrow Keeper", { trigger: "recycling", effect: "Put 1 Thornling in your dock." });
third("mosshara", "crown", "gear", "uncommon", 1, 1, 1, "Flower Crown", { trigger: "worn", aim: "ally", abilities: { formation: 3 }, effect: "Gives +1 Power and {formation:3}." });
third("mosshara", "elk", "monster", "uncommon", 6, 2, 5, "Lantern Elk", { trigger: "turnStart", effect: "Give all your monsters on moons {boost:1}." });
third("mosshara", "oak", "monster", "rare", 7, 2, 5, "Grandmother Oak", { trigger: "played", effect: "Put a new copy of your strongest other monster in your dock." });
third("mosshara", "bloom", "trick", "rare", 2, 3, 0, "Overbloom", { trigger: "played", aim: "ally", effect: "Double the Power of 1 of your monsters for as long as it lives." });

// Blue decides who is where: Warp, sending away, and answers in showdowns
third("vitrix", "minnow", "monster", "common", 3, 1, 3, "Snapshot Minnow", { abilities: { warp: 1 } });
third("vitrix", "turtle", "monster", "common", 4, 1, 3, "Prism Turtle", { trigger: "recycling", effect: "Give this monster {shield}." });
third("vitrix", "squid", "monster", "common", 5, 1, 5, "Saucer Squid", { trigger: "played", effect: "Send the weakest enemy on a moon to its dock." });
third("vitrix", "check", "trick", "common", 3, 1, 0, "Rain Check", { trigger: "played", showdown: true, effect: "Send all attackers in this showdown to their dock." });
third("vitrix", "charts", "trick", "common", 1, 1, 0, "Star Charts", { trigger: "played", effect: "Draw 2 cards." });
third("vitrix", "belt", "gear", "uncommon", 4, 1, 2, "Portal Belt", { trigger: "worn", aim: "ally", abilities: { warp: 1 }, effect: "Gives +2 Power and {warp}." });
third("vitrix", "ray", "monster", "uncommon", 5, 2, 4, "Umbrella Ray", { trigger: "attacking", effect: "Give all your monsters there {shield}." });
third("vitrix", "tide", "trick", "uncommon", 2, 1, 0, "High Tide", { trigger: "played", aim: "moon", effect: "Send all enemies on 1 moon to their dock." });
third("vitrix", "manta", "monster", "rare", 6, 3, 6, "Gravity Manta", { abilities: { warp: 1 }, trigger: "attacking", effect: "Send the strongest enemy there to its dock and {pin} it." });
third("vitrix", "null", "trick", "rare", 1, 1, 0, "Null Signal", { trigger: "played", showdown: true, effect: "Stop the enemy Trick it answers and put that card in your hand." });

// Violet bargains: monsters that come back as something else, and energy out of losses
third("nocthra", "slime", "monster", "common", 3, 1, 2, "Inkwell Slime", { trigger: "destroyed", effect: "Put 1 Shadeling in your dock." });
third("nocthra", "hedgehog", "monster", "common", 5, 1, 4, "Quill Hedgehog", { trigger: "recycling", effect: "Give the strongest enemy {weaken:1}." });
third("nocthra", "jackal", "monster", "common", 5, 1, 4, "Dusk Jackal", { abilities: { shell: 2 }, trigger: "killing", effect: "Draw 1 card." });
third("nocthra", "bargain", "trick", "common", 1, 1, 0, "Dark Bargain", { trigger: "played", aim: "ally", showdown: true, effect: "Destroy 1 of your monsters. Deal its Power as damage to the strongest enemy." });
third("nocthra", "creep", "trick", "common", 4, 2, 0, "Creeping Dark", { trigger: "played", aim: "moon", showdown: true, effect: "Give all enemies on 1 moon {weaken:2}." });
third("nocthra", "spider", "monster", "uncommon", 8, 2, 4, "Puppet Spider", { trigger: "played", effect: "Take the weakest enemy into your dock." });
third("nocthra", "pact", "trick", "uncommon", 1, 1, 0, "Eclipse Pact", { trigger: "played", aim: "ally", effect: "Destroy 1 of your monsters. Gain energy equal to its Power." });
third("nocthra", "moose", "monster", "uncommon", 5, 2, 5, "Chandelier Moose", { trigger: "mourning", effect: "Give the strongest enemy {weaken:2}." });
third("nocthra", "empress", "monster", "rare", 7, 2, 6, "Midnight Empress", { trigger: "mourning", effect: "Put 1 Shadeling in your dock." });
third("nocthra", "eclipse", "trick", "rare", 5, 3, 0, "Total Eclipse", { trigger: "played", effect: "Destroy all monsters but the strongest one of each player." });

/** The 4th century: ten more for each planet and three of the café's. Every monster and Gear has an Action. */
function fourth(planet: PlanetId | undefined, id: string, type: CardType, rarity: Rarity, cost: number, recycle: number, power: number, name: string, rest: Partial<Card>) {
  list.push({ id: `${planet ?? "cafe"}-${id}`, name, century: 4, planet, type, cost, ...(recycle ? { recycle: { [planet]: recycle } } : {}), power, rarity, aim: type === "gear" ? "ally" : "table", effect: "", ...rest });
}

// Red burns what it has: damage on demand, and strength for the one turn that counts
fourth("cindra", "gecko", "monster", "common", 2, 1, 2, "Lighter Gecko", { action: { cost: 1, aim: "enemy", effect: "Deal 1 damage to 1 enemy." } });
fourth("cindra", "wombat", "monster", "common", 4, 1, 3, "Bellows Wombat", { action: { cost: 2, aim: "table", showdown: true, effect: "Give this monster {surge:2}." } });
fourth("cindra", "crab", "monster", "common", 3, 1, 3, "Mortar Crab", { action: { cost: 0, sacrifice: "self", aim: "enemy", showdown: true, effect: "Deal 4 damage to 1 enemy." } });
fourth("cindra", "goat", "monster", "common", 4, 1, 4, "Candelabra Goat", { action: { cost: 0, recycle: { cindra: 1 }, aim: "table", effect: "{ready} this monster." } });
fourth("cindra", "grinder", "gear", "common", 2, 1, 1, "Pepper Grinder", { action: { cost: 2, aim: "table", showdown: true, effect: "Deal 1 damage to all enemies there." } });
fourth("cindra", "stoat", "monster", "uncommon", 4, 2, 4, "Ember Archer", { action: { cost: 0, exhaust: true, aim: "enemyOnMoon", effect: "Deal 2 damage to 1 enemy on a moon." } });
fourth("cindra", "buffalo", "monster", "uncommon", 6, 2, 5, "Campfire Bison", { action: { cost: 3, aim: "table", showdown: true, effect: "Give all your monsters {surge:1}." } });
fourth("cindra", "double", "trick", "uncommon", 1, 1, 0, "Double Shot", { trigger: "played", aim: "ally", showdown: true, effect: "Give 1 of your monsters {surge:2}. It can use its {action} again this turn." });
fourth("cindra", "hydra", "monster", "rare", 7, 2, 6, "Magma Hydra", { action: { cost: 1, recycle: { cindra: 1 }, times: 3, aim: "enemy", effect: "Deal 2 damage to 1 enemy. Works 3 times each turn." } });
fourth("cindra", "skillet", "gear", "rare", 3, 2, 2, "Comet Skillet", { action: { cost: 3, recycle: { cindra: 1 }, aim: "enemyOnMoon", showdown: true, effect: "Deal damage equal to this monster's Power to 1 enemy there." } });

// Blue plans ahead: monsters where they're needed, Shields in time, and answers it can give again
fourth("vitrix", "penguin", "monster", "common", 3, 1, 3, "Star Gondolier", { action: { cost: 2, aim: "ally", effect: "Move 1 of your monsters from its moon to the other one." } });
fourth("vitrix", "walrus", "monster", "common", 5, 1, 4, "Walrus Warden", { action: { cost: 2, aim: "other", showdown: true, effect: "Give 1 of your other monsters {shield}." } });
fourth("vitrix", "dolphin", "monster", "common", 4, 1, 3, "Sonar Orca", { action: { cost: 1, exhaust: true, aim: "table", effect: "Look at your top 2 cards. Keep 1, the other goes to the bottom." } });
fourth("vitrix", "puffin", "monster", "common", 4, 1, 4, "Propeller Puffin", { action: { cost: 2, exhaust: true, aim: "enemyOnMoon", effect: "Send 1 enemy with 3 Power or less from its moon to its dock." } });
fourth("vitrix", "skates", "gear", "common", 2, 1, 1, "Ice Skates", { action: { cost: 2, aim: "table", effect: "Send this monster from its moon to your dock and {ready} it." } });
fourth("vitrix", "hermit", "monster", "uncommon", 5, 2, 4, "Beacon Hermit", { action: { cost: 2, recycle: { vitrix: 1 }, aim: "enemyOnMoon", showdown: true, effect: "Send 1 enemy there to its dock." } });
fourth("vitrix", "umbrella", "gear", "uncommon", 3, 1, 1, "Force Umbrella", { abilities: { shield: 1 }, action: { cost: 0, recycle: { vitrix: 1 }, aim: "table", showdown: true, effect: "Give this monster {shield}." } });
fourth("vitrix", "prints", "trick", "uncommon", 2, 1, 0, "Blueprints", { trigger: "played", effect: "Draw 1 card for each of your monsters with an {action}, up to 3." });
fourth("vitrix", "octopus", "monster", "rare", 6, 2, 5, "Chronarch", { action: { cost: 0, recycle: { vitrix: 1 }, exhaust: true, aim: "table", effect: "{ready} all your other monsters." } });
fourth("vitrix", "narwhal", "monster", "rare", 6, 2, 6, "Echo Narwhal", { action: { cost: 2, recycle: { vitrix: 1 }, aim: "table", showdown: true, effect: "Stop the enemy Trick or {action} it answers." } });

// Green tends its garden: a little more every turn, for who waits for it
fourth("mosshara", "wren", "monster", "common", 2, 1, 2, "Teacup Wren", { action: { cost: 1, exhaust: true, aim: "other", effect: "Give 1 of your other monsters {boost:1}." } });
fourth("mosshara", "capybara", "monster", "common", 4, 1, 3, "Hot Spring Capybara", { action: { cost: 2, aim: "ally", showdown: true, effect: "Heal 1 of your monsters and give it {boost:1}." } });
fourth("mosshara", "rabbit", "monster", "common", 4, 1, 3, "Cabbage Rabbit", { action: { cost: 3, aim: "table", effect: "Put 1 Thornling in your dock." } });
fourth("mosshara", "goose", "monster", "common", 3, 1, 3, "Gardener Goose", { action: { cost: 0, recycle: { mosshara: 1 }, aim: "table", effect: "Give your other monsters on its moon {boost:1}." } });
fourth("mosshara", "pot", "gear", "common", 1, 1, 1, "Flower Pot", { action: { cost: 1, exhaust: true, aim: "table", effect: "Give this monster {boost:2}." } });
fourth("mosshara", "hive", "monster", "uncommon", 5, 2, 4, "Walking Hive", { action: { cost: 3, aim: "table", showdown: true, effect: "Put 1 Thornling on this monster's moon." } });
fourth("mosshara", "yak", "monster", "uncommon", 6, 2, 5, "Haystack Yak", { abilities: { grow: 2 }, action: { cost: 2, aim: "table", showdown: true, effect: "Give this monster {surge:1} for each of your other monsters." } });
fourth("mosshara", "feast", "trick", "uncommon", 3, 2, 0, "Harvest Feast", { trigger: "played", effect: "Give {boost:2} to all your monsters with an {action}." });
fourth("mosshara", "sloth", "monster", "rare", 7, 2, 5, "Terrarium Sage", { action: { cost: 2, recycle: { mosshara: 1 }, exhaust: true, aim: "other", effect: "Put a new copy of 1 of your other monsters in your dock." } });
fourth("mosshara", "acorn", "gear", "rare", 2, 2, 1, "Golden Acorn", { action: { cost: 2, recycle: { mosshara: 1 }, aim: "table", effect: "Double this monster's Boosts." } });
// a super rare, on top of the ten
fourth("mosshara", "deny", "trick", "super", 1, 3, 0, "Deny", {
  trigger: "played", aim: "enemy", showdown: true, effect: "If your opponent played a Showdown Trick this turn, destroy 1 enemy.", flavor: "Nice spell. Anyway, say goodbye to your unit.",
});

// Violet pays with what others wouldn't: its planets, its own monsters, even the one that made the deal
fourth("nocthra", "rat", "monster", "common", 2, 1, 2, "Candle Rat", { action: { cost: 0, sacrifice: "other", aim: "other", effect: "Draw 1 card." } });
fourth("nocthra", "possum", "monster", "common", 3, 1, 3, "Pawnshop Possum", { action: { cost: 0, recycle: { nocthra: 1 }, aim: "table", effect: "Gain 3 energy." } });
fourth("nocthra", "hen", "monster", "common", 4, 1, 3, "Jinx Raven", { action: { cost: 1, exhaust: true, aim: "enemy", effect: "Give 1 enemy {weaken:1}." } });
fourth("nocthra", "gopher", "monster", "common", 4, 1, 3, "Gravedigger Gopher", { action: { cost: 2, exhaust: true, aim: "table", effect: "Return the last monster you lost to your hand." } });
fourth("nocthra", "lantern", "gear", "common", 2, 1, 1, "Leech Lantern", { action: { cost: 2, aim: "table", showdown: true, effect: "Give the strongest enemy there {weaken:1} and this monster {boost:1}." } });
fourth("nocthra", "sheep", "monster", "uncommon", 5, 2, 5, "Pillow Sheep", { action: { cost: 2, exhaust: true, aim: "enemy", effect: "{pin} 1 enemy." } });
fourth("nocthra", "vole", "monster", "uncommon", 5, 2, 4, "Count Vole", { action: { cost: 1, sacrifice: "other", aim: "other", effect: "Give this monster Boosts equal to the other one's Power." } });
fourth("nocthra", "seance", "trick", "uncommon", 4, 2, 0, "Moonlight Séance", { trigger: "played", effect: "Put the last monster you lost into your dock and {ready} it." });
fourth("nocthra", "magpie", "monster", "rare", 6, 2, 5, "Magpie Baron", { action: { cost: 3, recycle: { nocthra: 2 }, aim: "enemy", effect: "Trade this monster for 1 enemy. Both go to their new owner's dock." } });
fourth("nocthra", "mask", "gear", "rare", 3, 2, 2, "Eclipse Mask", { action: { cost: 0, sacrifice: "other", aim: "other", showdown: true, effect: "Give all enemies there {weaken:2}." } });

// The café's: for any deck, without Power
fourth(undefined, "mug", "gear", "uncommon", 3, 0, 1, "Travel Mug", { action: { cost: 2, exhaust: true, aim: "table", effect: "Draw 1 card." } });
fourth(undefined, "barista", "monster", "rare", 7, 0, 5, "Red Panda Ronin", { action: { cost: 2, exhaust: true, aim: "other", effect: "{ready} 1 of your other monsters. It can use its {action} again this turn." } });
fourth(undefined, "dose", "trick", "super", 3, 0, 0, "Dose of Insanity", { trigger: "played", aim: "ally", showdown: true, effect: "Give 1 of your monsters {surge:4} and {weaken:1}, and {ready} it. Draw 1 card." });

/** The 5th century: seven travellers who came with the new telescope. Three have a planet, four belong to the café and fit any deck. */
function fifth(planet: PlanetId | undefined, id: string, rarity: Rarity, cost: number, recycle: number, power: number, name: string, rest: Partial<Card>) {
  list.push({ id: `${planet ?? "cafe"}-${id}`, name, century: 5, planet, type: "monster", cost, ...(recycle ? { recycle: { [planet]: recycle } } : {}), power, rarity, aim: "table", effect: "", ...rest });
}

fifth("cindra", "drone", "common", 3, 1, 3, "Crystal Drone", { trigger: "destroyed", effect: "Deal 2 damage to the weakest enemy." });
fifth("vitrix", "slime", "common", 3, 1, 2, "Cosmic Slime", { trigger: "destroyed", effect: "Draw 1 card." });
fifth("vitrix", "drone", "uncommon", 4, 1, 3, "Nebula Drone", { abilities: { warp: 1 }, action: { cost: 0, exhaust: true, aim: "enemyOnMoon", effect: "Deal 1 damage to 1 enemy on a moon." } });
fifth(undefined, "scout", "uncommon", 3, 0, 2, "Void Scout", { abilities: { drift: 1 }, trigger: "played", effect: "Look at your top 2 cards. Keep 1, the other goes to the bottom." });
fifth(undefined, "turret", "uncommon", 4, 0, 3, "Tea Turret", { action: { cost: 2, aim: "enemyOnMoon", showdown: true, effect: "Deal 1 damage to 1 enemy there." } });
fifth(undefined, "wraith", "rare", 6, 0, 4, "Astral Wraith", { abilities: { warp: 1 }, trigger: "attacking", effect: "Give the strongest enemy there {weaken:1}." });
fifth(undefined, "golem", "rare", 8, 0, 6, "Astro Golem", { abilities: { shell: 2 }, action: { cost: 2, aim: "table", effect: "Give this monster {shield}." } });

/** The 6th century: ten more for each planet and three of the café's. Most are Tricks, and most of those can answer in a showdown. */
function sixth(planet: PlanetId | undefined, id: string, type: CardType, rarity: Rarity, cost: number, recycle: number, name: string, rest: Partial<Card>) {
  list.push({
    id: `${planet ?? "cafe"}-${id}`, name, century: 6, planet, type, cost, ...(recycle ? { recycle: { [planet]: recycle } } : {}), power: 0, rarity,
    aim: type === "gear" ? "ally" : "table", effect: "", ...(type === "trick" ? { trigger: "played" as const } : {}), ...rest,
  });
}

// Red heats up: every Trick makes the next one hurt more
sixth("cindra", "sauce", "trick", "common", 2, 1, "Hot Sauce", { aim: "enemy", effect: "Deal 2 damage to 1 enemy. {encore}: 4 instead." });
sixth("cindra", "fry", "trick", "common", 2, 1, "Flash Fry", { aim: "enemy", effect: "Deal 1 damage to 1 enemy. Draw 1 card." });
sixth("cindra", "fan", "trick", "common", 2, 1, "Fan the Flames", { aim: "ally", showdown: true, effect: "Give 1 of your attackers {surge:3}." });
sixth("cindra", "spit", "trick", "common", 2, 1, "Hot Oil", { showdown: true, effect: "Deal 1 damage to all enemies in this showdown. {encore}: 2 instead." });
sixth("cindra", "grease", "trick", "common", 2, 1, "Grease Fire", { aim: "enemyOnMoon", showdown: true, effect: "Deal 3 damage to 1 attacker." });
sixth("cindra", "call", "trick", "uncommon", 3, 1, "Last Call", { aim: "ally", effect: "{ready} 1 of your monsters. {encore}: Give it {surge:2} too." });
sixth("cindra", "tank", "trick", "uncommon", 1, 2, "Empty the Tank", { aim: "enemy", showdown: true, effect: "Use up to 5 of the energy you have left. Deal that much damage to 1 enemy." });
sixth("cindra", "wand", "gear", "uncommon", 2, 1, "Sparkler", { power: 1, trigger: "casting", effect: "Give this monster {surge:1}.", action: { cost: 1, recycle: { cindra: 1 }, aim: "table", showdown: true, effect: "Double this monster's Surges." } });
sixth("cindra", "popcorn", "monster", "rare", 5, 2, "Popcorn Golem", { power: 4, trigger: "casting", effect: "Deal 1 damage to the weakest enemy.", action: { cost: 1, aim: "table", showdown: true, effect: "Give this monster {surge:1} for each Trick you've played this turn." } });
sixth("cindra", "finale", "trick", "rare", 3, 2, "Grand Finale", { showdown: true, effect: "Deal 2 damage to the weakest enemy, once for each Trick you've played this turn, up to 5 times." });

// Blue is a step ahead: it prepares its answers, and makes the enemy's go wrong
sixth("vitrix", "plane", "trick", "common", 2, 1, "Paper Plane", { aim: "ally", effect: "Move 1 of your monsters from its moon to the other one. Draw 1 card." });
sixth("vitrix", "brew", "trick", "common", 1, 1, "Cold Brew", { effect: "Draw 1 card. Until your next turn, your next Showdown Trick costs 2 energy less, but at least 1." });
sixth("vitrix", "freeze", "trick", "common", 3, 1, "Brain Freeze", { aim: "enemyOnMoon", showdown: true, effect: "{daze} 1 enemy in this showdown." });
sixth("vitrix", "order", "trick", "common", 1, 1, "Wrong Order", { showdown: true, effect: "Stop the enemy Trick or {action} it answers, if that costs 3 energy or less." });
sixth("vitrix", "note", "trick", "common", 1, 1, "Note to Self", { showdown: true, effect: "Draw 1 card. {encore}: Draw 2 instead." });
sixth("vitrix", "whiteout", "trick", "uncommon", 4, 2, "Whiteout", { showdown: true, effect: "{daze} all enemies in this showdown." });
sixth("vitrix", "glass", "gear", "uncommon", 2, 1, "Hourglass", { power: 1, trigger: "worn", effect: "Your first Showdown Trick each turn costs 1 energy less, but at least 1.", action: { cost: 2, recycle: { vitrix: 1 }, aim: "enemyOnMoon", showdown: true, effect: "{daze} 1 enemy there." } });
sixth("vitrix", "crane", "monster", "uncommon", 4, 1, "Origami Crane", { power: 3, trigger: "reacting", effect: "Give all your monsters in that showdown {armor:1}.", action: { cost: 1, aim: "table", showdown: true, effect: "Send this monster from its moon to your dock." } });
sixth("vitrix", "sender", "trick", "rare", 2, 2, "Return to Sender", { aim: "enemy", showdown: true, effect: "Turn the enemy Trick it answers from 1 of your monsters onto 1 enemy." });
sixth("vitrix", "echo", "trick", "rare", 2, 2, "Echo Chamber", { effect: "The next other Trick you play this turn happens twice." });

// Green holds together: Armor in time, and nobody left behind
sixth("mosshara", "walnut", "trick", "common", 1, 1, "Walnut Shell", { aim: "ally", showdown: true, effect: "Give 1 of your monsters {armor:3}." });
sixth("mosshara", "hug", "trick", "common", 2, 1, "Group Hug", { aim: "moon", friendly: true, showdown: true, effect: "Give your monsters on 1 moon {armor:2}." });
sixth("mosshara", "compost", "trick", "common", 1, 1, "Compost", { effect: "Flip 1 extra energy card. Draw 1 card." });
sixth("mosshara", "spurt", "trick", "common", 2, 1, "Growth Spurt", { aim: "ally", effect: "Give 1 of your monsters {boost:1}. {encore}: {boost:3} instead." });
sixth("mosshara", "popup", "trick", "common", 2, 1, "Surprise Sprout", { aim: "moon", friendly: true, showdown: true, effect: "Put 1 Thornling on 1 moon where you have monsters." });
sixth("mosshara", "behind", "trick", "uncommon", 2, 1, "Stand Behind Me", { aim: "ally", showdown: true, effect: "Give 1 of your monsters on a moon {armor:3}. It takes damage before your others there." });
sixth("mosshara", "potluck", "trick", "uncommon", 2, 1, "Potluck", { effect: "Draw 1 card for every 2 of your monsters, up to 3." });
sixth("mosshara", "cozy", "gear", "uncommon", 2, 1, "Tea Cozy", { power: 1, trigger: "worn", effect: "Has +2 Power while you have 2 energy or more left.", action: { cost: 1, aim: "table", showdown: true, effect: "Give this monster {armor:2}." } });
sixth("mosshara", "elephant", "monster", "rare", 6, 2, "Watering Elephant", { power: 5, trigger: "casting", effect: "Give your weakest other monster {boost:1}.", action: { cost: 2, aim: "ally", showdown: true, effect: "Give 1 of your monsters {armor:2}." } });
sixth("mosshara", "net", "trick", "rare", 3, 2, "Safety Net", { aim: "moon", friendly: true, showdown: true, effect: "Your monsters on 1 moon go to your dock and heal instead of being destroyed, once each until the end of this turn." });

// Violet borrows: from its monsters, from its planets, and from what's been played already
sixth("nocthra", "leftovers", "trick", "common", 1, 1, "Leftovers", { effect: "Return the last other Trick you played to your hand, if it costs 3 energy or less." });
sixth("nocthra", "borrow", "trick", "common", 1, 1, "Borrowed Time", { aim: "ally", showdown: true, effect: "Give 1 of your monsters {surge:3} and {weaken:2}." });
sixth("nocthra", "fright", "trick", "common", 2, 1, "Stage Fright", { aim: "enemy", showdown: true, effect: "Give 1 enemy {weaken:1}. {encore}: {weaken:3} instead." });
sixth("nocthra", "loan", "trick", "common", 1, 1, "Loan Shark", { effect: "Gain 4 energy." });
sixth("nocthra", "goat", "trick", "common", 1, 1, "Scapegoat", { aim: "ally", showdown: true, effect: "Destroy 1 of your monsters. {daze} the strongest enemy in this showdown." });
sixth("nocthra", "ticket", "trick", "uncommon", 1, 1, "Return Ticket", { aim: "ally", showdown: true, effect: "If 1 of your monsters is destroyed this turn, return it to your hand." });
sixth("nocthra", "oil", "trick", "uncommon", 2, 1, "Midnight Oil", { aim: "ally", effect: "Give 1 of your monsters {weaken:1}. Draw 3 cards." });
sixth("nocthra", "hat", "gear", "uncommon", 3, 1, "Witch Hat", { power: 1, trigger: "reacting", effect: "Give the strongest enemy there {weaken:1}.", action: { cost: 1, exhaust: true, aim: "table", effect: "Flip 1 extra energy card." } });
sixth("nocthra", "worm", "monster", "rare", 5, 2, "Bookworm", { power: 4, trigger: "casting", effect: "Gain 1 energy.", action: { cost: 1, recycle: { nocthra: 1 }, aim: "table", effect: "Return the last Trick you played to your hand, if it costs 3 energy or less." } });
sixth("nocthra", "shells", "trick", "rare", 2, 2, "Shell Game", { aim: "ally", showdown: true, effect: "Until the end of this turn, 1 of your monsters and the strongest enemy trade Power in this showdown." });

// The café's: help for any deck, without Power
sixth(undefined, "tray", "trick", "uncommon", 2, 0, "Serving Tray", { aim: "ally", showdown: true, effect: "Give 1 of your monsters {armor:2}. Draw 1 card." });
sixth(undefined, "cookie", "trick", "uncommon", 1, 0, "Fortune Cookie", { effect: "Look at your top 2 cards. Keep 1, the other goes to the bottom. {encore}: Draw 1 card too." });
sixth(undefined, "door", "trick", "rare", 3, 0, "Revolving Door", { aim: "ally", showdown: true, effect: "Move 1 of your monsters from your dock into this showdown, or out of it to your dock." });

/**
 * The 7th century: space ninjas and samurai. Ten more for each planet, the café's sword, and a second picture for each
 * planet's flagship. Some hide in their dock with Stealth.
 */
function seventh(planet: PlanetId | undefined, id: string, type: CardType, rarity: Rarity, cost: number, recycle: number, name: string, rest: Partial<Card>) {
  list.push({
    id: `${planet ?? "cafe"}-${id}`, name, century: 7, planet, type, cost, ...(recycle ? { recycle: { [planet]: recycle } } : {}), power: 0, rarity,
    aim: type === "gear" ? "ally" : "table", effect: "", ...(type === "trick" ? { trigger: "played" as const } : {}), ...rest,
  });
}
/** The same card once more as a super rare with a picture of its own. In a deck, both count as one card. */
function alternate(id: string) {
  list.push({ ...list.find((card) => card.id === id), id: `${id}-alt`, rarity: "super", altOf: id });
}

// Red draws first: all of it is about the moment of the attack
seventh("cindra", "hamster", "monster", "common", 2, 1, "Dojo Hamster", { power: 3, trigger: "attacking", effect: "Give this monster {surge:2}." });
seventh("cindra", "akita", "monster", "common", 4, 1, "Akita Ashigaru", { power: 3, abilities: { ambush: 1 }, trigger: "killing", effect: "Draw 1 card." });
seventh("cindra", "macaque", "monster", "common", 3, 1, "Meteor Macaque", { power: 3, trigger: "mourning", effect: "Deal 1 damage to the strongest enemy." });
seventh("cindra", "shuriken", "trick", "common", 2, 1, "Shuriken Storm", { aim: "enemyOnMoon", showdown: true, effect: "Deal 1 damage to 1 enemy on a moon for each of your monsters there." });
seventh("cindra", "kiai", "trick", "common", 3, 2, "Kiai!", { aim: "ally", showdown: true, effect: "Give 1 of your monsters {surge:2}. Draw 1 card." });
seventh("cindra", "ninja", "monster", "uncommon", 4, 1, "Soot Ninja", { power: 4, abilities: { stealth: 1 }, trigger: "attacking", effect: "Deal 2 damage to the strongest enemy there." });
seventh("cindra", "oni", "monster", "uncommon", 5, 1, "Taiko Oni", { power: 5, trigger: "attacking", effect: "Give your other monsters there {surge:2}." });
seventh("cindra", "naginata", "gear", "uncommon", 2, 2, "Flare Naginata", { power: 1, trigger: "killing", effect: "{ready} this monster." });
seventh("cindra", "duel", "trick", "rare", 4, 2, "Duel at Dawn", { aim: "enemy", effect: "Your strongest monster and 1 enemy deal damage equal to their Power to each other." });
seventh("cindra", "ronin", "monster", "rare", 10, 3, "Enkai, the Comet Ronin", { power: 9, abilities: { ambush: 1 }, trigger: "attacking", effect: "Deal 4 damage to the strongest enemy there.", action: { cost: 2, recycle: { cindra: 1 }, aim: "table", showdown: true, effect: "Give this monster {surge:3}." } });
alternate("cindra-ronin");

// Blue has seen it coming: a step to the side, and the blow lands on nothing
seventh("vitrix", "rabbit", "monster", "common", 3, 1, "Moon Rabbit Engineer", { power: 3, trigger: "played", effect: "Draw 1 card." });
seventh("vitrix", "koi", "monster", "common", 3, 1, "Spirit Koi", { power: 3, trigger: "moving", effect: "Give this monster {armor:1}." });
seventh("vitrix", "kappa", "monster", "common", 3, 1, "Kappa Tactician", { power: 3, trigger: "reacting", effect: "{daze} the strongest enemy in that showdown." });
seventh("vitrix", "vanish", "trick", "common", 1, 1, "Vanishing Act", { aim: "ally", showdown: true, effect: "Send 1 of your monsters from its moon to your dock. Draw 1 card." });
seventh("vitrix", "parry", "trick", "common", 1, 1, "Perfect Parry", { aim: "ally", showdown: true, effect: "Give 1 of your monsters {armor:2}. {encore}: Draw 1 card too." });
seventh("vitrix", "ninja", "monster", "uncommon", 4, 1, "Ripple Ninja", { power: 4, abilities: { stealth: 1 }, trigger: "capturing", effect: "Draw 2 cards." });
seventh("vitrix", "scarf", "gear", "uncommon", 2, 1, "Shinobi Scarf", { power: 2, abilities: { stealth: 1 }, trigger: "worn", effect: "Gives +2 Power and {stealth}." });
seventh("vitrix", "torii", "trick", "uncommon", 5, 1, "Torii Gate", { aim: "moon", friendly: true, effect: "Move your monsters from 1 moon to the other one, as many as fit." });
seventh("vitrix", "cranes", "trick", "rare", 3, 2, "Thousand Cranes", { effect: "Give your monsters on moons {shield}. Draw 1 card for each, up to 3." });
seventh("vitrix", "kunoichi", "monster", "rare", 9, 3, "Tsurumi, Crane Kunoichi", { power: 8, abilities: { stealth: 1, drift: 1 }, trigger: "attacking", effect: "{daze} all enemies there." });
alternate("vitrix-kunoichi");

// Green keeps the garden of the temple: Armor and Boosts for who stands together
seventh("mosshara", "panda", "monster", "common", 4, 1, "Sumo Panda", { power: 4, trigger: "played", effect: "Give this monster {armor:1}." });
seventh("mosshara", "tanuki", "monster", "common", 4, 1, "Cosmic Tanuki", { power: 2, trigger: "played", effect: "Put 1 Thornling in your dock." });
seventh("mosshara", "kodama", "monster", "common", 2, 1, "Star Kodama", { power: 2, trigger: "turnEnd", effect: "Give your strongest other monster {armor:1}." });
seventh("mosshara", "tea", "trick", "common", 2, 1, "Tea Ceremony", { showdown: true, effect: "Heal all your monsters and give them {armor:1}." });
seventh("mosshara", "bamboo", "trick", "common", 2, 1, "Bamboo Guard", { aim: "ally", showdown: true, effect: "Give 1 of your monsters {boost:1} and {armor:2}." });
seventh("mosshara", "kitsune", "monster", "uncommon", 5, 1, "Astral Kitsune", { power: 3, abilities: { stealth: 1, grow: 4 } });
seventh("mosshara", "bonsai", "gear", "uncommon", 3, 1, "Bonsai Armor", { power: 1, trigger: "turnStart", effect: "Give this monster {boost:1}." });
seventh("mosshara", "petals", "trick", "uncommon", 3, 1, "Petal Formation", { aim: "moon", friendly: true, effect: "Give your monsters on 1 moon {boost:1}. If there are 3 or more: {boost:2} instead." });
seventh("mosshara", "doubles", "trick", "rare", 4, 2, "Seedling Doubles", { aim: "ally", effect: "Put 2 new copies of 1 of your monsters that costs 3 energy or less in your dock." });
seventh("mosshara", "ryu", "monster", "rare", 11, 3, "Midori, the Dreaming Kirin", { power: 7, abilities: { grow: 4 }, trigger: "turnEnd", effect: "Give all your other monsters {boost:1} and {armor:1}." });
alternate("mosshara-ryu");

// Violet honors its dead, and makes sure the enemy has some too
seventh("nocthra", "kitten", "monster", "common", 2, 1, "Ninja Kitten", { power: 3, abilities: { stealth: 1 }, trigger: "attacking", effect: "Give the weakest enemy there {weaken:1}." });
seventh("nocthra", "yokai", "monster", "common", 3, 1, "Lantern Yokai", { power: 3, trigger: "destroyed", effect: "Flip 1 extra energy card." });
seventh("nocthra", "tengu", "monster", "common", 4, 1, "Tengu Crow", { power: 4, trigger: "killing", effect: "Return the last monster you lost to your hand." });
seventh("nocthra", "needle", "trick", "common", 1, 1, "Poison Needle", { aim: "enemy", showdown: true, effect: "Give 1 enemy {weaken:1} and {pin} it." });
seventh("nocthra", "honor", "trick", "common", 2, 1, "Honor the Fallen", { aim: "ally", effect: "Give 1 of your monsters Boosts equal to the Power of the last monster you lost, up to 4." });
seventh("nocthra", "shinobi", "monster", "uncommon", 5, 1, "Dusk Shinobi", { power: 4, abilities: { stealth: 1 }, trigger: "capturing", effect: "Give the strongest enemy {weaken:3}." });
seventh("nocthra", "kabuto", "gear", "uncommon", 1, 1, "Cursed Kabuto", { power: 4, trigger: "turnEnd", effect: "Give this monster {weaken:1}." });
seventh("nocthra", "parade", "trick", "uncommon", 5, 1, "Night Parade", { effect: "Put 2 Shadelings in your dock. {encore}: 3 instead." });
seventh("nocthra", "bow", "trick", "rare", 2, 2, "Final Bow", { aim: "ally", showdown: true, effect: "Destroy 1 of your monsters, then the strongest enemy with as much Power or less." });
seventh("nocthra", "shogun", "monster", "rare", 10, 3, "Gasha, the Hollow Shogun", { power: 9, trigger: "played", effect: "Give all enemies {weaken:2}.", action: { cost: 2, recycle: { nocthra: 1 }, aim: "table", showdown: true, effect: "Give the strongest enemy there {weaken:2}." } });
alternate("nocthra-shogun");

// The café's: one sword, for anyone who can lift it
seventh(undefined, "sword", "gear", "super", 9, 0, "Horizon's Edge", { power: 4, trigger: "attacking", effect: "Destroy all enemies there." });
// and the loudest way to say no
seventh(undefined, "thunder", "trick", "super", 5, 0, "Thunder Bolt", { aim: "enemy", showdown: true, effect: "Destroy 1 enemy." });
// The Mofus: one ball of fluff per planet, for exactly 2 energy. Super rares, but small enough for any deck of their color
seventh("cindra", "mofu", "monster", "super", 2, 0, "Hinoko, the Ember Mofu", { power: 2, abilities: { ambush: 1 }, trigger: "killing", effect: "Give this monster {boost:2}." });
seventh("vitrix", "mofu", "monster", "super", 2, 0, "Koyuki, the Frost Mofu", { power: 2, trigger: "casting", effect: "Give this monster {armor:1}." });
seventh("mosshara", "mofu", "monster", "super", 2, 0, "Wakaba, the Meadow Mofu", { power: 1, trigger: "capturing", effect: "Put 1 new copy of this monster in your dock." });
seventh("nocthra", "mofu", "monster", "super", 2, 0, "Kage, the Dusk Mofu", { power: 2, trigger: "destroyed", effect: "Give all enemies on its moon {weaken:1}." });

/**
 * Energy cards, four per planet: a common, an uncommon, a rare and a super rare. As in Riftbound they all do the same,
 * and being rarer only makes them prettier. The café lends everyone as many of the commons as they need.
 */
for (const [planet, names] of [
  ["cindra", ["Cindra Ember", "Cindra Flare", "Cindra Corona", "Heart of Cindra"]],
  ["vitrix", ["Vitrix Drizzle", "Vitrix Squall", "Vitrix Aurora", "Heart of Vitrix"]],
  ["mosshara", ["Mosshara Sprout", "Mosshara Blossom", "Mosshara Canopy", "Heart of Mosshara"]],
  ["nocthra", ["Nocthra Dusk", "Nocthra Midnight", "Nocthra Eclipse", "Heart of Nocthra"]],
] as const) {
  names.forEach((name, i) => list.push({
    id: `${planet}-e${i + 1}`, name, century: 3, planet, type: "energy", cost: 0, power: 0, rarity: (["common", "uncommon", "rare", "super"] as const)[i], aim: "table", effect: "",
  }));
}

export const CARDS: Record<string, Card> = Object.fromEntries(list.map((card) => [card.id, card]));

/** The card whose rules this one follows: itself, or for an alternate picture the one it's of. */
export const baseOf = (id: string) => CARDS[id].altOf ?? id;

/** Less energy than this, and no Trick can be played in a showdown. */
export const CHEAPEST_RESPONSE = Math.min(...list.filter((card) => card.showdown).map((card) => card.cost));

/** A card's planet color. Café cards have the lamp's. */
export const colorOf = (card: Card) => (card.planet ? PLANETS[card.planet].color : 0xffb866);
