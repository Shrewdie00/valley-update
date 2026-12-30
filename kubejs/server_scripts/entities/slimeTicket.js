console.info("[SOCIETY] slimeTicket.js loaded");

// Supplementaries saves the description and sender as plain text.
const valleySlimeTicketLang = JsonIO.read("kubejs/assets/society/lang/ko_kr.json");
const valleySlimeBreedLang = JsonIO.read("kubejs/assets/splendid_slimes/lang/ko_kr.json");

const valleyGiveSlimeTicketPresent = (player, slimeName, kind, contents) => {
  const present = Item.of(
    "supplementaries:present_pink",
    `{BlockEntityTag:{ForgeCaps:{},Items:[${contents}],id:"supplementaries:present"}}`
  );
  const tag = present.nbt.getCompound("BlockEntityTag");
  const template = String(valleySlimeTicketLang.get(`society.slime_ticket.favorite.${kind}`));
  tag.putString("Description", template.replace("%s", () => slimeName));
  tag.putString("Recipient", player.username);
  tag.putString("Sender", String(valleySlimeTicketLang.get("society.slime_ticket.sender")));
  player.give(present);
};

const SlimeFavoriteFoods = {
  all_seeing: { item: "minecraft:golden_carrot" },
  bitwise: { item: "society:fire_opal" },
  blazing: { item: "autumnity:cooked_turkey" },
  bony: { item: "society:large_sheep_milk" },
  boomcat: { item: "untitledduckmod:cooked_duck", entity: "untitledduckmod:duck" },
  dusty: { item: "netherdepthsupgrade:bonefish", entity: "trials:bogged" },
  ender: { item: "minecraft:amethyst_shard" },
  gold: { item: "society:bell_pepper_preserves" },
  juicy: { item: "vinery:jungle_grapes_red" },
  luminous: { item: "vintagedelight:pickle" },
  mechanic: { item: "oreganized:lead_ingot" },
  minty: { item: "society:tubasmoke_stick" },
  orby: { item: "society:dried_shimmering_mushrooms" },
  phantom: { item: "minecraft:purple_bed" },
  prisma: { item: "aquaculture:boulti" },
  puddle: { item: "unusualfishmod:raw_sneep_snorp" },
  rotting: { item: "minecraft:chicken", entity: "minecraft:chicken" },
  shulking: { item: "minecraft:chorus_flower" },
  slimy: { item: "farm_and_charm:strawberry" },
  sparkcat: { item: "society:smoked_spindlefish" },
  sweet: { item: "atmospheric:orange" },
  webby: { item: "veggiesdelight:garlic" },
  weeping: { item: "pamhc2trees:bananaitem" },
  bear: { item: "buzzier_bees:crystallized_honey_block" },
};
ItemEvents.entityInteracted("splendid_slimes:splendid_slime", (e) => {
  const { hand, player, level, target, server, item } = e;
  if (hand == "OFF_HAND") return;
  if (hand == "MAIN_HAND" && item === "splendid_slimes:slime_ticket") {
    const slimeType = target.nbt.Breed.toString().path;
    const favorites = SlimeFavoriteFoods[slimeType];
    server.runCommandSilent(
      `playsound chimes:block.iron.chime block @a ${player.x} ${player.y} ${player.z}`
    );
    level.spawnParticles(
      "legendarycreatures:wisp_particle",
      true,
      target.x,
      target.y + 1.5,
      target.z,
      0.1 * rnd(1, 4),
      0.1 * rnd(1, 4),
      0.1 * rnd(1, 4),
      5,
      0.01
    );
    const slimeName = String(
      valleySlimeBreedLang.get(`slime.splendid_slimes.${slimeType}`) || global.formatName(slimeType)
    );
    if (favorites.item) {
      valleyGiveSlimeTicketPresent(
        player, slimeName, "item", `{Count:1b,Slot:0b,id:"${favorites.item}"}`
      );
    }
    if (favorites.entity) {
      let translatedEntityName = global.getTranslatedEntityName(favorites.entity).toJson();
      valleyGiveSlimeTicketPresent(
        player, slimeName, "entity",
        `{Count:1b,Slot:0b,id:"minecraft:paper",tag:{display:{Name:'${translatedEntityName}'}}}`
      );
    }
    item.count--;
    global.addItemCooldown(player, item, 10);
  }
});
