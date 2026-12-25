"""
Builds the arena the matches are played on from hewn blocks, paints them and bakes their light. Run with Blender:
  blender -b --factory-startup -P scripts/art/arena.py -- <out dir> [picture size] [samples]
Out: arena.glb (one mesh, one set of UVs) and arena-raw.npz (shade, the light the neon throws, and the neon itself), from
which finish.py makes arena-color.webp and arena-glow.webp. Run squeeze.mjs on arena.glb after, or the assets get too big. Units are the game's: the table is 4 x 2.6, y is up, +z is towards you. In here z is up and y is away.
The look is the creatures' (Documentation/CreatureArt): flat faces, straight uneven edges, one color for each face, light along worn edges and blue in the
gaps. The floor is calmer than what stands on it.
"""
import math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Vector

args = sys.argv[sys.argv.index("--") + 1:] if "--" in sys.argv else []
OUT = args[0] if args else "public/assets"
SIZE = int(args[1]) if len(args) > 1 else 2048
SAMPLES = int(args[2]) if len(args) > 2 else 96
W, D = 4.0, 2.6
MOONS = (-0.95, 0.95)
rng = np.random.default_rng(7)

for o in list(bpy.data.objects): bpy.data.objects.remove(o)
scene = bpy.context.scene

def srgb(h):
    return tuple(((c / 255) / 12.92 if c / 255 <= 0.04045 else ((c / 255 + 0.055) / 1.055) ** 2.4) for c in ((h >> 16) & 255, (h >> 8) & 255, h & 255)) + (1,)

# --- the paint: each face has its own color (`tone`), and everything else is laid over it ---
def painted(name, edge, gap, wear=0.6, stroke=0.24, cracks=0.0, size=1.0):
    """`edge` is the color of worn edges and `gap` of hollows, `wear` and `stroke` how strong edges and brush strokes are, `size` how big the brush is."""
    m = bpy.data.materials.new(name); m.use_nodes = True
    n, l = m.node_tree.nodes, m.node_tree.links; b = n["Principled BSDF"]; b.inputs["Roughness"].default_value = 0.8
    def node(kind, inputs={}, **props):
        x = n.new("ShaderNode" + kind)
        for k, v in props.items(): setattr(x, k, v)
        for k, v in inputs.items():
            if hasattr(v, "links"): l.new(v, x.inputs[k])
            else: x.inputs[k].default_value = v
        return x
    math_ = lambda op, a, b2=0.0: node("Math", {0: a, 1: b2}, operation=op).outputs[0]
    step = lambda x, lo, hi, a=0.0, b2=1.0: node("MapRange", {0: x, 1: lo, 2: hi, 3: a, 4: b2}).outputs[0]
    mix = lambda k, a, c, blend="MIX": node("MixRGB", {0: k, 1: a, 2: c}, blend_type=blend).outputs[0]
    place = node("NewGeometry").outputs["Position"]; tone = node("VertexColor", layer_name="tone"); own = node("VertexColor", layer_name="own").outputs[0]
    # every face is brushed its own way
    turned = node("VectorRotate", {"Vector": place, "Center": (0, 0, 0), "Angle": math_("MULTIPLY", node("SeparateColor", {0: own}).outputs[0], 6.28)}, rotation_type="Z_AXIS").outputs[0]
    wobble = node("TexNoise", {"Vector": place, "Scale": 5.0 / size, "Detail": 2.0}); bent = node("VectorMath", {0: turned, 1: node("VectorMath", {0: wobble.outputs["Color"], 1: (0.05 * size,) * 3}, operation="MULTIPLY").outputs[0]}, operation="ADD").outputs[0]
    dabs = node("TexVoronoi", {"Vector": node("VectorMath", {0: bent, 1: (4.5 / size, 21 / size, 14 / size)}, operation="MULTIPLY").outputs[0], "Scale": 1.0}).outputs["Color"]; dab = node("SeparateColor", {0: dabs})
    color = mix(1.0, tone.outputs[0], node("CombineColor", {i: step(dab.outputs[0], 0, 1, 1 - stroke, 1 + stroke * k) for i, k in enumerate((1.1, 0.85, 1.0))}).outputs[0], "MULTIPLY")
    # hollows go blue in two hard steps, worn edges catch light, both broken up by the brush
    hollow = math_("ADD", node("AmbientOcclusion", {"Distance": 0.16}, samples=8).outputs["AO"], step(dab.outputs[1], 0, 1, -0.10, 0.10))
    color = mix(math_("ADD", step(hollow, 0.60, 0.56, 0, 0.42), step(hollow, 0.36, 0.32, 0, 0.36)), color, srgb(gap))
    corner = math_("ADD", node("AmbientOcclusion", {"Distance": 0.026 * size}, samples=8, inside=True).outputs["AO"], step(dab.outputs[2], 0, 1, -0.16, 0.16))
    color = mix(step(corner, 0.62, 0.54, 0, wear), color, srgb(edge))
    if cracks:
        split = node("TexVoronoi", {"Vector": bent, "Scale": 2.6 / size}, feature="DISTANCE_TO_EDGE").outputs["Distance"]; where = step(node("TexNoise", {"Vector": place, "Scale": 2.3 / size}).outputs["Fac"], 0.56, 0.60)
        color = mix(math_("MULTIPLY", step(split, 0.016, 0.010), math_("MULTIPLY", where, cracks)), color, srgb(gap))
    l.new(color, b.inputs["Base Color"]); return m

