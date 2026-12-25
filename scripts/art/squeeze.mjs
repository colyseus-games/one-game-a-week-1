// Makes a model a third of its size without changing how it looks: points and normals are rounded a little, equal ones become
// one, and the rest is packed like the creatures. For the arena, after arena.py:
//   node scripts/art/squeeze.mjs public/assets/arena.glb public/assets/arena.glb 8192 256 16384
// The numbers are steps per unit for points, normals and texture coordinates. Its packages are those of scripts/creatures.
import { readFileSync, writeFileSync } from "node:fs";
import { core, extensions, meshopt } from "../creatures/packages.mjs";
const { NodeIO } = core, { EXTMeshoptCompression } = extensions, { MeshoptDecoder, MeshoptEncoder } = meshopt;
await MeshoptEncoder.ready; await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions([EXTMeshoptCompression]).registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const [src, out, P, N, U] = process.argv.slice(2);
const doc = await io.read(src);
for (const mesh of doc.getRoot().listMeshes()) for (const prim of mesh.listPrimitives()) {
  const index = Uint32Array.from(prim.getIndices().getArray()), n = prim.getAttribute("POSITION").getCount();
  const [remap, unique] = MeshoptEncoder.reorderMesh(index, true, true); console.log("points", n, unique);
  for (const [name, step] of [["POSITION", +P], ["NORMAL", +N], ["TEXCOORD_0", +U]]) {
    const a = prim.getAttribute(name), from = a.getArray(), k = a.getElementSize(), to = new Float32Array(unique * k); let lo = 1e9, hi = -1e9;
    for (let i = 0; i < n; i++) if (remap[i] !== 0xffffffff) for (let c = 0; c < k; c++) { const x = from[i * k + c]; lo = Math.min(lo, x); hi = Math.max(hi, x); to[remap[i] * k + c] = step ? Math.round(x * step) / step : x; }
    console.log(name, lo, hi); a.setArray(to);
  }
  prim.getIndices().setArray(Uint16Array.from(index));
}
doc.createExtension(EXTMeshoptCompression).setRequired(true).setEncoderOptions({ method: EXTMeshoptCompression.EncoderMethod.QUANTIZE });
await io.write(out, doc); console.log(readFileSync(out).length);
