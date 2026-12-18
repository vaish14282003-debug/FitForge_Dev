import { describe, expect, it } from "vitest";
import { FOODS } from "./food-data";
import { foodIdeas, serving } from "./food-ideas";

describe("food ideas", () => {
  it("closes a protein gap with database values, best protein per calorie first", () => {
    const ideas = foodIdeas({ proteinLeft: 40, caloriesLeft: 600, diet: "any" });
    expect(ideas.length).toBe(4);
    const tuna = ideas.find((i) => i.name === "Tuna")!;
    expect(tuna).toMatchObject({ grams: 100, calories: 116, protein: 26 }); // straight from the food list
    for (let i = 1; i < ideas.length; i += 1) expect(ideas[i - 1].protein / ideas[i - 1].calories).toBeGreaterThanOrEqual(ideas[i].protein / ideas[i].calories);
  });

  it("respects the diet and leaves out what was already eaten", () => {
    const veg = foodIdeas({ proteinLeft: 40, caloriesLeft: null, diet: "veg", limit: 20 }).map((i) => i.name);
    expect(veg).not.toEqual(expect.arrayContaining(["Egg white"]));
    expect(veg.some((n) => /chicken|tuna|fish|egg/i.test(n))).toBe(false);
    const egg = foodIdeas({ proteinLeft: 40, caloriesLeft: null, diet: "egg", limit: 20 }).map((i) => i.name);
    expect(egg).toContain("Egg white");
    expect(egg.some((n) => /chicken|tuna|fish/i.test(n))).toBe(false);
    expect(foodIdeas({ proteinLeft: 40, caloriesLeft: null, diet: "veg", eaten: ["Soya chunks"], limit: 20 }).map((i) => i.name)).not.toContain("Soya chunks");
  });

  it("stays within the calories left, and says nothing without a real protein gap", () => {
    for (const i of foodIdeas({ proteinLeft: 50, caloriesLeft: 120, diet: "any", limit: 20 })) expect(i.calories).toBeLessThanOrEqual(170);
    expect(foodIdeas({ proteinLeft: 5, caloriesLeft: 500, diet: "any" })).toEqual([]);
    expect(foodIdeas({ proteinLeft: null, caloriesLeft: 500, diet: "any" })).toEqual([]);
  });

  it("describes servings in the food's own unit", () => {
    expect(serving(FOODS.find((f) => f.name === "Egg")!, 2).serving).toBe("2 eggs (100 g)");
    expect(serving(FOODS.find((f) => f.name === "Paneer")!).serving).toBe("100 g");
  });
});
