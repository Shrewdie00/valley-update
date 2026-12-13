// priority: 1
console.info("[SOCIETY] basicShippingBin.js loaded");

const debug = false;

const calculateSlotsNeeded = (coins) => {
  let slots = 0;
  coins.forEach((coinObj) => {
    let { count } = coinObj;
    for (let index = 0; index <= count; index += 64) {
      slots++;
    }
  });
  return slots;
};

StartupEvents.registry("block", (event) => {
  event
    .create("shippingbin:basic_shipping_bin", "cardinal")
    .tagBlock("minecraft:mineable/axe")
    .item((item) => {
      item.tooltip(Text.translatable("tooltip.society.shipping_bin").gray());
      item.modelJson({
        parent: "shippingbin:block/shipping_bin",
      });
    })
    .model("shippingbin:block/shipping_bin")
    .blockEntity((blockInfo) => {
      blockInfo.inventory(9, 4);
      blockInfo.initialData({ owner: "-1" });
      blockInfo.serverTick(10, 0, (entity) => {
        const { inventory, level, block } = entity;
        let dayTime = Number(level.dayTime());
        // The Java long counts world ticks. Each 24,000 ticks starts a new game day.
        let day = Math.floor(dayTime / 24000);
        let morningModulo = dayTime % 24000;
        let blockData = entity.data;
        if (!blockData.contains("valleyLastSettledDay")) {
          blockData.putInt("valleyLastSettledDay", day);
          entity.setChanged();
        }
        let shouldSettle = morningModulo >= 5 && day > Number(blockData.getInt("valleyLastSettledDay"));
        let binPlayer;
        if (rnd5() || shouldSettle) binPlayer = global.cacheShippingBin(entity);
        if (shouldSettle) {
          let slots = inventory.getSlots();
          let value = 0;
          blockData = entity.data;
          let playerAttributes = blockData.attributes;
          let playerStages = blockData.stages;
          let removedSlots = [];
          let calculationResults;
          if (!playerStages || !playerAttributes) return;
          // Valley: always pay into the owner's bank account, never coins (decision 15, docs/patches.md).
          if (!global.valleyOwnerAccountOrCreate(blockData.owner)) return global.valleyOwnerlessBin(block);
          let valleyToAccount = true;

          calculationResults = global.processShippingBinInventory(
            inventory,
            slots,
            playerAttributes,
            playerStages,
            !valleyToAccount
          );
          value = Math.round(calculationResults.calculatedValue);
          removedSlots = calculationResults.removedItems;
          global.processValueOutput(
            value,
            slots,
            removedSlots,
            binPlayer,
            level.getServer(),
            block,
            inventory,
            valleyToAccount,
            blockData.owner
          );
          blockData.putInt("valleyLastSettledDay", day);
          entity.setChanged();
        }
      }),
        blockInfo.rightClickOpensInventory();
      blockInfo.attachCapability(
        CapabilityBuilder.ITEM.blockEntity()
          .insertItem((blockEntity, slot, stack, simulate) =>
            blockEntity.inventory.insertItem(slot, stack, simulate)
          )
          .extractItem((blockEntity, slot, stack, simulate) =>
            blockEntity.inventory.extractItem(slot, stack, simulate)
          )
          .getSlotLimit((blockEntity, slot) => blockEntity.inventory.getSlotLimit(slot))
          .getSlots((blockEntity) => blockEntity.inventory.slots)
          .getStackInSlot((blockEntity, slot) => blockEntity.inventory.getStackInSlot(slot))
      );
    });
});