def neon(name, color, strength):
    m = bpy.data.materials.new(name); m.use_nodes = True; n, l = m.node_tree.nodes, m.node_tree.links; b = n["Principled BSDF"]
    b.inputs["Base Color"].default_value = (0.01, 0.01, 0.02, 1); b.inputs["Emission Strength"].default_value = strength; tone = n.new("ShaderNodeVertexColor"); tone.layer_name = "tone"; l.new(tone.outputs[0], b.inputs["Emission Color"]); return m

FLOOR = painted("floor", 0x8678B8, 0x14102E, wear=0.34, stroke=0.13, cracks=0.45, size=1.5)
FRAME = painted("frame", 0xB49AD8, 0x130E2A, wear=0.62, stroke=0.20)
ROCK = painted("rock", 0xB494D8, 0x120E2A, wear=0.62, stroke=0.24, cracks=0.7, size=1.9)
HAZE = painted("haze", 0x9A6AB8, 0x1E1640, wear=0.40, stroke=0.16, size=3.0)
LAMP, GEM = neon("lamp", 0, 9), neon("gem", 0, 3.2)
PINK, CYAN, VIOLET = 0xFF2F95, 0x22E6CE, 0x9A50FF
STONES = {"floor": (0x3A3060, 0x453868, 0x3A3868, 0x4A3662), "frame": (0x33284E, 0x3E3060, 0x44305A), "rock": (0x44346A, 0x523C74, 0x3E3A72), "haze": (0x3E2E6A, 0x4E3474, 0x383472)}

parts = []
def rgb(h): return np.array(srgb(h)[:3])
def obj(name, bm, material, tones=None, light=0.16):
    """`tones` are the colors its block may have. Faces that look up are lighter, and none is quite like the next."""
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces); bm.normal_update(); me = bpy.data.meshes.new(name)
    tone, own = bm.loops.layers.color.new("tone"), bm.loops.layers.color.new("own"); base = rgb(tones if isinstance(tones, int) else (tones or STONES[material.name])[rng.integers(len(tones or STONES[material.name]))])
    for f in bm.faces:
        if material in (LAMP, GEM): k = 1.0 if material is LAMP else 0.35 + 0.75 * max(0, f.normal.z * 0.5 + f.normal.x * 0.35 - f.normal.y * 0.4 + 0.15) + rng.uniform(-0.12, 0.12); c = np.clip(base * k + max(0, k - 0.75) * 0.5, 0, 1)
        else: c = base * (0.80 + 0.42 * max(0, f.normal.z) + rng.uniform(-light, light))
        q = rng.random()
        # vertex colors are kept as sRGB bytes, and read back as light
        c = np.where(c <= 0.0031308, c * 12.92, 1.055 * np.clip(c, 0, 1) ** (1 / 2.4) - 0.055)
        for x in f.loops: x[tone] = (*c, 1); x[own] = (q, q, q, 1)
    bm.to_mesh(me); bm.free(); o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); me.materials.append(material); parts.append(o); return o

