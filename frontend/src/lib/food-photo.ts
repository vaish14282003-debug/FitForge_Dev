// Food photo recognition, the parts that are plain maths (tested in food-photo.test.ts). The
// browser side, which downloads the model and reads the photo, is in food-photo-reader.ts.
//
// How it works: an open image model (OpenAI CLIP, MIT licence) turns the photo into a list of
// numbers, and each food in FitForge's food list has its own list, made from its name and a short
// description (scripts/food-photo/build-labels.mjs). The closest foods are the guesses. The model
// only says which foods it sees; nutrition always comes from the food list, after the person
// confirms the foods and portions.

export type LabelSet = { model: string; revision: string; file: string; dims: number; labels: string[]; vectors: Float32Array[] };
export type LabelFile = { model: string; revision: string; file: string; dims: number; labels: string[]; scales: number[]; data: string };
export type Guess = { name: string; confidence: number };

/** CLIP's own image settings: 224 × 224 pixels, normalised with these means and spreads. */
export const IMAGE_SIZE = 224;
const MEAN = [0.48145466, 0.4578275, 0.40821073];
const STD = [0.26862954, 0.26130258, 0.27577711];
// How sharply CLIP separates close scores (its learnt "logit scale").
const SCALE = 100;

/** Unpacks the label file (int8 with one scale per food) into unit-length vectors. */
export function decodeLabels(file: LabelFile): LabelSet {
  const raw = Uint8Array.from(atob(file.data), (c) => c.charCodeAt(0));
  const bytes = new Int8Array(raw.buffer);
  const vectors = file.labels.map((_, i) => {
    const v = new Float32Array(file.dims);
    for (let j = 0; j < file.dims; j += 1) v[j] = bytes[i * file.dims + j] * file.scales[i];
    return normalise(v);
  });
  return { model: file.model, revision: file.revision, file: file.file, dims: file.dims, labels: file.labels, vectors };
}

export function normalise(v: Float32Array) {
  let n = 0;
  for (const x of v) n += x * x;
  n = Math.sqrt(n) || 1;
  return v.map((x) => x / n);
}

/**
 * Turns a square RGBA image (already resized so the short side is 224 and cropped to the middle)
 * into the model's input: channels first, scaled to 0–1 and normalised.
 */
export function pixelValues(rgba: Uint8ClampedArray, size = IMAGE_SIZE) {
  const area = size * size;
  const out = new Float32Array(3 * area);
  for (let i = 0; i < area; i += 1) {
    for (let c = 0; c < 3; c += 1) out[c * area + i] = (rgba[i * 4 + c] / 255 - MEAN[c]) / STD[c];
  }
  return out;
}

/** Where to crop a photo of `width` × `height` to its middle square, and how big to draw it. */
export function cropBox(width: number, height: number, size = IMAGE_SIZE) {
  const scale = size / Math.min(width, height);
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  return { drawWidth: w, drawHeight: h, offsetX: -Math.round((w - size) / 2), offsetY: -Math.round((h - size) / 2) };
}

/** Every food with how likely it is (0–1), most likely first. */
export function rankFoods(imageEmbed: Float32Array, labels: LabelSet): Guess[] {
  const image = normalise(imageEmbed);
  const scores = labels.vectors.map((v) => {
    let dot = 0;
    for (let j = 0; j < v.length; j += 1) dot += v[j] * image[j];
    return dot * SCALE;
  });
  const top = Math.max(...scores);
  const exps = scores.map((s) => Math.exp(s - top));
  const total = exps.reduce((a, b) => a + b, 0);
  return labels.labels.map((name, i) => ({ name, confidence: exps[i] / total })).sort((a, b) => b.confidence - a.confidence);
}

/**
 * The guesses worth showing: the likeliest foods until together they cover 90%, at most five,
 * leaving out anything under 3%. The first is picked in advance only when the model is fairly sure.
 */
export function pickGuesses(ranked: Guess[], { max = 5, cover = 0.9, floor = 0.03, sure = 0.35 } = {}) {
  const shown: Guess[] = [];
  let sum = 0;
  for (const g of ranked) {
    if (shown.length >= max || sum >= cover || (shown.length > 0 && g.confidence < floor)) break;
    shown.push(g);
    sum += g.confidence;
  }
  return { guesses: shown, preselected: shown[0] && shown[0].confidence >= sure ? [shown[0].name] : [] };
}

/** How sure the guess reads, in words. */
export const sureness = (confidence: number) => (confidence >= 0.6 ? "Very likely" : confidence >= 0.3 ? "Likely" : "Maybe");
