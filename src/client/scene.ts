import {
  Container3D, FlatMaterial, IcosahedronGeometry, Material3D, Mesh3D, Model3D, PlaneGeometry, SphereGeometry, Vector3, View3D, type Scene3DSource,
} from "@pixi/3d";
import { BloomEffect } from "@pixi/3d/extras";
import { Application, Assets, Point, type Texture } from "pixi.js";
import { CARDS, PLANETS, colorOf, totalCost, type Card, type Rarity } from "../shared/cards.js";
import { MOONS, PLANET_PILE } from "../shared/constants.js";
import { DOCK, at, flippedOf, glowing, hidden, other, planetAt, type Match, type Monster } from "../shared/rules.js";
import { createAmbience } from "./ambience.js";
import { bubble, dissolving, halo, mote, planetSkin, starsBit, veiled } from "./artDirection.js";
import { createDenial } from "./denial.js";
import { MATCH, light } from "./lights.js";
import { createLobby } from "./lobby.js";
import { build, bareTree, buildModel, loadModels, paint, skullet, type Part } from "./models.js";
import { createSevering } from "./severing.js";
import { createShips, type Outlook } from "./ships.js";
import type { Cast, Look } from "./spellLooks.js";
import { createSpells } from "./spells.js";
import { audio } from "./sound.js";
import { createSwarm } from "./swarm.js";
import { createThunder } from "./thunder.js";
import { COLORS, sideColor } from "./theme.js";

const TABLE = { width: 4, depth: 2.6 };
const MOON_X = [-0.95, 0.95];
/** Monsters that cost more stand taller. */
const heightOf = (card: Card) => 0.32 + 0.28 * Math.min(1, Math.max(0, totalCost(card) - 2) / 8);

interface Piece {
  node: Container3D;
  model: Container3D;
  base: Mesh3D;
  disc: Mesh3D;
  gear: Mesh3D | null;
  /** The bubble around a shielded monster. */
  bubble: Container3D | null;
  /** The small skulls that circle Deathskull in Space Wood. */
  swarm: Container3D | null;
  monster: Monster;
  target: Vector3;
  height: number;
  /** 0 to 1 while it pops in. */
  born: number;
  /** Seconds into its attack, or -1. */
  lunge: number;
  phase: number;
  /** Knocked back from the enemy by this much, on a spring. */
  push: number;
  pushSpeed: number;
  /** 0 to 1, how hard it trembles. */
  shiver: number;
  /** Seconds left of glowing white, and the materials to go back to. */
  flash: number;
  skin: Mesh3D["material"][] | null;
  /** What it's made of outside of Stealth, while it's in Stealth. */
  bare: Mesh3D["material"][] | null;
  /** Seconds left of hopping for joy. */
  cheer: number;
  /** Seconds until it bursts, once destroyed. */
  dying: number;
  /** Falls apart into light instead, struck by Deny. */
  dissolve: boolean;
  /** What it's made of then: its own, for each is burned down to a different height. */
  ash: Material3D | null;
}

interface Spark { mesh: Mesh3D; velocity: Vector3; life: number; size: number; }
/** One planet of a pile. `glow` eases between 0, dark, and 1, ready to be spent. */
interface Orb { ball: Mesh3D; halo: Mesh3D; pool: Mesh3D; lit: boolean; flipped: boolean; glow: number; pop: number; card: string; trim: Container3D | null; }
interface Ripple { mesh: Mesh3D; material: FlatMaterial; life: number; size: number; }

const DEATH_SECONDS = 0.42;
const DISSOLVE_SECONDS = 0.85, EMERALD = 0x2dff94;
const CHEER_SECONDS = 0.5;
/** An attack: lean back, dash, and touch the enemy just as the server's damage arrives, 0.5 seconds in. */
const DASH = 0.36, CONTACT = 0.48, RETURN = 0.64, LUNGE_END = 0.95;
/** For people who asked their system for less motion. */
const MOTION = matchMedia("(prefers-reduced-motion: reduce)").matches ? 0.15 : 1;

/** What the rarer energy cards have around their planet, which is 1 wide. */
const TRIMS: Record<Rarity, Part[]> = {
  common: [],
  uncommon: [["ring", 0xb9b4e6, [0, 0, 0], [1.6, 0.4, 1.6], [0.35, 0, -0.3], undefined, "metal"]],
  rare: [["ring", 0xffe0c0, [0, 0, 0], [1.6, 0.4, 1.6], [0.35, 0, -0.3], undefined, "metal"], ["ball", 0xd8cfe8, [0.85, 0.35, 0], [0.32, 0.32, 0.32]]],
  super: [["ring", 0xffc25e, [0, 0, 0], [1.7, 0.6, 1.7], [0.5, 0, -0.4], undefined, "metal"], ["ring", 0xffc25e, [0, 0, 0], [1.7, 0.6, 1.7], [0.5, 0, 0.9], undefined, "metal"], ["gem", 0xffc25e, [0, 0.95, 0], [0.4, 0.55, 0.4], undefined, 1.2]],
};
/** How far toward the enemy a monster is, this many seconds into its attack. */
function reach(t: number): number {
  if (t < 0 || t > LUNGE_END) { return 0; }
  if (t < DASH) { return -0.1 * Math.sin((t / DASH) * Math.PI / 2); }
  if (t < CONTACT) { return -0.1 + 0.33 * ((t - DASH) / (CONTACT - DASH)) ** 2; }
  if (t < RETURN) { return 0.23; }
  return 0.115 * (1 + Math.cos(((t - RETURN) / (LUNGE_END - RETURN)) * Math.PI));
}

/** Pictures and shapes made by the scripts in `scripts/art/`. */
interface Baked { arena: Scene3DSource; color: Texture; glow: Texture; sky: Texture; rings: Texture; floor: Texture; }
const asset = (name: string) => new URL(`assets/${name}`, document.baseURI).href;
async function loadBaked(): Promise<Baked> {
  const [arena, color, glow, sky, rings, floor] = await Promise.all([Assets.load(asset("arena.glb")), ...["arena-color", "arena-glow", "sky", "rings", "cafe-floor"].map((name) => Assets.load<Texture>({ src: asset(`${name}.webp`), data: { autoGenerateMipmaps: true } }))]);
  return { arena, color, glow, sky, rings, floor };
}

