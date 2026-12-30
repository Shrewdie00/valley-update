console.info("[SOCIETY] pamsTreeLoot.js loaded");
const weirdFruits = new Map([
  ["pamhc2trees:pamcherry", "vinery:cherry"],
  ["pamhc2trees:pamorange", "atmospheric:orange"],
  ["pamhc2trees:pampassionfruit", "atmospheric:passion_fruit"],
]);
BlockEvents.rightClicked(
  [
    "pamhc2trees:pamapple",
    "pamhc2trees:pamcherry",
    "pamhc2trees:pamorange",
    "pamhc2trees:pampeach",
    "pamhc2trees:pamplum",
    "pamhc2trees:pamhazelnut",
    "pamhc2trees:pampawpaw",
    "pamhc2trees:pambanana",
    "pamhc2trees:pamcinnamon",
    "pamhc2trees:pamdragonfruit",
    "pamhc2trees:pammango",
    "pamhc2trees:pamstarfruit",
    "pamhc2trees:pamlychee",
    "pamhc2trees:pamlemon",
    "pamhc2trees:pampassionfruit",
  ],
  (e) => {
    const { block, player, server } = e;
    const fruitBlock = String(block.id);
    const fruit = weirdFruits.get(fruitBlock) || `pamhc2trees:${fruitBlock.split(":pam")[1]}item`;
    if (global.valleyRemovedItemsSet.has(String(fruit))) return;
    if (
      player.isHoldingInAnyHand("minecraft:bone_meal") ||
      player.isHoldingInAnyHand("farm_and_charm:fertilizer") ||
      player.isHoldingInAnyHand("meadow:watering_can")
    )
      return;
    if (Number(block.properties.get("age")) >= 7) {
      if (player.stages.has("tree_whisperer")) {
        block.popItem(`2x ${fruit}`);
      }
      if (block.id == "pamhc2trees:pambanana" && player.stages.has("banana_karenina")) {
        block.popItem(
          `${player.stages.has("tree_whisperer") ? 5 : 3}x ${fruit}`
        );
      }
      global.giveExperience(server, player, "farming", 40);
    }
  }
);
