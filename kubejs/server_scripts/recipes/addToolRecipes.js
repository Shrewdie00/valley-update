console.info("[SOCIETY] addToolRecipes.js loaded");

ServerEvents.recipes((e) => {
  const armorTypes = ["helmet", "chestplate", "leggings", "boots"];

  const upgradeTool = (type, modId, armor) => {
    if (armor) {
      e.smithing(
        `${modId}:chainmail_${type}`,
        "minecraft:iron_nugget", /* Valley: was a cog coin (docs/patches.md) */
        `${modId}:leather_${type}`,
        "minecraft:chain"
      );
      e.smithing(
        `${modId}:iron_${type}`,
        "society:iron_upgrade_smithing_template",
        `${modId}:chainmail_${type}`,
        "minecraft:iron_ingot"
      );
    }
    e.smithing(
      `${modId}:gold${modId === "minecraft" ? "en" : ""}_${type}`,
      `society:gold_upgrade_smithing_template`,
      `${modId}:iron_${type}`,
      "minecraft:gold_ingot"
    );
    e.smithing(
      `${modId}:diamond_${type}`,
      `society:diamond_upgrade_smithing_template`,
      `${modId}:gold${modId === "minecraft" ? "en" : ""}_${type}`,
      "minecraft:diamond"
    );
    if (modId !== "aquaculture") {
      e.smithing(
        `${modId}:netherite_${type}`,
        "minecraft:netherite_upgrade_smithing_template",
        `${modId}:diamond_${type}`,
        "minecraft:netherite_ingot"
      );
    }
  };
  // Valley: the blacksmith upgrades pickaxes, axes, shovels, hoes, swords and fishing rods
  // (startup_scripts/valley_smith_rules.js), so their smithing recipes are gone.

  const manasteelUpgrades = (type) => {
    e.smithing(
      `botania:manasteel_${type === "pickaxe" ? "pick" : type}`,
      "society:botanical_tribute",
      `minecraft:golden_${type}`,
      "botania:manasteel_ingot"
    );
  };
  const elementiumUpgrades = (type) => {
    e.smithing(
      `botania:elementium_${type}`,
      "society:botanical_tribute",
      `botania:manasteel_${type === "pickaxe" ? "pick" : type}`,
      "botania:elementium_ingot"
    );
  };
  const runes = ["spring", "summer", "autumn", "winter"];
  const terrasteelUpgrades = (type, runeIndex) => {
    e.shaped(`botania:terrasteel_${type}`, ["crc", "mTm", "cmc"], {
      T: Item.of(`botania:manasteel_${type}`),
      m: "botania:terrasteel_ingot",
      c: "society:botanical_tribute",
      r: `botania:rune_${runes[runeIndex]}`,
    }).modifyResult((grid, result) => {
      let item = grid.find(Item.of(`botania:manasteel_${type}`));
      return result.withNBT(item.nbt);
    });
  };
  const neptuniumUpgrades = (type) => {
    e.smithing(
      `aquaculture:neptunium_${type}`,
      `society:neptunium_upgrade_smithing_template`,
      `minecraft:diamond_${type}`,
      "aquaculture:neptunium_ingot"
    );
  };
  armorTypes.forEach((type, index) => {
    upgradeTool(type, "minecraft", true);
    neptuniumUpgrades(type);
    manasteelUpgrades(type);
    elementiumUpgrades(type);
    terrasteelUpgrades(type, index);
  });
  e.smithing(
    `aquaculture:neptunium_bow`,
    `society:neptunium_upgrade_smithing_template`,
    `minecraft:bow`,
    "aquaculture:neptunium_ingot"
  );
  // Knives
  const knifeTiers = ["flint", "iron", "gold", "diamond", "netherite"];
  knifeTiers.forEach((tier, index) => {
    if (index > 0) {
      e.smithing(
        `farmersdelight:${tier === "gold" ? "golden" : tier}_knife`,
        tier === "netherite"
          ? "minecraft:netherite_upgrade_smithing_template"
          : `society:${tier}_upgrade_smithing_template`,
        `farmersdelight:${tier === "diamond" ? "golden" : knifeTiers[index - 1]}_knife`,
        `minecraft:${tier}${tier === "diamond" ? "" : "_ingot"}`
      );
    }
  });
  e.smithing(
    "constructionwand:iron_wand",
    "society:iron_upgrade_smithing_template",
    "constructionwand:stone_wand",
    "minecraft:iron_block"
  );
  e.smithing(
    "constructionwand:diamond_wand",
    "society:diamond_upgrade_smithing_template",
    "constructionwand:iron_wand",
    "minecraft:diamond_block"
  );
  e.smithing(
    "constructionwand:infinity_wand",
    "minecraft:netherite_upgrade_smithing_template",
    "constructionwand:diamond_wand",
    "minecraft:netherite_block"
  );
  // Misc
  e.smithing(
    "create:netherite_backtank",
    "minecraft:netherite_upgrade_smithing_template",
    "create:copper_backtank",
    "minecraft:netherite_ingot"
  );
  e.smithing(
    "create:netherite_diving_helmet",
    "minecraft:netherite_upgrade_smithing_template",
    "create:copper_diving_helmet",
    "minecraft:netherite_ingot"
  );
  e.smithing(
    "create:netherite_diving_boots",
    "minecraft:netherite_upgrade_smithing_template",
    "create:copper_diving_boots",
    "minecraft:netherite_ingot"
  );
  // Wool armor
  const upgradeWool = (type, mappedType) => {
    e.smithing(
      `minecraft:chainmail_${mappedType}`,
      "minecraft:iron_nugget", /* Valley: was a cog coin (docs/patches.md) */
      `sewingkit:wool_${type}`,
      "minecraft:chain"
    );
  };
  [
    { wool: "hat", upgrade: "helmet" },
    { wool: "shirt", upgrade: "chestplate" },
    { wool: "pants", upgrade: "leggings" },
    { wool: "shoes", upgrade: "boots" },
  ].forEach((entry) => {
    upgradeWool(entry.wool, entry.upgrade);
  });
  // Watering Cans
  e.smithing(
    "dew_drop_watering_cans:iron_watering_can",
    "society:iron_upgrade_smithing_template",
    "dew_drop_watering_cans:copper_watering_can",
    "minecraft:iron_ingot"
  );
  upgradeTool("watering_can", "dew_drop_watering_cans");
});
