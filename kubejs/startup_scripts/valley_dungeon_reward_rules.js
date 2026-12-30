global.valleyDungeonRewardRules = {
  floors: {
    "1": {
      first: { cash: 5000, items: [["minecraft:diamond", 3], ["minecraft:golden_apple", 2]] },
      repeat: { items: [["minecraft:cooked_beef", 8], ["minecraft:arrow", 16]] },
      book: ["society:enchant_book_2", 1],
    },
    "2": {
      first: { cash: 10000, items: [["minecraft:diamond", 4], ["minecraft:golden_apple", 2]] },
      repeat: { items: [["minecraft:cooked_beef", 12], ["minecraft:arrow", 32]] },
      book: ["society:enchant_book_3", 1],
    },
    "3": {
      first: { cash: 15000, items: [["minecraft:diamond", 5], ["minecraft:golden_apple", 3]] },
      repeat: { items: [["minecraft:golden_carrot", 12], ["minecraft:arrow", 48]] },
      book: ["society:enchant_book_4", 1],
    },
    "4": {
      first: { cash: 20000, items: [["minecraft:diamond", 6], ["minecraft:golden_apple", 3]] },
      repeat: { items: [["minecraft:golden_carrot", 16], ["minecraft:golden_apple", 1], ["minecraft:arrow", 64]] },
      book: ["society:enchant_book_5", 1],
    },
    "5": {
      first: { cash: 30000, items: [["minecraft:diamond", 8], ["minecraft:golden_apple", 4]] },
      repeat: { items: [["minecraft:golden_carrot", 16], ["minecraft:golden_apple", 2], ["minecraft:arrow", 64]] },
      book: ["society:enchant_book_5", 2],
    },
  },
  returnMs: 2 * 60 * 1000,
  dropTag: "valley_dungeon_reward",
  armorSlots: ["HEAD", "CHEST", "LEGS", "FEET"],
  rejectedArmor: ["leather", "chainmail", "gold"],
  doorTags: ["minecraft:doors", "minecraft:trapdoors", "minecraft:fence_gates"],
  blockedUse: [
    "minecraft:ender_pearl", "minecraft:chorus_fruit", "minecraft:powder_snow_bucket",
    "gag:escape_rope", "gag:hearthstone", "gag:energized_hearthstone",
    "society:town_return_scroll", "mythicmounts:summoning_staff",
    "waystones:warp_stone", "waystones:warp_scroll", "waystones:return_scroll", "waystones:bound_scroll",
  ],
};

global.valleyDungeonArmorEnough = (pieces) => {
  let rules = global.valleyDungeonRewardRules;
  return rules.armorSlots.every((slot) => {
    let piece = pieces[String(slot)];
    return !!piece && rules.rejectedArmor.indexOf(piece.material) < 0 &&
      piece.defense >= piece.ironDefense;
  });
};

global.valleyDungeonRewardFor = (floor, cleared, runTag, random) => {
  let rules = global.valleyDungeonRewardRules.floors[String(floor)];
  let reward = cleared ? rules.repeat : rules.first;
  let items = reward.items.map((item) => ({ id: String(item[0]), count: Number(item[1]) }));
  if (!cleared || random() < 0.05) {
    items.push({ id: String(rules.book[0]), count: cleared ? 1 : Number(rules.book[1]) });
  }
  return {
    runTag: runTag, cash: cleared ? 0 : Number(reward.cash), items: items,
  };
};

global.valleyDungeonRunEnding = (completedAt, started, emptySince, now) => {
  if (completedAt === null) return global.valleyDungeonExpiry(started, emptySince, now);
  return now - completedAt >= Number(global.valleyDungeonRewardRules.returnMs) ? "success" : null;
};

if (typeof ForgeEvents !== "undefined") {
  // Backpacks insert items during the normal-priority event, before vanilla checks Owner.
  if (!global.valleyDungeonPickupListenerRegistered) {
    let priority = Java.loadClass("net.minecraftforge.eventbus.api.EventPriority");
    let pickup = Java.loadClass("net.minecraftforge.event.entity.player.EntityItemPickupEvent");
    ForgeEvents.eventBus().addListener(priority.HIGHEST, false, pickup, (event) => {
      if (global.valleyDungeonRewardPickup) global.valleyDungeonRewardPickup(event);
    });
    global.valleyDungeonPickupListenerRegistered = true;
  }
  ForgeEvents.onEvent("net.minecraftforge.event.entity.EntityTravelToDimensionEvent", (event) => {
    if (global.valleyDungeonTravelGuard) global.valleyDungeonTravelGuard(event, true);
  });
  ForgeEvents.onEvent("net.minecraftforge.event.entity.EntityTeleportEvent", (event) => {
    if (global.valleyDungeonTravelGuard) global.valleyDungeonTravelGuard(event, false);
  });
  ForgeEvents.onEvent("net.minecraftforge.event.entity.EntityMobGriefingEvent", (event) => {
    if (global.valleyDungeonMobGriefingGuard) global.valleyDungeonMobGriefingGuard(event);
  });
  ForgeEvents.onEvent("net.minecraftforge.event.entity.EntityMountEvent", (event) => {
    if (global.valleyDungeonMountGuard) global.valleyDungeonMountGuard(event);
  });
  ForgeEvents.onEvent("net.minecraftforge.event.level.ExplosionEvent$Detonate", (event) => {
    if (global.valleyDungeonExplosionGuard) global.valleyDungeonExplosionGuard(event);
  });
}
