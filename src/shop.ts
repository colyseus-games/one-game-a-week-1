import { isCard } from "./shared/collection.js";
import { newCopy, readWare, wareKey } from "./shared/grading.js";
import { atomically, db } from "./storage.js";

const save = db.prepare("INSERT INTO stock VALUES (?, ?) ON CONFLICT (card) DO UPDATE SET count = excluded.count");

/**
 * The single cards the cashier has: what players sold, less what others bought. Every café floor shares it.
 * They're counted by `wareKey`, which is also what the table's "card" column holds.
 */
export const stock = new Map<string, number>();

/** Puts copies of a kind on the shelf, or takes them off. */
export function restock(key: string, by: number) {
  const count = (stock.get(key) ?? 0) + by;
  save.run(key, count);
  if (count > 0) { stock.set(key, count); } else { stock.delete(key); }
}

/** Reads what was saved. Cards sold before there were grades get their condition now. */
export function loadStock() {
  stock.clear();
  const rows = db.prepare("SELECT card, count FROM stock WHERE count > 0").all() as { card: string; count: number }[];
  for (const { card, count } of rows) { if (isCard(readWare(card)?.card)) { stock.set(card, count); } }
  atomically(() => {
    for (const { card, count } of rows.filter((row) => isCard(row.card))) {
      for (let i = 0; i < count; i++) { restock(wareKey(card, newCopy(Math.random)), 1); }
      save.run(card, 0);
    }
  });
}
loadStock();
