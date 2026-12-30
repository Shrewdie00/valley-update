global.valleyMachineFuel = "minecraft:redstone";
global.valleyMachineFuelCapacity = 64;
global.valleyHandFueledMachines = ["society:mana_sprinkler", "society:mana_milker"];
global.valleyInventoryFueledMachines = [
  "society:artisan_hopper",
  "society:mini_artisan_hopper",
  "society:auto_grabber",
  "society:fish_pond_basket",
  "society:fish_pond_hatchery",
];

global.valleyInventoryRedstone = (inventory) => {
  if (!inventory) return 0;
  let total = 0;
  for (let i = 0; i < inventory.getSlots(); i++) {
    let stack = inventory.getStackInSlot(i);
    if (String(stack.id) === global.valleyMachineFuel) total += Number(stack.count);
  }
  return total;
};

global.valleyHasMachineFuel = (inventory) =>
  global.inventoryHasItems(inventory, global.valleyMachineFuel, 1) === 1;
global.valleyConsumeMachineFuel = (inventory) =>
  global.useInventoryItems(inventory, global.valleyMachineFuel, 1) === 1;

global.valleyStoredRedstone = (entity) => Number(entity.persistentData.getInt("valleyRedstone"));

global.valleyAddStoredRedstone = (entity, offered) => {
  let stored = global.valleyStoredRedstone(entity);
  let added = Math.min(offered, global.valleyMachineFuelCapacity - stored);
  if (added <= 0) return 0;
  entity.persistentData.putInt("valleyRedstone", stored + added);
  entity.setChanged();
  return added;
};

global.valleyUseStoredRedstone = (entity) => {
  let stored = global.valleyStoredRedstone(entity);
  if (stored <= 0) return false;
  entity.persistentData.putInt("valleyRedstone", stored - 1);
  entity.setChanged();
  return true;
};

// The artisan hopper skill book: 5% per day the product took.
global.valleyHopperSavesFuel = (hasSkill, stage, roll) => hasSkill && roll < Number(stage || 0) * 0.05;
