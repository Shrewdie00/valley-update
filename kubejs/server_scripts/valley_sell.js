// Use stack snapshots from the bag. same(otherStack) compares item and NBT.
// quote(stack) returns { unit, base, steps } or null. sellerOf(key) looks up the open shop.
// The arrow: only what the market (or the trader's price of the day) did, not quality, season or perks.
function valleySellTrend(price) {
  let before = price.base;
  for (let step of price.steps || []) {
    if (step.name === "시세" || step.name === "무역상 고정값") return Math.sign(step.unit - before);
    before = step.unit;
  }
  return 0;
}

function valleySellLines(slots, quote, sellerOf) {
  let lines = [];
  slots.forEach((slot) => {
    let count = Number(slot.count);
    if (!(count > 0)) return;
    let key = String(slot.key);
    let seller = sellerOf(key);
    if (!seller) return;

    let existing = lines.find((line) => line.key === key && slot.same(line.stack));
    if (existing) {
      existing.slots.push(slot.slot);
      existing.slotCounts.push(count);
      existing.count += count;
      return;
    }

    let price = quote(slot.stack);
    if (!price || !Number.isFinite(price.unit) || price.unit < 0) return;
    lines.push({
      key: key,
      stack: slot.stack,
      slots: [slot.slot],
      slotCounts: [count],
      count: count,
      unit: price.unit,
      shared: price.shared === undefined ? price.unit : price.shared,
      base: price.base,
      steps: price.steps,
      category: seller.category,
      trend: valleySellTrend(price),
    });
  });
  return lines;
}

function valleySellSameLine(previous, current) {
  if (previous.key !== current.key || String(previous.stack.id) !== String(current.stack.id)) return false;
  if (previous.slots.length !== current.slots.length || !previous.slots.every((slot, index) => slot === current.slots[index])) {
    return false;
  }
  if (!previous.slotCounts.every((count, index) => count === current.slotCounts[index])) return false;
  if (typeof ValleySellItemStack !== "undefined" && ValleySellItemStack) {
    return ValleySellItemStack.isSameItemSameTags(previous.stack, current.stack);
  }
  let oldNbt = previous.stack.nbt;
  let newNbt = current.stack.nbt;
  if (oldNbt && typeof oldNbt.equals === "function") {
    return !!newNbt && oldNbt.equals(newNbt);
  }
  return String(previous.stack.nbtString) === String(current.stack.nbtString);
}

function valleySellReject(message) {
  return { ok: false, message: message, paid: 0, debt: 0 };
}

function valleySellPerform(session, lineIndex, count, requestId, io) {
  if (!Number.isSafeInteger(requestId) || requestId < 0 ||
      (session.lastRequest != null && requestId <= session.lastRequest)) {
    return valleySellReject("");
  }
  session.lastRequest = requestId;
  if (!io.inRange()) return valleySellReject("너무 멀어요");

  let previous = Number.isInteger(lineIndex) && lineIndex >= 0 ? session.lines[lineIndex] : null;
  if (!previous) return valleySellReject("팔 물건을 다시 골라 주세요");
  if (!Number.isSafeInteger(count) || count < 1) return valleySellReject("수량을 다시 확인해 주세요");
  if (count > previous.count) return valleySellReject("가진 수보다 많이 팔 수 없어요");

  let current = io.currentLines().find((line) => valleySellSameLine(previous, line));
  if (!current || current.count !== previous.count) {
    return valleySellReject("가방이 바뀌었어요. 다시 확인해 주세요");
  }
  if (previous.unit !== current.unit) return valleySellReject("값이 바뀌었어요. 다시 확인해 주세요");

  let total = global.valleySellTotal(current.unit, count);
  if (!io.canDeposit(total)) return valleySellReject("계좌에 더 넣을 수 없어요");
  let name = current.stack.getHoverName(); // sent as a component: the server itself only knows English names
  if (io.take(current, count) === false) return valleySellReject("가방이 바뀌었어요. 다시 확인해 주세요");
  // The wandering trader has no market or debt handling: its IO passes null for both.
  if (io.record) io.record(String(current.stack.id), count); // market prices are kept per item id, not per variant
  let settlement = io.settle ? io.settle(total) : { paid: 0, rest: total };
  if (settlement.rest > 0) io.deposit(settlement.rest);

  return {
    ok: true,
    name: name,
    message: `${count}개를 팔았어요 (+${global.formatPrice(total)}원)`,
    paid: settlement.rest,
    debt: settlement.paid,
  };
}

function valleySellCap(unit, shopPrice) {
  return shopPrice > 0 ? Math.min(unit, shopPrice) : unit;
}

// The wandering trader never pays more than a shop asks, so bought goods cannot be sold back at a profit.
function valleyTraderUnit(item, base, mult) {
  return valleySellCap(global.valleyTraderPayout(base, Number(mult), 1), Number(ValleySellShopData.cashUnitPrice(Item.of(item))));
}

