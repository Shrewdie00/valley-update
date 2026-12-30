console.info("[SOCIETY] iridiumClock.js loaded");

global.runIridiumClock = (entity) => {
  const { level, block } = entity;
  const { x, y, z } = block;
  let dayTime = level.dayTime();
  let morningModulo = dayTime % 24000;
  const iridiumClockProgTime = 20;
  if (
    morningModulo >= iridiumClockProgTime &&
    morningModulo < iridiumClockProgTime + artMachineTickRate
  ) {
    let blockNbt = block.getEntityData();
    if (Number(blockNbt.data.triggerTimes) < 1728) {
      blockNbt.merge({
        data: {
          triggerTimes: Number(blockNbt.data.triggerTimes) + 1,
        },
      });
    }
    global.setBlockEntityData(block, blockNbt);
    for (let remaining = Number(blockNbt.data.triggerTimes); remaining > 0; remaining -= 64) {
      global.insertInto(block, Item.of(`${Math.min(remaining, 64)}x society:spinel`));
    }

    level.server.runCommandSilent(
      `playsound tanukidecor:block.clock_tower.chime block @a ${x} ${y} ${z}`
    );
  }
}
StartupEvents.registry("block", (event) => {
  event
    .create("society:iridium_clock", "cardinal")
    .soundType("copper")
    .box(1, 0, 1, 15, 16, 15)
    .defaultCutout()
    .tagBlock("minecraft:mineable/pickaxe")
    .tagBlock("minecraft:needs_stone_tool")
    .item((item) => {
      item.tooltip(Text.translatable("block.society.iridium_clock.description").gray());
      item.modelJson({
        parent: "society:block/kubejs/iridium_clock",
      });
    })
    .model("society:block/kubejs/iridium_clock")
    .blockEntity((blockInfo) => {
      blockInfo.inventory(9, 3);
      blockInfo.initialData({ triggerTimes: 0 });
      blockInfo.serverTick(artMachineTickRate, 0, (entity) => global.runIridiumClock(entity))
      blockInfo.rightClickOpensInventory();
      blockInfo.attachCapability(
        CapabilityBuilder.ITEM.blockEntity()
          .insertItem((blockEntity, slot, stack, simulate) =>
            blockEntity.inventory.insertItem(slot, stack, simulate)
          )
          .extractItem((blockEntity, slot, stack, simulate) =>
            blockEntity.inventory.extractItem(slot, stack, simulate)
          )
          .getSlotLimit((blockEntity, slot) =>
            blockEntity.inventory.getSlotLimit(slot)
          )
          .getSlots((blockEntity) => blockEntity.inventory.slots)
          .getStackInSlot((blockEntity, slot) =>
            blockEntity.inventory.getStackInSlot(slot)
          )
      );
    })
});
