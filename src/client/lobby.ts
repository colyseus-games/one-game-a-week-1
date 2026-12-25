import { Container3D, FlatMaterial, Material3D, Mesh3D, PlaneGeometry, Vector3, type View3D } from "@pixi/3d";
import { Container, Graphics, Point, type Text, type Texture } from "pixi.js";
import type { GuestState, LobbyState } from "../rooms/schema/LobbyState.js";
import {
  BIN, CASHIER, CHAIR, COFFEE, COFFEE_TIMES, CUP_IN_HAND, GRADER, GUEST_NAMES, LESSON, REACH, ROBOT, SIPS, SIP_SECONDS, SPOUTS, TABLES, TABLE_RADIUS, TACTICS_TABLE, atBin, atCoffee, atGrader, atLesson, atTactics, chairSpot, clearSpot, distance, isBrewing, readPreview, step, type Drink, type Preview, type Spot, type Walker,
} from "../shared/lobby.js";
import { CARDS, PLANETS, PLANET_IDS } from "../shared/cards.js";
import { buyPrice, type BoosterKind } from "../shared/collection.js";
import { PRIZED, TOP_GRADE, gradeName, readWare } from "../shared/grading.js";
import { ROBOT_HINGE, SHELVES } from "./cafeParts.js";
import { drawPack } from "./booster.js";
import { CARD_HEIGHT, CARD_WIDTH, type CardArt } from "./cardArt.js";
import { CAFE, light } from "./lights.js";
import { build, buildModel, eyes, pair, type Part } from "./models.js";
import { createPackShow, type PackShow, type Pictures } from "./packShow.js";
import { audio } from "./sound.js";
import { EARSHOT, OTHERS_STEPS } from "./soundConfig.js";
import { COLORS, label } from "./theme.js";
import { CASE_EDGE, gradeColor } from "./wear.js";

/** Something on the café floor a guest can walk up to and use. */
export type Target = { kind: "table"; table: number } | { kind: "cashier" } | { kind: "grader" } | { kind: "coffee" } | { kind: "bin" } | { kind: "lesson" } | { kind: "tactics" };

const INK = 0x1a1326, CREAM = 0xe9dff2, DARK = 0x2a1f3d;
const HOODIES = [0xd0503e, 0x3a78d8, 0x3f9f5c, 0x7a50dc, 0xd8903c, 0xd0588e, 0x2f9c9a];
const SKINS = [0xf2c8a4, 0x9adcb0, 0xc0a4f4, 0xf0a488, 0x9accf4];

/** What a guest wears on its head. */
const HATS: ((color: number, skin: number) => Part[])[] = [
  (color) => [ // a beanie with a bobble
    ["ball", color, [0, 0.8, -0.02], [0.44, 0.28, 0.42]],
    ["ball", CREAM, [0, 0.97, -0.02], [0.14, 0.14, 0.14]],
  ],
  (_, skin) => pair((s) => ["cone", skin, [s * 0.14, 0.92, 0], [0.17, 0.26, 0.1], [0, 0, -s * 0.25]]), // cat ears
  (_, skin) => [ // antennae with lights
    ...pair((s) => ["tube", skin, [s * 0.1, 0.92, 0], [0.03, 0.24, 0.03], [0, 0, -s * 0.3]]),
    ...pair((s) => ["ball", COLORS.lamp, [s * 0.14, 1.05, 0], [0.1, 0.1, 0.1], undefined, 1.5]),
  ],
  () => [ // a sprout
    ["tube", 0x3f8f4a, [0, 0.9, 0], [0.04, 0.14, 0.04]],
    ...pair((s) => ["ball", 0x5fd068, [s * 0.11, 0.98, 0], [0.24, 0.07, 0.13], [0, 0, s * 0.5]]),
  ],
  () => [ // headphones
    ["ring", INK, [0, 0.68, 0], [0.5, 0.7, 0.5], [Math.PI / 2, 0, 0]],
    ...pair((s) => ["tube", COLORS.pink, [s * 0.24, 0.66, 0], [0.18, 0.1, 0.18], [0, 0, Math.PI / 2], 0.5]),
  ],
];

/** Every name has its own look, so a guest is recognized from match to match. */
function lookOf(name: string): number {
  const i = GUEST_NAMES.indexOf(name);
  return i !== -1 ? i : [...name].reduce((sum, letter) => (sum * 31 + letter.codePointAt(0)) % 9973, 7);
}
const hoodieOf = (name: string) => HOODIES[lookOf(name) % HOODIES.length];
function guestParts(name: string): Part[] {
  const i = lookOf(name);
  const hoodie = hoodieOf(name), skin = SKINS[(i + Math.floor(i / 5)) % SKINS.length];
  return [
    ["tube", hoodie, [0, 0.26, 0], [0.34, 0.3, 0.3], undefined, undefined, "cloth"],
    ["ball", hoodie, [0, 0.4, 0], [0.36, 0.2, 0.32], undefined, undefined, "cloth"],
    // the hood in the neck, and a seam of light around the hem
    ["ring", hoodie, [0, 0.49, -0.01], [0.33, 0.6, 0.31], undefined, undefined, "cloth"],
    ["hoop", COLORS.teal, [0, 0.13, 0], [0.35, 1, 0.31], undefined, 1.1],
    ["box", CREAM, [0, 0.24, 0.15], [0.16, 0.09, 0.02]],
    ["ball", hoodie, [-0.2, 0.3, 0.03], [0.12, 0.26, 0.14], [0, 0, -0.35], undefined, "cloth"],
    ["ball", skin, [0, 0.66, 0], [0.44, 0.4, 0.4], undefined, undefined, "skin"],
    ...eyes(0.66, 0.18, 0.1, 0.075),
    ...HATS[i % HATS.length](hoodie, skin),
  ];
}
/** The arm that holds a cup, hanging from its shoulder. */
const ARM = (name: string): Part[] => [["ball", hoodieOf(name), [0, -0.1, 0], [0.12, 0.26, 0.14], undefined, undefined, "cloth"]];
const SHOULDER = { x: 0.166, y: 0.394, z: 0.03 }, ARM_LENGTH = 0.2, ARM_REST = 0.35;
const FEET = (side: number): Part[] => [["ball", 0x3a2c50, [side * 0.09, 0.06, 0.03], [0.14, 0.12, 0.2], undefined, undefined, "metal"]];

