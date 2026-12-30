// Stage 4 (docs/planning/mineral-levels.md, fish-levels.md, animal-levels.md). Anything not listed needs level 1.

// Block -> mining level needed to break it. The pickaxe tier comes from the block's own tool tags.
global.valleyOreLevels = {
  "society:geode_node": 10,
  "oreganized:lead_ore": 20, "oreganized:deepslate_lead_ore": 20, "etcetera:nether_bismuth_ore": 20,
  "oreganized:silver_ore": 30, "oreganized:deepslate_silver_ore": 30, "society:magma_geode_node": 30,
  "society:sparkstone_ore": 40, "society:deepslate_sparkstone_ore": 40,
  "society:iridium_ore": 50, "society:deepslate_iridium_ore": 50,
  "society:omni_geode_node": 60,
};

// Fish -> fishing level. A rod tier follows from the level; lava fish only need the level (the lava rod is its own gate).
global.valleyFishLevels = {};
[
  [10, ["aquaculture:jellyfish", "minecraft:tropical_fish", "aquaculture:red_grouper", "unusualfishmod:raw_forkfish",
    "aquaculture:pollock", "aquaculture:pink_salmon", "aquaculture:piranha", "aquaculture:rainbow_trout",
    "unusualfishmod:raw_snowflake"]],
  [20, ["unusualfishmod:raw_sailor_barb", "aquaculture:catfish", "aquaculture:synodontis", "aquaculture:tambaqui",
    "aquaculture:boulti", "aquaculture:leech", "aquaculture:gar", "aquaculture:muskellunge", "unusualfishmod:raw_aero_mono"]],
  [30, ["unusualfishmod:raw_drooping_gourami", "unusualfishmod:raw_demon_herring", "aquaculture:atlantic_cod",
    "unusualfishmod:raw_triple_twirl_pleco", "unusualfishmod:raw_blind_sailfin", "unusualfishmod:raw_bark_angelfish"]],
  [40, ["aquaculture:atlantic_halibut", "aquaculture:tuna", "aquaculture:red_shrooma", "aquaculture:brown_shrooma",
    "unusualfishmod:raw_copperflame_anthias", "aquaculture:bayad", "aquaculture:arapaima", "unusualfishmod:raw_circus_fish",
    "unusualfishmod:raw_amber_goby", "aquaculture:starshell_turtle", "netherdepthsupgrade:searing_cod",
    "netherdepthsupgrade:lava_pufferfish", "netherdepthsupgrade:soulsucker", "netherdepthsupgrade:bonefish"]],
  [50, ["unusualfishmod:raw_spindlefish", "aquaculture:capitaine", "unusualfishmod:raw_hatchetfish", "aquaculture:box_turtle",
    "aquaculture:arrau_turtle", "netherdepthsupgrade:blazefish", "netherdepthsupgrade:eyeball_fish",
    "netherdepthsupgrade:wither_bonefish", "netherdepthsupgrade:glowdine"]],
  [60, ["aquaculture:goldfish", "aquaculture:pacific_halibut", "unusualfishmod:raw_eyelash", "crittersandcompanions:koi_fish",
    "unusualfishmod:raw_duality_damselfish", "society:neptuna", "netherdepthsupgrade:obsidianfish",
    "netherdepthsupgrade:magmacubefish", "netherdepthsupgrade:fortress_grouper"]],
].forEach((group) => group[1].forEach((id) => (global.valleyFishLevels[id] = group[0])));

global.valleyRodTiers = {
  "minecraft:fishing_rod": 0, "aquaculture:iron_fishing_rod": 1, "aquaculture:gold_fishing_rod": 2,
  "aquaculture:diamond_fishing_rod": 3, "netherdepthsupgrade:lava_fishing_rod": 3, "aquaculture:neptunium_fishing_rod": 4,
};
global.valleyRodTierForLevel = (level) => (level >= 60 ? 4 : level >= 40 ? 3 : level >= 20 ? 2 : level >= 10 ? 1 : 0);
global.valleyFishAllowed = (id, level, rodTier) => {
  let need = Number(global.valleyFishLevels[id] || 1);
  // a new player is level 0: "level 1" means everyone
  if (need > 1 && level < need) return false;
  return String(id).indexOf("netherdepthsupgrade:") === 0 || rodTier >= global.valleyRodTierForLevel(need);
};

// Animal -> husbandry level needed to care for it (feed, pet, milk, shear). Leading and naming stay free.
global.valleyAnimalLevels = {};
[
  [10, ["minecraft:sheep", "untitledduckmod:duck", "atmospheric:cochineal", "minecraft:bat", "minecraft:frog",
    "minecraft:squid", "wildernature:squirrel"]],
  [20, ["minecraft:goat", "untitledduckmod:goose", "meadow:wooly_cow", "minecraft:turtle", "minecraft:glow_squid",
    "autumnity:snail", "wildernature:deer"]],
  [30, ["wildernature:penguin", "autumnity:turkey", "wildernature:turkey", "minecraft:panda", "wildernature:raccoon",
    "crittersandcompanions:shima_enaga"]],
  [40, ["minecraft:rabbit", "meadow:water_buffalo", "wildernature:bison", "wildernature:minisheep", "meadow:wooly_sheep",
    "snuffles:snuffle", "wildernature:flamingo", "crittersandcompanions:red_panda", "windswept:frostbiter"]],
  [50, ["minecraft:pig", "snowpig:snow_pig", "minecraft:mooshroom", "buzzier_bees:moobloom", "minecraft:sniffer"]],
  [60, ["farmlife:domestic_tribull", "farmlife:galliraptor", "species:wraptor", "species:goober", "species:cruncher",
    "species:mammutilation"]],
].forEach((group) => group[1].forEach((id) => (global.valleyAnimalLevels[id] = group[0])));

// What an animal product needs in husbandry before a machine will process it.
global.valleyAnimalProductLevels = {};
[
  [10, ["society:sheep_milk", "society:large_sheep_milk", "untitledduckmod:duck_egg", "society:large_duck_egg"]],
  [20, ["society:goat_milk", "society:large_goat_milk", "society:warped_milk", "society:large_warped_milk",
    "untitledduckmod:goose_egg", "society:large_goose_egg", "minecraft:turtle_egg"]],
  [30, ["autumnity:turkey_egg", "society:large_turkey_egg", "society:penguin_egg"]],
  [40, ["society:buffalo_milk", "society:large_buffalo_milk", "society:flamingo_egg", "society:fine_wool"]],
  [50, ["society:truffle", "society:amethyst_milk", "society:large_amethyst_milk", "minecraft:sniffer_egg"]],
  [60, ["society:tri_bull_milk", "society:large_tri_bull_milk", "species:wraptor_egg", "farmlife:galliraptor_egg",
    "society:large_galliraptor_egg", "species:petrified_egg", "species:cruncher_egg"]],
].forEach((group) => group[1].forEach((id) => (global.valleyAnimalProductLevels[id] = group[0])));
