const ValleySkillsApi = Java.loadClass("net.puffish.skillsmod.api.SkillsAPI");
const ValleyLevelResourceLocation = Java.loadClass("net.minecraft.resources.ResourceLocation");
const valleyLevelPointSource = new ValleyLevelResourceLocation("valley", "level_step");

const valleySkillCategory = (tree) => ValleySkillsApi.getCategory(new ValleyLevelResourceLocation("society", String(tree)));

const valleyCategoryLevel = (player, category) => {
  let experience = category.getExperience();
  return experience.isPresent() ? Number(experience.get().getLevel(player)) : 0;
};

const valleyLevelOf = (player, tree) => {
  let category = valleySkillCategory(tree);
  return category.isPresent() ? valleyCategoryLevel(player, category.get()) : 0;
};

ServerEvents.tick((e) => {
  if (e.server.tickCount % 20 !== 0) return;
  global.valleyLevelTrees.forEach((tree) => {
    let found = valleySkillCategory(tree);
    if (!found.isPresent()) return;
    let category = found.get();
    e.server.players.forEach((player) => {
      let level = valleyCategoryLevel(player, category);
      // Pufferfish Skills already grants one point per level in puffish_skills:experience.
      let correction = global.valleyPointCorrection(level);
      if (Number(category.getPoints(player, valleyLevelPointSource)) !== correction) {
        category.setPointsSilently(player, valleyLevelPointSource, correction);
      }
    });
  });
});
