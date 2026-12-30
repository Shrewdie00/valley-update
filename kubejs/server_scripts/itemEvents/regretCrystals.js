console.info("[SOCIETY] regretCrystals.js loaded");

const valleyResetRegretSkills = (tree, server, player) => {
  let category = valleySkillCategory(tree);
  if (!category.isPresent()) return false;
  category.get().resetSkills(player);
  server.runCommandSilent(
    `playsound stardew_fishing:fish_escape block @a ${player.x} ${player.y} ${player.z}`
  );
  player.tell(
    Text.translatable(
      "society.crystal_of_regret.success",
      global.translatableWithFallback(`society_skills.${tree}.category.title`, `${tree}`)
    ).gray()
  );
  return true;
};

ItemEvents.rightClicked("society:crystal_of_regret_farming", (e) => {
  const { player, item, server } = e;
  if (player.stages.has("soil_inspector") || player.stages.has("sticky_crops")) {
    if (valleyResetRegretSkills("farming", server, player)) item.count--;
  } else {
    player.tell(Text.translatable("society.crystal_of_regret.fail").red());
  }
});

ItemEvents.rightClicked("society:crystal_of_regret_husbandry", (e) => {
  const { player, item, server } = e;
  if (player.stages.has("animal_whisperer") || player.stages.has("bribery")) {
    if (valleyResetRegretSkills("husbandry", server, player)) item.count--;
  } else {
    player.tell(Text.translatable("society.crystal_of_regret.fail").red());
  }
});

ItemEvents.rightClicked("society:crystal_of_regret_mining", (e) => {
  const { player, item, server } = e;
  if (player.stages.has("furniture_archaeologist") || player.stages.has("blockchain")) {
    if (valleyResetRegretSkills("mining", server, player)) item.count--;
  } else {
    player.tell(Text.translatable("society.crystal_of_regret.fail").red());
  }
});

ItemEvents.rightClicked("society:crystal_of_regret_fishing", (e) => {
  const { player, item, server } = e;
  if (player.stages.has("mystical_ocean")) {
    if (valleyResetRegretSkills("fishing", server, player)) item.count--;
  } else {
    player.tell(Text.translatable("society.crystal_of_regret.fail").red());
  }
});

ItemEvents.rightClicked("society:crystal_of_regret_adventuring", (e) => {
  const { player, item, server } = e;
  if (player.stages.has("fence") || player.stages.has("dragonslayer")) {
    if (valleyResetRegretSkills("adventuring", server, player)) item.count--;
  } else {
    player.tell(Text.translatable("society.crystal_of_regret.fail").red());
  }
});