const BUBBLE = new SphereGeometry({ radius: 0.5, widthSegments: 32, heightSegments: 20 });
/** Planets are cut from one stone, like everything else here: a small one for the table and one for the sky. */
const PLANET = new IcosahedronGeometry({ radius: 0.5, detail: 1 }), WORLD = new IcosahedronGeometry({ radius: 0.5, detail: 3 });
const SQUARE = new PlaneGeometry({ width: 1, height: 1 });
/** Soft light on the table, `wide` across. */
function shine(material: FlatMaterial, wide: number, x = 0, y = 0.02, z = 0): Mesh3D {
  const mesh = new Mesh3D({ geometry: SQUARE, material, castShadow: false });
  mesh.rotation.x = -Math.PI / 2;
  mesh.position.set(x, y, z);
  mesh.scale.set(wide, wide, 1);
  return mesh;
}
/** Rings and pools of light by color, shared by everything that stands on one. */
const shared = new Map<string, FlatMaterial>();
const gleam = (color: number, alpha: number, ring: number, thin?: number) => {
  const key = `${color}/${alpha}/${ring}`;
  if (!shared.has(key)) { shared.set(key, halo(color, alpha, ring, thin)); }
  return shared.get(key);
};

export type Scene = Awaited<ReturnType<typeof createScene>>;

