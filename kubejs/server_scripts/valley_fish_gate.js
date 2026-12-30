// Stage 4: a fish the player's rod and level cannot catch is swapped for one of the same water and season that they
// can. Runs after the pack's season tables have added their fish (server_scripts/loot/seasonfish.js).
const valleyFishPools = () => {
  let pools = [];
  ["spring", "summer", "autumn", "winter"].forEach((season) => {
    ["Ocean", "River", "Fresh"].forEach((water) => pools.push({ season: season, entries: global[season + water] }));
  });
  return pools;
};

// The allowed fish to give instead of `id`, or null when nothing fits (lava fish below the level).
const valleyFishSubstitute = (id, season, level, rodTier, roll) => {
  if (id.indexOf("netherdepthsupgrade:") === 0) return null;
  let all = valleyFishPools().filter((pool) => pool.season === season);
  let same = all.filter((pool) => pool.entries.some((entry) => String(entry.fish) === id));
  let choices = [];
  let total = 0;
  (same.length ? same : all).forEach((pool) => {
    pool.entries.forEach((entry) => {
      if (!global.valleyFishAllowed(String(entry.fish), level, rodTier)) return;
      choices.push(entry);
      total += Number(entry.weight);
    });
  });
  let target = roll * total;
  for (let i = 0; i < choices.length; i++) {
    target -= Number(choices[i].weight);
    if (target < 0) return String(choices[i].fish);
  }
  return null;
};

const valleyRodTierOf = (player) => {
  let main = global.valleyRodTiers[String(player.getHeldItem("main_hand").id)];
  if (main !== undefined) return Number(main);
  return Number(global.valleyRodTiers[String(player.getHeldItem("off_hand").id)] || 0);
};

const valleyGateCatch = (context) => {
  let player = context.getPlayer();
  if (!player || player.isCreative() || player.stages.has("valley_restrict_bypass")) return;
  let level = valleyLevelOf(player, "fishing");
  let rodTier = valleyRodTierOf(player);
  let locked = [];
  context.forEachLoot((stack) => {
    if (!global.valleyFishAllowed(String(stack.id), level, rodTier)) locked.push({ id: String(stack.id), count: stack.count });
  });
  if (!locked.length) return;
  let season = global.getSeasonFromLevel(player.level);
  locked.forEach((fish) => {
    context.removeLoot(Ingredient.of(fish.id));
    let instead = valleyFishSubstitute(fish.id, season, level, rodTier, Math.random());
    if (instead) context.addLoot(Item.of(instead, fish.count));
  });
};

LootJS.modifiers((e) => {
  e.addLootTypeModifier(LootType.FISHING).apply((context) => valleyGateCatch(context));
});
