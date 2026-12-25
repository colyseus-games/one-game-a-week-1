/**
 * The stage for the effects of Tricks and Gear: how their shapes (`spellShapes.ts`) are painted, and a timeline each effect puts them on.
 * Everything is unlit, throws no shadow and is shared: a shape is one geometry for all, and materials go back to a pool when an
 * effect ends, so playing cards leaves nothing behind.
 */
import { Container3D, FlatMaterial, Geometry3D, Mesh3D, PlaneGeometry, PointLight, Vector3, type ShaderBit } from "@pixi/3d";
import { halo } from "./artDirection.js";
import { TINTED, trianglesOf, type Point, type ShapeId } from "./spellShapes.js";

export const clamp = (x: number) => Math.max(0, Math.min(1, x));
export const smooth = (x: number) => { const t = clamp(x); return t * t * (3 - 2 * t); };
/** Overshoots a little before it settles. */
export const spring = (x: number) => { const t = clamp(x) - 1; return 1 + t * t * (2.7 * t + 1.7); };
/** Fast first. */
export const fast = (x: number) => 1 - (1 - clamp(x)) ** 3;
/** Comes until `up` and goes from `down` on. */
export const swell = (k: number, up: number, down: number) => smooth(k / up) * (1 - smooth((k - down) / (1 - down)));
/** What lies flat in an effect and faces the camera, which looks down at 50 degrees, leans back by this. */
export const LEAN = -0.87;

const NOISE = /* glsl */ `
float spellHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float spellNoise(vec3 p) {
  vec3 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(spellHash(i), spellHash(i + vec3(1, 0, 0)), f.x), mix(spellHash(i + vec3(0, 1, 0)), spellHash(i + vec3(1, 1, 0)), f.x), f.y),
    mix(mix(spellHash(i + vec3(0, 0, 1)), spellHash(i + vec3(1, 0, 1)), f.x), mix(spellHash(i + vec3(0, 1, 1)), spellHash(i + vec3(1, 1, 1)), f.x), f.y), f.z);
}
`;
/**
 * Painted light on flat planes: each face has one of three tones, by where it looks, with a little brushwork at their border. Of a shape
 * only what lies between `reveal.x` and `reveal.y` of its `way` is there, and it's white-hot where it's just appearing or vanishing.
 * `reveal.z` is how much it glows by itself, `reveal.w` 1 if its colors are only grays. It's mixed in the colors as picked, and only then
 * decoded, since the match is drawn in linear light.
 */
const paintBit: ShaderBit = {
  name: "spellPaint",
  attributes: { aColor: "float32x4" },
  bindings: { material: { reveal: "vec4<f32>", hue: "vec4<f32>" } },
  interStage: { vSpot: "vec3<f32>", vTint: "vec4<f32>" },
  gl: {
    header: NOISE,
    vertex: { beforeTransform: "vSpot = position.xyz; vTint = aColor;" },
    fragment: { material: `{
      float cut = vTint.a + (spellNoise(vSpot * 11.0) - 0.5) * 0.05, low = cut - material.reveal.x, high = material.reveal.y - cut;
      if (min(low, high) < 0.0) { discard; }
      vec3 slope = cross(dFdx(vPosition), dFdy(vPosition)), face = slope / max(length(slope), 1e-12);
      float stroke = spellNoise(vSpot * vec3(7.0, 19.0, 7.0)) - 0.5, light = dot(face, vec3(-0.34, 0.78, 0.52)) + stroke * 0.3, glow = material.reveal.z;
      vec3 own = material.hue.rgb, hot = mix(own, vec3(1.0, 0.98, 0.92), 0.6);
      if (material.reveal.w > 0.5) { float tone = vTint.r; own = tone < 0.5 ? mix(own * vec3(0.30, 0.18, 0.46), own, tone * 2.0) : mix(own, hot, tone * 2.0 - 1.0); } else { own = vTint.rgb * material.hue.rgb; hot = mix(own, vec3(1.0), 0.8); }
      vec3 shade = own * vec3(0.44, 0.36, 0.62) + vec3(0.015, 0.0, 0.035);
      vec3 tone = mix(mix(shade, own, smoothstep(-0.02, 0.24, light)), min(own * 1.16 + 0.035, 1.0), smoothstep(0.74, 0.86, light));
      tone = mix(tone, own, min(glow, 1.0) * 0.6);
      tone = mix(tone, hot, 1.0 - smoothstep(0.0, 0.09, min(low, high)));
      albedo = decodeColor(clamp(tone, 0.0, 1.0)) * (1.0 + glow * 0.3);
    }` },
  },
};
/** Light in the air, gone towards the end of its `way`, in broad streaks. */
const veilBit: ShaderBit = {
  name: "spellVeil",
  attributes: { aColor: "float32x4" },
  interStage: { vSpot: "vec3<f32>", vWay: "f32" },
  gl: {
    header: NOISE,
    vertex: { beforeTransform: "vSpot = position.xyz; vWay = aColor.a;" },
    fragment: { material: `{ float streak = spellNoise(vec3(vSpot.xz * 5.0, 1.0)); albedo = mix(albedo, vec3(1.0), 0.35 * clamp(1.0 - vWay, 0.0, 1.0)); alpha *= clamp(pow(clamp(1.0 - vWay, 0.0, 1.0), 1.6) * (0.45 + 0.75 * streak), 0.0, 1.0); }` },
  },
};

