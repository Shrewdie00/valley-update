// priority: 10
// Valley: the pack's handlers that are filtered by block id run before our unfiltered ones (valley_land.js build
// protection, valley_restrict.js item tiers), and many act first: drop a machine's contents, hand back a fish pond,
// build or remove a multiblock, spawn an NPC, till the ground. These filtered copies of our checks load first (priority),
// so they refuse before the pack does anything; e.cancel() stops the rest. Lists: the pack's filtered
// BlockEvents.broken / placed / rightClicked ids (regenerate if the pack adds more).
const valleyGuardBroken = [
  "atmospheric:arid_sand", "atmospheric:red_arid_sand", "brewery:barrel_head_right", "brewery:barrel_main",
  "brewery:barrel_main_head", "brewery:barrel_right", "create:deepslate_zinc_ore", "create:zinc_ore",
  "fantasyfurniture:bone/skeleton/painting_small", "fantasyfurniture:bone/skeleton/painting_wide",
  "fantasyfurniture:bone/wither/painting_small", "fantasyfurniture:bone/wither/painting_wide",
  "fantasyfurniture:dunmer/painting_small", "fantasyfurniture:dunmer/painting_wide",
  "fantasyfurniture:necrolord/painting_small", "fantasyfurniture:necrolord/painting_wide",
  "fantasyfurniture:nordic/painting_small", "fantasyfurniture:nordic/painting_wide",
  "fantasyfurniture:royal/painting_small", "fantasyfurniture:royal/painting_wide",
  "fantasyfurniture:venthyr/painting_small", "fantasyfurniture:venthyr/painting_wide", "furniture:copper_fish_tank",
  "furniture:iron_fish_tank", "minecraft:basalt", "minecraft:blue_ice", "minecraft:coal_ore", "minecraft:copper_ore",
  "minecraft:deepslate_coal_ore", "minecraft:deepslate_copper_ore", "minecraft:deepslate_diamond_ore",
  "minecraft:deepslate_emerald_ore", "minecraft:deepslate_gold_ore", "minecraft:deepslate_iron_ore",
  "minecraft:deepslate_lapis_ore", "minecraft:deepslate_redstone_ore", "minecraft:diamond_ore",
  "minecraft:emerald_ore", "minecraft:end_stone", "minecraft:gold_ore", "minecraft:iron_ore", "minecraft:lapis_ore",
  "minecraft:magma_block", "minecraft:moss_block", "minecraft:packed_ice", "minecraft:pale_moss_block",
  "minecraft:redstone_ore", "minecraft:sand", "minecraft:snow_block", 
  "oreganized:deepslate_lead_ore", "oreganized:deepslate_silver_ore", "oreganized:glance",
  "oreganized:glance_bricks", "oreganized:lead_ore", "oreganized:polished_glance", "oreganized:raw_lead_block",
  "oreganized:silver_ore", "oreganized:spotted_glance",
  "society:auto_grabber", "society:blackstone_boulder", "society:coin_leaderboard",
  "society:deepslate_iridium_ore", "society:deepslate_sparkstone_ore", "society:earth_crystal",
  "society:end_stone_boulder", "society:fire_quartz", "society:fish_pond", "society:fish_pond_basket",
  "society:geode_node", "society:grimwood_supply_crate", "society:growth_obelisk", "society:growth_obelisk_upper",
  "society:ice_boulder", "society:iridium_ore", "society:magma_geode_node", "society:oak_supply_crate",
  "society:omni_geode_node", "society:palm_supply_crate", "society:prize_machine", "society:ribbit_hut",
  "society:sandstone_boulder", "society:skull_cavern_teleporter",
  "society:sparkstone_ore", "society:spruce_supply_crate", "society:stone_boulder", "society:villager_home",
  "treechop:chopped_log", "whimsy_deco:sunlit_singing_frog",
];
const valleyGuardPlaced = [
  "society:artisan_hopper", "society:growth_obelisk",
  "society:auto_grabber", "society:fish_pond", "society:fish_pond_basket", "society:fish_pond_hatchery",
  "society:fish_pond_manager", "society:mini_artisan_hopper",
  "society:villager_home",
];
const valleyGuardClicked = [
  "bountiful:bountyboard", "create:deployer", "create_central_kitchen:blaze_stove",
  "dew_drop_farmland_growth:bountiful_fertilized_farmland",
  "dew_drop_farmland_growth:high_quality_fertilized_farmland", "dew_drop_farmland_growth:hydrating_farmland",
  "dew_drop_farmland_growth:hyper_fertilized_farmland", "dew_drop_farmland_growth:low_quality_fertilized_farmland",
  "dew_drop_farmland_growth:pristine_quality_fertilized_farmland",
  "dew_drop_farmland_growth:strong_fertilized_farmland", "dew_drop_farmland_growth:weak_fertilized_farmland",
  "extractinator:extractinator", "farm_and_charm:mincer", "farm_and_charm:wild_nettle",
  "farm_and_charm:wild_ribwort", "farmersdelight:rich_soil", "functionalstorage:compacting_drawer",
  "functionalstorage:compacting_framed_drawer", "functionalstorage:framed_simple_compacting_drawer",
  "functionalstorage:simple_compacting_drawer", "furniture:blueprints", "herbalbrews:hibiscus",
  "herbalbrews:lavender", "meadow:eriophorum_tall", "meadow:small_fir", "minecraft:cave_vines",
  "minecraft:cave_vines_plant", "minecraft:chest", "minecraft:coarse_dirt", "minecraft:dirt", "minecraft:dirt_path",
  "minecraft:farmland", "minecraft:grass_block", "minecraft:rooted_dirt", "minecraft:spawner",
  "mysticaloaktree:wise_oak", "pamhc2trees:pamapple", "pamhc2trees:pambanana",
  "pamhc2trees:pamcherry", "pamhc2trees:pamcinnamon", "pamhc2trees:pamdragonfruit", "pamhc2trees:pamhazelnut",
  "pamhc2trees:pamlemon", "pamhc2trees:pamlychee", "pamhc2trees:pammango", "pamhc2trees:pamorange",
  "pamhc2trees:pampassionfruit", "pamhc2trees:pampawpaw", "pamhc2trees:pampeach", "pamhc2trees:pamplum",
  "pamhc2trees:pamstarfruit", "quark:acacia_chest", "quark:ancient_chest", "quark:azalea_chest",
  "quark:bamboo_chest", "quark:birch_chest", "quark:blossom_chest", "quark:cherry_chest", "quark:crimson_chest",
  "quark:dark_oak_chest", "quark:jungle_chest", "quark:jungle_trapped_chest", "quark:mangrove_chest",
  "quark:nether_brick_chest", "quark:oak_chest", "quark:prismarine_chest", "quark:purpur_chest",
  "quark:spruce_chest", "quark:warped_chest",
  "society:aging_cask", "society:ancient_cask", "society:auto_grabber", "society:bait_maker",
  "society:charging_rod", "society:crystalarium", "society:cheese_press", "society:dehydrator",
  "society:deluxe_worm_farm", "society:espresso_machine", "society:fish_pond", "society:fish_pond_basket",
  "society:fish_pond_hatchery", "society:fish_pond_manager", "society:fish_smoker", "society:loom",
  "society:mana_fruit_crop", "society:mana_milker", "society:mana_sprinkler", "society:mayonnaise_machine", "society:mushroom_log", "society:oil_maker",
  "society:preserves_jar", "society:recycling_machine", "society:seed_maker", "society:skull_cavern_teleporter",
  "society:tapper", "society:wine_keg", "splendid_slimes:slime_incubator", "tanukidecor:slot_machine",
  "trofers:large_pillar", "vinery:apple_leaves", "vinery:dark_cherry_leaves", "vinery:grapevine_pot",
  "vinery:grapevine_stem", "vintagedelight:lush_grass_block", "vintagedelight:salt", "whimsy_deco:gatcha_machine",
];