/** Where a cup stands under a spout, and where the coffee comes out. */
const TRAY = { y: 0.865, z: -2.76 }, SPOUT_Y = 1.12;
const GLASS = new FlatMaterial({ baseColor: 0xffe8d0, alphaMode: "blend", alpha: 0.05 });
/** On the floor a cup has to be seen from across the room. */
const DUSTY_GLASS = new FlatMaterial({ baseColor: 0xd8c4c8, alphaMode: "blend", alpha: 0.5 });
const STEAM = new FlatMaterial({ baseColor: CREAM, alphaMode: "blend", alpha: 0.4 });
const CUP_HEIGHT = 0.18;
/** How large the cup of each drink is. */
const CUP_SIZE: Record<Drink, number> = { espresso: 0.9, cappuccino: 1.3 };
/** An empty glass cup, standing on its origin. */
function emptyCup(drink: Drink, material = GLASS) {
  const cup = build([
    ["tube", CREAM, [0, 0.008, 0], [0.16, 0.016, 0.16]], ["ring", CREAM, [0, CUP_HEIGHT, 0], [0.155, 0.16, 0.155]], ["ring", CREAM, [0.1, 0.095, 0], [0.1, 0.3, 0.1], [Math.PI / 2, 0, 0]],
    ["tube", CREAM, [0, CUP_HEIGHT / 2, 0], [0.16, CUP_HEIGHT, 0.16]],
  ]);
  const glass = cup.children[3] as Mesh3D;
  glass.material = material;
  glass.castShadow = false;
  cup.scale = CUP_SIZE[drink];
  return cup;
}
/** A cup with coffee in it. A cappuccino has a thick head of milk with cocoa on it. */
function createCup(parent: Container3D, drink: Drink) {
  const node = emptyCup(drink), milky = drink === "cappuccino", head = milky ? 0.045 : 0.014;
  parent.addChild(node);
  const coffee = build([["tube", milky ? 0xa8602c : 0x7a2c08, [0, 0.5, 0], [0.142, 1, 0.142], undefined, 0.55]]);
  const foam = build([
    ["tube", milky ? CREAM : 0xe88a3c, [0, 0, 0], [0.144, head, 0.144], undefined, 0.7],
    ...(milky ? [["tube", 0xa8602c, [0, 0.004, 0], [0.07, head, 0.07], undefined, 0.55]] as Part[] : []),
  ]);
  const stream = build(pair((s) => ["tube", milky && s > 0 ? CREAM : 0x7a2c08, [s * 0.025, 0.5, 0], [0.02, 1, 0.02], undefined, 0.55]));
  const steam = build([0, 1, 2].map((): Part => ["ball", CREAM, [0, 0, 0], [0.05, 0.05, 0.05]]));
  node.addChild(coffee, foam, stream, steam);
  for (const puff of steam.children as Mesh3D[]) { puff.material = STEAM; }
  for (const part of [steam, stream]) { for (const mesh of part.children as Mesh3D[]) { mesh.castShadow = false; } }
  coffee.position.y = 0.016;
  return {
    node,
    drink,
    /** `level` is how full it is. `pour` is whether coffee runs into it, and `hot` 0 to 1 how much it steams. */
    show(level: number, pour: boolean, hot: number, time: number) {
      const height = Math.max(0.001, level * 0.14);
      coffee.visible = foam.visible = level > 0.01;
      coffee.scale.y = height;
      foam.position.y = 0.016 + height;
      stream.visible = pour;
      stream.position.y = 0.016 + height;
      stream.scale.y = (SPOUT_Y - TRAY.y) / CUP_SIZE[drink] - 0.016 - height;
      steam.visible = hot > 0.02;
      steam.children.forEach((puff, i) => {
        const rise = (time * 0.6 + i / 3) % 1, size = Math.sin(rise * Math.PI) * 0.075 * hot;
        (puff as Mesh3D).position.set(Math.sin(time * 2 + i * 2) * 0.03, CUP_HEIGHT + rise * 0.26, 0);
        (puff as Mesh3D).scale.set(size, size, size);
      });
    },
  };
}
type Cup = ReturnType<typeof createCup>;

/** Seconds a cup flies. */
const TOSS = 0.45;
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
/** 0 before `from` and 1 after `to`, smoothly. */
const ramp = (from: number, to: number, at: number) => { const k = Math.max(0, Math.min(1, (at - from) / (to - from))); return k * k * (3 - 2 * k); };

/** The colors of the two chairs' mugs, which stand for their sides. */
const CHAIR_COLORS = [COLORS.pink, COLORS.teal];

/** A match in miniature on the table: hands and deck, a pawn for each monster, and a glow around moons that are held. */
function previewParts({ hands, moons, pieces }: Preview): Part[] {
  const parts: Part[] = [["box", 0x241a38, [0, 0.49, 0], [0.09, 0.07, 0.12]], ["box", COLORS.lamp, [0, 0.528, 0], [0.05, 0.006, 0.08], undefined, 0.8]];
  hands.forEach((count, chair) => {
    const shown = Math.min(5, count);
    for (let i = 0; i < shown; i++) {
      const middle = i - (shown - 1) / 2, side = chair ? 1 : -1;
      parts.push(["box", i % 2 ? 0xd8c8e8 : CREAM, [side * (0.415 - Math.abs(middle) * 0.012), 0.465 + i * 0.006, middle * 0.055 - 0.03], [0.13, 0.008, 0.085], [0, side * -middle * 0.16, 0]]);
      parts.push(["box", CHAIR_COLORS[chair], [side * (0.415 - Math.abs(middle) * 0.012), 0.47 + i * 0.006, middle * 0.055 - 0.03], [0.07, 0.006, 0.04], [0, side * -middle * 0.16, 0], 0.6]);
    }
  });
  moons.forEach((chair, i) => {
    if (chair !== -1) { parts.push(["ring", CHAIR_COLORS[chair], [0, 0.47, i ? 0.17 : -0.17], [0.22, 0.3, 0.22], undefined, 1.5]); }
  });
  const taken: Record<string, number> = {};
  for (const { chair, zone, planet, cost } of pieces) {
    const slot = taken[`${chair}/${zone}`] ??= 0;
    if (slot > 3) { continue; }
    taken[`${chair}/${zone}`]++;
    const side = chair ? 1 : -1, size = 0.066 + cost * 0.004, color = PLANETS[PLANET_IDS[planet]]?.color ?? COLORS.lamp;
    const x = zone === -1 ? 0.3 : 0.14 + (slot >> 1) * 0.085;
    const z = zone === -1 ? slot * 0.085 - 0.2 : (zone ? 0.17 : -0.17) + (slot % 2 ? 0.045 : -0.045);
    parts.push(["cone", color, [side * x, 0.455 + size * 0.7, z], [size * 1.2, size * 1.4, size * 1.2]]);
    parts.push(["ball", color, [side * x, 0.455 + size * 1.5, z], [size, size, size], undefined, 0.5]);
  }
  return parts;
}

/** The button over a table to watch its match: a round badge, and the eye on it, which blinks. */
const BADGE: Part[] = [
  ["tube", DARK, [0, 0, 0], [0.54, 0.05, 0.54], [Math.PI / 2, 0, 0]],
  ["ring", COLORS.lamp, [0, 0, 0.01], [0.56, 0.6, 0.56], [Math.PI / 2, 0, 0], 1.3],
];
const EYE: Part[] = [
  ["ball", CREAM, [0, 0, 0.03], [0.32, 0.23, 0.05], undefined, 0.7],
  ...pair((s) => ["cone", CREAM, [s * 0.15, 0, 0.03], [0.15, 0.12, 0.04], [0, 0, -s * Math.PI / 2], 0.7]),
  ["ball", COLORS.teal, [0, 0, 0.06], [0.17, 0.17, 0.05], undefined, 0.9],
  ["ball", INK, [0, 0, 0.09], [0.09, 0.09, 0.03]],
  ["ball", CREAM, [0.03, 0.035, 0.11], [0.035, 0.035, 0.02], undefined, 1.2],
];

/** Where single cards stand, the best places first: on the counter, then on the shelf. */
const WARE_SPOTS = [
  ...[-1, -0.5, 0].map((x) => ({ x, y: 0.73, z: -2.84, counter: true })),
  // the coffee machine hides the left of the lower board
  ...[1, 0].flatMap((row) => Array.from({ length: 13 }, (_, i) => ({ x: (i - 6) * 0.41, y: SHELVES[row], z: -4.06, counter: false })).filter(({ x }) => row === 1 || x > -1)),
];
const WARE = { width: 0.32, height: 0.32 * (CARD_HEIGHT / CARD_WIDTH) };
const PICTURE = new PlaneGeometry({ width: 1, height: 1, flipV: true });
/** How someone sits: leaning in while it's their move, with a hop as it starts. */
interface Mood { lean: number; hop: number; active: boolean; }
const calm = (): Mood => ({ lean: 0, hop: 0, active: false });

/** Something said, or the dots of someone writing. Its origin is the middle of its lower edge. */
interface Bubble {
  node: Container;
  width: number;
  height: number;
  /** When it's gone, in `performance.now()` time: it also passes while the café isn't drawn. */
  until: number;
  /** 0 to 1, how far it has popped up. */
  grown: number;
}
/** How many things one guest said stay up (2 on phones), and the space between them. */
const MAX_BUBBLES = 3, BUBBLE_GAP = 5;
const ONLY_EMOJI = /^(?:\p{Extended_Pictographic}[\u200d\ufe0f\p{Emoji_Modifier}]*){1,3}$/u;

/** How high the barista's head is, for what it wears. */
const CAP_AT = 0.86;

