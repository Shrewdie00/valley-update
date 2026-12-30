const valleyRetiredInventoryItems = new Set(global.valleyBlockedAdditions);

function valleyIsRetiredStack(stack) {
  let id = String(stack.id);
  if (valleyRetiredInventoryItems.has(id)) return true;
  if (id !== "minecraft:enchanted_book" || !stack.nbt) return false;
  let enchantments = stack.nbt.getList("StoredEnchantments", 10);
  for (let index = 0; index < enchantments.size(); index++) {
    if (enchantments.getCompound(index).getString("id") === "moblassos:holding") return true;
  }
  return false;
}

// Old inventories and rewards from already-issued bounties can still contain these items.
function valleyClearRetiredInventoryItems(player) {
  let inventory = player.inventory;
  for (let slot = 0; slot < inventory.getContainerSize(); slot++) {
    if (valleyIsRetiredStack(inventory.getItem(slot))) {
      inventory.setItem(slot, Item.empty);
    }
  }
}

PlayerEvents.loggedIn((e) => valleyClearRetiredInventoryItems(e.player));
PlayerEvents.inventoryChanged((e) => {
  if (valleyIsRetiredStack(e.item)) valleyClearRetiredInventoryItems(e.player);
});

// Mineshafts in existing and new chunks can contain ready-placed TNT.
EntityEvents.spawned(["minecraft:tnt", "minecraft:tnt_minecart"], (e) => e.cancel());
