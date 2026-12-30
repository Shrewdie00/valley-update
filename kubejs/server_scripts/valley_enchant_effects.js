// priority: -1
// Valley: enchantment effects for wide harvest, lumberjack and regular angler.
global.valleyEnchantQuarkHarvest = e => {
  let player = e.entity;
  if (!player || !player.isPlayer() || e.level.isClientSide()) return;
  if (global.valleyWideReplacesQuark && global.valleyWideReplacesQuark(player)) e.setCanceled(true);
};

const ValleyEnchants = Java.loadClass("net.valley.companion.enchant.ValleyEnchants");

global.valleyEnchantTreeStart = e => {
  let player = e.getPlayer();
  // Keep TreeChop's own tree detection, felling toggle, and protection checks.
  if (player.isFake() || !e.getFelling()) return;
  let chance = Number(global.valleyLumberjackChance[Number(ValleyEnchants.lumberjack(player.getMainHandItem()))]);
  if (Math.random() * 100 < chance) e.setNumChops(Math.max(e.getNumChops(), Number(global.valleyLumberjackChops)));
};

global.valleyEnchantFishingStart = e => {
  let level = Math.min(Number(global.valleyEnchantTopLevel), Number(ValleyEnchants.regularAngler(e.getFishingRod())));
  if (level <= 0) return;
  let base = Number(e.getBarSize());
  let size = base;
  for (let step = 1; step <= level; step++) {
    let bonus = Number(global.valleyAnglerBar[step]);
    size = Math.max(size + 1, Math.round(base * (1 + bonus / 100)));
  }
  e.setBarSize(size);
};
