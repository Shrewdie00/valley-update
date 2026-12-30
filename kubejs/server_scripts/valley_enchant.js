// Valley: the enchanter raises the enchantments of the item in the window's slot (docs/decisions-enchanting.md).
// Prices, rates and the list: startup_scripts/valley_enchant_rules.js. The window is in the valley mod (enchant/).

const ValleyEnchantMenu = Java.loadClass("net.valley.companion.npc.NpcMenu");

// The lowest common book of at least this level in the inventory: { slot, level }, or null.
const valleyEnchantBookIn = (inventory, from) => {
  for (let level = from; level <= Number(global.valleyEnchantTopLevel); level++) {
    for (let slot = 0; slot < inventory.getContainerSize(); slot++) {
      if (String(inventory.getItem(slot).id) === global.valleyEnchantBook(level)) return { slot: slot, level: level };
    }
  }
  return null;
};

// What can be raised on this item: [{ id, enchantment, level }], cheapest grade first.
const valleyEnchantsFor = (item) => {
  if (item.isEmpty() || Number(item.getCount()) !== 1 || String(item.id) === "minecraft:enchanted_book") return [];
  let registry = Java.loadClass("net.minecraftforge.registries.ForgeRegistries").ENCHANTMENTS;
  let ResourceLocation = Java.loadClass("net.minecraft.resources.ResourceLocation");
  let actual = Java.loadClass("net.minecraft.world.item.enchantment.EnchantmentHelper").getEnchantments(item);
  let found = [];
  Object.keys(global.valleyEnchantShop).forEach((id) => {
    let enchantment = registry.getValue(new ResourceLocation(id));
    if (!enchantment) return;
    let level = Number(actual.getOrDefault(enchantment, 0));
    if (level === 0 && (!enchantment.canEnchant(item) ||
        actual.keySet().stream().anyMatch((other) => !enchantment.isCompatibleWith(other)))) return;
    found.push({ id: id, enchantment: enchantment, level: level });
  });
  return found;
};

// result: "won" or "lost" right after a try (the window plays its effect before showing it), otherwise "".
const valleyEnchantShow = (player, notice, good, open, result) => {
  let inventory = player.getInventory();
  let rows = valleyEnchantsFor(ValleyEnchantMenu.input(player, "ENCHANT")).map((entry) => {
    let grade = Number(global.valleyEnchantShop[entry.id].grade);
    let step = global.valleyEnchantStep(entry.id, entry.level);
    let book = step && valleyEnchantBookIn(inventory, Number(step.bookFrom));
    let info = global.valleyEnchantInfo[entry.id];
    return {
      icon: info.icon, what: info.what, now: entry.level ? String(info.value(entry.level)) : "아직 없어요",
      after: step ? String(info.value(Number(step.next))) : "",
      id: entry.id, name: String(entry.enchantment.getDescriptionId()), level: entry.level,
      grade: grade, gradeName: String(global.valleyEnchantGrades[grade].name),
      next: step ? step.next : 0, rate: step ? step.rate : 0, price: step ? step.price : 0,
      bookPrice: step ? step.bookPrice : 0, bookFrom: step ? step.bookFrom : 0,
      book: book ? book.level : 0,
    };
  });
  let balance = Number(Java.loadClass("net.valley.companion.Money").balance(player));
  let Packet = Java.loadClass("net.valley.companion.enchant.OpenEnchantScreenPacket");
  Java.loadClass("net.valley.companion.Network").toPlayer(player,
    new Packet(JSON.stringify({ rows: rows, notice: notice, good: good, result: result || "" }), balance, open));
  return 1;
};

// One try at the step the window showed. bookLevel: the common book to spend, 0 = none.
const valleyEnchantTry = (player, id, shownLevel, bookLevel, rng) => {
  let refuse = (message) => {
    valleyEnchantShow(player, message, false, false);
    return 0;
  };
  let item = ValleyEnchantMenu.input(player, "ENCHANT");
  let entry = valleyEnchantsFor(item).filter((row) => row.id === id)[0];
  let step = entry && global.valleyEnchantStep(id, entry.level);
  if (!step || step.next !== shownLevel) return refuse("장비가 바뀌었어요. 다시 골라 주세요.");
  let inventory = player.getInventory();
  let book = null;
  if (bookLevel) {
    book = bookLevel >= Number(step.bookFrom) ? valleyEnchantBookIn(inventory, bookLevel) : null;
    if (!book || book.level !== bookLevel) return refuse("공용 책이 없어요. 다시 골라 주세요.");
  }
  if (!Java.loadClass("net.valley.companion.Money").pay(player, book ? step.bookPrice : step.price)) return refuse("돈이 모자라요.");
  if (book) inventory.removeItem(book.slot, 1);
  if (typeof valleyTutorialDid === "function") valleyTutorialDid(player, "enchant"); // paid: success or not
  let won = rng() * 100 < step.rate;
  if (won) {
    // Written to the item itself: in game Rhino picked Integer.valueOf(String) for a number and failed after the payment.
    // KubeJS's enchant() hands back a copy, so a new enchantment has to be put back in the slot.
    if (entry.level === 0) ValleyEnchantMenu.put(player, "ENCHANT", item.enchant(entry.enchantment, step.next));
    else item.getEnchantmentTags().forEach((tag) => { if (String(tag.getString("id")) === id) tag.putShort("lvl", step.next); });
  }
  inventory.setChanged();
  return valleyEnchantShow(player, won ? "성공했어요!" : "아쉽게 실패했어요. 단계는 그대로예요.", won, false, won ? "won" : "lost");
};

const valleyAtEnchanter = (ctx, fn) => {
  let player = ctx.source.player;
  if (!player) return 0;
  if (valleyNpcNear(player, "enchanter")) return fn(player);
  player.tell(Text.red("마법부여사에게 가서 말을 걸어 주세요."));
  return 0;
};

ServerEvents.commandRegistry((e) => {
  const { commands: Commands, arguments: Arguments } = e;
  const int = (name) => Commands.argument(name, Arguments.INTEGER.create(e));
  const number = (ctx, name) => Number(Arguments.INTEGER.getResult(ctx, name));
  e.register(Commands.literal("valleyenchant")
    .then(Commands.literal("open").executes((ctx) => valleyAtEnchanter(ctx, (player) => {
      ValleyEnchantMenu.open(player, "ENCHANT");
      return valleyEnchantShow(player, "", true, true);
    })))
    .then(Commands.literal("show").executes((ctx) => valleyAtEnchanter(ctx, (player) => valleyEnchantShow(player, "", true, false))))
    .then(Commands.literal("try").then(int("level").then(int("book").then(Commands.argument("id", Arguments.GREEDY_STRING.create(e))
      .executes((ctx) => valleyAtEnchanter(ctx, (player) => valleyEnchantTry(player, String(Arguments.GREEDY_STRING.getResult(ctx, "id")),
        number(ctx, "level"), number(ctx, "book"), Math.random))))))));
});
