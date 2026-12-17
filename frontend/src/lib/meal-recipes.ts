// What common dishes are made of, so FitForge can ask about the parts that change the numbers most
// (how much paneer, how much oil) instead of guessing one value for the whole dish.

export type Macros100 = [kcal: number, protein: number, carbs: number, fat: number];

/**
 * Ingredient values per 100 g, raw unless the name says otherwise. `usda` holds the USDA FoodData
 * Central record(s) (SR Legacy, https://fdc.nal.usda.gov, public domain) the values were read from;
 * more than one means an equal mix.
 *
 * Paneer has no `usda`: the USDA survey entry lists 22 g carbs per 100 g, which doesn't describe
 * Indian paneer, so it uses the same typical value as the food list. To be checked against the
 * Indian Food Composition Tables (ICMR-NIN).
 */
export const INGREDIENTS = {
  Paneer: { per100: [265, 18, 1.2, 21] },
  "Onion, tomato and spices": { per100: [29, 1, 6.6, 0.2], usda: [170000, 170457] },
  "Mixed vegetables": { per100: [49.3, 2.8, 9.7, 0.3], usda: [170419, 170393, 169986] }, // peas, carrot, cauliflower
  "Cooking oil": { per100: [884, 0, 0, 100], usda: [172336] },
  Ghee: { per100: [900, 0, 0, 100], usda: [171314] },
  Butter: { per100: [717, 0.8, 0.1, 81.1], usda: [173410] },
  Cream: { per100: [195, 3, 3.7, 19.1], usda: [170857] },
  Sugar: { per100: [387, 0, 100, 0], usda: [169655] },
  Egg: { per100: [143, 12.6, 0.7, 9.5], usda: [171287] },
  Chicken: { per100: [119, 21.4, 0, 3.1], usda: [171052] }, // raw, without skin or bone
  Mutton: { per100: [201, 18.8, 0, 13.4], usda: [172560] }, // raw lamb leg, lean and fat
  Fish: { per100: [127, 17.8, 0, 5.6], usda: [171952] }, // raw carp, like rohu and katla
  "Lentils (dry)": { per100: [352, 24.6, 63.4, 1.1], usda: [172420] },
  "Kidney beans (boiled)": { per100: [127, 8.7, 22.8, 0.5], usda: [173740] },
  "Chickpeas (boiled)": { per100: [164, 8.9, 27.4, 2.6], usda: [173757] },
  Potato: { per100: [86, 1.7, 20, 0.1], usda: [170440] },
  Spinach: { per100: [23, 2.9, 3.6, 0.4], usda: [168462] },
  Okra: { per100: [33, 1.9, 7.5, 0.2], usda: [169260] },
  Cauliflower: { per100: [25, 1.9, 5, 0.3], usda: [169986] },
  Aubergine: { per100: [25, 1, 5.9, 0.2], usda: [169228] },
  "Cooked rice": { per100: [130, 2.7, 28.2, 0.3], usda: [169757] },
  "Poha (dry)": { per100: [365, 7.1, 80, 0.7], usda: [169756] }, // as raw white rice, which it's pressed from
  "Semolina (dry)": { per100: [360, 12.7, 72.8, 1.1], usda: [168933] },
  "Oats (dry)": { per100: [379, 13.2, 67.7, 6.5], usda: [173904] },
  "Wheat flour": { per100: [340, 13.2, 72, 2.5], usda: [168893] },
  Bread: { per100: [266, 8.8, 49.4, 3.3], usda: [174924] },
  Milk: { per100: [61, 3.1, 4.8, 3.2], usda: [171265] },
  Curd: { per100: [61, 3.5, 4.7, 3.2], usda: [171284] },
  Cheese: { per100: [403, 22.9, 3.4, 33.3], usda: [173414] },
  Banana: { per100: [89, 1.1, 22.8, 0.3], usda: [173944] },
  Peanuts: { per100: [567, 25.8, 16.1, 49.2], usda: [172430] },
} satisfies Record<string, { per100: Macros100; usda?: number[] }>;

export type IngredientName = keyof typeof INGREDIENTS;
export type PortionOption = { label: string; grams: number };

/** One ingredient of one serving. `options` are the portions to ask about; without them it's a minor part nobody needs to answer for. */
export type RecipePart = { ingredient: IngredientName; grams: number; options?: PortionOption[] };

const grams = (ingredient: IngredientName, usual: number, choices: number[], unit = "g"): RecipePart => ({
  ingredient,
  grams: usual,
  options: choices.map((g) => ({ label: `${g} ${unit}`, grams: g })),
});
const minor = (ingredient: IngredientName, g: number): RecipePart => ({ ingredient, grams: g });
const counted = (ingredient: IngredientName, each: number, usual: number, choices: number[], one: string, many: string): RecipePart => ({
  ingredient,
  grams: each * usual,
  options: choices.map((n) => ({ label: `${n} ${n === 1 ? one : many}`, grams: each * n })),
});

