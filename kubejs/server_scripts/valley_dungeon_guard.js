const ValleyDungeonArmorItem = Java.loadClass("net.minecraft.world.item.ArmorItem");
const ValleyDungeonArmorMaterials = Java.loadClass("net.minecraft.world.item.ArmorMaterials");
const ValleyDungeonEquipmentSlot = Java.loadClass("net.minecraft.world.entity.EquipmentSlot");
const ValleyDungeonBucketItem = Java.loadClass("net.minecraft.world.item.BucketItem");
const ValleyDungeonBoatItem = Java.loadClass("net.minecraft.world.item.BoatItem");
const ValleyDungeonMinecartItem = Java.loadClass("net.minecraft.world.item.MinecartItem");
const ValleyDungeonSpawnEggItem = Java.loadClass("net.minecraft.world.item.SpawnEggItem");
const ValleyDungeonEventResult = Java.loadClass("net.minecraftforge.eventbus.api.Event$Result");
const valleyDungeonAuthorizedMoves = new Set();
const valleyDungeonArmorNotice = "머리·가슴·다리·발에 철 이상 갑옷을 입어야 해요.";

const valleyDungeonDressed = (player) => {
  const pieces = {};
  for (let slot of global.valleyDungeonRewardRules.armorSlots) {
    let item = player.getItemBySlot(ValleyDungeonEquipmentSlot[String(slot)]).getItem();
    if (!(item instanceof ValleyDungeonArmorItem)) continue;
    let type = item.getType();
    if (String(type.getSlot()) !== String(ValleyDungeonEquipmentSlot[String(slot)])) continue;
    let material = item.getMaterial();
    pieces[String(slot)] = {
      material: String(material.getName()),
      defense: Number(material.getDefenseForType(type)),
      ironDefense: Number(ValleyDungeonArmorMaterials.IRON.getDefenseForType(type)),
    };
  }
  return global.valleyDungeonArmorEnough(pieces);
};

const valleyDungeonEntryProblem = (player, guild, floor) => {
  // execute as keeps the server command's permission. Check the actual player's permission here.
  if (guild && !player.hasPermissions(2) && !valleyNpcNear(player, "guild")) {
    return "길드에 가서 길드원에게 말을 걸어 주세요.";
  }
  if (!valleyDungeonDressed(player)) return valleyDungeonArmorNotice;
  if (floor > 1 && !valleyDungeonReadRewards(player.server, floor - 1, String(player.uuid)).cleared) {
    return `${floor - 1}층 대장을 먼저 쓰러뜨려야 해요.`;
  }
  return null;
};

const valleyDungeonAdminWork = (player) => player.isCreative() || player.hasPermissions(2);
const valleyDungeonRestricted = (player) =>
  String(player.level.dimension) === valleyDungeonDimension() && !valleyDungeonAdminWork(player);

const valleyDungeonGuardBuild = (e) => {
  if (!e.player || !valleyDungeonRestricted(e.player)) return;
  e.player.setStatusMessage(Text.red("던전 안에서는 블록을 부수거나 놓을 수 없어요."));
  e.cancel();
};

const valleyDungeonGuardUse = (e, block) => {
  const player = e.player;
  if (!player || String(player.level.dimension) !== valleyDungeonDimension()) return;
  const rules = global.valleyDungeonRewardRules;
  const id = String(e.item.id);
  const active = !!valleyDungeonRunOf(player);
  const restricted = !valleyDungeonAdminWork(player);
  if (!restricted && !active) return;
  let denied = rules.blockedUse.indexOf(id) >= 0;
  if (restricted && !denied) {
    let item = e.item.getItem();
    denied = item instanceof ValleyDungeonBucketItem || item instanceof ValleyDungeonBoatItem ||
      item instanceof ValleyDungeonMinecartItem || item instanceof ValleyDungeonSpawnEggItem;
  }
  if (block && !denied) {
    let blockId = String(block.id);
    denied = (restricted && (blockId === String(global.valleyDungeonRunRules.doorBlock) ||
      rules.doorTags.some((tag) => block.hasTag(String(tag))))) ||
      ((active || restricted) && (blockId.startsWith("waystones:") || blockId === "society:skull_cavern_teleporter"));
  }
  if (!denied) return;
  player.setStatusMessage(Text.red("던전 안에서는 이 물건이나 블록을 쓸 수 없어요."));
  e.cancel();
};

BlockEvents.broken(valleyDungeonGuardBuild);
BlockEvents.placed(valleyDungeonGuardBuild);
BlockEvents.rightClicked((e) => valleyDungeonGuardUse(e, e.block));
ItemEvents.rightClicked(global.valleyDungeonRewardRules.blockedUse, (e) => valleyDungeonGuardUse(e, null));
ItemEvents.rightClicked((e) => valleyDungeonGuardUse(e, null));

global.valleyDungeonTravelGuard = (event, betweenDimensions) => {
  const player = event.getEntity();
  if (player.level.isClientSide() || String(player.level.dimension) !== valleyDungeonDimension()) return;
  if (!player.isPlayer()) {
    if (player.isLiving()) event.setCanceled(true);
    return;
  }
  if (valleyDungeonAuthorizedMoves.has(String(player.uuid))) return;
  if (betweenDimensions ? !valleyDungeonRunOf(player) : !valleyDungeonRestricted(player) && !valleyDungeonRunOf(player)) return;
  player.setStatusMessage(Text.red("던전 안에서는 마음대로 순간이동할 수 없어요."));
  event.setCanceled(true);
};

global.valleyDungeonMobGriefingGuard = (event) => {
  const entity = event.getEntity();
  if (!entity || entity.isPlayer() || entity.level.isClientSide() || String(entity.level.dimension) !== valleyDungeonDimension()) return;
  event.setResult(ValleyDungeonEventResult.DENY);
};

global.valleyDungeonMountGuard = (event) => {
  const player = event.getEntityMounting();
  if (!event.isMounting() || !player.isPlayer() || player.level.isClientSide() || !valleyDungeonRestricted(player)) return;
  player.setStatusMessage(Text.red("던전 안에서는 탈것을 탈 수 없어요."));
  event.setCanceled(true);
};

global.valleyDungeonExplosionGuard = (event) => {
  const level = event.getLevel();
  if (level.isClientSide() || String(level.dimension) !== valleyDungeonDimension()) return;
  const source = event.getExplosion().getIndirectSourceEntity();
  if (source && source.isPlayer() && valleyDungeonAdminWork(source) && !valleyDungeonRunOf(source)) return;
  event.getAffectedBlocks().clear();
};
