# Moonhold Café

The first version is built. "Later" lists what isn't yet.

## The game

**Goal:** Reach 8 points by capturing and holding two moons in the middle of a café table.

**Players:** 1v1. You start in the walkable café (below). One click on Play finds a match from anywhere in it. After 10 seconds alone, a bot sits down, unless you'd rather wait for a player (below). A player who disconnects has 30 seconds to return (a page reload counts) before a bot takes over. Leaving on purpose hands the seat to a bot at once.

**The café floor** (asked for by endel): the lobby is a room you walk through, up to 24 guests in each, and you see everyone else in it.
- Walk with WASD, the arrow keys, or by clicking, tapping or holding on the floor. Guests walk around tables and through each other.
- **Tables:** 8, for two. Click one, or walk up and press the main button, to sit down. Whoever sits opposite is your opponent, and a bot comes if nobody does. Everyone sees who sits where, who waits and the live score.
- **Waiting for a player** (asked for by wenish): alone at a table, "Wait for a player" keeps the bot away for as long as you like. The table tells everyone "Waiting for a player", and Play brings the next guest to you. "Play a bot now", in the same place, asks one over at once.
- **Choosing a deck** (asked for by M4rkusch): at a table you pick one of your finished decks, and the one you played or changed last is picked already. As soon as a second player sits down, "Choose your deck" counts down from 5, and both can still switch. Then the match starts. If someone leaves meanwhile, the other goes back to waiting. A bot starts at once, because you could choose while you waited. Nobody sees which deck you pick, and a rematch keeps it.
- **Play** takes you straight to a table where someone waits, else to a free one. With all tables taken, the match is played off the floor ("in a match").
- **Watching** (asked for by Hector): walk up to a table where a match is on and a round eye floats over it. Click or tap it to watch, against a bot too. Spectators see everything the players both see, live, but never a hand, only how many cards are in it. Players aren't told and nothing changes for them. "Stop watching" or Escape goes back to the floor, and so does everyone when the last player leaves.
- **From across the room** a table shows its match in miniature, redrawn every 2 seconds: cards for each hand, a pawn per monster in its planet's color, and a ring around held moons in the color of the holder's mug. Whoever's move it is leans in, with a hop as it starts. A robot sits there for a bot.
- **Watching a booster** (asked for by wenish): whoever opens a booster stands still and holds it up, and everyone on the floor sees it tremble, rip apart, and each card come up over their head as they turn it over, in the condition it was pulled in. For a super rare they jump around in a pillar of light, with rings and gems circling, and hold the card up large for 9 more seconds. What's in the pack stays a secret until a card is turned over: the server only shows those (`GuestState.pulled`).
- **Trading** (asked for by wenish): walk up to a guest and press F or "Trade cards" over their head, or click them (see Trading).
- **Card grading** (asked for by wenish): the counter on the left, with an owl who has a loupe (see Grading).
- **First steps** (asked for by wenish): a list at the bottom right shows new guests what there is to do: learn to play, get the starter deck, play a match, open a booster, build a deck, have a card graded, get a coffee and take the advanced lessons. Clicking one walks there. What's done gets a tick, whichever way it was done, and the next one is lit. Nothing waits for it: the X puts it away for good, a "?" in its place brings it back, and it goes by itself once everything is done. Phones only show the next step. Until you walk or take the lesson, the line over Play says what the game is about: capture moons, first to 8 points. It's saved with the profile, and stays away for guests who had a starter deck before there was a list.
- **Tutorial table** (asked for by wenish), in the back on the right under a neon question mark: a round against Barista Bot, who explains it (see Tutorial). Everyone gets a round of their own, so it's never taken.
- **Advanced table** (asked for by wenish), left of it under a neon exclamation mark: Barista Bot in a scholar's cap teaches five strategic moves (see Advanced lessons). Everyone gets a round of their own here too.
- **Cashier:** gives you your free starter deck, sells boosters, and buys and sells single cards (see Collecting). "Close" in the corner (asked for by endel), Escape or a walking key goes back to the café.
- **The shelf** behind the counter (asked for by wenish) shows what the cashier has: boosters of each planet and of energy cards on top, and every single card in stock below, in the condition it's in, the most expensive first, with a glowing stand for rares. The three best stand on the counter. Cards graded 8 or more come before all others, on a stand with a halo: teal, and gold with circling sparks for a 10 (asked for by wenish). Up to 3 copies show as a small stack, and pointing at a card tells its name, grade, how many are left and the price. There's room for 25 different cards; the shop screen lists all.
- **Coffee machine** (asked for by M4rkusch), left of the cashier: walk up to it for a free coffee, an espresso or a cappuccino (asked for by wenish). It takes 3 seconds to run into a glass cup, and you can't leave until the cup is in your hand. Then you walk freely. Everyone on the floor sees it, and hears it if they're close. Two guests can make one at once, a third waits. It's only for fun: it changes nothing in a match. (Numbers are `COFFEE_TIMES` and `SIPS` in `src/shared/lobby.ts`.)
  - **Espresso** (Space at the machine): drinks itself, in two sips of 2 seconds each, from the 4th second, with a very soft swallow.
  - **Cappuccino** (E at the machine): a larger cup with 20 sips, one for each press of E. The button "Sip" does the same and counts them.
  - **The cup stays in your hand**, empty or not, also at a table. Throw it in the trash can between the coffee machine and the grading counter with the main button, or drop it anywhere with Q or "Drop". You need free hands for another coffee. A cup that wasn't empty leaves a puddle.
  - **The cleaning robot** waits on its mat right of the counter. When a cup has been on the floor for 10 seconds it drives there, eats it and goes home. With more than 30 cups it doesn't wait, and at 50 only the trash can takes more.
- The main button says what it does where you stand: Play, Sit here, Play (name), Get my starter deck, Shop, Grade my cards, Espresso (with Cappuccino next to it) or Throw my cup away. At the tutorial table it's Learn to play.
- **Chat** (asked for by wenish): press Enter or T, or click the line at the bottom left, write up to 80 characters and press Enter again. Everyone on the floor sees it in a speech bubble over your head and in the log.
  - **The log** (asked for by endel) is always at the bottom left, in the café and in matches: the last 200 lines since you opened the page, with a name in the color of its bubbles. It scrolls, and stays where you scrolled to when new lines come. Only screens that cover everything hide it, like the deck browser, and a card shown large over it.
  - **Enter always opens the chat** (asked for by endel), in a match and over other screens too. It never plays, sits down, buys or asks for a rematch; Space and the buttons do.
  - Bubbles pop up, follow whoever spoke and have their hoodie's color (yours is teal). A guest's last 3 stack (2 on phones), and bubbles make room for each other instead of overlapping. They go after 5 to 10 seconds, longer for longer texts.
  - Three dots show who is writing. One to three emoji alone are drawn large. You can walk by clicking while you write.
  - Nothing said is kept on the server, so the log starts empty after a reload. A guest can say 4 things at once, then one every 1.5 seconds.
- Guests get a random dessert or coffee name, remembered in the browser. Whoever signed in with Discord goes by their name there, up to 20 letters, with a number after it if it's taken. Every name has its own look (hoodie, skin and hat).

**Sound** (asked for by M4rkusch): cozy and soft, always in the background. The speaker button at the top, in the café and in matches, opens the volumes: everything, music, café, sounds and buttons, and a mute. The browser remembers them. Every sound with its files and volume is in `src/client/soundConfig.ts`.
- **Music** (asked for by M4rkusch): three lo-fi tracks take turns, from a random one on. Each fades out before the next fades in. In a match the music and the café get quieter, the café more, and they fade over when you sit down or get up. The music steps back a little for rare cards, blows and the end of a match. Nothing plays while the page is in the background.
- **The café is quiet** (asked for by M4rkusch, instead of a constant crowd, then instead of made-up sounds and room noise): a recording of a real, calm café plays very softly, with a cup or plate now and then and talk too far away to make out. A small robot beeps once in a while. No hiss, and no synthesized dishes, talk or steam.
- **Spaceships** (asked for by M4rkusch) pass outside the window every 12 to 18 seconds, in the café and in matches: a donut saucer, a rocket, a freighter with crates and a teapot. Each flies a path of its own, anywhere between the sill and the top of the window, left or right, often slightly up or down. Those further away are smaller, slower and quieter. Where the buttons, or on phones the shelf, would hide them, they keep to the part that's seen. Each comes with a barely audible hum through the glass that moves along with it. They're only to look at, and everyone sees their own.
- How loud and how often each of these is, are `volume` and `every` in `src/client/soundConfig.ts`. The café as a whole is `CHANNELS.ambience` there (10%), the recording `CAFE`, the playlist and its fades `MUSIC`.
- In the café you hear steps on wood as feet come down, the coffee machine, sips, chairs, and cups landing on the floor or in the trash. Other guests are quieter the further away they are.
- Boosters rustle and tear, cards whirl and slap down, each a little higher than the one before, and each rarity above common has a chime of its own. A super rare walks out to drums, stone doors and steps, with a moment of silence before its chord. The music steps back for all of it. Grading has a stamp, the lens passing and a click as the case closes.
- In a match: cards you touch, draw and play, monsters arriving, moving, striking, blocking and falling, and a small bell as the turn changes. The last 5 seconds of anyone's clock tick like wood. Bell and ticks are quieter when it's the other player's move.
- Buttons click like wood, and what isn't possible knocks twice.

**Loading** (asked for by endel): the game's name over a mug that a moon rises out of, as far as loading is, with a line saying what's happening. It stays until you've joined and the café, or your match after a reload, is drawn with everything in it. Then the camera moves in. If the server is away it says so and keeps trying; if the game can't start there's a Try again button.

**Collecting** (asked for by endel): every card is something you own, and your decks are made of those. All numbers are in `src/shared/collection.ts`.
- **Start:** pick two planets at the cashier for a free starter deck: two of each of their 1st century commons and of the café's own monsters, 20 cards. You also have 200 coins, enough for two boosters. Whoever sits down without a deck plays with a borrowed starter deck of two random planets.
- **Boosters** cost 100 coins, one kind per planet: 3 commons, 1 uncommon, 1 rare, opened by ripping the pack and turning the cards over, the rare last (see Opening a booster). In 8 of 100 the rare is a **super rare** instead. Every card is from that planet or the café, and can come again: there's no limit to how many copies you own (asked for by wenish). Cards you have fewer than 2 of are three times as likely as the others. It takes about 73 boosters to have 2 of everything of one planet but its super rares, and 272 for all four (63 and 233 before the 7th century), less with the coins from spares and the cashier's single cards.
- **Energy boosters** (asked for by wenish) cost 50 coins and hold 3 energy cards, each from any of the four planets: 2 commons and 1 uncommon. One of the commons can be something better: an uncommon in 8 of 100, a rare in 3, a super rare in 1. The uncommon is a rare in 10 of 100. So about one booster in five has an upgrade, turned over last. Free boosters from stamp cards are planet boosters only.
- **Opening a booster** (asked for by wenish as "ultra satisfying"):
  - **Rip it** with a swipe, like in Fruit Ninja: the pack is cut exactly where you swiped, in any direction. The two halves fly apart, foil and light burst out, and the cards are dealt onto the table. A tap or a short swipe only makes it wobble. Space swipes for you.
  - **Turn a card over** with a click: it lifts off, whirls around in space and slams down, which pushes the others aside. Uncommons whirl once more and rares twice, and only the last half turn shows what it is. Cards lying face down lean towards the mouse.
  - **A super rare walks out**, like a star in a football game: it spins into light, spotlights come on in front of a closed moon gate, and three hints fall: its planet, its kind, its cost and Power. The gate opens, a dark figure walks out against the light, everything goes quiet, and then it stands there in full color under its name, until its card slams down among fireworks. About 9 seconds; a click skips to the card. Face down it glows like any rare, so nobody knows before.
  - With reduced motion there's no whirling, shaking or flashing, and a super rare starts with the figure in full color.