def shrunk(points, by):
    """The outline moved in by `by`, which may differ for each side."""
    p = np.array(points, float); n = len(p); by = np.broadcast_to(by, n); d = np.roll(p, -1, 0) - p; d /= np.linalg.norm(d, axis=1, keepdims=True); inward = np.stack([-d[:, 1], d[:, 0]], -1); out = []
    for i in range(n):
        j = i - 1; a = np.array([inward[j], inward[i]]); b = np.array([inward[j] @ p[i] + by[j], inward[i] @ p[i] + by[i]])
        out.append(np.linalg.solve(a, b) if abs(np.linalg.det(a)) > 0.05 else p[i] + inward[i] * by[i])
    return np.array(out)

def slab(points, low, high, material, name="slab", worn=0.016, tilt=0.0, tones=None, chips=0.3):
    """A cut stone on the outline `points` (counterclockwise): flat on top, with uneven sloping edges and now and then a corner knocked off."""
    p = [np.array(q, float) for q in points]; cut = []
    for i, q in enumerate(p):
        a, b = p[i - 1] - q, p[(i + 1) % len(p)] - q; la, lb = np.linalg.norm(a), np.linalg.norm(b)
        if chips and rng.random() < chips and min(la, lb) > 0.10: k = rng.uniform(0.03, 0.07); cut += [q + a / la * k, q + b / lb * k * rng.uniform(0.6, 1.5)]
        else: cut.append(q)
    n = len(cut); inner = shrunk(cut, worn * rng.uniform(0.5, 1.4, n)); s = rng.normal(0, tilt, 2) if tilt else (0, 0); mid = np.mean(cut, 0); bm = bmesh.new()
    rows = [[bm.verts.new((*q, z + (0 if k == 0 else (q - mid) @ np.array(s)))) for q in ring] for k, (ring, z) in enumerate(((cut, low), (cut, high - worn * 0.7), (inner, high)))]
    for a, b in zip(rows, rows[1:]):
        for i in range(n): j = (i + 1) % n; bm.faces.new((a[i], a[j], b[j], b[i]))
    bm.faces.new(rows[2]); return obj(name, bm, material, tones)

def prism(points, low, high, material, color):
    bm = bmesh.new(); a, b = [bm.verts.new((x, y, low)) for x, y in points], [bm.verts.new((x, y, high)) for x, y in points]; bm.faces.new(b)
    for i in range(len(points)): j = (i + 1) % len(points); bm.faces.new((a[i], a[j], b[j], b[i]))
    return obj("prism", bm, material, color)
def strip(x0, y0, x1, y1, width, z, color, high=0.006):
    d = Vector((x1 - x0, y1 - y0)).normalized(); n = Vector((-d.y, d.x)) * width / 2
    return prism([(x0 - n.x, y0 - n.y), (x1 - n.x, y1 - n.y), (x1 + n.x, y1 + n.y), (x0 + n.x, y0 + n.y)], z - 0.012, z + high, LAMP, color)

def cells(x0, y0, x1, y1, points):
    """Splits a rectangle into one uneven stone for each point: the part that is nearest to it."""
    out = []
    for i, p in enumerate(points):
        shape = [np.array(q, float) for q in ((x0, y0), (x1, y0), (x1, y1), (x0, y1))]
        for j, q in enumerate(points):
            if i == j or not shape: continue
            n = q - p; c = n @ (p + q) / 2; new = []
            for a, b in zip(shape, shape[1:] + shape[:1]):
                da, db = n @ a - c, n @ b - c
                if da <= 0: new.append(a)
                if da * db < 0: new.append(a + (b - a) * da / (da - db))
            shape = new
        keep = [q for k, q in enumerate(shape) if np.linalg.norm(q - shape[k - 1]) > 0.05]
        out.append(keep if len(keep) > 2 else None)
    return out

