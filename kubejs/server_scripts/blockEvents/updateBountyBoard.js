console.info("[SOCIETY] updateBountyBoard.js loaded");

BlockEvents.rightClicked("bountiful:bountyboard", (e) => {
  const { level, block } = e;
  let season = String(global.getSeasonFromLevel(level));
  let seasonalBounties = ["summer", "spring", "autumn", "winter"];
  let blockNbt = block.getEntityData();
  if (!seasonalBounties.includes(season)) return;
  let decrees = blockNbt.getCompound("decree_inv").getList("Items", 10);
  let hasChanged = false;
  decrees.forEach((stack) => {
    let tag = stack.getCompound("tag");
    let data = tag.getString("bountiful:decree_data");
    if (!data) return;
    let decree = JSON.parse(String(data));
    let ids = decree.ids || [];
    if (ids.some((id) => id !== season && seasonalBounties.includes(id))) {
      decree.ids = ids.map((id) => seasonalBounties.includes(id) ? season : id);
      tag.putString("bountiful:decree_data", JSON.stringify(decree));
      hasChanged = true;
    }
  });
  if (hasChanged) {
    global.setBlockEntityData(block, blockNbt);
  }
});
