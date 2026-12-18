// Smart nutrition: turns a described meal into ingredients, works out which amounts are missing (so
// the app can ask), and adds up calories and macros from whatever the person confirms. The numbers
// always come from FitForge's own food values, never from an AI model.
import { FOODS } from "@/lib/food-data";
import { type EstimatedItem, estimateMeal, isKnownFood, lookUpFood } from "@/lib/food-estimate";
import { INGREDIENTS, type IngredientName, type Macros100, type PortionOption, RECIPES } from "@/lib/meal-recipes";

/**
 * Where an ingredient's amount came from:
 * - stated: it was in the description ("200 g rice")
 * - confirmed: the person picked or typed it
 * - typical: a usual portion, until they say otherwise
 * - minor: a usual amount of something that barely changes the total; not asked about
 */
export type AmountSource = "stated" | "confirmed" | "typical" | "minor";

export type MealIngredient = {
  id: string;
  name: string;
  per100: Macros100;
  /** Portions to choose from; empty when there's nothing to ask. */
  options: PortionOption[];
  /** Grams in one serving; the meal has `servings` of them. */
  grams: number;
  servings: number;
  source: AmountSource;
};
export type MealDish = { id: string; name: string; amount: string; /** "bowl", "roti"… what one serving is. */ unit: string; ingredients: MealIngredient[] };
export type MealBreakdown = { dishes: MealDish[]; unmatched: string[] };

/** A meal as read by an AI model: what was eaten, with no nutrition numbers. */
export type MealReading = {
  foods: {
    name: string;
    quantity: number | null;
    unit: string | null;
    size: "small" | "medium" | "large" | null;
    without: string[];
    /** Main ingredients of one serving, for dishes the food list may not have. */
    ingredients: { name: string; grams: number }[];
  }[];
};

const WEIGHTS = new Set(["g", "kg", "ml", "l"]);
// Units that are much the same size everywhere, so only the count matters.
const FIXED_UNIT = /^(egg|slice|scoop|can|packet|tbsp|tsp|bar|square|biscuit|cookie|date|bottle)/;
const FATS = new Set(["Cooking oil", "Ghee", "Butter"]);
// Foods that nobody eats on their own: they always belong to the dish before them.
const ADDED: Record<string, IngredientName> = { Oil: "Cooking oil", Ghee: "Ghee", Sugar: "Sugar" };
// Foods that are part of a dish only when the words tie them together ("coffee with milk").
const PART_OF: Record<string, IngredientName> = {
  ...ADDED,
  Butter: "Butter",
  Milk: "Milk",
  Cheese: "Cheese",
  Egg: "Egg",
  "Chicken breast": "Chicken",
  Paneer: "Paneer",
  "Boiled potato": "Potato",
  Banana: "Banana",
  Peanuts: "Peanuts",
};
// Usually had one at a time, so "maggi" means about one packet.
/** "2 rotis", "3 glasses"; units with numbers or brackets ("100 g", "bowl (dry)") stay as they are. */
const plural = (unit: string) => (/^[a-z]+$/.test(unit) && !unit.endsWith("s") ? (/(ch|sh|x)$/.test(unit) ? `${unit}es` : `${unit}s`) : unit);
const SINGLE_UNIT = /^(packet|can|bottle|scoop|bar|tbsp|tsp)/;

const roundTo = (g: number) => (g < 20 ? Math.max(1, Math.round(g)) : Math.round(g / 5) * 5);
const inGrams = (g: number) => `${roundTo(g)} g`;
const kcalOf = (i: MealIngredient, grams = i.grams) => (i.per100[0] * grams * i.servings) / 100;

function sizes(each: number): PortionOption[] {
  return (
    [
      ["Small", 0.7],
      ["Medium", 1],
      ["Large", 1.4],
    ] as const
  ).map(([label, by]) => ({ label: `${label} · ${inGrams(each * by)}`, grams: roundTo(each * by) }));
}

