"""Frost Mofu: a snowball that grew feet. Its coat hangs in three layers with frost at the tips, and its scarf is much too big for it."""
from kit.anatomy import *

ICE, SNOW, SCARF = 0x7AA8E0, 0xDCE8F8, 0x2C3C9C
FROST = [(0, 0x3A5AA8), (0.35, ICE), (0.70, 0xB4D4F4), (1, 0xF4FCFF)]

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
    c.slant = 0.5; H = dict(mat="hide", rough=0.05); N = dict(follow=((0, 0.30, 0), 0.9, 0.05))
    c.add("body", stone([(0.20, 0.10), (0.36, 0.20), (0.395, 0.40), (0.32, 0.66), (0.16, 0.82)], (0, 0, -0.03), flats=[((0, 0.5, 0.33), (0, 0.15, 1))], color=[(0, 0x3A5AA8), (0.5, ICE), (1, 0xC4DCF6)], cuts=24, seed=8), mat="hide", rough=0)
    M, R = (0, 0.450, -0.03), (0.385, 0.370, 0.370)
    # heavy as snow on a roof: everything hangs
    for i, (row, name) in enumerate(zip(fluff(M, R, [(-0.12, 9, 0.35, 0.175, 0.30, -0.1, 0.0), (0.45, 8, 0.33, 0.170, 0.38, 0.0, 0.85), (0.86, 7, 0.27, 0.150, 0.20, 0.0, 0.80)], FROST, seed=11), ("skirt", "coat", "cap"))): c.add(name, row, phase=0.2 * i, follow=(M, 0.70, 0.07), **H)
    face(c, 0.560, 0.290, SNOW, 0xF0A0C0, 0x3A4A90, N)
    c.add("tail", [block([(x * 0.4, 0.260, -0.340, 0.080, 0.060), (x, 0.290, -0.500, 0.115, 0.080), (x * 1.6, 0.400, -0.580, 0.085, 0.056), (x * 1.5, 0.400 + l, -0.560, 0.008)], FROST, up=(0, 0.4, -1), sides=5) for x, l in ((0.0, 0.17), (0.085, 0.11), (-0.085, 0.12))], follow=((0, 0.3, -0.35), 0.35, 0.20), **H)
    c.add("tuft", [block([(x * 0.5, 0.780, -0.03, w * 0.8), (x, 0.780 + h * 0.45, -0.01, w, w * 0.8), (x + d * 0.5, 0.780 + h * 0.85, 0.02, w * 0.66, w * 0.5), (x + d * 1.5, 0.780 + h, 0.06, 0.007)], [(0, ICE), (0.45, 0xB4D4F4), (1, 0xFFFFFF)], up=(0, 0, 1), sides=5) for x, h, w, d in ((0.0, 0.250, 0.100, 0.075), (0.095, 0.150, 0.070, 0.060), (-0.095, 0.165, 0.074, -0.050))], follow=((0, 0.8, 0), 0.3, 0.16), **H)
    for s in (-1, 1): c.add(f"horn {s}", moon((s * 0.175, 0.780, 0.040), s, 0.185, [(0, 0x4A64B8), (0.5, 0x9CD0F0), (1, 0xF0FFFF)], lean=0.02), mat="crystal", glow=0.12, **N)
    # a ninja's scarf, twice around, and its ends in the wind
    W = [(0, dark(SCARF)), (0.5, SCARF), (1, 0x5C74DC)]
    c.add("scarf", block([(0, 0.300, 0.030, 0.380, 0.375), (0, 0.335, 0.045, 0.402, 0.396), (0, 0.372, 0.040, 0.378, 0.372)], W, up=(0, 0, 1), sides=11, cap=(0, 0)).turn(0, 0, -0.09, about=(0, 0.33, 0)), mat="painted", rough=0.05); c.add("scarf over", block([(0.0, 0.350, 0.030, 0.385, 0.370), (0.0, 0.385, 0.038, 0.402, 0.384), (0, 0.425, 0.025, 0.360, 0.345)], W, up=(0, 0, 1), sides=10, cap=(0, 0)).turn(0, 0, 0.07, about=(0, 0.38, 0)), mat="painted", rough=0.05)
    c.add("scarf ends", rock((0.285, 0.335, 0.370), (0.160, 0.150, 0.130), 0x4458C0, seed=4, n=12), [ribbon([(0.310, 0.335, 0.360), (0.450 + x, 0.300 + y, 0.370), (0.560 + x, 0.170 + y * 2.2, 0.330)], 0.082, 0.028, [(0, SCARF), (0.7, 0x5C74DC), (0.86, 0x40D8E0), (1, 0xB8F8FF)], face=(0.3, 0.3, 1), few=3, outline=((0, 0.6), (0.5, 1), (0.95, 1), (1, 0.6))) for x, y in ((0.07, 0.07), (-0.10, -0.05))], mat="painted", rough=0.04, follow=((0.30, 0.33, 0.36), 0.40, 0.24))
    for s in (-1, 1):
        c.add(f"foot {s}", block([(s * 0.130, 0.050, 0.150, 0.070, 0.050), (s * 0.138, 0.055, 0.270, 0.088, 0.055), (s * 0.140, 0.042, 0.350, 0.058, 0.038)], [(0, 0x3A5AA8), (1, 0x8CB4E8)], sides=7), **H); c.add(f"heel {s}", block([(s * 0.160, 0.110, -0.10, 0.074, 0.060), (s * 0.170, 0.045, -0.160, 0.080, 0.045)], 0x3A5AA8, sides=6), **H)
