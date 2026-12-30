const $ValleyJadeStatusBlock = Java.loadClass("net.minecraft.world.level.block.Block");
const $ValleyJadeStatusAnimal = Java.loadClass("net.minecraft.world.entity.animal.Animal");
const $ValleyJadeFarmland = Java.loadClass("net.minecraft.world.level.block.FarmBlock");
const $ValleyJadeTilledSand = Java.loadClass("cool.bot.dewdropfarmland.block.TilledSand");
const $ValleyJadeStatusElements = Java.loadClass("snownee.jade.api.ui.IElementHelper");
const $ValleyJadePamFruit = Java.loadClass("com.pam.pamhc2trees.blocks.BlockPamFruit");
const $ValleyJadePamLogFruit = Java.loadClass("com.pam.pamhc2trees.blocks.BlockPamLogFruit");
const $ValleyJadeFertility = Java.loadClass("sereneseasons.init.ModFertility");

const valleyJadeStatusIcon = (current, id) => {
  if (!id) return current;
  let stack = Item.of(id);
  return stack.isEmpty() ? current : $ValleyJadeStatusElements.get().item(stack);
};

JadeEvents.onClientRegistration((e) => {
  e.block("society:artisan_machine_jade", $ValleyJadeStatusBlock)
    .tooltip((tooltip, accessor) => {
      if (!global.artisanMachineIds.includes(String(accessor.getBlock().id))) return;
      const state = accessor.getBlockState();
      const data = accessor.getServerData();
      const status = global.valleyJadeMachineStatus(state, data && data.getBoolean("valleyMachineWaiting"));
      if (status) tooltip.add(Text.translatable("valley.jade.machine." + status));
    })
    .icon((accessor, config, current) => {
      if (!global.artisanMachineIds.includes(String(accessor.getBlock().id))) return current;
      if (!global.valleyJadeMachineStatus(accessor.getBlockState(), false)) return current;
      const data = accessor.getServerData();
      return data ? valleyJadeStatusIcon(current, String(data.getString("valleyMachineOutput"))) : current;
    });

  e.block("valley:jade_retired", $ValleyJadeStatusBlock).tooltip((tooltip, accessor) => {
    const id = String(accessor.getBlock().id);
    if (global.valleyRemovedItemsSet.has(id)) {
      tooltip.add(Text.translatable("valley.hand_work.disabled"));
    }
  });

  e.entity("valley:jade_husbandry", $ValleyJadeStatusAnimal).tooltip((tooltip, accessor) => {
    const data = accessor.getServerData();
    if (!data || !data.contains("valleyAnimalHearts")) return;
    const feeding = data.getBoolean("valleyFedToday") ? "fed" : "unfed";
    const hearts = String(data.getInt("valleyAnimalHearts"));
    tooltip.add(Text.translatable("valley.jade.animal." + feeding)
      .append(" / ")
      .append(Text.translatable("valley.jade.animal.hearts", hearts)));
    const produce = String(data.getString("valleyAnimalProduce"));
    if (!produce) return;
    const parts = produce.split(",");
    const line = Text.translatable("valley.jade.animal." + parts[0]);
    if (parts.length > 1) line.append(" / ").append(Text.translatable("valley.jade.animal." + parts[1]));
    tooltip.add(line);
  });

  e.block("valley:jade_farmland", $ValleyJadeStatusBlock).tooltip((tooltip, accessor) => {
    const block = accessor.getBlock();
    if (!(block instanceof $ValleyJadeFarmland) && !(block instanceof $ValleyJadeTilledSand)) return;
    const id = String(block.id);
    const state = accessor.getBlockState();
    const moisture = global.valleyJadeStateValue(state, "moisture");
    if (moisture !== "") {
      tooltip.add(Text.translatable(Number(moisture) > 0 ? "valley.jade.soil.wet" : "valley.jade.soil.dry"));
    }
    if (id === "farm_and_charm:fertilized_farmland") {
      tooltip.add(Text.translatable("valley.jade.soil.enriched"));
      return;
    }
    // A fertilized Dew Drop block already says its fertilizer in its name (the garden pot does not).
    if (id.startsWith("dew_drop_farmland_growth:") && id !== "dew_drop_farmland_growth:garden_pot") return;
    const fertilizers = global.valleyJadeFertilizer(id, state);
    if (!fertilizers.length) {
      tooltip.add(Text.translatable("valley.jade.soil.no_fertilizer"));
      return;
    }
    const name = Text.translatable(fertilizers[0]);
    if (fertilizers.length > 1) name.append(" + ").append(Text.translatable(fertilizers[1]));
    tooltip.add(Text.translatable("valley.jade.soil.fertilizer", name));
  });

  e.block("society:fish_pond_jade", $ValleyJadeStatusBlock)
    .tooltip((tooltip, accessor) => {
      if (String(accessor.getBlock().id) !== "society:fish_pond") return;
      const data = accessor.getServerData();
      if (!data || !data.contains("valleyPondCount")) return;
      tooltip.add(Text.translatable("valley.jade.pond.population",
        String(data.getInt("valleyPondCount")), String(data.getInt("valleyPondLimit"))));
      const ready = data.contains("valleyPondFish")
        && global.valleyJadeStateValue(accessor.getBlockState(), "mature") === "true";
      tooltip.add(Text.translatable(ready ? "valley.jade.pond.ready" : "valley.jade.pond.wait"));
    })
    .icon((accessor, config, current) => {
      if (String(accessor.getBlock().id) !== "society:fish_pond") return current;
      const data = accessor.getServerData();
      return data ? valleyJadeStatusIcon(current, String(data.getString("valleyPondFish"))) : current;
    });

  e.block("valley:jade_fruit_tree", $ValleyJadeStatusBlock).tooltip((tooltip, accessor) => {
    const block = accessor.getBlock();
    const id = String(block.id);
    const state = accessor.getBlockState();
    // Fruit that Serene Seasons counts as a crop already has its stage line from the crop box.
    if ($ValleyJadeFertility.isCrop(state)) return;
    let stage;
    if (block instanceof $ValleyJadePamFruit || block instanceof $ValleyJadePamLogFruit) {
      stage = global.valleyJadeFruitStage(state, Number(block.getMaxAge()), "", "");
    } else if (id === "vinery:apple_leaves") {
      stage = global.valleyJadeFruitStage(state, 3, "can_grow_apples", "has_apples");
    } else if (id === "vinery:dark_cherry_leaves") {
      stage = global.valleyJadeFruitStage(state, 3, "can_grow_cherries", "has_cherries");
    } else {
      return;
    }
    if (stage === "ready") tooltip.add(Text.translatable("valley.jade.fruit.ready"));
    else if (stage) tooltip.add(Text.translatable("valley.jade.fruit.growth", stage));
    else tooltip.add(Text.translatable("valley.jade.fruit.no_growth"));
  });
});