/** A food counted as one thing: ask for whatever is missing (its weight, how many, or what size). */
function simpleDish(item: EstimatedItem, id: string): MealDish {
  const food = FOODS.find((f) => f.name === item.food)!;
  const base = { id: `${id}.0`, name: food.name, per100: food.per100 };
  const dish = (unit: string, i: Omit<MealIngredient, "id" | "name" | "per100">): MealDish => ({
    id,
    name: food.name,
    amount: item.amount,
    unit,
    ingredients: [{ ...base, ...i }],
  });

  if (item.unit && WEIGHTS.has(item.unit)) return dish("portion", { options: [], grams: item.quantity * item.gramsEach, servings: 1, source: "stated" });
  if (food.unit === "100 g" && !item.unit) {
    return dish("portion", { options: [50, 100, 150, 200].map((g) => ({ label: `${g} g`, grams: g })), grams: 100, servings: 1, source: "typical" });
  }
  const unit = item.unit && item.unit !== "serving" && item.unit !== "piece" ? item.unit : food.unit;
  const fixed = FIXED_UNIT.test(unit);
  if (!item.quantityGiven && (fixed || food.portions.piece)) {
    const each = item.gramsEach * item.size;
    const counts = SINGLE_UNIT.test(unit) ? [0.5, 1, 2] : [1, 2, 3, 4];
    return dish("portion", { options: counts.map((n) => ({ label: `${n === 0.5 ? "½" : n} ${n > 1 ? plural(unit) : unit}`, grams: n * each })), grams: each, servings: 1, source: "typical" });
  }
  if (fixed) return dish(unit, { options: [], grams: item.gramsEach * item.size, servings: item.quantity, source: "stated" });
  const options = sizes(item.gramsEach);
  const chosen = item.size < 1 ? options[0] : item.size > 1 ? options[2] : options[1];
  return dish(unit, { options, grams: chosen.grams, servings: item.quantity, source: item.sizeGiven ? "stated" : "typical" });
}

function recipeDish(item: EstimatedItem, id: string): MealDish {
  const food = FOODS.find((f) => f.name === item.food)!;
  return {
    id,
    name: food.name,
    amount: item.amount,
    unit: item.unit && item.unit !== "serving" && item.unit !== "piece" ? item.unit : food.unit,
    ingredients: RECIPES[item.food].map((part, i) => {
      const left = item.without.some((w) => part.ingredient.toLowerCase().includes(w));
      return {
        id: `${id}.${i}`,
        name: part.ingredient,
        per100: INGREDIENTS[part.ingredient].per100 as Macros100,
        options: part.options ?? [],
        grams: left ? 0 : part.grams,
        servings: item.quantity * item.size,
        source: left ? "stated" : part.options ? "typical" : "minor",
      };
    }),
  };
}

/**
 * "dal with 1 tsp ghee", "coffee with milk", "3 egg omelette": the food is an ingredient of the dish,
 * so it answers that question instead of being counted twice. Returns whether it did.
 */
function foldInto(dish: MealDish, item: EstimatedItem): boolean {
  const name = PART_OF[item.food];
  const isFat = name === "Cooking oil" || name === "Ghee";
  const slot = dish.ingredients.find((i) => i.source === "typical" && RECIPES[dish.name] && (i.name === name || (isFat && FATS.has(i.name))));
  if (!name || !slot) return false;
  const each = item.grams / slot.servings;
  // Far more than the dish would hold ("tea with a glass of milk"): it was had alongside.
  if (item.quantityGiven && each > 2 * Math.max(...slot.options.map((o) => o.grams))) return false;
  if (isFat) {
    slot.name = name;
    slot.per100 = INGREDIENTS[name].per100 as Macros100;
  }
  if (item.quantityGiven) {
    slot.grams = each;
    slot.source = "stated";
  }
  return true;
}

function toDishes(items: EstimatedItem[], dishes: MealDish[] = []): MealDish[] {
  let before: EstimatedItem | null = null;
  items.forEach((item, n) => {
    if (item.food in ADDED ? [...dishes].reverse().some((d) => foldInto(d, item)) : item.link !== "new" && dishes.length > 0 && foldInto(dishes.at(-1)!, item)) return;
    // "3 egg omelette": hold the egg until the dish it belongs to is there.
    const next = items[n + 1];
    const weighed = item.unit && (WEIGHTS.has(item.unit) || item.unit === "tbsp" || item.unit === "tsp");
    if (next?.link === "same" && RECIPES[next.food]?.some((p) => p.options && p.ingredient === PART_OF[item.food])) {
      before = item;
      return;
    }
    const id = String(dishes.length);
    const dish = RECIPES[item.food] && !weighed ? recipeDish(item, id) : simpleDish(item, id);
    dishes.push(dish);
    if (before && !foldInto(dish, before)) dishes.push(simpleDish(before, String(dishes.length)));
    before = null;
  });
  return dishes;
}

/** Breaks a described meal into ingredients with FitForge's own reader. */
export function breakDownMeal(text: string): MealBreakdown {
  const { items, unmatched } = estimateMeal(text);
  return { dishes: toDishes(items), unmatched };
}

