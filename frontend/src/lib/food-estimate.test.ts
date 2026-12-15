import { describe, expect, it } from "vitest";
import { FOODS } from "./food-data";
import { estimateMeal, suggestFoods } from "./food-estimate";

describe("estimateMeal", () => {
  it("reads counts and named portions across a whole meal", () => {
    const e = estimateMeal("Paneer bhurji with 2 rotis");
    expect(e.items.map((i) => [i.food, i.amount])).toEqual([
      ["Paneer bhurji", "1 bowl"],
      ["Roti", "2 roti"],
    ]);
    // 150 g bhurji (330 kcal) + 2 × 40 g roti (240 kcal)
    expect(e.total.calories).toBe(570);
    expect(e.unmatched).toEqual([]);
  });

  it("understands grams, ml, words for numbers and fractions", () => {
    expect(estimateMeal("200g rice").items[0]).toMatchObject({ food: "Rice", grams: 200, calories: 260 });
    expect(estimateMeal("a glass of milk").items[0]).toMatchObject({ food: "Milk", grams: 250, calories: 153 });
    expect(estimateMeal("two eggs").items[0]).toMatchObject({ food: "Egg", grams: 100, protein: 12.6 });
    expect(estimateMeal("1/2 bowl dal").items[0]).toMatchObject({ food: "Dal", grams: 75 });
    expect(estimateMeal("1 and a half roti").items[0]).toMatchObject({ food: "Roti", grams: 60 });
    expect(estimateMeal("1 scoop whey").items[0]).toMatchObject({ food: "Whey protein", protein: 24 });
  });

  it("prefers the most specific food and keeps unknown parts aside", () => {
    expect(estimateMeal("chicken biryani").items[0].food).toBe("Chicken biryani");
    expect(estimateMeal("masala dosa").items[0].food).toBe("Masala dosa");
    const e = estimateMeal("3 idli, sambar and quinoa bowl");
    expect(e.items.map((i) => i.food)).toEqual(["Idli", "Sambar"]);
    expect(e.unmatched).toEqual(["quinoa bowl"]);
  });

  it("returns nothing for an empty meal", () => {
    expect(estimateMeal("  ")).toEqual({ items: [], unmatched: [], total: { calories: 0, protein: 0, carbs: 0, fat: 0 } });
  });
});

describe("food list", () => {
  it("has sensible values: macros add up to roughly the calories", () => {
    for (const f of FOODS) {
      const [kcal, p, c, fat] = f.per100;
      const fromMacros = p * 4 + c * 4 + fat * 9;
      // Alcohol and fibre make some foods differ; everything else should be close.
      if (f.name === "Beer") continue;
      expect(Math.abs(fromMacros - kcal) / Math.max(kcal, 20), f.name).toBeLessThan(0.25);
    }
  });
});

describe("suggestFoods", () => {
  it("suggests foods for the word being typed", () => {
    expect(suggestFoods("2 pan")).toEqual(expect.arrayContaining(["Paneer", "Paneer bhurji"]));
    expect(suggestFoods("roti, ch")).toContain("Chicken curry");
    expect(suggestFoods("r")).toEqual([]);
  });
});