const NONE = { label: "None", grams: 0 };
const SPOONS = [NONE, { label: "1 tsp", grams: 5 }, { label: "2 tsp", grams: 10 }, { label: "1 tbsp", grams: 14 }];
const oil = (usual: 5 | 10 | 14, ingredient: IngredientName = "Cooking oil"): RecipePart => ({ ingredient, grams: usual, options: SPOONS });
const sugar = (usual: 0 | 4 | 8): RecipePart => ({
  ingredient: "Sugar",
  grams: usual,
  options: [NONE, { label: "1 tsp", grams: 4 }, { label: "2 tsp", grams: 8 }, { label: "1 tbsp", grams: 12 }],
});
const cream = (usual: 0 | 15): RecipePart => ({
  ingredient: "Cream",
  grams: usual,
  options: [NONE, { label: "1 tbsp", grams: 15 }, { label: "2 tbsp", grams: 30 }],
});
const eggs = (usual: number) => counted("Egg", 50, usual, [1, 2, 3, 4], "egg", "eggs");
const masala = (g: number) => minor("Onion, tomato and spices", g);

/** Recipes for one serving (one bowl, plate, cup, paratha…) of dishes in the food list, by name. */
export const RECIPES: Record<string, RecipePart[]> = {
  // Paneer and eggs
  "Paneer bhurji": [grams("Paneer", 100, [50, 100, 150]), masala(80), oil(10)],
  "Paneer butter masala": [grams("Paneer", 75, [50, 75, 100]), masala(60), oil(10, "Butter"), cream(15)],
  "Palak paneer": [grams("Paneer", 50, [50, 75, 100]), minor("Spinach", 100), masala(30), oil(10)],
  "Paneer tikka": [grams("Paneer", 100, [50, 100, 150]), minor("Curd", 30), masala(50), oil(5)],
  "Egg bhurji": [eggs(2), masala(50), oil(5)],
  Omelette: [eggs(2), masala(20), oil(5)],
  "Egg curry": [eggs(2), masala(100), oil(10)],

  // Meat and fish
  "Chicken curry": [grams("Chicken", 150, [100, 150, 200]), masala(100), oil(10)],
  "Butter chicken": [grams("Chicken", 150, [100, 150, 200]), masala(80), oil(10, "Butter"), cream(15)],
  "Mutton curry": [grams("Mutton", 150, [100, 150, 200]), masala(100), oil(10)],
  "Fish curry": [grams("Fish", 100, [100, 150, 200]), masala(100), oil(10)],

  // Dals and beans
  Dal: [grams("Lentils (dry)", 30, [20, 30, 45]), masala(40), oil(5)],
  "Dal makhani": [grams("Lentils (dry)", 30, [20, 30, 45]), masala(40), oil(5, "Butter"), cream(15)],
  Rajma: [grams("Kidney beans (boiled)", 75, [50, 75, 125]), masala(60), oil(10)],
  Chole: [grams("Chickpeas (boiled)", 75, [50, 75, 125]), masala(60), oil(10)],

  // Vegetables
  "Aloo sabzi": [grams("Potato", 100, [75, 100, 150]), masala(40), oil(10)],
  "Mixed veg": [grams("Mixed vegetables", 120, [80, 120, 180]), oil(10)],
  "Bhindi sabzi": [grams("Okra", 100, [75, 100, 150]), masala(30), oil(10)],
  "Aloo gobi": [grams("Potato", 60, [40, 60, 100]), minor("Cauliflower", 80), oil(10)],
  "Baingan bharta": [minor("Aubergine", 120), masala(60), oil(10)],

  // Rice and grains
  Poha: [grams("Poha (dry)", 45, [30, 45, 60]), masala(40), oil(10), { ingredient: "Peanuts", grams: 0, options: [NONE, { label: "1 tbsp", grams: 9 }, { label: "2 tbsp", grams: 18 }] }],
  Upma: [grams("Semolina (dry)", 50, [40, 50, 70]), masala(40), oil(10)],
  "Jeera rice": [grams("Cooked rice", 150, [100, 150, 200]), oil(5, "Ghee")],
  "Fried rice": [grams("Cooked rice", 200, [150, 200, 250]), minor("Mixed vegetables", 50), oil(14)],
  "Veg pulao": [grams("Cooked rice", 150, [100, 150, 200]), minor("Mixed vegetables", 50), oil(10)],
  "Chicken biryani": [grams("Cooked rice", 200, [150, 200, 300]), grams("Chicken", 100, [75, 100, 150]), masala(30), oil(14)],
  Oatmeal: [grams("Oats (dry)", 30, [30, 40, 60]), { ...grams("Milk", 100, [0, 100, 200], "ml"), options: [NONE, { label: "100 ml", grams: 100 }, { label: "200 ml", grams: 200 }] }],

  // Breads and sandwiches
  Paratha: [grams("Wheat flour", 45, [35, 45, 60]), oil(10)],
  "Aloo paratha": [grams("Wheat flour", 45, [35, 45, 60]), minor("Potato", 60), oil(10)],
  "Veg sandwich": [
    counted("Bread", 25, 2, [2, 3, 4], "slice", "slices"),
    minor("Onion, tomato and spices", 60),
    oil(10, "Butter"),
    { ingredient: "Cheese", grams: 20, options: [NONE, { label: "1 slice", grams: 20 }, { label: "2 slices", grams: 40 }] },
  ],

  // Drinks
  Tea: [grams("Milk", 75, [50, 75, 100], "ml"), sugar(4)],
  Coffee: [grams("Milk", 75, [50, 75, 150], "ml"), sugar(4)],
  Lassi: [grams("Curd", 200, [150, 200, 250]), { ingredient: "Sugar", grams: 24, options: [NONE, { label: "1 tbsp", grams: 12 }, { label: "2 tbsp", grams: 24 }] }],
  "Banana shake": [grams("Milk", 200, [150, 200, 250], "ml"), counted("Banana", 118, 1, [1, 2], "banana", "bananas"), sugar(8)],
};