# --- the floor: large uneven stones, a ring of wedges around each moon ---
w, d = W / 2, D / 2; G = 0.007
prism([(-w, -d), (w, -d), (w, d), (-w, d)], -0.12, -0.035, FRAME, 0x15102A)
for side, (y0, y1) in enumerate(((-d + 0.01, -0.80), (0.80, d - 0.01))):
    at = [-w + 0.01, -1.5, *np.sort(np.linspace(-0.92, 0.92, 4) + rng.uniform(-0.12, 0.12, 4)), 1.5, w - 0.01]
    for x0, x1 in zip(at, at[1:]): k = rng.uniform(-0.035, 0.035, 2) * (abs(x0) < 1.4), rng.uniform(-0.035, 0.035, 2) * (abs(x1) < 1.4); slab([(x0 + G + k[0][0] * 0, y0 + G), (x1 - G, y0 + G), (x1 - G, y1 - G), (x0 + G, y1 - G)], -0.05, rng.uniform(-0.003, 0.001), FLOOR, "dock", 0.011)
spread = []
for _ in range(4000):
    p = rng.uniform((-w, -0.8), (w, 0.8)); near = min(np.hypot(p[0] - m, p[1]) for m in MOONS)
    if all(np.linalg.norm(p - q) > 0.36 for q in spread): spread.append(p)
for shape in cells(-w + 0.01, -0.79, w - 0.01, 0.79, spread):
    if shape is None or all(min(np.hypot(q[0] - m, q[1]) for m in MOONS) < 0.62 for q in shape): continue
    slab(shrunk(shape, G), -0.05, rng.uniform(-0.007, -0.001), FLOOR, "court", 0.012)
for m in MOONS:
    n = 13; a = (np.arange(n) + rng.uniform(-0.17, 0.17, n)) / n * math.tau
    for i in range(n):
        p, q = a[i], a[(i + 1) % n] + (math.tau if i == n - 1 else 0); r0, r1 = 0.415, 0.70 + rng.uniform(-0.02, 0.02); c = lambda r, t: (m + r * math.cos(t), r * math.sin(t)); s0, s1 = 0.010 / r0, 0.010 / r1
        slab([c(r0, p + s0), c(r1, p + s1), c(r1, q - s1), c(r0, q - s0)], -0.05, 0.006 + rng.uniform(-0.002, 0.003), FLOOR, "wedge", 0.012, tones=(0x54467E, 0x4C4478, 0x5C4676), chips=0.15)
    slab([(m + 0.40 * math.cos(t), 0.40 * math.sin(t)) for t in np.arange(10) / 10 * math.tau + 0.2], -0.05, 0.004, FRAME, "seat", 0.03, chips=0)
# a thin line of each side's light in front of its dock
for y, c in ((-0.80, CYAN), (0.80, PINK)): strip(-1.42, y, 1.42, y, 0.008, 0.0, c, 0.004)

# --- the frame: a wall of hewn blocks with neon set into it ---
rim, top = 0.10, 0.045
def wall(x0, y0, x1, y1, n):
    """Blocks of uneven length along a line, `rim` wide."""
    a, b = np.array((x0, y0)), np.array((x1, y1)); t = np.concatenate([[0], np.sort((np.arange(1, n) + rng.uniform(-0.2, 0.2, n - 1)) / n), [1]]); u = (b - a) / np.linalg.norm(b - a); v = np.array((-u[1], u[0])) * rim / 2
    for p, q in zip(t, t[1:]): p, q = a + (b - a) * p + u * 0.004, a + (b - a) * q - u * 0.004; k, j = rng.uniform(0.92, 1.14, 2); slab([p - v * k, q - v * k, q + v * j, p + v * j], -0.16, top + rng.uniform(-0.006, 0.0), FRAME, "wall", 0.018, chips=0.35)
for sign, c in ((-1, CYAN), (1, PINK)):
    y = sign * (d + rim / 2 + 0.012); wall(-w, y, w, y, 8); strip(-w + 0.18, y, w - 0.18, y, 0.022, top, c); strip(-w + 0.1, sign * (d + rim + 0.026), w - 0.1, sign * (d + rim + 0.026), 0.012, -0.02, c, 0.012)