interface Guest {
  /** What they said, oldest first, and the tail that points at them. */
  speech: Container;
  tail: Graphics;
  bubbles: Bubble[];
  dots: Bubble | null;
  /** How far the bubbles moved up to make room for others'. */
  lift: number;
  /** 1 just after saying something: they hop. */
  talk: number;
  mood: Mood;
  node: Container3D;
  body: Container3D;
  feet: Container3D[];
  arm: Container3D;
  cup: Cup | null;
  /** `coffee` and `sips` as last seen in the state, and when it was ordered and last sipped at in `performance.now()` time. */
  coffee: number;
  sips: number;
  orderedAt: number;
  sipAt: number;
  /** The last sip was heard. */
  heard: boolean;
  name: Text;
  look: string;
  turn: number;
  /** The booster they're opening, once they did that here. */
  show: PackShow | null;
  /** 0 to 1, how much it's walking, and where in its stride. */
  gait: number;
  stride: number;
}

/** The walkable café: draws the lobby's state, and moves your own guest ahead of the server's answer. */
export function createLobby(view: View3D, floorTexture: Texture) {
  const root = new Container3D({ parent: view.root });
  /** Names and notes, drawn in the interface's units. */
  const labels = new Container({ eventMode: "none" });
  /** Tails go behind all bubbles, so they never cross what someone else said. */
  const tails = new Container({ zIndex: 1 }), speeches = new Container({ zIndex: 2 });
  labels.sortableChildren = true;
  labels.addChild(tails, speeches);
  let size = { width: 1280, height: 720 }, zoom = 1;
  root.addChild(buildModel("room"));
  // the floor and the rug are painted, with the room's lights on them
  const floor = new Mesh3D({ geometry: PICTURE, material: new Material3D({ baseColorTexture: floorTexture, roughness: 0.42 }), castShadow: false, parent: root });
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0.002, 0.1);
  floor.scale.set(14.8, 9.2, 1);
  light(root, CAFE);
  // the kettle that never gets sold, on the counter's end
  const kettle = buildModel("cindra-g");
  kettle.position.set(2.44, 0.71, -3.2);
  kettle.scale.set(0.36, 0.36, 0.36);
  const cashier = buildModel("room-barista");
  cashier.position.set(CASHIER.x, 0.18, -3.72);
  const expert = buildModel("room-expert"), grading = buildModel("room-grading");
  expert.position.set(GRADER.x - 0.05, 0.18, -3.72);
  grading.position.set(GRADER.x, 0, -3);
  const machine = buildModel("room-machine");
  machine.position.set(COFFEE.x, 0, -3);
  const trash = buildModel("room-trash");
  trash.position.set(BIN.x, 0, -2.78);
  // the tables where the bot teaches: it sits on the right, and the chair on the left is free
  const school = ([[LESSON, "lesson", "Learn to play"], [TACTICS_TABLE, "tactics", "Advanced lessons"]] as const).map(([at, kind, name]) => {
    const table = buildModel("room-table"), sign = buildModel(`room-${kind}`), teacher = buildModel("room-barista");
    table.position.set(at.x, 0, at.z);
    sign.position.set(at.x, 0, at.z - 0.62);
    teacher.position.set(at.x + CHAIR, 0.2, at.z);
    teacher.rotation.y = -Math.PI / 2;
    teacher.scale = 0.85;
    root.addChild(table, sign, teacher);
    return { at, kind, name, teacher };
  });
  const cap = buildModel("room-cap");
  cap.position.set(0, CAP_AT, 0);
  school[1].teacher.addChild(cap);
  const mat = buildModel("room-mat");
  mat.position.set(ROBOT.x, 0, ROBOT.z);
  const robot = buildModel("room-robot"), lid = buildModel("room-lid");
  lid.position.set(0, ROBOT_HINGE.y, ROBOT_HINGE.z);
  robot.addChild(lid);
  robot.position.set(ROBOT.x, 0, ROBOT.z);
  /** Where it looks, and when it got its last bite in `performance.now()` time. */
  let robotTurn = 0, bitAt = -1e6;
  root.addChild(kettle, cashier, expert, grading, machine, trash, mat, robot);

  // --- cups on the floor ---
  const litter = new Map<string, { node: Container3D; puddle: Container3D | null }>();
  /** Cups in the air. Those on the floor stay where they land. */
  const tosses: { node: Container3D; from: Spot & { y: number }; to: Spot & { y: number }; start: number; end: "floor" | "trash" | "robot" }[] = [];
  let myFloor: string | null = null;
  /** How loud something is from where you are. Nothing in the café is heard from a match. */
  const loud = (at: Spot) => (labels.visible ? Math.max(0, 1 - distance(me, at) / EARSHOT) : 0);

  function toss(node: Container3D, from: Spot & { y: number }, to: Spot & { y: number }, end: "floor" | "trash" | "robot") {
    node.position.set(from.x, from.y, from.z);
    tosses.push({ node, from, to, start: performance.now(), end });
  }
  function syncLitter() {
    // what's there on arriving has been there before
    const fresh = myFloor === myId;
    state?.litter?.forEach((cup, id) => {
      if (litter.has(id)) { return; }
      const node = emptyCup(cup.drink, DUSTY_GLASS), size = CUP_SIZE[cup.drink];
      root.addChild(node);
      const at = { x: cup.x, y: 0.08 * size + 0.01, z: cup.z }, yaw = Number(id) * 2.4;
      node.rotation.set(0, yaw, Math.PI / 2);
      node.position.set(at.x, at.y, at.z);
      let puddle: Container3D | null = null;
      if (cup.spilled) {
        const color = cup.drink === "cappuccino" ? 0xc99a6c : 0x4a2618;
        puddle = build([["tube", color, [0, 0, 0], [0.42 * size, 0.006, 0.34 * size]], ["tube", color, [0.16 * size, 0, 0.1 * size], [0.2 * size, 0.005, 0.2 * size]]]);
        puddle.position.set(at.x - Math.cos(yaw) * CUP_HEIGHT * size, 0.024, at.z + Math.sin(yaw) * CUP_HEIGHT * size);
        root.addChild(puddle);
      }
      litter.set(id, { node, puddle });
      const thrower = fresh && [...guests.values()].find((g) => g.cup && distance(g.node.position, at) < 1.2);
      if (thrower) { toss(node, { x: thrower.node.position.x, y: 0.35, z: thrower.node.position.z }, at, "floor"); }
    });
    for (const [id, { node, puddle }] of litter) {
      if (state?.litter?.has(id)) { continue; }
      litter.delete(id);
      puddle?.destroy({ children: true });
      const flying = tosses.findIndex((t) => t.node === node);
      if (flying !== -1) { tosses.splice(flying, 1); }
      if (state && fresh) {
        bitAt = performance.now();
        const { x, y, z } = node.position;
        toss(node, { x, y, z }, { x: robot.position.x, y: 0.28, z: robot.position.z }, "robot");
        robotTurn = Math.atan2(x - robot.position.x, z - robot.position.z);
      } else { node.destroy({ children: true }); }
    }
    myFloor = state ? myId : null;
  }
  function updateTosses() {
    const now = performance.now();
    for (let i = tosses.length - 1; i >= 0; i--) {
      const { node, from, to, start, end } = tosses[i], k = Math.min(1, (now - start) / 1000 / TOSS);
      if (end === "robot") { to.x = robot.position.x; to.z = robot.position.z; } // it may still be rolling
      node.position.set(mix(from.x, to.x, k), mix(from.y, to.y, k) + Math.sin(k * Math.PI) * 0.45, mix(from.z, to.z, k));
      node.rotation.z = Math.PI / 2 - (1 - k) * 5;
      if (k < 1) { continue; }
      tosses.splice(i, 1);
      audio.play(end === "floor" ? "cupDrop" : "cupTrash", { volume: loud(to) });
      if (end !== "floor") { node.destroy({ children: true }); }
    }
  }
  function updateRobot(dt: number) {
    if (!state?.robot) { return; }
    const dx = state.robot.x - robot.position.x, dz = state.robot.z - robot.position.z;
    const ease = Math.hypot(dx, dz) > 2 ? 1 : 1 - Math.exp(-10 * dt);
    const speed = Math.hypot(dx, dz) * ease / Math.max(dt, 0.001);
    const bite = (performance.now() - bitAt) / 1000, chewing = bite < ROBOT.chew;
    if (!chewing) { robotTurn = speed > 0.15 ? Math.atan2(dx, dz) : Math.hypot(state.robot.x - ROBOT.x, state.robot.z - ROBOT.z) < 0.05 ? 0 : robotTurn; }
    const turn = Math.atan2(Math.sin(robotTurn - robot.rotation.y), Math.cos(robotTurn - robot.rotation.y));
    robot.rotation.y += turn * (1 - Math.exp(-10 * dt));
    robot.position.set(robot.position.x + dx * ease, speed > 0.15 ? Math.abs(Math.sin(time * 14)) * 0.015 : 0, robot.position.z + dz * ease);
    // wide open until the cup is in, then it munches
    const open = !chewing ? 0 : bite < TOSS ? 0.95 : Math.abs(Math.sin((bite - TOSS) * 13)) * 0.3 * ramp(ROBOT.chew, ROBOT.chew - 0.5, bite);
    lid.rotation.x += (-open - lid.rotation.x) * (1 - Math.exp(-25 * dt));
  }

  // --- what the cashier sells ---
  let art: CardArt | null = null;
  const pictures = new Map<string, { texture: Texture; material: FlatMaterial }>();
  const picture = (key: string, draw: () => Texture) => {
    let entry = pictures.get(key);
    if (!entry) {
      const texture = draw();
      pictures.set(key, entry = { texture, material: new FlatMaterial({ baseColorTexture: texture, alphaMode: "mask" }) });
    }
    return entry.material;
  };
  const packPicture = (kind: BoosterKind) => picture(`pack/${kind}`, () => { const g = new Graphics(); drawPack(g, kind); return art.photo(g, 256, 356); });
  const showPictures: Pictures = {
    pack: (kind) => { packPicture(kind); return pictures.get(`pack/${kind}`).texture; },
    async card(card, copy) {
      await art.ready([card]);
      return art.photo(art.view(card, copy), CARD_WIDTH + CASE_EDGE * 2, CARD_HEIGHT + CASE_EDGE * 2, 1.5);
    },
  };
  const wares = new Container3D({ parent: root });
  let shown: { ware: string; node: Container3D; sparks: Container3D | null; spot: typeof WARE_SPOTS[number] }[] = [];
  let stock: Record<string, number> = {};
  let restocked = false;

  function standing(material: FlatMaterial, width: number, height: number, copies: number) {
    const node = new Container3D();
    for (let i = 0; i < copies; i++) {
      const mesh = new Mesh3D({ geometry: PICTURE, material, castShadow: false, parent: node });
      mesh.scale.set(width, height, 1);
      mesh.position.set(i * 0.025, height / 2, -i * 0.02);
      mesh.rotation.z = -i * 0.05;
    }
    node.rotation.x = -0.16;
    return node;
  }
  const wareOf = (ware: string) => {
    const { card, copy } = readWare(ware);
    return { card, copy, prized: copy.graded && copy.grade >= PRIZED };
  };
  /** Puts single cards out: high grades first, then what costs the most. New pictures are drawn one per frame, so nothing stalls. */
  function arrangeWares() {
    if (!restocked || !art) { return; }
    const value = (ware: string) => { const { card, copy, prized } = wareOf(ware); return (prized ? copy.grade * 1e6 : 0) + buyPrice(card, copy); };
    const wanted = Object.keys(stock).sort((a, b) => value(b) - value(a) || (a < b ? -1 : 1)).slice(0, WARE_SPOTS.length);
    const fresh = wanted.find((ware) => !pictures.has(ware));
    if (fresh) {
      const { card, copy } = wareOf(fresh);
      picture(fresh, () => art.photo(art.view(card, copy), CARD_WIDTH + CASE_EDGE * 2, CARD_HEIGHT + CASE_EDGE * 2));
      return;
    }
    restocked = false;
    for (const { node } of shown) { node.destroy({ children: true }); }
    const wide = 1 + (CASE_EDGE * 2) / CARD_WIDTH, high = 1 + (CASE_EDGE * 2) / CARD_HEIGHT;
    shown = wanted.map((ware, i) => {
      const spot = WARE_SPOTS[i], { card, copy, prized } = wareOf(ware), { rarity } = CARDS[card];
      const node = new Container3D();
      const cards = standing(pictures.get(ware).material, WARE.width * wide, WARE.height * high, copy.graded ? 1 : Math.min(3, stock[ware]));
      // the picture has room for a case around the card, which one without a case would float above
      cards.position.y = copy.graded ? 0 : -WARE.height * (high - 1) / 2;
      node.addChild(cards);
      node.position.set(spot.x, spot.y, spot.z);
      if (spot.counter) { node.scale.set(1.12, 1.12, 1.12); }
      let sparks: Container3D | null = null;
      if (prized) {
        // on a stand of its own, with a halo, and stars around a 10
        const color = gradeColor(copy.grade), top = copy.grade === TOP_GRADE;
        cards.position.y = 0.05;
        node.addChild(build([
          ["tube", 0x241a38, [0, 0.025, 0.02], [0.36, 0.05, 0.2]], ["tube", color, [0, 0.055, 0.02], [0.32, 0.015, 0.17], undefined, 1.8],
          ["hoop", color, [0, 0.32, -0.11], [0.56, 2, 0.56], [Math.PI / 2 - 0.16, 0, 0], top ? 2 : 1.2],
        ]));
        if (top) {
          sparks = build([0, 1, 2, 3].map((i): Part => ["gem", color, [Math.cos(i * Math.PI / 2) * 0.25, 0.12 + i * 0.13, Math.sin(i * Math.PI / 2) * 0.14], [0.045, 0.07, 0.045], undefined, 2]));
          node.addChild(sparks);
        }
      } else if (rarity === "rare" || rarity === "super") {
        // a glowing stand, so they stand out
        node.addChild(build([["box", rarity === "super" ? COLORS.violet : COLORS.lamp, [0, 0.012, 0.03], [WARE.width, 0.024, 0.07], undefined, 1.6]]));
      }
      wares.addChild(node);
      return { ware, node, spot, sparks };
    });
    // there are too many kinds to keep all of their pictures
    for (const [key, { texture, material }] of pictures) {
      if (key.startsWith("pack/") || wanted.includes(key)) { continue; }
      pictures.delete(key);
      material.destroy();
      texture.destroy(true);
    }
  }

  const note = (size: number, fill = COLORS.text) => {
    const text = label("", size, { fontWeight: "800", fill, align: "center", stroke: { color: COLORS.space, width: 6 } });
    text.anchor.set(0.5, 1);
    labels.addChild(text);
    return text;
  };
  const tables = TABLES.map(({ x, z }) => {
    const model = buildModel("room-table");
    model.position.set(x, 0, z);
    const bot = buildModel("room-barista");
    bot.scale = 0.85;
    root.addChild(model, bot);
    return { model, bot, mood: calm(), text: note(15), shown: "", preview: null as Container3D | null };
  });
  const badge = new Container3D({ parent: root });
  const eye = build(EYE);
  badge.addChild(build(BADGE), eye);
  for (const mesh of [...eye.children, ...badge.children[0].children] as Mesh3D[]) { mesh.castShadow = false; }
  badge.rotation.x = -0.6;
  /** The table it's over, how far it has popped up, and whether the mouse is on it. */
  let badgeTable = -1, badgeSize = 0, pointed = false;
  const cashierNote = note(16, COLORS.lamp);
  const expertNote = note(16, COLORS.teal);
  const coffeeNote = note(16, COLORS.lamp);
  const schoolNotes = school.map(({ kind }) => note(16, kind === "lesson" ? COLORS.teal : COLORS.pink));
  let remark = "", remarkTime = 0;
  const wareNote = note(17);
  wareNote.zIndex = 3;

  const hoop = (color: number, size: number) => {
    const mesh = build([["hoop", color, [0, 0.03, 0], [size, 1, size], undefined, 1.6]]).children[0] as Mesh3D;
    root.addChild(mesh);
    return mesh;
  };
  const mine = hoop(COLORS.teal, 0.6), marker = hoop(COLORS.teal, 0.36), usable = hoop(COLORS.lamp, 2.3);
  const blob = new FlatMaterial({ baseColor: COLORS.teal, alphaMode: "blend", alpha: 0.25 });
  const glow = build([["tube", COLORS.teal, [0, 0.025, 0], [0.56, 0.006, 0.56]]]).children[0] as Mesh3D;
  glow.material = blob;
  root.addChild(glow);

  const guests = new Map<string, Guest>();
  const me: Walker = { x: 0, z: 1, dx: 0, dz: 0, goal: null };
  let state: LobbyState | null = null;
  let myId = "";
  /** Seconds since my guest last moved by itself. */
  let still = 0;
  let time = 0;
  const focus = new Vector3(0, 0, 0.6);
  let close = 0;
  const scratch = new Vector3(), screen = new Point();

  const self = () => state?.guests.get(myId);
  const seated = () => (self()?.table ?? -1) !== -1;

  function near(): Target | null {
    if (!self() || seated()) { return null; }
    if (atCoffee(me)) { return { kind: "coffee" }; }
    if (atBin(me) && self().coffee === CUP_IN_HAND) { return { kind: "bin" }; }
    if (distance(me, CASHIER) < REACH) { return { kind: "cashier" }; }
    if (atGrader(me)) { return { kind: "grader" }; }
    if (atLesson(me)) { return { kind: "lesson" }; }
    if (atTactics(me)) { return { kind: "tactics" }; }
    let best = -1;
    TABLES.forEach((t, i) => {
      if (distance(t, me) < REACH && state.tables[i]?.status !== "playing" && (best === -1 || distance(t, me) < distance(TABLES[best], me))) { best = i; }
    });
    return best === -1 ? null : { kind: "table", table: best };
  }

  /** The table close by where a match can be watched, or -1. */
  function watchable(): number {
    if (!self() || seated()) { return -1; }
    let best = -1;
    TABLES.forEach((t, i) => {
      if (distance(t, me) < REACH && state.tables[i]?.status === "playing" && state.tables[i].preview && (best === -1 || distance(t, me) < distance(TABLES[best], me))) { best = i; }
    });
    return best;
  }

  /** Moves a sitting body: `rest` is how high it is otherwise. */
  function sit(body: Container3D, mood: Mood, active: boolean, rest: number, dt: number) {
    if (active && !mood.active) { mood.hop = 1; }
    mood.active = active;
    mood.hop = Math.max(0, mood.hop - dt * 2.5);
    mood.lean += ((active ? 1 : 0) - mood.lean) * (1 - Math.exp(-6 * dt));
    body.position.y = rest + Math.sin(mood.hop * Math.PI) * 0.12;
    body.rotation.x = mood.lean * (0.2 + Math.sin(time * 3.2) * 0.05);
  }

  function updateBadge(dt: number) {
    const table = watchable();
    if (table !== -1) { badgeTable = table; }
    badgeSize += ((table === -1 ? 0 : pointed ? 1.18 : 1) - badgeSize) * (1 - Math.exp(-14 * dt));
    badge.visible = badgeTable !== -1 && badgeSize > 0.02;
    if (!badge.visible) { return; }
    const { x, z } = TABLES[badgeTable];
    badge.position.set(x, 1.12 + Math.sin(time * 2.4) * 0.03, z);
    badge.scale.set(badgeSize, badgeSize, badgeSize);
    eye.scale.y = time % 3.4 < 0.16 ? 0.12 : 1;
  }

  function place(text: Text, x: number, y: number, z: number) {
    const p = view.worldToScreen(scratch.set(x, y, z), screen);
    text.visible = p !== null && text.text !== "";
    if (p) { labels.toLocal(p, undefined, text.position); }
  }

  function addGuest(name: string, at: Spot): Guest {
    const node = new Container3D({ parent: root });
    const body = build(guestParts(name));
    const feet = [-1, 1].map((side) => build(FEET(side)));
    const arm = build(ARM(name));
    arm.position.copyFrom(SHOULDER);
    arm.rotation.z = ARM_REST;
    body.addChild(arm);
    node.addChild(body, ...feet);
    node.position.set(at.x, 0, at.z);
    const speech = new Container(), tail = new Graphics();
    tails.addChild(tail);
    speeches.addChild(speech);
    return { speech, tail, bubbles: [], dots: null, lift: 0, talk: 0, node, body, feet, arm, cup: null, coffee: 0, sips: 0, orderedAt: 0, sipAt: 0, heard: true, mood: calm(), name: note(16), look: name, turn: 0, show: null, gait: 0, stride: 0 };
  }
  function removeGuest(id: string) {
    const guest = guests.get(id);
    guest.show?.destroy();
    guest.node.destroy({ children: true });
    guest.name.destroy();
    guest.speech.destroy({ children: true });
    guest.tail.destroy();
    guests.delete(id);
  }

  const speechColor = (id: string, guest: Guest) => (id === myId ? COLORS.teal : hoodieOf(guest.look));

  function addBubble(guest: Guest, content: Container, color: number, until: number): Bubble {
    const width = Math.max(44, content.width + 28), height = content.height + 16;
    const node = new Container({ scale: 0 });
    node.addChild(new Graphics().roundRect(-width / 2, -height, width, height, Math.min(18, height / 2)).fill(CREAM).stroke({ width: 3, color }));
    content.position.set(0, -height / 2);
    node.addChild(content);
    guest.speech.addChild(node);
    return { node, width, height, until, grown: 0 };
  }

  function addDots(guest: Guest, color: number): Bubble {
    const dots = new Container();
    for (const x of [-11, 0, 11]) { dots.addChild(new Graphics({ x }).circle(0, 0, 3.5).fill(0x6e5a78)); }
    return addBubble(guest, dots, color, Infinity);
  }

  /** Puts everyone's bubbles over their heads. Where they'd cover each other, those of who stands further back move up. */
  function updateSpeech(dt: number) {
    const now = performance.now();
    const placed: { left: number; right: number; top: number; bottom: number }[] = [];
    const speakers: [string, Guest][] = [];
    for (const [id, guest] of guests) {
      const { bubbles } = guest;
      while (bubbles.length && (bubbles[0].until <= now || bubbles.length > (zoom > 1.2 ? 2 : MAX_BUBBLES))) { bubbles.shift().node.destroy({ children: true }); }
      const typing = id !== myId && !!state?.guests.get(id)?.typing;
      if (typing && !guest.dots) { guest.dots = addDots(guest, speechColor(id, guest)); }
      if (!typing && guest.dots) { guest.dots.node.destroy({ children: true }); guest.dots = null; }
      guest.speech.visible = guest.tail.visible = guest.name.visible && (bubbles.length > 0 || guest.dots !== null);
      if (guest.speech.visible) { speakers.push([id, guest]); } else { guest.lift = 0; }
    }
    speakers.sort(([a, { name: one }], [b, { name: other }]) => Number(b === myId) - Number(a === myId) || other.y - one.y);
    for (const [id, guest] of speakers) {
      const { name, tail, dots } = guest;
      const column = dots ? [...guest.bubbles, dots] : [...guest.bubbles];
      const width = Math.max(...column.map((b) => b.width));
      let height = column.reduce((sum, b) => sum + b.height + BUBBLE_GAP, 0);
      const tip = { x: name.x, y: name.y - name.height - 1 };
      const x = Math.max(width / 2 + 10, Math.min(size.width - width / 2 - 10, tip.x));
      const start = Math.min(tip.y - 11, size.height - 180);
      const box = { left: x - width / 2 - 4, right: x + width / 2 + 4, top: 0, bottom: start };
      for (;;) {
        box.top = box.bottom - height;
        const other = placed.find((o) => o.left < box.right && o.right > box.left && o.top < box.bottom && o.bottom > box.top);
        if (!other) { break; }
        box.bottom = other.top - 4;
      }
      // no room up there: the oldest go early
      while (box.bottom - height < 10 && column.length > 1) {
        height -= column.shift().height + BUBBLE_GAP;
        const old = guest.bubbles.shift();
        old.node.destroy({ children: true });
      }
      box.bottom = Math.max(box.bottom, height + 10);
      box.top = box.bottom - height;
      placed.push(box);
      guest.lift += (start - box.bottom - guest.lift) * (1 - Math.exp(-12 * dt));
      const bottom = start - guest.lift;

      let above = 0;
      for (const b of [...column].reverse()) {
        const fresh = b.grown === 0;
        b.grown = Math.min(1, b.grown + dt * 5);
        const y = bottom - above;
        // a new one appears in place, and pushes the older ones up
        b.node.position.set(x, fresh ? y : y + (b.node.y - y) * Math.exp(-14 * dt));
        b.node.scale.set(b.grown + Math.sin(b.grown * Math.PI) * 0.22);
        b.node.alpha = Math.min(1, (b.until - now) / 400);
        above += b.height + BUBBLE_GAP;
      }
      dots?.node.children[1].children.forEach((dot, i) => { dot.y = Math.min(0, Math.sin(time * 7 - i * 0.9)) * 5; });
      const last = column[column.length - 1];
      const base = Math.max(x - last.width / 2 + 18, Math.min(x + last.width / 2 - 18, tip.x));
      tail.clear().poly([base - 8, bottom - 1, base + 8, bottom - 1, tip.x, tip.y]).fill(speechColor(id, guest));
      tail.alpha = last.node.alpha * last.grown;
    }
  }

  function moveMe(dt: number) {
    const server = self();
    if (!server || server.away) { me.goal = null; return; }
    if (seated()) { me.x = server.x; me.z = server.z; me.goal = null; return; }
    if (isBrewing(server.coffee)) {
      const pull = 1 - Math.exp(-10 * dt);
      me.x += (server.x - me.x) * pull;
      me.z += (server.z - me.z) * pull;
      return;
    }
    const moving = me.dx || me.dz || me.goal;
    step(me, dt);
    still = moving ? 0 : still + dt;
    // the server is a moment behind while walking, so only a large gap is a mistake then
    const gap = distance(me, server);
    const pull = gap > 2 ? 1 : 1 - Math.exp(-dt * (still > 0.3 ? 8 : gap > 0.9 ? 3 : 0));
    me.x += (server.x - me.x) * pull;
    me.z += (server.z - me.z) * pull;
  }

  /** The cup under the spout, then in the guest's hand, and the sips. Runs on the clock, so it's in time on slow devices too. */
  function updateCoffee(guest: Guest, { coffee, drink, sips }: GuestState) {
    const { full, taken } = COFFEE_TIMES;
    const { node, body, arm } = guest;
    const now = performance.now();
    if (coffee !== guest.coffee) {
      if (isBrewing(coffee)) { guest.orderedAt = now; audio.play("coffeeMachine", { volume: loud(node.position) }); } else if (coffee) { guest.orderedAt = Math.min(guest.orderedAt, now - taken * 1000); }
      if (!coffee || guest.cup?.drink !== drink) {
        guest.cup?.node.destroy({ children: true });
        guest.cup = coffee ? createCup(node, drink) : null;
        guest.sips = sips;
        guest.sipAt = 0;
        arm.rotation.set(0, 0, ARM_REST);
        arm.scale.y = 1;
      }
      if (!coffee && atBin(node.position)) {
        const thrown = emptyCup(drink, DUSTY_GLASS);
        root.addChild(thrown);
        toss(thrown, { x: node.position.x, y: 0.35, z: node.position.z }, { x: BIN.x, y: 0.5, z: -2.78 }, "trash");
      }
      guest.coffee = coffee;
    }
    const { cup } = guest;
    if (!cup) { return; }
    if (sips !== guest.sips) {
      guest.sips = sips;
      guest.sipAt = now;
      guest.heard = false;
    }

    const t = (now - guest.orderedAt) / 1000;
    const into = (now - guest.sipAt) / 1000 / SIP_SECONDS[drink];
    const raised = ramp(0, 0.25, into) - ramp(0.75, 1, into);
    const level = (sips + 1 - ramp(0.25, 0.75, into)) / SIPS[drink];
    if (!guest.heard && into > 0.22) {
      guest.heard = true;
      audio.play("sip", { volume: loud(node.position) });
    }
    cup.show(isBrewing(coffee) ? ramp(0, 1, t / full) : level, isBrewing(coffee) && t > 0.25 && t < full - 0.1, ramp(1, full, t) * level, time);

    // in the hand, or at the mouth
    const bob = body.position.y;
    const at = { x: mix(0.2, 0.03, raised), y: mix(0.27, 0.5, raised) + bob, z: mix(0.27, 0.31, raised) };
    const held = isBrewing(coffee) || t < taken ? ramp(full, taken, t) : 1;
    if (held < 1) {
      const dx = COFFEE.x + SPOUTS[isBrewing(coffee) ? coffee - 1 : node.position.x < COFFEE.x ? 0 : 1] - node.position.x, dz = TRAY.z - node.position.z;
      const cos = Math.cos(guest.turn), sin = Math.sin(guest.turn);
      at.x = mix(dx * cos - dz * sin, at.x, held);
      at.y = mix(TRAY.y, at.y, held);
      at.z = mix(dx * sin + dz * cos, at.z, held);
    }
    cup.node.position.copyFrom(at);
    cup.node.rotation.set(-0.75 * raised, held < 1 ? -guest.turn * (1 - held) : 0, 0);
    body.rotation.x -= raised * 0.12;

    // the arm points at the cup, and stretches a little to get there
    const reach = ramp(full - 0.35, full, t);
    const dx = at.x + 0.03 - SHOULDER.x, dy = at.y + 0.07 - bob - SHOULDER.y, dz = at.z - 0.06 - SHOULDER.z;
    const length = Math.hypot(dx, dy, dz);
    arm.rotation.set(reach * Math.atan2(-dz, -dy), 0, mix(ARM_REST, Math.asin(dx / length), reach));
    arm.scale.y = mix(1, Math.min(2.2, length / ARM_LENGTH), reach);
  }

  function animate(id: string, guest: Guest, dt: number) {
    const s = state.guests.get(id);
    const { node, body, feet } = guest;
    const sitting = s.table !== -1;
    const at = id === myId ? me : s;
    const from = { x: node.position.x, z: node.position.z };
    const ease = id === myId || distance(at, from) > 2 || sitting ? 1 : 1 - Math.exp(-14 * dt);
    const dx = (at.x - from.x) * ease, dz = (at.z - from.z) * ease;
    const speed = sitting || ease === 1 && id !== myId ? 0 : Math.hypot(dx, dz) / Math.max(dt, 0.001);
    node.position.set(from.x + dx, sitting ? 0.2 : 0, from.z + dz);
    let heading = guest.turn;
    if (sitting) { heading = s.chair ? -Math.PI / 2 : Math.PI / 2; } else if (isBrewing(s.coffee)) { heading = Math.PI; } else if (speed > 0.4) { heading = Math.atan2(dx, dz); }
    // whoever just took their cup turns to the room, so everyone sees them drink
    else if ((guest.cup && atCoffee(node.position)) || guest.show?.busy()) { heading = 0; }
    const turn = Math.atan2(Math.sin(heading - guest.turn), Math.cos(heading - guest.turn));
    guest.turn += turn * (1 - Math.exp(-12 * dt));
    node.rotation.y = guest.turn;
    guest.gait += ((speed > 0.4 ? 1 : 0) - guest.gait) * (1 - Math.exp(-12 * dt));
    const before = guest.stride;
    guest.stride += dt * 13;
    // a foot comes down twice per stride
    if (guest.gait > 0.5 && !sitting && Math.floor(before / Math.PI) !== Math.floor(guest.stride / Math.PI)) { audio.play("step", { volume: loud(node.position) * (id === myId ? 1 : OTHERS_STEPS) }); }
    const swing = Math.sin(guest.stride) * guest.gait;
    body.position.y = Math.abs(Math.cos(guest.stride)) * guest.gait * 0.06 + 0.04;
    body.rotation.z = swing * 0.07;
    if (sitting) { sit(body, guest.mood, state.tables[s.table]?.turn === s.chair, 0.04, dt); } else { body.rotation.x = 0; }
    guest.talk = Math.max(0, guest.talk - dt * 3);
    body.position.y += Math.sin(guest.talk * Math.PI) * 0.12;
    body.scale.y = 1 + Math.sin(time * 2.4 + guest.look.length) * 0.015;
    feet.forEach((foot, i) => {
      const side = i ? 1 : -1;
      foot.position.set(0, Math.max(0, swing * side) * 0.08, sitting ? 0.12 : swing * side * 0.12);
    });
    updateCoffee(guest, s);
    if (art && !guest.show && (s.pack || s.prize)) { guest.show = createPackShow(root, body, showPictures); }
    body.rotation.y = 0;
    if (guest.show) {
      const { up, roll, spin } = guest.show.update(s, node.position, dt, labels.visible ? loud(node.position) : 0, id === myId);
      node.position.y += up;
      body.rotation.z += roll;
      body.rotation.y = spin;
    }
    const prize = guest.show?.prize();
    guest.name.text = s.away ? `${s.name}\nin a match` : prize ? `${s.name} pulled\n${CARDS[prize].name}!` : s.pack ? `${s.name}\nopens a booster` : s.trading ? `${s.name}\ntrades cards` : s.name;
    guest.name.style.fill = id === myId ? COLORS.teal : COLORS.text;
    // names would cover the cup under the spout, so they go above the machine
    if (isBrewing(s.coffee)) { place(guest.name, node.position.x, 1.66 + s.coffee * 0.2, -3); } else { place(guest.name, node.position.x, sitting ? 1.4 : 1.18, node.position.z); }
  }

  return {
    root,
    labels,
    near,

    /** Shows this state from now on. Null while there's no connection. */
    sync(next: LobbyState | null, id: string) {
      state = next;
      const known = myId === id && guests.has(id);
      myId = id;
      for (const key of guests.keys()) {
        if (!state?.guests.has(key) || state.guests.get(key).name !== guests.get(key).look) { removeGuest(key); }
      }
      state?.guests.forEach((s, key) => { if (!guests.has(key)) { guests.set(key, addGuest(s.name, s)); } });
      const s = self();
      if (s && !known) { Object.assign(me, { x: s.x, z: s.z, goal: null }); }
      syncLitter();
    },

    /** The cup your guest has in hand, or waits for at the machine. */
    cup() {
      const { coffee = 0, drink, sips } = self() ?? {};
      return coffee ? { brewing: isBrewing(coffee), drink, sips } : null;
    },
    /** Whether your guest is in the café. */
    joined: () => self() !== undefined,

    /** The direction held on the keyboard. */
    steer(dx: number, dz: number) { Object.assign(me, { dx, dz }); if (dx || dz) { me.goal = null; } },
    /** Walks to the nearest place to stand, and returns it. */
    walkTo(spot: Spot): Spot { return me.goal = clearSpot(spot); },
    /** Where to stand to use something: the side you come from. */
    approach(target: Target): Spot {
      if (target.kind === "cashier") { return CASHIER; }
      if (target.kind === "grader") { return GRADER; }
      if (target.kind === "coffee") { return COFFEE; }
      if (target.kind === "bin") { return BIN; }
      if (target.kind === "lesson") { return clearSpot(LESSON); }
      if (target.kind === "tactics") { return clearSpot(TACTICS_TABLE); }
      const t = TABLES[target.table];
      const d = Math.max(0.1, distance(me, t));
      return { x: t.x + ((me.x - t.x) / d) * TABLE_RADIUS * 0.9, z: t.z + ((me.z - t.z) / d) * TABLE_RADIUS * 0.9 };
    },
    arrived: () => me.goal === null,

    /** Who already sits at a table. */
    sitter: (table: number) => [...(state?.guests.values() ?? [])].find((g) => g.table === table)?.name,

    watchable,
    /** The table whose eye is under a screen position, or -1. */
    eyeUnder(global: Point): number {
      const table = watchable();
      pointed = false;
      if (table === -1 || badgeTable !== table || badgeSize < 0.5) { return -1; }
      const { x, y, z } = badge.position;
      const middle = view.worldToScreen(scratch.set(x, y, z), screen)?.clone();
      const edge = view.worldToScreen(scratch.set(x + 0.32, y, z), screen);
      pointed = !!middle && !!edge && Math.hypot(middle.x - global.x, middle.y - global.y) < Math.max(24, edge.x - middle.x);
      return pointed ? table : -1;
    },

    /** Fills the shelf with boosters, once cards can be drawn. */
    furnish(cards: CardArt) {
      art = cards;
      // pairs of each planet's, with an energy booster between them
      const places: [BoosterKind, number[]][] = [...PLANET_IDS.map((id, i): [BoosterKind, number[]] => [id, [-0.24, 0.24].map((x) => [-2.26, -0.94, 0.94, 2.26][i] + x)]), ["energy", [-1.6, 1.6]]];
      for (const [kind, spots] of places) {
        const pack = packPicture(kind);
        for (const x of spots) {
          const node = standing(pack, 0.36, 0.5, 2);
          node.position.set(x, SHELVES[2], -4.06);
          wares.addChild(node);
        }
      }
    },
    /** How many of each single card the cashier has. */
    setStock(next: Record<string, number>) { stock = next; restocked = true; },
    /** Names the single card on the shelf or counter under the mouse. Returns whether there is one. */
    wareUnder(global: Point | null): boolean {
      const found = global && shown.find(({ spot: { x, y, z } }) => {
        const middle = view.worldToScreen(scratch.set(x, y + WARE.height / 2, z), screen)?.clone();
        const corner = view.worldToScreen(scratch.set(x + WARE.width / 2, y + WARE.height, z), screen);
        return middle && corner && Math.abs(global.x - middle.x) < Math.abs(corner.x - middle.x) && Math.abs(global.y - middle.y) < Math.abs(corner.y - middle.y);
      });
      if (found) {
        const { card, copy } = wareOf(found.ware);
        wareNote.text = `${CARDS[card].name}\n${copy.graded ? `Grade ${copy.grade}, ${gradeName(copy.grade)}\n` : ""}${stock[found.ware] ?? 0} left, ${buyPrice(card, copy)} coins`;
      }
      if (found) { place(wareNote, found.spot.x, found.spot.y + WARE.height, found.spot.z); } else { wareNote.visible = false; }
      return !!found;
    },

    /** Whether this guest, or you without an id, has the hands free to trade cards. */
    free(id = myId): boolean { const s = state?.guests.get(id); return !!s && s.table === -1 && !s.away && !s.trading && !s.pack; },
    /** The guest standing next to you who could trade, or null. */
    neighbor(): string | null {
      let best: string | null = null, far = 1.35;
      for (const [id, { node }] of guests) {
        const d = distance(node.position, me);
        if (id !== myId && d < far && this.free(id)) { best = id; far = d; }
      }
      return best;
    },
    /** The other guest under a screen position, or null. */
    guestUnder(global: Point): string | null {
      for (const [id, { node }] of guests) {
        if (id === myId || !this.free(id)) { continue; }
        const { x, z } = node.position, middle = view.worldToScreen(scratch.set(x, 0.5, z), screen)?.clone(), top = view.worldToScreen(scratch.set(x, 1, z), screen);
        if (!middle || !top) { continue; }
        const tall = Math.abs(top.y - middle.y);
        if (Math.abs(global.x - middle.x) < Math.max(18, tall * 0.62) && Math.abs(global.y - middle.y) < Math.max(26, tall * 1.1)) { return id; }
      }
      return null;
    },
    /** Where a note about a guest goes: over their name and what they say, in the interface's units. */
    overHead(id: string): { x: number; y: number } | null {
      const guest = guests.get(id);
      if (!guest?.name.visible) { return null; }
      const said = guest.speech.visible ? Math.max(0, ...guest.bubbles.map(({ node, height }) => guest.name.y - node.y + height)) : 0;
      return { x: guest.name.x, y: guest.name.y - Math.max(guest.name.height, said) - 6 };
    },

    /** What's under a screen position: something to use, or a spot on the floor. */
    under(global: Point): { target: Target | null; spot: Spot } | null {
      const ray = view.screenToRay(global);
      if (ray.direction.y >= 0) { return null; }
      const hit = (y: number) => {
        const t = (y - ray.origin.y) / ray.direction.y;
        return { x: ray.origin.x + ray.direction.x * t, z: ray.origin.z + ray.direction.z * t };
      };
      const spot = hit(0), top = hit(0.4);
      const table = TABLES.findIndex((t) => distance(t, top) < 0.95);
      if (table !== -1) { return { target: { kind: "table", table }, spot }; }
      const lesson = school.find(({ at }) => distance(at, top) < 1.05);
      if (lesson) { return { target: { kind: lesson.kind }, spot }; }
      if (top.z < -2.5 && Math.abs(top.x - GRADER.x) < 1.4) { return { target: { kind: "grader" }, spot }; }
      if (top.z < -2.5 && Math.abs(top.x - COFFEE.x) < 0.65) { return { target: { kind: "coffee" }, spot }; }
      if (top.z < -2.4 && Math.abs(top.x - BIN.x) < 0.35 && self()?.coffee === CUP_IN_HAND) { return { target: { kind: "bin" }, spot }; }
      return { target: top.z < -2.5 && Math.abs(top.x) < 2.7 ? { kind: "cashier" } : null, spot };
    },

    /** `scale` is how large an interface unit is on screen: on phones bubbles are written larger to stay readable. */
    layout(width: number, height: number, scale: number) { size = { width, height }; zoom = Math.max(1, 0.8 / scale); },

    /** Who said something, for the chat's log. */
    speaker(id: string): { name: string; color: number } | null {
      const guest = guests.get(id);
      return guest ? { name: guest.look, color: speechColor(id, guest) } : null;
    },

    /** Puts what a guest said in a bubble over their head. */
    say(id: string, text: string) {
      const guest = guests.get(id);
      if (!guest || !labels.visible) { return; }
      const emoji = ONLY_EMOJI.test(text);
      const content = label(text, (emoji ? 40 : 18) * zoom, {
        fontWeight: "700", fill: 0x2a1a20, align: "center", wordWrap: true, wordWrapWidth: 240 * zoom, breakWords: true, lineHeight: (emoji ? 48 : 23) * zoom,
      });
      content.anchor.set(0.5);
      guest.bubbles.push(addBubble(guest, content, speechColor(id, guest), performance.now() + 5000 + text.length * 60));
      guest.talk = 1;
    },

    /** The cashier says something. */
    remark(text: string) { remark = text; remarkTime = 4; },

    update(dt: number) {
      time += dt;
      moveMe(dt);
      arrangeWares();
      for (const { node, spot, ware, sparks } of shown) {
        if (spot.counter) { node.rotation.y = Math.sin(time * 1.1 + ware.length) * 0.22; }
        if (sparks) { sparks.rotation.y = time * 1.3; }
      }
      if (state) { for (const [id, guest] of guests) { animate(id, guest, dt); } }
      updateTosses();
      updateRobot(dt);
      updateSpeech(dt);
      const s = self();
      mine.visible = glow.visible = !!s && !seated();
      mine.position.set(me.x, 0.03, me.z);
      glow.position.set(me.x, 0.025, me.z);
      marker.visible = me.goal !== null;
      if (me.goal) { marker.position.set(me.goal.x, 0.03, me.goal.z); marker.scale.set(0.3 + Math.sin(time * 8) * 0.05, 1, 0.3 + Math.sin(time * 8) * 0.05); }
      const target = near();
      usable.visible = target !== null;
      if (target) {
        const at = target.kind === "table" ? TABLES[target.table] : { x: target.kind === "grader" ? GRADER.x : target.kind === "coffee" ? COFFEE.x : target.kind === "bin" ? BIN.x : target.kind === "lesson" ? LESSON.x : target.kind === "tactics" ? TACTICS_TABLE.x : 0, z: -2.1 };
        const size = target.kind === "table" ? 2.2 : 0.9;
        usable.position.set(at.x, 0.03, at.z);
        usable.scale.set(size, 1, size);
      }
      updateBadge(dt);
      tables.forEach((entry, i) => {
        const { bot, text } = entry;
        const table = state?.tables[i];
        if (entry.shown !== (table?.preview ?? "")) {
          entry.shown = table?.preview ?? "";
          entry.preview?.destroy({ children: true });
          const preview = readPreview(entry.shown);
          entry.preview = preview && build(previewParts(preview));
          if (entry.preview) {
            for (const mesh of entry.preview.children as Mesh3D[]) { mesh.castShadow = false; }
            entry.model.addChild(entry.preview);
          }
        }
        const sitters = [...(state?.guests.values() ?? [])].filter((g) => g.table === i);
        bot.visible = !!table?.bot && sitters.length < 2;
        if (bot.visible) {
          const chair = sitters[0]?.chair === 1 ? 0 : 1;
          const at = chairSpot(i, chair);
          bot.position.set(at.x, 0.2 + Math.sin(time * 2 + i) * 0.01, at.z);
          bot.rotation.y = chair ? -Math.PI / 2 : Math.PI / 2;
          sit(bot, entry.mood, table.turn === chair, bot.position.y, dt);
        }
        text.text = table?.text ?? "";
        text.style.fill = table?.status === "waiting" ? COLORS.lamp : COLORS.muted;
        place(text, TABLES[i].x, 0, TABLES[i].z + 0.95);
      });
      remarkTime = Math.max(0, remarkTime - dt);
      cashier.position.y = 0.18 + Math.abs(Math.sin(time * 9)) * (remarkTime > 3 ? 0.1 : 0);
      cashier.rotation.y = Math.max(-0.7, Math.min(0.7, Math.atan2(me.x, me.z + 3.7)));
      cashierNote.text = remarkTime > 0 ? remark : near()?.kind === "cashier" ? "" : "Cashier"; // up close it would cover the shelf
      place(cashierNote, 0, 1.36, -3.72);
      expert.position.y = 0.18 + Math.sin(time * 1.7) * 0.015;
      expert.rotation.y = Math.max(-0.7, Math.min(0.7, Math.atan2(me.x - GRADER.x, me.z + 3.7)));
      expertNote.text = near()?.kind === "grader" ? "" : "Card grading";
      place(expertNote, GRADER.x, 1.4, -3.72);
      // the teachers look up at whoever comes close
      school.forEach(({ at, kind, name, teacher }, i) => {
        const close = near()?.kind === kind;
        teacher.position.y = 0.2 + (close ? Math.abs(Math.sin(time * 5)) * 0.04 : Math.sin(time * 1.9 + i * 2) * 0.01);
        const facing = close ? Math.atan2(me.x - teacher.position.x, me.z - teacher.position.z) : -Math.PI / 2;
        teacher.rotation.y += (facing - teacher.rotation.y) * (1 - Math.exp(-6 * dt));
        schoolNotes[i].text = close ? "" : name;
        place(schoolNotes[i], at.x, 0, at.z + 0.95);
      });
      coffeeNote.text = near()?.kind === "coffee" || [...guests.values()].some((g) => isBrewing(g.coffee)) ? "" : "Free coffee";
      place(coffeeNote, COFFEE.x, 1.8, -3);
    },

    /** Follows your guest, and comes closer once you sit. */
    frame(position: Vector3, look: Vector3, aspect: number, dt: number) {
      const ease = 1 - Math.exp(-4 * dt);
      close += ((seated() ? 1 : 0) - close) * ease;
      const wide = Math.max(1, Math.min(1.6, 1.1 / aspect));
      const x = Math.max(-3.4, Math.min(3.4, me.x)), z = Math.max(-0.9, Math.min(1.4, me.z));
      focus.x += ((seated() ? TABLES[self().table].x : x) - focus.x) * ease;
      focus.z += ((seated() ? TABLES[self().table].z : z) - focus.z) * ease;
      const far = wide * (1 - close * 0.35);
      position.set(focus.x, 5.6 * far, focus.z + 6.9 * far);
      look.set(focus.x, 0.3, focus.z - 0.9 * (1 - close) + close * 0.35);
    },
  };
}
export type Lobby = ReturnType<typeof createLobby>;
