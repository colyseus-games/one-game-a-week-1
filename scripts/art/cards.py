"""
Paints the cards: takes what paint.py rendered, puts it in front of a painted sky, and goes over it with the brush.
Needs numpy, scipy and pillow.

  python scripts/art/cards.py <work> <out dir> [id...]

For each common and uncommon: <id>.webp, 480x396. For each rare: <id>.webp, the figure cut out at 512x512, <id>-z.webp,
how close each of its points is, and <id>-back.webp, the world behind it at 360x500.
"""
import os
import sys
import zlib
from concurrent.futures import ProcessPoolExecutor
import numpy as np
from PIL import Image
from scipy import ndimage as nd
from scipy.spatial import cKDTree
from painterly import color, kuwahara, linear, noise, ramp, srgb, strokes

# deep, cloud, bright edge, haze between things, sparks
SKIES = {
    "cindra": (0x180A18, 0x7A2438, 0xFF7A3C, 0x5A1E34, 0xFFB45E), "vitrix": (0x0A1030, 0x24489A, 0x40E5D0, 0x1C3A78, 0x9FF4FF), "mosshara": (0x0A1420, 0x1F5A52, 0xB4FF6A, 0x1E4A44, 0xD8FF9A),
    "nocthra": (0x0E0820, 0x4A2488, 0xFF4FAD, 0x34205E, 0xE0B8FF), "cafe": (0x180E1E, 0x6A3440, 0xFFB45E, 0x4A2838, 0xFFD89A),
}
put = lambda col, k: linear(color(col)) * k[..., None]
def disc(shape, cx, cy, r, soft=1.2, sides=0, turn=0.0):
    """A disc, or a polygon with that many sides, and where each point is in it."""
    y, x = np.mgrid[0:shape[0], 0:shape[1]].astype(np.float32); d = np.hypot(x - cx, y - cy)
    if sides: k = 2 * np.pi / sides; a = np.arctan2(y - cy, x - cx) + turn; d = d * np.cos((a % k) - k / 2) / np.cos(k / 2) ** 0.5
    return np.clip((r - d) / soft + 0.5, 0, 1), (x - cx) / r, (y - cy) / r

