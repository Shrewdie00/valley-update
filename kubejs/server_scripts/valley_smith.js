// Valley: the blacksmith repairs, upgrades and finds the player's tools (docs/decisions-tools.md, valley_smith_rules.js).
// Which tools: the item tag valley:wearing_tools (tools/tool_wear_list.py). Breaking, owners and the window are in the
// valley mod (tools/).
const ValleySmithUi = Java.loadClass("net.valley.companion.tools.SmithUi");
const ValleyToolOwner = Java.loadClass("net.valley.companion.tools.ToolOwner");
const ValleySmithMoney = Java.loadClass("net.valley.companion.Money");
const ValleySmithMenu = Java.loadClass("net.valley.companion.npc.NpcMenu");

const valleyRepairPrice = (id, tags, damage, max) => {
  let full = Number(global.valleyRepairPrices[global.valleyMaterialTier(id, tags, max)]);
  return damage >= max ? Math.ceil(full * Number(global.valleyRepairBrokenTimes)) : Math.max(1, Math.ceil(full * damage / max));
};

const valleyRepairPriceOf = (item) => {
  if (item.isEmpty() || !item.hasTag("valley:wearing_tools") || Number(item.getDamageValue()) <= 0) return 0;
  return valleyRepairPrice(String(item.id), (tag) => item.hasTag(tag), Number(item.getDamageValue()), Number(item.getMaxDamage()));
};

const valleyRepairShow = (player, notice, good, open) => {
  let inventory = player.getInventory();
  let window = new ValleySmithUi("REPAIR");
  for (let slot = 0; slot < inventory.getContainerSize(); slot++) {
    let item = inventory.getItem(slot);
    let price = valleyRepairPriceOf(item);
    if (price) window.row(slot, item, price, [], "", `valleysmith repair ${slot} ${price}`);
  }
  window.send(player, notice, good, open);
  return 1;
};

const valleySmithSound = (player) => player.server.runCommandSilent(
  `execute at ${player.username} run playsound minecraft:block.anvil.use player ${player.username} ~ ~ ~ 0.5`);

const valleyRepairTool = (player, slot, seenPrice) => {
  let inventory = player.getInventory();
  let item = slot >= 0 && slot < inventory.getContainerSize() ? inventory.getItem(slot) : null;
  let price = item ? valleyRepairPriceOf(item) : 0;
  if (!price || price !== seenPrice) return valleyRepairShow(player, "도구가 바뀌었어요. 다시 골라 주세요.", false, false);
  if (!ValleySmithMoney.pay(player, price)) return valleyRepairShow(player, "돈이 모자라요.", false, false);
  item.setDamageValue(0);
  inventory.setChanged();
  valleySmithSound(player);
  return valleyRepairShow(player, `말끔하게 고쳤어요! (-${global.formatPrice(price)}원)`, true, false);
};

// Every worn tool at once, at the total the window showed.
const valleyRepairAll = (player, seenTotal) => {
  let inventory = player.getInventory();
  let worn = [];
  let total = 0;
  for (let slot = 0; slot < inventory.getContainerSize(); slot++) {
    let item = inventory.getItem(slot);
    let price = valleyRepairPriceOf(item);
    if (!price) continue;
    worn.push(item);
    total += price;
  }
  if (!worn.length || total !== seenTotal) return valleyRepairShow(player, "도구가 바뀌었어요. 다시 눌러 주세요.", false, false);
  if (!ValleySmithMoney.pay(player, total)) return valleyRepairShow(player, "돈이 모자라요.", false, false);
  worn.forEach((item) => item.setDamageValue(0));
  inventory.setChanged();
  valleySmithSound(player);
  return valleyRepairShow(player, `도구 ${worn.length}개를 고쳤어요! (-${global.formatPrice(total)}원)`, true, false);
};

const valleyUpgradesOf = (player, item) =>
  item.isEmpty() || !ValleyToolOwner.isUpgradable(player, item) ? [] : global.valleyToolUpgrades[String(item.id)] || [];

const valleyUpgradeShow = (player, notice, good, open, upgradedSlot) => {
  let inventory = player.getInventory();
  let window = new ValleySmithUi("UPGRADE");
  let lines = (slot, item) => valleyUpgradesOf(player, item).forEach((step, index) => {
    let rule = valleyRestrictionOf(player, step[0]);
    window.upgradeRow(slot, item, ValleyToolOwner.upgraded(item, step[0]), Number(step[1]), step[2].map((id) => Item.of(id)),
      rule ? global.valleyRestrictionText(rule) : "", `valleysmith upgrade ${slot} ${index} ${item.id}`);
  });
  for (let slot = 0; slot < inventory.getContainerSize(); slot++) lines(slot, inventory.getItem(slot));
  window.send(player, notice, good, open, upgradedSlot === undefined ? -1 : upgradedSlot);
  return 1;
};

