console.info("[SOCIETY] manaSprinkler.js loaded");

const MANA_PER_SPRINKLE = 50;

global.manaSprinklerScan = (entity, radius) => {
  if (!global.valleyStoredRedstone(entity)) return;
  const { block, level } = entity;
  const { x, y, z } = block;
  let scanBlock;
  let triggeredSpread = false;

  for (let pos of BlockPos.betweenClosed(
    new BlockPos(x - radius, y - radius, z - radius),
    [x + radius, y + radius, z + radius]
  )) {
    if (!level.isLoaded(pos)) continue;
    scanBlock = level.getBlock(pos);
    if (scanBlock.id == "society:mana_fruit_crop") {
      let flower = scanBlock.entity;
      if (flower && flower.persistentData.getInt("mana") < FRUIT_MAX_MANA && global.valleyUseStoredRedstone(entity)) {
        flower.persistentData.putInt("mana", flower.persistentData.getInt("mana") + MANA_PER_SPRINKLE);
        flower.setChanged();
        triggeredSpread = true;
        level.spawnParticles(
          "windswept:will_o_the_wisp",
          true,
          scanBlock.x + 0.5,
          scanBlock.y + 1.25,
          scanBlock.z + 0.5,
          0, 0, 0,
          1,
          0.01
        );
      }
    }
  }
  if (triggeredSpread) {
    level.server.runCommandSilent(
      `playsound doapi:water_sprinkler block @a ${x} ${y} ${z} 0.5 1`
    );
    level.server.runCommandSilent(
      `playsound botania:spreader_fire block @a ${x} ${y} ${z} 0.5 1`
    );
  }
};

StartupEvents.registry("block", (event) => {
  event
    .create("society:mana_sprinkler")
    .tagBlock("minecraft:mineable/axe")
    .tagBlock("minecraft:needs_stone_tool")
    .tagBlock("dew_drop_farmland_growth:sprinkler_tier_2")
    .defaultCutout()
    .soundType("wood")
    .item((item) => {
      item.tooltip(
        Text.translatable("block.society.mana_sprinkler.description").aqua()
      );
      item.tooltip(Text.translatable(
        "tooltip.society.area",
        `5x5`
      ).green())
      item.tooltip(
        Text.translatable("valley.machine.redstone.hand_fuel").aqua()
      );
      item.modelJson({
        parent: "society:block/kubejs/mana_sprinkler",
      });
    })
    .model("society:block/kubejs/mana_sprinkler")
    .blockEntity((blockInfo) => {
      blockInfo.serverTick(20, 0, (entity) => {
        global.manaSprinklerScan(entity, 2);
      });
    });
});
