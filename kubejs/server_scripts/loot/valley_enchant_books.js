// Valley: where the common enchantment books (I-V) come from, and no other enchantment books
// (docs/decisions-enchanting.md). Fishing treasure and hard bounties are data files.
const valleyBookChests = [[1, 0.08], [2, 0.04], [3, 0.015]]; // [level, chance per chest in the wild]
const valleyBannedBooks = ["minecraft:enchanted_book", "quark:ancient_tome"];

LootJS.modifiers((e) => {
  valleyBookChests.forEach((row) => {
    e.addLootTypeModifier(LootType.CHEST).anyDimension("valley:wild").randomChance(row[1]).addLoot(global.valleyEnchantBook(row[0]));
  });
});

ServerEvents.recipes((e) => {
  valleyBannedBooks.forEach((id) => e.remove({ output: id }));
});

// Vanilla villagers can still be traded with, so their book offers are taken out when a player opens them.
ItemEvents.entityInteracted((e) => {
  if (e.target.type !== "minecraft:villager" && e.target.type !== "minecraft:wandering_trader") return;
  e.target.getOffers().removeIf((offer) => valleyBannedBooks.includes(String(offer.getResult().id)));
});
