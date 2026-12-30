// priority: -60
// Apply the same remaining item bans to machine outputs and fishing rolls.
// Runs after the machine scripts and globalRegistry.js filled the maps, before the blocks are registered.
global.valleyMachineRecipes = {
  agingCask: global.agingCaskRecipes,
  ancientCask: global.ancientCaskRecipes,
  baitMaker: global.baitMakerRecipes,
  cheesePress: global.cheesePressRecipes,
  dehydrator: global.dehydratorRecipes,
  espressoMachine: global.espressoMachineRecipes,
  deluxeWormFarm: global.deluxeWormFarmRecipes,
  crystalarium: global.crystalariumCrystals,
  fishSmoker: global.fishSmokerRecipes,
  loom: global.loomRecipes,
  mayonnaiseMachine: global.mayonnaiseMachineRecipes,
  mushroomLog: global.mushroomLogRecipes,
  oilMaker: global.oilMakerRecipes,
  pickling: global.picklingRecipes,
  preservesJar: global.preservesJarRecipes,
  recyclingMachine: global.recyclingMachineRecipes,
  seedMaker: global.seedMakerRecipes,
  tapper: global.tapperRecipes,
  wineKeg: global.wineKegRecipes,
};
// Old worlds stored the position of a recipe in these lists instead of its item ID.
global.valleyLegacyMachineKeys = new Map([
  [global.recyclingMachineRecipes, Array.from(global.recyclingMachineRecipes.keys())],
]);
global.valleyFilterMachines = (machines, removedItems) => {
  let removed = {};
  removedItems.forEach((item) => (removed[String(item)] = true));
  // Outputs look like "2x society:canvas".
  let isRemoved = (stack) => removed[String(stack).replace(/^\d+x\s*/, "")] === true;
  Object.keys(machines).forEach((name) => {
    let recipes = machines[name];
    let drop = [];
    recipes.forEach((recipe, input) => {
      let outputs = recipe.output || (recipe.pickle ? [recipe.pickle] : []);
      if (isRemoved(input) || (outputs.length > 0 && outputs.every(isRemoved))) {
        drop.push(input);
      } else if (recipe.output && outputs.some(isRemoved)) {
        recipe.output = outputs.filter((output) => !isRemoved(output));
      }
    });
    drop.forEach((input) => recipes.delete(input));
  });
};
global.valleyFilterMachines(global.valleyMachineRecipes, global.valleyRemovedItems);

global.husbandryForagingDefinitions.forEach((definition) => {
  definition.forages = definition.forages.filter((forage) => {
    if (!forage.itemPool) return !global.valleyRemovedItemsSet.has(forage.item);
    forage.itemPool = forage.itemPool.filter((item) => !global.valleyRemovedItemsSet.has(item));
    return forage.itemPool.length > 0;
  });
});
global.petGifts.forEach((definition) => {
  definition.gifts = definition.gifts.filter((item) => !global.valleyRemovedItemsSet.has(item));
});
// Fishing tables: a removed fish must leave the draw, or that catch would come up empty.
["spring", "summer", "autumn", "winter"].forEach((season) => {
  ["Ocean", "River", "Fresh"].forEach((water) => {
    let key = season + water;
    global[key] = global[key].filter((entry) => !global.valleyRemovedItems.includes(entry.fish));
  });
});
