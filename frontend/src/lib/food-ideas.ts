// Personalised food suggestions: foods from FitForge's own food list that close today's protein gap
// within the calories left. Every number comes from the food list (one typical serving), never
// from a guess, and the list is filtered to what the member eats (vegetarian, with eggs, or anything).
import { FOODS, type Food } from "./food-data";

export type Diet = "veg" | "egg" | "any";
export type FoodIdea = { name: string; serving: string; grams: number; calories: number; protein: number; carbs: number; fat: number; why: string };

// Protein-forward foods worth suggesting, and what each needs in the diet.
const CANDIDATES: { name: string; diet: Diet }[] = [
  { name: "Greek yogurt", diet: "veg" },
  { name: "Paneer", diet: "veg" },
  { name: "Soya chunks", diet: "veg" },
  { name: "Tofu", diet: "veg" },
  { name: "Sprouts", diet: "veg" },
  { name: "Boiled chickpeas", diet: "veg" },
  { name: "Dal", diet: "veg" },
  { name: "Rajma", diet: "veg" },
  { name: "Curd", diet: "veg" },
  { name: "Skimmed milk", diet: "veg" },
  { name: "Whey protein", diet: "veg" },
  { name: "Peanuts", diet: "veg" },
  { name: "Paneer tikka", diet: "veg" },
  { name: "Egg", diet: "egg" },
  { name: "Egg white", diet: "egg" },
  { name: "Omelette", diet: "egg" },
  { name: "Chicken breast", diet: "any" },
  { name: "Tandoori chicken", diet: "any" },
  { name: "Tuna", diet: "any" },
  { name: "Fish curry", diet: "any" },
];

const allowed = (needs: Diet, diet: Diet) => diet === "any" || needs === "veg" || (diet === "egg" && needs === "egg");

/** One typical serving of a food, with its numbers from the food list. */
export function serving(food: Food, count = 1) {
  const grams = (food.portions.serving ?? 100) * count;
  const [kcal, p, c, f] = food.per100.map((v) => (v * grams) / 100);
  const plural = count === 1 ? food.unit : `${food.unit}s`;
  const label = /\d/.test(food.unit) ? `${grams} g` : `${count} ${plural} (${Math.round(grams)} g)`;
  return { grams: Math.round(grams), calories: Math.round(kcal), protein: Math.round(p), carbs: Math.round(c), fat: Math.round(f), serving: label };
}

/**
 * Up to `limit` foods for the rest of today. Needs a protein gap of 10 g or more; foods that would
 * push calories more than 50 kcal past the goal are left out. Ranked by protein per calorie.
 */
export function foodIdeas({ proteinLeft, caloriesLeft, diet, eaten = [], limit = 4 }: { proteinLeft: number | null; caloriesLeft: number | null; diet: Diet; eaten?: string[]; limit?: number }): FoodIdea[] {
  if (proteinLeft == null || proteinLeft < 10) return [];
  const already = new Set(eaten.map((n) => n.toLowerCase()));
  const ideas: { idea: FoodIdea; score: number }[] = [];
  for (const c of CANDIDATES) {
    if (!allowed(c.diet, diet) || already.has(c.name.toLowerCase())) continue;
    const food = FOODS.find((f) => f.name === c.name);
    if (!food) continue;
    const s = serving(food);
    if (caloriesLeft != null && s.calories > caloriesLeft + 50) continue;
    const covers = Math.min(100, Math.round((s.protein / proteinLeft) * 100));
    ideas.push({ idea: { name: food.name, ...s, why: `${s.protein} g protein for ${s.calories} kcal, about ${covers}% of what's left today.` }, score: s.protein / Math.max(s.calories, 1) });
  }
  return ideas
    .sort((a, b) => b.score - a.score)
    .slice(0, limit)
    .map(({ idea }) => idea);
}
