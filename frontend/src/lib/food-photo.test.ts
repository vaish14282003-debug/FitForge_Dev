import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FOODS } from "./food-data";
import { cropBox, decodeLabels, pickGuesses, pixelValues, rankFoods, type LabelFile } from "./food-photo";

const file = JSON.parse(readFileSync(join(__dirname, "../../public/models/food-photo/labels.json"), "utf8")) as LabelFile;

describe("food photo labels", () => {
  it("cover exactly the foods in the food list (run scripts/food-photo/build-labels.mjs after adding foods)", () => {
    expect(file.labels).toEqual(FOODS.map((f) => f.name));
  });

  it("decode to unit vectors, one per food, and a food's own vector ranks it first", () => {
    const set = decodeLabels(file);
    expect(set.vectors).toHaveLength(FOODS.length);
    for (const v of set.vectors.slice(0, 5)) expect(Math.hypot(...v)).toBeCloseTo(1, 5);
    const idli = set.labels.indexOf("Idli");
    const ranked = rankFoods(set.vectors[idli], set);
    expect(ranked[0].name).toBe("Idli");
    expect(ranked.reduce((n, g) => n + g.confidence, 0)).toBeCloseTo(1, 5);
  });
});

describe("photo input", () => {
  it("crops the middle square at 224 px on the short side", () => {
    expect(cropBox(448, 896)).toEqual({ drawWidth: 224, drawHeight: 448, offsetX: -0, offsetY: -112 });
    expect(cropBox(1000, 500)).toEqual({ drawWidth: 448, drawHeight: 224, offsetX: -112, offsetY: -0 });
  });

  it("lays out channels first and normalises like CLIP", () => {
    const rgba = new Uint8ClampedArray(2 * 2 * 4).fill(255);
    const out = pixelValues(rgba, 2);
    expect(out).toHaveLength(12);
    expect(out[0]).toBeCloseTo((1 - 0.48145466) / 0.26862954, 5); // red
    expect(out[4]).toBeCloseTo((1 - 0.4578275) / 0.26130258, 5); // green
    expect(out[8]).toBeCloseTo((1 - 0.40821073) / 0.27577711, 5); // blue
  });
});

describe("guesses", () => {
  const ranked = (values: number[]) => values.map((confidence, i) => ({ name: `Food ${i}`, confidence }));

  it("shows the likeliest foods until they cover 90%, at most five, and pre-ticks only a sure first guess", () => {
    expect(pickGuesses(ranked([0.8, 0.15, 0.05]))).toEqual({ guesses: ranked([0.8, 0.15]), preselected: ["Food 0"] });
    const unsure = pickGuesses(ranked([0.2, 0.15, 0.1, 0.1, 0.1, 0.1, 0.1, 0.05, 0.1]));
    expect(unsure.guesses).toHaveLength(5);
    expect(unsure.preselected).toEqual([]);
  });

  it("drops long-shot guesses under 3%", () => {
    expect(pickGuesses(ranked([0.5, 0.02, 0.02])).guesses.map((g) => g.name)).toEqual(["Food 0"]);
  });
});
