// Valley: the player market kept by the NPC 하루 (docs/superpowers/specs/2026-12-24-bazaar-and-cleanup-design.md).
// A listing is a stack for one price. It sells while the seller is away; unsold after 7 real days, only the seller can
// take it back. The window is in the valley mod (bazaar/). Data: server.persistentData.valleyBazaar {id: listing}.
const ValleyBazaarUi = Java.loadClass("net.valley.companion.bazaar.BazaarUi");
const ValleyBazaarTag = Java.loadClass("net.minecraft.nbt.CompoundTag");
const ValleyBazaarStack = Java.loadClass("net.minecraft.world.item.ItemStack");
const ValleyBazaarOwner = Java.loadClass("net.valley.companion.tools.ToolOwner");
const ValleyBazaarMoney = Java.loadClass("net.valley.companion.Money");

const valleyBazaarSlots = 9;
const valleyBazaarDays = 7;
const valleyBazaarFeePercent = 5;
const valleyBazaarTopPrice = 1000000000;
const valleyBazaarTabs = new Map(); // player uuid -> the tab their window shows

const valleyBazaarData = (server) => {
  if (!server.persistentData.contains("valleyBazaar")) server.persistentData.put("valleyBazaar", new ValleyBazaarTag());
  return server.persistentData.getCompound("valleyBazaar");
};

// [{ id, entry }], newest first.
const valleyBazaarList = (server) => {
  let data = valleyBazaarData(server);
  let found = [];
  data.getAllKeys().forEach((id) => found.push({ id: String(id), entry: data.getCompound(String(id)) }));
  found.sort((a, b) => Number(b.entry.getLong("expires")) - Number(a.entry.getLong("expires")));
  return found;
};

const valleyBazaarExpired = (entry) => Number(entry.getLong("expires")) <= Date.now();

const valleyBazaarLeft = (entry) => {
  let left = Number(entry.getLong("expires")) - Date.now();
  if (left <= 0) return "기간이 지났어요";
  let hours = Math.ceil(left / 3600000);
  return hours > 24 ? `${Math.ceil(hours / 24)}일 남음` : `${hours}시간 남음`;
};

const valleyBazaarNet = (price) => price - Math.floor(price * valleyBazaarFeePercent / 100);

const valleyBazaarShow = (player, tab, notice, good, open) => {
  valleyBazaarTabs.set(String(player.uuid), tab);
  let ui = new ValleyBazaarUi(tab);
  let me = String(player.uuid);
  if (tab === "sell") {
    let inventory = player.getInventory();
    for (let slot = 0; slot < 36; slot++) {
      let item = inventory.getItem(slot);
      if (!item.isEmpty()) {
        ui.row(String(slot), item, 0, "", ValleyBazaarOwner.isBound(item) ? "주인이 있는 도구는 못 올려요" : "");
      }
    }
  } else {
    valleyBazaarList(player.server).forEach((listing) => {
      let entry = listing.entry;
      let mine = String(entry.getString("seller")) === me;
      if (tab === "mine" ? !mine : valleyBazaarExpired(entry)) return;
      ui.row(listing.id, ValleyBazaarStack.of(entry.getCompound("item")), Number(entry.getInt("price")),
        tab === "mine" ? valleyBazaarLeft(entry) : `${entry.getString("name")} · ${valleyBazaarLeft(entry)}`,
        tab === "buy" && mine ? "내가 올린 물건이에요" : "");
    });
  }
  ui.send(player, notice, good, open);
  return 1;
};

const valleyBazaarPost = (player, slot, count, price) => {
  let refuse = (message) => valleyBazaarShow(player, "sell", message, false, false);
  let inventory = player.getInventory();
  let item = slot >= 0 && slot < 36 ? inventory.getItem(slot) : null;
  if (!item || item.isEmpty()) return refuse("올릴 물건을 다시 골라 주세요.");
  if (ValleyBazaarOwner.isBound(item)) return refuse("주인이 있는 도구는 못 올려요.");
  if (!(count >= 1 && count <= Number(item.getCount()))) return refuse("수량을 다시 확인해 주세요.");
  if (!(price >= 1 && price <= valleyBazaarTopPrice)) return refuse("값을 다시 확인해 주세요.");
  let me = String(player.uuid);
  if (valleyBazaarList(player.server).filter((l) => String(l.entry.getString("seller")) === me).length >= valleyBazaarSlots) {
    return refuse(`한 사람은 ${valleyBazaarSlots}칸까지 올릴 수 있어요.`);
  }
  let put = item.copy();
  put.setCount(count);
  let data = valleyBazaarData(player.server);
  let id = `${Date.now()}`;
  while (data.contains(id)) id = `${id}0`;
  let entry = new ValleyBazaarTag();
  entry.putString("seller", me);
  entry.putString("name", String(player.username));
  entry.put("item", put.save(new ValleyBazaarTag()));
  entry.putInt("price", price);
  entry.putLong("expires", Date.now() + valleyBazaarDays * 24 * 60 * 60 * 1000);
  data.put(id, entry);
  item.shrink(count);
  inventory.setChanged();
  return valleyBazaarShow(player, "sell", `올렸어요! 팔리면 ${global.formatPrice(valleyBazaarNet(price))}원을 받아요.`, true, false);
};

