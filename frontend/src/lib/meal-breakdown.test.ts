import { describe, expect, it } from "vitest";
import { FOODS } from "./food-data";
import { breakDownMeal, breakDownReading, openQuestions, removeDish, setAmount, summariseMeal } from "./meal-breakdown";
import { INGREDIENTS, RECIPES } from "./meal-recipes";

const part = (text: string, name: string) =>
  breakDownMeal(text)
    .dishes.flatMap((d) => d.ingredients)
    .find((i) => i.name === name);

describe("breakDownMeal", () => {
  it("splits a dish into ingredients and asks for the amounts that were left out", () => {
    const meal = breakDownMeal("Paneer bhurji with 2 rotis");
    expect(meal.dishes.map((d) => [d.name, d.ingredients.map((i) => i.name)])).toEqual([
      ["Paneer bhurji", ["Paneer", "Onion, tomato and spices", "Cooking oil"]],
      ["Roti", ["Roti"]],
    ]);
    expect(openQuestions(meal).map((i) => i.name)).toEqual(["Paneer", "Cooking oil", "Roti"]);
    expect(part("Paneer bhurji", "Paneer")!.options.map((o) => o.label)).toEqual(["50 g", "100 g", "150 g"]);
    expect(part("2 rotis", "Roti")!.options.map((o) => o.label)).toEqual(["Small · 30 g", "Medium · 40 g", "Large · 55 g"]);
  });

  it("doesn't ask about what was already said", () => {
    expect(openQuestions(breakDownMeal("200g rice, 2 eggs and 1 scoop whey"))).toEqual([]);
    expect(part("2 small rotis", "Roti")).toMatchObject({ grams: 30, servings: 2, source: "stated" });
    expect(part("dal with 2 tsp ghee", "Ghee")).toMatchObject({ grams: 10, source: "stated" });
    expect(part("tea with 2 tsp sugar", "Sugar")).toMatchObject({ grams: 8, source: "stated" });
  });

  it("leaves out what the person left out", () => {
    for (const text of ["tea without sugar", "tea, no sugar"]) {
      const meal = breakDownMeal(text);
      expect(meal.dishes.map((d) => d.name), text).toEqual(["Tea"]);
      expect(part(text, "Sugar"), text).toMatchObject({ grams: 0, source: "stated" });
    }
  });

  it("never counts a dish's own ingredient twice", () => {
    const names = (text: string) => breakDownMeal(text).dishes.map((d) => d.name);
    expect(names("3 egg omelette")).toEqual(["Omelette"]);
    expect(part("3 egg omelette", "Egg")).toMatchObject({ grams: 150, servings: 1, source: "stated" });
    expect(names("coffee with milk, no sugar")).toEqual(["Coffee"]);
    expect(part("tea with 100 ml milk", "Milk")).toMatchObject({ grams: 100, source: "stated" });
    // Things had alongside stay separate.
    expect(names("tea and a glass of milk")).toEqual(["Tea", "Milk"]);
    expect(names("coffee with 2 glasses of milk")).toEqual(["Coffee", "Milk"]);
    expect(names("omelette and 2 eggs")).toEqual(["Omelette", "Egg"]);
    expect(names("paneer paratha")).toEqual(["Paneer", "Paratha"]);
  });

  it("asks how many when no count was given", () => {
    expect(part("maggi", "Instant noodles")!.options.map((o) => o.label)).toEqual(["½ packet", "1 packet", "2 packets"]);
    expect(part("momos", "Veg momos")!.options.map((o) => o.label)).toEqual(["1 momo", "2 momos", "3 momos", "4 momos"]);
    expect(part("eggs", "Egg")).toMatchObject({ source: "typical" });
    expect(part("eggs", "Egg")!.options.map((o) => o.grams)).toEqual([50, 100, 150, 200]);
  });

  it("reads foods typed with nothing between them, and spreads shared amounts over servings", () => {
    expect(breakDownMeal("dal chawal 2 roti").dishes.map((d) => [d.name, d.amount])).toEqual([
      ["Dal", "1 bowl"],
      ["Rice", "1 bowl"],
      ["Roti", "2 roti"],
    ]);
    expect(breakDownMeal("rice 200g dal 1 bowl").dishes.map((d) => [d.name, d.amount])).toEqual([
      ["Rice", "200 g"],
      ["Dal", "1 bowl"],
    ]);
    // 2 tsp of oil over 2 bowls is 1 tsp each.
    expect(part("2 bowls of poha with 2 tsp oil", "Cooking oil")).toMatchObject({ grams: 5, servings: 2 });
  });
});

