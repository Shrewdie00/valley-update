// Valley: what the blacksmith asks for a tool worn all the way down (docs/decisions-tools.md). Less wear costs less.
global.valleyRepairPrices = { wood: 300, stone: 300, copper: 600, iron: 1200, gold: 2000, diamond: 4000, netherite: 8000 };
global.valleyRepairBrokenTimes = 1.5; // also the price of finding a lost tool

// The blacksmith turns a tool into the next one and keeps its enchantments: id -> [[next, price, materials (one of each)]].
// The prices are those of the smithing templates that these steps used before. The top tools lead to each other, because
// a player has only one tool of each kind.
global.valleyToolUpgrades = {
  "minecraft:wooden_pickaxe": [["minecraft:stone_pickaxe", 100, ["minecraft:cobblestone"]]],
  "minecraft:stone_pickaxe": [["society:copper_pickaxe", 200, ["minecraft:copper_ingot"]]],
  "society:copper_pickaxe": [["minecraft:iron_pickaxe", 500, ["minecraft:iron_ingot"]]],
  "minecraft:iron_pickaxe": [["minecraft:golden_pickaxe", 4000, ["minecraft:gold_ingot"]]],
  "minecraft:golden_pickaxe": [["minecraft:diamond_pickaxe", 8000, ["minecraft:diamond"]]],
  "minecraft:diamond_pickaxe": [["minecraft:netherite_pickaxe", 50000, ["minecraft:netherite_ingot"]], ["aquaculture:neptunium_pickaxe", 65000, ["aquaculture:neptunium_ingot"]]],
  "minecraft:netherite_pickaxe": [["aquaculture:neptunium_pickaxe", 65000, ["aquaculture:neptunium_ingot"]]],
  "aquaculture:neptunium_pickaxe": [["minecraft:netherite_pickaxe", 50000, ["minecraft:netherite_ingot"]]],
  "minecraft:wooden_axe": [["minecraft:stone_axe", 100, ["minecraft:cobblestone"]]],
  "minecraft:stone_axe": [["society:copper_axe", 200, ["minecraft:copper_ingot"]]],
  "society:copper_axe": [["minecraft:iron_axe", 500, ["minecraft:iron_ingot"]]],
  "minecraft:iron_axe": [["minecraft:golden_axe", 4000, ["minecraft:gold_ingot"]]],
  "minecraft:golden_axe": [["minecraft:diamond_axe", 8000, ["minecraft:diamond"]]],
  "minecraft:diamond_axe": [["minecraft:netherite_axe", 50000, ["minecraft:netherite_ingot"]], ["aquaculture:neptunium_axe", 65000, ["aquaculture:neptunium_ingot"]], ["society:dragontooth_axe", 50000, ["minecraft:bone_block"]]],
  "minecraft:netherite_axe": [["aquaculture:neptunium_axe", 65000, ["aquaculture:neptunium_ingot"]]],
  "aquaculture:neptunium_axe": [["minecraft:netherite_axe", 50000, ["minecraft:netherite_ingot"]]],
  "minecraft:wooden_shovel": [["minecraft:stone_shovel", 100, ["minecraft:cobblestone"]]],
  "minecraft:stone_shovel": [["society:copper_shovel", 200, ["minecraft:copper_ingot"]]],
  "society:copper_shovel": [["minecraft:iron_shovel", 500, ["minecraft:iron_ingot"]]],
  "minecraft:iron_shovel": [["minecraft:golden_shovel", 4000, ["minecraft:gold_ingot"]]],
  "minecraft:golden_shovel": [["minecraft:diamond_shovel", 8000, ["minecraft:diamond"]]],
  "minecraft:diamond_shovel": [["minecraft:netherite_shovel", 50000, ["minecraft:netherite_ingot"]], ["aquaculture:neptunium_shovel", 65000, ["aquaculture:neptunium_ingot"]]],
  "minecraft:netherite_shovel": [["aquaculture:neptunium_shovel", 65000, ["aquaculture:neptunium_ingot"]]],
  "aquaculture:neptunium_shovel": [["minecraft:netherite_shovel", 50000, ["minecraft:netherite_ingot"]]],
  "minecraft:wooden_hoe": [["minecraft:stone_hoe", 100, ["minecraft:cobblestone"]]],
  "minecraft:stone_hoe": [["society:copper_hoe", 200, ["minecraft:copper_ingot"]]],
  "society:copper_hoe": [["minecraft:iron_hoe", 500, ["minecraft:iron_ingot"]]],
  "minecraft:iron_hoe": [["minecraft:golden_hoe", 4000, ["minecraft:gold_ingot"]]],
  "minecraft:golden_hoe": [["minecraft:diamond_hoe", 8000, ["minecraft:diamond"]]],
  "minecraft:diamond_hoe": [["minecraft:netherite_hoe", 50000, ["minecraft:netherite_ingot"]], ["aquaculture:neptunium_hoe", 65000, ["aquaculture:neptunium_ingot"]]],
  "minecraft:netherite_hoe": [["aquaculture:neptunium_hoe", 65000, ["aquaculture:neptunium_ingot"]]],
  "aquaculture:neptunium_hoe": [["minecraft:netherite_hoe", 50000, ["minecraft:netherite_ingot"]]],
  "minecraft:wooden_sword": [["minecraft:stone_sword", 100, ["minecraft:cobblestone"]]],
  "minecraft:stone_sword": [["society:copper_sword", 200, ["minecraft:copper_ingot"]]],
  "society:copper_sword": [["minecraft:iron_sword", 500, ["minecraft:iron_ingot"]]],
  "minecraft:iron_sword": [["minecraft:golden_sword", 4000, ["minecraft:gold_ingot"]]],
  "minecraft:golden_sword": [["minecraft:diamond_sword", 8000, ["minecraft:diamond"]]],
  "minecraft:diamond_sword": [["minecraft:netherite_sword", 50000, ["minecraft:netherite_ingot"]], ["aquaculture:neptunium_sword", 65000, ["aquaculture:neptunium_ingot"]]],
  "minecraft:netherite_sword": [["aquaculture:neptunium_sword", 65000, ["aquaculture:neptunium_ingot"]], ["society:galaxy_sword", 50000, ["society:prismatic_shard"]]],
  "aquaculture:neptunium_sword": [["minecraft:netherite_sword", 50000, ["minecraft:netherite_ingot"]]],
  "society:dragontooth_axe": [["minecraft:netherite_axe", 50000, ["minecraft:netherite_ingot"]]],
  "society:galaxy_sword": [["society:meowmageddon", 0, ["simplehats:nekoears", "society:prismatic_shard"]]],
  "minecraft:fishing_rod": [["aquaculture:iron_fishing_rod", 500, ["minecraft:iron_ingot"]]],
  "aquaculture:iron_fishing_rod": [["aquaculture:gold_fishing_rod", 4000, ["minecraft:gold_ingot"]]],
  "aquaculture:gold_fishing_rod": [["aquaculture:diamond_fishing_rod", 8000, ["minecraft:diamond"]]],
  "aquaculture:diamond_fishing_rod": [["aquaculture:neptunium_fishing_rod", 65000, ["aquaculture:neptunium_ingot"]]],
};

