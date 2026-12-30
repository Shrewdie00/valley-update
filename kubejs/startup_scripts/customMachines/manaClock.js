console.info("[SOCIETY] manaClock.js loaded");

StartupEvents.registry("block", (event) => {
  event
    .create("society:mana_clock", "cardinal")
    .soundType("copper")
    .box(1, 0, 1, 15, 16, 15)
    .defaultCutout()
    .tagBlock("minecraft:mineable/pickaxe")
    .tagBlock("minecraft:needs_stone_tool")
    .item((item) => {
      item.modelJson({
        parent: "society:block/kubejs/mana_clock",
      });
    })
    .model("society:block/kubejs/mana_clock")
    .blockEntity(() => {
      // Preserve the block entity for existing worlds.
    });
});