const ValleySellSessions = typeof Java === "undefined" ? null : Java.loadClass("net.valley.companion.shop.ShopSessions");
const ValleySellShopData = typeof Java === "undefined" ? null : Java.loadClass("io.github.chakyl.societytrading.util.ShopData");
const ValleySellItemStack = typeof Java === "undefined" ? null : Java.loadClass("net.minecraft.world.item.ItemStack");
const ValleySellTag = typeof Java === "undefined" ? null : Java.loadClass("net.minecraft.nbt.CompoundTag");
const ValleySellList = typeof Java === "undefined" ? null : Java.loadClass("java.util.ArrayList");
const ValleySellRow = typeof Java === "undefined" ? null : Java.loadClass("net.valley.companion.shop.SellViewPacket$SellRow");
const ValleySellPriceStep = typeof Java === "undefined" ? null : Java.loadClass("net.valley.companion.shop.SellViewPacket$PriceStep");
const ValleySellViewPacket = typeof Java === "undefined" ? null : Java.loadClass("net.valley.companion.shop.SellViewPacket");
const ValleySellResultPacket = typeof Java === "undefined" ? null : Java.loadClass("net.valley.companion.shop.ShopResultPacket");
const ValleySellNetwork = typeof Java === "undefined" ? null : Java.loadClass("net.valley.companion.Network");

function valleySellBag(player) {
  let slots = [];
  for (let i = 0; i < 36; i++) {
    let actual = player.inventory.getItem(i);
    if (actual.isEmpty()) continue;
    let stack = actual.copy();
    slots.push({
      slot: i,
      stack: stack,
      key: global.valleySellKey(String(stack.id), stack.nbt),
      count: Number(stack.count),
      same: (other) => ValleySellItemStack.isSameItemSameTags(stack, other),
    });
  }
  return slots;
}

function valleySellCurrentLines(player, seller) {
  if (seller === "wandering_trader") {
    let quotes = new Map();
    valleyTraderItems().forEach((entry) => {
      let trade = global.trades.get(entry.item);
      if (!trade) return;
      let base = Number(trade.value);
      let unit = valleyTraderUnit(entry.item, base, entry.mult);
      if (Number.isFinite(unit) && unit > 0) {
        let steps = unit === base ? [] : [{ name: "무역상 고정값", unit: unit }];
        quotes.set(entry.item, { unit: unit, base: base, steps: steps });
      }
    });
    let lines = valleySellLines(valleySellBag(player),
      (stack) => quotes.get(String(stack.id)),
      (key) => quotes.has(key) ? { category: "" } : null);
    quotes.forEach((price, key) => {
      if (lines.some((line) => line.key === key)) return;
      lines.push({ key: key, stack: Item.of(key).copy(), slots: [], slotCounts: [], count: 0, unit: price.unit, shared: price.unit,
        base: price.base, steps: price.steps, category: "", trend: valleySellTrend(price) });
    });
    return lines;
  }

  let data = global.valleyShippingPlayerData(player);
  return valleySellLines(valleySellBag(player), (stack) => valleySellQuote(stack, data), (key) => {
    let entry = global.valleySellerOf(key);
    return entry && String(entry.shop) === seller ? entry : null;
  });
}

function valleySellQuote(stack, data, previewSeason) {
  let quote = global.valleyShippingQuote(stack, data.attributes, data.stages, previewSeason);
  if (quote == null) return null;
  let currentCap = Number(ValleySellShopData.cashUnitPrice(stack));
  let id = String(stack.id);
  let formerCap = Number(global.valleyFormerBlacksmithCaps[id]);
  // Match a plain result exactly as ShopData did for the old offer.
  if (formerCap > 0 && !ValleySellItemStack.isSameItemSameTags(stack, Item.of(id))) formerCap = 0;
  let capped = (value) => valleySellCap(valleySellCap(value, currentCap), formerCap);
  let unit = capped(quote.unit);
  if (unit !== quote.unit) quote.steps.push({ name: "상점 값 상한", unit: unit });
  // The list's price is the server's, the same for everyone: no job, attribute or perk bonuses.
  let common = global.valleyShippingQuote(stack, [], [], previewSeason);
  return { unit: unit, shared: capped(common.unit), base: quote.base, steps: quote.steps };
}

function valleySellSendView(player, lines, lastRequest) {
  let rows = new ValleySellList();
  lines.forEach((line) => {
    let steps = new ValleySellList();
    line.steps.forEach((step) => steps.add(new ValleySellPriceStep(step.name, step.unit)));
    rows.add(new ValleySellRow(line.stack, line.count, line.unit, line.trend, line.category, line.base, steps, line.shared));
  });
  let account = global.valleyOwnerAccount(player.uuid);
  ValleySellSessions.setSellSnapshot(player, { lines: lines, lastRequest: lastRequest });
  ValleySellNetwork.toPlayer(player, new ValleySellViewPacket(rows, Math.min(2147483647, valleySellBalance(account))));
}

