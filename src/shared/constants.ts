export const WIN_SCORE = 8;
/** Holding moons can't take a player past this: the last point has to be a capture. */
export const HOLD_CAP = WIN_SCORE - 1;
export const LAST_ROUND = 15;
export const MOONS = 2;
/** How many can watch one match: the whole café but its two players. */
export const SPECTATORS = 22;
export const MOON_SLOTS = 4;
/** Energy cards in an energy deck, and so the most planets a player can have on the table. */
export const PLANET_PILE = 12;
/** Energy cards that flip at the start of each turn. */
export const CHANNEL = 2;
export const OPENING_HAND = 4;
/** How many cards Stacked Coffee shows. */
export const LOOK_CARDS = 3;

/** Seconds. */
export const TURN_SECONDS = 45;
/** To play a Trick or pass in a showdown. The turn's own clock stops meanwhile. */
export const SHOWDOWN_SECONDS = 15;
export const BOT_WAIT_SECONDS = 10;
/** Once two players sit at a table: time to pick another deck before the match starts. */
export const CHOOSE_SECONDS = 5;
export const RECONNECT_SECONDS = 30;
export const FINISHER_SECONDS = 3;
