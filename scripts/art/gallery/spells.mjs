// Contact sheets of what Tricks and Gear look like as they're played: node scripts/art/gallery/spells.mjs <out.png> <ids> [times] [query] [width]
// Each id is a row and each time (0.15,0.45,0.9 if not given) a picture in it, cut to the table. `query` is added to each, as "by=1".
// `ids` can also be a kind and a rarity, as "trick/rare".
import { existsSync, rmSync } from "node:fs";
import { chromium } from "playwright-core";
import { createServer } from "vite";

const [out, wanted, times = "0.15,0.45,0.9", query = "", wide = "560"] = process.argv.slice(2);
const SANDBOX_CHROMIUM = "/opt/pw-browsers/chromium";
const BROWSER = existsSync(SANDBOX_CHROMIUM) ? { executablePath: SANDBOX_CHROMIUM } : { channel: "chrome" };
// a cache of its own, so several can run at once
const cacheDir = `node_modules/.vite-spells-${process.pid}`;
const server = await createServer({ configFile: false, cacheDir, optimizeDeps: { entries: ["scripts/art/gallery/index.html"] }, server: { port: 0, hmr: false }, logLevel: "error" });
await server.listen();
const { CARDS } = await server.ssrLoadModule("/src/shared/cards.ts"), [kind, rarity] = wanted.split("/");
const ids = rarity ? Object.values(CARDS).filter((card) => card.type === kind && card.rarity === rarity).map(({ id }) => id) : wanted.split(",");
const moments = times.split(","), browser = await chromium.launch({ ...BROWSER, args: ["--enable-unsafe-swiftshader", "--enable-gpu", "--use-angle=metal"] });
let failed = false;
try {
  const rows = [], page = await browser.newPage({ viewport: { width: 1180, height: 700 } });
  page.on("pageerror", (err) => { failed = true; console.error("pageerror", err.message); });
  page.on("console", (msg) => { if (msg.type() === "error" && !msg.location().url.includes("favicon")) { console.error(msg.text().slice(0, 1500)); } });
  for (const id of ids) {
    await page.goto(`http://localhost:${server.httpServer.address().port}/scripts/art/gallery/index.html?view=spell&id=${id}&at=${times}${query && `&${query}`}`);
    await page.waitForSelector("html[data-ready=true]", { state: "attached", timeout: 60_000 });
    const shots = [];
    for (const n of moments.keys()) { await page.evaluate((n) => later(n), n); shots.push((await page.screenshot({ type: "jpeg", quality: 88, clip: { x: 90, y: 40, width: 1000, height: 600 } })).toString("base64")); }
    rows.push([`${CARDS[id].name}  (${id}, ${CARDS[id].rarity})`, shots]);
  }
  await page.setViewportSize({ width: moments.length * (Number(wide) + 6) + 6, height: 400 });
  await page.setContent(`<style>body{margin:3px;background:#000;font:600 15px sans-serif;color:#fff}div{display:flex}img{width:${wide}px;margin:3px}p{margin:4px 6px 0}</style>${rows.map(([name, shots]) => `<p>${name}</p><div>${shots.map((shot) => `<img src="data:image/jpeg;base64,${shot}">`).join("")}</div>`).join("")}`);
  await page.waitForTimeout(300);
  await page.screenshot({ path: out, fullPage: true });
  console.log("Saved", out);
} catch (err) { failed = true; console.error(err.message); } finally { await browser.close(); await server.close(); rmSync(cacheDir, { recursive: true, force: true }); }
process.exit(failed ? 1 : 0);