// Which material a tool is made of, for the repair price: by name, then by tag, then by the closest durability.
global.valleyTierTags = {
  netherite: ["forge:needs_netherite_tool", "forge:tiers/netherite"],
  diamond: ["minecraft:needs_diamond_tool", "forge:tiers/diamond"],
  iron: ["minecraft:needs_iron_tool", "forge:tiers/iron"],
  gold: ["forge:tiers/gold"],
  copper: ["forge:tiers/copper"],
  stone: ["minecraft:needs_stone_tool", "forge:tiers/stone"],
  wood: ["forge:tiers/wood"]
};
global.valleyTierNames = {
  netherite: ["netherite", "neptunium"], diamond: ["diamond"], iron: ["iron"],
  gold: ["gold", "golden"], copper: ["copper"], stone: ["stone"], wood: ["wood", "wooden", "leather"]
};
global.valleyTierDurability = [59, 131, 250, 1561, 2031];
global.valleyTierByDurability = ["wood", "stone", "iron", "diamond", "netherite"];
global.valleyMaterialTier = (itemId, hasTag, durability) => {
  let name = itemId.split(":").pop();
  let tiers = Object.keys(global.valleyTierNames);
  for (let i = 0; i < tiers.length; i++) {
    let tier = tiers[i];
    if (global.valleyTierNames[tier].some((prefix) => name.startsWith(prefix + "_")) || global.valleyTierTags[tier].some(hasTag)) return tier;
  }
  let closest = 0;
  let scale = global.valleyTierDurability;
  for (let i = 1; i < scale.length; i++) {
    if (Math.abs(durability - Number(scale[i])) < Math.abs(durability - Number(scale[closest]))) closest = i;
  }
  return global.valleyTierByDurability[closest];
};
