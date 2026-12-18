// Builds public/models/food-photo/labels.json: one text embedding per food in FitForge's food list,
// for the photo reader (src/lib/food-photo.ts) to compare a photo against. Run it again whenever
// foods are added to src/lib/food-data.ts or descriptions.json changes.
//
// The text model only runs here, once; the app downloads just the image model. To run, install
// Transformers.js in any folder (it is not one of the app's dependencies) and call this from there:
//
//   mkdir /tmp/labels && cd /tmp/labels && npm i @huggingface/transformers@4.3.2
//   node /path/to/frontend/scripts/food-photo/build-labels.mjs
//
// Model: OpenAI CLIP ViT-B/16 (MIT licence), ONNX build Xenova/clip-vit-base-patch16.
import { createRequire } from "node:module";
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const frontend = join(here, "..", "..");
export const MODEL = "Xenova/clip-vit-base-patch16";
export const REVISION = "342fdf2f67aded64d138ff074745fb4a5d2bba5f";

const require = createRequire(join(process.cwd(), "noop.js"));
const { AutoTokenizer, CLIPTextModelWithProjection } = await import(pathToFileURL(require.resolve("@huggingface/transformers")).href);

// Food names, straight from the food list source.
const source = readFileSync(join(frontend, "src/lib/food-data.ts"), "utf8");
const labels = [...source.matchAll(/^\s*food\("([^"]+)"/gm)].map((m) => m[1]);
const descriptions = JSON.parse(readFileSync(join(here, "descriptions.json"), "utf8"));

// A few phrasings per food, averaged: steadier than any single prompt.
const templates = [
  (name, d) => `a photo of ${name}${d ? `, ${d}` : ""}, a type of food.`,
  (name, d) => `a close-up photo of a plate of ${name}${d ? `, ${d}` : ""}.`,
  (name, d) => `${name}${d ? `, ${d}` : ""}, Indian food.`,
];

const tokenizer = await AutoTokenizer.from_pretrained(MODEL, { revision: REVISION });
const model = await CLIPTextModelWithProjection.from_pretrained(MODEL, { revision: REVISION, dtype: "q8" });

const rows = [];
for (const label of labels) {
  const prompts = templates.map((t) => t(label.toLowerCase(), descriptions[label]));
  const { text_embeds } = await model(tokenizer(prompts, { padding: true, truncation: true }));
  const embeds = text_embeds.normalize().tolist();
  const mean = embeds[0].map((_, j) => embeds.reduce((n, e) => n + e[j], 0) / embeds.length);
  const norm = Math.hypot(...mean);
  rows.push(mean.map((v) => v / norm));
}

// Stored as int8 with one scale per food: 8x smaller than floats, and plenty for ranking.
const dims = rows[0].length;
const bytes = new Int8Array(rows.length * dims);
const scales = rows.map((row, i) => {
  const scale = Math.max(...row.map(Math.abs)) / 127;
  row.forEach((v, j) => (bytes[i * dims + j] = Math.round(v / scale)));
  return Number(scale.toPrecision(6));
});
const out = { model: MODEL, revision: REVISION, file: "onnx/vision_model_quantized.onnx", dims, labels, scales, data: Buffer.from(bytes.buffer).toString("base64") };
writeFileSync(join(frontend, "public/models/food-photo/labels.json"), JSON.stringify(out));
console.log(`Wrote ${labels.length} foods x ${dims} dims.`);