def sky(planet, h, w, rng, side, step):
    """
    What is behind the stage, in flat angular patches like the figures. `step` is how much there is to see: 1, for commons, is one calm light
    behind the figure and a pale moon. 2 adds clouds and stars, 3 a ringed world and bright edges.
    """
    deep, cloud, edge, haze, spark = SKIES[planet]; y, x = np.mgrid[0:h, 0:w].astype(np.float32); u, v = x / w, y / h; n = lambda s, o=3: noise((h, w), s * w, rng, octaves=o)
    calm = np.exp(-(((u - 0.5) / 0.44) ** 2 + ((v - 0.40) / 0.46) ** 2)); clouds = n(0.40); f = calm * (0.72 if step < 3 else 0.62) + (clouds - 0.5) * (0.10, 0.34, 0.55)[step - 1] + 0.06
    # patches: each has the light of its middle, in clear steps
    many = (46, 80, 130)[step - 1]; at = np.column_stack([rng.uniform(-0.05, 1.05, many) * w, rng.uniform(-0.05, 1.05, many) * h]); wob = np.stack([n(0.12, 2) - 0.5, n(0.12, 2) - 0.5], -1) * w * 0.045; tilt = 0.55; q = np.stack([x + wob[..., 0], (y + wob[..., 1]) + (x - w / 2) * 0.35], -1).reshape(-1, 2); at[:, 1] += (at[:, 0] - w / 2) * 0.35; own = cKDTree(at * [tilt, 1]).query(q * [tilt, 1])[1].reshape(h, w); px, py = np.clip(at[:, 0], 0, w - 1).astype(int), np.clip(at[:, 1] - (at[:, 0] - w / 2) * 0.35, 0, h - 1).astype(int); flat = f[py, px] + rng.normal(0, 0.025, many); f = np.clip(flat[own] * 0.72 + f * 0.28, 0, 1.2)[..., None]
    a, b, c = linear(color(deep)), linear(color(cloud)), linear(color(edge)); img = a + (b * 0.95 - a) * np.clip(f / 0.62, 0, 1) + c * np.clip((f - 0.62) / 0.5, 0, 1) * (0.22, 0.34, 0.55)[step - 1]
    if step == 3: band = np.exp(-(np.abs(clouds - 0.55) / 0.018) ** 1.5) * ramp(0.45, 0.8, n(0.3)); img += put(edge, band * 0.40)
    if planet != "cafe":
        # a moon or a world, cut like a gem, across from where the figure looks
        cx, cy, r = ((0.5 + side * rng.uniform(0.27, 0.35)) * w, rng.uniform(0.20, 0.30) * h, rng.uniform(0.11, 0.16) * w) if step < 3 else ((0.5 + side * 0.06) * w, 0.34 * h, 0.35 * min(w, h * 1.1)); k, px, py = disc((h, w), cx, cy, r, sides=int(rng.integers(10, 14)) + 4 * (step == 3), turn=rng.uniform(0, 1)); spots = rng.normal(0, 0.55, (26 if step < 3 else 44, 2)); face = cKDTree(spots).query(np.stack([px, py], -1).reshape(-1, 2))[1].reshape(h, w); sx, sy = spots[:, 0], spots[:, 1]; lit = np.clip(0.62 * sx * side - 0.62 * sy + 0.5 * np.sqrt(np.clip(1 - sx * sx - sy * sy, 0, 1)) + rng.normal(0, 0.06, len(spots)), 0.05, 1)[face]
        tone = [0xC8A8D8, cloud, 0x7A5FB8][rng.integers(3)] if step < 3 else {"cindra": 0xE08A6A, "vitrix": 0x8AA8E8, "mosshara": 0x9AC8A0, "nocthra": 0xB48AE0}[planet]; body = put(tone, lit * (0.42, 0.62, 0.62)[step - 1]) + linear(color(deep)) * 0.6 + put(edge, np.clip(1 - np.abs(np.hypot(px, py) - 0.96) * 9, 0, 1) * lit * (step == 3) * 0.5); k = k * (0.55, 0.85, 1.0)[step - 1]; img = img * (1 - k[..., None]) + body * k[..., None]
        if step == 3:
            tip = rng.uniform(0.15, 0.5) * rng.choice([-1, 1]); qx, qy = px * np.cos(tip) + py * np.sin(tip), (py * np.cos(tip) - px * np.sin(tip)) / 0.26; q = np.hypot(qx, qy); front = (qy > 0) | (k < 0.5)
            for ring, wide, col, s in ((1.32, 0.05, edge, 0.75), (1.48, 0.03, 0xFFD0A0, 0.6), (1.62, 0.02, edge, 0.4)): img += put(col, np.clip(1.6 - np.abs(q - ring) / wide * 1.6, 0, 1) * front * s)
        stars = np.zeros((h, w), np.float32); m = (0, 34, 110)[step - 1]; stars[rng.integers(0, int(h * 0.7), m), rng.integers(0, w, m)] = rng.random(m) ** 3 * 14; img += (nd.gaussian_filter(stars, w / 900) * 2.0 * (1 - k))[..., None]
    else:
        # the café at night: a few hanging lamps
        for i in range((2, 5, 10)[step - 1]):
            r = rng.uniform(0.022, 0.045) * w; cx, cy = (rng.uniform(0.04, 0.28) if i % 2 else rng.uniform(0.72, 0.96)) * w, rng.uniform(0.05, 0.42) * h; k, px, py = disc((h, w), cx, cy, r, sides=8); img += put([0xFFB45E, 0xFF9A6A, 0xFFD89A][i % 3], k * 0.65 + np.exp(-np.hypot(px, py) * 0.9) * 0.16); cord = (np.abs(x - cx) < w * 0.0016) & (y < cy); img = np.where(cord[..., None], img * 0.45, img)
    return img

