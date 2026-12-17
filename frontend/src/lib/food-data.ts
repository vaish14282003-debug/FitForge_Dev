// FitForge's built-in food list: typical nutrition values for common foods, so logging a meal can
// fill in calories and macros by itself. Free, offline, no outside service.
//
// Values are per 100 g (or 100 ml for drinks): rounded, typical figures for a home or restaurant
// preparation. They are estimates, not looked up record by record. Dishes with a recipe in
// meal-recipes.ts are worked out from their ingredients instead, which do cite USDA records.

/** Grams (or ml) in one of each portion word, for this food. `serving` is "one" with no unit. */
export type Portions = Partial<Record<"serving" | "piece" | "bowl" | "cup" | "plate" | "slice" | "glass" | "tbsp" | "tsp" | "scoop" | "handful" | "can" | "packet", number>>;

export type Food = {
  name: string;
  /** Lower-case names people type for it, most specific first. The name itself is always included. */
  aliases: string[];
  /** kcal, protein g, carbs g, fat g per 100 g. */
  per100: [number, number, number, number];
  portions: Portions;
  /** How one serving is described: "roti", "bowl", "glass"… */
  unit: string;
};

const food = (name: string, aliases: string[], per100: Food["per100"], unit: string, portions: Portions): Food => ({
  name,
  aliases: [name.toLowerCase(), ...aliases],
  per100,
  unit,
  portions,
});

