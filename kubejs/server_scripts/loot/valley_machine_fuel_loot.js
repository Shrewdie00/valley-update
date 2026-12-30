const ValleyMachineLootParams = Java.loadClass("net.minecraft.world.level.storage.loot.parameters.LootContextParams");

LootJS.modifiers((e) => {
  e.addBlockLootModifier(global.valleyHandFueledMachines).apply((context) => {
    // The block may already be gone. The loot context retains its block entity.
    let entity = context.vanillaContext.getParamOrNull(ValleyMachineLootParams.BLOCK_ENTITY);
    if (!entity) return;
    let count = global.valleyStoredRedstone(entity);
    if (count > 0) context.getLoot().add(Item.of(`${count}x ${global.valleyMachineFuel}`));
  });
});
