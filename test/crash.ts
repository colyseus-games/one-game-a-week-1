import { swapCards } from "../src/profiles.js";
import { db } from "../src/storage.js";

/*
 * Run by trading.test.ts in a process of its own: swaps cards between "ana" and "ben", and gets killed where the
 * argument says. "between" is after Ana's cards are written and while Ben's are.
 */
const when = process.argv[2];
const die = () => { process.kill(process.pid, "SIGKILL"); for (;;) { /* until it's there */ } };
if (when === "between") {
  db.function("die", die);
  db.exec("CREATE TEMP TRIGGER t AFTER UPDATE ON players WHEN NEW.id = 'ben' BEGIN SELECT die(); END");
}
swapCards([{ player: "ana", gives: [{ card: "cindra-m1", id: 1 }] }, { player: "ben", gives: [{ card: "vitrix-m1", id: 1 }, { card: "vitrix-m1", id: 2 }] }]);
die();
