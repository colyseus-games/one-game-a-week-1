/*
 * The worlds of the 7th century's rare cards: ninjas and samurai in space. What the functions in them are for, and what they can
 * use, is in foil.ts. The super rares also have goldLines() and polish(), which come from there unless a card has its own.
 */

/** For the super rares: light that crosses the card as it leans, and stars that answer it. */
const SHINE = `
/** Stars with four points, each lit at its own angle. */
float sparks(vec2 p, float count) {
  vec2 q = p * count, cell = floor(q), h = hash2(cell + 3.7);
  vec2 g = abs(fract(q) - 0.3 - 0.4 * h);
  float lit = pow(0.5 + 0.5 * sin(h.x * TAU + dot(uTilt, h * 12.0 - 6.0) + uTime * (0.4 + h.y)), 10.0);
  return min(0.0022 / (g.x * g.y + 0.001), 1.0) * ramp(0.28, 0.0, g.x + g.y) * lit * step(0.4, hash(cell + 8.1));
}
/** A band of white light, split into its colors where it ends. It wanders on its own and runs when the card leans. */
vec3 sweep(vec2 p, vec2 way, float narrow) {
  float b = (fract((dot(p, way) + dot(uTilt, vec2(1.8, 1.4)) - uTime * 0.10) * 0.36) - 0.5) / 0.36;
  vec3 at3 = (b + vec3(-0.07, 0.0, 0.07)) * narrow;
  return exp(-at3 * at3);
}
/** Colors of a prism for this spot and this angle. */
vec3 prism(float t) { return rainbow(t + dot(uTilt, vec2(0.9, 0.7))); }
/** Distance to a line from a to b. */
float seg(vec2 p, vec2 a, vec2 b) { vec2 d = b - a; return length(p - a - d * clamp(dot(p - a, d) / dot(d, d), 0.0, 1.0)); }
`;

/** The Mofus are one family: all four have a border of fluff, and light that strokes their fur the way it lies. */
const FLUFFY = `
vec3 goldLines(vec3 c, float edge, float smoothing) {
  vec2 q = abs(vP);
  float along = q.x > q.y - 0.38667 ? vP.y : vP.x;
  float fluff = abs(edge + 0.054 + 0.024 * abs(cos(along * 11.0))) - 0.003;
  float line = min(abs(edge + 0.026) - 0.007, fluff);
  float run = atan(vP.y, vP.x) / TAU + dot(uTilt, vec2(0.16, 0.12));
  float gleam = pow(0.5 + 0.5 * sin(run * TAU * 3.0 - uTime * 0.7), 5.0);
  vec3 gold = mix(TRIM * 0.66, vec3(1.0, 0.96, 0.86), gleam) + (rainbow(run * 3.0) - 0.4) * 0.14;
  c *= 1.0 - 0.55 * ramp(-0.1, -0.05, edge);
  c += TRIM * exp(-max(line, 0.0) * 42.0) * (0.12 + gleam * 0.4);
  return mix(c, gold, ramp(smoothing, -smoothing * 0.5, line));
}
vec3 polish(vec2 p, vec3 color) {
  // soft and in stripes, as on something you want to touch. The pale face stays as it was painted
  float light = dot(color, vec3(0.35, 0.45, 0.2)), locks = noise(vec2(atan(p.x, -p.y + 0.1) * 9.0, length(p) * 2.0));
  float band = pow(0.5 + 0.5 * sin(dot(p, vec2(3.4, 2.8)) + locks * 1.6 + dot(uTilt, vec2(5.0, 4.0)) - uTime * 0.5), 5.0);
  return mix(TRIM, rainbow(locks * 0.5 + dot(p, vec2(0.6, 0.8)) + dot(uTilt, vec2(0.7, 0.5))), 0.45) * (0.03 + band * 0.30) * ramp(0.75, 0.35, light);
}
`;

