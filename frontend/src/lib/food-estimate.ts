// Reads a meal the way people type it ("2 roti and a bowl of dal", "200g rice, 1 egg") and works
// out calories and macros from FitForge's built-in food list. Runs in the browser: instant, free.
import { FOODS, type Food, type Portions } from "@/lib/food-data";

export type EstimatedItem = {
  /** The piece of text this came from, e.g. "2 roti". */
  text: string;
  food: string;
  /** "2 roti", "200 g", "1 bowl". */
  amount: string;
  grams: number;
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  /** How the amount was described, so the app can ask about whatever was left out. */
  quantity: number;
  quantityGiven: boolean;
  unit: string | null;
  /** 0.7 for "small", 1.4 for "large", else 1. */
  size: number;
  sizeGiven: boolean;
  /** Grams in one unit, before any size word. */
  gramsEach: number;
  /** "without sugar" → ["sugar"]. */
  without: string[];
  /** How it follows the item before it: "dal with ghee", "egg omelette" (same phrase), or a new item. */
  link: "with" | "same" | "new";
};

export type Estimate = {
  items: EstimatedItem[];
  /** Parts of the text that matched no food, so the person can fill those in. */
  unmatched: string[];
  total: { calories: number; protein: number; carbs: number; fat: number };
};

const NUMBER_WORDS: Record<string, number> = {
  a: 1, an: 1, one: 1, single: 1, two: 2, couple: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10,
  half: 0.5, quarter: 0.25, ek: 1,
};