describe("summariseMeal", () => {
  it("adds up confirmed amounts and stops showing a range once everything is answered", () => {
    let meal = breakDownMeal("Paneer bhurji with 2 rotis");
    const before = summariseMeal(meal);
    expect(before.confidence).toBe("rough");
    expect(before.low).toBeLessThan(before.calories);
    expect(before.high).toBeGreaterThan(before.calories);

    const grams: Record<string, number> = { Paneer: 50, "Cooking oil": 5, Roti: 40 };
    for (const i of openQuestions(meal)) meal = setAmount(meal, i.id, grams[i.name]);
    const s = summariseMeal(meal);
    // 50 g paneer 132.5 + 80 g onion and tomato 23.2 + 5 g oil 44.2 + 2 × 40 g roti 240
    expect(s).toMatchObject({ calories: 440, low: 440, high: 440, confidence: "confirmed" });
    expect(s.protein).toBeCloseTo(9 + 0.8 + 6.4, 1);
  });

  it("says when part of the meal isn't counted", () => {
    const meal = breakDownMeal("200g rice and quinoa bowl");
    expect(meal.unmatched).toEqual(["quinoa bowl"]);
    expect(summariseMeal(meal).confidence).toBe("incomplete");
  });

  it("can drop a dish", () => {
    const meal = breakDownMeal("200g rice, 2 eggs");
    expect(summariseMeal(removeDish(meal, "1")).calories).toBe(260);
  });
});

describe("breakDownReading", () => {
  const food = (f: object) => ({ name: "", quantity: null, unit: null, size: null, without: [], ingredients: [], ...f });

  it("uses the food list for foods it knows, whatever else the AI said", () => {
    const meal = breakDownReading({ foods: [food({ name: "Roti", quantity: 2, ingredients: [{ name: "Wheat flour", grams: 999 }] }), food({ name: "Tea", without: ["sugar"] })] });
    expect(meal.dishes.map((d) => [d.name, d.amount])).toEqual([
      ["Roti", "2 roti"],
      ["Tea", "1 cup"],
    ]);
    expect(meal.dishes[1].ingredients.find((i) => i.name === "Sugar")!.grams).toBe(0);
  });

  it("builds other dishes from their ingredients and names what it couldn't value", () => {
    const meal = breakDownReading({
      foods: [food({ name: "Quinoa salad", quantity: 2, unit: "bowl", ingredients: [{ name: "Chickpeas", grams: 60 }, { name: "Quinoa", grams: 100 }] }), food({ name: "Zzz" })],
    });
    expect(meal.dishes).toHaveLength(1);
    expect(meal.dishes[0].ingredients).toMatchObject([{ name: "Boiled chickpeas", grams: 60, servings: 2, source: "typical" }]);
    expect(meal.unmatched).toEqual(["Quinoa in Quinoa salad", "Zzz"]);
  });
});

describe("recipes", () => {
  it("belong to foods in the list and come out close to the whole-dish value", () => {
    for (const [name, parts] of Object.entries(RECIPES)) {
      const food = FOODS.find((f) => f.name === name)!;
      expect(food, name).toBeDefined();
      const kcal = parts.reduce((n, p) => n + (INGREDIENTS[p.ingredient].per100[0] * p.grams) / 100, 0);
      const listed = (food.per100[0] * food.portions.serving!) / 100;
      expect(Math.abs(kcal - listed) / listed, `${name}: recipe ${Math.round(kcal)}, list ${Math.round(listed)}`).toBeLessThan(0.25);
      for (const p of parts) if (p.options) expect(p.options.map((o) => o.grams), `${name} ${p.ingredient}`).toContain(p.grams);
    }
  });

  it("have ingredient values whose macros add up to their calories", () => {
    for (const [name, { per100 }] of Object.entries(INGREDIENTS)) {
      const [kcal, p, c, f] = per100;
      expect(Math.abs(p * 4 + c * 4 + f * 9 - kcal) / kcal, name).toBeLessThan(0.3);
    }
  });
});