export const seventhWorlds = (GOLD: string): Record<string, string> => ({
  // Enkai, the Comet Ronin: comets fall past him, each with a tail of fire
  "cindra-ronin": `
const vec3 TRIM = vec3(1.0, 0.56, 0.32);
vec3 scene() {
  vec3 c = mix(vec3(0.05, 0.02, 0.10), vec3(0.34, 0.05, 0.12), ramp(0.35, 0.8, fbm(at(4.4) * 1.2 + 4.0)));
  c += vec3(1.0, 0.9, 0.8) * (motes(at(5.0), 6.0, vec2(0), 0.09) + motes(at(4.2) + 5.0, 9.0, vec2(0), 0.10) * 0.6);
  for (int i = 0; i < 5; i++) {
    float n = float(i);
    vec2 q = turn(-0.75) * at(4.0 - n * 0.6) * (1.5 - n * 0.12) + n * 2.7;
    float lane = floor(q.x * 1.6), h = hash(vec2(lane, n)), x = fract(q.x * 1.6) - 0.5;
    float y = fract(q.y * 0.22 - uTime * (0.05 + 0.04 * h) + h * 7.0);
    float head = ramp(0.11, 0.0, length(vec2(x * 0.62, (y - 0.92) * 4.5)));
    float tail = pow(y / 0.92, 3.0) * step(y, 0.92) * ramp(0.03 + 0.20 * y, 0.0, abs(x) + 0.10 * noise(vec2(x * 9.0, y * 24.0)));
    vec3 fire = mix(vec3(0.9, 0.14, 0.08), vec3(1.0, 0.78, 0.4), tail);
    c += (fire * tail * 0.9 + vec3(1.0, 0.95, 0.8) * head * 1.4) * step(0.35, h) * (0.5 + n * 0.12);
  }
  return c;
}
vec3 foil(vec2 p) {
  // cuts of a sword, long and slightly curved
  vec2 q = turn(0.62) * p;
  q.y += q.x * q.x * 0.16;
  float row = floor(q.y * 6.0), h = hash(vec2(row, 3.0)), y = fract(q.y * 6.0) - 0.5;
  float from = -1.5 + h * 1.4, cut = ramp(from, from + 0.2, q.x) * ramp(from + 1.9, from + 0.6, q.x);
  float edge = ramp(0.16 * cut + 0.001, 0.0, abs(y));
  float lit = pow(0.5 + 0.5 * sin(q.x * 1.6 + h * 5.0 + dot(uTilt, vec2(4.6, 3.6))), 5.0);
  return mix(vec3(1.0, 0.52, 0.24), rainbow(q.x * 0.25 + h * 0.2 + dot(uTilt, vec2(0.6))), 0.45) * edge * cut * (0.10 + lit * 0.85);
}
vec3 front() { return vec3(1.0, 0.62, 0.26) * (motes(at(-0.45), 2.7, vec2(0.45, -0.55), 0.09) + motes(at(-0.85) + 4.0, 1.7, vec2(0.35, -0.6), 0.06)); }
`,

  // The same, at tea: he sits on a comet of ice, in a bubble the color of tea, and behind him the light opens like a lotus
  "cindra-ronin-alt": `
#define SUPER
#define ALIVE 0.62
const vec3 TRIM = vec3(1.0, 0.76, 0.40);
${SHINE}
float petals(vec2 q, float count, float size) { float a = abs(fract(atan(q.x, -q.y) / TAU * count) - 0.5) * 2.0; return length(q) - size * (0.55 + 0.45 * pow(a, 0.8)); }
vec3 scene() {
  // deep space, warm on the side where the sun is
  vec2 far = at(4.8);
  float gas = fbm(far * 1.3 + 2.0), veil = fbm(far * 2.6 - gas * 1.6 + uTime * 0.02);
  vec3 c = mix(vec3(0.03, 0.02, 0.10), vec3(0.46, 0.10, 0.20), ramp(0.36, 0.75, gas));
  c += vec3(0.95, 0.42, 0.18) * ramp(0.52, 0.86, veil) * 0.55 + vec3(0.12, 0.30, 0.70) * ramp(0.62, 0.32, gas) * ramp(0.4, 0.8, veil) * 0.6;
  c += vec3(1.0, 0.94, 0.86) * (motes(at(6.0), 6.5, vec2(0), 0.10) + motes(at(5.2) + 5.0, 11.0, vec2(0), 0.11) * 0.7);
  // a lotus of light, petal behind petal, opening slowly
  for (int i = 0; i < 6; i++) {
    float n = float(i);
    vec2 q = turn(n * 0.262 + uTime * 0.02 * (mod(n, 2.0) * 2.0 - 1.0)) * (at(3.6 - n * 0.4) - MID);
    float d = petals(q, 12.0, 1.65 - n * 0.20 + 0.03 * sin(uTime * 0.5 + n));
    vec3 tone = mix(vec3(1.0, 0.40, 0.14), vec3(1.0, 0.90, 0.60), n / 5.0);
    c += tone * (ramp(0.022, 0.0, abs(d)) * 0.75 + exp(-abs(d) * 12.0) * 0.20 + ramp(0.0, -0.8, d) * 0.07);
  }
  c += vec3(1.0, 0.72, 0.36) * exp(-length(at(2.6) - MID) * 1.9) * 0.9;
  // below, the ice of the comet: clear blocks, each with an edge that catches the fire
  vec2 ice = at(1.4) * vec2(2.6, 3.4) + vec2(0.0, 3.0), cell = floor(ice), f = fract(ice);
  float near = 9.0, next = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y), h = hash2(cell + o); float d = length(o + h - f); if (d < near) { next = near; near = d; id = h.y; } else if (d < next) { next = d; } }
  float low = ramp(0.05, 0.75, at(1.4).y + (id - 0.5) * 0.3);
  vec3 block = mix(vec3(0.10, 0.24, 0.56), vec3(0.62, 0.88, 1.0), id * 0.7) + vec3(1.0, 0.72, 0.46) * ramp(0.09, 0.0, next - near) * 0.9;
  return mix(c, block, low * 0.75);
}
vec3 foil(vec2 p) {
  // the bubble: a skin as thin as light, with rings that run over it as the card leans
  vec2 q = p - MID;
  float r = length(q * vec2(1.0, 0.94)), a = atan(q.y, q.x);
  float film = r * r * 2.4 + 0.18 * fbm(q * 2.4 + uTime * 0.06) + 0.10 * sin(a * 3.0 + uTime * 0.3);
  vec3 skin = prism(film * 1.3 - uTime * 0.03);
  float rim = exp(-abs(r - 0.97) * 26.0), inside = ramp(1.0, 0.72, r);
  vec3 c = skin * (rim * 0.75 + inside * pow(r, 3.0) * 0.40);
  // two windows of light on it
  c += vec3(1.0, 0.96, 0.86) * ramp(0.10, 0.0, abs(r - 0.84)) * (ramp(0.5, 0.0, abs(a + 2.2 + uTilt.x * 0.5)) + 0.6 * ramp(0.3, 0.0, abs(a - 0.8 + uTilt.x * 0.5))) * 0.45;
  c += mix(skin, vec3(1.0, 0.8, 0.5), 0.35) * sweep(p, vec2(0.8, 0.55), 5.5) * 0.42;
  // outside it, crushed foil the color of embers
  vec2 cell = floor(turn(0.5) * p * 10.0);
  float lit = pow(0.5 + 0.5 * sin(hash(cell) * TAU + dot(uTilt, hash2(cell + 3.0) * 12.0 - 6.0) + uTime * 0.3), 12.0);
  c += mix(vec3(1.0, 0.45, 0.2), prism(hash(cell + 8.0)), 0.5) * lit * ramp(0.9, 1.1, r) * 0.42;
  return c + mix(vec3(1), skin, 0.3) * (glitter(p, 24.0) * 0.9 + sparks(p, 3.4) * 1.1);
}
${GOLD.slice(0, GOLD.indexOf("vec3 polish("))}vec3 polish(vec2 p, vec3 color) {
  // the fire on one side of him, the ice on the other. His smile stays as it was painted
  float light = dot(color, vec3(0.35, 0.45, 0.2)), band = pow(0.5 + 0.5 * sin(dot(p, vec2(4.0, 3.0)) + dot(uTilt, vec2(5.0, 4.0)) - uTime * 0.5), 4.0);
  return mix(vec3(0.45, 0.75, 1.0), vec3(1.0, 0.62, 0.28), ramp(-0.35, 0.45, p.x + uTilt.x * 0.4)) * (0.04 + band * 0.20) * (0.25 + light);
}
vec3 front() {
  // embers rise, snow falls, and steam curls up from the cup
  vec3 c = vec3(1.0, 0.56, 0.20) * (motes(at(-0.40), 3.2, vec2(0.10, -0.60), 0.08) + motes(at(-0.85) + 4.0, 1.9, vec2(-0.12, -0.50), 0.06));
  c += vec3(0.75, 0.92, 1.0) * (motes(at(-0.55) + 9.0, 3.0, vec2(0.12, 0.22), 0.06) + motes(at(-1.0) + 2.0, 1.8, vec2(0.18, 0.26), 0.04));
  vec2 s = at(-0.25) - vec2(0.06, -0.42);
  float up = clamp(-s.y, 0.0, 1.0), curl = s.x - 0.12 * sin(up * 7.0 - uTime * 0.9) * up;
  return c + vec3(1.0, 0.86, 0.66) * ramp(0.05 + up * 0.10, 0.0, abs(curl)) * ramp(0.0, 0.15, up) * ramp(0.75, 0.2, up) * 0.22;
}
`,

  // Tsurumi, Crane Kunoichi: feathers of light sink through a blue shaft
  "vitrix-kunoichi": `
const vec3 TRIM = vec3(0.56, 0.84, 1.0);
/** A feather, 1 long, below 0 inside. y is its stem. */
float feather(vec2 p) { float wide = 0.17 * sqrt(max(0.0, 1.0 - pow(p.y * 2.0, 2.0))) * (1.0 + 0.25 * p.y); return abs(p.x + 0.10 * p.y * p.y) - wide; }
vec3 scene() {
  vec3 c = mix(vec3(0.02, 0.04, 0.16), vec3(0.08, 0.26, 0.62), ramp(0.3, 0.8, fbm(at(4.4) * vec2(1.6, 0.6) + vec2(0, uTime * 0.03))));
  vec2 q = at(3.8) - vec2(0.2, -1.9);
  float a = atan(q.x, q.y);
  c += vec3(0.42, 0.80, 1.0) * pow(0.5 + 0.5 * sin(a * 17.0 + sin(a * 5.0 + uTime * 0.2) * 2.0), 4.0) * exp(-length(q) * 0.55) * 0.55;
  for (int i = 0; i < 5; i++) {
    float n = float(i);
    vec2 p = at(3.4 - n * 0.65) * (1.6 - n * 0.16) - vec2(sin(uTime * 0.3 + n) * 0.1, uTime * (0.07 + n * 0.014));
    vec2 cell = floor(p + n * 3.1), h = hash2(cell + n * 5.0), f = fract(p + n * 3.1) - 0.5 + (h - 0.5) * 0.35;
    f = turn(h.x * TAU + sin(uTime * 0.6 + h.y * 9.0) * 0.5) * f * 1.5;
    float d = abs(f.y) < 0.5 ? feather(f) : 1.0, some = step(0.45, hash(cell + 1.3));
    float barb = 0.7 + 0.3 * sin((f.y - abs(f.x) * 1.6) * 70.0);
    c = mix(c, mix(vec3(0.24, 0.52, 0.95), vec3(0.88, 0.97, 1.0), n / 4.0) * barb, ramp(0.012, -0.012, d) * some * 0.8);
    c += vec3(0.4, 0.8, 1.0) * exp(-max(d, 0.0) * 22.0) * some * 0.16;
  }
  return c;
}
vec3 foil(vec2 p) {
  // plumage: rows of feathers that light up from one side to the other
  vec2 q = p * vec2(5.2, 3.4);
  float row = floor(q.y); q.x += 0.5 * mod(row, 2.0);
  vec2 f = vec2(fract(q.x) - 0.5, fract(q.y));
  float h = hash(vec2(floor(q.x), row)), tip = abs(length(vec2(f.x, max(f.y - 0.45, 0.0))) - 0.47);
  float lines = ramp(0.05, 0.0, tip) + ramp(0.03, 0.0, abs(f.x)) * 0.6 + 0.25 * pow(0.5 + 0.5 * sin((f.y - abs(f.x)) * 40.0), 4.0);
  float lit = pow(0.5 + 0.5 * sin(dot(p, vec2(2.6, 1.2)) + h * 1.4 + dot(uTilt, vec2(4.4, 3.2))), 5.0);
  return mix(vec3(0.45, 0.82, 1.0), rainbow(p.x * 0.3 + h * 0.2 + dot(uTilt, vec2(0.6))), 0.4) * lines * (0.06 + lit * 0.6);
}
vec3 front() { return vec3(0.6, 0.9, 1.0) * (motes(at(-0.45), 2.6, vec2(0.10, 0.18), 0.08) + motes(at(-0.8) + 4.0, 1.7, vec2(-0.12, 0.16), 0.05)); }
`,

  // On guard: the moon behind her, and the light her blades leave in the air after they've crossed
  "vitrix-kunoichi-alt": `
#define SUPER
#define ALIVE 0.66
const vec3 TRIM = vec3(0.62, 0.90, 1.0);
${SHINE}
/** The trail of a cut: an arc of light, thin at both ends, that's brightest where the blade just was. */
vec3 slash(vec2 q, float bow, float t) {
  float y = q.y + q.x * q.x * bow, head = mix(-1.9, 2.4, t);
  float behind = ramp(1.6, 0.0, head - q.x) * step(q.x, head), wide = 0.10 * behind + 0.004;
  float core = ramp(wide * 0.32, 0.0, abs(y)), glow = exp(-abs(y) * 13.0) * behind;
  return (vec3(0.95, 1.0, 1.0) * core * behind * 1.6 + mix(vec3(0.10, 0.42, 1.0), vec3(0.40, 1.0, 0.98), behind) * glow * 0.8) * ramp(1.0, 0.75, t);
}
vec3 scene() {
  vec2 far = at(5.0);
  vec3 c = mix(vec3(0.01, 0.02, 0.10), vec3(0.05, 0.20, 0.52), ramp(0.35, 0.8, fbm(far * 1.4 + 8.0)));
  c += vec3(0.32, 0.16, 0.62) * ramp(0.5, 0.85, fbm(far * 2.2 + 1.0)) * 0.6 + vec3(0.9, 0.96, 1.0) * (motes(at(6.0), 7.0, vec2(0), 0.10) + motes(at(5.4) + 5.0, 12.0, vec2(0), 0.11) * 0.7);
  // a moon as large as the window
  vec2 m = at(4.2) - MID - vec2(0.0, -0.10);
  float r = length(m), disk = ramp(1.02, 0.99, r), seas = fbm(m * 2.1 + 3.0);
  c = mix(c, mix(vec3(0.30, 0.52, 0.92), vec3(0.88, 0.97, 1.0), ramp(0.36, 0.62, seas)) * (0.62 + 0.38 * ramp(1.0, -0.7, m.x + m.y)), disk * 0.85);
  c += vec3(0.35, 0.75, 1.0) * exp(-max(r - 1.0, 0.0) * 5.0) * (1.0 - disk) * 0.8;
  // cuts, one after the other, at every depth
  for (int i = 0; i < 6; i++) {
    float n = float(i), t = fract(uTime * 0.20 + n * 0.29), turnBy = hash(vec2(n, floor(uTime * 0.20 + n * 0.29)));
    vec2 q = turn((mod(n, 2.0) * 2.0 - 1.0) * (0.45 + turnBy * 0.5)) * (at(3.4 - n * 0.5) - MID - vec2(0, (turnBy - 0.5) * 0.8));
    c += slash(q, 0.12 + 0.12 * turnBy, t);
  }
  return c;
}
vec3 foil(vec2 p) {
  // wings of feathers spread from her heart; the light runs out along them
  vec2 q = p - MID - vec2(0, 0.25); q.x = abs(q.x);
  float a = atan(q.x, -q.y), r = length(q), row = floor(r * 4.6 + 0.2 * sin(a * 2.0));
  float f = fract(a * (4.0 + row) / 1.7 + 0.5 * mod(row, 2.0)) - 0.5, l = fract(r * 4.6 + 0.2 * sin(a * 2.0));
  float edge = ramp(0.06, 0.0, abs(length(vec2(f, max(l - 0.4, 0.0) * 0.9)) - 0.46)) + ramp(0.035, 0.0, abs(f)) * 0.55;
  float run = pow(0.5 + 0.5 * sin(r * 4.4 - uTime * 0.8 - dot(uTilt, vec2(4.6, 3.6)) + a * 0.7), 5.0);
  vec3 colors = prism(r * 0.7 + a * 0.22 - uTime * 0.03);
  vec3 c = mix(vec3(0.45, 0.88, 1.0), colors, 0.6) * edge * (0.05 + run * 0.62) + colors * run * 0.07;
  // two crossed cuts pressed into the foil. They flash as the light crosses them
  vec2 x = p - MID - vec2(0, 0.42);
  for (float s = -1.0; s <= 1.0; s += 2.0) { vec2 b = turn(s * 0.72) * x; float y = abs(b.y + b.x * b.x * 0.10); c += mix(vec3(1), prism(b.x * 0.8), 0.55) * (ramp(0.014, 0.0, y) * 0.8 + exp(-y * 20.0) * 0.25) * ramp(1.5, 0.5, abs(b.x)) * pow(0.5 + 0.5 * sin(b.x * 2.2 * s - dot(uTilt, vec2(5.0, 4.0)) - uTime * 0.9), 4.0); }
  c += mix(colors, vec3(0.8, 0.95, 1.0), 0.4) * sweep(p, vec2(0.6, -0.75), 6.0) * 0.36;
  return c + mix(vec3(1), colors, 0.35) * (glitter(p, 23.0) + sparks(p, 3.8) * 1.2);
}
${GOLD}vec3 front() {
  // slivers of plasma shoot past you
  vec3 c = vec3(0);
  for (int i = 0; i < 3; i++) {
    float n = float(i);
    vec2 q = turn(0.72 - n * 0.5 * (mod(n, 2.0) * 2.0 - 1.0)) * at(-0.35 - n * 0.3) * (2.4 - n * 0.4), lane = vec2(floor(q.y * 2.0), n);
    float h = hash(lane), x = fract(q.x * 0.24 - uTime * (0.10 + 0.10 * h) + h * 5.0);
    c += mix(vec3(0.45, 0.95, 1.0), prism(h), 0.35) * ramp(0.05, 0.0, abs(fract(q.y * 2.0) - 0.5)) * ramp(0.0, 0.10, x) * ramp(0.20, 0.10, x) * step(0.62, h) * 0.9;
  }
  return c + vec3(0.75, 0.95, 1.0) * (motes(at(-0.5), 3.0, vec2(0.10, 0.20), 0.07) + motes(at(-0.95) + 4.0, 1.8, vec2(-0.14, 0.15), 0.05));
}
`,

  // Midori, the Dreaming Kirin: a garden at night in a dream, with fireflies and a second moon
  "mosshara-ryu": `
const vec3 TRIM = vec3(0.62, 0.96, 0.58);
vec3 scene() {
  vec2 far = at(4.8);
  vec3 c = mix(vec3(0.02, 0.07, 0.12), vec3(0.06, 0.32, 0.30), ramp(0.6, -1.2, far.y + fbm(far * 1.6) * 0.6));
  c += vec3(0.85, 1.0, 0.92) * motes(at(5.6), 7.0, vec2(0), 0.09);
  vec2 m = at(4.4) - vec2(0.42, -0.95);
  float r = length(m);
  c = mix(c, vec3(0.92, 1.0, 0.82) * (0.75 + 0.25 * noise(m * 6.0)), ramp(0.42, 0.40, r) * 0.9) + vec3(0.55, 0.95, 0.62) * exp(-max(r - 0.4, 0.0) * 3.2) * 0.4;
  // hills of trees with mist between
  for (int i = 0; i < 5; i++) {
    float n = float(i);
    vec2 q = at(4.0 - n * 0.6);
    float line = -0.35 + n * 0.20 + 0.20 * sin(q.x * 2.0 + n * 2.1) + 0.12 * fbm(vec2(q.x * 5.0, n * 4.0)) - 0.10 * abs(sin(q.x * (6.0 + n) + n * 3.0));
    c = mix(c, mix(vec3(0.08, 0.36, 0.33), vec3(0.02, 0.10, 0.10), n / 4.0), ramp(-0.01, 0.02, q.y - line));
    float mist = fbm(vec2(q.x * 1.5 + uTime * 0.04 * (1.0 + n * 0.3), q.y * 3.5 + n * 4.0));
    c += vec3(0.45, 0.95, 0.66) * ramp(0.45, 0.85, mist) * ramp(-0.05, 0.12, q.y - line) * ramp(0.75, 0.10, q.y - line) * 0.24;
    c += vec3(0.85, 1.0, 0.45) * motes(q + n * 2.3, 3.6, vec2(0.08 * sin(uTime * 0.2 + n), -0.10), 0.11) * step(-0.45, q.y);
  }
  return c;
}
vec3 foil(vec2 p) {
  // blossoms with five petals, scattered
  vec2 q = turn(0.3) * p * 3.0, cell = floor(q), h = hash2(cell);
  vec2 f = turn(h.x * TAU) * (fract(q) - 0.5 + (h - 0.5) * 0.25);
  float a = abs(fract(atan(f.y, f.x) / TAU * 5.0) - 0.5) * 2.0, r = length(f), d = r - 0.34 * (0.62 + 0.38 * pow(1.0 - a, 0.6));
  float lines = ramp(0.025, 0.0, abs(d)) + ramp(0.05, 0.0, abs(r - 0.08)) * 0.7 + ramp(0.0, -0.2, d) * 0.25;
  float lit = pow(0.5 + 0.5 * sin(h.y * 4.0 + dot(p, vec2(1.6, 2.0)) + dot(uTilt, vec2(4.4, 3.4))), 5.0);
  return mix(vec3(0.75, 1.0, 0.55), rainbow(h.x * 0.4 + dot(uTilt, vec2(0.6)) + p.y * 0.2), 0.45) * lines * (0.07 + lit * 0.65);
}
vec3 front() { return vec3(0.85, 1.0, 0.50) * (motes(at(-0.45), 2.5, vec2(0.08, -0.12), 0.09) + motes(at(-0.8) + 4.0, 1.6, vec2(-0.10, -0.10), 0.06)) + vec3(1.0, 0.72, 0.84) * motes(at(-0.6) + 8.0, 2.2, vec2(0.18, 0.20), 0.07); }
`,

  // The same, awake: a storm in its antlers
  "mosshara-ryu-alt": `
#define SUPER
#define ALIVE 0.66
const vec3 TRIM = vec3(0.72, 1.0, 0.62);
${SHINE}
/** Lightning from the top down: how bright, for a point, a seed and how far it wanders. */
float bolt(vec2 p, float seed) {
  float wander = 0.0, size = 0.42, f = 1.4;
  for (int i = 0; i < 5; i++) { wander += (noise(vec2(p.y * f, seed * 13.7 + f)) - 0.5) * size; size *= 0.52; f *= 2.2; }
  float d = abs(p.x - wander);
  // one arm leaves it on the way
  float arm = abs(p.x - wander - (p.y + 0.35) * (hash(vec2(seed, 1.0)) - 0.5) * 2.4) + step(p.y, -0.35) * 9.0;
  return 0.011 / (d + 0.008) + 0.005 / (arm + 0.009) * ramp(0.7, -0.3, p.y);
}
/** When a bolt strikes: on at once, off in flickers. */
float strike(float t) { return exp(-t * 5.0) * (0.6 + 0.4 * sin(t * 90.0)) * step(0.0, t); }
vec3 scene() {
  float when = uTime * 0.33;
  vec3 c = mix(vec3(0.01, 0.06, 0.09), vec3(0.04, 0.30, 0.28), ramp(0.8, -1.3, at(5.0).y));
  c += vec3(0.8, 1.0, 0.9) * motes(at(6.0), 7.0, vec2(0), 0.10);
  // clouds in banks, lit from within when it strikes
  for (int i = 0; i < 6; i++) {
    float n = float(i), id = floor(when + n * 0.37), t = fract(when + n * 0.37) * 3.0;
    vec2 q = at(4.8 - n * 0.62);
    float spot = (hash(vec2(id, n)) - 0.5) * 1.7, flash = strike(t);
    float cloud = fbm(vec2(q.x * 1.3 + uTime * (0.03 + n * 0.012), q.y * 1.9 + n * 5.3));
    float curl = fbm(q * 3.2 + cloud * 2.0 + n * 3.0);
    vec3 grey = mix(vec3(0.03, 0.14, 0.16), vec3(0.26, 0.62, 0.50), ramp(0.35, 0.75, curl)) + vec3(0.55, 1.0, 0.78) * flash * exp(-length(q - vec2(spot, -0.5)) * 1.7) * 0.9;
    c = mix(c, grey, ramp(0.46, 0.66, cloud) * 0.62);
    c += mix(vec3(0.35, 1.0, 0.66), vec3(0.96, 1.0, 0.98), 0.5) * bolt(q - vec2(spot, 0.0), id + n * 3.0) * flash * ramp(1.0, 0.2, q.y);
  }
  // the glow of the crystals above its head
  vec2 h = at(2.0) - MID - vec2(0.0, -0.45);
  return c + vec3(0.42, 1.0, 0.70) * exp(-length(h * vec2(0.8, 1.2)) * 2.4) * (0.50 + 0.25 * sin(uTime * 3.1) * sin(uTime * 7.3));
}
vec3 foil(vec2 p) {
  // scales of jade, and lightning that jumps along the gaps between them
  vec2 q = p * vec2(4.4, 5.4);
  float row = floor(q.y), x = q.x + 0.5 * mod(row, 2.0), arc = length(vec2(fract(x) - 0.5, fract(q.y) * 0.85));
  if (arc > 0.5) { row += 1.0; x = q.x + 0.5 * mod(row, 2.0); }
  float h = hash(vec2(floor(x), row)), gap = ramp(0.07, 0.0, abs(arc - 0.5));
  float roll = pow(0.5 + 0.5 * sin(dot(p, vec2(2.0, 2.6)) + dot(uTilt, vec2(5.0, 4.0)) - uTime * 0.5 + h * 1.2), 5.0);
  vec3 colors = prism(p.y * 0.35 + h * 0.22 + p.x * 0.2);
  vec3 c = mix(vec3(0.35, 1.0, 0.62), colors, 0.62) * (roll * 0.26 + gap * (0.05 + roll * 0.5));
  float charge = ramp(0.10, 0.0, abs(fbm(p * 2.2 + floor(uTime * 1.6) * 3.1) - 0.5)) * pow(1.0 - fract(uTime * 1.6), 2.0);
  c += vec3(0.75, 1.0, 0.90) * gap * charge * 0.9;
  // veins of crystal, growing in from the upper corners like antlers
  vec2 k = vec2(abs(p.x), p.y); float vein = 9.0; vec2 a = vec2(1.02, -1.35);
  for (int i = 0; i < 4; i++) { float n = float(i); vec2 b = a + vec2(-0.21, 0.17 + 0.06 * n), up = b + vec2(-0.17 + 0.05 * n, -0.20); vein = min(vein, min(seg(k, a, b), seg(k, b, up))); a = b; }
  c += mix(vec3(0.6, 1.0, 0.8), prism(k.y * 0.9), 0.55) * (ramp(0.016, 0.004, vein) * (0.25 + roll) + exp(-vein * 24.0) * 0.18);
  c += mix(colors, vec3(0.9, 1.0, 0.9), 0.4) * sweep(p, vec2(0.75, 0.5), 5.5) * 0.36;
  return c + mix(vec3(1), colors, 0.35) * (glitter(p, 22.0) + sparks(p, 3.6) * 1.2);
}
${GOLD}vec3 front() {
  // leaves torn off by the wind, and sparks
  vec2 q = turn(-0.35) * at(-0.55) * 1.9 - vec2(uTime * 0.36, uTime * 0.06), cell = floor(q), h = hash2(cell);
  vec2 f = turn(h.x * TAU + uTime * (h.y * 2.0 - 1.0)) * (fract(q) - 0.3 - 0.4 * h);
  f.x /= 0.35 + 0.65 * abs(sin(uTime * 1.1 + h.y * TAU));
  float d = length(vec2(abs(f.x) + 0.07, f.y)) - 0.125, some = step(0.55, hash(cell + 4.4));
  vec3 c = mix(vec3(0.45, 0.95, 0.35), prism(h.x), 0.3) * (ramp(0.012, 0.0, d) * 0.55 + ramp(0.012, 0.0, abs(d)) * 0.4) * some;
  return c + vec3(0.62, 1.0, 0.80) * (motes(at(-0.35), 3.4, vec2(0.40, -0.10), 0.07) + motes(at(-0.9) + 4.0, 1.8, vec2(0.50, -0.12), 0.05));
}
`,

  // Gasha, the Hollow Shogun: banners of armies that are gone, and their souls going up
  "nocthra-shogun": `
const vec3 TRIM = vec3(0.86, 0.62, 1.0);
vec3 scene() {
  vec2 far = at(4.8);
  vec3 c = mix(vec3(0.04, 0.01, 0.10), vec3(0.34, 0.08, 0.46), ramp(0.35, 0.78, fbm(far * 1.3 + vec2(0, uTime * 0.03))));
  c += vec3(0.95, 0.85, 1.0) * motes(at(5.6), 6.5, vec2(0), 0.09);
  for (int i = 0; i < 5; i++) {
    float n = float(i);
    vec2 q = at(4.0 - n * 0.62);
    // banners on poles, torn at the lower end
    float lane = floor(q.x * 1.15 + n * 0.43), h = hash(vec2(lane, n)), x = fract(q.x * 1.15 + n * 0.43) - 0.5;
    float wave = 0.05 * sin(q.y * 5.0 + uTime * 1.2 + h * 9.0), end = 0.30 + h * 0.5 + 0.22 * noise(vec2(x * 22.0, h * 9.0));
    float cloth = ramp(0.17, 0.155, abs(x + wave)) * ramp(-1.15 + h * 0.5, -1.13 + h * 0.5, q.y) * ramp(end, end - 0.03, q.y) * step(0.40, h);
    vec3 dye = mix(vec3(0.16, 0.05, 0.28), vec3(0.42, 0.12, 0.54), 0.5 + 0.5 * sin(q.y * 5.0 + uTime * 1.2 + h * 9.0));
    dye += vec3(1.0, 0.72, 0.42) * ramp(0.02, 0.0, abs(length(vec2(x + wave, q.y + 0.35 - h * 0.4)) - 0.09)) * 0.8;
    c = mix(c, dye * (0.45 + n * 0.15), cloth * 0.9);
    // souls: a head of light with a tail below it
    vec2 s = q * 1.7 + vec2(0.18 * sin(uTime * 0.5 + q.y * 3.0 + n), uTime * (0.12 + n * 0.02)); vec2 cell = floor(s), g = hash2(cell + n * 7.0), f = fract(s) - 0.3 - 0.4 * g;
    float soul = exp(-length(f * vec2(1.0, f.y > 0.0 ? 0.35 : 1.0)) * 17.0) * step(0.55, hash(cell + n));
    c += vec3(0.86, 0.45, 1.0) * soul * 1.1;
  }
  return c;
}
vec3 foil(vec2 p) {
  // plates of armor, laced together
  vec2 q = p * vec2(6.4, 4.6); q.x += 0.5 * mod(floor(q.y), 2.0);
  vec2 cell = floor(q), f = fract(q) - 0.5; float h = hash(cell);
  float plate = ramp(0.03, 0.0, abs(box(f, vec2(0.44, 0.42), 0.10))), lace = ramp(0.05, 0.0, abs(abs(f.x) - 0.17)) * ramp(0.10, 0.16, f.y) * (0.6 + 0.4 * sin(f.y * 70.0));
  float lit = pow(0.5 + 0.5 * sin(dot(p, vec2(1.4, 2.6)) + h * 1.1 + dot(uTilt, vec2(4.2, 3.6))), 5.0);
  return mix(vec3(0.85, 0.50, 1.0), rainbow(h * 0.25 + p.y * 0.3 + dot(uTilt, vec2(0.6))), 0.42) * (plate + lace * 0.8 + 0.12) * (0.05 + lit * 0.6);
}
vec3 front() { return vec3(0.90, 0.52, 1.0) * (motes(at(-0.45), 2.5, vec2(0.06, -0.32), 0.09) + motes(at(-0.8) + 4.0, 1.7, vec2(-0.08, -0.26), 0.06)); }
`,

  // Unleashed: everything falls towards the star in its hands, and then a beam comes out
  "nocthra-shogun-alt": `
#define SUPER
#define ALIVE 0.70
const vec3 TRIM = vec3(0.92, 0.66, 1.0);
${SHINE}
/** Where the star is. */
const vec2 CORE = vec2(0.0, -0.16);
/** It draws breath, then lets go. 0 to 1 while it pulls, and how strong the beam is. */
float pull() { return ramp(0.0, 0.62, fract(uTime * 0.16)); }
float beam() { float t = fract(uTime * 0.16); return ramp(0.60, 0.66, t) * ramp(1.0, 0.80, t); }
vec3 scene() {
  vec2 q = at(4.6) - CORE; float r = length(q), power = beam();
  // space goes round and in
  vec2 s = turn(1.5 / (r + 0.30) + uTime * 0.10) * q;
  float gas = fbm(s * 1.5 + 5.0), wisp = fbm(s * 3.4 - gas * 2.0);
  vec3 c = vec3(0.03, 0.00, 0.08) + mix(vec3(0.30, 0.04, 0.58), vec3(0.95, 0.20, 0.72), ramp(0.40, 0.75, wisp)) * ramp(0.36, 0.8, gas) * 0.9;
  c += vec3(1.0, 0.9, 1.0) * (motes(s, 7.0, vec2(0), 0.10) + motes(s + 5.0, 12.0, vec2(0), 0.12) * 0.7);
  // arms of the whirl, layer in front of layer
  for (int i = 0; i < 5; i++) {
    float n = float(i);
    vec2 p = at(3.8 - n * 0.6) - CORE; float d = length(p), a = atan(p.y, p.x);
    float arm = pow(0.5 + 0.5 * sin(a * 3.0 + log(d + 0.05) * (5.0 + n * 0.4) + uTime * (0.9 + n * 0.15) + n * 1.7), 6.0);
    float torn = ramp(0.35, 0.7, fbm(vec2(a * 2.0 + n * 3.0, d * 4.0 + uTime * 0.6)));
    c += mix(vec3(0.62, 0.18, 1.0), vec3(1.0, 0.62, 0.98), arm) * arm * torn * exp(-d * 0.9) * (0.45 + 0.35 * pull());
  }
  // the beam goes out both ways, wider towards you
  vec2 b = turn(0.55) * (at(2.4) - CORE);
  float wide = 0.05 + 0.22 * abs(b.x) * power + 0.05 * noise(vec2(b.x * 5.0 - uTime * 9.0, 1.0));
  c += (vec3(1.0, 0.95, 1.0) * ramp(wide * 0.55, 0.0, abs(b.y)) * 1.4 + vec3(0.92, 0.36, 1.0) * exp(-max(abs(b.y) - wide * 0.4, 0.0) * 8.0)) * power;
  float ring = fract(uTime * 0.16) * 3.2 - 1.95;
  c += vec3(1.0, 0.7, 1.0) * exp(-abs(length(at(2.4) - CORE) - ring) * 12.0) * step(0.0, ring) * ramp(1.3, 0.3, ring);
  return c + vec3(1.0, 0.70, 1.0) * exp(-length(at(2.0) - CORE) * (4.0 - 1.6 * power)) * (0.7 + 0.8 * power);
}
vec3 foil(vec2 p) {
  // lines of force that bend into the star, and shards in between
  vec2 q = p - CORE; float r = length(q), a = atan(q.y, q.x);
  float field = pow(0.5 + 0.5 * sin(a * 9.0 + 2.2 / (r + 0.25) + dot(uTilt, vec2(1.6, 1.2))), 10.0);
  float rings = pow(0.5 + 0.5 * sin(26.0 * sqrt(r) + uTime * 1.6 + dot(uTilt, vec2(5.0, 4.0))), 12.0);
  vec3 colors = prism(sqrt(r) * 1.2 - a / TAU + uTime * 0.04);
  vec3 c = mix(vec3(0.85, 0.40, 1.0), colors, 0.62) * (field * 0.34 + rings * 0.40 + field * rings * 0.7) * ramp(0.20, 0.7, r);
  vec2 s = turn(1.2 / (r + 0.5)) * q * 7.0, cell = floor(s); float lit = pow(0.5 + 0.5 * sin(hash(cell) * TAU + dot(uTilt, hash2(cell + 3.0) * 12.0 - 6.0) + uTime * 0.35), 14.0);
  c += prism(hash(cell + 8.0)) * lit * 0.30 * ramp(0.4, 0.9, r);
  c += mix(colors, vec3(1.0, 0.85, 1.0), 0.4) * sweep(p, vec2(0.7, 0.6), 5.0) * (0.34 + 0.4 * beam());
  return c + mix(vec3(1), colors, 0.35) * (glitter(p, 23.0) + sparks(p, 3.6) * 1.25);
}
vec3 goldLines(vec3 c, float edge, float smoothing) {
  // horns of a helmet in the corners, and cracks that glow along the edge when the beam goes out
  float inwards = -edge, along = abs(vP.x) > abs(vP.y) - 0.38667 ? vP.y : vP.x, run = atan(vP.y, vP.x) / TAU + dot(uTilt, vec2(0.16, 0.12));
  float gleam = pow(0.5 + 0.5 * sin(run * TAU * 3.0 - uTime * 0.9), 5.0);
  float line = min(abs(edge + 0.024) - 0.008, abs(edge + 0.062) - 0.004);
  vec2 k = vec2(1.0, 1.38667) - 0.08 - abs(vP);
  float horn = abs(length(k - vec2(0.34, 0.05)) - 0.30) - 0.020 * ramp(0.40, 0.0, k.y);
  if (k.x > 0.0 && k.y > 0.0 && k.x < 0.40 && k.y < 0.34 && (vP.x > 0.0 || vP.y > 0.0)) { line = min(line, horn); }
  float crack = ramp(0.035, 0.0, abs(noise(vec2(along * 7.0, inwards * 9.0)) - 0.5)) * exp(-inwards * 11.0);
  vec3 metal = mix(vec3(0.42, 0.22, 0.62), vec3(1.0, 0.90, 1.0), gleam) + (rainbow(run * 3.0) - 0.4) * 0.24;
  c *= 1.0 - 0.6 * ramp(-0.12, -0.05, edge);
  c += vec3(0.95, 0.42, 1.0) * (crack * (0.35 + 1.2 * beam()) + exp(-max(line, 0.0) * 40.0) * (0.14 + gleam * 0.35));
  return mix(c, metal, ramp(smoothing, -smoothing * 0.5, line));
}
vec3 polish(vec2 p, vec3 color) {
  // bone and iron take the color of the star
  float light = dot(color, vec3(0.35, 0.45, 0.2)), band = pow(0.5 + 0.5 * sin(dot(p, vec2(5.0, 3.5)) + dot(uTilt, vec2(5.0, 4.0)) - uTime * 0.6), 3.0);
  float close = exp(-length(p - CORE) * 2.2);
  return prism(light + dot(p, vec2(0.7, 0.9))) * (0.03 + band * 0.16) * ramp(0.1, 0.6, light) + vec3(0.95, 0.45, 1.0) * close * (0.08 + 0.26 * beam()) * (0.3 + light);
}
vec3 front() {
  // what's loose falls in
  vec3 c = vec3(0);
  for (int i = 0; i < 8; i++) {
    float n = float(i), z = fract(n / 8.0 - uTime * 0.13), id = floor(n / 8.0 - uTime * 0.13); vec2 h = hash2(vec2(n, id + 40.0));
    float a = h.x * TAU + (1.0 - z) * 1.8; vec2 p = turn(-a) * (at(-0.2 - z * 0.7) - CORE) - vec2(0.10 + z * 1.35, 0.0);
    float d = max(abs(p.x) * 0.35 + abs(p.y), 0.0) - 0.022 * (0.4 + z) - 0.012 * h.y;
    c += mix(vec3(0.96, 0.62, 1.0), prism(h.y), 0.4) * (ramp(0.010, 0.0, d) * 0.8 + exp(-max(d, 0.0) * 40.0) * 0.25) * ramp(0.0, 0.15, z) * ramp(1.0, 0.75, z);
  }
  return c + vec3(0.92, 0.55, 1.0) * motes(at(-0.5), 3.0, vec2(0.05, -0.22), 0.07);
}
`,

  // Hinoko, the Ember Mofu: its nest is a bed of coals that breathes
  "cindra-mofu": `
#define SUPER
#define ALIVE 0.85
const vec3 TRIM = vec3(1.0, 0.70, 0.36);
${SHINE}
/** Coals seen at a slant: how far from a crack, and a number for each piece. */
vec2 coals(vec2 p) {
  vec2 cell = floor(p), f = fract(p); float near = 9.0, next = 9.0, id = 0.0;
  for (int y = -1; y <= 1; y++) for (int x = -1; x <= 1; x++) { vec2 o = vec2(x, y), h = hash2(cell + o); float d = length(o + 0.12 + h * 0.76 - f); if (d < near) { next = near; near = d; id = h.x; } else if (d < next) { next = d; } }
  return vec2(next - near, id);
}
vec3 scene() {
  // smoke over the fire, lit from below
  vec2 far = at(4.4);
  float smoke = fbm(vec2(far.x * 1.2 + sin(uTime * 0.1) * 0.3, far.y * 1.5 + uTime * 0.10));
  vec3 c = mix(vec3(0.07, 0.02, 0.08), vec3(0.50, 0.10, 0.09), ramp(0.35, 0.8, smoke) * ramp(-1.6, 0.5, far.y));
  // tongues of fire behind it, slow ones
  for (int i = 0; i < 4; i++) {
    float n = float(i); vec2 q = at(3.6 - n * 0.6);
    float lick = fbm(vec2(q.x * (2.0 + n * 0.4) + n * 5.1, q.y * 1.1 + uTime * (0.22 + n * 0.05))), high = q.y + 0.62 - n * 0.16 + (lick - 0.5) * 2.0;
    vec3 fire = mix(vec3(0.72, 0.10, 0.06), vec3(1.0, 0.55, 0.16), ramp(0.0, 0.7, high));
    c = mix(c, fire, ramp(-0.05, 0.25, high) * 0.42);
    c += vec3(1.0, 0.66, 0.26) * motes(q + n * 2.7, 4.2, vec2(0.10 * sin(n * 2.0), -0.42), 0.10) * 0.8;
  }
  // the coals: rows that come closer, each piece glowing up and dying down by itself
  vec2 g = at(1.5); float down = g.y + 0.02;
  if (down > 0.0) {
    vec2 bed = coals(vec2(g.x / (down + 0.40) * 3.4, 4.6 / (down + 0.40)));
    float breath = 0.5 + 0.5 * sin(uTime * (0.5 + bed.y * 0.7) + bed.y * 40.0);
    vec3 coal = mix(vec3(0.20, 0.04, 0.07), vec3(1.0, 0.46, 0.14), breath * breath);
    coal += mix(vec3(1.0, 0.36, 0.08), vec3(1.0, 0.86, 0.46), breath) * ramp(0.20, 0.0, bed.x) * (0.55 + 0.45 * breath);
    c = mix(c, coal * ramp(1.15, 0.30, down), ramp(0.0, 0.16, down) * 0.92);
  }
  return c + vec3(1.0, 0.42, 0.14) * exp(-abs(g.y) * 5.0) * 0.30;
}
vec3 foil(vec2 p) {
  // little flames in rows, one lights the next
  vec2 q = vec2(p.x * 4.2, p.y * 3.4); float row = floor(q.y); q.x += 0.5 * mod(row, 2.0);
  vec2 f = vec2(fract(q.x) - 0.5, fract(q.y)); float h = hash(vec2(floor(q.x), row));
  f.x += 0.10 * sin(f.y * 5.0 + uTime * 0.8 + h * TAU) * (1.0 - f.y);
  float wide = 0.34 * sqrt(max(f.y, 0.0)) * ramp(1.0, 0.72, f.y), d = abs(f.x) - wide, inner = abs(f.x) - wide * 0.45 + ramp(0.45, 0.25, f.y);
  float lines = ramp(0.045, 0.0, abs(d)) * ramp(0.02, 0.12, f.y) + ramp(0.03, -0.03, inner) * 0.55;
  float lit = pow(0.5 + 0.5 * sin(dot(p, vec2(1.8, 2.6)) + h * 1.5 + dot(uTilt, vec2(4.6, 3.6)) + uTime * 0.4), 5.0);
  vec3 colors = prism(p.y * 0.3 + h * 0.25);
  return mix(vec3(1.0, 0.52, 0.20), colors, 0.45) * lines * (0.05 + lit * 0.62) + mix(vec3(1.0, 0.82, 0.5), colors, 0.4) * (sweep(p, vec2(0.7, 0.55), 5.5) * 0.32 + glitter(p, 22.0) * 0.8 + sparks(p, 3.4) * 1.1);
}
${FLUFFY}vec3 front() {
  // embers, near and far
  return vec3(1.0, 0.58, 0.20) * (motes(at(-0.40), 3.4, vec2(0.10, -0.50), 0.08) + motes(at(-0.70) + 6.0, 2.4, vec2(-0.14, -0.42), 0.07)) + vec3(1.0, 0.36, 0.12) * motes(at(-1.0) + 4.0, 1.3, vec2(0.08, -0.30), 0.09) * 0.6;
}
`,

  // Koyuki, the Frost Mofu: snow falls without a sound, and above it the sky dances
  "vitrix-mofu": `
#define SUPER
#define ALIVE 0.88
const vec3 TRIM = vec3(0.70, 0.94, 1.0);
${SHINE}
vec3 scene() {
  vec2 far = at(5.0);
  vec3 c = mix(vec3(0.02, 0.03, 0.14), vec3(0.06, 0.20, 0.46), ramp(-1.4, 0.4, far.y)) + vec3(0.9, 0.97, 1.0) * (motes(at(6.0), 7.0, vec2(0), 0.10) + motes(at(5.4) + 5.0, 12.0, vec2(0), 0.11) * 0.7);
  // curtains of northern light: a hem that wanders, and rays that go up from it
  for (int i = 0; i < 4; i++) {
    float n = float(i); vec2 q = at(4.6 - n * 0.5);
    float hem = -0.55 - n * 0.16 + 0.26 * sin(q.x * (1.5 + n * 0.3) + uTime * (0.16 + n * 0.03) + n * 2.0) + 0.10 * sin(q.x * 4.3 - uTime * 0.23 + n), up = hem - q.y;
    float rays = 0.45 + 0.55 * noise(vec2(q.x * 11.0 + sin(uTime * 0.2 + n) * 1.5, n * 7.0 + uTime * 0.12));
    vec3 tone = mix(vec3(0.22, 1.0, 0.74), mix(vec3(0.26, 0.52, 1.0), vec3(0.84, 0.36, 1.0), n / 3.0), ramp(0.05, 0.75, up));
    c += tone * ramp(-0.02, 0.05, up) * exp(-max(up, 0.0) * 2.2) * rays * 1.05;
  }
  // hills of snow, and firs that stand in them
  for (int i = 0; i < 4; i++) {
    float n = float(i); vec2 q = at(3.8 - n * 0.75);
    float line = -0.04 + n * 0.17 + 0.13 * sin(q.x * (1.7 + n * 0.3) + n * 2.6) + 0.03 * noise(vec2(q.x * 6.0, n));
    float lane = floor(q.x * 3.2 + n * 0.37), h = hash(vec2(lane, n + 2.0)), x = abs(fract(q.x * 3.2 + n * 0.37) - 0.5), tall = 0.22 + 0.26 * h, y = line + 0.03 - q.y;
    float fir = step(0.52, h) * ramp(0.02, -0.02, x - 0.36 * (1.0 - y / tall) * (0.62 + 0.38 * fract(y / tall * 3.0))) * step(0.0, y) * step(y, tall);
    c = mix(c, mix(vec3(0.05, 0.14, 0.32), vec3(0.12, 0.30, 0.52), n / 3.0), fir * 0.85);
    vec3 snow = mix(vec3(0.16, 0.34, 0.66), vec3(0.74, 0.90, 1.0), n / 3.0) + vec3(0.25, 0.9, 0.75) * ramp(0.12, 0.0, q.y - line) * 0.30;
    c = mix(c, snow * (0.75 + 0.25 * noise(q * vec2(3.0, 9.0) + n)), ramp(-0.008, 0.012, q.y - line));
    c += vec3(0.85, 0.96, 1.0) * motes(q + n * 3.3, 4.6, vec2(0.10 + 0.05 * sin(uTime * 0.2 + n), 0.22), 0.11) * 0.8;
  }
  return c;
}
/** A snow crystal with six arms, about 1 across. */
float flake(vec2 p) {
  float a = abs(fract(atan(p.y, p.x) / TAU * 6.0) - 0.5) / 6.0 * TAU, r = length(p); vec2 q = r * vec2(cos(a), sin(a));
  q = vec2(q.x, abs(q.y)); q = r * vec2(cos(TAU / 12.0 - a), sin(TAU / 12.0 - a));
  return min(seg(q, vec2(0.0), vec2(0.42, 0.0)), min(seg(q, vec2(0.17, 0.0), vec2(0.25, 0.09)), seg(q, vec2(0.28, 0.0), vec2(0.35, 0.07))));
}
vec3 foil(vec2 p) {
  // frost on a window: crystals, each turned its own way
  vec2 q = turn(0.2) * p * 2.7, cell = floor(q), h = hash2(cell), f = turn(h.x * TAU) * (fract(q) - 0.5 + (h - 0.5) * 0.16);
  float d = flake(f / (0.72 + 0.28 * h.y)), lit = pow(0.5 + 0.5 * sin(h.y * 5.0 + dot(p, vec2(2.0, 1.6)) + dot(uTilt, vec2(4.6, 3.6)) - uTime * 0.3), 5.0);
  vec3 colors = prism(h.x * 0.4 + p.y * 0.25);
  vec3 c = mix(vec3(0.62, 0.92, 1.0), colors, 0.5) * (ramp(0.024, 0.004, d) + exp(-d * 26.0) * 0.18) * (0.07 + lit * 0.70);
  // it grows in from the edge
  float rim = ramp(0.62, 1.05, max(abs(p.x), abs(p.y) / 1.38667) + 0.16 * fbm(p * 5.0));
  c += mix(vec3(0.75, 0.95, 1.0), colors, 0.4) * rim * pow(noise(turn(0.9) * p * vec2(30.0, 5.0)) * noise(turn(-0.7) * p * vec2(5.0, 28.0)), 1.5) * 0.7;
  return c + mix(vec3(0.85, 0.97, 1.0), colors, 0.4) * (sweep(p, vec2(0.65, -0.6), 5.5) * 0.30 + glitter(p, 24.0) * 0.9 + sparks(p, 3.8) * 1.2);
}
${FLUFFY}vec3 front() {
  // flakes near your eyes: large, soft and slow
  vec3 c = vec3(0.86, 0.96, 1.0) * (motes(at(-0.40), 3.6, vec2(0.12, 0.30), 0.07) + motes(at(-0.70) + 6.0, 2.3, vec2(-0.10, 0.26), 0.08));
  return c + vec3(0.60, 0.80, 1.0) * motes(at(-1.05) + 3.0, 1.2, vec2(0.10, 0.20), 0.12) * 0.4;
}
`,

  // Wakaba, the Meadow Mofu: a night in summer, and every seed in the air wants to become one more of it
  "mosshara-mofu": `
#define SUPER
#define ALIVE 0.68
const vec3 TRIM = vec3(0.84, 1.0, 0.56);
${SHINE}
/** A seed on its parachute: a stem with a crown of fine hairs. About 1 tall. */
float seed(vec2 p) {
  vec2 q = p - vec2(0.0, -0.10); float a = atan(q.x, -q.y), r = length(q);
  float hair = ramp(0.16, 0.0, abs(fract(a * 2.2 + 0.5) - 0.5) * r * 2.4) * step(abs(a), 1.75) * ramp(0.36, 0.28, r) * step(0.02, r);
  return max(hair * 0.8 + ramp(0.05, 0.0, abs(r - 0.32)) * step(abs(a), 1.75) * 0.45, ramp(0.022, 0.006, seg(p, vec2(0.0, -0.10), vec2(0.0, 0.26))) + ramp(0.050, 0.030, length((p - vec2(0.0, 0.29)) * vec2(1.5, 0.8))));
}
vec3 scene() {
  vec2 far = at(4.8);
  vec3 c = mix(vec3(0.02, 0.05, 0.13), vec3(0.05, 0.30, 0.28), ramp(-1.3, 0.3, far.y + fbm(far * 1.4) * 0.4)) + vec3(0.88, 1.0, 0.92) * (motes(at(5.8), 7.0, vec2(0), 0.10) + motes(at(5.2) + 5.0, 12.0, vec2(0), 0.11) * 0.6);
  vec2 m = at(4.4) - vec2(-0.40, -0.92); float r = length(m), crescent = max(r - 0.36, 0.33 - length(m - vec2(0.15, -0.08)));
  c = mix(c, vec3(1.0, 1.0, 0.78), ramp(0.012, -0.012, crescent)) + vec3(0.66, 0.95, 0.50) * exp(-max(crescent, 0.0) * 5.0) * 0.34;
  // rows of grass, each bows a little later in the wind
  for (int i = 0; i < 5; i++) {
    float n = float(i); vec2 q = at(3.8 - n * 0.6); float wind = 0.10 * sin(uTime * 0.7 + q.x * 1.8 - n * 0.6) + 0.04 * sin(uTime * 1.7 + q.x * 5.0 + n);
    float base = 0.04 + n * 0.16 + 0.10 * sin(q.x * 1.9 + n * 2.2), up = base - q.y, x = q.x * (9.0 - n) + wind * max(up + 0.3, 0.0) * 9.0 + n * 3.3, h = hash(vec2(floor(x), n));
    float blade = ramp(0.03, -0.03, abs(fract(x) - 0.5) - 0.5 * (1.0 - up / (0.16 + 0.22 * h))) * step(up, 0.16 + 0.22 * h);
    vec3 green = mix(vec3(0.06, 0.30, 0.26), vec3(0.26, 0.62, 0.20), n / 4.0) * (0.55 + 1.0 * ramp(-0.15, 0.32, up));
    c = mix(c, green, max(blade, step(up, 0.0)) * 0.9);
    c += vec3(0.95, 1.0, 0.45) * motes(q + n * 2.9, 3.4, vec2(0.06 * sin(uTime * 0.3 + n), -0.05), 0.10) * 0.9;
    // seeds that drift between the rows
    vec2 s = q * (2.3 - n * 0.2) - vec2(uTime * (0.09 + n * 0.012), -uTime * 0.045 + 0.10 * sin(uTime * 0.4 + n)) + n * 4.1, cell = floor(s), k = hash2(cell);
    c += vec3(0.95, 1.0, 0.86) * seed(turn(0.35 * sin(uTime * 0.5 + k.x * TAU) - 0.2) * (fract(s) - 0.5 + (k - 0.5) * 0.3) * 1.5) * step(0.50, hash(cell + 2.2)) * (0.45 + n * 0.12);
  }
  return c;
}
vec3 foil(vec2 p) {
  // clover, some with four leaves
  vec2 q = turn(0.4) * p * 3.1, cell = floor(q), h = hash2(cell), f = turn(h.x * TAU) * (fract(q) - 0.5 + (h - 0.5) * 0.22);
  float leaves = h.y > 0.7 ? 4.0 : 3.0, a = (fract(atan(f.y, f.x) / TAU * leaves) - 0.5) / leaves * TAU, r = length(f); vec2 l = r * vec2(cos(a), abs(sin(a)));
  // each leaf is a heart that points to the middle
  float heart = length(l - vec2(0.245, 0.062)) - 0.098; heart = min(heart, max(l.y * 0.80 - (l.x - 0.03) * 0.58, l.x - 0.24));
  float lines = ramp(0.022, 0.0, abs(heart)) + ramp(0.0, -0.05, heart) * 0.22 + ramp(0.012, 0.0, l.y) * step(heart, 0.0) * 0.5;
  float lit = pow(0.5 + 0.5 * sin(h.y * 4.5 + dot(p, vec2(1.6, 2.2)) + dot(uTilt, vec2(4.6, 3.6)) - uTime * 0.25), 5.0);
  vec3 colors = prism(h.x * 0.4 + p.y * 0.25);
  return mix(vec3(0.72, 1.0, 0.45), colors, 0.45) * lines * (0.06 + lit * 0.62) + mix(vec3(0.94, 1.0, 0.72), colors, 0.4) * (sweep(p, vec2(0.7, 0.5), 5.5) * 0.30 + glitter(p, 22.0) * 0.8 + sparks(p, 3.5) * 1.1);
}
${FLUFFY}vec3 front() {
  // two seeds that almost touch your nose, and fireflies
  vec3 c = vec3(0.90, 1.0, 0.45) * (motes(at(-0.40), 2.8, vec2(0.08, -0.10), 0.09) + motes(at(-0.80) + 4.0, 1.7, vec2(-0.08, -0.08), 0.06));
  vec2 s = at(-0.60) * 1.15 - vec2(uTime * 0.11, -uTime * 0.05), cell = floor(s), k = hash2(cell + 6.0);
  return c + vec3(0.96, 1.0, 0.90) * seed(turn(0.4 * sin(uTime * 0.6 + k.x * TAU)) * (fract(s) - 0.5 + (k - 0.5) * 0.35) * 2.1) * step(0.55, hash(cell + 7.7)) * 0.55;
}
`,

  // Kage, the Dusk Mofu: an alley of paper lanterns, and the dusk that creeps through it
  "nocthra-mofu": `
#define SUPER
#define ALIVE 0.95
const vec3 TRIM = vec3(0.90, 0.70, 1.0);
${SHINE}
/** A paper lantern, 1 tall, around the origin: its color with how much of it there is. */
vec4 lantern(vec2 p, vec3 paper, float flicker) {
  float body = length(vec2(p.x, p.y * 0.86)) - 0.36, ribs = 0.93 + 0.07 * cos(p.y * 40.0), caps = max(abs(p.x) - 0.17, abs(abs(p.y) - 0.42) - 0.045);
  vec3 c = mix(paper, vec3(1.0, 0.88, 0.50), ramp(0.40, 0.0, length(p - vec2(0.0, 0.08))) * 0.8) * ribs * flicker;
  c = mix(c, vec3(0.16, 0.06, 0.20), ramp(0.01, -0.01, caps));
  return vec4(c, max(ramp(0.015, -0.015, body), ramp(0.01, -0.01, caps)));
}
vec3 scene() {
  vec2 far = at(5.2);
  vec3 c = mix(vec3(0.05, 0.02, 0.15), vec3(0.42, 0.14, 0.46), ramp(-1.3, 0.35, far.y + fbm(far * 1.3) * 0.5)) + vec3(0.96, 0.88, 1.0) * motes(at(6.0), 7.5, vec2(0), 0.10);
  vec2 m = at(4.8) - vec2(0.0, -0.62); float r = length(m);
  c = mix(c, vec3(1.0, 0.86, 0.94) * (0.80 + 0.20 * noise(m * 5.0)), ramp(0.56, 0.54, r) * 0.85) + vec3(0.95, 0.45, 0.85) * exp(-max(r - 0.55, 0.0) * 3.0) * 0.38;
  // houses on both sides, from the end of the alley to you, with a lantern under each roof
  for (int i = 0; i < 6; i++) {
    float n = float(i), depth = 4.4 - n * 0.72; vec2 q = at(depth); float side = sign(q.x), near = n / 5.0, wall = 0.34 + near * 0.68, x = abs(q.x) - wall;
    float roof = -0.42 - near * 0.50 + 0.24 * max(x, -0.14) + 0.055 * exp(-max(x + 0.14, 0.0) * 11.0);
    float eave = max(-x - 0.14, max(roof - q.y, q.y - roof - 0.055)), house = max(-x, roof - q.y);
    vec3 wood = mix(vec3(0.30, 0.12, 0.42), vec3(0.07, 0.03, 0.14), near);
    float slats = step(0.72, fract(x * 9.0)) * step(roof + 0.30, q.y);
    c = mix(c, wood + vec3(1.0, 0.56, 0.24) * slats * (0.22 + 0.10 * hash(vec2(n, side))) * step(x, 0.6), ramp(0.008, -0.008, house) * 0.94);
    c = mix(c, wood * 0.55 + vec3(0.62, 0.30, 0.72) * ramp(0.02, 0.0, abs(q.y - roof)) * 0.7, ramp(0.008, -0.008, eave));
    float size = 0.20 + near * 0.16, sway = 0.10 * sin(uTime * (0.7 + 0.1 * n) + n * 1.9 + side); vec2 hang = vec2(side * (wall - 0.07), -0.36 - near * 0.50), l = turn(sway) * (q - hang) - vec2(0.0, size * 0.56);
    float flicker = 0.86 + 0.14 * sin(uTime * 2.3 + n * 4.0 + side * 2.0) * sin(uTime * 3.7 + n); vec3 paper = mix(vec3(1.0, 0.56, 0.10), vec3(1.0, 0.42, 0.30), mod(n + step(0.0, side), 2.0));
    vec4 lamp = lantern(l / size, paper, flicker);
    c += paper * exp(-length(l) * (7.0 - near * 2.5)) * 0.55 * flicker; c = mix(c, lamp.rgb, lamp.a);
    // dusk between the houses
    float mist = fbm(vec2(q.x * 1.4 + uTime * (0.05 + n * 0.012), q.y * 2.6 - uTime * 0.03 + n * 4.3));
    c = mix(c, mix(vec3(0.34, 0.12, 0.52), vec3(0.88, 0.46, 0.86), mist), ramp(0.40, 0.80, mist) * ramp(-0.35, 0.35, q.y) * 0.52);
  }
  return c;
}
vec3 foil(vec2 p) {
  // waves as on old cloth: arcs in arcs, and the light rolls over them
  vec2 q = p * vec2(3.0, 6.0); vec3 best = vec3(9.0); float id = 0.0;
  for (int i = 0; i < 3; i++) { float row = floor(q.y) + 1.0 - float(i); vec2 f = vec2(fract(q.x + 0.5 * mod(row, 2.0)) - 0.5, (row + 1.0 - q.y) * 0.5); float r = length(f); if (r < 0.5 && f.y > -0.001 && row > best.y - 20.0) { if (best.x > 8.0) { best = vec3(r, row, f.y); id = hash(vec2(floor(q.x + 0.5 * mod(row, 2.0)), row)); } } }
  float arcs = best.x > 8.0 ? 0.0 : ramp(0.045, 0.0, abs(best.x - 0.47)) + ramp(0.035, 0.0, abs(best.x - 0.33)) * 0.8 + ramp(0.030, 0.0, abs(best.x - 0.19)) * 0.6;
  float lit = pow(0.5 + 0.5 * sin(p.x * 1.6 - p.y * 2.6 + id * 1.2 + dot(uTilt, vec2(4.6, 3.6)) - uTime * 0.45), 5.0);
  vec3 colors = prism(p.x * 0.25 + p.y * 0.3 + id * 0.15);
  return mix(vec3(0.84, 0.52, 1.0), colors, 0.5) * arcs * (0.05 + lit * 0.62) + mix(vec3(1.0, 0.88, 1.0), colors, 0.4) * (sweep(p, vec2(0.6, 0.65), 5.5) * 0.30 + glitter(p, 23.0) * 0.8 + sparks(p, 3.6) * 1.1);
}
${FLUFFY}vec3 front() {
  // wisps of dusk along the sides, and dust in the light of the lanterns
  vec2 q = at(-0.5); float wisp = fbm(vec2(q.x * 1.5 - uTime * 0.08, q.y * 2.6 + uTime * 0.05));
  vec3 c = vec3(0.62, 0.32, 0.92) * ramp(0.50, 0.85, wisp) * ramp(0.45, 1.05, abs(q.x)) * 0.40;
  return c + vec3(1.0, 0.68, 0.86) * (motes(at(-0.40), 3.0, vec2(0.08, -0.12), 0.07) + motes(at(-0.85) + 4.0, 1.8, vec2(-0.10, -0.14), 0.05));
}
`,

  // Horizon's Edge: a black hole bends the sky around the blade, and the blade has cut the sky open
  "cafe-sword": `
#define SUPER
#define ALIVE 0.80
const vec3 TRIM = vec3(1.0, 0.80, 0.50);
${SHINE}
/** The hole at the guard, and which way the blade points from there. */
const vec2 HOLE = vec2(-0.27, -0.21);
const vec2 EDGE = vec2(0.588, -0.809);
vec3 sky(vec2 q) {
  float gas = fbm(q * 1.2 + 3.0), wisp = fbm(q * 2.7 - gas * 1.7 + uTime * 0.015);
  vec3 c = mix(vec3(0.01, 0.01, 0.05), vec3(0.12, 0.10, 0.42), ramp(0.35, 0.75, gas)) + mix(vec3(0.55, 0.16, 0.62), vec3(1.0, 0.52, 0.24), ramp(0.45, 0.8, wisp)) * ramp(0.50, 0.86, gas) * 0.7;
  return c + vec3(0.92, 0.95, 1.0) * (motes(q, 6.5, vec2(0), 0.11) + motes(q + 5.0, 11.0, vec2(0), 0.12) * 0.8);
}
vec3 scene() {
  // light from behind goes around the hole: what you see beside it is somewhere else
  vec2 q = at(4.8) - HOLE; float r = length(q), ring = 0.52;
  vec2 bent = q * (1.0 - ring * ring / (r * r + 0.02));
  bent = turn(0.7 / (r + 0.4) + uTime * 0.02) * bent;
  vec3 c = sky(bent) * (0.55 + 1.0 * exp(-abs(r - ring) * 3.0));
  // each color bends a little differently, so the ring splits
  vec3 away = abs(r - ring * vec3(1.035, 1.0, 0.965));
  c += (ramp(0.026, 0.0, away.r) * vec3(1.0, 0.25, 0.2) + ramp(0.026, 0.0, away.g) * vec3(0.3, 1.0, 0.4) + ramp(0.026, 0.0, away.b) * vec3(0.3, 0.45, 1.0)) * 1.1 + vec3(1.0, 0.82, 0.55) * exp(-min(away.g, 9.0) * 11.0) * 0.55;
  // the disk of fire, seen from the side, and once more above and below, bent over the hole
  vec2 d = turn(-0.62) * (at(3.4) - HOLE); float flat_ = length(d * vec2(1.0, 4.2)), spin = atan(d.y * 4.2, d.x);
  float fire = fbm(vec2(spin * 2.2 + log(flat_ + 0.1) * 4.0 - uTime * 0.9, flat_ * 6.0)), halo = ramp(0.42, 0.52, flat_) * ramp(1.5, 0.6, flat_);
  c += mix(vec3(1.0, 0.42, 0.14), vec3(1.0, 0.95, 0.80), ramp(1.1, 0.5, flat_)) * halo * (0.35 + 1.1 * fire) * (1.0 + 0.6 * cos(spin));
  c *= ramp(0.27, 0.33, max(length(at(3.4) - HOLE), 0.9 * step(0.0, d.y) * halo));
  // the cut: a rift that runs on where the blade ends, with every color in it
  vec2 k = at(2.2) - HOLE; float t = dot(k, EDGE), side = dot(k, vec2(-EDGE.y, EDGE.x));
  side += (noise(vec2(t * 4.0, 2.0)) - 0.5) * 0.10 + (noise(vec2(t * 13.0, 5.0)) - 0.5) * 0.04;
  float open = 0.085 * ramp(0.1, 0.9, t) * ramp(2.4, 1.2, t) * (0.85 + 0.15 * sin(uTime * 1.3 + t * 5.0));
  vec3 through = prism(side * 5.0 + t * 0.5 - uTime * 0.10) * 0.9 + vec3(1.0, 0.98, 0.94) * exp(-abs(side) * 34.0);
  c = mix(c, through, ramp(open + 0.01, open - 0.015, abs(side)) * step(0.05, t));
  return c + mix(vec3(1), prism(t * 0.6), 0.5) * exp(-max(abs(side) - open, 0.0) * 17.0) * ramp(0.05, 0.6, t) * ramp(2.5, 1.1, t) * 0.65;
}
vec3 foil(vec2 p) {
  // rings that crowd together towards the hole, as space does, crossed by the lines that fall in
  vec2 q = p - HOLE; float r = length(q), a = atan(q.y, q.x), t = dot(q, EDGE), side = dot(q, vec2(-EDGE.y, EDGE.x));
  float depth = log(r + 0.04) * 7.0, rings = ramp(0.10, 0.0, abs(fract(depth - uTime * 0.12) - 0.5)), spokes = ramp(0.06, 0.0, abs(fract(a / TAU * 24.0 + 0.35 / (r + 0.2)) - 0.5));
  float lit = pow(0.5 + 0.5 * sin(depth * 0.55 + a * 1.0 + dot(uTilt, vec2(5.4, 4.2)) - uTime * 0.5), 4.0);
  vec3 colors = prism(depth * 0.12 + a / TAU - uTime * 0.03);
  vec3 c = colors * (rings * (0.10 + 0.70 * lit) + spokes * (0.05 + 0.34 * lit)) * ramp(0.24, 0.6, r);
  // broken glass along the cut, each piece a prism of its own
  vec2 s = vec2(t, side) * vec2(5.0, 7.0) + 0.7 * noise(q * 5.0), cell = floor(s); vec2 h = hash2(cell);
  float near = exp(-abs(side) * 2.6) * ramp(-0.2, 0.4, t), shard = pow(0.5 + 0.5 * sin(h.x * TAU + dot(uTilt, h * 14.0 - 7.0) + uTime * 0.4), 9.0);
  c += prism(h.y + t * 0.3) * shard * near * 0.60;
  // the light sweeps along the blade, and again across the whole card
  float run = fract(uTime * 0.14 + dot(uTilt, vec2(0.35, 0.25))) * 3.4 - 0.5;
  c += mix(vec3(1), colors, 0.35) * exp(-pow((t - run) * 3.4, 2.0)) * exp(-abs(side) * 5.0) * 0.75;
  c += mix(colors, vec3(1.0, 0.95, 0.85), 0.35) * sweep(p, vec2(0.85, -0.45), 5.0) * 0.44;
  return c + mix(vec3(1), colors, 0.45) * (glitter(p, 20.0) + glitter(p + 3.0, 33.0) * 0.9 + sparks(p, 3.2) * 1.5 + sparks(p + 7.0, 5.6) * 0.8);
}
vec3 goldLines(vec3 c, float edge, float smoothing) {
  // the frame is a thin orbit of gold with small worlds on it, and it bends where the cut leaves the card
  float run = atan(vP.y, vP.x) / TAU, inwards = -edge;
  float pull = exp(-length(vP - vec2(0.92, -1.28)) * 5.0) * 0.05 + exp(-length(vP - vec2(-0.96, 1.0)) * 5.0) * 0.03;
  float line = min(abs(edge + 0.026 + pull) - 0.007, min(abs(edge + 0.060 + pull * 1.7) - 0.0035, abs(edge + 0.086 + pull * 2.3) - 0.002));
  float chase = pow(0.5 + 0.5 * cos((run - uTime * 0.09) * TAU), 24.0) + pow(0.5 + 0.5 * cos((run - uTime * 0.09 + 0.5) * TAU), 24.0);
  float bead = abs(fract(run * 28.0 + uTime * 0.05) - 0.5) / 28.0 * TAU * length(vP); bead = length(vec2(bead, edge + 0.060 + pull * 1.7)) - 0.011;
  line = min(line, bead);
  float gleam = pow(0.5 + 0.5 * sin((run + dot(uTilt, vec2(0.16, 0.12))) * TAU * 3.0 - uTime * 0.8), 5.0);
  vec3 gold = mix(TRIM * 0.60, vec3(1.0, 0.97, 0.88), max(gleam, chase)) + (prism(run * 4.0) - 0.4) * 0.34;
  c *= 1.0 - 0.65 * ramp(-0.13, -0.05, edge);
  c += (mix(TRIM, prism(run * 4.0), 0.4) * exp(-max(line, 0.0) * 38.0)) * (0.16 + gleam * 0.35 + chase * 0.9);
  return mix(c, gold, ramp(smoothing, -smoothing * 0.5, line));
}
vec3 polish(vec2 p, vec3 color) {
  // the black steel mirrors a sky of all colors; what glows stays as it is
  float light = dot(color, vec3(0.35, 0.45, 0.2)), t = dot(p - HOLE, EDGE), side = dot(p - HOLE, vec2(-EDGE.y, EDGE.x));
  float band = pow(0.5 + 0.5 * sin(t * 6.0 + side * 16.0 + dot(uTilt, vec2(6.0, 4.6)) - uTime * 0.9), 4.0);
  float run = fract(uTime * 0.14 + dot(uTilt, vec2(0.35, 0.25))) * 3.4 - 0.5;
  return prism(t * 0.8 + side * 2.5 + light) * (0.04 + band * 0.34) * ramp(0.95, 0.3, light) + vec3(1.0, 0.98, 0.95) * exp(-pow((t - run) * 5.0, 2.0)) * 0.55;
}
vec3 front() {
  // stars and splinters drift out of the rift and past you
  vec3 c = vec3(0);
  for (int i = 0; i < 2; i++) {
    float n = float(i); vec2 q = turn(0.62) * at(-0.4 - n * 0.45) * (2.2 - n * 0.6) + vec2(uTime * 0.05, uTime * (0.10 + n * 0.05)), cell = floor(q), h = hash2(cell + n * 7.0);
    vec2 f = turn(h.x * TAU + uTime * (h.y - 0.5) * 1.6) * (fract(q) - 0.3 - 0.4 * h); f.x /= 0.3 + 0.7 * abs(sin(uTime * 0.9 + h.y * TAU));
    float d = max(abs(f.x) * 1.7 + abs(f.y) * 0.8, 0.0) - 0.05 - 0.04 * h.y, some = step(0.60, hash(cell + 2.7 + n));
    c += prism(h.x + f.y * 3.0) * some * (ramp(0.012, 0.0, d) * 0.40 + ramp(0.014, 0.0, abs(d)) * 0.75);
  }
  return c + vec3(1.0, 0.95, 0.85) * sparks(at(-0.8), 1.7) * 1.3 + vec3(1.0, 0.75, 0.45) * motes(at(-0.3), 3.6, vec2(0.12, -0.14), 0.07);
}
`,

  // Thunder Bolt: the storm it came from, still at it
  "cafe-thunder": `
#define SUPER
#define ALIVE 0.55
const vec3 TRIM = vec3(1.0, 0.80, 0.36);
${SHINE}
/** Lightning from the top down: how bright, for a point, a seed and how far it wanders. */
float bolt(vec2 p, float seed) {
  float wander = 0.0, size = 0.50, f = 1.3;
  for (int i = 0; i < 5; i++) { wander += (noise(vec2(p.y * f, seed * 13.7 + f)) - 0.5) * size; size *= 0.55; f *= 2.3; }
  float d = abs(p.x - wander), arm = abs(p.x - wander - (p.y + 0.5) * (hash(vec2(seed, 1.0)) - 0.5) * 2.8) + step(p.y, -0.5) * 9.0;
  return 0.013 / (d + 0.008) + 0.006 / (arm + 0.009) * ramp(0.8, -0.4, p.y);
}
/** On at once, off in flickers. */
float strike(float t) { return exp(-t * 4.5) * (0.6 + 0.4 * sin(t * 80.0)) * step(0.0, t); }
vec3 scene() {
  // behind the storm the sky still burns
  vec3 c = mix(vec3(0.05, 0.01, 0.09), vec3(0.62, 0.13, 0.10), ramp(-1.0, 1.1, at(5.0).y));
  for (int i = 0; i < 6; i++) {
    float n = float(i), when = uTime * 0.30 + n * 0.41, id = floor(when), flash = strike(fract(when) * 3.3);
    vec2 q = at(4.8 - n * 0.62), from = vec2((hash(vec2(id, n)) - 0.5) * 1.8, -0.6);
    float cloud = fbm(vec2(q.x * 1.2 - uTime * (0.04 + n * 0.014), q.y * 2.0 + n * 4.1)), curl = fbm(q * 3.0 + cloud * 2.2 + n * 2.0);
    vec3 dark = mix(vec3(0.07, 0.02, 0.10), vec3(0.50, 0.15, 0.20), ramp(0.36, 0.76, curl)) + vec3(1.0, 0.66, 0.26) * flash * exp(-length(q - from) * 1.6);
    c = mix(c, dark, ramp(0.44, 0.64, cloud) * 0.66);
    c += vec3(1.0, 0.86, 0.52) * bolt(q - vec2(from.x, 0.0), id + n * 3.0) * flash * ramp(1.1, 0.3, q.y);
  }
  // three waves of a drum beat run out from the middle
  for (int i = 0; i < 3; i++) { float t = fract(uTime * 0.30 + float(i) * 0.07); c += vec3(1.0, 0.60, 0.24) * exp(-abs(length(at(2.6) - MID) - t * 2.6) * 26.0) * ramp(1.0, 0.1, t) * 0.55; }
  return c + vec3(1.0, 0.62, 0.24) * exp(-length(at(2.0) - MID) * 2.2) * 0.55;
}
vec3 foil(vec2 p) {
  // what lightning burns into glass: a tree that branches and branches, and a charge that runs out along it
  vec2 q = p - MID; float r = length(q), a = atan(q.y, q.x), tree = 0.0, amp = 1.0;
  for (int i = 0; i < 4; i++) {
    float n = float(i), arms = 7.0 * pow(2.0, n), sway = (fbm(vec2(r * (3.0 + n), n * 7.0)) - 0.5) * 0.9 + (noise(vec2(r * 9.0, floor(a / TAU * arms) + n)) - 0.5) * 0.22;
    float gap = abs(fract((a + sway) / TAU * arms) - 0.5) / arms * TAU * max(r, 0.12);
    tree = max(tree, ramp(0.016 - n * 0.0026, 0.002, gap) * ramp(0.10 + n * 0.22, 0.26 + n * 0.24, r) * amp); amp *= 0.8;
  }
  float charge = pow(0.5 + 0.5 * sin(r * 5.0 - uTime * 2.2 + dot(uTilt, vec2(5.0, 4.0))), 6.0);
  vec3 colors = prism(r * 0.7 + a / TAU);
  vec3 c = mix(vec3(1.0, 0.72, 0.30), colors, 0.55) * tree * (0.16 + charge * 0.95);
  // broken foil in between, in long splinters
  vec2 s = turn(0.62) * p * vec2(3.0, 11.0), cell = floor(s); float lit = pow(0.5 + 0.5 * sin(hash(cell) * TAU + dot(uTilt, hash2(cell + 3.0) * 12.0 - 6.0) + uTime * 0.35), 13.0);
  c += mix(vec3(1.0, 0.6, 0.3), prism(hash(cell + 8.0)), 0.6) * lit * 0.26 * ramp(0.4, 0.9, r);
  c += mix(colors, vec3(1.0, 0.9, 0.7), 0.4) * sweep(p, vec2(0.75, 0.5), 5.5) * 0.36;
  return c + mix(vec3(1), colors, 0.35) * (glitter(p, 23.0) + sparks(p, 3.5) * 1.2);
}
${GOLD}vec3 front() {
  // sparks thrown up from the stone, and rain
  vec2 q = turn(0.16) * at(-0.5) * vec2(9.0, 1.3) - vec2(0.0, uTime * 2.2), cell = floor(q), f = fract(q) - 0.5;
  float rain = ramp(0.07, 0.0, abs(f.x)) * ramp(0.42, 0.0, abs(f.y)) * step(0.72, hash(cell));
  return vec3(0.9, 0.66, 0.62) * rain * 0.16 + vec3(1.0, 0.74, 0.34) * (motes(at(-0.4), 3.0, vec2(0.10, -0.70), 0.08) + motes(at(-0.9) + 4.0, 1.8, vec2(-0.14, -0.60), 0.06));
}
`,

  // Duel at Dawn: the sun comes up behind the grass, ray by ray
  "cindra-duel": `
const vec3 TRIM = vec3(1.0, 0.64, 0.34);
vec3 scene() {
  vec2 q = at(4.4) - vec2(0.0, -0.25);
  vec3 c = mix(vec3(0.98, 0.52, 0.22), vec3(0.26, 0.05, 0.22), ramp(0.3, -1.6, q.y));
  float r = length(q), a = atan(q.y, q.x);
  c += vec3(1.0, 0.62, 0.26) * pow(0.5 + 0.5 * sin(a * 16.0 + uTime * 0.12), 5.0) * exp(-r * 0.75) * 0.75;
  c = mix(c, mix(vec3(1.0, 0.86, 0.52), vec3(1.0, 0.36, 0.20), ramp(-0.5, 0.5, q.y)), ramp(0.72, 0.70, r)) + vec3(1.0, 0.5, 0.2) * exp(-abs(r - 0.7) * 7.0) * 0.4;
  float band = fbm(vec2(at(4.0).x * 1.1 + uTime * 0.03, at(4.0).y * 5.0)); c = mix(c, vec3(1.0, 0.72, 0.46), ramp(0.52, 0.72, band) * 0.5);
  // grass in the wind, row in front of row
  for (int i = 0; i < 4; i++) {
    float n = float(i); vec2 g = at(3.2 - n * 0.6); g.x += (0.10 + n * 0.03) * sin(uTime * 0.9 + g.x * 1.5 + n) * ramp(0.7, -0.4, g.y);
    float blade = 0.42 * abs(fract(g.x * (5.0 + n)) - 0.5) + 0.22 * noise(vec2(g.x * 4.0, n)) + 0.02 * n;
    c = mix(c, mix(vec3(0.46, 0.10, 0.18), vec3(0.12, 0.03, 0.10), n / 3.0), ramp(-0.01, 0.02, g.y - blade + 0.02 - n * 0.16));
  }
  return c;
}
vec3 foil(vec2 p) {
  // two schools, two directions of the cut
  vec2 q = p - MID; float side = step(0.0, q.x * 0.8 + q.y * 0.5); vec2 s = turn(side > 0.5 ? 0.75 : -0.75) * p;
  float line = pow(0.5 + 0.5 * sin(s.y * 34.0), 8.0), lit = pow(0.5 + 0.5 * sin(s.x * 2.4 + side * 1.6 + dot(uTilt, vec2(side > 0.5 ? 5.0 : -5.0, 3.6))), 5.0);
  float seam = exp(-abs(q.x * 0.8 + q.y * 0.5) * 24.0);
  return mix(vec3(1.0, 0.62, 0.28), rainbow(s.x * 0.3 + dot(uTilt, vec2(0.6))), 0.45) * (line * (0.05 + lit * 0.60) + seam * (0.15 + lit * 0.6));
}
vec3 front() { return vec3(1.0, 0.70, 0.36) * (motes(at(-0.45), 2.6, vec2(0.40, -0.10), 0.08) + motes(at(-0.8) + 4.0, 1.7, vec2(0.45, -0.06), 0.06)); }
`,

  // Thousand Cranes: the other nine hundred and ninety-five
  "vitrix-cranes": `
const vec3 TRIM = vec3(0.70, 0.86, 1.0);
float tri(vec2 p, vec2 a, vec2 b, vec2 c) {
  vec2 e0 = b - a, e1 = c - b, e2 = a - c, v0 = p - a, v1 = p - b, v2 = p - c; float s = sign(e0.x * e2.y - e0.y * e2.x);
  return -min(min(s * (v0.x * e0.y - v0.y * e0.x) / length(e0), s * (v1.x * e1.y - v1.y * e1.x) / length(e1)), s * (v2.x * e2.y - v2.y * e2.x) / length(e2));
}
/** A paper crane from the side, 1 wide, below 0 inside. x of the result is the near wing, y all of it. */
vec2 crane(vec2 p, float flap) {
  float wing = tri(p, vec2(-0.12, 0.05), vec2(0.14, 0.05), vec2(-0.10, -0.42 * flap));
  float all = min(wing, tri(p, vec2(-0.16, 0.03), vec2(0.18, 0.03), vec2(0.02, 0.17)));
  all = min(all, tri(p, vec2(0.10, 0.09), vec2(0.18, 0.03), vec2(0.40, -0.22))); all = min(all, tri(p, vec2(0.37, -0.22), vec2(0.42, -0.21), vec2(0.50, -0.12)));
  return vec2(wing, min(all, tri(p, vec2(-0.08, 0.10), vec2(-0.16, 0.03), vec2(-0.46, -0.16))));
}
vec3 scene() {
  vec2 far = at(4.8);
  vec3 c = mix(vec3(0.04, 0.10, 0.36), vec3(0.42, 0.66, 0.98), ramp(-1.3, 0.9, far.y + fbm(far * 1.2) * 0.4)) + vec3(1.0, 0.86, 0.72) * exp(-length(far - vec2(-0.5, -0.9)) * 1.6) * 0.6;
  c = mix(c, vec3(0.92, 0.96, 1.0), ramp(0.50, 0.74, fbm(vec2(far.x * 1.2 + uTime * 0.03, far.y * 2.6))) * 0.55);
  for (int i = 0; i < 6; i++) {
    float n = float(i); vec2 q = turn(0.22) * at(4.2 - n * 0.60) * (3.2 - n * 0.36) - vec2(uTime * (0.10 + n * 0.03), 0.0) + n * 3.7;
    q.y += 0.5 * mod(floor(q.x), 2.0); vec2 cell = floor(q), h = hash2(cell + n * 3.0), f = (fract(q) - 0.5 - (h - 0.5) * 0.25) * 1.25;
    vec2 d = crane(f, 0.65 + 0.35 * sin(uTime * 1.6 + h.x * TAU)); float some = step(0.35, hash(cell + n + 0.5));
    vec3 paper = mix(vec3(0.95, 0.97, 1.0), mix(vec3(0.40, 0.72, 1.0), vec3(1.0, 0.72, 0.62), step(0.6, h.x)), step(0.45, h.y));
    c = mix(c, paper * (0.60 + n * 0.06) * (d.x < 0.0 ? 1.12 : 0.80), ramp(0.012, -0.004, d.y) * some * 0.92);
  }
  return c;
}
vec3 foil(vec2 p) {
  // a sheet unfolded again: creases, and each field between them shines on its own
  vec2 q = turn(0.785) * p * 2.4, f = abs(fract(q) - 0.5); vec2 cell = floor(q);
  float diagonal = abs(f.x - f.y), crease = min(min(f.x, f.y), min(diagonal * 0.7, min(abs(f.x - 0.25), abs(f.y - 0.25)) + step(0.25, max(f.x, f.y)) * 0.0));
  float field = hash(cell + step(f.x, f.y) * 7.0 + step(0.25, f.x) * 3.0 + step(0.0, fract(q.x) - 0.5) * 11.0 + step(0.0, fract(q.y) - 0.5) * 17.0);
  float lit = pow(0.5 + 0.5 * sin(field * 5.0 + dot(p, vec2(1.2, 1.5)) + dot(uTilt, vec2(4.6, 3.6))), 5.0);
  return mix(vec3(0.72, 0.88, 1.0), rainbow(field * 0.4 + dot(uTilt, vec2(0.6))), 0.45) * (ramp(0.022, 0.0, crease) * 0.40 + 0.35) * (0.05 + lit * 0.62);
}
vec3 front() { return vec3(0.88, 0.95, 1.0) * (motes(at(-0.45), 2.5, vec2(0.28, -0.06), 0.08) + motes(at(-0.8) + 4.0, 1.7, vec2(0.32, -0.05), 0.05)); }
`,

  // Seedling Doubles: a whirl of leaves, and you can't tell which one it was
  "mosshara-doubles": `
const vec3 TRIM = vec3(0.70, 0.98, 0.50);
vec3 scene() {
  vec2 far = at(4.4) - MID; vec3 c = mix(vec3(0.03, 0.14, 0.11), vec3(0.30, 0.66, 0.28), exp(-length(far) * 1.1));
  c += vec3(0.75, 1.0, 0.50) * pow(0.5 + 0.5 * sin(atan(far.y, far.x) * 9.0 + length(far) * 3.0 - uTime * 0.4), 5.0) * exp(-length(far) * 0.9) * 0.30;
  for (int i = 0; i < 6; i++) {
    float n = float(i); vec2 q = at(3.8 - n * 0.55) - MID; float r = length(q), a = atan(q.y, q.x) + uTime * (0.10 + 0.05 * n) + log(r + 0.2) * 1.4;
    vec2 g = vec2(a / TAU * 9.0, log(r + 0.05) * 3.0 + n * 0.6); g.x += 0.5 * mod(floor(g.y), 2.0) + n * 0.31;
    vec2 cell = vec2(mod(floor(g.x), 9.0), floor(g.y)), h = hash2(cell + n * 9.0), f = turn(h.x * TAU + uTime * (h.y - 0.5)) * (fract(g) - 0.5);
    f.x /= 0.45 + 0.55 * abs(sin(uTime * 0.7 + h.y * TAU)); float d = length(vec2(abs(f.x) + 0.14, f.y)) - 0.33, some = step(0.42, hash(cell + n + 0.3));
    vec3 leaf = mix(mix(vec3(0.16, 0.44, 0.20), vec3(0.70, 0.92, 0.32), h.x), vec3(0.35, 0.95, 0.72), step(0.72, h.y)) * (0.45 + n * 0.12); leaf += 0.25 * ramp(0.03, 0.0, abs(f.x));
    c = mix(c, leaf, ramp(0.02, -0.01, d) * some * 0.92);
  }
  return c;
}
vec3 foil(vec2 p) {
  // every leaf has a twin, and only one of the two shines
  vec2 q = turn(-0.5) * p * vec2(3.4, 2.6); q.y += 0.5 * mod(floor(q.x), 2.0); vec2 cell = floor(q), f = fract(q) - 0.5; float h = hash(cell), twin = step(0.0, f.x); f.x = abs(f.x) - 0.22;
  float d = length(vec2(abs(f.x) + 0.13, f.y)) - 0.34, lines = ramp(0.025, 0.0, abs(d)) + ramp(0.02, 0.0, abs(f.x)) * step(d, 0.0) * 0.7 + step(d, 0.0) * 0.18;
  float lit = pow(0.5 + 0.5 * sin(h * 5.0 + twin * 3.14 + dot(uTilt, vec2(4.8, 3.6)) + p.y), 4.0);
  return mix(vec3(0.75, 1.0, 0.48), rainbow(h * 0.3 + twin * 0.3 + dot(uTilt, vec2(0.6))), 0.42) * lines * (0.05 + lit * 0.72);
}
vec3 front() { return vec3(0.78, 1.0, 0.46) * (motes(at(-0.45), 2.6, vec2(0.22, 0.10), 0.09) + motes(at(-0.8) + 4.0, 1.7, vec2(-0.20, 0.14), 0.06)); }
`,

  // Final Bow: curtain behind curtain, and a light that looks for you
  "nocthra-bow": `
const vec3 TRIM = vec3(1.0, 0.60, 0.78);
vec3 scene() {
  vec3 c = vec3(0.07, 0.01, 0.09);
  for (int i = 0; i < 5; i++) {
    float n = float(i); vec2 q = at(4.2 - n * 0.68); float gap = 0.30 + n * 0.17 + 0.03 * sin(uTime * 0.5 + n), drop = q.y + 1.2;
    float edge = abs(q.x) - gap - 0.22 * ramp(0.2, 1.7, drop) * ramp(2.6, 1.4, drop), fold = 0.5 + 0.5 * sin(q.x * (15.0 - n) + sin(q.y * 1.6 + n * 2.0 + uTime * 0.4) * 1.1);
    vec3 cloth = mix(vec3(0.20, 0.02, 0.14), vec3(0.82, 0.16, 0.40), pow(fold, 1.6)) * (0.42 + n * 0.14);
    cloth += vec3(1.0, 0.74, 0.40) * ramp(0.030, 0.0, abs(edge - 0.035)) * 0.6;
    c = mix(c, cloth, ramp(-0.01, 0.01, edge));
    // the lights cross behind each curtain
    float s = mod(n, 2.0) * 2.0 - 1.0; vec2 l = at(3.8 - n * 0.68) - vec2(s * 1.1, -1.75); float a = atan(l.x, l.y) + s * (0.45 + 0.16 * sin(uTime * 0.35 + n * 1.7));
    c += vec3(1.0, 0.80, 0.90) * exp(-a * a * 90.0) * exp(-length(l) * 0.45) * 0.42;
  }
  return c + vec3(1.0, 0.72, 0.86) * exp(-length((at(2.0) - MID - vec2(0, 0.75)) * vec2(0.8, 2.6)) * 3.0) * 0.6;
}
vec3 foil(vec2 p) {
  // a rose in one line, and rays from it
  vec2 q = p - MID; float r = length(q), a = atan(q.y, q.x), spiral = abs(fract(r * 3.4 - a / TAU + 0.10 * sin(a * 5.0 + r * 6.0)) - 0.5);
  float line = ramp(0.10, 0.0, spiral), lit = pow(0.5 + 0.5 * sin(r * 3.2 - a + dot(uTilt, vec2(4.8, 3.8))), 5.0);
  return mix(vec3(1.0, 0.46, 0.68), rainbow(r * 0.5 + a / TAU + dot(uTilt, vec2(0.6))), 0.42) * line * (0.08 + lit * 0.70);
}
vec3 front() {
  // petals, thrown by the audience
  vec2 q = at(-0.6) * 1.7 - vec2(sin(uTime * 0.5) * 0.10, uTime * 0.13), cell = floor(q), h = hash2(cell), f = turn(h.x * TAU + uTime * (h.y - 0.5) * 1.6) * (fract(q) - 0.3 - 0.4 * h);
  f.x /= 0.4 + 0.6 * abs(sin(uTime * 0.9 + h.y * TAU)); float d = length(vec2(f.x, f.y + abs(f.x) * 0.5)) - 0.07;
  return vec3(0.95, 0.16, 0.38) * ramp(0.014, -0.004, d) * step(0.55, hash(cell + 4.4)) * 0.75 + vec3(1.0, 0.76, 0.88) * motes(at(-0.45), 2.6, vec2(0.05, 0.12), 0.07);
}
`,
});
