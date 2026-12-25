"""Meadow Mofu: a tussock of moss under a straw hat, and a sprout has pushed right through the hat. There is already a second, tiny one growing at its side."""
from kit.anatomy import *

MOSS, CREAM, STRAW, LIME = 0x5E9A44, 0xE4E8B4, 0xD8A850, 0xB4E060
GRASS = [(0, 0x28503C), (0.35, MOSS), (0.75, 0x98CC50), (1, 0xDCF48C)]

def fluff(mid, r, rows, color, seed=1, fall=1.0):
    """A coat of a few big locks, cut like wedges: each lies on a ball and comes to a point. Rows of (height -1 to 1, how many, long, wide, out, lift, open): `out` is how far they stand off, `lift` how much the tips curl up, `open` the angle left free in front. `fall` below 0 lets them stand up."""
    g = np.random.default_rng(seed); m, r, locks = vec(mid), vec(r), []
    for h, n, long, wide, out, lift, gap in rows:
        k = np.sqrt(1 - h * h); row = []
        for i in range(n):
            a = gap + (TAU - 2 * gap) * i / (n - 1) if gap else (i + 0.5) * TAU / n
            a += g.uniform(-0.10, 0.10); l, w = long * g.uniform(0.84, 1.18), wide * g.uniform(0.88, 1.12); q = vec([np.sin(a) * k, h, np.cos(a) * k]); f = unit(q / r); down = unit(vec([np.sin(a) * h, -k, np.cos(a) * h]) * r); way = unit(f * out + down * fall); tip = unit(way + f * out * 0.4 + (0, lift, 0)); p = m + q * r - f * 0.050
            b, c = p + way * l * 0.34 + f * 0.016, p + way * l * 0.74 + f * 0.010; row.append(block([(*p, w * 0.70, w * 0.40), (*b, w, w * 0.46), (*c, w * 0.78, w * 0.32), (*(c + tip * l * 0.36), 0.008)], color, up=f, sides=5, cap=(0.15, 0), turn=0.75))
        locks.append(row)
    return locks

def moon(root, s, size, color, lean=0.0):
    """A small horn like a crescent moon: fat in the middle, both ends thin."""
    x, y, z = root; return block([(x, y, z, size * 0.24), (x + s * size * 0.42, y + size * 0.26, z - lean * 0.3, size * 0.27), (x + s * size * 0.62, y + size * 0.78, z - lean * 0.7, size * 0.20), (x + s * size * 0.40, y + size * 1.22, z - lean, 0.005)], color, up=(0, 0, 1), sides=6, cap=(0.1, 0))

def face(c, y, z, pale, blush, nose, move, iris=None, wide=0.120, size=0.124):
    """The face all Mofus have: a flat pale mask in the fur, two big eyes far apart, a button of a nose and an open smile."""
    c.add("mask", stone([(0.215, -0.10), (0.232, 0.0), (0.190, 0.075), (0.120, 0.105)], (0, y, z), (0, 0, 1), [(0, dark(pale, 0.8)), (0.5, pale), (1, light(pale, 0.4))], cuts=16, seed=4, wide=(1.10, 0.92), flats=[((s * 0.12, 0.070, -0.03), (s * 0.30, 1, -0.06)) for s in (-1, 1)]), mat="hide", rough=0, **move)
    eyes(c, (wide, y + 0.030, z + 0.080), size, out=0.28, up=0.08, tall=1.22, iris=iris, **move)
    c.add("blush", [ball((s * 0.180, y - 0.066, z + 0.060), (0.068, 0.044, 0.030), blush, turn=(0, s * 0.55, 0), n=8) for s in (-1, 1)], mat="hide", rough=0, **move)
    c.add("nose", ball((0, y - 0.006, z + 0.112), (0.056, 0.036, 0.036), nose, n=6), mat="ceramic", rough=0, **move)
    c.add("smile", block([(-0.066, y - 0.044, z + 0.090, 0.013, 0.014), (-0.028, y - 0.066, z + 0.098, 0.031, 0.020), (0.028, y - 0.066, z + 0.098, 0.031, 0.020), (0.066, y - 0.044, z + 0.090, 0.013, 0.014)], 0x3A1430, up=(0, 0, 1), sides=6, cap=(0.2, 0.2)), mat="ceramic", rough=0, **move)
    c.add("tongue", ball((0.004, y - 0.084, z + 0.119), (0.058, 0.044, 0.026), [(0, 0xF08A98), (1, 0xD8607A)], turn=(0.15, 0, 0), n=8), mat="ceramic", rough=0, **move)

def bib(at, long, wide, color):
    """Three pale locks under the chin."""
    x, y, z = at; return [block([(x + d * 0.6, y, z - 0.050, wide * 0.7, wide * 0.4), (x + d * 1.1, y - l * 0.40, z, wide, wide * 0.45), (x + d * 1.2, y - l * 0.76, z - 0.004, wide * 0.7, wide * 0.32), (x + d * 1.0, y - l, z + 0.010, 0.008)], color, up=(0, 0, 1), sides=5, cap=(0.1, 0), turn=0.75) for d, l in ((-0.130, long * 0.82), (0.130, long * 0.86), (0.0, long))]