for sign in (-1, 1):
    x = sign * (w + rim / 2 + 0.012); wall(x, -d, x, d, 6); strip(x, -d + 0.2, x, -0.12, 0.014, top, CYAN); strip(x, 0.12, x, d - 0.2, 0.014, top, PINK)
    for y0 in (-0.62, 0.0, 0.62): slab([(x - 0.075, y0 - 0.055), (x + 0.075, y0 - 0.055), (x + 0.075, y0 + 0.055), (x - 0.075, y0 + 0.055)], -0.16, top + 0.022, FRAME, "clamp", 0.022, tones=(0x54407A,), chips=0.5)

def hull(points, material, name="rock", tones=None):
    bm = bmesh.new()
    for p in points: bm.verts.new(p)
    r = bmesh.ops.convex_hull(bm, input=bm.verts); bmesh.ops.delete(bm, geom=list({g for g in r["geom_interior"] + r["geom_unused"] if isinstance(g, bmesh.types.BMVert)}), context="VERTS"); bmesh.ops.dissolve_limit(bm, angle_limit=0.16, verts=bm.verts, edges=bm.edges); return obj(name, bm, material, tones)
def boulder(cx, cy, cz, sx, sy, sz, n=15, material=ROCK):
    i = np.arange(n) + 0.5; a = np.arccos(1 - 2 * i / n) + rng.normal(0, 0.13, n); b = math.pi * (1 + 5 ** 0.5) * i + rng.normal(0, 0.2, n); k = rng.uniform(0.92, 1.12, n); hull(np.stack([cx + np.sin(a) * np.cos(b) * sx * k, cy + np.sin(a) * np.sin(b) * sy * k, cz + np.cos(a) * sz * k], -1), material)
def spire(cx, cy, h, r, base=-0.6, material=ROCK):
    """A pillar in two or three blocks, with a slanted broken top."""
    n = 6; z = base; lean = rng.normal(0, 0.05, 2); steps = 3 if h - base > 0.9 else 2
    for k in range(steps):
        z1 = base + (h - base) * ((k + 1) / steps) ** 0.9; r0, r1 = r * (1.1 - 0.30 * k), r * (0.98 - 0.32 * k); a = np.arange(n) / n * math.tau + rng.uniform(0, 1) + rng.normal(0, 0.12, n); slope = rng.normal(0, 0.7, 2)
        low = [(cx + lean[0] * k + math.cos(t) * r0, cy + lean[1] * k + math.sin(t) * r0, z - 0.03) for t in a]; high = [(cx + lean[0] * (k + 1) + math.cos(t) * r1, cy + lean[1] * (k + 1) + math.sin(t) * r1, z1 + (math.cos(t) * slope[0] + math.sin(t) * slope[1]) * r1 * 0.5) for t in a]; hull(low + high, material, "spire"); z = z1
def shard(cx, cy, z, h, r, lean, a, color):
    axis = Vector((math.cos(a) * lean, math.sin(a) * lean, 1)).normalized(); u = axis.orthogonal().normalized(); v = axis.cross(u); at = Vector((cx, cy, z)); n = 5; turn = rng.uniform(0, 1); ps = [at + axis * h + u * r * 0.15]
    for t, k in ((0, 0.70), (0.66, 1)): ps += [at + axis * h * (t + (rng.uniform(-0.05, 0.05) if t else 0)) + (u * math.cos(i * math.tau / n + turn) + v * math.sin(i * math.tau / n + turn)) * r * k * rng.uniform(0.85, 1.15) for i in range(n)]
    hull(ps, GEM, "shard", color)
def cluster(cx, cy, z, k, color, n=5):
    for i in range(n): shard(cx + 0.09 * k * math.cos(i * 2.4) * (i > 0), cy + 0.07 * k * math.sin(i * 2.4) * (i > 0), z, k * (0.36 - i * 0.05), k * (0.062 - i * 0.006), 0.12 + 0.13 * i, i * 2.4, color)