export async function createScene() {
  const app = new Application();
  const models = loadModels(asset("models.bin"));
  await app.init({
    resizeTo: window, antialias: true, background: COLORS.space,
    resolution: Math.min(devicePixelRatio, 2), autoDensity: true,
  });
  document.getElementById("game")!.appendChild(app.canvas);
  await models;
  const baked = await loadBaked();

  const bloom = new BloomEffect({ intensity: 0.7, radius: 0.62 });
  const view = new View3D({
    autoResize: true, shadowQuality: "medium", eventMode: "none", passes: [bloom],
    ...MATCH.view,
  });
  app.stage.addChild(view);
  const world = new Container3D({ parent: view.root, visible: false });
  const lobby = createLobby(view, baked.floor);

  light(world, MATCH);

  const mugs = buildRoom(world, baked);
  const planet = buildSky(view.root, baked);
  const ships = createShips(view);
  const ambience = createAmbience(audio.seconds);
  /** Seconds until the camera has come to rest, after going to a table or back. */
  let settling = 0;

  // --- table pieces that change ---
  const moons = MOON_X.map((x) => {
    const moon = new Container3D(), stone = buildModel("prop-moon");
    stone.scale.set(0.6, 0.6, 0.6);
    stone.position.y = 0.03;
    moon.addChild(stone);
    moon.position.set(x, 0, 0);
    const ring = shine(gleam(0x6a5a92, 0.6, 1), 1.15, x, 0.03), pool = shine(gleam(0x6a5a92, 0.25, 0), 1.7, x, 0.026);
    world.addChild(moon, ring, pool);
    return { moon, ring, pool, jolt: 0 };
  });
  /**
   * The energy cards on the table, as planets: yours on the near left corner, theirs on the far right one, sorted by
   * color. One that can still pay energy floats and glows. A spent one lies dark on the table, and a recycled one bursts.
   */
  const orbs = [1, -1].map((near) => Array.from({ length: PLANET_PILE }, (_, i): Orb => {
    const x = near * (-1.88 + (i % 3) * 0.19), z = near * (1.16 - Math.floor(i / 3) * 0.18);
    const socket = build([["ring", 0x4a3d66, [x, 0.008, z], [0.145, 0.1, 0.145], undefined, undefined, "metal"], ["ball", 0x181226, [x, 0.0, z], [0.12, 0.02, 0.12]]]);
    const [ball] = build([["ball", 0x55435c, [x, 0.05, z], [0.05, 0.05, 0.05]]]).children as Mesh3D[];
    ball.geometry = PLANET;
    const halo = shine(gleam(0x55435c, 0.9, 1), 0.2, x, 0.024, z), pool = shine(gleam(0x55435c, 0.8, 0), 0.3, x, 0.02, z);
    world.addChild(socket, ball, halo, pool);
    return { ball, halo, pool, lit: false, flipped: false, glow: 0, pop: 0, card: "", trim: null };
  }));
  let shownRound = 0;
  /** Energy beyond the planets, which has no color: sparks next to the pile. */
  const extras = [1, -1].map((near) => Array.from({ length: 8 }, (_, i) => {
    const gem = build([["ball", COLORS.lamp, [near * (-1.9 + i * 0.07), 0.07, near * 1.26], [0.045, 0.09, 0.045], undefined, 1.7]]).children[0] as Mesh3D;
    world.addChild(gem);
    return gem;
  }));
  const decks = [1, -1].map((near) => {
    const trim = near > 0 ? COLORS.teal : COLORS.pink;
    const deck = build([
      ["box", 0x2a2148, [0, 0.5, 0], [0.36, 1, 0.5]],
      ...[-1, 1].flatMap((s): Part[] => [["box", trim, [s * 0.145, 1.004, 0], [0.012, 0.02, 0.43], undefined, 1.3], ["box", trim, [0, 1.004, s * 0.215], [0.3, 0.02, 0.012], undefined, 1.3]]),
      ["ring", trim, [0, 1.004, 0], [0.17, 0.18, 0.17], undefined, 0.9], ["ball", trim, [0, 1.004, 0], [0.07, 0.03, 0.07], undefined, 1.3],
    ]);
    deck.position.set(near * 1.74, 0, near * 1.0);
    deck.scale.y = 0.2;
    world.addChild(deck);
    return deck;
  });

  const pieces = new Map<number, Piece>();
  /** Destroyed monsters, for the moment before they burst. */
  const dying: Piece[] = [];
  const sparks: Spark[] = [];
  const ripples: Ripple[] = [];
  let mySeat = 0;
  let mode: "lobby" | "match" | "finisher" = "lobby";
  let finisher: { focus: Vector3; moon: number; color: number; time: number; burst: boolean } | null = null;
  let time = 0;
  /** The next frame puts the camera in place at once. */
  let cut = true;
  let shake = 0;
  /** 1 to 0: how far back the camera still is, on the way in from the loading screen. */
  let entrance = 1, entering = false;
  /** Seconds left of a hit stop: everything but the shaking nearly freezes. */
  let stop = 0;
  /** Camera zoom from an impact, and how much the mugs rattle. */
  let punch = 0;
  let rattle = 0;

  const cameraGoal = new Vector3();
  const lookGoal = new Vector3();
  const look = new Vector3(0, 0.6, -2);
  const scratch = new Vector3();
  const screen = new Point();
  view.camera.fov = 40;
  view.camera.near = 0.2;
  view.camera.far = 40;

  /** Far enough back that the whole table fits, whatever the window's shape. */
  function matchCamera() {
    const aspect = app.screen.width / app.screen.height;
    const distance = Math.max(4.7, 7.6 / aspect);
    const pitch = (50 * Math.PI) / 180;
    cameraGoal.set(0, Math.sin(pitch) * distance, Math.cos(pitch) * distance);
    lookGoal.set(0, 0, 0);
  }

  const near = (owner: number) => (owner === mySeat ? 1 : -1);

  function layout(match: Match) {
    for (const seat of [0, 1]) {
      const docked = at(match, DOCK, seat);
      const gap = Math.min(0.46, 2.7 / Math.max(1, docked.length - 1));
      docked.forEach((m, i) => pieces.get(m.id)?.target.set((i - (docked.length - 1) / 2) * gap, 0, near(seat) * 1.02));
      for (let moon = 0; moon < MOONS; moon++) {
        const landed = at(match, moon, seat);
        landed.forEach((m, i) =>
          pieces.get(m.id)?.target.set(MOON_X[moon] + (i - (landed.length - 1) / 2) * (landed.length > 3 ? 0.38 : 0.46), 0, near(seat) * 0.47));
      }
    }
  }

  /** `drift` carries the sparks along z, away from a blow. */
  function burst(position: Vector3, color: number, count: number, speed: number, drift = 0) {
    for (let i = 0; i < count; i++) {
      // most are fine dust, a few are large
      const size = 0.07 + Math.random() ** 3 * 0.14;
      const mesh = new Mesh3D({ geometry: SQUARE, material: mote(i % 5 === 4 ? COLORS.text : color), castShadow: false, parent: world });
      mesh.position.copyFrom(position);
      const angle = Math.random() * Math.PI * 2;
      const power = speed * (0.4 + Math.random() * 0.6);
      sparks.push({ mesh, velocity: new Vector3(Math.cos(angle) * power, power * (0.6 + Math.random()), Math.sin(angle) * power + drift), life: 0.9 + Math.random() * 0.6, size });
    }
  }

  /** Turns a spark to the camera and draws it out along its way: the faster, the longer. */
  function faceCamera(mesh: Mesh3D, { x: vx, y: vy, z: vz }: Vector3, size: number) {
    const { x, y, z, w } = view.camera.quaternion;
    const right = vx * (1 - 2 * (y * y + z * z)) + vy * 2 * (x * y + w * z) + vz * 2 * (x * z - w * y);
    const up = vx * 2 * (x * y - w * z) + vy * (1 - 2 * (x * x + z * z)) + vz * 2 * (y * z + w * x);
    const half = Math.atan2(up, right) / 2, c = Math.cos(half), s = Math.sin(half);
    mesh.quaternion = { x: x * c + y * s, y: y * c - x * s, z: z * c + w * s, w: w * c - z * s };
    mesh.scale.set(size * (1 + Math.min(2.6, Math.hypot(right, up) * 1.1)), size, 1);
  }

  /** A ring of light running outward over the table. */
  function ripple(position: Vector3, color: number, size: number) {
    const material = halo(color, 1, 1, 0.05), mesh = shine(material, 0.1, position.x, 0.05, position.z);
    world.addChild(mesh);
    ripples.push({ mesh, material, life: 1, size });
  }

  const quake = (force: number) => { shake = Math.max(shake, force); rattle = Math.max(rattle, force); punch = Math.max(punch, force * 0.7); };
  const swarm = createSwarm(world, burst, ripple, quake);
  const denial = createDenial(world, burst, ripple, quake);
  const severing = createSevering(world, burst, ripple, quake);
  const thunder = createThunder(world, burst, ripple, quake, MOTION < 1);
  const spells = createSpells({ world, quake, foot: (id) => standing(id)?.node.position ?? null, tall: (id) => standing(id)?.height ?? 0.42 }, {
    moons: MOON_X.map((x) => new Vector3(x, 0, 0)), dock: (near) => new Vector3(0, 0, near * 1.02), deck: (near) => new Vector3(near * 1.35, 0, near * 0.95), energy: (near) => new Vector3(near * -1.7, 0, near * 1.02),
  }, MOTION < 1);
  /** Also those that are gone from the match, but haven't burst yet. */
  const standing = (id: number) => pieces.get(id) ?? dying.find(({ monster }) => monster.id === id);
  const chestOf = (id: number) => {
    const piece = standing(id);
    return piece ? new Vector3().copyFrom(piece.node.position).add({ x: 0, y: piece.height * 0.55, z: 0 }) : null;
  };

  function explode({ node, height, monster, dissolve, ash }: Piece) {
    if (dissolve) {
      ripple(node.position, EMERALD, 0.7 + height);
      node.destroy({ children: true });
      ash?.destroy();
      return;
    }
    const color = colorOf(CARDS[monster.card]);
    audio.play("creatureDefeat");
    burst(new Vector3().copyFrom(node.position).add({ x: 0, y: height / 2, z: 0 }), color, 14 + Math.round(height * 24), 1.6, near(monster.owner) * 0.4);
    ripple(node.position, color, 0.9 + height);
    shake = Math.min(1, shake + 0.25);
    node.destroy({ children: true });
  }

  function setFlash(piece: Piece, on: boolean) {
    if (on === (piece.skin !== null)) { return; }
    const meshes = piece.model.children as Mesh3D[];
    if (!meshes.length) { return; } // still loading
    if (on) {
      piece.skin = meshes.map((mesh) => mesh.material);
      for (const mesh of meshes) { mesh.material = paint(COLORS.text, 1.2); }
    } else {
      meshes.forEach((mesh, i) => { mesh.material = piece.skin[i]; });
      piece.skin = null;
    }
  }

  /** In Stealth it's half gone in the shadows. It steps out of them in a puff of dust. */
  function setVeil(piece: Piece, on: boolean) {
    const meshes = piece.model.children as Mesh3D[];
    if (on === (piece.bare !== null) || piece.skin || piece.ash || !meshes.length) { return; }
    if (on) {
      piece.bare = meshes.map((mesh) => mesh.material);
      for (const mesh of meshes) { mesh.material = veiled(mesh.material as Material3D, piece.monster.owner === mySeat); }
    } else {
      meshes.forEach((mesh, i) => { mesh.material = piece.bare[i]; });
      piece.bare = null;
      burst(new Vector3().copyFrom(piece.node.position).add({ x: 0, y: piece.height * 0.5, z: 0 }), 0x8fa0ff, 9, 0.8);
    }
  }

  /** From the top down it turns to light and rises as sparks. */
  function dissolve(piece: Piece, dt: number) {
    const { node, model, height } = piece, meshes = model.children as Mesh3D[];
    if (piece.skin || !meshes.length) { return; } // still flashing, or not here yet
    if (!piece.ash) {
      piece.ash = dissolving(EMERALD, meshes[0].material);
      for (const mesh of meshes) { mesh.material = piece.ash; }
    }
    const left = 1 - Math.min(1, (1 - piece.dying / DISSOLVE_SECONDS) * 1.25);
    // sculptures are at most 1.45 tall, in their own size
    piece.ash.data.burn = [left * 1.5 - 0.08, 0, 0, 0];
    model.position.y += (1 - left) * 0.05;
    if (left > 0 && Math.random() < dt * 40) {
      const angle = Math.random() * Math.PI * 2;
      burst(new Vector3().copyFrom(node.position).add({ x: Math.cos(angle) * height * 0.3, y: left * 1.1 * height, z: Math.sin(angle) * height * 0.3 }), EMERALD, 2, 0.7);
    }
  }

  /** Poses one monster. `dt` is slowed by a hit stop, `real` isn't. */
  function animate(piece: Piece, dt: number, real: number) {
    const { node, model, monster: m } = piece;
    // it rises from its light once its file is here
    if (model.children.length) { piece.born = Math.min(1, piece.born + dt * 3); }
    if (piece.lunge >= 0) { piece.lunge += dt; if (piece.lunge > LUNGE_END) { piece.lunge = -1; } }
    piece.pushSpeed += (-120 * piece.push - 11 * piece.pushSpeed) * dt;
    piece.push += piece.pushSpeed * dt;
    piece.shiver = Math.max(0, piece.shiver - real * 2.6);
    piece.flash = Math.max(0, piece.flash - real);
    piece.cheer = Math.max(0, piece.cheer - dt);

    const doom = piece.dying > 0 && !piece.dissolve ? Math.max(0, 1 - piece.dying / DEATH_SECONDS) : 0;
    // about to burst, it flickers instead of flashing once
    setFlash(piece, piece.flash > 0 || (doom > 0.55 && Math.floor(piece.dying * 24) % 2 === 0));
    setVeil(piece, hidden(m, other(m.owner)) && !piece.dying);
    const tremble = Math.max(piece.shiver ** 2, doom * 0.7) * MOTION;
    const pop = (piece.born < 1 ? 1 + Math.sin(piece.born * Math.PI) * 0.35 : 1) * (1 + doom * 0.25);
    const breathe = 1 + Math.sin(time * 2.2 + piece.phase) * (m.tired ? 0.015 : 0.035);
    const squash = Math.max(-0.25, Math.min(0.3, piece.push * 1.6));
    const size = piece.height * pop * (0.3 + 0.7 * piece.born);
    model.scale.set(size * (1 + squash * 0.6), size * breathe * (m.tired || m.pinned ? 0.86 : 1) * (1 - squash), size);
    // away from the enemy is up the z axis for your side, down for theirs
    const back = near(m.owner) * (piece.push - reach(piece.lunge));
    const leap = piece.lunge > DASH ? Math.max(0, reach(piece.lunge)) * 0.3 : 0;
    const hop = piece.cheer > 0 && piece.cheer < CHEER_SECONDS ? Math.abs(Math.sin((piece.cheer / CHEER_SECONDS) * Math.PI * 2)) * 0.13 : 0;
    model.position.set(Math.sin(time * 78 + piece.phase) * tremble * 0.075, leap + hop, back + Math.cos(time * 63 + piece.phase) * tremble * 0.03);
    // a face as flat as the skull's has to look up, or only its top shows
    // they lean back a little, so you see their faces from above
    model.rotation.set((m.tired ? 0.06 : -0.2) - (piece.swarm ? 0.4 : 0) + back * 1.3, -node.position.x * 0.16 + (m.owner === mySeat ? 0.35 : -0.1), Math.sin(time * 71 + piece.phase) * tremble * 0.22);
    if (piece.dissolve && piece.dying < DISSOLVE_SECONDS) {
      if (piece.gear) { piece.gear.visible = false; }
      if (piece.bubble) { piece.bubble.visible = false; }
      dissolve(piece, dt);
    }
    if (piece.gear) { piece.gear.rotation.y += dt; }
    if (piece.bubble) { piece.bubble.rotation.y += dt * 0.6; }
    if (piece.swarm) {
      piece.swarm.position.y = piece.height * 0.62;
      piece.swarm.children.forEach((skull, i) => {
        const a = time * (m.tired ? 0.7 : 1.5) + (i / piece.swarm.children.length) * Math.PI * 2;
        skull.position.set(Math.cos(a) * piece.height * 0.85, Math.sin(time * 2.6 + i * 2) * 0.05 * MOTION, Math.sin(a) * piece.height * 0.7);
        skull.rotation.set(-0.3, Math.cos(a + Math.PI / 2) * 0.8, 0);
      });
    }
  }

  return {
    app,
    view,
    pieces,
    lobby,

    setMode(next: "lobby" | "match") {
      if (next === "match" && mode === "lobby") {
        // starts low by the window, then rises over the table
        view.camera.position.set(0, 1.35, 4.4);
        look.set(0, 0.6, -2);
      }
      if (next === "lobby") { cut = true; }
      if ((mode === "lobby") !== (next === "lobby")) { ships.clear(); settling = 2; }
      mode = next;
      world.visible = next === "match";
      lobby.root.visible = lobby.labels.visible = next === "lobby";
      finisher = null;
      for (const { moon } of moons) { moon.visible = true; }
    },

    clear() {
      for (const { node, ash } of [...pieces.values(), ...dying]) { node.destroy({ children: true }); ash?.destroy(); }
      swarm.stop();
      denial.stop();
      severing.stop();
      thunder.stop();
      spells.stop();
      pieces.clear();
      dying.length = 0;
    },

    /** Matches the table to the state. */
    sync(match: Match, seat: number, movable: (m: Monster) => boolean) {
      mySeat = seat;
      const alive = new Set(match.monsters.map((m) => m.id));
      for (const [id, piece] of pieces) {
        if (alive.has(id)) { continue; }
        pieces.delete(id);
        const denied = denial.due(id);
        piece.dissolve = denied > 0;
        piece.dying = denied > 0 ? denied + DISSOLVE_SECONDS : DEATH_SECONDS + swarm.due(id) + severing.due(id) + thunder.due(id);
        piece.base.visible = piece.disc.visible = false;
        dying.push(piece);
      }
      for (const m of match.monsters) {
        let piece = pieces.get(m.id);
        if (!piece) {
          const height = heightOf(CARDS[m.card]);
          const node = new Container3D({ parent: world });
          const model = buildModel(m.card);
          model.scale.set(height, height, height);
          // a ring of light around a pool of it
          const base = shine(gleam(COLORS.line, 1, 1), 0.5, 0, 0.022), disc = shine(gleam(COLORS.line, 0.5, 0), 0.62, 0, 0.018);
          node.addChild(model, base, disc);
          piece = {
            node, model, base, disc, gear: null, bubble: null, swarm: null, monster: m, target: new Vector3(), height, born: 0, lunge: -1, phase: Math.random() * 6,
            push: 0, pushSpeed: 0, shiver: 0, flash: 0, skin: null, bare: null, cheer: 0, dying: 0, dissolve: false, ash: null,
          };
          node.position.set(0, 0.5, near(m.owner) * 1.4);
          if (m.card === "cindra-skull") {
            piece.swarm = new Container3D({ parent: node });
            for (let i = 0; i < 5; i++) {
              const skull = build(skullet());
              skull.scale.set(0.085, 0.085, 0.085);
              piece.swarm.addChild(skull);
            }
            for (const side of [-1, 1]) {
              const tree = build(bareTree(side));
              tree.position.set(side * 0.27, 0, -0.16);
              tree.scale.set(0.5, 0.5, 0.5);
              node.addChild(tree);
            }
          }
          pieces.set(m.id, piece);
        }
        piece.monster = m;
        const ready = movable(m);
        const color = ready ? COLORS.lamp : sideColor(m.owner === seat);
        piece.base.material = gleam(color, ready ? 1 : 0.85, 1);
        piece.disc.material = gleam(color, ready ? 0.62 : 0.4, 0);
        if (m.gear && !piece.gear) {
          piece.gear = build([["ring", colorOf(CARDS[m.gear]), [0, 0.06, 0], [0.38, 0.4, 0.38], undefined, 1.4]]).children[0] as Mesh3D;
          piece.node.addChild(piece.gear);
        }
        if (m.shielded && !piece.bubble) {
          const wide = piece.height * 1.3;
          piece.bubble = build([[0.35, 0.2], [Math.PI / 2 - 0.3, 0.5]].map(([x, z]): Part => ["hoop", COLORS.shield, [0, 0, 0], [wide, wide, wide], [x, 0, z], 0.8]));
          const skin = new Mesh3D({ geometry: BUBBLE, material: bubble(COLORS.shield), castShadow: false, parent: piece.bubble });
          skin.scale.set(wide, wide, wide);
          piece.bubble.position.y = piece.height * 0.55;
          piece.node.addChild(piece.bubble);
        } else if (!m.shielded && piece.bubble) {
          piece.bubble.destroy({ children: true });
          piece.bubble = null;
        }
      }
      layout(match);
      match.moons.forEach((moon, i) => {
        const color = moon.holder === -1 ? 0x6a5a92 : sideColor(moon.holder === seat);
        moons[i].ring.material = gleam(color, moon.holder === -1 ? 0.6 : 1, 1);
        moons[i].pool.material = gleam(color, moon.holder === -1 ? 0.25 : 0.55, 0);
      });
      const fresh = match.round < shownRound; // another match: its piles start over
      shownRound = match.round;
      [seat, other(seat)].forEach((s, row) => {
        const side = match.sides[s], up = flippedOf(side), bright = glowing(side);
        orbs[row].forEach((orb, i) => {
          const { color } = PLANETS[planetAt(side, i)];
          if (orb.card !== side.energies[i]) {
            orb.card = side.energies[i];
            orb.trim?.destroy({ children: true });
            const parts = TRIMS[CARDS[orb.card].rarity];
            orb.trim = parts.length ? build(parts) : null;
            if (orb.trim) { world.addChild(orb.trim); }
          }
          const lit = bright.includes(i), flipped = up.includes(i);
          if (orb.flipped && !flipped && !fresh) { burst(new Vector3().copyFrom(orb.ball.position), color, 16, 1.3); }
          if (orb.lit && !lit && flipped) { burst(new Vector3().copyFrom(orb.ball.position), color, 6, 0.7); }
          if (flipped && !orb.flipped || lit && !orb.lit) { orb.pop = 1; }
          orb.lit = lit;
          orb.flipped = flipped;
          orb.ball.material = lit ? planetSkin(color, 1) : flipped ? planetSkin(color, 0) : paint(0x3a3052, 0, "stone");
          orb.halo.material = gleam(color, 0.95, 1);
          orb.pool.material = gleam(color, 0.75, 0);
        });
        extras[row].forEach((gem, i) => { gem.visible = i < side.energy - bright.length; });
        decks[row].visible = side.deck.length > 0;
        decks[row].scale.y = Math.max(0.012, side.deck.length * 0.009);
      });
    },

    lunge(match: Match, moon: number) {
      audio.play("attack", { delay: 0.1 });
      for (const m of match.monsters) { if (m.zone === moon && pieces.has(m.id)) { pieces.get(m.id).lunge = 0; if (m.gear) { spells.attack(m.gear, m.id, -near(m.owner)); } } }
    },

    /** One monster strikes at once, without leaning back first. */
    jab(id: number) {
      const piece = pieces.get(id);
      if (piece) { piece.lunge = DASH; audio.play("attack"); }
    },

    /** A monster takes damage: it recoils, and what stands around it feels it too. */
    hit(id: number, amount: number, lethal: boolean) {
      const piece = standing(id);
      if (!piece) { return; }
      const { node, height, monster } = piece;
      const force = Math.min(1, 0.35 + amount * 0.08);
      audio.play("hit", { volume: 0.6 + force * 0.4 });
      piece.push -= reach(piece.lunge);
      piece.lunge = -1;
      piece.pushSpeed = 1.2 + force * 1.6;
      piece.shiver = 0.6 + force * 0.4;
      piece.flash = 0.09 + force * 0.05;
      for (const next of pieces.values()) {
        if (next !== piece && next.monster.zone === monster.zone && (monster.zone !== DOCK || next.monster.owner === monster.owner)) {
          next.shiver = Math.max(next.shiver, force * 0.5);
        }
      }
      if (monster.zone !== DOCK) { moons[monster.zone].jolt = Math.max(moons[monster.zone].jolt, force); }
      const chest = new Vector3().copyFrom(node.position).add({ x: 0, y: height * 0.55, z: -near(monster.owner) * 0.12 });
      burst(chest, COLORS.lamp, 5 + Math.min(9, amount), 1 + force * 0.5, near(monster.owner) * 0.9);
      ripple(node.position, COLORS.text, 0.45 + force * 0.4);
      shake = Math.min(1, shake + force * 0.55);
      stop = Math.max(stop, (lethal ? 0.09 : 0.04) + force * 0.05);
      punch = Math.max(punch, force);
      rattle = Math.max(rattle, force);
    },

    /** A Shield takes a blow: the bubble bursts and the monster barely moves. */
    block(id: number) {
      const piece = standing(id);
      if (!piece) { return; }
      piece.shiver = 0.4;
      audio.play("block");
      burst(new Vector3().copyFrom(piece.node.position).add({ x: 0, y: piece.height * 0.55, z: 0 }), COLORS.shield, 12, 1.2);
      ripple(piece.node.position, COLORS.shield, 0.9);
    },

    /** A monster hops, after what it destroyed has burst. */
    cheer(id: number) {
      const piece = pieces.get(id);
      if (piece) { piece.cheer = DEATH_SECONDS + CHEER_SECONDS; }
    },

    celebrate(moon: number, color: number) {
      burst(new Vector3(MOON_X[moon], 0.3, 0), color, 16, 1.5);
    },

    /** Dying Starlight: cold light washes over both moons. */
    starlight() {
      for (const x of MOON_X) {
        const moon = new Vector3(x, 0.3, 0);
        burst(moon, 0xbfe4ff, 26, 2.2);
        ripple(moon, 0xbfe4ff, 2.4);
        ripple(moon, PLANETS.vitrix.color, 1.5);
      }
      shake = 1;
    },

    /** Deathskull in Space Wood: its swarm flies at these monsters, and `land` is called as each is struck. The rest goes home to the skull itself. */
    swarm(home: number, prey: { id: number; land: () => void }[]) {
      swarm.start(prey.map(({ id, land }) => ({ id, land, position: () => chestOf(id) })), () => chestOf(home));
    },

    /** Deny: a barrier goes up and shatters, and `land` is called as its bolt hits this monster, which then dissolves. */
    deny(id: number, seat: number, land: () => void) { denial.start(id, near(seat), () => chestOf(id), land); },

    /** Thunder Bolt: the table goes dark, light runs together on this monster, and `land` is called as the lightning hits it. */
    thunder(id: number, land: () => void) { thunder.start(id, () => chestOf(id), land); },

    /** A Trick or Gear takes effect: what it looks like, and whom it's about. It starts `later` seconds from now. */
    spell(look: Look, cast: Cast, later = 0) {
      if (look.elsewhere) { return; }
      const chime = ([null, "revealUncommon", "revealRare", "revealSuper"] as const)[look.tier - 1];
      if (chime) { audio.play(chime, { volume: 0.6, delay: later }); }
      if (look.kind === "gear") { audio.play("gradeCase", { volume: 0.5, delay: later + 0.25 }); }
      spells.play(look, cast, near(cast.seat), later);
    },

    /** Horizon's Edge: a black hole opens behind these monsters, and `land` is called as a cut of light goes through them all. */
    sever(ids: number[], land: () => void) {
      severing.start(ids, () => {
        const all = ids.map(chestOf).filter((at) => at !== null);
        return all.length ? all.reduce((sum, at) => sum.addScaledVector(at, 1 / all.length), new Vector3()) : null;
      }, land);
    },

    /** Swings the camera low around the winning monster, then bursts the moon in its color. */
    startFinisher(match: Match) {
      const team = match.monsters.filter((m) => m.owner === match.winner && m.zone !== DOCK);
      const hero = team.find((m) => m.zone === match.winMoon) ?? team[0];
      if (!hero || !pieces.has(hero.id)) { return; }
      mode = "finisher";
      const color = colorOf(CARDS[hero.card]);
      finisher = { focus: new Vector3().copyFrom(pieces.get(hero.id).target), moon: hero.zone, color, time: 0, burst: false };
    },
    /** 0 to 1 while speed lines should show. */
    finisherFreeze: () => (finisher && finisher.time > 0.5 && !finisher.burst ? Math.min(1, (finisher.time - 0.5) * 5) : 0),

    /** Canvas position of a point above a monster's head, or of a moon. */
    pieceOnScreen(id: number, up = 1.25): Point | null {
      const piece = standing(id);
      return piece ? view.worldToScreen(scratch.copyFrom(piece.node.position).add({ x: 0, y: piece.height * up, z: 0 }), screen) : null;
    },
    moonOnScreen: (moon: number) => view.worldToScreen(scratch.set(MOON_X[moon], 0.1, 0), screen),
    pointOnScreen: (x: number, y: number, z: number) => view.worldToScreen(scratch.set(x, y, z), screen),

    /** Which zone a screen position is over: a moon, your dock, or null. */
    zoneAt(global: Point): number | null {
      const ray = view.screenToRay(global);
      const t = -ray.origin.y / ray.direction.y;
      if (!(t > 0)) { return null; }
      const x = ray.origin.x + ray.direction.x * t;
      const z = ray.origin.z + ray.direction.z * t;
      if (Math.abs(x) > TABLE.width / 2 + 0.3 || Math.abs(z) > 2) { return null; }
      if (z > 0.75) { return DOCK; }
      return z > -0.85 ? (x < 0 ? 0 : 1) : null;
    },

    /** Holds a monster under the pointer until the next frame without this call. */
    hold(id: number, global: Point) {
      const piece = pieces.get(id);
      const ray = view.screenToRay(global);
      if (!piece || ray.direction.y >= 0) { return; }
      const t = (0.22 - ray.origin.y) / ray.direction.y;
      piece.node.position.set(ray.origin.x + ray.direction.x * t, 0.22, ray.origin.z + ray.direction.z * t);
    },

    /** The loading screen opens: the camera moves in. */
    arrive() { entering = true; },

    update(dt: number, held: number | null) {
      time += dt;
      if (entering) { entrance = Math.max(0, entrance - dt / 1.8); }
      const ease = (speed: number) => 1 - Math.exp(-speed * dt);
      const slow = stop > 0 ? dt * 0.08 : dt;
      stop = Math.max(0, stop - dt);
      swarm.update(slow);
      denial.update(slow);
      severing.update(slow);
      thunder.update(dt); // it keeps moving while what it hits stands still
      spells.update(dt);
      for (const [id, piece] of pieces) {
        if (id !== held) {
          piece.node.position.addScaledVector(piece.target.subtract(piece.node.position, scratch), ease(9));
        }
        animate(piece, slow, dt);
      }
      for (let i = dying.length - 1; i >= 0; i--) {
        const piece = dying[i];
        piece.dying -= slow;
        if (piece.dying > 0) { animate(piece, slow, dt); } else { dying.splice(i, 1); explode(piece); }
      }
      for (let i = sparks.length - 1; i >= 0; i--) {
        const spark = sparks[i];
        spark.life -= slow;
        spark.velocity.y -= 4 * slow;
        const { position } = spark.mesh;
        position.addScaledVector(spark.velocity, slow);
        if (position.y < 0.02 && spark.velocity.y < 0 && Math.abs(position.x) < TABLE.width / 2 && Math.abs(position.z) < TABLE.depth / 2) {
          position.y = 0.02;
          spark.velocity.multiplyScalar(0.6);
          spark.velocity.y *= -0.8;
        }
        faceCamera(spark.mesh, spark.velocity, spark.size * Math.max(0.01, Math.min(1, spark.life * 2)));
        if (spark.life <= 0) { spark.mesh.destroy(); sparks.splice(i, 1); }
      }
      for (let i = ripples.length - 1; i >= 0; i--) {
        const { mesh, material, size } = ripples[i];
        const life = ripples[i].life -= slow * 2.4;
        if (life <= 0) { mesh.destroy(); material.destroy(); ripples.splice(i, 1); continue; }
        const width = size * (1 - life ** 3);
        mesh.scale.set(width * 1.4, width * 1.4, 1);
        material.alpha = life;
      }
      moons.forEach((entry, i) => {
        const { moon, ring } = entry;
        entry.jolt = Math.max(0, entry.jolt - dt * 2.2);
        const wobble = Math.sin(time * 38) * entry.jolt ** 2 * MOTION;
        moon.rotation.y = time * 0.08 * (i ? -1 : 1);
        moon.rotation.z = wobble * 0.12;
        moon.scale.set(1 + wobble * 0.05, 1 - wobble * 0.12, 1 + wobble * 0.05);
        ring.scale.set(1.15 + entry.jolt ** 2 * 0.16, 1.15 + entry.jolt ** 2 * 0.16, 1);
      });
      orbs.forEach((pile) => pile.forEach((orb, i) => {
        orb.glow += ((orb.lit ? 1 : 0) - orb.glow) * ease(7);
        orb.pop = Math.max(0, orb.pop - dt * 1.8);
        const pulse = Math.sin(time * 2.4 - i * 0.55) * MOTION;
        orb.ball.position.y = 0.05 + orb.glow * (0.05 + pulse * 0.012);
        orb.ball.scale = orb.flipped ? 0.1 + orb.glow * 0.035 + orb.pop ** 2 * 0.07 : 0.05;
        orb.ball.rotation.y = time * 0.5 + i;
        if (orb.trim) {
          orb.trim.visible = orb.flipped;
          orb.trim.position.copyFrom(orb.ball.position);
          orb.trim.scale = orb.ball.scale.x;
          orb.trim.rotation.y = time * 0.8 + i;
        }
        orb.halo.visible = orb.pool.visible = orb.glow > 0.03;
        const wide = (0.175 + pulse * 0.008 + orb.pop ** 2 * 0.12) * orb.glow;
        orb.halo.scale.set(wide * 1.45, wide * 1.45, 1);
        orb.pool.scale.set(0.42 * orb.glow, 0.42 * orb.glow, 1);
      }));
      extras.forEach((row) => row.forEach((gem, i) => { gem.rotation.y = time * 1.5 + i; gem.position.y = 0.075 + Math.sin(time * 3 + i) * 0.012 * MOTION; }));
      rattle = Math.max(0, rattle - dt * 1.6);
      mugs.forEach((mug, i) => {
        mug.position.y = Math.abs(Math.sin(time * 26 + i)) * rattle ** 2 * 0.05 * MOTION;
        mug.rotation.z = Math.sin(time * 41 + i) * rattle ** 2 * 0.1 * MOTION;
      });
      settling -= dt;
      const next = mode === "finisher" || entrance > 0 || settling > 0 ? null : ambience.tick(dt);
      if (next === "spaceship") {
        const { width, height } = app.screen;
        const { side, volume, delay } = ships.launch(OUTLOOK[mode === "lobby" ? "lobby" : "match"], width, height);
        audio.play(next, { volume, delay, pan: [-side * 0.6, side * 0.6] });
      } else if (next) {
        const place = Math.random() * 1.2 - 0.6;
        audio.play(next, { pan: [place, place] });
      }
      ships.update(dt, app.screen.width, app.screen.height);
      planet.children[0].rotation.y = time * 0.03;
      if (mode === "lobby") { planet.position.set(-4.5, -1, -14); lobby.update(dt); } else { planet.position.set(-1.9, -1.0, -8); }

      if (finisher) {
        finisher.time += dt;
        const { focus } = finisher;
        cameraGoal.set(focus.x + (focus.x > 0 ? -0.55 : 0.55), 0.3, focus.z + 1.35);
        lookGoal.set(focus.x, 0.24, focus.z);
        if (finisher.time > 1.7 && !finisher.burst) {
          finisher.burst = true;
          audio.play("hit");
          moons[finisher.moon].moon.visible = false;
          burst(new Vector3(MOON_X[finisher.moon], 0.2, 0), finisher.color, 90, 2.4);
          shake = 1;
        }
        if (finisher.time > 2.2) { cameraGoal.set(focus.x * 0.4, 1.3, 3.6); lookGoal.set(0, 0.3, -0.4); }
      } else if (mode === "lobby") {
        lobby.frame(cameraGoal, lookGoal, app.screen.width / app.screen.height, dt);
      } else {
        matchCamera();
      }
      if (entrance > 0) {
        const back = entrance ** 3 * MOTION;
        cameraGoal.y += back * 1.6;
        cameraGoal.z += back * 2.6;
      }
      const { camera } = view;
      const follow = cut ? 1 : ease(mode === "lobby" ? 8 : 4);
      cut = false;
      camera.position.addScaledVector(cameraGoal.subtract(camera.position, scratch), follow);
      look.addScaledVector(lookGoal.subtract(look, scratch), follow);
      shake = Math.max(0, shake - dt * 1.8);
      const quake = shake ** 2 * 0.045 * MOTION;
      camera.lookAt(scratch.set(look.x + Math.sin(time * 70) * quake, look.y + Math.cos(time * 57) * quake, look.z));
      punch = Math.max(0, punch - dt * 3.5);
      camera.fov = 40 - punch ** 2 * 1.6 * MOTION;
      // slides the table up, clear of the hand
      camera.viewOffset.y += ((mode === "match" ? -0.032 : 0) - camera.viewOffset.y) * ease(4);
    },
  };
}

