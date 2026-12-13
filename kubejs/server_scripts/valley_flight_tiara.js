// Remove leftover tiaras from player inventories and Curios slots.
const ValleyFlightTiaraCurios = Java.loadClass("top.theillusivec4.curios.api.CuriosApi");

ServerEvents.tick((e) => {
  let rule = global.valleyFlightTiaraRules;
  let server = e.server;
  if (server.tickCount % Number(rule.checkInterval) !== 0) return;

  server.players.forEach((player) => {
    let removed = false;
    let inventory = player.inventory;
    for (let slot = 0; slot < inventory.getContainerSize(); slot++) {
      if (inventory.getItem(slot).id === rule.item) {
        inventory.setItem(slot, Item.empty);
        removed = true;
      }
    }

    let clearCurios = (stacks) => {
      for (let slot = 0; slot < stacks.getSlots(); slot++) {
        if (stacks.getStackInSlot(slot).id === rule.item) {
          stacks.setStackInSlot(slot, Item.empty);
          removed = true;
        }
      }
    };
    ValleyFlightTiaraCurios.getCuriosInventory(player).ifPresent((curios) => {
      curios.getCurios().values().forEach((handler) => {
        clearCurios(handler.getStacks());
        clearCurios(handler.getCosmeticStacks());
      });
    });

    if (removed) {
      let warningKey = `valleyFlightTiaraWarned_${player.uuid}`;
      if (!server.persistentData.getBoolean(warningKey)) {
        server.persistentData.putBoolean(warningKey, true);
        player.tell(Text.red("비행 티아라는 이 서버에서 쓸 수 없어요"));
      }
    }
  });
});