# corner stones, with a cut gem in each: pink theirs, cyan yours
eight = lambda x, y, r, cut: [(x - r + cut, y - r), (x + r - cut, y - r), (x + r, y - r + cut), (x + r, y + r - cut), (x + r - cut, y + r), (x - r + cut, y + r), (x - r, y + r - cut), (x - r, y - r + cut)]
for sx in (-1, 1):
    for sy, c in ((-1, CYAN), (1, PINK)):
        x, y = sx * (w + 0.085), sy * (d + 0.085); slab(eight(x, y, 0.16, 0.055), -0.22, 0.095, FRAME, "corner", 0.034, tones=(0x4A3A70,), chips=0)
        hull([(px, py, 0.085) for px, py in eight(x, y, 0.088, 0.032)] + [(px, py, 0.135) for px, py in eight(x + 0.008, y, 0.050, 0.018)], GEM, "gem", c)

# --- the island it stands on, floating in the void ---
boulder(0, 0.05, -0.80, 2.75, 1.95, 0.60, 60); boulder(0.2, 0.1, -1.5, 1.9, 1.3, 0.9, 22)
rocks = [(-2.62, 0.95, -0.2, .42, .5, .34), (-2.75, 0.1, -0.35, .4, .55, .3), (-2.6, -0.85, -0.42, .5, .5, .3), (2.68, 0.75, -0.24, .45, .5, .36), (2.78, -0.2, -0.36, .38, .5, .3), (2.6, -1.05, -0.45, .5, .45, .28),
         (-1.7, 1.72, -0.2, .5, .3, .3), (-0.5, 1.8, -0.25, .55, .3, .26), (0.8, 1.78, -0.2, .5, .3, .3), (1.95, 1.72, -0.12, .45, .35, .38), (-1.2, -1.75, -0.5, .8, .3, .28), (0.9, -1.78, -0.5, .9, .3, .28),
         (-2.42, 0.52, -0.22, .20, .22, .20), (2.44, -0.62, -0.26, .22, .24, .2), (-1.08, 1.62, -0.16, .2, .16, .18), (1.36, 1.60, -0.14, .2, .16, .2), (-2.36, -1.40, -0.38, .26, .22, .2)]
for r in rocks: boulder(*r)
for s in [(-2.75, 1.5, .42, .24), (-2.42, 1.80, .24, .19), (2.7, 1.4, .5, .25), (2.42, 1.78, .3, .18), (3.05, 1.0, .2, .22), (-3.05, 0.9, .16, .22)]: spire(*s)
for cx, cy, z, k, c in ((-2.5, 1.3, 0.02, 1, PINK), (2.45, 1.48, 0.04, .9, PINK), (-0.9, 1.74, -0.02, .6, PINK), (2.62, 0.3, -0.06, .75, VIOLET), (-2.62, -0.35, -0.12, .75, VIOLET), (2.55, -0.95, -0.2, .65, CYAN), (-2.5, -1.2, -0.2, .65, CYAN)): cluster(cx, cy, z, k, c)
# islands far off
for i, (x, y, z, k) in enumerate([(-4.6, 3.6, -1.6, 1), (-6.2, 2.2, -2.6, 1.3), (4.5, 4.0, -1.2, 1.1), (6.0, 2.6, -2.2, 1.2), (3.3, 5.6, -2.6, .8), (-2.9, 6.0, -2.4, .8), (-4.4, -1.6, -3.0, .9), (4.5, -1.8, -3.0, .9)]):
    boulder(x, y, z, .95 * k, .8 * k, .42 * k, 18, HAZE)
    for j in range(3): a = i * 1.3 + j * 2.1; spire(x + math.cos(a) * .42 * k, y + math.sin(a) * .34 * k, z + (0.9 - j * 0.24) * k + 0.3, .24 * k, z, HAZE)
    for j in range(3): shard(x + 0.3 * k * math.cos(j * 2.2 + i), y - 0.35 * k, z + 0.32 * k, k * (0.42 - j * .09), k * .075, .15 + .15 * j, j * 2.4, (PINK, VIOLET, PINK, VIOLET)[i % 4])