- **A booster you paid for is always yours** (asked for by wenish): it's saved until you've turned over all its cards. After a lost connection, a reload or a match it opens by itself in the café, and no other can be bought before. A page from before an update with new cards is asked to reload, and pays nothing.
- **Single cards** (asked for by wenish): sell any card that isn't in one of your decks to the cashier for 10, 20 or 30 coins by rarity (60 for a super rare). The cashier only has the single cards players sold, as many as they sold, and sells them for 30, 60 or 120 coins (500 for a super rare). Those are the prices without a grade, however worn the card is; a grade multiplies both (see Grading). The cards on sale are counted by card and condition. "Sell spares" sells copies without a grade, the most worn first, down to 2. The stock is shared by everyone and survives updates. The cashier's panel has a button for each side: "Buy single cards" shows what's for sale, "Sell my cards" your own copies, those he takes and pays most for first. "New to me" and "Spares" leave only the ones you don't have, or have more of than a deck can use. Buying, and selling a card you may want to keep, takes a second click.
- **Grading** (asked for by wenish; numbers in `src/shared/grading.ts`): every copy of a card has a condition from 1 to 10 from the moment it's made, and shows it at once as wear: rubbed corners and nicks from 9 down, scratches from 7, a bent corner from 5, a coffee stain from 4, folds from 3, a tear from 2, dirt and tape on a 1. A 10 has nothing. Nobody is told the number.
  - Out of 1000 new cards 5 are a 10, 20 a 9, 60 an 8, 120 a 7, 180 a 6, 200 a 5, 170 a 4, 125 a 3, 80 a 2 and 40 a 1.
  - The grading counter tells the grade for 15, 30, 45 or 90 coins by rarity. It's never lower than the card looks, and can be higher: 12% of the time for a 1, up to 28% for a 9. Each grade more after the first has a 35% chance, so a 1 becomes a 10 once in 37,000 times. The card then looks like its new grade.
  - **The grading machine** (asked for by wenish, to be as satisfying as opening a pack) is an owl made of metal. Your card falls into its head and lands behind the window in its belly. A lens goes over every corner, a line of light sweeps up and down, and the owl's eyes follow. A shutter comes down, a stamp thumps, and a sealed envelope slides out and flies up to you.
  - **The envelope:** a click breaks the seal, the flap opens and the card slides out. A swipe rips the envelope exactly where you swiped, like a booster. Space clicks for you.
  - Then ten lamps light up one by one to tell the grade, first up to what the card looked like, then maybe on. An 8 or better gets rays and sparks, a 10 a rain of gold. A click skips the machine, and another one the lamps. The grade is saved before any of it starts, so nothing is lost if you leave.

![A card in the grading machine, its envelope, and a 10](Documentation/ArtDirection/images/grading-machine.webp)

  - **A grade is forever.** Nothing wears cards out, graded or not, and a graded card can't be graded again. It stands in a clear case with its number on top, also after it's sold.
  - Energy cards are graded like all others (asked for by wenish), the commons too. Only copies you own can be, not the ones the café lends.
  - A grade multiplies the cashier's prices: ×0.5, 0.6, 0.7, 0.9, 1.1, 1.4, 1.8, 2.5, 4 and 10 from 1 to 10. Grading pays on average from about 8 up. Below that it's a gamble. A whole booster, with only the right cards graded, still sells for less than it costs; a test checks it.
  - It's only about looks and coins: a card plays the same in any condition. The deck browser shows your best copy of each card. The grading counter has two lists, "No grade" and "Graded", with the fee on each card, and beside the chosen one what the cashier would pay for it with a grade of 4, 6, 8, 9 or 10. At both counters every copy has its own place. Pointing at one reads it there as well, and a click holds on to it, so moving to the buttons doesn't pick another. Click it again to let go.
  - **In a match** (asked for by wenish) every card shows its wear, and its case with the number if it's graded: in your hand, large when you point at it or at its monster, on the chain, and when the enemy or whoever you watch plays it. You play with your best copies, and a card keeps its condition when it comes back to a hand or the deck. The bot's, borrowed and newly created cards look new.
  - Cards from before there were grades got a condition of their own.
- **Coins:** 50 for beating a player, 20 for losing to one, 30 and 10 against a bot, and 60 more for the first win of the day (UTC). That's more for playing with people, and something for everyone.
- **Stamp card:** each finished match is a stamp, won or lost, and 5 are a free booster.
- A match pays only who stays until the end and made at least 3 plays or moves. Leaving pays nothing.
- Bots play a starter deck against decks with up to 2 rares, and a full one (`buildDeck`) against better ones, with random cards of all centuries.
- Coins can't be bought with money. Cards change hands through the cashier and in trades, coins never do.

**Trading** (asked for by wenish): two guests swap cards, up to 6 each. The rules both sides share are in `src/shared/trading.ts`.
- **Asking:** the other one gets a note at the top of the screen with "Trade" and "Not now" and has 20 seconds. Asking someone who already asked you is a yes. After a no you can't ask the same guest again for 30 seconds. Nobody can be asked at a table, with a booster in their hands or before they have their starter deck.
- **Offering:** your spare cards are on the left (below on phones), the rarest and best kept first, and both offers on the right. A tap puts a card in or takes it back. Point at a card, or hold a finger on it, to see it large, in its real condition, with how many you have. Cards your decks need aren't offered to you. The chat stays open.
- **Agreeing:** the cards change hands when both have agreed to the same offers. Any change takes back both agreements, and for 1.2 seconds after one nobody can agree, so nothing can be swapped out at the last moment. With only one side giving, the button says so: "Give it away for nothing" and "Take the present".
- **No card can be doubled or lost,** whatever happens. An offer is only a note: the cards stay with their owner until `swapCards()` in `src/profiles.ts` checks both offers once more against what's saved and moves everything in one database transaction. After a crash either all of it happened or none of it. Whoever leaves, sits down, loses the connection or logs in ends the trade, and nothing has changed. `test/trading.test.ts` kills a server in the middle of a swap to prove it.

![Two guests trade](Documentation/ArtDirection/images/trading.webp)

**Accounts** (asked for by endel): everyone starts as a guest, whose collection is kept in this browser. "Log in" at the top creates an account from it, with a name and a password, which works on any device. Only you see that name: in the café you keep your dessert name. No email is asked for, so a lost password can't be reset. Logging in to another account leaves the guest's collection in the browser until you log out.

**Discord sign-in** (asked for by endel) is another way into an account, without a password, and always optional.
- Opened as an activity inside Discord, the game signs you in while it loads. It doesn't if you logged out there before, or use an account with a password.
- Everywhere else, like on itch.io, "Log in" has a "Continue with Discord" button that opens Discord's window.
- The first time, what you have as a guest becomes your account's. After that it's the same collection wherever you sign in with Discord.
- Logged in with a password, "Connect Discord" adds it to that account. Two collections are never merged.
- Everyone in the café and in matches sees your Discord name, and the button says so first.

**Deck browser** (asked for by endel): "My Collection" in the café, and the Deck button in a match. The cashier's single cards use the same screen.
- **Your Decks** (asked for by M4rkusch): up to 6, each a tile with its name, planets and number of cards, and a + for another one. A click opens a deck, with Back, Edit deck, Rename and Delete.
- **Deck editor** (asked for by M4rkusch): the collection with all its filters on the left, the deck's list with its name on the right, and between them the card you point at in either, large and with its keywords. "Energy" over the list switches both sides to the deck's energy cards. On phones Cards, Energy and Deck are three tabs.
- **Saving:** nothing changes before "Save deck". Every way out of the editor asks first when something isn't saved: Save & Leave, Leave Without Saving or Cancel. If a trade takes the screen away, the editor is still open the next time. A deck with fewer than 20 cards can be saved, but not played.
- **One copy, one deck** (asked for by M4rkusch): a copy of a card is in one deck at a time, energy cards too, except the common ones the café lends. The editor says on each card how many are in this deck and how many are left ("1 in, 2 left"), dims those that only other decks have, and names those decks beside the large card. What any deck has, finished or not, can't be sold or traded.
- **Building:** point at a card and change how many are in the deck with − and + right on it or in the list (beside the large card on phones). "Build it for me" makes a good deck of your planets from what no other deck has: the rarest cards first, on a curve of costs, with about 7 Tricks and Gear (`pickDeck` in `src/shared/collection.ts`). Clear it first to switch planets. Both ask once more before they replace a deck. In a match it's only for reading.
- **Views** at the top: your decks, all cards, the energy deck and **Keywords**, the glossary (see Cards). The cashier has Buy and Sell there, the grading counter No grade and Graded. Each view can be narrowed down by planet, by century, with one more switch like "Cards I own", and with the search field, which finds names, types, rarities, planets, keywords and words in the text (`matches` in `src/shared/browse.ts`).
- Cards are sorted by cost, with how many you own. Ones you don't have are dark. Point at or tap one to read it large, with its rarity, century and what its keywords and trigger mean.
- **Pages** (asked for by wenish) have up to 21 cards (15 in the editor), and as many as fit at a readable size on phones. Go back and forth with ‹ and ›, straight to a page by its number, or by scrolling, swiping or the Left and Right keys. Cards are the same size on every page.
- **Century** is the edition a card came out in. Every card has one, and the browser filters by it. The first set is the 1st century, wenish's sets are the 2nd to the 7th.
- **Set symbols** (asked for by wenish): each century has a small symbol in one color, at the bottom left of its cards and on its filter: a mug under a crescent moon (1st), a ringed planet (2nd), a cut crystal (3rd), a counter bell (4th), a telescope (5th), a wizard's hat (6th) and a throwing star (7th). They're drawn in `src/client/setSymbol.ts`. A new century needs one.

![One card of each century with its symbol](Documentation/ArtDirection/images/set-symbols.webp)

- In a match it shows how many cards are left to draw (never which) and whose move it is, with the clock. It closes when you have to pick a card or the match ends.
- **On phones** (asked for by wenish) all card screens have a layout of their own, one for each way of holding the phone, in which everything touched is at least about 32 pixels large. The filters are behind a "Filter" button and lie over the card you're reading, a cross closes the screen, and a tap on the large card shows it on the whole screen with all of its text. The cashier's boosters are in two rows on an upright phone, and the buttons in the café are larger.
- Left and Right turn pages, Up and Down change the planet. Space or Escape close it, and in the editor go back. In the search field Escape empties it first.

**Decks:** up to 6, each with 20 to 25 cards you own, at most 2 copies of each and at most 2 planet colors. Shuffled once; no deck searching. Three card types:
- **Monster:** has a cost and one number, Power.
- **Trick:** a one-time effect.
- **Gear:** stays on one monster. A monster wears one at most. Whoever reads its card sees the Gear tucked under it (asked for by wenish, as in Riftbound), with only what it gives: Power, keywords, its effect and its Action.

