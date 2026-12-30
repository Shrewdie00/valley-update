// Valley: prices and player sell bonuses shared by NPC sales and market previews.
const calculateQualityValue = (number, quality, doubled) => {
  let value;
  if (quality) {
    if (quality == 1.0) value = Math.round(number * (doubled ? 1.5 : 1.25));
    if (quality == 2.0) value = Math.round(number * (doubled ? 2 : 1.5));
    if (quality == 3.0) value = Math.round(number * (doubled ? 3 : 2));
  } else {
    value = number;
  }
  return value;
};
global.getAttributeMultiplier = (attributes, multiplier) => {
  return (
    Number(
      attributes.filter((obj) => {
        return obj.Name === multiplier;
      })[0]?.Base
    ) || 1
  );
};

// Cash-only offers removed in the 12-24 blacksmith and 12-25 shop changes. Keep their old resale caps
// so taking them out of the buy list does not change what players are paid.
global.valleyFormerBlacksmithCaps = {
  "minecraft:coal": 15,
  "minecraft:copper_ingot": 15,
  "minecraft:iron_ingot": 65,
  "create:zinc_ingot": 130,
  "minecraft:gold_ingot": 250,
  "minecraft:redstone": 15,
  "society:elytra_wing": 260000,
  "society:tanuki_catalog": 100000,
  "society:modern_catalog": 260000,
  "society:fantasy_catalog": 1000000,
  "supplementaries:bomb": 10,
  "supplementaries:bomb_blue": 500,
  "minecraft:tnt": 4,
  "society:skull_cavern_teleporter": 4000,
};

global.valleyShippingQuote = (stack, attributes, stages, previewSeason) => {
  let slotItem = stack.item;
  let id = String(slotItem.id);
  let isLongwing = id === "longwings:moth" || id === "longwings:butterfly";
  if (!global.trades.has(id) && !isLongwing && id !== "splendid_slimes:plort" && id !== "splendid_slimes:slime_heart") {
    return null;
  }

  let trade = global.trades.get(id);
  let slotNbt = stack.hasNBT() ? stack.nbt : undefined;
  // Look up variants such as slime hearts by their item data.
  if (slotNbt && ((slotNbt.slime && slotNbt.slime.id) || (slotNbt.plort && slotNbt.plort.id))) {
    if (slotNbt.slime) trade = global.trades.get(`${id}/${slotNbt.slime.id}`);
    if (slotNbt.plort) trade = global.trades.get(`${id}/${slotNbt.plort.id}`);
  }
  if (slotNbt && isLongwing && slotNbt.variant) {
    trade = global.trades.get(`longwings:variant/${slotNbt.variant}`);
  }
  if (!trade) return null;

  let quality = slotNbt && slotNbt.quality_food ? slotNbt.quality_food.quality : undefined;
  let stageList = stages.toString();
  let doubleQuality =
    quality > 0 &&
    stageList.includes("the_quality_of_the_earth") &&
    String(trade.multiplier) === "shippingbin:crop_sell_multiplier" &&
    !Item.of(slotItem).hasTag("minecraft:fishes");
  let base = Number(trade.value);
  let steps = [];
  let itemValue = trade.value;
  let change = (name, unit) => {
    if (Number(unit) !== Number(itemValue)) steps.push({ name: name, unit: Number(unit) });
    itemValue = unit;
  };
  change("품질", calculateQualityValue(trade.value, quality, false));
  if (doubleQuality) change("품질 특성", calculateQualityValue(trade.value, quality, true));
  if (stageList.includes("bluegill_meridian") && id === "aquaculture:bluegill") {
    change("블루길 특성", calculateQualityValue(666, quality));
  }
  change("제철", global.valleySeasonPrice(itemValue, global.valleyIsInSeason(
    previewSeason ? null : Utils.server.overworld(), slotItem.id, previewSeason
  )));
  if (global.valleyMarketPrice) change("시세", global.valleyMarketPrice(id, itemValue));
  if (
    stageList.includes("phenomenology_of_treasure") &&
    (Item.of(slotItem).hasTag("society:artifacts") || Item.of(slotItem).hasTag("society:relics"))
  ) {
    change("보물 특성", itemValue * 3);
  }
  if (stageList.includes("brine_and_punishment") && Item.of(slotItem).hasTag("society:brine_and_punishment")) {
    change("절임 특성", itemValue * 2);
  }
  if (isLongwing) {
    let size = 1.0;
    if (slotNbt && slotNbt.nbt && slotNbt.size && typeof slotNbt.size !== "function") {
      size = slotNbt.size;
    }
    let sizeValue = Math.round((size / 0.01) * 4);
    let beforeSize = itemValue;
    change("크기", beforeSize + sizeValue);
    if (stageList.includes("the_metamorphosize")) {
      // Keep the exact arithmetic of the old combined size bonus.
      change("곤충 특성", beforeSize + sizeValue * 3);
    }
  }

  change("특성 배수", itemValue * global.getAttributeMultiplier(attributes, trade.multiplier));
  return Number.isFinite(itemValue) ? { base: base, unit: itemValue, steps: steps } : null;
};

global.valleyShippingPlayerData = (player) => {
  const attributes = player.nbt.Attributes || [];
  const attributeMapping = [
    "shippingbin:crop_sell_multiplier",
    "shippingbin:wood_sell_multiplier",
    "shippingbin:gem_sell_multiplier",
    "shippingbin:meat_sell_multiplier",
  ];
  const stagesToFind = [
    "bluegill_meridian",
    "phenomenology_of_treasure",
    "brine_and_punishment",
    "the_quality_of_the_earth",
    "the_metamorphosize"
  ];
  return {
    attributes: attributeMapping.map((attr) => ({
      Base: Number(attributes.filter((obj) => obj.Name === attr)[0]?.Base),
      Name: attr,
    })),
    stages: stagesToFind.filter((stage) => player.stages.has(stage)),
  };
};
