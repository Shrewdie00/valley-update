// Valley: the fisher fills the player's air tanks for money (Create's spinning refill went with its machines).
// The price is global.valleyAirPrice, per tank (startup_scripts/valley_npc_talk_rules.js).
// The amount is the item's "Air" number. Create's BacktankUtil cannot be used: a server script sees none of its methods.
// airInBacktank and enchantedBacktankCapacity of create-server.toml (tests/node/fisher_air.test.mjs compares them).
const valleyAirBase = 900;
const valleyAirPerCapacity = 300;
const valleyAirMax = (item) => valleyAirBase + valleyAirPerCapacity * Number(item.enchantments.get("create:capacity") || 0);

const valleyFillAir = (player) => {
  if (!valleyNpcNear(player, "fisher")) return player.tell(Text.red("어부에게 가서 말을 걸어 주세요."));
  let inventory = player.getInventory();
  let tanks = [];
  // every slot, the worn ones too; full tanks cost nothing
  for (let slot = 0; slot < inventory.getContainerSize(); slot++) {
    let item = inventory.getItem(slot);
    if (item.hasTag("create:pressurized_air_sources") && Number(item.getOrCreateTag().getFloat("Air")) < valleyAirMax(item)) {
      tanks.push(item);
    }
  }
  if (!tanks.length) return player.tell(Text.yellow("채울 공기통이 없어요."));
  let price = Number(global.valleyAirPrice) * tanks.length;
  if (!ValleySmithMoney.pay(player, price)) return player.tell(Text.red(`돈이 모자라요. (${global.formatPrice(price)}원)`));
  tanks.forEach((item) => item.getOrCreateTag().putFloat("Air", valleyAirMax(item)));
  inventory.setChanged();
  player.tell(Text.green(`공기통 ${tanks.length}개를 가득 채웠어요! (-${global.formatPrice(price)}원)`));
};

ServerEvents.commandRegistry((e) => {
  e.register(e.commands.literal("valleyair").executes((ctx) => {
    let player = ctx.source.player;
    if (player) valleyFillAir(player);
    return 1;
  }));
});
