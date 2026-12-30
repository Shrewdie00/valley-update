ItemEvents.tooltip((tooltip) => {
  // Register once per item id. The stack's NBT decides if an individual variant is bought.
  let sellableIds = new Set();
  Object.keys(global.valleySellers).forEach((shop) => {
    global.valleySellers[shop].forEach((group) => {
      group.items.forEach((key) => {
        let id = global.valleySellItemId(String(key));
        if (id) sellableIds.add(id);
      });
    });
  });
  sellableIds.forEach((id) => {
    tooltip.addAdvanced(id, (item, advanced, text) => {
      let key = global.valleySellKey(item.id, item.nbt);
      let seller = global.valleySellerOf(key);
      let trade = global.trades.get(key);
      if (!seller || !trade) return;
      text.add(1, [Text.gray(global.valleySellerLine(seller.shop))]);
    });
  });

  // Keep the pack's item-type labels, including minerals and gems NPCs do not buy.
  [global.geodeList, global.frozenGeodeList, global.magmaGeodeList].forEach((list) => {
    list.forEach((entry) => tooltip.add(entry.item, Text.translatable("tooltip.society.item_type.mineral").gray()));
  });
  global.gems.forEach((entry) => tooltip.add(entry.item, Text.translatable("tooltip.society.item_type.gem").gray()));
  [
    "society:sparkstone",
    "minecraft:emerald",
    "minecraft:diamond",
    "minecraft:amethyst_shard",
    "minecraft:quartz",
    "society:prismatic_shard",
    "minecraft:prismarine_crystals",
  ].forEach((gem) => {
    tooltip.add(gem, Text.translatable("tooltip.society.item_type.gem").gray());
  });
});