def motes(planet, h, w, rng, count, near):
    """Embers, bubbles, pollen or stardust. The near ones are large and out of focus."""
    out = np.zeros((h, w, 3), np.float32); tone = SKIES[planet][4]
    for _ in range(count):
        big = rng.random() < 0.18 and near; r = w * (rng.uniform(0.008, 0.02) if big else rng.uniform(0.0014, 0.0038)); cx, cy = rng.uniform(0, w), rng.uniform(0.05, 1) * h; x0, x1, y0, y1 = int(max(0, cx - r * 5)), int(min(w, cx + r * 5)), int(max(0, cy - r * 5)), int(min(h, cy + r * 5))
        if x1 <= x0 or y1 <= y0: continue
        y, x = np.mgrid[y0:y1, x0:x1].astype(np.float32); d = np.hypot(x - cx, y - cy) / r; k = np.clip(1.4 - d, 0, 1) * (0.14 if big else 1.5) + np.exp(-d * 1.1) * (0.03 if big else 0.32); out[y0:y1, x0:x1] += put(tone, k * rng.uniform(0.3, 1.1))
    return out

def film(x):
    """Bright light rolls off instead of clipping, and shadows keep a little violet."""
    x = np.maximum(x, 0) * 0.92; peak = x.max(-1, keepdims=True); x = x + np.maximum(peak - 1.6, 0) * 0.14; y = 1 - np.exp(-x * 1.25); return y + linear(color(0x120C24)) * (1 - y) ** 6 * 0.7
def bloom(x, w):
    hot = np.minimum(np.maximum(x - 0.8, 0), 4); return sum(nd.gaussian_filter(hot, (w * s, w * s, 0)) * k for s, k in ((0.006, 0.35), (0.018, 0.22), (0.05, 0.16)))
def brush(img, rng, radius, hairs):
    """Large strokes first, then smaller ones where there's detail, as a painter works."""
    big, small = kuwahara(img, radius, sigma=4.0), kuwahara(img, radius * 0.42, sigma=1.8); gray = img.mean(-1); detail = nd.gaussian_filter(np.abs(gray - nd.gaussian_filter(gray, radius * 0.8)), radius * 0.7); k = ramp(0.012, 0.05, detail)[..., None]
    return strokes(big * (1 - k) + small * k, rng, hairs, 7)
def grade(img, planet, dark=0.55):
    h, w, _ = img.shape; y, x = np.mgrid[0:h, 0:w].astype(np.float32); d = np.hypot((x / w - 0.5) / 0.72, (y / h - 0.46) / 0.74); img = img * (1 - dark * ramp(0.55, 1.15, d))[..., None]; gray = img @ np.array([0.3, 0.59, 0.11], np.float32); tint = color(0x2A1A4A); img = img + (tint * 0.35 - img * 0.12) * (1 - ramp(0, 0.35, gray))[..., None] * 0.35
    return np.clip(gray[..., None] + (img - gray[..., None]) * 1.16, 0, 1)

def join(raw, z, planet, back, rng):
    """The render over the sky, with haze that takes over with distance."""
    alpha = np.clip(raw[..., 3:4], 0, 1); rgb = np.maximum(raw[..., :3], 0); z = np.where(z > 1e3, 60, z); near = np.percentile(z[raw[..., 3] > 0.5], 12) if (raw[..., 3] > 0.5).any() else 4; k = (1 - np.exp(-np.maximum(z - near - 2.0, 0) * 0.2))[..., None]; h, w = z.shape; clouds = noise((h, w), w * 0.35, rng)[..., None]
    haze = linear(color(SKIES[planet][3])) * (0.55 + 0.35 * clouds); rgb = rgb * (1 - k) + haze * alpha * k; return rgb + back * (1 - alpha)

def small(img, w, h): return Image.fromarray((np.clip(img, 0, 1) * 255 + 0.5).astype(np.uint8)).resize((w, h), Image.LANCZOS)

