// Valley: growth items need a skill level to place, use or mine with (rules in valley_restrict_rules.js).
// Free for creative mode, machines (fake players) and anyone with the stage valley_restrict_bypass
// (admin: /kubejs stages add <player> valley_restrict_bypass).
const valleyRestrictionOf = (player, itemId) => {
  if (!player || player.isFake() || player.isCreative() || player.stages.has("valley_restrict_bypass")) return null;
  return global.valleyRestrictionFor(itemId, (tree) => valleyLevelOf(player, tree));
};

const valleyRestrictRefuse = (player, rule) => {
  player.setStatusMessage(Text.red(global.valleyRestrictionText(rule)));
  // The client already took the seed or block away; send the inventory again once the cancel has put it back.
  if (player.server) player.server.scheduleInTicks(1, () => player.inventoryMenu.sendAllDataToRemote());
};

// The missing [tree, level] for planting or processing, or null.
const valleyLevelRuleFor = (player, tree, level) => {
  if (!player || player.isFake() || player.isCreative() || player.stages.has("valley_restrict_bypass")) return null;
  return Number(level) <= 1 || valleyLevelOf(player, tree) >= Number(level) ? null : [tree, Number(level)];
};

const valleyPlantRuleOfBlock = (player, blockId) => {
  let item = Object.keys(global.valleyPlantItems).find((id) => global.valleyPlantItems[id][0] === blockId);
  return item ? valleyLevelRuleFor(player, "farming", global.valleyPlantItems[item][1]) : null;
};

// Grape seeds go onto a lattice and the pack sets the garlic crop itself, so neither is a placement.
const valleyGatePlantOnSupport = (e) => {
  let itemId = String(e.item.id);
  let plant = global.valleyPlantItems[itemId];
  if (!plant) return;
  let blockId = String(e.block.id);
  let onSupport = /lattice|grapevine_pot|grapevine_stem/.test(blockId) ||
    (itemId === "veggiesdelight:garlic_seed" && blockId.indexOf("farmland") >= 0);
  if (!onSupport) return;
  let rule = valleyLevelRuleFor(e.player, "farming", plant[1]);
  if (!rule) return;
  valleyRestrictRefuse(e.player, rule);
  e.cancel();
};

// Whether a pack machine would accept the held item as an input.
const valleyMachineTakes = (blockId, stack) => {
  let takes = false;
  global.artisanMachineDefinitions.forEach((machine) => {
    if (String(machine.id) !== blockId || !machine.recipes || !machine.recipes.forEach) return;
    machine.recipes.forEach((recipe, input) => {
      let key = String(input);
      if (key.charAt(0) === "#" ? stack.hasTag(key.substring(1)) : key === String(stack.id)) takes = true;
    });
  });
  return takes;
};

const valleyMachineRuleOf = (player, blockId, stack) => {
  let machine = global.valleyMachineLevels[blockId];
  if (!machine) return null;
  if (machine[2]) return valleyLevelRuleFor(player, machine[0], machine[1]);
  if (stack.isEmpty() || !valleyMachineTakes(blockId, stack)) return null;
  let itemId = String(stack.id);
  let tree = blockId === "society:aging_cask" && itemId.indexOf("cheese") >= 0 ? "husbandry" : machine[0];
  let rule = valleyLevelRuleFor(player, tree, machine[1]);
  if (rule) return rule;
  // The ingredient's own level, in the tree it is gathered with.
  let needs = [["farming", global.valleyCropLevels[itemId]], ["husbandry", global.valleyAnimalProductLevels[itemId]],
    ["fishing", global.valleyFishLevels[itemId]]];
  for (let i = 0; i < needs.length; i++) {
    if (needs[i][1]) return valleyLevelRuleFor(player, needs[i][0], needs[i][1]);
  }
  return null;
};

const valleyGateOre = (e) => {
  let need = global.valleyOreLevels[String(e.block.id)];
  let rule = need ? valleyLevelRuleFor(e.player, "mining", need) : null;
  if (!rule) return;
  valleyRestrictRefuse(e.player, rule);
  e.cancel();
};

// Feeding, petting, milking and shearing are care; a lead or a name tag only brings the animal home.
const valleyGateAnimal = (e) => {
  let need = global.valleyAnimalLevels[String(e.target.type)];
  if (!need) return;
  let held = String(e.item.id);
  if (held === "minecraft:lead" || held === "minecraft:name_tag") return;
  let rule = valleyLevelRuleFor(e.player, "husbandry", need);
  if (!rule) return;
  valleyRestrictRefuse(e.player, rule);
  e.cancel();
};

const valleyGateMachine = (e) => {
  let rule = valleyMachineRuleOf(e.player, String(e.block.id), e.item);
  if (!rule) return;
  valleyRestrictRefuse(e.player, rule);
  e.cancel();
};

const valleyCheckPlacementTier = (e) => {
  let id = String(e.block.id);
  if (global.valleyInstallOnly.has(id) && (!e.player || e.player.isFake())) return e.cancel();
  let screen = global.valleyMachineLevels[id];
  let rule = valleyRestrictionOf(e.player, id) || valleyPlantRuleOfBlock(e.player, id) ||
    (screen && screen[2] ? valleyLevelRuleFor(e.player, screen[0], screen[1]) : null);
  if (!rule) return;
  valleyRestrictRefuse(e.player, rule);
  e.cancel();
};

// Tier tags (valley_tier_<tree>_<n>) for checks done in Java, e.g. big barn blueprints (valley mod
// land/BlueprintGuard). Refreshed every 10 s.
ServerEvents.tick((e) => {
  if (e.server.tickCount % 200 !== 150) return;
  e.server.players.forEach((player) => {
    Object.keys(global.valleyTreeNames).forEach((tree) => {
      let level = valleyLevelOf(player, tree);
      for (let index = 0; index < global.valleyTierLevels.length; index++) {
        let tag = `valley_tier_${tree}_${index + 1}`;
        if (level >= Number(global.valleyTierLevels[index])) player.addTag(tag);
        else player.removeTag(tag);
      }
    });
  });
});

ItemEvents.rightClicked((e) => {
  if (global.valleyInstallOnly.has(String(e.item.id))) return;
  let rule = valleyRestrictionOf(e.player, e.item.id);
  if (!rule) return;
  valleyRestrictRefuse(e.player, rule);
  e.cancel();
});

BlockEvents.rightClicked((e) => {
  if (global.valleyInstallOnly.has(String(e.item.id))) return;
  let rule = valleyRestrictionOf(e.player, e.item.id);
  if (!rule) return;
  valleyRestrictRefuse(e.player, rule);
  e.cancel();
});

// Used on an animal (a spawn egg on an adult makes a baby).
ItemEvents.entityInteracted((e) => {
  if (global.valleyInstallOnly.has(String(e.item.id))) return;
  let rule = valleyRestrictionOf(e.player, e.item.id);
  if (!rule) return;
  valleyRestrictRefuse(e.player, rule);
  e.cancel();
});

BlockEvents.placed(valleyCheckPlacementTier);
BlockEvents.rightClicked(valleyGatePlantOnSupport);

BlockEvents.broken((e) => {
  if (global.valleyInstallOnly.has(String(e.player.mainHandItem.id))) return;
  let rule = valleyRestrictionOf(e.player, e.player.mainHandItem.id);
  if (!rule) return;
  valleyRestrictRefuse(e.player, rule);
  e.cancel();
});
