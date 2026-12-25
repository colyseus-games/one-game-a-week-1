import { Container3D, FlatMaterial, Mesh3D, PlaneGeometry } from "@pixi/3d";
import { Matrix, type Texture } from "pixi.js";
import type { GuestState } from "../rooms/schema/LobbyState.js";
import { CARDS } from "../shared/cards.js";
import { readPull } from "../shared/lobby.js";
import type { BoosterKind } from "../shared/collection.js";
import type { Copy } from "../shared/grading.js";
import { halo } from "./artDirection.js";
import { CARD_HEIGHT, CARD_WIDTH } from "./cardArt.js";
import { build, type Part } from "./models.js";
import { audio } from "./sound.js";
import { lightTexture } from "./sparks.js";
import { COLORS } from "./theme.js";
import { colorOfSuper } from "./walkout.js";
import { CASE_EDGE } from "./wear.js";

/** A plane whose picture stands upright. */
const PICTURE = new PlaneGeometry({ width: 1, height: 1, flipV: true });
const PACK = { width: 0.36, height: 0.5 };
/** The photo of a card has room for a case around it. */
const EDGE = { x: 1 + (CASE_EDGE * 2) / CARD_WIDTH, y: 1 + (CASE_EDGE * 2) / CARD_HEIGHT };
/** How tall a card is over the head of whoever pulled it, right after it came up, and the super rare they hold up. */
const SMALL = 0.44, FRESH = 0.72, PRIZE = 1.12;
const FRESH_SECONDS = 1.3, TEAR_SECONDS = 0.9;
/** How far above the floor the cards are, over the name. */
const SHELF = 1.52;
/** The camera looks down at them. */
const LEAN = -0.62;
const SPARKS = 10;

const clamp = (x: number) => Math.max(0, Math.min(1, x));
const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
/** Past its goal and back. */
const spring = (x: number) => { const t = clamp(x) - 1; return 1 + t * t * (2.7 * t + 1.7); };

/** Pictures of boosters and cards for the 3D café. */
export interface Pictures {
  pack(kind: BoosterKind): Texture;
  /** Paints this copy as it looks, which can take a moment. Whoever gets the picture destroys it. */
  card(card: string, copy: Copy | null): Promise<Texture | null>;
}
/** `age` starts once its picture is there. */
interface Shown { text: string; card: string; node: Container3D; mesh: Mesh3D | null; texture: Texture | null; gone: boolean; age: number; x: number; size: number; }

/**
 * A guest opening a booster, as everyone on the floor sees it: the booster in their hands, its two halves as it rips, the
 * cards over their head as they're turned over, and for a super rare the card itself, large, in a pillar of light.
 */
