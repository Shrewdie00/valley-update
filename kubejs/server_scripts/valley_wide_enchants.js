// priority: 9
// Take over a ripe crop click before the pack counts its normal Quark square or harvests mana fruit.
const ValleyWideEnchantments = Java.loadClass("net.valley.companion.enchant.ValleyEnchants");
const ValleyWideHarvest = Java.loadClass("net.valley.companion.enchant.WideHarvest");
const ValleyWideWear = Java.loadClass("net.valley.companion.tools.ToolWear");
const ValleyWideCrop = Java.loadClass("net.minecraft.world.level.block.CropBlock");
const ValleyWideFortune = Java.loadClass("net.valley.companion.enchant.Fortune");

global.valleyWideMine = e => {
  let offsets = global.valleyWideMiningOffsets(Number(e.getEnchantmentLevel()), String(e.getFace().getName()), false);
  let hardness = Number(global.valleyWideMiningHardnessRatio);
  for (let i = 1; i < offsets.length; i++) {
    let offset = offsets[i];
    if (!e.mineOffset(offset[0], offset[1], offset[2], hardness)) break;
  }
};

function valleyWideCropPlan(block) {
  let id = String(block.id);
  let state = block.blockState;
  let crop = state.getBlock();
  let age = Number(String(block.properties.get("age")));
  if (id === "society:mana_fruit_crop") {
    return age === Number(global.valleyWideManaRipeAge) ? { mana: true, xp: 0 } : null;
  }
  let nativeAge = global.valleyWideNativeCrops[id];
  if (nativeAge !== undefined) return age === Number(nativeAge) ? { native: true, xp: 0 } : null;
  let seedAge = global.valleyWideSeedCrops[id];
  if (seedAge !== undefined) {
    return age === Number(seedAge) ? { nextAge: 0, seed: true, xp: 0 } : null;
  }
  if (!(crop instanceof ValleyWideCrop) || !crop.isMaxAge(state) || state.hasBlockEntity()) return null;
  let repeatAge = global.valleyWideRegrowth[id];
  let xp = block.hasTag("minecraft:crops") && global.valleyWideNoCropXp.indexOf(id) < 0 ? crop.getMaxAge() : 0;
  return { nextAge: repeatAge === undefined ? 0 : Number(repeatAge), seed: repeatAge === undefined, xp: xp };
}

// Mana fruit's ordinary harvest is a filtered pack script, not a CropBlock loot harvest.
function valleyWideManaHarvest(block, player, server) {
  let properties = block.getProperties();
  properties.age = "0";
  block.set(block.id, properties);
  if (Number(String(block.getProperties().get("age"))) !== 0) return false;
  let count = player.stages.has("paradise_crop") ? 2 : 1;
  if (player.stages.has("crop_collector")) count *= 2;
  if (ValleyWideFortune.rollExtraCrop(player)) count += 1;
  let quality = global.getCropQuality(block);
  let fruit = `${count}x society:mana_fruit`;
  block.popItemFromFace(quality ? Item.of(fruit, `{quality_food:{effects:[],quality:${quality}}}`) : Item.of(fruit), "up");
  server.runCommandSilent(`playsound minecraft:block.grass.break block @a ${block.x} ${block.y} ${block.z} 0.5`);
  return true;
}

function valleyWideHarvestClick(e) {
  let player = e.player;
  if (e.level.isClientSide() || player.isSpectator()) return;
  let tool = player.getMainHandItem();
  let enchantment = Number(ValleyWideEnchantments.wideHarvest(tool));
  if (!enchantment || !valleyWideCropPlan(e.block)) return;
  if (String(e.hand) !== "MAIN_HAND" || player.isFake()) return e.cancel();

  valleySignupGuardBlock(e);
  valleyGuardTier(e, tool.id);
  if (ValleyWideWear.refuse(player, tool) || ValleyWideWear.isBroken(tool)) return e.cancel();
  if (!ValleyWideHarvest.canEdit(player, e.block.pos)) {
    player.setStatusMessage(Text.red("여기서는 작물을 수확할 수 없어요."));
    return e.cancel();
  }

  let level = e.level;
  let origin = e.block.pos;
  let offsets = global.valleyWideHarvestOffsets(enchantment, String(player.getDirection().getName()), player.isShiftKeyDown());
  let xpCount = 0;
  let harvested = 0;
  for (let i = 0; i < offsets.length; i++) {
    if (tool.isEmpty() || ValleyWideWear.isBroken(tool) || !tool.equals(player.getMainHandItem())) break;
    let offset = offsets[i];
    let pos = origin.offset(offset[0], offset[1], offset[2]);
    if (!ValleyWideHarvest.canEdit(player, pos)) continue;
    let block = level.getBlock(pos);
    let plan = valleyWideCropPlan(block);
    if (!plan) continue;
    let success = plan.mana ? valleyWideManaHarvest(block, player, e.server)
      : plan.native ? ValleyWideHarvest.pick(player, pos, block.blockState)
        : ValleyWideHarvest.replant(player, pos, block.blockState, plan.nextAge, plan.seed);
    if (!success) continue;
    ValleyWideHarvest.wear(player, tool);
    xpCount += Number(plan.xp);
    harvested++;
  }
  if (harvested) player.swing();
  if (xpCount > 0) {
    let xp = e.block.createEntity("experience_orb");
    xp.mergeNbt({ Value: xpCount });
    xp.spawn();
    global.giveExperience(e.server, player, "farming", xpCount * 2);
  }
  e.cancel();
}

BlockEvents.rightClicked("society:mana_fruit_crop", valleyWideHarvestClick);
BlockEvents.rightClicked(valleyWideHarvestClick);

global.valleyWideReplacesQuark = player => Number(ValleyWideEnchantments.wideHarvest(player.getMainHandItem())) > 0;