/** The arena, with its light baked in by `scripts/art/arena.py`, and the mugs, which rattle. */
function buildRoom(world: Container3D, { arena, color, glow }: Baked) {
  const model = new Model3D({ source: arena, parent: world });
  model.materials = () => new Material3D({ baseColorTexture: color, roughness: 0.62, emissive: { color: 0xffffff, strength: 1.55, texture: glow } });
  model.traverse((node) => { if (node instanceof Mesh3D) { node.castShadow = false; } });
  return [["prop-mug-pink", -1.72, 0.3], ["prop-mug-teal", 1.72, -0.35]].map(([id, x, z]) => {
    const mug = buildModel(id as string);
    mug.position.set(x as number, 0, z as number);
    mug.scale.set(0.23, 0.25, 0.23);
    world.addChild(mug);
    return mug;
  });
}

/** Where ships pass, outside the café's window and behind the arena. */
const OUTLOOK: Record<"lobby" | "match", Outlook> = {
  lobby: { sill: new Vector3(0, 0.74, -4.4), top: new Vector3(0, 2.87, -4.4), near: -7, far: -11, shelf: new Vector3(2.82, 2.14, -4.1) },
  match: { sill: new Vector3(0, -0.88, -2.7), near: -4.2, far: -6 },
};

/** The nebula and the orbited planet, around the arena and outside the café's window. */
function buildSky(sky: Container3D, { sky: texture, rings }: Baked) {
  const dome = new Mesh3D({
    geometry: new SphereGeometry({ radius: 30, widthSegments: 48, heightSegments: 24 }), material: new FlatMaterial({ baseColorTexture: texture, doubleSided: true, extraBits: [starsBit] }), castShadow: false, parent: sky,
  });
  dome.rotation.y = 2.3;
  const planet = new Container3D({ parent: sky }), ball = new Mesh3D({ geometry: WORLD, material: planetSkin(0x7a4fd8, 0), castShadow: false, parent: planet });
  ball.scale.set(4.6, 4.6, 4.6);
  const ring = new Mesh3D({ geometry: SQUARE, material: new FlatMaterial({ baseColorTexture: rings, alphaMode: "blend", doubleSided: true }), castShadow: false, parent: planet });
  ring.rotation.set(-Math.PI / 2 + 0.3, 0.25, 0);
  ring.scale.set(9.6, 9.6, 1);
  planet.position.set(-1.9, -1.0, -8);
  return planet;
}
