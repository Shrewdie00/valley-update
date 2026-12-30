// Shared by Jade's server data and client display callbacks.
global.valleyJadeStateValue = (state, name) => {
  let property = state.getBlock().getStateDefinition().getProperty(name);
  return property ? String(state.getValue(property)) : "";
};

global.valleyJadeMachineStatus = (state, waiting) => {
  if (global.valleyJadeStateValue(state, "mature") === "true") return "finished";
  if (global.valleyJadeStateValue(state, "working") === "true") return "working";
  return waiting ? "waiting" : "";
};

// Old saved block data can contain numeric strings as well as NBT numbers.
global.valleyJadeStoredInt = (data, key) => {
  let value = data.contains(key, 8) ? Number(data.getString(key)) : Number(data.getInt(key));
  return Number.isFinite(value) ? Math.trunc(value) : 0;
};

global.valleyJadeMachineOutput = (machine, data, state) => {
  if (machine.id === "society:charging_rod") return "society:battery";
  let recipeId = String(data.getString("recipe"));
  if (!recipeId && !data.contains("recipe") && global.valleyLegacyMachineKeys) {
    let oldKeys = global.valleyLegacyMachineKeys.get(machine.recipes);
    if (oldKeys) recipeId = oldKeys[global.valleyJadeStoredInt(data, "type") - 1];
  }
  let recipe = machine.recipes && machine.recipes.get(recipeId);
  if (!recipe || !recipe.output || !recipe.output.length) return "";
  let first = String(recipe.output[0]);
  let stack = Item.of(first);
  if (stack.isEmpty()) return "";
  let upgraded = global.valleyJadeStateValue(state, "upgraded") === "true";
  return global.valleyAgedCheeseOutput(machine.id === "society:cheese_press" && upgraded, first, String(stack.id))
    || String(stack.id);
};

global.valleyJadeAnimalProduce = (animal, data, day, fed, hearts) => {
  const type = String(animal.type);
  const status = [];
  if (global.checkEntityTag(animal, "society:milkable_animal")) {
    status.push(global.valleyCanMilk(data, animal, day, false) ? "milk_ready" : "milk_wait");
  }
  if (type === "minecraft:sheep") {
    status.push(animal.readyForShearing() ? "wool_ready" : "wool_wait");
  }
  if (status.length) return status;

  const forage = global.husbandryForagingDefinitions.find((definition) => definition.animal === type);
  if (!forage || !forage.forages.length) return status;
  const triedToday = Number(data.getInt("ageLastDroppedSpecial")) === day;
  const canTry = !triedToday && fed && forage.forages.some((entry) => hearts >= entry.minHearts);
  status.push(canTry ? "forage_try" : "forage_wait");
  return status;
};

const valleyDewdropFertilizers = {
  weak_fertilized_farmland: "weak",
  strong_fertilized_farmland: "strong",
  hyper_fertilized_farmland: "hyper",
  hyper_fertilized_sand: "hyper",
  hydrating_farmland: "hydrating",
  deluxe_hydrating_farmland: "deluxe_hydrating",
  low_quality_fertilized_farmland: "low_quality",
  high_quality_fertilized_farmland: "high_quality",
  pristine_quality_fertilized_farmland: "pristine_quality",
  bountiful_fertilized_farmland: "bountiful",
};

const valleyOldFarmlandFertilizers = {
  fertilized_farmland_healthy: ["red"],
  fertilized_farmland_rich: ["green"],
  fertilized_farmland_stable: ["yellow"],
  fertilized_farmland_healthy_stable: ["red", "yellow"],
  fertilized_farmland_rich_stable: ["green", "yellow"],
};

global.valleyJadeFertilizer = (id, state) => {
  const [namespace, name] = id.split(":");
  if (id === "dew_drop_farmland_growth:garden_pot" && global.valleyJadeStateValue(state, "deluxe") === "true") {
    return ["item.dew_drop_farmland_growth.deluxe_hydrating_fertilizer"];
  }
  if (namespace === "dew_drop_farmland_growth" && valleyDewdropFertilizers[name]) {
    return ["item.dew_drop_farmland_growth." + valleyDewdropFertilizers[name] + "_fertilizer"];
  }
  if (namespace === "farmingforblockheads" && valleyOldFarmlandFertilizers[name]) {
    return valleyOldFarmlandFertilizers[name].map((color) => "valley.jade.soil.old_" + color);
  }
  return [];
};

global.valleyJadeFruitStage = (state, maxAge, growingFlag, fruitFlag) => {
  const age = Number(global.valleyJadeStateValue(state, "age"));
  const hasFruit = !fruitFlag || global.valleyJadeStateValue(state, fruitFlag) === "true";
  if (hasFruit && age >= maxAge) return "ready";
  if (growingFlag && !hasFruit && global.valleyJadeStateValue(state, growingFlag) !== "true") return "";
  return age + "/" + maxAge;
};