export function createPackShow(world: Container3D, body: Container3D, pictures: Pictures) {
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  /** In their hands, and what's above them, which always faces the camera. */
  const hands = new Container3D({ parent: body }), above = new Container3D({ parent: world });
  hands.position.set(0, 0.32, 0.3);
  hands.rotation.x = -0.45;
  let kind: BoosterKind | "" = "", ripped = false, tearing = 0, time = Math.random() * 9, joy = 0;
  let halves: { node: Container3D; material: FlatMaterial; side: number }[] = [];
  let cards: Shown[] = [], prize: Shown | null = null;
  let light: { root: Container3D; rays: Mesh3D; pillar: Mesh3D; rings: Mesh3D[]; gems: Mesh3D[]; materials: FlatMaterial[] } | null = null;

  function picture(text: string): Shown | null {
    const pull = readPull(text);
    if (!pull) { return null; }
    const shown: Shown = { text, card: pull.card, node: new Container3D({ parent: above }), mesh: null, texture: null, gone: false, age: 0, x: 0, size: 0 };
    pictures.card(pull.card, pull.copy).then((texture) => {
      if (!texture || shown.gone) { texture?.destroy(true); return; }
      shown.texture = texture;
      shown.mesh = new Mesh3D({ geometry: PICTURE, material: new FlatMaterial({ baseColorTexture: texture, alphaMode: "mask", doubleSided: true }), castShadow: false, parent: shown.node });
      shown.mesh.renderOrder = 3;
    }).catch((e) => console.warn(`${pull.card}: ${e}`));
    return shown;
  }
  function drop(shown: Shown) {
    shown.gone = true;
    const material = shown.mesh?.material;
    shown.node.destroy({ children: true });
    material?.destroy();
    shown.texture?.destroy(true);
  }
  function dropHalves() {
    for (const { node, material } of halves) { node.destroy({ children: true }); material.destroy(); }
    halves = [];
  }
  /** The booster as two halves that lie together until it rips. */
  function hold(next: BoosterKind) {
    dropHalves();
    const texture = pictures.pack(next);
    halves = [1, -1].map((side) => {
      const material = new FlatMaterial({ baseColorTexture: texture, alphaMode: "mask", doubleSided: true });
      material.uvTransform = new Matrix(1, 0, 0, 0.5, 0, side > 0 ? 0 : 0.5);
      const node = new Container3D({ parent: hands }), mesh = new Mesh3D({ geometry: PICTURE, material, castShadow: false, parent: node });
      mesh.scale.set(PACK.width, PACK.height / 2, 1);
      node.position.y = (side * PACK.height) / 4;
      return { node, material, side };
    });
  }

  function shine(color: number) {
    const root = new Container3D({ parent: world });
    const glow = (alpha: number, texture?: Texture) => {
      const material = new FlatMaterial({ baseColor: color, alphaMode: "blend", alpha, doubleSided: true, ...(texture && { baseColorTexture: texture }) });
      material.state.blendMode = "add";
      return material;
    };
    const rayLight = glow(0.75, lightTexture("rays")), pillarLight = glow(0.16), ringLight = halo(color, 0.9, 1);
    const rays = new Mesh3D({ geometry: PICTURE, material: rayLight, castShadow: false, parent: above });
    rays.renderOrder = 1;
    const pillar = build([["tube", color, [0, 1.3, 0], [1.05, 2.6, 1.05]]]).children[0] as Mesh3D;
    pillar.material = pillarLight;
    pillar.castShadow = false;
    root.addChild(pillar);
    const rings = [0, 1, 2].map(() => {
      const ring = new Mesh3D({ geometry: PICTURE, material: ringLight, castShadow: false, parent: root });
      ring.rotation.x = -Math.PI / 2;
      return ring;
    });
    const gems = [...build(Array.from({ length: SPARKS }, (_, i): Part => ["gem", i % 3 ? color : COLORS.lamp, [0, 0, 0], [0.05, 0.09, 0.05], undefined, 2.4])).children] as Mesh3D[];
    root.addChild(...gems);
    light = { root, rays, pillar, rings, gems, materials: [rayLight, pillarLight, ringLight] };
  }
  function dark() {
    if (!light) { return; }
    light.root.destroy({ children: true });
    light.rays.destroy();
    for (const material of light.materials) { material.destroy(); }
    light = null;
  }

  return {
    /** Holding, or holding up, something: they stand and face the room. */
    busy: () => kind !== "" || prize !== null,
    /** The card they hold up, for its name. */
    prize: () => prize?.card ?? null,
    /** `loud` is how well you hear them, `own` whether it's you, who has the real booster on the screen. Returns how high they jump, and how they lean and turn. */
    update(state: GuestState, at: { x: number; y: number; z: number }, dt: number, loud: number, own: boolean): { up: number; roll: number; spin: number } {
      time += dt;
      if (state.pack !== kind) {
        kind = state.pack;
        if (kind) { hold(kind); ripped = false; tearing = 0; } else if (!ripped) { dropHalves(); }
      }
      if (state.ripped && !ripped && kind) {
        ripped = true;
        tearing = 0;
        if (!own) { audio.play("foilRip", { volume: loud }); }
      }

      // the cards that are up so far
      const pulled = [...state.pulled];
      for (const [i, text] of pulled.entries()) {
        if (cards[i]?.text === text) { continue; }
        const shown = picture(text);
        if (!shown) { continue; }
        if (cards[i]) { drop(cards[i]); }
        cards[i] = shown;
        if (!own) { audio.play("cardFlip", { volume: loud }); }
      }
      while (cards.length > pulled.length) { drop(cards.pop()); }
      if (state.prize !== (prize?.text ?? "")) {
        if (prize) { drop(prize); dark(); prize = null; }
        prize = state.prize ? picture(state.prize) : null;
        if (prize) {
          shine(colorOfSuper(CARDS[prize.card]));
          joy = 0;
          if (!own) { audio.play("revealSuper", { volume: loud }); }
        }
      }

      // the booster: it trembles, then its halves fly apart
      hands.visible = halves.length > 0;
      if (ripped) {
        tearing += dt;
        const way = clamp(tearing / TEAR_SECONDS);
        for (const { node, side } of halves) {
          node.position.set(side * way * 0.34, (side * PACK.height) / 4 + side * way * 0.2 + Math.sin(way * Math.PI) * 0.22 - way * way * 0.45, 0.02 + way * 0.16);
          node.rotation.set(way * 2 * side, 0, -side * way * 2.6);
          node.scale = Math.max(0.001, 1 - smooth((way - 0.55) / 0.45));
        }
        if (way >= 1) { dropHalves(); }
      } else if (!calm) {
        const shiver = Math.max(0, Math.sin(time * 1.7)) ** 6;
        hands.rotation.z = Math.sin(time * 34) * 0.05 * shiver + Math.sin(time * 1.3) * 0.06;
        hands.position.y = 0.32 + Math.sin(time * 2.2) * 0.012;
      }

      // --- over the head ---
      above.position.set(at.x, 0, at.z);
      above.visible = cards.length > 0 || prize !== null;
      const row = prize ? cards.filter(({ text }) => text !== prize.text) : cards, newest = cards.at(-1);
      const step = SMALL * (CARD_WIDTH / CARD_HEIGHT) * 0.82;
      for (const shown of cards) {
        if (!shown.mesh) { continue; }
        shown.age += dt;
        const i = row.indexOf(shown);
        shown.node.visible = i !== -1 && !prize;
        if (!shown.node.visible) { continue; }
        const middle = i - (row.length - 1) / 2, fresh = shown === newest ? 1 - smooth((shown.age - FRESH_SECONDS) / 0.3) : 0;
        const ease = shown.age <= dt ? 1 : 1 - Math.exp(-11 * dt), size = SMALL + (FRESH - SMALL) * fresh;
        shown.x += (middle * step - shown.x) * ease;
        shown.size += (size - shown.size) * (shown.age <= dt ? 1 : 1 - Math.exp(-14 * dt));
        const grown = calm ? 1 : spring(shown.age / 0.34), high = shown.size * grown;
        shown.node.position.set(shown.x, SHELF + shown.size / 2 - Math.abs(middle) * 0.02 + Math.sin(time * 2 + i) * 0.01, 0.01 * i + fresh * 0.1);
        shown.node.rotation.set(LEAN, calm ? 0 : (1 - clamp(shown.age / 0.34)) * Math.PI, -middle * 0.06 * (1 - fresh));
        shown.mesh.scale.set(high * (CARD_WIDTH / CARD_HEIGHT) * EDGE.x, high * EDGE.y, 1);
      }

      // --- the super rare ---
      if (!prize?.mesh || !light) {
        if (light) { light.root.visible = light.rays.visible = false; }
        return { up: 0, roll: 0, spin: 0 };
      }
      light.root.visible = light.rays.visible = true;
      prize.age += dt;
      joy += dt;
      const beat = calm ? 0 : joy * 1.75, hop = Math.abs(Math.sin(beat * Math.PI)), grown = calm ? 1 : spring(prize.age / 0.5);
      const high = PRIZE * grown, y = SHELF + 0.1 + PRIZE / 2 + (calm ? 0 : hop * 0.12);
      prize.node.position.set(0, y, 0.12);
      prize.node.rotation.set(LEAN, calm ? 0 : Math.sin(joy * 1.6) * 0.32 + (1 - smooth(prize.age / 0.7)) * Math.PI * 4, calm ? 0 : Math.sin(joy * 2.3) * 0.05);
      prize.mesh.scale.set(high * (CARD_WIDTH / CARD_HEIGHT) * EDGE.x, high * EDGE.y, 1);
      const { root, rays, pillar, rings, gems } = light, on = smooth(joy / 0.4);
      root.position.set(at.x, 0, at.z);
      rays.position.set(0, y, 0);
      rays.rotation.set(LEAN, 0, calm ? 0 : joy * 0.45);
      const wide = PRIZE * 2.5 * grown * (1 + (calm ? 0 : Math.sin(joy * 5) * 0.05));
      rays.scale.set(wide, wide, 1);
      pillar.scale.set(1.05 * on, 2.6, 1.05 * on);
      rings.forEach((ring, i) => {
        const way = calm ? (i + 1) / 3 : (joy * 0.75 + i / 3) % 1, size = 0.5 + way * 1.9;
        ring.position.y = 0.035 + i * 0.002;
        ring.scale.set(size, size, 1);
        ring.visible = calm || way < 0.92;
      });
      gems.forEach((gem, i) => {
        // they wind up around the pillar
        const way = (joy * (calm ? 0.05 : 0.42) + i / SPARKS) % 1, angle = i * 2.4 + joy * (calm ? 0.2 : 2.6), far = 0.5 + 0.1 * Math.sin(i * 5), size = Math.sin(way * Math.PI);
        gem.position.set(Math.cos(angle) * far, way * 2.5, Math.sin(angle) * far);
        gem.scale.set(0.055 * size, 0.1 * size, 0.055 * size);
        gem.rotation.y = joy * 4 + i;
      });
      // two hops, then one with a whirl
      const round = Math.floor(beat) % 3;
      return { up: hop * (round === 2 ? 0.52 : 0.34), roll: calm ? 0 : Math.sin(beat * Math.PI * 2) * 0.12, spin: !calm && round === 2 ? smooth(beat % 1) * Math.PI * 2 : 0 };
    },
    destroy() {
      dropHalves();
      for (const shown of cards) { drop(shown); }
      if (prize) { drop(prize); }
      dark();
      cards = [];
      prize = null;
      above.destroy({ children: true });
      if (!hands.destroyed) { hands.destroy({ children: true }); }
    },
  };
}
export type PackShow = ReturnType<typeof createPackShow>;