def paint(job):
    work, out, card = job; data = np.load(f"{work}/raw/{card}.npz"); planet = card.split("-")[0]; seed = zlib.crc32(card.encode()); rng = np.random.default_rng(seed + 1); side = 1 if data["turn"] > 0 else -1; step = int(data["step"]); size = 3.0
    if "framed" in data:
        raw = data["framed"].astype(np.float32); h, w = raw.shape[:2]; img = join(raw, data["framed_z"].astype(np.float32), planet, sky(planet, h, w, rng, side, step), rng); img += motes(planet, h, w, rng, (0, 12, 40)[step - 1], step == 3); img += bloom(img, w); img = grade(brush(srgb(film(img)), rng, size, 0.014), planet); small(img, 480, 396).save(f"{out}/{card}.webp", quality=82, method=6)
        return card, os.path.getsize(f"{out}/{card}.webp")
    raw = data["back"].astype(np.float32); h, w = raw.shape[:2]; img = join(raw, data["back_z"].astype(np.float32), planet, sky(planet, h, w, rng, side, step), rng); img += motes(planet, h, w, rng, 40, False); img += bloom(img, w); img = grade(brush(srgb(film(img)), rng, 3.0, 0.014), planet, 0.3); small(img, 360, 499).save(f"{out}/{card}-back.webp", quality=78, method=6)
    raw = data["figure"].astype(np.float32); z = data["figure_z"].astype(np.float32); h, w = z.shape; alpha = np.clip(raw[..., 3:4], 0, 1); body = np.maximum(raw[..., :3], 0) / np.maximum(alpha, 1e-3) * (alpha > 0.01)
    # colors run out past the edge, so the brush doesn't pull in black
    grown = body * alpha; weight = alpha.copy(); soft = sum(nd.gaussian_filter(grown, (s, s, 0)) for s in (2, 6, 14)) / np.maximum(sum(nd.gaussian_filter(weight, (s, s, 0)) for s in (2, 6, 14)), 1e-4); full = body * alpha + soft * (1 - alpha); full += bloom(full * alpha, w); pic = grade(brush(srgb(film(full)), rng, size, 0.014), planet, 0.0)
    halo = np.clip(bloom(body * alpha, w).max(-1, keepdims=True) * 1.1, 0, 0.75) * (1 - alpha); a = np.clip(nd.gaussian_filter(alpha, (0.6, 0.6, 0)) + halo, 0, 1); small(np.dstack([pic, a[..., 0]]), 512, 512).save(f"{out}/{card}.webp", quality=84, alpha_quality=76, method=6, exact=False)
    solid = alpha[..., 0] > 0.6; zz = np.where(solid & (z < 1e3), z, np.nan); lo, hi = np.nanpercentile(zz, 1), np.nanpercentile(zz, 99); near = np.where(np.isnan(zz), 0, np.clip((hi - zz) / max(hi - lo, 1e-3), 0, 1)); spread = nd.gaussian_filter(solid.astype(np.float32), 7); near = nd.gaussian_filter(near.astype(np.float32), 7) / np.maximum(spread, 0.05) * np.clip(spread * 3, 0, 1) + 0.35 * (1 - np.clip(spread * 3, 0, 1)); Image.fromarray((np.clip(near, 0, 1) * 255).astype(np.uint8)).resize((128, 128), Image.LANCZOS).save(f"{out}/{card}-z.webp", quality=70, method=6)
    return card, sum(os.path.getsize(f"{out}/{card}{e}.webp") for e in ("", "-z", "-back"))

if __name__ == "__main__":
    work, out, *only = sys.argv[1:]; os.makedirs(out, exist_ok=True); cards = only or [f[:-4] for f in sorted(os.listdir(f"{work}/raw")) if f.endswith(".npz")]; total = 0
    with ProcessPoolExecutor(5) as pool:
        for card, size in pool.map(paint, [(work, out, c) for c in cards]): total += size
    print(f"{len(cards)} cards, {total / 1024:.0f} KB")