**Energy cards** are the resource, in an energy deck of their own (asked for by wenish, after Riftbound's runes): 12 cards, shuffled. 2 flip at the start of each turn and become planets on the table. Each gives 1 energy per turn, whatever its color, and glows until that is spent. Power costs recycle them (see there). The second player flips 3 on their first turn. Energy refills at the start of your turn; what you keep can pay for Showdown Tricks on the enemy's turn.

**Your turn (45 seconds; the enemy can only act in showdowns):**
1. Score 1 point per moon you hold.
2. Flip 2 energy cards, refill energy, ready your monsters, draw a card. Opening hand is 4. An empty deck has no penalty.
3. In any order, as often as you can: play cards (monsters land in your dock, tired) and move each ready monster once, dock to moon or back. Each side fits 4 monsters per moon.
4. Moving onto a moon with enemies is an attack. It starts a showdown there at once; afterwards your turn goes on, so you can play cards or attack again.
5. End the turn: you capture the moons you stand on.

**Clock** (asked for by endel): a panel under the main button with the seconds left in large digits and a bar, teal on your move and pink on theirs. Below 10 seconds it turns red and pulsates once per second, on both players' moves and in showdowns too. For people whose system asks for less motion only the color pulsates. It's dimmed while a clash plays out.

**Showdown** (asked for by wenish, after Riftbound's): the turn's clock stops and each decision gets 15 seconds.
- The attacker starts with **focus**. Until they pass or play a Trick, they can drag in more ready monsters to attack together.
- Whoever has focus plays a Showdown Trick or passes, which hands focus over. Two passes in a row with no Tricks waiting start the clash.
- A Trick played here waits on the **chain**, and the other player gets **priority** to respond with one of their own. Two passes in a row (playing a Trick counts as its player's first) resolve the newest Trick, then whoever played the next one gets priority. A Trick whose target is gone does nothing. Once the chain is empty, focus goes to the player who didn't have it.
- If only one side is left on the moon and the chain is empty, the showdown ends without a clash.
- Showdown Tricks say so on the card and have a bright bolt in its corner, like Flare Shot or Bubble Wrap (`showdown` in `src/shared/cards.ts`). Everything else is for your own turn, outside showdowns.
- The game passes for a player who, from what everyone can see (cards in hand, energy, monsters that could join), can't do anything. It doesn't when they merely hold no such Trick, because that would give their hand away.

**Tutorial** (asked for by wenish): the end of a match at the tutorial table, about 2 minutes. You start 5 to 4 ahead, and the bot holds the right moon.
- Three turns are enough, with one new thing at a time: play a monster, let it rest, take the free moon, see it score, then attack the other one, win the showdown with a Trick and make the last point with a capture.
- The bot says the next step in a panel above the main button. Teal dots run from the card or monster to where it goes, or the main button has a pulsating frame.
- **It never forces anything:** every legal move is allowed, and the bot then says what makes sense from there (`lessonHint` in `src/shared/lesson.ts`). It never attacks and doesn't take the last point, so nobody loses.
- **"Stop tutorial"** is always there and leaves with one click. There's no clock, and no automatic passing.
- The cards are always the same, whatever deck you have. It pays no coins or stamps, and nobody can watch it.

**Advanced lessons** (asked for by wenish): five situations from the end of a match, at the advanced table. Each is won within one or two turns by one good idea, and lost by the obvious move.
1. **Don't fight what you can move:** send a guard home with a Trick, and take the empty moon with a small monster.
2. **Small hit first:** a Shield blocks one hit, however large. Spend a small one on it, then the big one.
3. **One monster, two moons:** Ready your strongest and let it clear both moons, while a small one holds the first.
4. **Step back to win:** holding never brings the last point, so give a moon away and take it back.
5. **Answer on their turn:** keep energy for a Trick on their turn. The newest one on the chain happens first.
- The bot leads you as in the tutorial, and every legal move is allowed. It also says when a try can't be won any more. Then the same situation is set up again.
- Winning shows what to remember, and the next lesson. Your profile keeps how far you got; after the fifth it starts over. No coins or stamps, no clock, no spectators.
- The lessons are in `src/shared/tactics.ts`, the room is `TacticsRoom`. `test/tactics.test.ts` wins each by doing what the bot says, and checks with random moves that the bot is right about whether it can still be won.

![The two teaching tables, the second lesson, the end of the first, and waiting for a player](Documentation/ArtDirection/images/advanced-lessons.webp)

**Clash:** Both sides deal their total Power at once, filling enemy monsters in arrival order. Damage equal to Power destroys a monster. Survivors heal at end of turn. Power is both attack and health, so the weaker side is always wiped out and equal sides both are. A Shield, Armor or Daze can change that: a Shield or Armor takes damage in a monster's place, and a dazed monster deals none. If both sides are left standing, the attackers go back to their dock.

**Capture:** Be alone on a moon at end of turn that you didn't hold when the turn began: 1 point. You hold it while a monster stays there.

**Last point:** Holding can't take you past 7. The eighth must be a capture, even if you step off a moon and retake it on a later turn. After round 15 the leader wins. A tie goes to more total Power on the moons, then to the next capture. (The Power tiebreak was added because 7-7 with a moon each is safe for both to sit on forever: about 30% of bot matches never ended.)

**What the enemy did** (asked for by endel): every card of theirs that does something appears large beside the table for 3.5 seconds, with a line to the monster or moon it's about, so nothing happens without its cause on screen. On upright phones they're below the table, in the empty space over the chat.
- That's each card they play, a Showdown Trick as it resolves (until then it's on the chain), and a monster whose effect goes off, with its trigger as the caption, like "On Attack". Keywords alone, like Grow, only show their name over the monster.
- Up to 3 stack, the latest in front. In a showdown they never cover the moon being fought for. Spectators see both players' cards.
- The chat stays visible if there's room below the cards, and hides behind them if not. While you write, they move beside it.

**Controls:** Drag cards and monsters with the mouse. Click a monster of yours to use its Action. Hover to enlarge. On a touchscreen (asked for by endel), hold a finger on a card or monster to read it, enlarged as far as fits next to the finger, never under it. Slide sideways to read the next card in the hand, up to pick it up; a monster is picked up by moving the finger. Letting go without that does nothing. Click End turn (Pass in a showdown) or press Space. Space also presses the main button in the café, where E sips a cappuccino and Q drops the cup. Enter opens the chat, everywhere. A rematch is only a click, so a late Space doesn't ask for one.

The Colyseus server owns shuffles, timers, moves and scores. Hands are sent only to their owner.

## Cards

In the 1st century each planet has 7 cards: monsters of four sizes, called 1, 2, 4 and 6 in their ids (base Power 2, 3, 5, 8), two Tricks and one Gear. Sizes 2 and 6 have the planet's keyword. Gear gives +2 Power and that keyword. Sizes 1 and 4 each have a triggered effect (below). Names and texts are in `src/shared/cards.ts`.

**Every monster does something** (asked for by endel): each has a keyword or an effect that fits its color, and new ones must too. The smallest have a small one:

| Monster | Text | Fits because |
|---|---|---|
| Cinder Chick, red | On Play: 1 damage to the strongest enemy | damage opens the way, also for Last Bite |
| Boba Wisp, blue | On Trick: Ready this monster | Tricks, and being where it matters |
| Thornling, green | On Death: Boost 1 for your weakest | many that make each other bigger |
| Shadeling, violet | On Death: Pin the strongest enemy in their dock | losses that pay, and pinning |

Mosshara has an eighth card, **Space Unicorn** (asked for by wenish): a monster with 3 Power that draws a card whenever it moves.

Vitrix has an eighth card too, **Dying Starlight** (asked for by wenish): an expensive rare Trick that destroys all monsters on both moons, your own too. The docks are safe, "On Death" still fires, and it can't be played in a showdown. Keep a ready monster in the dock and you can take an empty moon in the same turn.

| Planet | Inspired by | Keyword | Common Trick | Rare Trick |
|---|---|---|---|---|
| Cindra, red | 55 Cancri e | Ambush | 3 damage to an enemy monster | 2 damage to all enemies on a moon |
| Vitrix, blue | HD 189733 b | Drift | Send an enemy to its dock | Ready two monsters: the one you pick and your strongest other one that can't move |
| Mosshara, green | K2-18 b | Grow 3 | Boost 2 | Flip 2 extra energy cards, with their energy right away |
| Nocthra, violet | TrES-2 b | Shell 2 | Pin an enemy | Your monsters on a moon get +2 Power each until your next turn |

**Power costs** (asked for by wenish): a card can cost Power of its planet's color besides energy. The code calls it `recycle`, so it isn't mixed up with the Power of monsters; players read "2 Cindra Power".
- **Planets on the table:** three columns, sorted by color. One that can still pay energy floats and glows; a spent one lies dark, and a recycled one bursts and leaves its place empty. Both players see both sides, and dots at the edge of the screen repeat them. What flips next is a secret, even to its owner. Rarer energy cards have rings, a moon or gold hoops around their planet.
- **Paying:** energy and Power are paid apart, as in Riftbound. First the energy, then each Power recycles one planet of its color, dark or glowing. Recycling takes no energy away: what the planet gave this turn stays.
- **Recycled energy cards** go to the bottom of the energy deck and flip again once the others have. Until then their owner has less energy each turn, so Power is the lasting price and energy the one that comes back.
- **Gained energy** (Grill Boar, Eclipse Pact and others) lights up dark planets. Energy beyond the planets face up shows as sparks next to the pile.
- **The energy deck** always has 12 cards of the deck's one or two colors, at least 1 of each. You choose how many of each color in the Energy tab of the deck browser: + swaps a card in for a plainer one of its color, or for one of the other color. By default it follows the Power your cards cost, at least 4 of each. It's made to fit whenever the deck changes (`fitEnergy`), so it can always be played.
- **Energy cards to collect:** each planet has a common, an uncommon, a rare and a super rare one (Ember, Flare, Corona and Heart of Cindra; Drizzle, Squall, Aurora, Heart of Vitrix; Sprout, Blossom, Canopy, Heart of Mosshara; Dusk, Midnight, Eclipse, Heart of Nocthra). As in Riftbound all of a color play the same; rarity is about looks. The café lends everyone the commons. Any number of copies fits.
- **In planet boosters** an energy card can take any place of its rarity, half as likely as another card there, and at most 1 per booster. Energy boosters have nothing else.
- **What cards cost** is energy, plus Power on the 3rd century, older rares and the 1st century's biggest common. Prices were set by simulation (`scripts/balance.ts <games> tune`), so there's no fixed curve.
- Costs of two colors work in the rules, but no card has one: it would only fit one of the six pairs of planets.

**Actions** (asked for by wenish): a monster or Gear can have an Action, used again and again for a price of its own, apart from what the card cost.
- **Using one:** click or tap your monster. A panel beside it shows its Action and that of its Gear, each with its price, and says why when it can't be used. Then pick a target if it needs one. A spark by a monster's Power means it has an Action, and is lit while that can be used. On the card the price is in a lamp-colored label.
- **Price:** energy, Power of its color (which recycles planets, as always), **Exhaust** (it can't move any more this turn, so it has to be able to) and **Sacrifice** (itself or another of yours is destroyed first), or several of them. It's paid at once and in full, also if the Action then does nothing.
- **When:** on your own turn, from the turn it's played, in the dock or on a moon. Exhaust needs a monster that could still move, so not one that just arrived. Once per turn unless the card says more; it counts again from each turn's start, the enemy's too.
- **In a showdown** only Showdown Actions work, for both players. They wait on the chain like a Trick and can be answered. If who used it or its target is gone by then, nothing happens.
- An Action isn't a Trick: On Trick doesn't fire and Null Signal can't stop it. Paying Power for one does fire On Recycle on your other monsters. Using one doesn't exhaust anybody unless its price says so.
- In code: `action` on a card in `cards.ts`, its effect in `ACTIONS` and what else it needs in `ACTION_NEEDS` in `rules.ts`. `usesOf()` lists every way to use one, for the client, the bot and automatic passes.

**The 7th century** (asked for by wenish as "Set 7, Ninjas and Samurais in Space") is 50 cards: warriors, small animals in training and creatures from Asian myths. 10 per planet (5 commons, 3 uncommons, 2 rares; 5 or 6 of them monsters), a second picture of each planet's flagship, a Mofu for each planet, and a sword and a bolt of lightning for everyone.

![The 7th century without its Mofus](Documentation/ArtDirection/images/century-7-cards.webp)

![The four Mofus](Documentation/ArtDirection/images/century-7-mofus.webp)

*Cindra*

| Card | Type | Energy | Power cost | Power | Text or Action |
|---|---|---|---|---|---|
| Dojo Hamster, common | Monster | 2 | 1 | 3 | On Attack: Give this monster Surge 2. |
| Akita Ashigaru, common | Monster | 4 | 1 | 3 | Ambush. On Kill: Draw 1 card. |
| Meteor Macaque, common | Monster | 3 | 1 | 3 | On Loss: Deal 1 damage to the strongest enemy. |
| Shuriken Storm, common | Showdown Trick | 2 | 1 |  | Deal 1 damage to 1 enemy on a moon for each of your monsters there. |
| Kiai!, common | Showdown Trick | 3 | 2 |  | Give 1 of your monsters Surge 2. Draw 1 card. |
| Soot Ninja, uncommon | Monster | 4 | 1 | 4 | Stealth. On Attack: Deal 2 damage to the strongest enemy there. |
| Taiko Oni, uncommon | Monster | 5 | 1 | 5 | On Attack: Give your other monsters there Surge 2. |
| Flare Naginata, uncommon | Gear | 2 | 2 | +1 | On Kill: Ready this monster. |
| Duel at Dawn, rare | Trick | 4 | 2 |  | Your strongest monster and 1 enemy deal damage equal to their Power to each other. |
| Enkai, the Comet Ronin, rare | Monster | 10 | 3 | 9 | Ambush. On Attack: Deal 4 damage to the strongest enemy there. Showdown Action, 2 energy + 1 Cindra Power: Give this monster Surge 3. |

*Vitrix*

| Card | Type | Energy | Power cost | Power | Text or Action |
|---|---|---|---|---|---|
| Moon Rabbit Engineer, common | Monster | 3 | 1 | 3 | On Play: Draw 1 card. |
| Spirit Koi, common | Monster | 3 | 1 | 3 | On Move: Give this monster Armor 1. |
| Kappa Tactician, common | Monster | 3 | 1 | 3 | On Reaction: Daze the strongest enemy in that showdown. |
| Vanishing Act, common | Showdown Trick | 1 | 1 |  | Send 1 of your monsters from its moon to your dock. Draw 1 card. |
| Perfect Parry, common | Showdown Trick | 1 | 1 |  | Give 1 of your monsters Armor 2. Encore: Draw 1 card too. |
| Ripple Ninja, uncommon | Monster | 4 | 1 | 4 | Stealth. On Capture: Draw 2 cards. |
| Shinobi Scarf, uncommon | Gear | 2 | 1 | +2 | While Worn: Gives +2 Power and Stealth. |
| Torii Gate, uncommon | Trick | 5 | 1 |  | Move your monsters from 1 moon to the other one, as many as fit. |
| Thousand Cranes, rare | Trick | 3 | 2 |  | Give your monsters on moons Shield. Draw 1 card for each, up to 3. |
| Tsurumi, Crane Kunoichi, rare | Monster | 9 | 3 | 8 | Stealth, Drift. On Attack: Daze all enemies there. |

*Mosshara*

| Card | Type | Energy | Power cost | Power | Text or Action |
|---|---|---|---|---|---|
| Sumo Panda, common | Monster | 4 | 1 | 4 | On Play: Give this monster Armor 1. |
| Cosmic Tanuki, common | Monster | 4 | 1 | 2 | On Play: Put 1 Thornling in your dock. |
| Star Kodama, common | Monster | 2 | 1 | 2 | End of Turn: Give your strongest other monster Armor 1. |
| Tea Ceremony, common | Showdown Trick | 2 | 1 |  | Heal all your monsters and give them Armor 1. |
| Bamboo Guard, common | Showdown Trick | 2 | 1 |  | Give 1 of your monsters Boost 1 and Armor 2. |
| Astral Kitsune, uncommon | Monster | 5 | 1 | 3 | Stealth, Grow 4. |
| Bonsai Armor, uncommon | Gear | 3 | 1 | +1 | Start of Turn: Give this monster Boost 1. |
| Petal Formation, uncommon | Trick | 3 | 1 |  | Give your monsters on 1 moon Boost 1. If there are 3 or more: Boost 2 instead. |
| Seedling Doubles, rare | Trick | 4 | 2 |  | Put 2 new copies of 1 of your monsters that costs 3 energy or less in your dock. |
| Midori, the Dreaming Kirin, rare | Monster | 11 | 3 | 7 | Grow 4. End of Turn: Give all your other monsters Boost 1 and Armor 1. |

*Nocthra*

| Card | Type | Energy | Power cost | Power | Text or Action |
|---|---|---|---|---|---|
| Ninja Kitten, common | Monster | 2 | 1 | 3 | Stealth. On Attack: Give the weakest enemy there Weaken 1. |
| Lantern Yokai, common | Monster | 3 | 1 | 3 | On Death: Flip 1 extra energy card. |
| Tengu Crow, common | Monster | 4 | 1 | 4 | On Kill: Return the last monster you lost to your hand. |
| Poison Needle, common | Showdown Trick | 1 | 1 |  | Give 1 enemy Weaken 1 and Pin it. |
| Honor the Fallen, common | Trick | 2 | 1 |  | Give 1 of your monsters Boosts equal to the Power of the last monster you lost, up to 4. |
| Dusk Shinobi, uncommon | Monster | 5 | 1 | 4 | Stealth. On Capture: Give the strongest enemy Weaken 3. |
| Cursed Kabuto, uncommon | Gear | 1 | 1 | +4 | End of Turn: Give this monster Weaken 1. |
| Night Parade, uncommon | Trick | 5 | 1 |  | Put 2 Shadelings in your dock. Encore: 3 instead. |
| Final Bow, rare | Showdown Trick | 2 | 2 |  | Destroy 1 of your monsters, then the strongest enemy with as much Power or less. |
| Gasha, the Hollow Shogun, rare | Monster | 10 | 3 | 9 | On Play: Give all enemies Weaken 2. Showdown Action, 2 energy + 1 Nocthra Power: Give the strongest enemy there Weaken 2. |

*Mofus*

| Card | Type | Energy | Power cost | Power | Text or Action |
|---|---|---|---|---|---|
| Hinoko, the Ember Mofu, super rare, Cindra | Monster | 2 |  | 2 | Ambush. On Kill: Give this monster Boost 2. |
| Koyuki, the Frost Mofu, super rare, Vitrix | Monster | 2 |  | 2 | On Trick: Give this monster Armor 1. |
| Wakaba, the Meadow Mofu, super rare, Mosshara | Monster | 2 |  | 1 | On Capture: Put 1 new copy of this monster in your dock. |
| Kage, the Dusk Mofu, super rare, Nocthra | Monster | 2 |  | 2 | On Death: Give all enemies on its moon Weaken 1. |

*Café*

| Card | Type | Energy | Power cost | Power | Text or Action |
|---|---|---|---|---|---|
| Horizon's Edge, super rare | Gear | 9 |  | +4 | On Attack: Destroy all enemies there. |
| Thunder Bolt, super rare | Showdown Trick | 5 |  |  | Destroy 1 enemy. |

- **Stealth** is the set's new keyword: while a monster with it is in its dock, the enemy can't target it. Not with Tricks or Actions, and "the strongest enemy" skips it for the next one. Whoever owns it always can (decided by wenish), and so can everyone once it's on a moon. "All enemies" still means all, for nothing is picked. 6 monsters and Shinobi Scarf have it. The rule is `hidden()` in `rules.ts`: new cards that pick an enemy by themselves use `foes()`, not `allOf()`.
- **In the match** a monster in Stealth is a shadow you can see through, the enemy's a little more than your own, with a masked face beside its Power. It steps out of it as it leaves the dock. Pointing at it explains it, and aiming at it anyway says why that doesn't work.

![A match with monsters in Stealth in both docks, and Horizon's Edge clearing a moon](Documentation/ArtDirection/images/century-7-match.webp)

- **Flagships:** one rare per planet costs 9 to 11 energy and 3 Power (Enkai, Tsurumi, Midori, Gasha), nearly a whole late turn. No other monster of the set costs more than 5.
- **Alternate pictures:** each flagship is also a super rare with a model, a painting and a world of its own (`altOf` on the card, made by `alternate()`, so cost, Power and effects are always the same). In a deck both count as one card: at most 2 together (`copiesOf()`). In the collection they're two. Effects are found with `baseOf()`.
- **Horizon's Edge** (super rare Gear, 9 energy, no Power, any deck): +4 Power, and On Attack it destroys all enemies there, before the clash and whatever Shield or Armor they have. Every attack takes the moon. You give up a turn for it, and it's lost with whoever wears it, so the answer is to get rid of them first. Bots don't see what it's for. One taught to equip it and attack at once won 67% of the 360 games in which it played it, and about as many with two copies in its deck as with two Kettle Hounds. With only the strongest enemy destroyed it was no better than any big card.
- **Thunder Bolt** (super rare Showdown Trick, 5 energy, no Power, any deck): destroy 1 enemy, whatever Shield or Armor it has. On a moon it finds anyone, in its dock Stealth protects. It says what it does and does it for a fair price: with two copies a bot won about as often as with two Kettle Hounds (54.7% and 54.0% of 432 games). For 6 or 7 energy it was a little behind them.
- **Mofus** (asked for by wenish: one super rare for exactly 2 energy per planet) are small, round and fluffy, from Japanese "mofu mofu", and the cute side of the super rares. Each does in small what its planet does, costs no Power, and is playable on the first turn. Won with two copies in the deck, bot against bot, 108 games each: Hinoko 62%, Koyuki 55%, Wakaba 61%, Kage 58%, next to 56% for two Kettle Hounds. That's good for its cost but no must, about ±9 of it is chance. Bots never have them.
- **Colors:** Cindra attacks and deals damage. Vitrix steps aside, draws and dazes. Mosshara stands together, with Armor and Boosts. Nocthra weakens, and uses who it lost.
- **Where they come from:** planet boosters, at the same odds as before, and the cashier's single cards. Starter decks stay as they were.
- **Balance**, bot against bot with all seven centuries: Cindra 51%, Vitrix 50%, Mosshara 50%, Nocthra 50% of 940 games per pair of decks. All 40 are between +1.9 (Midori) and -2.3 (Final Bow) in the last run, about ±1.5 of which is chance. Bots hardly ever play Flare Naginata and Bonsai Armor, and don't use Stealth to wait for a better moment, so their numbers say little about those: watch them with real players.

**The 6th century** (asked for by wenish as "Set 5, Spell-Heavy Expansion") is about Tricks: 35 of its 43 cards are Tricks, 22 of them Showdown Tricks. 10 per planet (8 Tricks, 1 monster, 1 Gear; 5 commons, 3 uncommons, 2 rares) and 3 Tricks for the café (2 uncommons, 1 rare). They're cheap, so a turn has room for two or three, and energy kept for the enemy's turn is worth something.

![All 43 cards of the 6th century](Documentation/ArtDirection/images/century-6-cards.webp)

*Cindra*

| Card | Type | Energy | Power cost | Power | Text or Action |
|---|---|---|---|---|---|
| Hot Sauce, common | Trick | 2 | 1 |  | Deal 2 damage to 1 enemy. Encore: 4 instead. |
| Flash Fry, common | Trick | 2 | 1 |  | Deal 1 damage to 1 enemy. Draw 1 card. |
| Fan the Flames, common | Showdown Trick | 2 | 1 |  | Give 1 of your attackers Surge 3. |
| Hot Oil, common | Showdown Trick | 2 | 1 |  | Deal 1 damage to all enemies in this showdown. Encore: 2 instead. |
| Grease Fire, common | Showdown Trick | 2 | 1 |  | Deal 3 damage to 1 attacker. |
| Last Call, uncommon | Trick | 3 | 1 |  | Ready 1 of your monsters. Encore: Give it Surge 2 too. |
| Empty the Tank, uncommon | Showdown Trick | 1 | 2 |  | Use up to 5 of the energy you have left. Deal that much damage to 1 enemy. |
| Sparkler, uncommon | Gear | 2 | 1 | +1 | On Trick: Give this monster Surge 1. Showdown Action, 1 energy + 1 Cindra Power: Double this monster's Surges. |
| Popcorn Golem, rare | Monster | 5 | 2 | 4 | On Trick: Deal 1 damage to the weakest enemy. Showdown Action, 1 energy: Give this monster Surge 1 for each Trick you've played this turn. |
| Grand Finale, rare | Showdown Trick | 3 | 2 |  | Deal 2 damage to the weakest enemy, once for each Trick you've played this turn, up to 5 times. |

*Vitrix*

| Card | Type | Energy | Power cost | Power | Text or Action |
|---|---|---|---|---|---|
| Paper Plane, common | Trick | 2 | 1 |  | Move 1 of your monsters from its moon to the other one. Draw 1 card. |
| Cold Brew, common | Trick | 1 | 1 |  | Draw 1 card. Until your next turn, your next Showdown Trick costs 2 energy less, but at least 1. |
| Brain Freeze, common | Showdown Trick | 3 | 1 |  | Daze 1 enemy in this showdown. |
| Wrong Order, common | Showdown Trick | 1 | 1 |  | Stop the enemy Trick or Action it answers, if that costs 3 energy or less. |
| Note to Self, common | Showdown Trick | 1 | 1 |  | Draw 1 card. Encore: Draw 2 instead. |
| Whiteout, uncommon | Showdown Trick | 4 | 2 |  | Daze all enemies in this showdown. |
| Hourglass, uncommon | Gear | 2 | 1 | +1 | While Worn: Your first Showdown Trick each turn costs 1 energy less, but at least 1. Showdown Action, 2 energy + 1 Vitrix Power: Daze 1 enemy there. |
| Origami Crane, uncommon | Monster | 4 | 1 | 3 | On Reaction: Give all your monsters in that showdown Armor 1. Showdown Action, 1 energy: Send this monster from its moon to your dock. |
| Return to Sender, rare | Showdown Trick | 2 | 2 |  | Turn the enemy Trick it answers from 1 of your monsters onto 1 enemy. |
| Echo Chamber, rare | Trick | 2 | 2 |  | The next other Trick you play this turn happens twice. |

*Mosshara*

| Card | Type | Energy | Power cost | Power | Text or Action |
|---|---|---|---|---|---|
| Walnut Shell, common | Showdown Trick | 1 | 1 |  | Give 1 of your monsters Armor 3. |
| Group Hug, common | Showdown Trick | 2 | 1 |  | Give your monsters on 1 moon Armor 2. |
| Compost, common | Trick | 1 | 1 |  | Flip 1 extra energy card. Draw 1 card. |
| Growth Spurt, common | Trick | 2 | 1 |  | Give 1 of your monsters Boost 1. Encore: Boost 3 instead. |
| Surprise Sprout, common | Showdown Trick | 2 | 1 |  | Put 1 Thornling on 1 moon where you have monsters. |
| Stand Behind Me, uncommon | Showdown Trick | 2 | 1 |  | Give 1 of your monsters on a moon Armor 3. It takes damage before your others there. |
| Potluck, uncommon | Trick | 2 | 1 |  | Draw 1 card for every 2 of your monsters, up to 3. |
| Tea Cozy, uncommon | Gear | 2 | 1 | +1 | While Worn: Has +2 Power while you have 2 energy or more left. Showdown Action, 1 energy: Give this monster Armor 2. |
| Watering Elephant, rare | Monster | 6 | 2 | 5 | On Trick: Give your weakest other monster Boost 1. Showdown Action, 2 energy: Give 1 of your monsters Armor 2. |
| Safety Net, rare | Showdown Trick | 3 | 2 |  | Your monsters on 1 moon go to your dock and heal instead of being destroyed, once each until the end of this turn. |

*Nocthra*

| Card | Type | Energy | Power cost | Power | Text or Action |
|---|---|---|---|---|---|
| Leftovers, common | Trick | 1 | 1 |  | Return the last other Trick you played to your hand, if it costs 3 energy or less. |
| Borrowed Time, common | Showdown Trick | 1 | 1 |  | Give 1 of your monsters Surge 3 and Weaken 2. |
| Stage Fright, common | Showdown Trick | 2 | 1 |  | Give 1 enemy Weaken 1. Encore: Weaken 3 instead. |
| Loan Shark, common | Trick | 1 | 1 |  | Gain 4 energy. |
| Scapegoat, common | Showdown Trick | 1 | 1 |  | Destroy 1 of your monsters. Daze the strongest enemy in this showdown. |
| Return Ticket, uncommon | Showdown Trick | 1 | 1 |  | If 1 of your monsters is destroyed this turn, return it to your hand. |
| Midnight Oil, uncommon | Trick | 2 | 1 |  | Give 1 of your monsters Weaken 1. Draw 3 cards. |
| Witch Hat, uncommon | Gear | 3 | 1 | +1 | On Reaction: Give the strongest enemy there Weaken 1. Action, 1 energy + exhaust: Flip 1 extra energy card. |
| Bookworm, rare | Monster | 5 | 2 | 4 | On Trick: Gain 1 energy. Action, 1 energy + 1 Nocthra Power: Return the last Trick you played to your hand, if it costs 3 energy or less. |
| Shell Game, rare | Showdown Trick | 2 | 2 |  | Until the end of this turn, 1 of your monsters and the strongest enemy trade Power in this showdown. |

*Café*

| Card | Type | Energy | Power cost | Power | Text or Action |
|---|---|---|---|---|---|
| Serving Tray, uncommon | Showdown Trick | 2 |  |  | Give 1 of your monsters Armor 2. Draw 1 card. |
| Fortune Cookie, uncommon | Trick | 1 |  |  | Look at your top 2 cards. Keep 1, the other goes to the bottom. Encore: Draw 1 card too. |
| Revolving Door, rare | Showdown Trick | 3 |  |  | Move 1 of your monsters from your dock into this showdown, or out of it to your dock. |

- **When a Trick can be played:** nothing new was added for it. "Open State" in the request is a Trick, for your own turn outside showdowns; "Reaction Speed" is a Showdown Trick, which works there too, on either player's turn. Every Trick shows which it is in its top right corner: a bright bolt for a Showdown Trick, a quiet clock for the others (`drawTiming` in `theme.ts`). Its explanation says the same in words.
- **In the hand** cards that can't be played are dim, and pointing at one says why first, in red ("Not enough energy", "You aren't attacking"). A Trick that costs less right now shows that number in green over the printed one (`costOf()` in `rules.ts`; everything that needs a card's price has to ask it).
- **Colors:** Cindra deals damage and pushes attackers, more of it for each Trick in a turn. Vitrix dazes, stops and redirects, and makes the next Trick cheaper. Mosshara protects with Armor, grows and brings company. Nocthra uses things twice: Tricks from the discard, losses, and Power borrowed from later. The café's three fit any deck and need no Power.
- **Checked by what they do:** no card changed its color. Close calls: Scapegoat dazes, which is Vitrix's, but pays with a monster of its own, so it's violet. Paper Plane moves without being Ready, which would be red. Potluck draws for having many monsters, so it's green, not blue. Loan Shark's energy is gone by your next turn, while Compost's planet stays: violet and green.
- **Decks it makes possible:** Cindra with many small Tricks (Sparkler, Popcorn Golem, Grand Finale), Vitrix that keeps its energy for the enemy's turn (Hourglass, Cold Brew, Origami Crane), Mosshara that can't be pushed off a moon (Tea Cozy, Group Hug, Safety Net), Nocthra that plays the same Trick again (Bookworm, Leftovers, Loan Shark).
- **Together:** Echo Chamber doubles any Trick, also of another color. Cold Brew and Hourglass add up, down to 1 energy. Shell Game is best with your smallest monster there. Return Ticket on whoever Scapegoat takes brings it back. Fan the Flames on a monster with Sparkler, then its Action, is the biggest single attack.
- **With older cards:** Boba Wisp, Library Kraken and every other On Trick, Star Charts for more Tricks, Dark Roast with Return Ticket. Deny answers all of it, and it's the first set that gives Deny much to do.
- **What keeps it from running away:** Leftovers can't return a Leftovers, both ways to return a Trick stop at 3 energy and cost Power each time, and Bookworm's works once per turn. Costs never fall below 1. Echo Chamber can't double another Echo Chamber, and a doubled Trick counts as one for Encore, On Trick and Grand Finale, which stops at 5. Safety Net saves each monster once.
- **Balance**, bot against bot with all six centuries: Cindra 50%, Vitrix 49.5%, Mosshara 50%, Nocthra 50%. One run of `balance.ts … cards` is off by up to 5 points for a single card, so these are averages of six: all 43 are between +2.9 (Grease Fire) and -3.6 (Note to Self, Midnight Oil), within what older cards do (Seed Bomb +3.7, Star Charts -3.8). Two were changed for it: Borrowed Time has Weaken 2 instead of 1, Midnight Oil costs 2 with Weaken 1 instead of 1 with Weaken 2. Bots hardly ever play Return to Sender, Echo Chamber, Last Call, Loan Shark or Gear with an Action, and don't keep energy for the enemy's turn, so their numbers say little: watch those with real players.
- **Not there yet:** own worlds for the 9 rares, which borrow those of older ones.

**The 5th century** (asked for by wenish) is a small set of travellers, 7 monsters: 3 of the planets and 4 of the café, which fit any deck.

| Card | Planet | Energy | Power cost | Power | Text or Action |
|---|---|---|---|---|---|
| Crystal Drone, common | Cindra | 3 | 1 | 3 | On Death: Deal 2 damage to the weakest enemy. |
| Cosmic Slime, common | Vitrix | 3 | 1 | 2 | On Death: Draw 1 card. |
| Nebula Drone, uncommon | Vitrix | 4 | 1 | 3 | Warp. Action, exhaust: Deal 1 damage to 1 enemy on a moon. |
| Void Scout, uncommon | Café | 3 |  | 2 | Drift. On Play: Look at your top 2 cards. Keep 1, the other goes to the bottom. |
| Tea Turret, uncommon | Café | 4 |  | 3 | Showdown Action, 2 energy: Deal 1 damage to 1 enemy there. |
| Astral Wraith, rare | Café | 6 |  | 4 | Warp. On Attack: Weaken 1 for the strongest enemy there. |
| Astro Golem, rare | Café | 8 |  | 6 | Shell 2. Action, 2 energy: Give this monster Shield. |

**The 4th century** (asked for by wenish as the third set) adds 42 cards: 10 per planet (5 commons, 3 uncommons, 2 rares) and 2 for the café, an uncommon and a rare. Dose of Insanity (see "Café cards") came to it later. Every monster and Gear has an Action.

*Cindra*

| Card | Type | Energy | Power cost | Power | Text or Action |
|---|---|---|---|---|---|
| Lighter Gecko, common | Monster | 2 | 1 | 2 | Action, 1 energy: Deal 1 damage to 1 enemy. |
| Bellows Wombat, common | Monster | 4 | 1 | 3 | Showdown Action, 2 energy: Give this monster Surge 2. |
| Mortar Crab, common | Monster | 3 | 1 | 3 | Showdown Action, sacrifice itself: Deal 4 damage to 1 enemy. |
| Candelabra Goat, common | Monster | 4 | 1 | 4 | Action, 1 Cindra Power: Ready this monster. |
| Pepper Grinder, common | Gear | 2 | 1 | +1 | Showdown Action, 2 energy: Deal 1 damage to all enemies there. |
| Ember Archer, uncommon | Monster | 4 | 2 | 4 | Action, exhaust: Deal 2 damage to 1 enemy on a moon. |
| Campfire Bison, uncommon | Monster | 6 | 2 | 5 | Showdown Action, 3 energy: Give all your monsters Surge 1. |
| Double Shot, uncommon | Showdown Trick | 1 | 1 |  | Give 1 of your monsters Surge 2. It can use its Action again this turn. |
| Magma Hydra, rare | Monster | 7 | 2 | 6 | Action, 1 energy + 1 Cindra Power: Deal 2 damage to 1 enemy. Works 3 times each turn. |
| Comet Skillet, rare | Gear | 3 | 2 | +2 | Showdown Action, 3 energy + 1 Cindra Power: Deal damage equal to this monster's Power to 1 enemy there. |

*Vitrix*

| Card | Type | Energy | Power cost | Power | Text or Action |
|---|---|---|---|---|---|
| Star Gondolier, common | Monster | 3 | 1 | 3 | Action, 2 energy: Move 1 of your monsters from its moon to the other one. |
| Walrus Warden, common | Monster | 5 | 1 | 4 | Showdown Action, 2 energy: Give 1 of your other monsters Shield. |
| Sonar Orca, common | Monster | 4 | 1 | 3 | Action, 1 energy + exhaust: Look at your top 2 cards. Keep 1, the other goes to the bottom. |
| Propeller Puffin, common | Monster | 4 | 1 | 4 | Action, 2 energy + exhaust: Send 1 enemy with 3 Power or less from its moon to its dock. |
| Ice Skates, common | Gear | 2 | 1 | +1 | Action, 2 energy: Send this monster from its moon to your dock and Ready it. |
| Beacon Hermit, uncommon | Monster | 5 | 2 | 4 | Showdown Action, 2 energy + 1 Vitrix Power: Send 1 enemy there to its dock. |
| Force Umbrella, uncommon | Gear | 3 | 1 | +1 | Shield. Showdown Action, 1 Vitrix Power: Give this monster Shield. |
| Blueprints, uncommon | Trick | 2 | 1 |  | Draw 1 card for each of your monsters with an Action, up to 3. |
| Chronarch, rare | Monster | 6 | 2 | 5 | Action, 1 Vitrix Power + exhaust: Ready all your other monsters. |
| Echo Narwhal, rare | Monster | 6 | 2 | 6 | Showdown Action, 2 energy + 1 Vitrix Power: Stop the enemy Trick or Action it answers. |

*Mosshara*

| Card | Type | Energy | Power cost | Power | Text or Action |
|---|---|---|---|---|---|
| Teacup Wren, common | Monster | 2 | 1 | 2 | Action, 1 energy + exhaust: Give 1 of your other monsters Boost 1. |
| Hot Spring Capybara, common | Monster | 4 | 1 | 3 | Showdown Action, 2 energy: Heal 1 of your monsters and give it Boost 1. |
| Cabbage Rabbit, common | Monster | 4 | 1 | 3 | Action, 3 energy: Put 1 Thornling in your dock. |
| Gardener Goose, common | Monster | 3 | 1 | 3 | Action, 1 Mosshara Power: Give your other monsters on its moon Boost 1. |
| Flower Pot, common | Gear | 1 | 1 | +1 | Action, 1 energy + exhaust: Give this monster Boost 2. |
| Walking Hive, uncommon | Monster | 5 | 2 | 4 | Showdown Action, 3 energy: Put 1 Thornling on this monster's moon. |
| Haystack Yak, uncommon | Monster | 6 | 2 | 5 | Grow 2. Showdown Action, 2 energy: Give this monster Surge 1 for each of your other monsters. |
| Harvest Feast, uncommon | Trick | 3 | 2 |  | Give Boost 2 to all your monsters with an Action. |
| Terrarium Sage, rare | Monster | 7 | 2 | 5 | Action, 2 energy + 1 Mosshara Power + exhaust: Put a new copy of 1 of your other monsters in your dock. |
| Golden Acorn, rare | Gear | 2 | 2 | +1 | Action, 2 energy + 1 Mosshara Power: Double this monster's Boosts. |

*Nocthra*

| Card | Type | Energy | Power cost | Power | Text or Action |
|---|---|---|---|---|---|
| Candle Rat, common | Monster | 2 | 1 | 2 | Action, sacrifice another: Draw 1 card. |
| Pawnshop Possum, common | Monster | 3 | 1 | 3 | Action, 1 Nocthra Power: Gain 3 energy. |
| Jinx Raven, common | Monster | 4 | 1 | 3 | Action, 1 energy + exhaust: Give 1 enemy Weaken 1. |
| Gravedigger Gopher, common | Monster | 4 | 1 | 3 | Action, 2 energy + exhaust: Return the last monster you lost to your hand. |
| Leech Lantern, common | Gear | 2 | 1 | +1 | Showdown Action, 2 energy: Give the strongest enemy there Weaken 1 and this monster Boost 1. |
| Pillow Sheep, uncommon | Monster | 5 | 2 | 5 | Action, 2 energy + exhaust: Pin 1 enemy. |
| Count Vole, uncommon | Monster | 5 | 2 | 4 | Action, 1 energy + sacrifice another: Give this monster Boosts equal to the other one's Power. |
| Moonlight Séance, uncommon | Trick | 4 | 2 |  | Put the last monster you lost into your dock and Ready it. |
| Magpie Baron, rare | Monster | 6 | 2 | 5 | Action, 3 energy + 2 Nocthra Power: Trade this monster for 1 enemy. Both go to their new owner's dock. |
| Eclipse Mask, rare | Gear | 3 | 2 | +2 | Showdown Action, sacrifice another: Give all enemies there Weaken 2. |

*Café*

| Card | Type | Energy | Power cost | Power | Text or Action |
|---|---|---|---|---|---|
| Travel Mug, uncommon | Gear | 3 |  | +1 | Action, 2 energy + exhaust: Draw 1 card. |
| Red Panda Ronin, rare | Monster | 7 |  | 5 | Action, 2 energy + exhaust: Ready 1 of your other monsters. It can use its Action again this turn. |

- **Colors:** Cindra pays for damage and one big turn, Vitrix for where monsters are and for Shields and answers, Mosshara for growth that takes several turns, Nocthra with its planets and its own monsters. The café's two go with anything and need no Power.
- **Checked by what they do:** no card changed its color. Mortar Crab sacrifices, but only itself and for damage, so it's red. Candelabra Goat gets Ready to attack, not to reposition. Pawnshop Possum makes energy, but out of a planet, so it's violet.
- **Together:** Exhaust Actions cost nothing extra for whoever stays on a moon. Red Panda Ronin and Double Shot let an Action work twice, Chronarch readies everyone who was exhausted. Teacup Wren and Flower Pot make the Boosts that Golden Acorn doubles. Harvest Feast and Blueprints count Actions, from Gear too.
- **With older cards:** On Recycle monsters (Drill Mole, Quill Hedgehog, Scarecrow Keeper) feed on Actions that cost Power. Thornlings and Shadelings are what Count Vole, Candle Rat and Eclipse Mask eat, with Umbra Cat and Midnight Empress watching. Terrarium Sage copies a Mushroom Queen.
- **Balance**, bot against bot with all four centuries: Cindra 51%, Vitrix 49%, Mosshara 49%, Nocthra 51%, the first player wins 56%, 9 rounds. All 42 are within 3.3 points per copy: best Mortar Crab, Double Shot (+2.4) and Moonlight Séance (+2.2), weakest Harvest Feast (-3.2) and Gravedigger Gopher (-2.8). Bots rarely play Gear with an Action, so those numbers say little.
- **Not there yet:** flavor text, which no card supports, and own worlds for the 9 rares, which borrow those of older ones.

**The 3rd century** (asked for by wenish) adds 10 more to each planet, 5 commons, 3 uncommons and 2 rares, and all of them have a Power cost. They're stronger for the energy they show, and pay for it with planets. No monster is plain.

*Cindra: attack and destruction. Damage from every side, and bigger turns for each Power card played.*

| Card | Type | Energy | Cindra Power | Power stat | Text |
|---|---|---|---|---|---|
| Fuse Weasel, common | Monster | 3 | 1 | 3 | On Attack: Deal 2 damage to the weakest enemy there. |
| Drill Mole, common | Monster | 4 | 1 | 4 | On Recycle: Give this monster Surge 2. |
| Lava Lynx, common | Monster | 6 | 1 | 4 | Ambush. On Kill: Give this monster Boost 2. |
| Pocket Meteor, common | Showdown Trick | 5 | 1 |  | Deal 4 damage to 1 enemy. |
| Flashover, common | Showdown Trick | 4 | 1 |  | Give your monsters on 1 moon Surge 2. |
| Salsa Hyena, uncommon | Monster | 2 | 2 | 4 | On Recycle: Deal 2 damage to the weakest enemy. |
| Backdraft, uncommon | Showdown Trick | 2 | 2 |  | Deal 4 damage to all monsters on 1 moon, yours too. |
| Siege Salamander, uncommon | Monster | 6 | 2 | 7 | On Capture: Deal 3 damage to all enemies on the other moon. |
| Nova Wyvern, rare | Monster | 8 | 3 | 7 | Ambush. On Attack: Deal 2 damage to all enemies there. |
| Chain Reaction, rare | Trick | 5 | 3 |  | Deal 4 damage to 1 enemy. If that destroys it, repeat this on the strongest one left. |

**Deathskull in Space Wood** (super rare Monster, 6 energy + 2 Cindra Power, Power 5, an extra 3rd century card; asked for by wenish): Ambush. On Play: Deal 1 damage to all enemies, in the dock too, and Surge 1 for this monster for each of them. The fuller their table, the harder it hits, at once, and on an empty one it can still take a moon right away. Two copies win about as much as two Nova Wyverns or Comet Phoenixes, bot against bot. Bots never have it.

**Deny** (super rare Showdown Trick, 1 energy + 3 Mosshara Power, an extra 4th century card; asked for by M4rkusch): If your opponent played a Showdown Trick this turn, destroy 1 enemy. Any enemy, in the dock too, whatever Shield it has.
- It counts from the moment they play the Trick, so Deny can answer it on the chain, and until the turn ends, also outside the showdown. Actions don't count. An enemy's Deny does, so it can be denied back.
- It doesn't stop their Trick, but one aimed at the destroyed monster loses its target.
- One energy is cheap, three planets aren't. Bots never have it.
- In M4rkusch's words a Combat Spell is a Showdown Trick, a unit a monster and the 3 Moons are 3 Mosshara Power, shown as three moons in its picture. Its joke, the `flavor` of a card, stands under the explanations beside the enlarged card.

*Vitrix: position and answers. Warp, whole moons sent home, and the first counterspell.*

| Card | Type | Energy | Vitrix Power | Power stat | Text |
|---|---|---|---|---|---|
| Snapshot Minnow, common | Monster | 3 | 1 | 3 | Warp. |
| Prism Turtle, common | Monster | 4 | 1 | 3 | On Recycle: Give this monster Shield. |
| Saucer Squid, common | Monster | 5 | 1 | 5 | On Play: Send the weakest enemy on a moon to its dock. |
| Rain Check, common | Showdown Trick | 3 | 1 |  | Send all attackers in this showdown to their dock. |
| Star Charts, common | Trick | 1 | 1 |  | Draw 2 cards. |
| Portal Belt, uncommon | Gear | 4 | 1 | +2 | Gives +2 Power and Warp. |
| Umbrella Ray, uncommon | Monster | 5 | 2 | 4 | On Attack: Give all your monsters there Shield. |
| High Tide, uncommon | Trick | 2 | 1 |  | Send all enemies on 1 moon to their dock. |
| Gravity Manta, rare | Monster | 6 | 3 | 6 | Warp. On Attack: Send the strongest enemy there to its dock and Pin it. |
| Null Signal, rare | Showdown Trick | 1 | 1 |  | Stop the enemy Trick it answers and put that card in your hand. |

*Mosshara: spread and grow. Thornlings on the moons themselves, and copies.*

| Card | Type | Energy | Mosshara Power | Power stat | Text |
|---|---|---|---|---|---|
| Honeydipper Bee, common | Monster | 3 | 1 | 3 | On Move: Give your strongest other monster Boost 1. |
| Turnip Badger, common | Monster | 5 | 1 | 4 | On Capture: Put 1 Thornling in your dock. |
| Topiary Ram, common | Monster | 6 | 1 | 4 | Grow 2, Formation 2. |
| Regrowth, common | Showdown Trick | 2 | 1 |  | Heal your monsters on 1 moon and give them Boost 1. |
| Garden Path, common | Trick | 2 | 1 |  | Put 1 Thornling on each moon where you have monsters. |
| Scarecrow Keeper, uncommon | Monster | 4 | 2 | 4 | On Recycle: Put 1 Thornling in your dock. |
| Flower Crown, uncommon | Gear | 1 | 1 | +1 | Gives +1 Power and Formation 3. |
| Lantern Elk, uncommon | Monster | 6 | 2 | 5 | Start of Turn: Give all your monsters on moons Boost 1. |
| Grandmother Oak, rare | Monster | 7 | 2 | 5 | On Play: Put a new copy of your strongest other monster in your dock. |
| Overbloom, rare | Trick | 2 | 3 |  | Double the Power of 1 of your monsters for as long as it lives. |

*Nocthra: bargains. Losses turn into Shadelings, damage, energy and Weaken.*

| Card | Type | Energy | Nocthra Power | Power stat | Text |
|---|---|---|---|---|---|
| Inkwell Slime, common | Monster | 3 | 1 | 2 | On Death: Put 1 Shadeling in your dock. |
| Quill Hedgehog, common | Monster | 5 | 1 | 4 | On Recycle: Give the strongest enemy Weaken 1. |
| Dusk Jackal, common | Monster | 5 | 1 | 4 | Shell 2. On Kill: Draw 1 card. |
| Dark Bargain, common | Showdown Trick | 1 | 1 |  | Destroy 1 of your monsters. Deal its Power as damage to the strongest enemy. |
| Creeping Dark, common | Showdown Trick | 4 | 2 |  | Give all enemies on 1 moon Weaken 2. |
| Puppet Spider, uncommon | Monster | 8 | 2 | 4 | On Play: Take the weakest enemy into your dock. |
| Eclipse Pact, uncommon | Trick | 1 | 1 |  | Destroy 1 of your monsters. Gain energy equal to its Power. |
| Chandelier Moose, uncommon | Monster | 5 | 2 | 5 | On Loss: Give the strongest enemy Weaken 2. |
| Midnight Empress, rare | Monster | 7 | 2 | 6 | On Loss: Put 1 Shadeling in your dock. |
| Total Eclipse, rare | Trick | 5 | 3 |  | Destroy all monsters but the strongest one of each player. |

- **Build around it:** On Recycle rewards a deck full of Power costs (Drill Mole, Salsa Hyena, Prism Turtle, Scarecrow Keeper, Quill Hedgehog).
- **With older cards:** Midnight Empress and Inkwell Slime feed Dark Roast and Umbra Cat. Eclipse Pact and Grill Boar give back energy after planets were destroyed, and Moonbloom flips new ones. Garden Path fills moons for Hedgehog Marshal, Honeydipper Bee likes Drift Fins, Backdraft prepares Last Bite, and Overbloom doubles a Great Grove Bear.
- **Colors checked by what a card does:** no card had to change its color. Eclipse Pact makes energy, but out of a sacrifice, so it's violet and not green. Puppet Spider moves an enemy, but keeps it, so it isn't blue.
- **Balance** with energy decks, bot against bot with all three centuries: Cindra 52%, Vitrix 48%, Mosshara 49%, Nocthra 51%, 9 rounds, the first player wins 54%. Starter decks: 46% (Nocthra) to 53% (Mosshara). Most cards are within 2 points per copy; the weakest are Star Charts (-5) and Great Grove Bear (-4), which bots play badly.

**The 2nd century** (asked for by wenish) adds 10 cards to each planet: 5 commons, 3 uncommons and 2 rares. They come from boosters or as single cards; starter decks stay as they were.

*Cindra, red: attack.* Surge makes its monsters strong only on the turn that counts, damage opens the way, and On Kill keeps a won clash going.

| Card | Type | Cost | Power | Text |
|---|---|---|---|---|
| Matchbox Mimic, common | Monster | 3 | 1 | On Attack: Surge 2 for itself |
| Kaboom Toad, common | Monster | 4 | 2 | On Death: 2 damage to the strongest enemy on its moon |
| Grill Boar, common | Monster | 5 | 4 | On Kill: 3 energy |
| Overheat, common | Showdown Trick | 4 | | Surge 3 for 1 of yours |
| Ember Rain, common | Showdown Trick | 3 | | 1 damage to all enemies, in the dock too |
| Pepper Rooster, uncommon | Monster | 5 | 3 | On Attack: Surge 1 for all of yours |
| Last Bite, uncommon | Showdown Trick | 4 | | Destroy 1 damaged enemy |
| Caldera Bull, uncommon | Monster | 8 | 6 | On Kill: 3 damage to the strongest enemy in their dock |
| Comet Phoenix, rare | Monster | 8 + 1 | 5 | Ambush. On Death: back to your hand |
| Solar Rhino, rare | Monster | 7 + 1 | 6 | On Kill: Ready all of yours |

*Vitrix, blue: control.* Shields win time, On Trick rewards a deck full of Tricks, and monsters end up where they shouldn't be.

| Card | Type | Cost | Power | Text |
|---|---|---|---|---|
| Lightbulb Shrimp, common | Monster | 2 | 1 | On Trick: Boost 1 for itself |
| Snow Globe Seal, common | Monster | 4 | 2 | Shield |
| Telescope Heron, common | Monster | 4 | 3 | On Play: keep 1 of your top 2 cards |
| Slipstream, common | Showdown Trick | 2 | | Send 1 of yours to your dock and Ready it |
| Bubble Wrap, common | Showdown Trick | 2 | | Shield for 1 of yours, draw 1 |
| Bubble Helmet, uncommon | Gear | 3 | +1 | Shield |
| Absolute Zero, uncommon | Trick | 7 | | Pin all enemies in their dock |
| Faucet Eel, uncommon | Monster | 8 | 4 | On Attack: the weakest enemy there goes to its dock |
| Orbit Swap, rare | Trick | 3 + 1 | | Swap the monsters of both moons |
| Library Kraken, rare | Monster | 6 + 1 | 5 | On Trick: draw 1 |

*Mosshara, green: grow wide.* It fills the table with Thornlings, and Formation, the Marshal, Garden Party and the Bear turn numbers into Power.

| Card | Type | Cost | Power | Text |
|---|---|---|---|---|
| Clover Cub, common | Monster | 2 | 1 | Formation 2 |
| Blossom Slug, common | Monster | 4 | 2 | On Death: Boost 2 for your strongest |
| Acorn Squirrel, common | Monster | 5 | 2 | On Play: 1 Thornling in your dock |
| Sprinkler Axolotl, common | Monster | 6 | 3 | End of Turn: Boost 1 for your weakest other one |
| Garden Party, common | Trick | 4 | | Boost 1 for all of yours |
| Seed Bomb, uncommon | Trick | 5 | | 2 Thornlings in your dock |
| Solar Ladybug, uncommon | Monster | 4 | 2 | Start of Turn: 2 energy |
| Hedgehog Marshal, uncommon | Monster | 5 | 4 | On a Moon: +1 Power for your others there |
| Mushroom Queen, rare | Monster | 8 + 1 | 4 | End of Turn: 1 Thornling in your dock |
| Great Grove Bear, rare | Monster | 8 + 1 | 4 | On a Moon: +1 Power for each other monster you have, anywhere |

*Nocthra, violet: trade.* Its own losses pay in cards, energy and Power, and Weaken makes enemies small enough to take.

| Card | Type | Cost | Power | Text |
|---|---|---|---|---|
| Lampshade Moth, common | Monster | 3 | 1 | On Death: Weaken 2 for the strongest enemy |
| Umbra Cat, common | Monster | 3 | 2 | On Loss: Boost 1 for itself |
| Juicebox Bat, common | Monster | 5 | 3 | On Attack: Weaken 1 for all enemies there |
| Dark Roast, common | Trick | 2 | | Destroy 1 of yours, draw 2 |
| Dim the Lights, common | Showdown Trick | 4 | | Weaken 2 for 1 enemy |
| Night Echo, uncommon | Trick | 2 | | The last monster you lost returns to your hand |
| Abyss Angler, uncommon | Monster | 5 | 5 | On Play: destroy your weakest other monster |
| Trashcan Raccoon, uncommon | Monster | 4 | 3 | On Loss: 2 energy |
| Moonlit Invitation, rare | Trick | 9 + 1 | | Take 1 enemy with 4 Power or less, as shown now, into your dock |
| Nebula Ferryman, rare | Monster | 8 + 1 | 5 | On Play: the last monster you lost returns to your dock |

- **Across planets:** Dark Roast sets off every On Death (Kaboom Toad, Blossom Slug, Comet Phoenix), Drift Fins make Faucet Eel attack more, Shields save a Hedgehog Marshal, and any cheap Tricks feed Library Kraken.
- **Colors checked by what a card does:** the Phoenix comes back like a violet card, but it's an Ambush attacker, so it's red. Pinning is violet's, but a whole dock standing still is control, so Absolute Zero is blue. Energy comes from kills in red, over time in green and from losses in violet.
- **"Strongest" and "weakest"** go by Power, ties by who arrived first (last for the weakest). Thornlings stop at 8 monsters in a dock. Monsters put into a dock have their keywords, but no On Play. "The last monster you lost" is one card, seen by hovering Night Echo or Nebula Ferryman; a Phoenix isn't lost.

**Keywords** (asked for by wenish): a mechanic that several cards share has one name and one definition, in `KEYWORDS` (`src/shared/cards.ts`). Cards show only the name, monsters as a label and texts in color. Hovering or holding a card explains it, and **Keywords** in the deck browser lists them all, with the triggers and an example card for each.

| Keyword | Means | On |
|---|---|---|
| Ambush (was Rush) | Can move and attack on the turn it's played | Chili Fox, Kiln Drake, Rocket Kettle |
| Drift | One more move each turn | Glider Ray, Tempest Leviathan, Drift Fins |
| Warp | Can move from one moon straight to the other | Snapshot Minnow, Gravity Manta, Portal Belt |
| Grow X | +1 Power at the start of each of your turns, up to +X | Flowerpot Snail, Canopy Titan, Vine Mantle |
| Shell X | +X Power on a moon during the enemy's turn | Moon Crab, Eclipse Tortoise, Obsidian Shell |
| Formation X | +X Power while another of yours is on the same moon | Clover Cub |
| Shield | Blocks the next damage, all of it, then it's used up; no help against Destroy or Weaken | Snow Globe Seal, Bubble Helmet, Bubble Wrap |
| Stealth | The enemy can't target it while it's in its dock, its owner can | Ninja Kitten, Astral Kitsune, Shinobi Scarf |
| Boost X | +X Power for as long as the monster lives; adds up | Fern Stag, Rich Soil |
| Surge X | +X Power until the end of the turn; adds up | Matchbox Mimic, Overheat |
| Weaken X | -X Power for as long as the monster lives; without Power left it's destroyed | Juicebox Bat, Dim the Lights |
| Armor X | Takes the next X damage in the monster's place and is used up by it; adds up, stays until then; no help against Destroy or Weaken | Walnut Shell, Origami Crane |
| Daze | Deals no damage in clashes until the end of this turn; still takes it | Brain Freeze, Whiteout |
| Encore | What follows happens if you've played another Trick this turn, before this one or after it on the chain | Hot Sauce, Note to Self |
| Pin | Can't move until its owner's next turn is over | Hush |
| Ready | Can move again this turn; doesn't undo Pin | Second Wind |
| Action | Click the monster, or who wears the Gear, to pay the price and use it, once per turn | Lighter Gecko, Travel Mug |
| Exhaust | Part of a price: can't move any more this turn | Ember Archer |
| Sacrifice | Part of a price: the monster is destroyed first | Candle Rat |

- Ambush, Drift, Warp, Grow, Shell, Formation, Shield and Stealth are abilities: a monster has them itself or from its Gear. The same one twice doesn't add up, the higher number counts.
- A new keyword needs a mechanic that at least two cards share, or will. One card's own effect stays text.
- From wenish's list, for when a card needs them: Guard, Rally, Overrun, Cloak, Anchor, Salvage X. Use those names and meanings.

**Triggers** (asked for by wenish): every other effect is written as **when: what**, and the *when* is always one of the names in `TRIGGERS` (`src/shared/cards.ts`). The card prints it in lamp color before the effect, hovering a card explains it, and its name (or the keyword's) floats over a monster when it fires.

| Trigger | Fires | Used by |
|---|---|---|
| On Play | once, as the card is played | every Trick, Cinder Chick, Espresso Cat, Kettle Hound; Ambush works then too |
| Start of Turn | start of its owner's turn | Grow |
| On Move | each time its owner moves it, to a moon or back to the dock; being sent away by a Trick doesn't count | Space Unicorn: draw 1 card |
| On Attack | as it moves onto a moon with enemies, before anyone can respond | Oven Golem: 2 damage to the enemy that arrived first. Croissant Ram: Surge 2 |
| On Capture | it's on a moon as its owner captures it | Storm Jelly: draw 1 card. Fern Stag: Boost 1 |
| On Trick | each time its owner plays a Trick, before that does anything | Boba Wisp, Lightbulb Shrimp, Library Kraken |
| On Reaction | each time its owner plays a Trick in a showdown, on either player's turn, before that does anything | Origami Crane, Witch Hat |
| On Recycle | each time its owner pays Power for another card or its Action, before that does anything | Drill Mole, Salsa Hyena, Prism Turtle, Scarecrow Keeper, Quill Hedgehog |
| On Kill | it's still standing after a clash that destroyed an enemy, once per clash, on either turn | Grill Boar, Caldera Bull, Solar Rhino |
| On Death | it's destroyed or its Power is used up, on either turn | Night Owl: draw 1 card. Thornling, Shadeling, Torte Colossus |
| On Loss | another of its owner's monsters is destroyed | Umbra Cat, Trashcan Raccoon |
| End of Turn | end of its owner's turn, after captures | Sprinkler Axolotl, Mushroom Queen |
| On a Moon | lasting: while it stands on one | Hedgehog Marshal, Great Grove Bear |
| While Worn | lasting: on the monster wearing it | every Gear |

New ones follow the same pattern, like On Damage.

Effect wording: start with a verb (Deal, Destroy, Draw, Give, Pin, Ready, Send, Flip, Put, Return, Take, Swap, Gain), say how many as a digit ("Deal 3 damage to 1 enemy."), and use "all" for everyone. New cards reuse these keywords, triggers and words. A card without a keyword or an effect fails a test.

**Café cards** belong to no planet and go with every deck, on top of the two planet colors:
- **The café's own monsters** (common): everyone has two of each from the start and no booster holds them. They have no color, so they share: small gifts to whoever is with them, which go with any deck.
  - Espresso Cat (cost 4, Power 3): On Play: Surge 2 for your strongest other monster.
  - Kettle Hound (5, 4): On Play: Boost 1 for your weakest other monster.
  - Croissant Ram (8, 6): On Attack: Surge 2 for itself.
  - Torte Colossus (9, 7): On Death: Boost 1 for all of yours, a slice for everyone.
- **Stacked Coffee** (rare Trick, cost 1, the lowest cost there is; asked for by wenish): look at the top 3 cards of your deck, keep 1, the others go to the bottom. Only you see them. Nothing else can be done until you pick; if time runs out you keep the top one.
- **Dark Space Lotus** (super rare Trick, cost 2; asked for by wenish as "flips 1 moon", built as energy cards, because they are what flips in this game): flip 2 extra energy cards. Their energy comes from your next turn on, unlike Moonbloom's. Bots never have it.
- **Horizon's Edge** (super rare Gear, cost 9) and **Thunder Bolt** (super rare Showdown Trick, cost 5), both 7th century and asked for by wenish: see there. Bots never have them.
- **Dose of Insanity** (super rare Showdown Trick, cost 3, 4th century; asked for by endel): Surge 4 and Weaken 1 for 1 of your monsters, Ready it, draw 1 card. One wild turn and a hangover: a monster with 1 Power doesn't survive it. It lets a monster attack on the turn it's played, or again after a won clash, and replaces itself, so it's never a dead card in any deck. Bots never have it.

The full decks of bots and balance runs are 25 random cards of two planets and Stacked Coffee, never super rares, at most two copies of each, on a curve of costs and with up to 6 Tricks and Gear where possible (`buildDeck`).

Also in: bot, rematch button (the other player starts) and a 3-second finisher. Target match length is under 10 minutes; balance simulations use 1v1 (`pnpm exec tsx scripts/balance.ts`, with `<games> <card id> [cost]` for what one card is worth, and with `<games> cards` for all of them).

**Deathskull in Space Wood's entrance** (asked for by wenish as "super special"): for 3 seconds the table turns red, bare trees grow around it, and a great skull rises before a dying sun. It roars, and a swarm of 42 skulls pours out of its mouth, circles the table and dives at every enemy. Damage, numbers and deaths show as the swarm lands, about 1.5 to 2 seconds in; the server doesn't wait for it, and both players can go on. The rest of the swarm flies into the monster itself, which five small skulls keep circling. It's in `src/client/swarm.ts`.

**Deny resolving** (asked for by M4rkusch): a barrier of emerald hexagons goes up before the enemy, three spells break on it, it shatters, and a bolt jumps from it to the monster, which turns to light from the top down. The damage shows as the bolt lands, 0.74 seconds in. It's in `src/client/denial.ts`.

**Horizon's Edge striking** (asked for by wenish): a black hole opens behind the enemies there and pulls the light out of the air, a cut goes through them all, splitting into colors, and the hole falls in on itself. The damage shows as the cut goes through, half a second in. It's in `src/client/severing.ts`.

**Thunder Bolt striking** (asked for by wenish as "a super anime like thunder strike"): the table goes dark, and light from everywhere runs together on the enemy. For a moment only one point of light is left. Then lightning as wide as the monster comes down in two drawn frames, black on light and light on black, with lines rushing in from the edges of the screen. It strikes twice more, waves run out over the table and the ground stays cracked and glowing. The damage shows as it lands, 0.8 seconds in. With reduced motion there are no flashes and only one strike. It's one shader on one square, in `src/client/thunder.ts`.

![Thunder Bolt lands](Documentation/ArtDirection/images/century-7-thunder.webp)

**Every Trick and Gear** (asked for by wenish) has an effect on the table as it takes effect, made of what its planet is made of: flames, ice, leaves or stars. The rarer the card, the more there is to see:
- **Common:** one short gesture of about half a second that shows what the card does, as a shot, rain, plates closing or arrows going up.
- **Uncommon:** two beats. The planet's sign draws itself on the table, the thing on the card appears, and the gesture follows, larger and with a small shake.
- **Rare:** a small scene of its own. Total Eclipse hangs a black sun over a dark table, Shell Game shuffles three barrels, Grand Finale fires rockets from your side.
- **Super rare:** about two seconds that light up the whole table. Dark Space Lotus opens on a golden mandala, Dose of Insanity turns the table into a spiral, and Horizon's Edge falls from the sky.
- **Gear** comes down, clicks on and turns into light. The rare ones flare up again when their wearer attacks.
- Showdown Tricks show theirs as they leave the chain, not when they're played, and those that fizzle show nothing. The effects never hold up the game or cover its numbers. For people whose system asks for less motion they are only a sign of light that comes and goes.

![Rare Tricks and Gear take effect](Documentation/ArtDirection/images/spells.webp)

**What's in the enemy's hand** (asked for by wenish): their cards hang from the top of the screen beside their name, as a fan of backs with the number on it. Cards they draw fly in from their deck, and cards they play fly out to the table. Spectators see it for who's on top.

**The play log** (asked for by wenish) is a small list at the right with what was played in this match, the latest on top: a round look at the card and its name, in the color of who played it. A card before the name is a card played, an arrow an Action, and a name that's crossed out lost its target. Point at one, or tap it, to read the card, with who played it, in which round and on whom. It's in the room's state (`plays`), so it's still there after a reload and for spectators.

**Damage feedback** (asked for by endel), all on the client and stronger for bigger hits:
- In a clash both sides lean back, dash and touch as the damage lands. A short hit stop holds that moment.
- Whoever is hit flashes white, is knocked back and trembles, with sparks and a ring of light. Its Power number, the moon and its label, the monsters around it, the café mugs and the camera shake along.
- Damage numbers pop, larger for more damage and lamp-colored when they destroy. A destroyed monster swells and flickers for a moment, then bursts in its planet's color.
- Then the clash's winners hop and a banner says who won. Shaking is much weaker for people whose system asks for less motion.

## Later, in order
1. ELO, shown with each guest's name in the café. Bot games don't change it.
2. More super rares: something to collect once everything else is complete. The flagships' second pictures were the first that are only cosmetic.
3. Team tables, 2v2 to 4v4, with teams acting together.

## Interface rules
Asked for by wenish:
- Every screen has one clear primary action: the filled lamp-colored button (Play or what's next to you in the café, Buy, End turn or Pass, Rematch, Done). Everything else is a quiet outlined button.
- Rules live in tooltips (hover a planet, the score, energy, End turn or "?"). With a finger they show while you hold it, and a tap on the score, energy or "?" leaves them open until the next tap. On screen there's at most one short line saying what to do next.
- Yours is always teal and at the bottom, theirs always pink and at the top. A lamp-colored base means "you can move this".
- On cards, the energy cost is top left with a colored planet under it for each Power it costs, and Power top right (on Gear, the Power it adds; on Tricks, a bolt or a clock for when they can be played), so both show in the hand. The set's symbol is at the bottom left.
- When something isn't allowed, say why in a few words.

## Art direction

**Style:** Neon Cosmic Fantasy: a painted world in deep space, with dark carved stone, wild creatures and neon that is always a light source. Creatures are cut into broad flat planes with crisp edges and look painted; the mesh itself never shows. `Documentation/ArtDirection/` says how all of it is made; start with its README before making or changing art.

**Palette:** two thirds dark: void `#11111F`, deep space `#211B35`, plum `#392444`; a quarter in between: nebula `#71365E` and the creatures; a tenth neon: pink `#FF4FAD`, cyan `#40E5D0`, violet `#A66BFF`, amber `#FFB45E`. Text `#F6EFFF`, in Alegreya Sans. Planets: `#FF5A3C`, `#4DA3FF`, `#5FD068`, `#9B6BFF`.

**Shape and scale:** Table 4 × 2.6 units, moons 0.6 wide, cards 0.36 × 0.5. Monsters stand 0.3 to 0.6 tall by cost, each with one clear silhouette. They may be wild, funny, cute or cool science fiction, as long as they fit this world (asked for by wenish). No brows, lids or hoods added to look angry. Nothing floats around them (asked for by wenish): rings, bubbles and sparks there always mean something in the game. Power floats above them in large digits.

**Café floor:** guests stand about 1 unit tall, with big heads, hoodies and one clear hat. 40° down, following your guest, with a teal ring under it. What you can use gets a lamp-colored ring.

**Light and camera (match):** A cool lamp overhead, pink light from the left and cyan from the right on every edge. The table is an arena of hewn stones with straight, uneven edges, painted like the creatures, with a ring of wedges around each moon. It floats among faceted rocks and crystals, with your edge cyan and theirs pink, before a nebula and the orbited planet's bright rings. Fixed camera, 50° down, 40° field of view. The finisher swings low, freezes the winning monster in speed lines, then bursts the moon in its color.

**Assets:** Every creature, and every object on a Trick, Gear or energy card, is modelled in Blender by a script of its own (`scripts/creatures/roster/`, `objects/`) from a few large flat planes, with light and brushwork painted into the surface. It has to look good as bare clay, before any paint. `Documentation/CreatureArt/README.md` says how; Storm Jelly, Rocket Kettle and Telescope Heron are the measure for all others. Every card is a painting of the same model at home on its planet, made by `pnpm art:cards`. The world behind it is built and painted the same way and gets richer by rarity, so commons read clearly (asked for by wenish): a floor and two stones for commons, things from the planet at the sides for uncommons, a big world, glowing crystals and faint foil for rares. The figure is always what you read first. Only the three cards after pictures from the community are drawn stroke by stroke, so people recognize them. Cards get fancier by rarity (asked for by wenish): commons are plain, with just a black border and a picture that ends in a straight line above the text; uncommons get a silver line, and their picture fades into the text; on rares it goes on behind the text, nearly full art. All text on a card is aligned left, and under the name is only its type: the planet shows in its colors (both asked for by wenish). No dots as separators in any of the game's texts. Rares are holo windows (below). Super rares have animated edge-to-edge art and fine gold lines instead of a frame (Deny's are emerald, alternate Gasha's violet). Wear and the cases of graded cards are drawn over all of them (`src/client/wear.ts`). Wear should look like it happened to real printed card (asked for by wenish), not like shapes on top: a shader frays its borders down to paper fibers, gives every scratch and fold a lit and a shadowed side, and lets scratches on rares catch the light. Coffee (asked for by wenish too) soaks in: a crooked, broken print of a cup with a puddle beside it, dark where it dried, with the picture showing through and bare paper around it stained brown. The moons, mugs and ships are simple parts melted together (`src/client/parts.ts`, `cafeParts.ts`, `scripts/art/sculpt.ts`).

**Rare cards** (asked for by wenish): each is a window into its own small world, with a shader of its own (`src/client/foil.ts`).
- The card leans in perspective with the mouse and sways a little by itself, less for people whose system asks for less motion. Touchscreens only get the sway.
- Layers lie at real depths: a world behind the frame, the monster or picture standing in front of it, sparks or petals floating toward you. Monsters really turn as the card leans.
- Foil on top, with a pattern that belongs to the card, lights up by angle. The text stays calm and readable.
- Commons and uncommons stay flat, so a rare stands out in the hand.

| Card | World | Foil |
|---|---|---|
| Kiln Drake | inside a furnace | dragon scales |
| Lava Spill | cracked rock over deep lava | shimmering stones |
| Tempest Leviathan | waves in a storm, with lightning | water ripples |
| Second Wind | a tunnel of wind | swirling lines |
| Dying Starlight | shells of gas flying off a bursting star | four-pointed glints |
| Canopy Titan | a deep forest with sunbeams | leaves |
| Moonbloom | petals behind petals | lace |
| Eclipse Tortoise | a black sun and its corona | hexagon shield |
| Long Shadow | a canyon of obsidian shards | cut glass |
| Comet Phoenix | comets falling past | feathers |
| Solar Rhino | the sun over a burnt plain | cut rays |
| Library Kraken | bookshelves under the sea | curling lines of ink |
| Orbit Swap | moons on crossing orbits | circles around two middles |
| Mushroom Queen | a wood of glowing mushrooms | spots |
| Great Grove Bear | pines under northern lights | rings of wood |
| Moonlit Invitation | arches leading to the moon | damask |
| Nebula Ferryman | a river that mirrors a nebula | moonlight on water |
| Nova Wyvern | fire thrown off by a new star | wing leather |
| Chain Reaction | blasts setting each other off | links of a chain |
| Gravity Manta | space bent into a funnel | lines of force |
| Null Signal | noisy waves that go flat at an edge | blocks of code |
| Grandmother Oak | a hollow tree, seen from inside | bark |
| Overbloom | a flower that never stops opening | spirals of seeds |
| Midnight Empress | silk curtains before the stars | a moth's wing |
| Total Eclipse | the moon's shadow over clouds | phases of the moon |
| Stacked Coffee | cream turning into a galaxy | record grooves and glitter |
| Dark Space Lotus (super rare) | a black hole bending the stars, lotuses of light opening out of it, a lotus of black glass in front | a mandala in gold lines, splitting light and crushed glass |
| Deathskull in Space Wood (super rare), after a painting wenish shared | a painted wood under a burning sky torn open to the stars, eyes blinking between the trees; in front a black skull drawn in strokes of bone, and small skulls flying out of the card. Branches and fire grow in from its gold lines, and all of it beats like a heart | a swarm of skulls, cracks of light and crushed glass |
| Deny (super rare), after a picture M4rkusch shared | spells of blue light breaking on an emerald barrier, a nebula and three moons; in front an astronaut with a smirk holds up a large palm. Instead of gold it has a frame of cut emerald and neon, with a charge running around it | hexagons that light up from where the barrier is struck, and two sweeps of light, emerald and rainbow |
| Dose of Insanity (super rare), after a painting endel shared | a cave whose painted ceiling melts, lightning and a sea of curls; in front a hand pours a pink potion into a giant's pointed head, who screams and cries gold | a hypnotic spiral and crushed glass |
| Enkai, the Comet Ronin | comets falling past him with tails of fire | cuts of a sword |
| Tsurumi, Crane Kunoichi | feathers of light sinking through a blue shaft | rows of feathers |
| Midori, the Dreaming Kirin | a garden at night in a dream, with fireflies and a second moon | blossoms |
| Gasha, the Hollow Shogun | banners of armies that are gone, and their souls going up | plates of armor, laced together |
| Duel at Dawn | the sun coming up behind the grass, ray by ray | cuts in two directions, one for each school |
| Thousand Cranes | all the other cranes | a sheet unfolded again, with its creases |
| Seedling Doubles | a whirl of leaves | leaves in pairs, of which only one shines |
| Final Bow | curtain behind curtain, and a light that looks for you | a rose in one line, with rays |
| Enkai (super rare) | he takes his tea on a comet of ice, and a lotus of light opens behind him | a bubble as thin as light around him, and crushed glass in the color of embers |
| Tsurumi (super rare) | the moon behind her, wings of feathers, and the light her blades leave in the air | two crossed cuts that flash, and slivers of plasma flying past you |
| Midori (super rare) | awake, with a storm in the antlers that lights the clouds from within | scales of jade, with lightning jumping along the gaps |
| Gasha (super rare) | space goes round and into the star in his hands, until a beam comes out. Its lines are violet, with the horns of a helmet in the corners | lines of force that bend into the star, and shards |
| Hinoko, the Ember Mofu (super rare) | a bed of coals that glow up and die down, with embers rising | small flames |
| Koyuki, the Frost Mofu (super rare) | northern lights over snowy hills with firs, in falling snow | snow crystals and frost |
| Wakaba, the Meadow Mofu (super rare) | a meadow at night with fireflies and dandelion seeds under a crescent moon | clover |
| Kage, the Dusk Mofu (super rare) | an alley of paper lanterns as it gets dark | waves |
| Horizon's Edge (super rare) | a black hole bends the sky around the blade, and the blade has cut the sky open. Its frame is a thin orbit with small worlds on it, bent where the cut leaves the card | rings crowding towards the hole, and broken glass along the cut, each piece a prism |
| Thunder Bolt (super rare) | the drums of a thunder god under their cloud, and the storm they called goes on behind them, lit from within by its lightning | the branches lightning burns into glass, with a charge running out along them |
