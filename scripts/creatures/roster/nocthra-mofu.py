"""Dusk Mofu: a puff of night with a samurai's helmet on. The horns on it are the moon. Its fur frays into dusk at the ends."""
from kit.anatomy import *

NIGHT, LILAC, IRON, GOLD = 0x54389C, 0xB49ADC, 0x3C2A5C, 0xD89A48
DUSK = [(0, 0x2A1A5C), (0.35, NIGHT), (0.72, 0x9464D0), (1, 0xF0A8E8)]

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
    c.add("body", stone([(0.17, 0.10), (0.34, 0.20), (0.370, 0.38), (0.31, 0.60), (0.18, 0.74)], (0, 0, -0.02), flats=[((0, 0.5, 0.30), (0, 0.15, 1))], color=[(0, 0x2A1A5C), (0.5, NIGHT), (1, 0x7A54BC)], cuts=24, seed=6), mat="hide", rough=0)
    M, R = (0, 0.410, -0.03), (0.365, 0.345, 0.355)
    # long thin ends that swing out to one side
    for i, (row, name) in enumerate(zip(fluff(M, R, [(-0.20, 10, 0.30, 0.145, 0.55, 0.7, 0.0), (0.22, 9, 0.34, 0.145, 0.65, 0.8, 0.82)], DUSK, seed=33), ("skirt", "coat"))): c.add(name, row, phase=0.25 * i, follow=(M, 0.65, 0.16), **H)
    face(c, 0.470, 0.280, LILAC, 0xE87AB8, 0x3A1E5C, N, iris=0xFFB850)
    for s in (-1, 1): c.add(f"pupil {s}", ball((s * 0.122, 0.500, 0.391), (0.092, 0.118, 0.034), INK, turn=(-0.08, s * 0.28, 0), n=8), ball((s * 0.124 + 0.018, 0.530, 0.407), (0.036, 0.040, 0.016), 0xFFF8F0, n=6), mat="ceramic", rough=0, finish=dict(gloss=0, light=0.25), **N)
    c.add("bib", bib((0, 0.320, 0.355), 0.220, 0.108, [(0, 0x6A4CB0), (0.5, 0xA888DC), (1, 0xF0D8F8)]), follow=((0, 0.32, 0.33), 0.3, 0.06), **H)
    c.add("tail", [block([(x * 0.4, 0.260, -0.340, 0.080, 0.060), (x, 0.290, -0.500, 0.115, 0.080), (x * 1.6, 0.400, -0.580, 0.085, 0.056), (x * 1.5, 0.400 + l, -0.560, 0.008)], DUSK, up=(0, 0.4, -1), sides=5) for x, l in ((0.0, 0.17), (0.085, 0.11), (-0.085, 0.12))], follow=((0, 0.3, -0.35), 0.35, 0.20), **H)
    # the helmet: a bowl of eight plates, a neck guard and the moon in front
    P = [(0, 0x241844), (0.5, IRON), (1, 0x7A5CA8)]
    c.add("bowl", turned([(0.310, 0.0), (0.315, 0.040), (0.275, 0.130), (0.160, 0.205), (0.040, 0.225)], (0, 0.655, -0.03), color=P, sides=10), mat="metal", rough=0.02, **N)
    c.add("rim", turned([(0.318, -0.020), (0.345, -0.008), (0.345, 0.028), (0.318, 0.040)], (0, 0.660, -0.03), color=[(0, 0x8A5030), (0.5, GOLD), (1, 0xF8D080)], sides=10), mat="metal", rough=0.02, **N)
    c.add("top", turned([(0.055, 0.0), (0.060, 0.025), (0.030, 0.060)], (0, 0.870, -0.03), color=GOLD, sides=7), mat="metal", rough=0.02, **N)
    c.add("guard", [lames((np.sin(a) * 0.300, 0.665, np.cos(a) * 0.290 - 0.03), (np.sin(a) * 0.450, 0.480, np.cos(a) * 0.430 - 0.03), 0.150, 0x4A347C, trim=0xE070B0, rows=2, face=(np.sin(a), 0.45, np.cos(a)), thick=0.024, grow=0.15) for a in (1.45, 2.35, TAU / 2, TAU - 2.35, TAU - 1.45)], mat="painted", rough=0.02, **N)
    G = [(0, 0xB87030), (0.4, 0xF0B850), (1, 0xFFF4C8)]
    c.add("moon", [block([(s * 0.0, 0.755, 0.285, 0.066, 0.026), (s * 0.140, 0.790, 0.290, 0.070, 0.028), (s * 0.245, 0.900, 0.275, 0.058, 0.024), (s * 0.265, 1.020, 0.255, 0.036, 0.018), (s * 0.220, 1.120, 0.240, 0.005)], G, up=(0, 0, 1), sides=6, cap=(0.1, 0)) for s in (-1, 1)], ball((0, 0.760, 0.305), (0.080, 0.080, 0.040), 0xE070B0, n=8), mat="metal", glow=0.10, rough=0.02, **N)
    for s in (-1, 1):
        c.add(f"foot {s}", block([(s * 0.120, 0.050, 0.130, 0.070, 0.050), (s * 0.128, 0.055, 0.250, 0.084, 0.055), (s * 0.130, 0.042, 0.330, 0.056, 0.038)], [(0, 0x2A1A5C), (1, 0x7A58B8)], sides=7), **H); c.add(f"heel {s}", block([(s * 0.150, 0.110, -0.10, 0.070, 0.060), (s * 0.165, 0.045, -0.160, 0.076, 0.045)], 0x2A1A5C, sides=6), **H)