def build(c):
    c.slant = 0.5; H = dict(mat="hide", rough=0.06); N = dict(follow=((0, 0.30, 0), 0.9, 0.05))
    c.add("body", stone([(0.19, 0.09), (0.36, 0.18), (0.385, 0.36), (0.32, 0.58), (0.18, 0.72)], (0, 0, -0.02), flats=[((0, 0.5, 0.31), (0, 0.15, 1))], color=[(0, 0x28503C), (0.5, MOSS), (1, 0x8CC050)], cuts=24, seed=12), mat="hide", rough=0)
    M, R = (0, 0.400, -0.03), (0.380, 0.340, 0.365)
    for i, (row, name) in enumerate(zip(fluff(M, R, [(-0.25, 10, 0.29, 0.155, 0.50, 0.35, 0.0), (0.22, 9, 0.30, 0.155, 0.62, 0.4, 0.80), (0.66, 7, 0.26, 0.140, 0.70, 0.4, 1.0)], GRASS, seed=21), ("skirt", "coat", "collar"))): c.add(name, row, phase=0.2 * i, follow=(M, 0.60, 0.09), **H)
    face(c, 0.455, 0.280, CREAM, 0xF09A78, 0x4A5A30, N); c.add("bib", bib((0, 0.310, 0.355), 0.215, 0.110, [(0, 0x88A858), (0.5, 0xC8DC84), (1, 0xF4F8C8)]), follow=((0, 0.3, 0.33), 0.3, 0.06), **H)
    c.add("tail", [block([(x * 0.4, 0.260, -0.340, 0.080, 0.060), (x, 0.290, -0.500, 0.115, 0.080), (x * 1.6, 0.400, -0.580, 0.085, 0.056), (x * 1.5, 0.400 + l, -0.560, 0.008)], GRASS, up=(0, 0.4, -1), sides=5) for x, l in ((0.0, 0.17), (0.085, 0.11), (-0.085, 0.12))], follow=((0, 0.3, -0.35), 0.35, 0.20), **H)
    # a straw hat, pushed back so it can see
    hat = lambda m: m.turn(-0.24, 0, 0.10, about=(0, 0.68, -0.02))
    c.add("hat", hat(turned([(0.425, 0.0), (0.440, 0.018), (0.270, 0.110), (0.120, 0.205), (0.020, 0.232)], (0, 0.675, -0.02), color=[(0, 0x8A5A34), (0.12, STRAW), (0.6, 0xE8C070), (1, 0xF8E0A0)], sides=11)), mat="painted", rough=0.04, **N)
    c.add("hat band", hat(turned([(0.232, 0.128), (0.240, 0.142), (0.176, 0.182), (0.160, 0.182)], (0, 0.675, -0.02), color=[(0, 0x2E6A50), (1, 0x4AA070)], sides=11)), mat="painted", rough=0.02, **N)
    S = dict(follow=((0, 0.88, -0.07), 0.35, 0.22)); c.add("stem", block([(0.0, 0.870, -0.070, 0.030), (0.010, 0.960, -0.075, 0.024), (0.035, 1.040, -0.060, 0.020)], [(0, 0x4A8A3C), (1, LIME)], up=(0, 0, 1), sides=5), **H, **S)
    c.add("sprout", [plate([(0.030, 1.030, -0.060), (0.030 + s * 0.110, 1.120 + y, -0.030), (0.030 + s * 0.235, 1.085 + y, 0.020)], 0.082, 0.030, [(0, 0x4A9A3C), (0.5, LIME), (1, 0xF0FCB0)], face=(-s * 0.35, 0.8, 0.7), outline="leaf", cup=0.25) for s, y in ((-1, 0.02), (1, 0.05))], mat="painted", rough=0, **S)
    for s in (-1, 1): c.add(f"horn {s}", moon((s * 0.275, 0.545, 0.170), s, 0.125, [(0, 0x5A4A34), (0.5, 0xC8B078), (1, 0xFFF4CC)], lean=0.02), mat="ceramic", rough=0.03, **N)
    # the little one: the same again, as a bud
    b = vec([0.315, 0.200, 0.385]); L = dict(follow=((0.28, 0.2, 0.25), 0.35, 0.10)); c.add("little one", rock(b, (0.200, 0.190, 0.180), GRASS, seed=7, n=15), [block([(*(b + (np.sin(a) * 0.05, 0.02, np.cos(a) * 0.05 - 0.01)), 0.05), (*(b + (np.sin(a) * 0.12, -0.03, np.cos(a) * 0.11 - 0.01)), 0.045), (*(b + (np.sin(a) * 0.17, -0.06, np.cos(a) * 0.15 - 0.01)), 0.005)], GRASS, up=(0, 1, 0), sides=5) for a in (1.5, 2.6, 3.7, 4.8)], **H, **L)
    c.add("little face", ball(b + (0.012, 0.010, 0.066), (0.142, 0.120, 0.060), CREAM, turn=(0, 0.15, 0), n=8), mat="hide", rough=0.02, **L); c.add("little eyes", [ball(b + (0.012 + s * 0.036, 0.020, 0.098), (0.034, 0.044, 0.020), INK, n=6) for s in (-1, 1)], mat="ceramic", rough=0, **L)
    c.add("little sprout", [leaf(b + (0, 0.085, 0), b + (s * 0.080, 0.155, 0.02), 0.032, 0x9CD850) for s in (-1, 1)], mat="painted", rough=0, **L)
    for s in (-1, 1):
        c.add(f"foot {s}", block([(s * 0.120, 0.050, 0.140, 0.070, 0.050), (s * 0.128, 0.055, 0.260, 0.086, 0.055), (s * 0.130, 0.042, 0.340, 0.056, 0.038)], [(0, 0x2E5A3A), (1, 0x7AA850)], sides=7), **H); c.add(f"heel {s}", block([(s * 0.160, 0.110, -0.10, 0.074, 0.060), (s * 0.170, 0.045, -0.160, 0.080, 0.045)], 0x2E5A3A, sides=6), **H)
