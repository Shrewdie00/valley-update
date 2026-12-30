// Valley: rare things everyone is told about, once per player and item (server_scripts/valley_celebrate.js).
// Gear counts when the player crafted it, finds when they came from the world: borrowed or bought ones do not.
global.valleyCelebrateGear = (id) =>
  /^(minecraft:netherite)_(pickaxe|axe|shovel|hoe|sword|helmet|chestplate|leggings|boots)$|^aquaculture:neptunium_(pickaxe|axe|shovel|hoe|sword|fishing_rod)$|^botania:elementium_(pickaxe|axe|shovel|hoe|sword)$|^justhammers:netherite(_[a-z_]+)?_hammer$/.test(String(id)) ||
  ["dew_drop_watering_cans:netherite_watering_can", "dew_drop_farmland_growth:netherite_sprinkler", "society:mana_sprinkler"].indexOf(String(id)) >= 0;
global.valleyCelebrateFinds = ["society:prismatic_shard", "society:neptuna", "society:ancient_fruit"];
