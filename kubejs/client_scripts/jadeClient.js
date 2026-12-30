const $Block = Java.loadClass("net.minecraft.world.level.block.Block");
const $IntegerProperty = Java.loadClass(
  "net.minecraft.world.level.block.state.properties.IntegerProperty"
);
const $CropBlock = Java.loadClass(
  "net.minecraft.world.level.block.CropBlock"
);
const $SereneFertility = Java.loadClass("sereneseasons.init.ModFertility");
const $JadeCropInfo = Java.loadClass("snownee.jade.addon.vanilla.CropProgressProvider");
const $DewdropConfig = Java.loadClass("cool.bot.dewdropfarmland.Config");
const Vec2 = Java.loadClass("net.minecraft.world.phys.Vec2");
const $ValleyElements = Java.loadClass("snownee.jade.api.ui.IElementHelper");

// Valley: a crop shows the thing it will grow into, not its seed (client_scripts/valley_crop_icons.js).
global["JadeSocietyCropIconCallback"] = (accessor, pluginConfig, current) => {
  if (!global.valleyCropProducts) return current;
  const product = String(global.valleyCropProducts.getString(String(accessor.getBlock().id)));
  return product ? $ValleyElements.get().item(Item.of(product)) : current;
};

global["JadePlushieClientCallback"] = (tooltip, accessor, pluginConfig) => {
  if (!global.plushies.includes(accessor.getBlock().id)) return;
  const nbt = accessor.getServerData();

  if (nbt.type.equals("")) return;
  const type = nbt.type;
  let typeData = global.plushieTraits[type];
  const affection = Number(nbt.affection);
  const quality = Number(nbt.quality);
  let blockName = accessor.getBlock().getDescriptionId();
  tooltip.clear();
  tooltip.add(Component.translatable(blockName));
  tooltip.add(`§6${"★".repeat(quality + 1)}§8${"☆".repeat(3 - quality)}`);
  tooltip.add(
    global.getTranslatedTextWithColorCode(
      typeData.color,
      `society.item.plushie.${typeData.trait}`
    ));
  if (nbt.animal) {
    tooltip.add(global.getTranslatedEntityName(String(nbt.animal)));
  } else {
    tooltip.add(
      `§c${affection > 0 ? `❤`.repeat(affection) : ""}§8${
        affection < 4 ? `❤`.repeat(4 - affection) : ""
      }`
    );
  }
};

