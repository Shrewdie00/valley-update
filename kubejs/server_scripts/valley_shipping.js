// Valley: a one-time estimate after putting goods in your own shipping bin.
const valleyShippingSessions = new Map();
const valleyShippingHintKey = "valleyFirstShipmentHint";
const valleyShippingStackKey = (stack) => `${stack.id}|${stack.nbtString}`;

const valleyShippingCounts = (inventory) => {
  let counts = new Map();
  for (let i = 0; i < inventory.getSlots(); i++) {
    let stack = inventory.getStackInSlot(i);
    let count = Number(stack.count);
    if (!count) continue;
    let key = valleyShippingStackKey(stack);
    counts.set(key, (counts.get(key) || 0) + count);
  }
  return counts;
};

const valleyShippingValue = (inventory, data) => global.processShippingBinInventory(
  inventory, inventory.getSlots(), data.attributes || [], data.stages || [], false, true
).calculatedValue;

// Both pack bins open a kubejs:menu backed by the block entity's InventoryAttachment.
PlayerEvents.inventoryOpened("kubejs:menu", (e) => {
  let player = e.player;
  let uuid = String(player.uuid);
  if (player.persistentData.getBoolean(valleyShippingHintKey)) return;
  let inventory = e.inventoryContainer.guiData.inventory;
  let entity = inventory.blockEntity;
  if (!entity) return;
  let id = String(entity.block.id);
  let smart = id === "shippingbin:smart_shipping_bin";
  if ((!smart && id !== "shippingbin:basic_shipping_bin") || String(entity.data.getString("owner")) !== uuid) return;
  valleyShippingSessions.set(uuid, {
    entity: entity, inventory: inventory, smart: smart, bin: valleyShippingCounts(inventory), bag: valleyShippingCounts(player.inventory),
  });
});

PlayerEvents.inventoryClosed("kubejs:menu", (e) => {
  let player = e.player;
  let uuid = String(player.uuid);
  let session = valleyShippingSessions.get(uuid);
  valleyShippingSessions.delete(uuid);
  if (!session || player.persistentData.getBoolean(valleyShippingHintKey)) return;
  let { entity, inventory, smart } = session;
  if (entity.isRemoved() || String(entity.data.getString("owner")) !== uuid) return;

  // Match gains in the bin to losses from the player's inventory. Moving stacks within
  // the bin or a hopper adding items does not count as a player's shipment.
  let bag = valleyShippingCounts(player.inventory);
  let added = [];
  for (let i = 0; i < inventory.getSlots(); i++) {
    let stack = inventory.getStackInSlot(i);
    let count = Number(stack.count);
    if (!count) continue;
    let key = valleyShippingStackKey(stack);
    let inBinBefore = session.bin.get(key) || 0;
    session.bin.set(key, Math.max(0, inBinBefore - count));
    let inBagBefore = session.bag.get(key) || 0;
    let shipped = Math.min(count - inBinBefore, inBagBefore - (bag.get(key) || 0));
    if (shipped <= 0) continue;
    added.push(stack.withCount(shipped));
    session.bag.set(key, inBagBefore - shipped);
  }
  if (!added.length || !(valleyShippingValue({
    getSlots: () => added.length, getStackInSlot: (i) => added[i],
  }, entity.data) > 0)) return;

  let total = valleyShippingValue(inventory, entity.data);
  let estimate = Math.max(0, Math.round(total - valleyDebtGet(player.server, uuid)));
  let when = smart ? "이 상자는 자동으로 정산해요. " : "내일 아침 ";
  let detail = estimate > 0
    ? `${when}약 ${global.formatPrice(estimate)}원이 계좌로 들어와요.`
    : "출하 대금은 빚을 갚는 데 쓰여요.";
  player.persistentData.putBoolean(valleyShippingHintKey, true);
  player.tell(Text.green("출하했어요!").append(Text.gray(` ${detail}`)));
});

PlayerEvents.loggedOut((e) => valleyShippingSessions.delete(String(e.player.uuid)));
