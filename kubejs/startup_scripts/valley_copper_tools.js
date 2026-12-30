// A copper tool sits after stone in Forge's harvest order and still fails iron-level checks.
ItemEvents.toolTierRegistry((e) => {
  let ForgeTiers = Java.loadClass("net.minecraftforge.common.TierSortingRegistry");
  let ResourceLocation = Java.loadClass("net.minecraft.resources.ResourceLocation");
  let Tiers = Java.loadClass("net.minecraft.world.item.Tiers");
  let ArrayList = Java.loadClass("java.util.ArrayList");
  let after = new ArrayList();
  let before = new ArrayList();
  after.add(Tiers.STONE);
  before.add(Tiers.IRON);
  let stats = global.valleyCopperToolTier;
  let addTier = (name, damage) => e.add(`valley_${name}`, (tier) => {
    tier.uses = Number(stats.uses);
    tier.speed = Number(stats.speed);
    tier.level = Number(stats.level);
    tier.enchantmentValue = Number(stats.enchantmentValue);
    tier.attackDamageBonus = Number(damage);
    tier.repairIngredient = "minecraft:copper_ingot";
    ForgeTiers.registerTier(tier, new ResourceLocation(`society:${name}`), after, before);
  });
  addTier("copper", stats.damageBonus);
  // Stone and iron hoes both deal 1 damage. Their constructor takes a whole-number attack baseline.
  addTier("copper_hoe", stats.hoeDamageBonus);
});

StartupEvents.registry("item", (e) => {
  Object.keys(global.valleyCopperTools).forEach((type) => {
    let stats = global.valleyCopperTools[type];
    e.create(stats.id, type)
      .tier(type === "hoe" ? "valley_copper_hoe" : "valley_copper")
      .attackDamageBaseline(Number(stats.attack))
      .speedBaseline(Number(stats.speed))
      .texture(`society:item/copper_${type}`)
      .tag(`minecraft:${type}s`);
  });
});