global["JadeSocietyCropClientCallback"] = (
  tooltip,
  accessor,
  pluginConfig
) => {
  const block = accessor.getBlock();
  const position = accessor.getPosition();
  const level = accessor.getLevel();
  const blockContainer = level.getBlock(position);
  const state = accessor.getBlockState();
  const name = block.getIdLocation().toString();
  const strictGreenhouse = $DewdropConfig.strictGreenhouses;
  const soil = (() => {
    let scannedBlock;
    for (let i = -2; i < 0 ; i++) {
      scannedBlock = level.getBlock(position.above(i));
      if (scannedBlock.getId().includes("farmland") || scannedBlock.getId().includes("garden_pot")) {
        return scannedBlock;
      }
    }
    return null;
  })();
  const needsFarmland = ([
    "minecraft:sweet_berry_bush",
    "windswept:wild_berry_bush",
    "vintagedelight:gearo_berry_bush",
    "farmersdelight:rice",
    "farmersdelight:rice_panicles"
  ].includes(name));
  const fertilizerNotApplies = [
    "farmersdelight:rice_panicles",
    "minecraft:sweet_berry_bush",
    "windswept:wild_berry_bush",
    "vintagedelight:gearo_berry_bush"
  ];
  const grapeMap = {
    red: "vinery:red_grape_seeds",
    white: "vinery:white_grape_seeds",
    savanna_red: "vinery:savanna_grape_seeds_red",
    savanna_white: "vinery:savanna_grape_seeds_white",
    taiga_red: "vinery:taiga_grape_seeds_red",
    taiga_white: "vinery:taiga_grape_seeds_white",
    jungle_red: "vinery:jungle_grape_seeds_red",
    jungle_white: "vinery:jungle_grape_seeds_white",
    crimson: "nethervinery:crimson_grape_seeds",
    warped: "nethervinery:warped_grape_seeds"
  };

  const hasGreenhouseGlass = () => {
    let scannedBlock;
    for (let i = 0; i < 16; i++) {
      scannedBlock = level.getBlock(position.above(i + 1));
      if (strictGreenhouse && scannedBlock.hasTag("dewdrop:waterable")) return false;
      if (scannedBlock.hasTag("sereneseasons:greenhouse_glass")) {
        return true;
      }
    }
    return false;
  };
  const hasAvailableGardenPot = () => {
    const pot = soil;
    if (!pot || !pot.getId().includes("dew_drop_farmland_growth:garden_pot")) return false;
    if (!level.canSeeSky(position.above())) return true;
    return false;
  };
  const getGrowthDay = (age, maxAge) => {
    const farmland = soil;
    if (!farmland || fertilizerNotApplies.includes(name)) return {age: age, maxAge: maxAge, boosted: false};
    let delta = 0;
    if (farmland.hasTag("dew_drop_farmland_growth:weak_fertilized_farmland")) {
      delta = 1;
    }
    if (farmland.hasTag("dew_drop_farmland_growth:strong_fertilized_farmland")) {
      delta = 2;
    }
    if (farmland.hasTag("dew_drop_farmland_growth:hyper_fertilized_farmland")) {
      delta = 3;
    }
    if (delta == 0) return {age: age, maxAge: maxAge, boosted: false};
    return {age: age == 0 ? 0 : age - delta, maxAge: Math.max(1, maxAge - delta), boosted: true};
  };
  const isCropFertile = (cropId) => {
    if (needsFarmland && !soil) return false;
    return $SereneFertility.isCropFertile(cropId, level, position)
    || hasGreenhouseGlass()
    || hasAvailableGardenPot();
  };
  const addGrowthLevelTooltip = (current, max, isFertile) => {
    const { age, maxAge, boosted } = getGrowthDay(current, max);
    let ageText = Component.of(Number(age).toFixed());
    let maxAgeText = Component.of(Number(maxAge).toFixed());
    if(boosted) {ageText = ageText.darkGreen(); maxAgeText = maxAgeText.darkGreen()}
    if (current >= max) {
      tooltip.add(Component.translatable("jade.society.crop_growth.mature").darkGreen());
    } else {
      tooltip.add(Component.translatable("jade.society.crop_growth", ageText, maxAgeText));
    }
    // Without farmland the line below says so; otherwise it is the season.
    if (!isFertile && !(needsFarmland && !soil)) {
      tooltip.add(Component.translatable("jade.society.crop_growth.season").red());
    }
  };

  if (name.includes("grapevine_stem") || name.match(/vinery:.+_lattice/i)) {
    var grape_age = state.getValue(BlockProperties.AGE_4);  
    if (grape_age == 0) return;
    addGrowthLevelTooltip(
      grape_age,
      4,
      isCropFertile(grapeMap[state.getValue(block.getStateDefinition().getProperty("grape")).getSerializedName()])
    );
  } else if (name.includes("grape_bush")) {
    var bush_age = state.getValue(BlockProperties.AGE_3);
    addGrowthLevelTooltip(bush_age, 3, isCropFertile(grapeMap[name.replace("_grape_bush", "")]));
    tooltip.add(Component.translatable("jade.society.crop_growth.stop").red());
    if (name.includes("jungle")) tooltip.add(Component.translatable("jade.society.crop_growth.need_lattice").red());
    else tooltip.add(Component.translatable("jade.society.crop_growth.need_stem").red());
  } else if (block instanceof $CropBlock || ($SereneFertility.isCrop(state) &&
    !["minecraft:sugar_cane", "minecraft:cactus", "minecraft:bamboo"].includes(name))) {
    try {
      if (block instanceof $CropBlock) {
        addGrowthLevelTooltip(block.getAge(state), block.getMaxAge(), isCropFertile(name));
      } else if (state.hasProperty(BlockProperties.AGE_7)) {
        addGrowthLevelTooltip(state.getValue(BlockProperties.AGE_7), 7, isCropFertile(name));
      } else if (state.hasProperty(BlockProperties.AGE_5)) {
        addGrowthLevelTooltip(state.getValue(BlockProperties.AGE_5), 5, isCropFertile(name));
      } else if (state.hasProperty(BlockProperties.AGE_4)) {
        addGrowthLevelTooltip(state.getValue(BlockProperties.AGE_4), 4, isCropFertile(name));
      } else if (state.hasProperty(BlockProperties.AGE_3)) {
        addGrowthLevelTooltip(state.getValue(BlockProperties.AGE_3), 3, isCropFertile(name));
      } 
    } catch (e) {}
  } else if("minecraft:torchflower".equals(name)) {
    tooltip.add(Component.translatable("jade.society.crop_growth.mature").darkGreen());
  } else {
    $JadeCropInfo.INSTANCE.appendTooltip(tooltip.getTooltip(), accessor, pluginConfig);
    if (!blockContainer.hasTag("dew_drop_farmland_growth:cancel_random_tick") && $SereneFertility.isCrop(state) && !isCropFertile(name)) {
      tooltip.add(Component.translatable("jade.society.crop_growth.stop").red());
    }
  }
  if (needsFarmland && !soil) {
      if (name.includes("rice")) tooltip.add(Component.translatable("jade.society.crop_growth.need_watered_farmland").red());
      else tooltip.add(Component.translatable("jade.society.crop_growth.need_farmland").red());
  } 
};

JadeEvents.onClientRegistration((e) => {
  e.block("society:plushie_jade", $Block).tooltip(
    (tooltip, accessor, pluginConfig) => {
      global["JadePlushieClientCallback"](tooltip, accessor, pluginConfig);
    }
  );
  e.block("society:crop_growth_jade", $Block).tooltip(
    (tooltip, accessor, pluginConfig) => {
      global["JadeSocietyCropClientCallback"](tooltip, accessor, pluginConfig);
    }
  ).icon(
    (accessor, pluginConfig, current) => global["JadeSocietyCropIconCallback"](accessor, pluginConfig, current)
  );
});