# --- one mesh, one unwrap ---
bpy.ops.object.select_all(action="DESELECT")
for o in parts: o.select_set(True)
bpy.context.view_layer.objects.active = parts[0]
bpy.ops.object.join()
arena = bpy.context.object; arena.name = "arena"
# nobody sees it from below
bm = bmesh.new(); bm.from_mesh(arena.data)
bmesh.ops.delete(bm, geom=[f for f in bm.faces if f.normal.z < -0.35 or (f.calc_center_median().z < -1.3 and f.calc_center_median().xy.length < 3.4)], context="FACES"); bm.to_mesh(arena.data); bm.free()
# every flat face is a piece of its own, and the floor is what's looked at, so it gets most of the picture
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT")
bpy.ops.uv.smart_project(angle_limit=0.5, island_margin=0.0015); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode="OBJECT")
uv = arena.data.uv_layers.active.data
for poly in arena.data.polygons:
    c = poly.center; k = 0.12 if c.z < -0.03 and abs(c.x) < 2.0 and abs(c.y) < 1.3 else 1.0 if c.z > -0.03 and abs(c.x) < 2.3 and abs(c.y) < 1.6 else 0.45 if abs(c.x) < 3.4 and abs(c.y) < 2.4 else 0.24
    if k < 1:
        for li in poly.loop_indices: uv[li].uv = uv[li].uv * k
bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_all(action="SELECT"); bpy.ops.uv.select_all(action="SELECT")
bpy.ops.uv.pack_islands(margin=0.0015, rotate=True); bpy.ops.object.mode_set(mode="OBJECT")
print("ARENA", len(arena.data.vertices), "points", len(arena.data.polygons), "faces")

# --- light, only for the bake: cool sky, pink from behind on the left, cyan from the front on the right ---
world = bpy.data.worlds.new("w"); scene.world = world; world.use_nodes = True
world.node_tree.nodes["Background"].inputs[0].default_value = srgb(0x8A80C0); world.node_tree.nodes["Background"].inputs[1].default_value = 0.55
def area(loc, color, power, size, target=(0, 0, 0)):
    li = bpy.data.lights.new("a", "AREA"); li.color = srgb(color)[:3]; li.energy = power; li.size = size
    o = bpy.data.objects.new("a", li); o.location = loc; o.rotation_euler = (Vector(target) - Vector(loc)).to_track_quat("-Z", "Y").to_euler(); scene.collection.objects.link(o); return o
lights = [area((-3.8, 2.8, 1.5), 0xFF4FAD, 95, 1.4), area((3.8, -2.4, 1.7), 0x40E5D0, 70, 1.4), area((0.4, 0.6, 4.6), 0xD8C4FF, 120, 1.6)]

# --- bake ---
scene.render.engine = "CYCLES"; scene.cycles.device = "CPU"; scene.cycles.samples = SAMPLES; scene.cycles.use_denoising = False
scene.render.bake.margin = 6
def bake(name, kind, passes=None):
    img = bpy.data.images.new(name, SIZE, SIZE, float_buffer=True)
    for m in arena.data.materials:
        n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img; m.node_tree.nodes.active = n
    bpy.ops.object.bake(type=kind, **({"pass_filter": passes} if passes else {}))
    return img
def pixels(img): a = np.empty(SIZE * SIZE * 4, np.float32); img.pixels.foreach_get(a); return a.reshape(SIZE, SIZE, 4)
shade = pixels(bake("shade", "DIFFUSE", {"DIRECT", "INDIRECT", "COLOR"}))
for o in lights: o.hide_render = True
world.node_tree.nodes["Background"].inputs[1].default_value = 0
spill = pixels(bake("spill", "DIFFUSE", {"DIRECT", "INDIRECT", "COLOR"})); lamp = pixels(bake("lamp", "EMIT"))
np.savez_compressed(os.path.join(os.environ.get("ARENA_RAW", OUT), "arena-raw.npz"), shade=shade[..., :3].astype(np.float16), spill=spill[..., :3].astype(np.float16), lamp=lamp[..., :3].astype(np.float16))

# --- out ---
flat = bpy.data.materials.new("arena"); flat.use_nodes = True
arena.data.materials.clear(); arena.data.materials.append(flat)
for p in arena.data.polygons: p.material_index = 0
bpy.ops.object.select_all(action="DESELECT"); arena.select_set(True)
for name in ("tone", "own"): arena.data.color_attributes.remove(arena.data.color_attributes[name])
bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, "arena.glb"), use_selection=True, export_materials="NONE", export_animations=False, export_yup=True)