const valleyUpgradeTool = (player, slot, index, seenId) => {
  let inventory = player.getInventory();
  let item = slot >= 0 && slot < inventory.getContainerSize() ? inventory.getItem(slot) : null;
  let step = item && String(item.id) === seenId ? valleyUpgradesOf(player, item)[index] : null;
  if (!step) return valleyUpgradeShow(player, "도구가 바뀌었어요. 다시 골라 주세요.", false, false);
  let rule = valleyRestrictionOf(player, step[0]);
  if (rule) return valleyUpgradeShow(player, global.valleyRestrictionText(rule), false, false);
  let price = Number(step[1]);
  // Every material is a different item, one of each.
  let taken = step[2].map((id) => {
    for (let i = 0; i < inventory.getContainerSize(); i++) if (String(inventory.getItem(i).id) === String(id)) return i;
    return -1;
  });
  if (taken.indexOf(-1) >= 0) return valleyUpgradeShow(player, "재료가 모자라요.", false, false);
  if (price && !ValleySmithMoney.pay(player, price)) return valleyUpgradeShow(player, "돈이 모자라요.", false, false);
  taken.forEach((i) => inventory.removeItem(i, 1));
  let next = ValleyToolOwner.upgrade(player, item, step[0]);
  inventory.setItem(slot, next);
  valleySmithSound(player);
  if (global.valleyCelebrateGear(step[0])) valleyCelebrateItem(player, next);
  return valleyUpgradeShow(player, "더 좋은 도구가 됐어요!", true, false, slot);
};

const valleyFindPrice = (item) => {
  let max = Number(item.getMaxDamage());
  return valleyRepairPrice(String(item.id), (tag) => item.hasTag(tag), max, max);
};

const valleyFindShow = (player, notice, good, open) => {
  let window = new ValleySmithUi("FIND");
  ValleyToolOwner.lost(player).forEach((item) => window.row(-1, item, valleyFindPrice(item), [], "", `valleysmith find ${item.id}`));
  window.send(player, notice, good, open);
  return 1;
};

const valleyFindTool = (player, id) => {
  let found = null;
  ValleyToolOwner.lost(player).forEach((item) => {
    if (String(item.id) === id) found = item;
  });
  if (!found) return valleyFindShow(player, "잃어버린 도구가 아니에요.", false, false);
  if (player.getInventory().getFreeSlot() < 0) return valleyFindShow(player, "가방에 빈칸이 없어요.", false, false);
  let price = valleyFindPrice(found);
  if (!ValleySmithMoney.pay(player, price)) return valleyFindShow(player, "돈이 모자라요.", false, false);
  ValleyToolOwner.find(player, found);
  let parts = String(found.id).endsWith("fishing_rod") ? " 낚시 부품은 빼고 돌려줘요." : "";
  return valleyFindShow(player, `도구를 찾아 왔어요! (-${global.formatPrice(price)}원)${parts}`, true, false);
};

const valleyAtSmith = (ctx, fn) => {
  let player = ctx.source.player;
  if (!player) return 0;
  if (valleyNpcNear(player, "blacksmith")) {
    ValleyToolOwner.scan(player); // an old copy of a tool that was found again is gone before any work on it
    return fn(player);
  }
  player.tell(Text.red("대장장이에게 가서 말을 걸어 주세요."));
  return 0;
};

ServerEvents.commandRegistry((e) => {
  const { commands: Commands, arguments: Arguments } = e;
  const number = (ctx, name) => Number(Arguments.INTEGER.getResult(ctx, name));
  const text = (ctx, name) => String(Arguments.GREEDY_STRING.getResult(ctx, name));
  const int = (name) => Commands.argument(name, Arguments.INTEGER.create(e));
  const id = () => Commands.argument("id", Arguments.GREEDY_STRING.create(e));
  // A new window first (it gives back what the last one held), then its lines.
  const open = (kind, show) => (ctx) => valleyAtSmith(ctx, (player) => {
    ValleySmithMenu.open(player, kind);
    return show(player, "", true, true);
  });
  const again = (show) => (ctx) => valleyAtSmith(ctx, (player) => show(player, "", true, false));
  e.register(Commands.literal("valleysmith")
    .then(Commands.literal("repair")
      .executes(open("REPAIR", valleyRepairShow))
      .then(int("slot").then(int("price").executes((ctx) =>
        valleyAtSmith(ctx, (player) => valleyRepairTool(player, number(ctx, "slot"), number(ctx, "price")))))))
    .then(Commands.literal("repairall").then(int("price").executes((ctx) =>
      valleyAtSmith(ctx, (player) => valleyRepairAll(player, number(ctx, "price"))))))
    .then(Commands.literal("upgrade")
      .executes(open("UPGRADE", valleyUpgradeShow))
      .then(int("slot").then(int("index").then(id().executes((ctx) =>
        valleyAtSmith(ctx, (player) => valleyUpgradeTool(player, number(ctx, "slot"), number(ctx, "index"), text(ctx, "id"))))))))
    .then(Commands.literal("show")
      .then(Commands.literal("repair").executes(again(valleyRepairShow)))
      .then(Commands.literal("upgrade").executes(again(valleyUpgradeShow))))
    .then(Commands.literal("find")
      .executes(open("FIND", (player, message, ok, fresh) => {
        if (typeof valleyTutorialDid === "function") valleyTutorialDid(player, "find_tool");
        return valleyFindShow(player, message, ok, fresh);
      }))
      .then(id().executes((ctx) => valleyAtSmith(ctx, (player) => valleyFindTool(player, text(ctx, "id")))))));
});
