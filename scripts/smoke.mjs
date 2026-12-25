// Plays the production build the way itch.io serves it: a static client in a subfolder, talking to
// a server on another origin. Two browsers must join without errors. Needs Chrome or Chromium.
import { spawn } from "node:child_process";
import { existsSync, mkdirSync, readFileSync, rmSync, statSync } from "node:fs";
import { createServer } from "node:http";
import { extname, join, normalize } from "node:path";
import { chromium } from "playwright-core";

const SERVER_PORT = 2567; // the production build always listens here
const OUT = ".smoke";
const SANDBOX_CHROMIUM = "/opt/pw-browsers/chromium"; // preinstalled where Valeryia works
const BROWSER = existsSync(SANDBOX_CHROMIUM) ? { executablePath: SANDBOX_CHROMIUM } : { channel: "chrome" };
const TYPES = {
  ".html": "text/html", ".js": "text/javascript", ".css": "text/css", ".json": "application/json",
  ".svg": "image/svg+xml", ".png": "image/png", ".wasm": "application/wasm", ".mp3": "audio/mpeg",
};

const run = (command, args, env) =>
  new Promise((resolve, reject) => {
    spawn(command, args, { stdio: "inherit", env: { ...process.env, ...env } })
      .on("error", reject)
      .on("exit", (code) => (code === 0 ? resolve() : reject(new Error(`${command} ${args.join(" ")} exited with ${code}`))));
  });

rmSync(OUT, { recursive: true, force: true });
mkdirSync(OUT);
if (await fetch(`http://localhost:${SERVER_PORT}/`).catch(() => null)) {
  console.error(`Port ${SERVER_PORT} is in use. Stop the other server first.`);
  process.exit(1);
}
await Promise.all([
  run("pnpm", ["build"]),
  run("pnpm", ["exec", "vite", "build", "--mode", "client", "--outDir", `${OUT}/html/game`], {
    VITE_ENDPOINT: `http://localhost:${SERVER_PORT}`,
  }),
]);

const server = spawn("node", ["dist/server/server.mjs"], {
  stdio: "inherit",
  env: { ...process.env, NODE_ENV: "production" },
});

const files = createServer((req, res) => {
  const path = join(`${OUT}/html`, normalize(decodeURIComponent(new URL(req.url, "http://x").pathname)));
  if (!existsSync(path) || !statSync(path).isFile()) return void res.writeHead(404).end();
  const body = readFileSync(path);
  // itch.io has the browser unzip every gzipped file, whatever its name
  const zipped = body[0] === 0x1f && body[1] === 0x8b;
  res.writeHead(200, { "content-type": TYPES[extname(path)] ?? "application/octet-stream", ...(zipped && { "content-encoding": "gzip" }) });
  res.end(body);
});
await new Promise((resolve) => files.listen(0, resolve));
const url = `http://localhost:${files.address().port}/game/index.html`;

let browser;
let failed = false;
try {
  for (let i = 0; ; i++) {
    if (server.exitCode !== null) throw new Error(`The server exited with ${server.exitCode}`);
    if (await fetch(`http://localhost:${SERVER_PORT}/`).catch(() => null)) break;
    if (i > 75) throw new Error("The server never started listening");
    await new Promise((resolve) => setTimeout(resolve, 200));
  }

  browser = await chromium.launch({ ...BROWSER, args: ["--enable-unsafe-swiftshader"] });
  const problems = [];
  const pages = [];
  for (const name of ["player 1", "player 2"]) {
    // CI draws on the CPU, so every pixel counts
    const page = await (await browser.newContext({ viewport: { width: 640, height: 360 } })).newPage();
    page.on("pageerror", (err) => problems.push(`${name}: ${err.message}`));
    page.on("console", (msg) => msg.type() === "error" && problems.push(`${name}: ${msg.text()} ${msg.location().url}`));
    await page.goto(url);
    await page.waitForSelector("html[data-ready=true]", { state: "attached", timeout: 360_000 });
    pages.push(page);
  }
  for (const page of pages) await page.keyboard.press("Space"); // the menu's Play button
  // Without a GPU each frame takes a second or so, and joining needs several: 15 to 50 seconds, by CPU.
  for (const [i, page] of pages.entries()) {
    await page.waitForSelector("html[data-connected=true]", { state: "attached", timeout: 120_000 }).catch(() => {
      problems.push(`player ${i + 1}: never joined a room (does the client call markConnected()?)`);
    });
  }
  await pages[0].waitForTimeout(9000); // 5 seconds to choose a deck, then the camera swings over the table
  for (const page of pages) await page.keyboard.press("Space"); // ends the turn of whoever has it
  await pages[0].waitForTimeout(2000);
  await pages[1].setViewportSize({ width: 1280, height: 720 }); // big enough to judge the look
  await pages[1].waitForTimeout(2000);
  // only for looking at: a slow CI machine can take over 30 seconds for it
  await pages[1].screenshot({ path: `${OUT}/screenshot.png`, timeout: 120_000 }).catch((err) => console.warn(`No screenshot: ${err.message}`));
  if (problems.length) throw new Error(problems.join("\n"));
  console.log("Smoke test passed: two players joined, no errors");
} catch (err) {
  console.error(`Smoke test failed\n${err.message}`);
  failed = true;
} finally {
  await browser?.close();
  server.kill();
  files.close();
}
process.exit(failed ? 1 : 0);