/** The table darkens, but for the middle, where the effect is. */
const duskBit: ShaderBit = {
  name: "spellDusk",
  interStage: { vSpot: "vec3<f32>" },
  gl: { vertex: { beforeTransform: "vSpot = position.xyz;" }, fragment: { material: `{ float r = length(vSpot.xy) * 2.0; alpha *= (1.0 - smoothstep(0.62, 1.0, r)) * mix(0.55, 1.0, smoothstep(0.02, 0.3, r)); }` } },
};

const SQUARE = new PlaneGeometry({ width: 1, height: 1 });
const geometries = new Map<ShapeId, Geometry3D>();
function geometryOf(id: ShapeId): Geometry3D {
  if (!geometries.has(id)) { geometries.set(id, new Geometry3D(trianglesOf(id))); }
  return geometries.get(id);
}
export const hueOf = (color: number): [number, number, number, number] => [(color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255, 1];
/** Materials that nobody uses right now, by kind. */
const idle: Record<"paint" | "veil" | "halo" | "dusk", FlatMaterial[]> = { paint: [], veil: [], halo: [], dusk: [] };

/** Something drawn by an effect. `reveal` says which part of it is there, from and to, 0 to 1; `alpha` is for light without a surface. */
export interface Prop { node: Mesh3D; material: FlatMaterial; }
/** `k` runs from 0 to 1 while it's there, `t` are the effect's seconds. */
type Move = (k: number, t: number) => void;

export interface Table {
  world: Container3D;
  quake: (force: number) => void;
  /** Where a monster stands now, or null if it's gone, and how tall it is. */
  foot: (id: number) => Vector3 | null;
  tall: (id: number) => number;
}

/** One effect while it plays. Places in it are relative to where it happens, `root`. */
export interface Show {
  root: Container3D;
  /** Puts a shape on the stage. It's there from `from` to `to` seconds, and `move` places it every frame. Things keep their own colors. */
  put(shape: ShapeId, color: number, from: number, to: number, move: (prop: Prop, k: number, t: number) => void, glow?: number): Prop;
  /** The same for many that need no `reveal`: they share one material. */
  many(shape: ShapeId, color: number, count: number, from: number, to: number, move: (node: Mesh3D, i: number, k: number, t: number) => void, glow?: number): void;
  /** Light on the table: a pool, or a ring with `ring` 1. */
  pool(color: number, from: number, to: number, move: (prop: Prop, k: number) => void, ring?: number, thin?: number): Prop;
  /** Light in the air, in a shape. */
  veil(shape: ShapeId, color: number, from: number, to: number, move: (prop: Prop, k: number) => void): Prop;
  /** Lights up the table and all on it. The strongest effect has the lamp. */
  lamp(color: number, strength: number, from: number, to: number, at?: Point): void;
  /** Darkens the table around it, not what stands on it. */
  dusk(amount: number, from: number, to: number): void;
  cue(at: number, run: () => void): void;
}

interface Act { node: Container3D | null; from: number; to: number; move: Move; }
interface Running { root: Container3D; acts: Act[]; cues: { at: number; run: () => void }[]; used: [keyof typeof idle, FlatMaterial][]; time: number; end: number; follow: (() => Vector3 | null) | null; }

export function createStage({ world, quake }: Table) {
  const running: Running[] = [];
  // always there, so no material has to change when it lights up
  const lamp = new PointLight({ color: 0xffffff, intensity: 0, range: 5.5, position: { x: 0, y: 1.2, z: 0 } });
  world.addChild(lamp);
  let lit = 0;

  function take(kind: keyof typeof idle, color: number, show: Running): FlatMaterial {
    let material = idle[kind].pop();
    material ??= kind === "halo" ? halo(color) : kind !== "paint" ? new FlatMaterial({ baseColor: color, alphaMode: "blend", doubleSided: true, extraBits: [kind === "veil" ? veilBit : duskBit] })
      : new FlatMaterial({ baseColor: color, doubleSided: true, extraBits: [paintBit] });
    material.baseColor = color;
    material.alpha = 1;
    if (kind === "paint") { material.data.hue = hueOf(color); }
    show.used.push([kind, material]);
    return material;
  }

  // drawn once, tiny and under the table, so the first card played doesn't wait for its shaders
  const warm: Running = { root: new Container3D({ parent: world, position: { x: 0, y: -0.3, z: 0 }, scale: 0.0001 }), acts: [], cues: [], used: [], time: 0, end: 0, follow: null };
  for (const kind of ["paint", "veil", "dusk"] as const) { new Mesh3D({ geometry: geometryOf("star"), material: take(kind, 0xffffff, warm), castShadow: false, parent: warm.root }); }

  function end(show: Running) {
    show.root.destroy({ children: true });
    for (const [kind, material] of show.used) { idle[kind].push(material); }
    running.splice(running.indexOf(show), 1);
  }

  return {
    /** Starts an effect at this place, or where `follow` leads, for as long as something is on it. */
    open(at: Vector3, stage: (show: Show) => void, follow: (() => Vector3 | null) | null = null) {
      const root = new Container3D({ parent: world });
      root.position.copyFrom(at);
      const show: Running = { root, acts: [], cues: [], used: [], time: 0, end: 0, follow };
      const act = (node: Container3D | null, from: number, to: number, move: Move) => { if (node) { node.visible = false; } show.acts.push({ node, from, to, move }); show.end = Math.max(show.end, to); };
      const mesh = (geometry: Geometry3D, material: FlatMaterial) => new Mesh3D({ geometry, material, castShadow: false, receiveShadow: false, parent: root });
      const paint = (shape: ShapeId, color: number, glow: number) => {
        const tinted = TINTED.has(shape), material = take("paint", tinted ? color : 0xffffff, show);
        material.data.reveal = [-1, 2, glow, tinted ? 1 : 0];
        return material;
      };
      const api: Show = {
        root,
        put(shape, color, from, to, move, glow = 0) {
          const material = paint(shape, color, glow), prop = { node: mesh(geometryOf(shape), material), material };
          act(prop.node, from, to, (k, t) => move(prop, k, t));
          return prop;
        },
        many(shape, color, count, from, to, move, glow = 0) {
          const material = paint(shape, color, glow);
          for (let i = 0; i < count; i++) { const node = mesh(geometryOf(shape), material); act(node, from, to, (k, t) => move(node, i, k, t)); }
        },
        pool(color, from, to, move, ring = 0, thin = 0.022) {
          const material = take("halo", color, show), prop = { node: mesh(SQUARE, material), material };
          material.data.halo = [ring, 0.72, thin, 0];
          prop.node.rotation.x = -Math.PI / 2;
          prop.node.position.y = 0.034;
          act(prop.node, from, to, (k) => move(prop, k));
          return prop;
        },
        veil(shape, color, from, to, move) {
          const prop = { node: mesh(geometryOf(shape), take("veil", color, show)), material: show.used.at(-1)[1] };
          act(prop.node, from, to, (k) => move(prop, k));
          return prop;
        },
        lamp(color, strength, from, to, [x, y, z] = [0, 0.8, 0.2]) {
          act(null, from, to, (k) => {
            const now = strength * 1.7 * swell(k, 0.25, 0.45);
            if (now <= lit) { return; }
            lit = now;
            lamp.color = color;
            lamp.position.set(root.position.x + x, y, root.position.z + z);
          });
        },
        dusk(amount, from, to) {
          const material = take("dusk", 0x0c0620, show), node = mesh(SQUARE, material);
          node.rotation.x = -Math.PI / 2;
          node.scale.set(9, 6.5, 1);
          // the table stays in the dark, not its surroundings
          node.position.set(-root.position.x * 0.6, 0.0305, -root.position.z * 0.6);
          node.renderOrder = -1;
          act(node, from, to, (k) => { material.alpha = amount * 0.8 * swell(k, 0.2, 0.65); });
        },
        cue(at, run) { show.cues.push({ at, run }); show.end = Math.max(show.end, at + 0.01); },
      };
      running.push(show);
      stage(api);
    },
    stop() { for (const show of [...running]) { end(show); } lamp.intensity = 0; },
    update(dt: number) {
      if (!running.length) { return; }
      lit = 0;
      for (let n = running.length - 1; n >= 0; n--) {
        const show = running[n], t = show.time += dt;
        const at = show.follow?.();
        if (at) { show.root.position.set(at.x, 0, at.z); }
        for (const { node, from, to, move } of show.acts) {
          const here = t >= from && t < to;
          if (node) { node.visible = here; }
          if (here) { move((t - from) / (to - from), t); }
        }
        for (let i = 0; i < show.cues.length; i++) { if (t >= show.cues[i].at) { const [{ run }] = show.cues.splice(i--, 1); run(); } }
        if (t >= show.end) { end(show); }
      }
      lamp.intensity = lit;
    },
    quake,
  };
}
export type Stage = ReturnType<typeof createStage>;
