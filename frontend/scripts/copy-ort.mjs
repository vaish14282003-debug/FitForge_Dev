// Copies the ONNX runtime's WebAssembly files (used by the food photo reader) into public/ort, so
// the site serves them itself instead of a CDN. Runs before `dev` and `build`; the copies are not
// committed (see .gitignore).
import { copyFileSync, mkdirSync } from "node:fs";
import { dirname, join } from "node:path";
import { createRequire } from "node:module";
import { fileURLToPath } from "node:url";

const require = createRequire(import.meta.url);
const dist = dirname(require.resolve("onnxruntime-web/wasm"));
const out = join(dirname(fileURLToPath(import.meta.url)), "..", "public", "ort");
mkdirSync(out, { recursive: true });
for (const file of ["ort-wasm-simd-threaded.wasm", "ort-wasm-simd-threaded.mjs"]) copyFileSync(join(dist, file), join(out, file));
