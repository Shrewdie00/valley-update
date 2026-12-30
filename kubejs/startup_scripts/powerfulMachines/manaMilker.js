console.info("[SOCIETY] manaMilker.js loaded");

StartupEvents.registry("block", (event) => {
  event
    .create("society:mana_milker")
    .tagBlock("minecraft:mineable/pickaxe")
    .tagBlock("minecraft:needs_stone_tool")
    .box(0, 0, 0, 16, 16, 16)
    .defaultCutout()
    .soundType("copper")
    .item((item) => {
      item.tooltip(
        Text.translatable("block.society.mana_milker.description").gray()
      );
      item.tooltip(
        Text.translatable("society.working_block_entity.can_use_hopper").green()
      );
      item.tooltip(
        Text.translatable("valley.machine.redstone.hand_fuel").aqua()
      );
      item.tooltip(
        Text.translatable("tooltip.society.area", `10x10x10`).green()
      );
      item.modelJson({
        parent: "society:block/kubejs/mana_milker",
      });
    })
    .model("society:block/kubejs/mana_milker")
    .blockEntity((blockInfo) => {
      blockInfo.inventory(9, 1);
      blockInfo.serverTick(1200, 0, (entity) => {
        const { inventory, block, level } = entity;
        if (!global.valleyStoredRedstone(entity)) return;
        let nearbyFarmAnimals = level
          .getEntitiesWithin(AABB.ofBlock(block).inflate(10))
          .filter((entity) =>
            global.checkEntityTag(entity, "society:milkable_animal")
          );
        nearbyFarmAnimals.forEach((animal) => {
          if (!global.valleyStoredRedstone(entity)) return;
          let milkItem = global.getMilk(
            level, animal, animal.persistentData, null, global.getDay(level), false, undefined, global.NO_STAGES,
            (milk) => inventory.insertItem(milk, true).isEmpty()
          );
          if (milkItem === -1) return;
          inventory.insertItem(milkItem, false);
          global.valleyUseStoredRedstone(entity);
          level.server.runCommandSilent(
            `playsound minecraft:entity.cow.milk block @a ${animal.x} ${animal.y} ${animal.z}`
          );
          level.spawnParticles(
            "atmospheric:aloe_blossom", true, animal.x, animal.y + 1.5, animal.z,
            0.1 * rnd(1, 4), 0.1 * rnd(1, 4), 0.1 * rnd(1, 4), 5, 0.01
          );
        });
      });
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
    });
});