/** The same from an AI model's reading: it says what was eaten, the food list supplies the values. */
export function breakDownReading(reading: MealReading): MealBreakdown {
  const dishes: MealDish[] = [];
  const unmatched: string[] = [];
  for (const food of reading.foods) {
    const phrase = [food.size, food.quantity, food.unit, food.name, ...food.without.map((w) => `without ${w}`)].filter((p) => p !== null).join(" ");
    const known = food.ingredients
      .map((i) => ({ ...i, match: i.name in INGREDIENTS ? { name: i.name, per100: INGREDIENTS[i.name as IngredientName].per100 as Macros100 } : lookUpFood(i.name) }))
      .filter((i) => i.grams > 0);
    if (!isKnownFood(food.name) && known.some((i) => i.match)) {
      const id = String(dishes.length);
      const weight = food.unit && WEIGHTS.has(food.unit);
      dishes.push({
        id,
        name: food.name,
        amount: food.quantity && !weight ? `${food.quantity} ${food.unit ?? "serving"}` : "1 serving",
        unit: weight ? "serving" : (food.unit ?? "serving"),
        ingredients: known.flatMap((i, n) =>
          i.match
            ? [
                {
                  id: `${id}.${n}`,
                  name: i.match.name,
                  per100: i.match.per100,
                  options: [0.5, 1, 1.5].map((by) => ({ label: inGrams(i.grams * by), grams: roundTo(i.grams * by) })),
                  grams: roundTo(i.grams),
                  servings: weight ? 1 : (food.quantity ?? 1),
                  source: "typical" as const,
                },
              ]
            : [],
        ),
      });
      unmatched.push(...known.filter((i) => !i.match).map((i) => `${i.name} in ${food.name}`));
      continue;
    }
    const { items } = estimateMeal(phrase);
    // The AI lists an addition ("with 1 tsp ghee") right after its dish.
    if (items.length) toDishes(items, dishes);
    else unmatched.push(food.name);
  }
  return { dishes, unmatched };
}

/** Changes one ingredient's amount; whatever the person sets counts as confirmed. */
export function setAmount(meal: MealBreakdown, id: string, grams: number): MealBreakdown {
  return {
    ...meal,
    dishes: meal.dishes.map((d) => ({ ...d, ingredients: d.ingredients.map((i) => (i.id === id ? { ...i, grams, source: "confirmed" } : i)) })),
  };
}

export const removeDish = (meal: MealBreakdown, id: string): MealBreakdown => ({ ...meal, dishes: meal.dishes.filter((d) => d.id !== id) });

/** Ingredients still on a typical portion that the person could answer for. */
export const openQuestions = (meal: MealBreakdown) => meal.dishes.flatMap((d) => d.ingredients).filter((i) => i.source === "typical");

/** How far the portions can be trusted. It says nothing about lab accuracy: recipes always vary. */
export type Confidence = "confirmed" | "partly" | "rough" | "incomplete";

export type MealSummary = {
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  /** Calories if every unanswered portion were the smallest or largest on offer. */
  low: number;
  high: number;
  confidence: Confidence;
};

const round1 = (n: number) => Math.round(n * 10) / 10;

export function summariseMeal({ dishes, unmatched }: MealBreakdown): MealSummary {
  const all = dishes.flatMap((d) => d.ingredients);
  const sum = (k: 0 | 1 | 2 | 3) => all.reduce((n, i) => n + (i.per100[k] * i.grams * i.servings) / 100, 0);
  const calories = sum(0);
  const edge = (pick: (...n: number[]) => number) =>
    Math.round(all.reduce((n, i) => n + kcalOf(i, i.source === "typical" ? pick(i.grams, ...i.options.map((o) => o.grams)) : i.grams), 0));

  const open = all.filter((i) => i.source === "typical");
  const asked = all.filter((i) => i.source !== "minor");
  const known = asked.filter((i) => i.source !== "typical").reduce((n, i) => n + kcalOf(i), 0);
  const total = asked.reduce((n, i) => n + kcalOf(i), 0);
  const confidence: Confidence = unmatched.length ? "incomplete" : open.length === 0 ? "confirmed" : total > 0 && known / total >= 0.5 ? "partly" : "rough";

  return { calories: Math.round(calories), protein: round1(sum(1)), carbs: round1(sum(2)), fat: round1(sum(3)), low: edge(Math.min), high: edge(Math.max), confidence };
}

export const ingredientTotals = (i: MealIngredient) => ({ grams: Math.round(i.grams * i.servings), calories: Math.round(kcalOf(i)), protein: round1((i.per100[1] * i.grams * i.servings) / 100) });
