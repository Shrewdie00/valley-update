// priority: -100
// Removed items never drop. Runs last so it also covers loot the other scripts add.
LootJS.modifiers((e) => {
  e.addLootTypeModifier([
    LootType.UNKNOWN,
    LootType.BLOCK,
    LootType.ENTITY,
    LootType.CHEST,
    LootType.FISHING,
    LootType.GIFT,
    LootType.PIGLIN_BARTER,
    LootType.ADVANCEMENT_ENTITY,
    LootType.ADVANCEMENT_REWARD,
  ])
    .removeLoot("#valley:removed")
    .removeLoot("minecraft:enchanted_book")
    .removeLoot("quark:ancient_tome");
});
