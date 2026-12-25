"""Ember Mofu: a ball of fluff that lay in the campfire too long. Its coat stands up like a flame and the tips still glow. Headband on, ready to jump."""
from kit.anatomy import *

RED, CREAM, BAND = 0xB02A30, 0xF0C8A0, 0xF0E4DC
COAL = [(0, 0x4A1430), (0.30, RED), (0.62, 0xE0481E), (0.85, 0xFF9A3C), (1, 0xFFE09A)]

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
    c.slant = 0.5; H = dict(mat="hide", rough=0.05); N = dict(follow=((0, 0.30, 0), 0.9, 0.05)); hot = [(0, 0), (0.72, 0), (1, 0.55)]
    c.add("body", stone([(0.17, 0.09), (0.33, 0.20), (0.375, 0.42), (0.30, 0.66), (0.14, 0.80)], (0, 0, -0.02), flats=[((0, 0.5, 0.31), (0, 0.15, 1))], color=[(0, 0x4A1430), (0.5, RED), (1, 0xD8402A)], cuts=24, seed=3), mat="hide", rough=0)
    M, R = (0, 0.450, -0.03), (0.365, 0.355, 0.350)
    # up and back, as flames go
    for i, (row, name) in enumerate(zip([*fluff(M, R, [(-0.22, 9, 0.28, 0.165, 0.50, 0.5, 0.0)], COAL, seed=5), *fluff(M, R, [(-0.42, 9, 0.38, 0.165, 0.42, 0.5, 0.66), (0.02, 8, 0.38, 0.155, 0.50, 0.5, 0.92), (0.50, 5, 0.32, 0.135, 0.62, 0.5, 1.65)], COAL, seed=6, fall=-1.0)], ("skirt", "coat", "collar", "mane"))): c.add(name, row, glow=hot, phase=0.2 * i, follow=(M, 0.60, 0.14), **H)
    face(c, 0.480, 0.275, CREAM, 0xE8705A, 0x7A2030, N); c.add("bib", bib((0, 0.350, 0.350), 0.220, 0.110, [(0, 0xC87850), (0.5, 0xF0B880), (1, 0xFFE8C0)]), follow=((0, 0.35, 0.33), 0.3, 0.06), **H)
    c.add("tail", [block([(x * 0.4, 0.260, -0.340, 0.080, 0.060), (x, 0.290, -0.500, 0.115, 0.080), (x * 1.6, 0.400, -0.580, 0.085, 0.056), (x * 1.5, 0.400 + l, -0.560, 0.008)], COAL, up=(0, 0.4, -1), sides=5) for x, l in ((0.0, 0.17), (0.085, 0.11), (-0.085, 0.12))], follow=((0, 0.3, -0.35), 0.35, 0.20), **H)
    # the crown of the flame leans back over its head
    c.add("crown", [block([(x, y, z, w * 0.7), (x * 1.5, y + h * 0.40, z - 0.02, w), (x * 1.7 + 0.02, y + h * 0.75, z - 0.06, w * 0.6), (x * 1.5 + 0.03, y + h, z - 0.15, 0.006)], COAL, up=(0, 0, 1), sides=5) for x, y, z, h, w in ((0.0, 0.745, 0.02, 0.36, 0.100), (0.110, 0.715, -0.02, 0.27, 0.085), (-0.115, 0.715, -0.01, 0.29, 0.085), (0.0, 0.700, -0.16, 0.28, 0.105))], glow=hot, follow=((0, 0.72, 0), 0.45, 0.20), **H)
    for s in (-1, 1): c.add(f"horn {s}", moon((s * 0.165, 0.735, 0.095), s, 0.165, [(0, 0x6A3440), (0.5, 0xE8B080), (1, 0xFFF0D0)], lean=0.02), mat="ceramic", rough=0.03, **N)
    # the headband, knotted at its side
    c.add("band", block([(0, 0.645, 0.020, 0.372, 0.378), (0, 0.730, 0.015, 0.330, 0.330)], [(0, 0xD0B8C0), (1, BAND)], up=(0, 0, 1), sides=12, cap=(0, 0)), mat="painted", rough=0.03, **N)
    c.add("sun", ball((0, 0.690, 0.372), (0.100, 0.082, 0.036), 0xC02434, turn=(-0.5, 0, 0), n=9), mat="painted", rough=0, **N)
    c.add("knot", rock((0.285, 0.690, 0.245), (0.100, 0.105, 0.100), BAND, seed=2, n=11), [ribbon([(0.290, 0.690, 0.255), (0.390, 0.740 + y, 0.300), (0.500, 0.690 + y * 2.4, 0.310)], 0.050, 0.022, [(0, 0xD0B8C0), (0.6, BAND), (1, 0xD85040)], face=(0.1, 0.4, 1), few=3, outline=((0, 0.6), (0.5, 1), (0.9, 1), (1, 0.7))) for y in (0.055, -0.060)], mat="painted", rough=0.03, follow=((0.27, 0.70, 0.22), 0.3, 0.25))
    for s in (-1, 1):
        c.add(f"foot {s}", block([(s * 0.120, 0.050, 0.120 + 0.03 * s, 0.070, 0.050), (s * 0.128, 0.055, 0.240 + 0.03 * s, 0.084, 0.055), (s * 0.130, 0.042, 0.320 + 0.03 * s, 0.056, 0.038)], [(0, 0x5A1A30), (1, 0xA83A34)], sides=7), **H); c.add(f"heel {s}", block([(s * 0.150, 0.110, -0.10, 0.070, 0.060), (s * 0.165, 0.045, -0.160, 0.076, 0.045)], 0x6A1E30, sides=6), **H)
