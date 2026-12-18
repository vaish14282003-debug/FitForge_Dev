// Reads a food photo in the browser. Nothing leaves the device: the photo is looked at on the
// phone itself. The image model (about 88 MB) downloads on first use and is kept in the browser's
// cache, so later photos work at once (and offline). See food-photo.ts for how guesses are made.
import type * as Ort from "onnxruntime-web";
import { IMAGE_SIZE, cropBox, decodeLabels, pickGuesses, pixelValues, rankFoods, type LabelFile, type LabelSet } from "./food-photo";

const LABELS_URL = "/models/food-photo/labels.json";
const CACHE = "fitforge-food-photo-v1";
// The ONNX runtime's WebAssembly files, copied to /ort by scripts/copy-ort.mjs before each build.
const WASM_PATH = "/ort/";

export type ReaderProgress = { stage: "download"; loaded: number; total: number } | { stage: "start" } | { stage: "read" };

type Reader = { session: Ort.InferenceSession; ort: typeof Ort; labels: LabelSet };
let reader: Promise<Reader> | null = null;

/** The model file: from the cache when it's been downloaded before, else downloaded with progress. */
async function modelBytes(url: string, onProgress: (p: ReaderProgress) => void) {
  const cache = "caches" in window ? await caches.open(CACHE).catch(() => null) : null;
  const hit = await cache?.match(url);
  if (hit) return new Uint8Array(await hit.arrayBuffer());

  const res = await fetch(url);
  if (!res.ok || !res.body) throw new Error(`The photo reader could not be downloaded (${res.status}).`);
  const total = Number(res.headers.get("content-length")) || 87_461_602;
  const chunks: Uint8Array[] = [];
  let loaded = 0;
  const stream = res.body.getReader();
  for (;;) {
    const { done, value } = await stream.read();
    if (done) break;
    chunks.push(value);
    loaded += value.length;
    onProgress({ stage: "download", loaded, total });
  }
  const bytes = new Uint8Array(loaded);
  let at = 0;
  for (const c of chunks) {
    bytes.set(c, at);
    at += c.length;
  }
  // Keep it for next time; if storage is full, it simply downloads again.
  await cache?.put(url, new Response(bytes, { headers: { "content-type": "application/octet-stream" } })).catch(() => undefined);
  return bytes;
}

/** Whether the model is already on this device (so the first photo won't need a download). */
export async function isReaderDownloaded() {
  if (!("caches" in window)) return false;
  const cache = await caches.open(CACHE).catch(() => null);
  return !!(cache && (await cache.keys()).length);
}

function load(onProgress: (p: ReaderProgress) => void): Promise<Reader> {
  reader ??= (async () => {
    onProgress({ stage: "start" });
    const [ort, file] = await Promise.all([import("onnxruntime-web/wasm"), fetch(LABELS_URL).then((r) => r.json() as Promise<LabelFile>)]);
    const labels = decodeLabels(file);
    ort.env.wasm.wasmPaths = WASM_PATH;
    // Threads need a cross-origin-isolated page; one thread is fast enough for one photo.
    ort.env.wasm.numThreads = 1;
    const bytes = await modelBytes(`https://huggingface.co/${labels.model}/resolve/${labels.revision}/${labels.file}`, onProgress);
    const session = await ort.InferenceSession.create(bytes, { executionProviders: ["wasm"], graphOptimizationLevel: "all" });
    return { session, ort, labels };
  })();
  // A failed load can be tried again.
  reader.catch(() => (reader = null));
  return reader;
}

/** The photo as the model's input: middle square, 224 × 224, normalised. */
async function photoInput(photo: Blob) {
  const bitmap = await createImageBitmap(photo);
  const box = cropBox(bitmap.width, bitmap.height);
  const canvas = new OffscreenCanvas(IMAGE_SIZE, IMAGE_SIZE);
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("This browser can't read photos.");
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(bitmap, box.offsetX, box.offsetY, box.drawWidth, box.drawHeight);
  bitmap.close();
  return pixelValues(ctx.getImageData(0, 0, IMAGE_SIZE, IMAGE_SIZE).data);
}

/** The foods the photo probably shows, likeliest first. */
export async function readFoodPhoto(photo: Blob, onProgress: (p: ReaderProgress) => void = () => {}) {
  const { session, ort, labels } = await load(onProgress);
  onProgress({ stage: "read" });
  const input = new ort.Tensor("float32", await photoInput(photo), [1, 3, IMAGE_SIZE, IMAGE_SIZE]);
  const output = await session.run({ [session.inputNames[0]]: input });
  const embeds = (output.image_embeds ?? output[session.outputNames[0]]).data as Float32Array;
  return pickGuesses(rankFoods(embeds, labels));
}

/** A smaller JPEG of the photo, as base64, for a server engine to read (about 100 KB). */
export async function shrinkPhoto(photo: Blob, longest = 768, quality = 0.8) {
  const bitmap = await createImageBitmap(photo);
  const scale = Math.min(1, longest / Math.max(bitmap.width, bitmap.height));
  const canvas = new OffscreenCanvas(Math.round(bitmap.width * scale), Math.round(bitmap.height * scale));
  canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const blob = await canvas.convertToBlob({ type: "image/jpeg", quality });
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let binary = "";
  for (let i = 0; i < bytes.length; i += 0x8000) binary += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(binary);
}