export const FOODS: Food[] = [
  // Breads
  food("Roti", ["chapati", "chapatti", "phulka", "fulka", "wheat roti"], [300, 8, 46, 9], "roti", { serving: 40, piece: 40 }),
  food("Paratha", ["plain paratha", "parantha"], [326, 6.4, 45, 13], "paratha", { serving: 80, piece: 80 }),
  food("Aloo paratha", ["aloo parantha", "potato paratha"], [260, 5, 35, 11], "paratha", { serving: 120, piece: 120 }),
  food("Naan", ["butter naan", "nan"], [291, 9.6, 50, 5.7], "naan", { serving: 90, piece: 90 }),
  food("Puri", ["poori"], [380, 7, 44, 19], "puri", { serving: 25, piece: 25 }),
  food("Thepla", [], [260, 7, 35, 10], "thepla", { serving: 50, piece: 50 }),
  food("White bread", ["bread", "bread slice"], [265, 9, 49, 3.2], "slice", { serving: 25, slice: 25, piece: 25 }),
  food("Brown bread", ["whole wheat bread", "wheat bread", "multigrain bread"], [247, 13, 41, 3.4], "slice", { serving: 28, slice: 28, piece: 28 }),
  food("Pav", ["pao", "bun"], [270, 8, 50, 4], "pav", { serving: 40, piece: 40 }),

  // Rice and grains
  food("Rice", ["white rice", "steamed rice", "plain rice", "chawal", "boiled rice"], [130, 2.7, 28, 0.3], "bowl", { serving: 150, bowl: 150, cup: 160, plate: 250 }),
  food("Brown rice", [], [123, 2.7, 25.6, 1], "bowl", { serving: 150, bowl: 150, cup: 160, plate: 250 }),
  food("Jeera rice", [], [150, 3, 28, 3], "bowl", { serving: 150, bowl: 150, plate: 250 }),
  food("Veg pulao", ["pulao", "pulav", "veg pulav"], [150, 3.5, 25, 4], "bowl", { serving: 200, bowl: 200, plate: 300 }),
  food("Chicken biryani", ["biryani", "biriyani"], [170, 9, 20, 6], "plate", { serving: 300, plate: 300, bowl: 200 }),
  food("Veg biryani", [], [150, 3.5, 22, 5], "plate", { serving: 300, plate: 300, bowl: 200 }),
  food("Mutton biryani", [], [190, 9, 20, 8], "plate", { serving: 300, plate: 300, bowl: 200 }),
  food("Khichdi", ["khichri"], [120, 4, 20, 2.5], "bowl", { serving: 200, bowl: 200, plate: 300 }),
  food("Curd rice", ["dahi chawal", "thayir sadam"], [120, 3, 18, 4], "bowl", { serving: 200, bowl: 200 }),
  food("Lemon rice", [], [170, 3, 28, 5], "bowl", { serving: 200, bowl: 200 }),
  food("Fried rice", ["veg fried rice", "egg fried rice"], [165, 4, 26, 5], "plate", { serving: 250, plate: 250, bowl: 200 }),
  food("Poha", [], [165, 3.5, 28, 4.5], "plate", { serving: 150, plate: 150, bowl: 150 }),
  food("Upma", [], [160, 4, 24, 5.5], "bowl", { serving: 180, bowl: 180, plate: 200 }),
  food("Oats", ["rolled oats", "oat"], [389, 17, 66, 7], "bowl (dry)", { serving: 40, bowl: 40, cup: 80, tbsp: 8 }),
  food("Oatmeal", ["porridge", "oats porridge", "daliya", "dalia"], [71, 2.5, 12, 1.5], "bowl", { serving: 250, bowl: 250 }),
  food("Cornflakes", ["corn flakes"], [357, 7.5, 84, 0.4], "bowl", { serving: 30, bowl: 30, cup: 30 }),
  food("Muesli", [], [370, 10, 66, 6], "bowl", { serving: 50, bowl: 50, cup: 85 }),
  food("Granola", [], [471, 10, 64, 20], "bowl", { serving: 50, bowl: 50, cup: 120 }),
  food("Pasta", ["boiled pasta", "spaghetti", "macaroni"], [158, 5.8, 31, 0.9], "plate", { serving: 200, plate: 200, bowl: 150, cup: 140 }),
  food("Pasta in sauce", ["white sauce pasta", "red sauce pasta", "penne pasta", "alfredo pasta"], [150, 5, 22, 5], "plate", { serving: 250, plate: 250, bowl: 200 }),
  food("Hakka noodles", ["noodles", "chowmein", "chow mein"], [170, 4, 25, 6], "plate", { serving: 250, plate: 250, bowl: 200 }),
  food("Instant noodles", ["maggi", "maggie", "ramen"], [440, 9, 60, 17], "packet", { serving: 70, packet: 70 }),

  // South Indian
  food("Idli", ["idly"], [130, 4, 27, 0.5], "idli", { serving: 40, piece: 40 }),
  food("Dosa", ["plain dosa", "dosai"], [168, 3.9, 29, 3.7], "dosa", { serving: 80, piece: 80 }),
  food("Masala dosa", [], [165, 3.5, 25, 6], "dosa", { serving: 150, piece: 150 }),
  food("Uttapam", ["uthappam", "rava dosa"], [160, 4, 24, 5], "piece", { serving: 120, piece: 120 }),
  food("Medu vada", ["vada", "vadai"], [290, 9, 28, 16], "vada", { serving: 40, piece: 40 }),
  food("Sambar", ["sambhar"], [65, 3, 9, 2], "bowl", { serving: 150, bowl: 150, cup: 200 }),
  food("Coconut chutney", ["chutney"], [200, 3, 8, 18], "tbsp", { serving: 30, tbsp: 15, bowl: 60 }),
  food("Pongal", ["ven pongal"], [150, 4, 20, 6], "bowl", { serving: 200, bowl: 200 }),

  // Dals, curries and sabzi
  food("Dal", ["dal tadka", "dal fry", "daal", "lentils", "toor dal", "moong dal", "masoor dal"], [110, 6, 14, 3.5], "bowl", { serving: 150, bowl: 150, cup: 200 }),
  food("Dal makhani", [], [140, 6, 14, 7], "bowl", { serving: 150, bowl: 150 }),
  food("Rajma", ["rajma curry", "kidney bean curry"], [125, 6, 16, 4], "bowl", { serving: 150, bowl: 150 }),
  food("Chole", ["chana masala", "chickpea curry", "chhole"], [150, 7, 19, 5], "bowl", { serving: 150, bowl: 150 }),
  food("Kadhi", ["kadhi pakora"], [90, 3, 8, 5], "bowl", { serving: 200, bowl: 200 }),
  food("Paneer", ["cottage cheese"], [265, 18, 1.2, 21], "100 g", { serving: 100, piece: 25, cup: 130, bowl: 100 }),
  food("Paneer bhurji", [], [220, 13, 6, 16], "bowl", { serving: 150, bowl: 150, plate: 200 }),
  food("Paneer butter masala", ["paneer makhani", "shahi paneer", "kadai paneer", "paneer curry"], [210, 8, 8, 16], "bowl", { serving: 150, bowl: 150 }),
  food("Palak paneer", [], [150, 7, 6, 11], "bowl", { serving: 150, bowl: 150 }),
  food("Paneer tikka", [], [240, 15, 5, 18], "plate", { serving: 150, plate: 150, piece: 25 }),
  food("Aloo sabzi", ["potato sabzi", "aloo curry", "potato curry", "aloo"], [110, 2, 15, 5], "bowl", { serving: 150, bowl: 150 }),
  food("Mixed veg", ["mix veg", "sabzi", "sabji", "vegetable curry", "veg curry"], [90, 2.5, 10, 4.5], "bowl", { serving: 150, bowl: 150 }),
  food("Bhindi sabzi", ["bhindi", "okra", "bhindi masala"], [90, 2, 9, 5.5], "bowl", { serving: 120, bowl: 120 }),
  food("Aloo gobi", ["gobi sabzi", "cauliflower curry"], [95, 2.5, 11, 5], "bowl", { serving: 150, bowl: 150 }),
  food("Baingan bharta", ["baingan", "brinjal curry"], [90, 2, 8, 6], "bowl", { serving: 150, bowl: 150 }),

  // Eggs, meat and fish
  food("Egg", ["boiled egg", "eggs", "anda", "poached egg"], [155, 12.6, 1.1, 10.6], "egg", { serving: 50, piece: 50 }),
  food("Egg white", ["egg whites"], [52, 11, 0.7, 0.2], "egg white", { serving: 33, piece: 33 }),
  food("Omelette", ["omelet", "masala omelette"], [155, 11, 1.5, 12], "omelette", { serving: 120, piece: 120 }),
  food("Egg bhurji", ["scrambled eggs", "scrambled egg"], [180, 11, 3, 14], "bowl", { serving: 120, bowl: 120, plate: 150 }),
  food("Egg curry", [], [140, 8, 5, 10], "bowl", { serving: 200, bowl: 200 }),
  food("Chicken breast", ["grilled chicken", "boiled chicken", "chicken"], [165, 31, 0, 3.6], "100 g", { serving: 100, piece: 120 }),
  food("Chicken curry", ["chicken gravy", "chicken masala"], [140, 14, 4, 8], "bowl", { serving: 200, bowl: 200 }),
  food("Butter chicken", ["chicken makhani"], [180, 13, 6, 12], "bowl", { serving: 200, bowl: 200 }),
  food("Tandoori chicken", [], [150, 25, 2, 5], "piece", { serving: 120, piece: 120, plate: 250 }),
  food("Chicken tikka", [], [150, 25, 3, 5], "plate", { serving: 150, plate: 150, piece: 30 }),
  food("Seekh kebab", ["kebab", "kabab"], [220, 17, 4, 15], "piece", { serving: 50, piece: 50 }),
  food("Mutton curry", ["mutton", "lamb curry", "goat curry"], [190, 15, 4, 13], "bowl", { serving: 200, bowl: 200 }),
  food("Fish curry", [], [130, 14, 4, 6], "bowl", { serving: 200, bowl: 200 }),
  food("Fried fish", ["fish fry", "fish"], [220, 20, 8, 12], "piece", { serving: 100, piece: 100 }),
  food("Salmon", [], [206, 22, 0, 12], "fillet", { serving: 150, piece: 150 }),
  food("Tuna", ["canned tuna"], [116, 26, 0, 1], "100 g", { serving: 100, can: 140 }),
  food("Tofu", [], [76, 8, 1.9, 4.8], "100 g", { serving: 100, piece: 100 }),
  food("Soya chunks", ["soya", "soy chunks", "nutrela"], [345, 52, 33, 0.5], "serving (dry)", { serving: 30, bowl: 50, handful: 30 }),

  // Dairy
  food("Milk", ["whole milk", "full cream milk", "toned milk", "doodh"], [61, 3.2, 4.8, 3.3], "glass", { serving: 250, glass: 250, cup: 240 }),
  food("Skimmed milk", ["skim milk", "low fat milk", "double toned milk"], [34, 3.4, 5, 0.1], "glass", { serving: 250, glass: 250, cup: 240 }),
  food("Curd", ["dahi", "yogurt", "yoghurt", "plain yogurt"], [61, 3.5, 4.7, 3.3], "bowl", { serving: 150, bowl: 150, cup: 200 }),
  food("Greek yogurt", ["hung curd"], [73, 10, 4, 2], "cup", { serving: 170, cup: 170, bowl: 150 }),
  food("Raita", [], [70, 3, 5, 4], "bowl", { serving: 100, bowl: 100 }),
  food("Cheese", ["cheese slice", "cheddar"], [403, 25, 1.3, 33], "slice", { serving: 20, slice: 20 }),
  food("Butter", [], [717, 0.9, 0.1, 81], "tsp", { serving: 5, tsp: 5, tbsp: 14 }),
  food("Ghee", [], [900, 0, 0, 100], "tsp", { serving: 5, tsp: 5, tbsp: 14 }),
  food("Whey protein", ["whey", "protein shake", "protein powder"], [400, 80, 8, 6], "scoop", { serving: 30, scoop: 30 }),

  // Drinks
  food("Tea", ["chai", "milk tea", "masala chai"], [40, 1, 6, 1.2], "cup", { serving: 150, cup: 150, glass: 200 }),
  food("Coffee", ["milk coffee", "filter coffee", "latte", "cappuccino"], [45, 1.2, 6.5, 1.5], "cup", { serving: 150, cup: 150, glass: 250 }),
  food("Black coffee", ["americano", "espresso"], [2, 0.3, 0, 0], "cup", { serving: 240, cup: 240 }),
  food("Lassi", ["sweet lassi"], [100, 3, 15, 3], "glass", { serving: 250, glass: 250 }),
  food("Buttermilk", ["chaas", "chhach", "mattha"], [20, 1.2, 2, 0.8], "glass", { serving: 250, glass: 250 }),
  food("Orange juice", ["juice", "fruit juice"], [45, 0.7, 10.4, 0.2], "glass", { serving: 250, glass: 250 }),
  food("Coconut water", ["nariyal pani"], [19, 0.7, 3.7, 0.2], "glass", { serving: 250, glass: 250 }),
  food("Soft drink", ["cola", "coke", "pepsi", "soda"], [42, 0, 10.6, 0], "can", { serving: 330, can: 330, glass: 250 }),
  food("Banana shake", ["banana milkshake", "milkshake", "shake"], [90, 3, 15, 2.5], "glass", { serving: 300, glass: 300 }),
  food("Beer", [], [43, 0.5, 3.6, 0], "bottle", { serving: 330, glass: 330, can: 330 }),

  // Fruit
  food("Banana", ["kela"], [89, 1.1, 22.8, 0.3], "banana", { serving: 118, piece: 118 }),
  food("Apple", ["seb"], [52, 0.3, 13.8, 0.2], "apple", { serving: 180, piece: 180 }),
  food("Orange", ["santra"], [47, 0.9, 11.8, 0.1], "orange", { serving: 130, piece: 130 }),
  food("Mango", ["aam"], [60, 0.8, 15, 0.4], "mango", { serving: 200, piece: 200, bowl: 150 }),
  food("Papaya", [], [43, 0.5, 11, 0.3], "bowl", { serving: 150, bowl: 150, cup: 145 }),
  food("Grapes", ["angoor"], [69, 0.7, 18, 0.2], "cup", { serving: 150, cup: 150, bowl: 150 }),
  food("Watermelon", ["tarbooz"], [30, 0.6, 7.6, 0.2], "bowl", { serving: 150, bowl: 150, cup: 150 }),
  food("Pomegranate", ["anar"], [83, 1.7, 18.7, 1.2], "cup", { serving: 90, cup: 90, bowl: 150 }),
  food("Guava", ["amrud"], [68, 2.6, 14.3, 1], "guava", { serving: 100, piece: 100 }),
  food("Dates", ["date", "khajur"], [282, 2.5, 75, 0.4], "date", { serving: 10, piece: 10, handful: 40 }),
  food("Avocado", [], [160, 2, 8.5, 14.7], "avocado", { serving: 150, piece: 150 }),
  food("Fruit salad", ["fruit bowl", "fruits", "fruit"], [55, 0.8, 14, 0.2], "bowl", { serving: 200, bowl: 200, cup: 150 }),

  // Vegetables, pulses and salads
  food("Salad", ["green salad", "veg salad", "cucumber", "kheera"], [20, 1.2, 3.5, 0.2], "bowl", { serving: 100, bowl: 100, plate: 150 }),
  food("Sprouts", ["moong sprouts", "sprout salad"], [30, 3, 4.5, 0.2], "bowl", { serving: 100, bowl: 100, cup: 100 }),
  food("Boiled chickpeas", ["chickpeas", "chana", "kabuli chana"], [164, 8.9, 27.4, 2.6], "bowl", { serving: 150, bowl: 150, cup: 160 }),
  food("Boiled potato", ["potato"], [87, 1.9, 20, 0.1], "potato", { serving: 150, piece: 150 }),
  food("Sweet potato", ["shakarkandi"], [76, 1.4, 17.7, 0.1], "sweet potato", { serving: 150, piece: 150 }),
  food("Sweet corn", ["corn", "bhutta"], [96, 3.4, 21, 1.5], "cup", { serving: 150, cup: 150, piece: 100 }),

  // Nuts and spreads
  food("Almonds", ["badam", "almond"], [579, 21, 22, 50], "handful", { serving: 25, handful: 25, piece: 1.2 }),
  food("Peanuts", ["groundnuts", "moongfali", "peanut"], [567, 26, 16, 49], "handful", { serving: 30, handful: 30 }),
  food("Cashews", ["kaju", "cashew"], [553, 18, 30, 44], "handful", { serving: 25, handful: 25, piece: 1.6 }),
  food("Walnuts", ["akhrot", "walnut"], [654, 15, 14, 65], "handful", { serving: 25, handful: 25, piece: 4 }),
  food("Makhana", ["fox nuts", "lotus seeds"], [347, 9.7, 77, 0.1], "bowl", { serving: 25, bowl: 25, cup: 15 }),
  food("Peanut butter", [], [588, 25, 20, 50], "tbsp", { serving: 16, tbsp: 16, tsp: 5 }),
  food("Honey", ["shahad"], [304, 0.3, 82, 0], "tsp", { serving: 7, tsp: 7, tbsp: 21 }),
  food("Jam", [], [278, 0.4, 69, 0.1], "tbsp", { serving: 20, tbsp: 20, tsp: 7 }),
  food("Sugar", ["chini"], [387, 0, 100, 0], "tsp", { serving: 4, tsp: 4, tbsp: 12 }),
  food("Oil", ["cooking oil", "olive oil"], [884, 0, 0, 100], "tsp", { serving: 5, tsp: 5, tbsp: 14 }),

  // Snacks and street food
  food("Samosa", [], [300, 5, 32, 17], "samosa", { serving: 80, piece: 80 }),
  food("Pakora", ["pakoda", "bhajiya", "bhaji"], [320, 7, 30, 19], "piece", { serving: 20, piece: 20, plate: 120 }),
  food("Kachori", [], [410, 7, 40, 25], "kachori", { serving: 60, piece: 60 }),
  food("Dhokla", ["khaman"], [160, 6, 25, 4], "piece", { serving: 30, piece: 30, plate: 150 }),
  food("Vada pav", ["vadapav"], [220, 5, 30, 9], "vada pav", { serving: 130, piece: 130 }),
  food("Pav bhaji", [], [160, 4, 22, 6], "plate", { serving: 300, plate: 300 }),
  food("Bhel puri", ["bhel"], [190, 5, 30, 6], "plate", { serving: 150, plate: 150, bowl: 150 }),
  food("Pani puri", ["golgappa", "gol gappa", "puchka"], [170, 3, 25, 6], "piece", { serving: 20, piece: 20, plate: 120 }),
  food("Veg momos", ["momos", "momo", "dumplings"], [160, 5, 25, 4], "momo", { serving: 25, piece: 25, plate: 150 }),
  food("Chicken momos", ["chicken momo"], [180, 9, 20, 7], "momo", { serving: 25, piece: 25, plate: 150 }),
  food("Kathi roll", ["frankie", "roll", "wrap"], [230, 8, 30, 9], "roll", { serving: 200, piece: 200 }),
  food("Chicken shawarma", ["shawarma", "chicken roll"], [220, 13, 22, 9], "roll", { serving: 250, piece: 250 }),
  food("Veg sandwich", ["sandwich", "grilled sandwich"], [220, 7, 30, 8], "sandwich", { serving: 150, piece: 150 }),
  food("Chicken sandwich", [], [240, 13, 26, 9], "sandwich", { serving: 150, piece: 150 }),
  food("Veg burger", ["burger"], [230, 8, 30, 9], "burger", { serving: 180, piece: 180 }),
  food("Chicken burger", [], [250, 13, 25, 11], "burger", { serving: 200, piece: 200 }),
  food("Pizza", ["cheese pizza", "margherita", "pizza slice"], [266, 11, 33, 10], "slice", { serving: 107, slice: 107, piece: 107 }),
  food("French fries", ["fries", "chips fries"], [312, 3.4, 41, 15], "serving", { serving: 117, plate: 117, packet: 117 }),
  food("Potato chips", ["chips", "crisps", "lays"], [536, 7, 53, 35], "packet", { serving: 30, packet: 30, handful: 20 }),
  food("Biscuits", ["biscuit", "marie", "marie biscuit", "rusk"], [440, 7, 76, 11], "biscuit", { serving: 7, piece: 7, packet: 70 }),
  food("Cookies", ["cookie"], [480, 5, 65, 22], "cookie", { serving: 15, piece: 15 }),
  food("Protein bar", [], [333, 33, 37, 12], "bar", { serving: 60, piece: 60 }),

  // Sweets
  food("Gulab jamun", [], [350, 4, 50, 15], "piece", { serving: 40, piece: 40 }),
  food("Rasgulla", ["rasagola", "rosogolla"], [186, 4, 40, 1.7], "piece", { serving: 50, piece: 50 }),
  food("Jalebi", [], [400, 3, 60, 17], "piece", { serving: 30, piece: 30, plate: 100 }),
  food("Kheer", ["payasam", "rice pudding"], [150, 4, 22, 5], "bowl", { serving: 150, bowl: 150 }),
  food("Ladoo", ["laddu", "laddoo", "besan ladoo"], [450, 8, 55, 22], "ladoo", { serving: 40, piece: 40 }),
  food("Ice cream", ["icecream"], [207, 3.5, 24, 11], "scoop", { serving: 66, scoop: 66, cup: 130 }),
  food("Chocolate", ["milk chocolate", "dairy milk"], [535, 7.6, 59, 30], "bar", { serving: 40, piece: 10, packet: 40 }),
  food("Dark chocolate", [], [598, 7.8, 46, 43], "square", { serving: 10, piece: 10 }),
  food("Cake", ["pastry"], [370, 5, 50, 17], "slice", { serving: 80, slice: 80, piece: 80 }),
];
