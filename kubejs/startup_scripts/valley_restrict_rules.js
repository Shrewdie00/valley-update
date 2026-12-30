// Valley: item use requires a skill level. Loaded on both sides for checks and tooltips.

global.valleyTreeNames = { farming: "농사", husbandry: "축산", fishing: "낚시", mining: "채광" };

// Placement is limited to operators (docs/coin-inventory.md 22-1).
global.valleyAdminOnlyMachines = [
  "society_trading:auto_trader", "society:prize_machine", "tanukidecor:slot_machine", "whimsy_deco:gatcha_machine",
];

// item -> [tree, level]. Applies to placing, using and mining with the item.
global.valleyRestricted = {
  "dew_drop_farmland_growth:gold_sprinkler": ["farming", 20],
  "dew_drop_watering_cans:gold_watering_can": ["farming", 20],
  "minecraft:golden_hoe": ["farming", 20],
  "dew_drop_farmland_growth:diamond_sprinkler": ["farming", 40],
  "dew_drop_watering_cans:diamond_watering_can": ["farming", 40],
  "minecraft:diamond_hoe": ["farming", 40],
  "dew_drop_farmland_growth:netherite_sprinkler": ["farming", 60],
  "dew_drop_watering_cans:netherite_watering_can": ["farming", 60],
  "minecraft:netherite_hoe": ["farming", 60],
  "aquaculture:neptunium_hoe": ["farming", 60],
  "society:plot_deed_5": ["farming", 20],
  "society:plot_deed_7": ["farming", 40],
  "society:plot_deed_9": ["farming", 40],
  "society:auto_petter": ["husbandry", 20],
  "society:feeding_trough": ["husbandry", 20],
  "wildernature:penguin_spawn_egg": ["husbandry", 30],
  "aquaculture:iron_fishing_rod": ["fishing", 10],
  "aquaculture:gold_fishing_rod": ["fishing", 20],
  "aquaculture:diamond_fishing_rod": ["fishing", 40],
  "netherdepthsupgrade:lava_fishing_rod": ["fishing", 40],
  "aquaculture:neptunium_fishing_rod": ["fishing", 60],
  "minecraft:golden_pickaxe": ["mining", 20],
  "minecraft:diamond_pickaxe": ["mining", 40],
  "minecraft:netherite_pickaxe": ["mining", 60],
  "aquaculture:neptunium_pickaxe": ["mining", 60],
};

// Area hammers need the level of the pickaxe of the same material.
[["gold", 20], ["diamond", 40], ["netherite", 60]].forEach((tier) => {
  ["", "_impact", "_reinforced", "_reinforced_impact", "_destructor"].forEach((kind) => {
    global.valleyRestricted["justhammers:" + tier[0] + kind + "_hammer"] = ["mining", tier[1]];
  });
});

// Automation requires a level to place. Access to an already installed machine
// is governed by the plot and container protections.
global.valleyInstallationMachines = {
  farming: [
    "society:artisan_hopper", "society:mini_artisan_hopper", "society:auto_tapper",
    "society:golden_clock", "society:growth_obelisk", "society:ribbit_hut",
    "society:drum_cornucopia", "society:juice_inserter",
    "create:mechanical_mixer", "create:mechanical_press", "create:millstone",
    "create:deployer", "create:mechanical_saw", "create:mechanical_harvester",
    "create:mechanical_arm", "create:mechanical_crafter", "create:mechanical_plough",
    "create:encased_fan", "create:spout", "create:item_drain",
    "refinedstorage:controller", "refinedstorage:crafter",
  ],
  husbandry: ["society:auto_grabber"],
  fishing: ["society:auto_worm_farm", "society:fish_pond_basket", "society:fish_pond_hatchery", "society:fish_pond_manager"],
  mining: [
    "society:crystalarium", "society:iridium_clock", "create:mechanical_drill",
    "create:crushing_wheel", "create:mechanical_roller", "create_mechanical_extruder:mechanical_extruder",
  ],
};
let valleyStorageColors = [
  "white", "orange", "magenta", "yellow", "lime", "pink", "gray",
  "light_gray", "cyan", "purple", "blue", "brown", "green", "red", "black",
];
valleyStorageColors.forEach((color) => {
  global.valleyInstallationMachines.farming.push("refinedstorage:" + color + "_controller", "refinedstorage:" + color + "_crafter");
});
global.valleyInstallOnly = new Set();
Object.keys(global.valleyInstallationMachines).forEach((tree) => {
  global.valleyInstallationMachines[tree].forEach((id) => {
    global.valleyRestricted[id] = [tree, 60];
    global.valleyInstallOnly.add(id);
  });
});

// null when the item may be used, otherwise the missing [tree, level].
global.valleyRestrictionFor = (itemId, levelOf) => {
  let rule = global.valleyRestricted[String(itemId)];
  if (!rule) return null;
  return levelOf(rule[0]) >= Number(rule[1]) ? null : rule;
};

global.valleyRestrictionText = (rule) =>
  `${global.valleyTreeNames[rule[0]]} ${rule[1]}레벨이 필요해요`;