function valleySellBalance(account) {
  if (!account) return 0;
  let balance = Number(account.getBalance());
  // Numismatics keeps funds above its display ceiling in a separate field.
  return balance + Number(account.save(new ValleySellTag()).getLong("AdditionalBalance"));
}

function valleySellView(player) {
  let seller = String(ValleySellSessions.sellerId(player));
  if (!valleySellIsSeller(seller)) return 0;
  valleySellSendView(player, valleySellCurrentLines(player, seller), -1);
  return 1;
}

function valleySellIsSeller(seller) {
  return seller === "wandering_trader" || Object.prototype.hasOwnProperty.call(global.valleySellers, seller);
}

function valleySellTake(player, line, count) {
  let inventory = player.inventory;
  let changes = [];
  let left = count;
  for (let i = 0; i < line.slots.length; i++) {
    let stack = inventory.getItem(line.slots[i]);
    if (!ValleySellItemStack.isSameItemSameTags(stack, line.stack) || Number(stack.count) !== line.slotCounts[i]) return false;
    let take = Math.min(left, Number(stack.count));
    if (take > 0) changes.push({ stack: stack, take: take });
    left -= take;
  }
  if (left !== 0) return false;
  changes.forEach((change) => change.stack.shrink(change.take));
  inventory.setChanged();
  player.containerMenu.broadcastChanges();
  return true;
}

function valleySellRun(player, index, count, requestId) {
  let seller = String(ValleySellSessions.sellerId(player));
  if (!valleySellIsSeller(seller)) return 0;
  index = Number(index);
  count = Number(count);
  requestId = Number(requestId);
  if (!Number.isSafeInteger(index) || index < 0 || index >= 4096 ||
      !Number.isSafeInteger(count) || count < 1 || count > 2304 ||
      !Number.isSafeInteger(requestId) || requestId < 0 || requestId > 2147483647 ||
      !ValleySellSessions.claimSellRequest(player, requestId)) return 0;

  let session = ValleySellSessions.getSellSnapshot(player) || { lines: [], lastRequest: -1 };
  let trader = seller === "wandering_trader";
  let uuid = String(player.uuid);
  let account;
  let result = valleySellPerform(session, index, count, requestId, {
    inRange: () => String(ValleySellSessions.sellerId(player)) === seller,
    currentLines: () => valleySellCurrentLines(player, seller),
    canDeposit: (amount) => {
      if (!Number.isSafeInteger(amount) || amount < 0 || amount > 2147483647) return false;
      account = global.valleyOwnerAccountOrCreate(uuid);
      return account && valleySellBalance(account) + amount <= 2147483647;
    },
    take: (line, amount) => valleySellTake(player, line, amount),
    record: trader ? null : (id, amount) => global.valleyMarketRecordSale(id, amount),
    settle: trader ? null : (amount) => global.valleySettleDebt(player.server, uuid, amount),
    deposit: (amount) => account.deposit(amount),
  });
  if (!result.message) return 0;
  let detail = result.debt > 0 ? "빚 " + global.formatPrice(result.debt) + "원을 갚았어요" : "";
  let message = result.name ? Text.of("").append(result.name).append(" " + result.message) : Text.of(result.message);
  ValleySellNetwork.toPlayer(player, new ValleySellResultPacket(requestId, result.ok, message, Text.of(detail)));
  valleySellSendView(player, valleySellCurrentLines(player, seller), requestId);
  if (result.ok) ValleySellSessions.refreshBuy(player);
  if (result.ok && typeof valleyTutorialDid === "function") valleyTutorialDid(player, `sell_${seller}`);
  return result.ok ? 1 : 0;
}

if (typeof ServerEvents !== "undefined") {
  // Server scripts are evaluated both at startup and on /reload.
  let valleySellSellers = new ValleySellList();
  Object.keys(global.valleySellers).forEach((seller) => valleySellSellers.add(seller));
  ValleySellSessions.setSellers(valleySellSellers);

  ServerEvents.commandRegistry((event) => {
    let commands = event.commands;
    let integers = Java.loadClass("com.mojang.brigadier.arguments.IntegerArgumentType");
    let sell = commands.literal("sell").then(commands.argument("index", integers.integer(0, 4095))
      .then(commands.argument("count", integers.integer(1, 2304))
        .then(commands.argument("requestId", integers.integer(0))
          .executes((ctx) => valleySellRun(ctx.source.player, integers.getInteger(ctx, "index"),
            integers.getInteger(ctx, "count"), integers.getInteger(ctx, "requestId"))))));
    event.register(commands.literal("valleysell").requires((source) => !!source.player)
      .then(commands.literal("view").executes((ctx) => valleySellView(ctx.source.player)))
      .then(sell));
  });
}
