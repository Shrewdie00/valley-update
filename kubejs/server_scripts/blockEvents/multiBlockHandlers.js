console.info("[SOCIETY] multiBlockHandlers.js loaded");

BlockEvents.placed("society:growth_obelisk", (e) => {
  let above = e.level.getBlock(e.block.pos.above());
  if (above.id !== "minecraft:air") return e.cancel();
  above.set("society:growth_obelisk_upper", e.block.getProperties());
});

BlockEvents.broken("society:growth_obelisk", (e) => {
  const { block, level } = e;
  let other = level.getBlock(block.pos.above());
  if (other.id === "society:growth_obelisk_upper") level.destroyBlock(other.pos, false);
});
BlockEvents.broken("society:growth_obelisk_upper", (e) => {
  const { block, level } = e;
  let other = level.getBlock(block.pos.below());
  if (other.id === "society:growth_obelisk") level.destroyBlock(other.pos, false);
});