const valleyGuardTier = (e, itemId) => {
  if (global.valleyInstallOnly.has(String(itemId))) return false;
  let rule = valleyRestrictionOf(e.player, String(itemId));
  if (!rule) return false;
  valleyRestrictRefuse(e.player, rule);
  e.cancel();
};

const valleySignupGuardBlock = (e) => {
  let player = e.player;
  if (!player || player.hasPermissions(2)) return;
  if (!valleySignupHeld(player) && String(e.level.dimension) !== String(global.valleyLobbyDimension)) return;
  player.setStatusMessage(Text.red("튜토리얼 존에서는 블록을 바꿀 수 없어요."));
  e.cancel();
};

PlayerEvents.chat((e) => {
  if (!valleySignupHeld(e.player)) return;
  e.player.tell(Text.red("채팅하려면 먼저 /가입으로 가입해 주세요."));
  e.cancel();
});

BlockEvents.leftClicked(valleySignupGuardBlock);
BlockEvents.broken(valleySignupGuardBlock);
BlockEvents.placed(valleySignupGuardBlock);
BlockEvents.rightClicked(valleySignupGuardBlock);

BlockEvents.broken(valleyGuardBroken.concat(global.artisanMachineIds, global.plushies), (e) => {
  valleyDungeonGuardBuild(e);
  valleySignupGuardBlock(e);
  if (!valleyCanBuildHere(e.player, e.level, e.block.pos)) return valleyBuildRefuse(e);
  valleyGuardTier(e, e.player.mainHandItem.id);
});

BlockEvents.placed(valleyGuardPlaced.concat(global.valleyAdminOnlyMachines, global.plushies), (e) => {
  valleyDungeonGuardBuild(e);
  valleyCheckPlacementTier(e);
  if (!valleyCanBuildHere(e.player, e.level, e.block.pos)) return valleyBuildRefuse(e);
  if (!e.player) return;
  valleySignupGuardBlock(e);
  if (!e.player.hasPermissions(2) && global.valleyAdminOnlyMachines.indexOf(String(e.block.id)) >= 0) {
    e.player.tell(Text.red("이 기계는 관리자만 설치할 수 있어요."));
    return e.cancel();
  }
});

// Using a tiered item on these blocks (a gold hoe on grass, a can on farmland...): only the tier check.
BlockEvents.rightClicked(valleyGuardClicked.concat(global.plushies), (e) => {
  valleyDungeonGuardUse(e, e.block);
  valleySignupGuardBlock(e);
  if (e.player.isFake() && !valleyCanBuildHere(e.player, e.level, e.block.pos)) return valleyBuildRefuse(e);
  valleyGuardTier(e, e.item.id);
  valleyGatePlantOnSupport(e);
});

// Ore and animal levels also run before the pack's handlers.
BlockEvents.broken(Object.keys(global.valleyOreLevels), (e) => {
  if (!valleyCanBuildHere(e.player, e.level, e.block.pos)) return valleyBuildRefuse(e);
  valleyGateOre(e);
});
ItemEvents.entityInteracted((e) => {
  valleyGateAnimal(e);
});

// Machine levels run here, before the pack's machine handlers take the item.
BlockEvents.rightClicked(Object.keys(global.valleyMachineLevels), (e) => {
  valleyDungeonGuardUse(e, e.block);
  valleySignupGuardBlock(e);
  valleyGateMachine(e);
});