// Words for a portion, and the portion they mean.
const UNIT_WORDS: [RegExp, keyof Portions | "g" | "kg" | "ml" | "l"][] = [
  [/^(g|gm|gms|gram|grams|gr)$/, "g"],
  [/^(kg|kgs|kilo|kilos)$/, "kg"],
  [/^(ml|mls)$/, "ml"],
  [/^(l|ltr|litre|litres|liter|liters)$/, "l"],
  [/^(bowl|bowls|katori|katoris|katori's)$/, "bowl"],
  [/^(cup|cups|mug|mugs)$/, "cup"],
  [/^(plate|plates|thali)$/, "plate"],
  [/^(slice|slices)$/, "slice"],
  [/^(glass|glasses)$/, "glass"],
  [/^(tbsp|tbs|tablespoon|tablespoons)$/, "tbsp"],
  [/^(tsp|teaspoon|teaspoons|spoon|spoons|chammach)$/, "tsp"],
  [/^(scoop|scoops)$/, "scoop"],
  [/^(handful|handfuls|fistful)$/, "handful"],
  [/^(can|cans|tin|tins|bottle|bottles)$/, "can"],
  [/^(packet|packets|pack|packs|pkt)$/, "packet"],
  [/^(piece|pieces|pc|pcs|nos|no)$/, "piece"],
  [/^(serving|servings|portion|portions)$/, "serving"],
];
// Sizes when a food has no portion of that kind.
const DEFAULT_GRAMS: Partial<Record<keyof Portions, number>> = { bowl: 150, cup: 200, plate: 250, glass: 250, tbsp: 15, tsp: 5, scoop: 30, handful: 25, can: 330 };
const FILLER = new Set(["of", "the", "some", "with", "and", "x", "small", "medium", "large", "big", "full", "my", "had", "ate", "for", "in", "on"]);
const SIZE = { small: 0.7, large: 1.4, big: 1.4 } as Record<string, number>;

const WITHOUT = /\b(?:without|no|zero)\s+(sugar|oil|ghee|butter|cream|milk|cheese|peanuts?)\b/g;

const singular = (w: string) => w.replace(/(?<=[a-z]{3})(ies)$/, "y").replace(/(?<=[a-z]{3})(es|s)$/, "");
const words = (text: string) => text.toLowerCase().match(/[a-z]+|\d+(?:[./]\d+)?/g) ?? [];

// Every alias as singular words, longest first, so "paneer bhurji" wins over "paneer".
const INDEX = FOODS.flatMap((food) => food.aliases.map((alias) => ({ food, alias: words(alias).map(singular) }))).sort(
  (a, b) => b.alias.length - a.alias.length || b.alias.join(" ").length - a.alias.join(" ").length,
);

function findFood(tokens: string[]): { food: Food; start: number; length: number } | null {
  const plain = tokens.map(singular);
  for (const { food, alias } of INDEX) {
    for (let i = 0; i + alias.length <= plain.length; i += 1) {
      if (alias.every((w, j) => plain[i + j] === w)) return { food, start: i, length: alias.length };
    }
  }
  return null;
}

const parseNumber = (token: string) => {
  if (/^\d+\/\d+$/.test(token)) {
    const [a, b] = token.split("/").map(Number);
    return b ? a / b : null;
  }
  if (/^\d+(\.\d+)?$/.test(token)) return Number(token);
  return NUMBER_WORDS[token] ?? null;
};
const unitOf = (token: string) => UNIT_WORDS.find(([re]) => re.test(token))?.[1] ?? null;

const round1 = (n: number) => Math.round(n * 10) / 10;
const pretty = (n: number) => (Number.isInteger(n) ? String(n) : n === 0.5 ? "½" : n === 0.25 ? "¼" : String(round1(n)));

/** Whether a name is, in full, a food in the list ("dal tadka"), not just a phrase containing one. */
export const isKnownFood = (name: string) => {
  const plain = words(name).map(singular).join(" ");
  return INDEX.some(({ alias }) => alias.join(" ") === plain);
};

/** The food a name refers to, if the list has one. */
export const lookUpFood = (name: string): Food | null => findFood(words(name))?.food ?? null;

/** Splits foods typed with nothing between them: "dal chawal 2 roti" → "dal", "chawal", "2 roti". */
function splitFoods(tokens: string[]): string[][] {
  const spans: [number, number][] = [];
  const search = (from: number, to: number) => {
    const match = findFood(tokens.slice(from, to));
    if (!match) return;
    const start = from + match.start;
    search(from, start);
    spans.push([start, start + match.length]);
    search(start + match.length, to);
  };
  search(0, tokens.length);
  if (spans.length < 2) return [tokens];
  const trailing = tokens.slice(spans.at(-1)![1]);
  // Amounts usually come first ("2 roti"), but some people write them after ("rice 200 g dal 1 bowl").
  const after = spans[0][0] === 0 && trailing.some((t) => parseNumber(t) !== null);
  return spans.map(([start, end], i) =>
    after ? tokens.slice(start, spans[i + 1]?.[0]) : [...tokens.slice(spans[i - 1]?.[1] ?? 0, end), ...(i === spans.length - 1 ? trailing : [])],
  );
}

/** One piece of a meal ("2 roti"). */
function estimatePart(tokens: string[], without: string[]): EstimatedItem | null {
  const match = findFood(tokens);
  if (!match) return null;
  const { food } = match;
  const rest = tokens.filter((_, i) => i < match.start || i >= match.start + match.length);

  let quantity: number | null = null;
  let unit: ReturnType<typeof unitOf> = null;
  let size = 1;
  for (const token of rest) {
    const n = parseNumber(token);
    if (n !== null && quantity === null && !(token === "a" && unit)) quantity = n;
    else if (n !== null && quantity !== null && token === "half") quantity += 0.5; // "1 and a half"
    const u = unitOf(token);
    if (u && !unit) unit = u;
    if (SIZE[token]) size = SIZE[token];
  }
  const quantityGiven = quantity !== null;
  quantity ??= 1;

  let grams: number;
  let amount: string;
  let gramsEach: number;
  if (unit === "g" || unit === "ml") {
    gramsEach = 1;
    size = 1;
    grams = quantity;
    amount = `${pretty(quantity)} ${unit}`;
  } else if (unit === "kg" || unit === "l") {
    gramsEach = 1000;
    size = 1;
    grams = quantity * 1000;
    amount = `${pretty(quantity)} ${unit}`;
  } else if (unit && unit !== "serving") {
    gramsEach = food.portions[unit] ?? DEFAULT_GRAMS[unit] ?? food.portions.serving ?? 100;
    grams = quantity * gramsEach * size;
    amount = `${pretty(quantity)} ${unit}`;
  } else {
    gramsEach = food.portions.serving ?? 100;
    grams = quantity * gramsEach * size;
    amount = `${pretty(quantity)} ${food.unit}`;
  }

  const [kcal, protein, carbs, fat] = food.per100.map((v) => (v * grams) / 100);
  return {
    text: tokens.join(" "),
    food: food.name,
    amount,
    grams: Math.round(grams),
    calories: Math.round(kcal),
    protein: round1(protein),
    carbs: round1(carbs),
    fat: round1(fat),
    quantity,
    quantityGiven,
    unit,
    size,
    sizeGiven: tokens.some((t) => t in SIZE || t === "medium"),
    gramsEach,
    without,
    link: "new",
  };
}

/** Works out a whole meal. Parts are separated by commas, "and", "with", "+" or new lines. */
export function estimateMeal(text: string): Estimate {
  const parts = text
    .toLowerCase()
    .split(/,|;|\+|\n|&|\band\b(?!\s+(?:a\s+)?half)|(?=\bwith\b)/)
    .map((p) => ({ linked: /^\s*with\b/.test(p), part: p.replace(/^\s*with\b/, "").trim() }))
    .filter(({ part }) => part && !words(part).every((w) => FILLER.has(w)));
  const items: EstimatedItem[] = [];
  const unmatched: string[] = [];
  for (const { part, linked } of parts) {
    const without = [...part.matchAll(WITHOUT)].map((m) => singular(m[1]));
    // "200g" → "200 g", "2x" → "2 x".
    const tokens = words(part.replace(WITHOUT, " ").replace(/(\d)([a-z])/gi, "$1 $2"));
    if (without.length && !tokens.some((t) => !FILLER.has(t))) {
      // "tea, no sugar": it belongs to the food before it.
      items.at(-1)?.without.push(...without);
      continue;
    }
    const found = splitFoods(tokens).map((t) => estimatePart(t, [...without]));
    if (found[0]) items.push(...found.filter((i) => i !== null).map((i, n) => ({ ...i, link: n > 0 ? ("same" as const) : linked ? ("with" as const) : i.link })));
    else unmatched.push(part);
  }
  const sum = (key: "calories" | "protein" | "carbs" | "fat") => items.reduce((n, i) => n + i[key], 0);
  return {
    items,
    unmatched,
    total: { calories: Math.round(sum("calories")), protein: round1(sum("protein")), carbs: round1(sum("carbs")), fat: round1(sum("fat")) },
  };
}

/** Foods whose name starts with what's being typed, for suggestions. */
export function suggestFoods(text: string, limit = 5): string[] {
  const last = text.toLowerCase().split(/,|\band\b|\bwith\b|\+/).at(-1)?.trim().replace(/^[\d./\s]+/, "") ?? "";
  if (last.length < 2) return [];
  // Foods whose own name starts with it first, then other names people use, then any word.
  const rank = (f: (typeof FOODS)[number]) =>
    f.name.toLowerCase().startsWith(last) ? 0 : f.aliases.some((a) => a.startsWith(last)) ? 1 : f.aliases.some((a) => a.split(" ").some((w) => w.startsWith(last))) ? 2 : 3;
  return FOODS.map((f) => ({ name: f.name, r: rank(f) }))
    .filter((x) => x.r < 3)
    .sort((a, b) => a.r - b.r)
    .slice(0, limit)
    .map((x) => x.name);
}