const valleyBazaarBuy = (player, id, shownPrice) => {
  let refuse = (message) => valleyBazaarShow(player, "buy", message, false, false);
  let data = valleyBazaarData(player.server);
  let entry = data.contains(id) ? data.getCompound(id) : null;
  if (!entry || valleyBazaarExpired(entry)) return refuse("이미 팔렸거나 내려간 물건이에요.");
  let seller = String(entry.getString("seller"));
  if (seller === String(player.uuid)) return refuse("내가 올린 물건이에요.");
  let price = Number(entry.getInt("price"));
  if (price !== shownPrice) return refuse("값이 바뀌었어요. 다시 골라 주세요.");
  if (player.getInventory().getFreeSlot() < 0) return refuse("가방에 빈칸을 만들어 주세요.");
  let account = global.valleyOwnerAccountOrCreate(seller);
  if (!account) return refuse("지금은 살 수 없어요. 관리자에게 알려 주세요.");
  if (!ValleyBazaarMoney.pay(player, price)) return refuse("돈이 모자라요.");
  data.remove(id);
  let item = ValleyBazaarStack.of(entry.getCompound("item"));
  player.give(item);
  let net = valleyBazaarNet(price);
  let settled = global.valleySettleDebt(player.server, seller, net);
  if (settled.rest > 0) account.deposit(settled.rest);
  let online = player.server.getPlayer(String(entry.getString("name")));
  if (online) online.tell(Text.gold(`장터에 올린 물건이 팔렸어요! +${global.formatPrice(net)}원`));
  return valleyBazaarShow(player, "buy", `샀어요! (-${global.formatPrice(price)}원)`, true, false); // the item's name would be English here
};

// Take a listing back: the seller only, sold or not yet.
const valleyBazaarCancel = (player, id) => {
  let refuse = (message) => valleyBazaarShow(player, "mine", message, false, false);
  let data = valleyBazaarData(player.server);
  let entry = data.contains(id) ? data.getCompound(id) : null;
  if (!entry || String(entry.getString("seller")) !== String(player.uuid)) return refuse("이미 팔렸거나 없는 물건이에요.");
  if (player.getInventory().getFreeSlot() < 0) return refuse("가방에 빈칸을 만들어 주세요.");
  data.remove(id);
  player.give(ValleyBazaarStack.of(entry.getCompound("item")));
  return valleyBazaarShow(player, "mine", "물건을 돌려받았어요.", true, false);
};

const valleyAtBazaar = (ctx, fn) => {
  let player = ctx.source.player;
  if (!player) return 0;
  if (valleyNpcNear(player, "bazaar")) return fn(player);
  player.tell(Text.red("장터지기에게 가서 말을 걸어 주세요."));
  return 0;
};

ServerEvents.commandRegistry((e) => {
  const { commands: Commands, arguments: Arguments } = e;
  const word = (name) => Commands.argument(name, Arguments.WORD.create(e));
  const int = (name) => Commands.argument(name, Arguments.INTEGER.create(e));
  const text = (ctx, name) => String(Arguments.WORD.getResult(ctx, name));
  const number = (ctx, name) => Number(Arguments.INTEGER.getResult(ctx, name));
  const tabOf = (player) => valleyBazaarTabs.get(String(player.uuid)) || "buy";
  e.register(Commands.literal("valleybazaar")
    .then(Commands.literal("open").executes((ctx) => valleyAtBazaar(ctx, (player) => {
      Java.loadClass("net.valley.companion.npc.NpcMenu").open(player, "BAZAAR");
      return valleyBazaarShow(player, "buy", "", true, true);
    })))
    .then(Commands.literal("refresh").executes((ctx) => valleyAtBazaar(ctx, (player) =>
      valleyBazaarShow(player, tabOf(player), "", true, false))))
    .then(Commands.literal("view").then(word("tab").executes((ctx) => valleyAtBazaar(ctx, (player) => {
      let tab = text(ctx, "tab");
      return ["buy", "mine", "sell"].indexOf(tab) >= 0 ? valleyBazaarShow(player, tab, "", true, false) : 0;
    }))))
    .then(Commands.literal("buy").then(word("id").then(int("price").executes((ctx) => valleyAtBazaar(ctx, (player) =>
      valleyBazaarBuy(player, text(ctx, "id"), number(ctx, "price")))))))
    .then(Commands.literal("cancel").then(word("id").executes((ctx) => valleyAtBazaar(ctx, (player) =>
      valleyBazaarCancel(player, text(ctx, "id"))))))
    .then(Commands.literal("post").then(int("slot").then(int("count").then(int("price").executes((ctx) =>
      valleyAtBazaar(ctx, (player) => valleyBazaarPost(player, number(ctx, "slot"), number(ctx, "count"),
        number(ctx, "price"))))))))
  );
});
