// Keep the village Easy NPCs on their work schedule, including after chunk reloads.
const valleyNpcHour = (dayTime) => (Math.floor(Number(dayTime) % 24000 / 1000) + 6) % 24;

const valleyNpcOnDuty = (hour, hours) => {
  let start = Number(hours[0]), end = Number(hours[1]);
  return start <= end ? hour >= start && hour < end : hour >= start || hour < end;
};

const valleyNpcTarget = (hour, rule) => valleyNpcOnDuty(hour, rule.hours) ? rule.work : rule.home;

const valleyNpcDistSq = (entity, x, y, z) => {
  let dx = entity.x - x, dy = entity.y - y, dz = entity.z - z;
  return dx * dx + dy * dy + dz * dz;
};

const valleyNpcCommuteKey = (npc) => {
  if (npc.tags.contains("valley_stable")) return "stable";
  if (!npc.hasCustomName()) return "";
  let match = /dialog\.npc\.([a-z]+)\.name/.exec(String(npc.nbt.getString("CustomName")));
  return match && match[1] !== "stable" ? match[1] : "";
};

ServerEvents.tick((e) => {
  let server = e.server;
  if (server.tickCount % 100 !== 0) return;
  let level = server.overworld();
  let hour = valleyNpcHour(level.getDayTime());
  let players = [];
  server.players.forEach((player) => {
    if (String(player.level.dimension) === "minecraft:overworld") players.push(player);
  });
  level.getEntities().forEach((npc) => {
    if (String(npc.type).indexOf("easy_npc:") !== 0) return;
    let key = valleyNpcCommuteKey(npc);
    let rule = global.valleyNpcCommutes[key];
    if (!rule) return;
    let navigation = npc.getEasyNPCNavigationData();
    if (!navigation) return;
    let home = navigation.getHomePosition();
    // The pack gives player-invited NPCs the same name and sets their home in a claim.
    if (key !== "stable" && navigation.hasHomePosition() && ValleyChunksAPI.api().getManager().getChunk(
      valleyChunkPos(level, home.getX() >> 4, home.getZ() >> 4))) return;
    let target = valleyNpcTarget(hour, rule);
    let x = Number(target[0]), y = Number(target[1]) + 1, z = Number(target[2]);
    let uuid = npc.getUuid();
    if (!navigation.hasHomePosition() || Number(home.getX()) !== x || Number(home.getY()) !== y || Number(home.getZ()) !== z) {
      // Easy NPC truncates the Vec3, so keep exact block coordinates even for negative X/Z.
      server.runCommandSilent(`easy_npc navigation set home ${uuid} ${x}.0 ${y}.0 ${z}.0`);
    }
    let tx = x + 0.5, tz = z + 0.5;
    // Rhino maps distanceToSqr only to the Vec3 overload, so measure by hand.
    // Short trips too: carpenter/blacksmith homes are under 24 blocks away and they got stuck indoors.
    if (valleyNpcDistSq(npc, tx, y, tz) > 6 * 6 && !players.some((player) =>
      valleyNpcDistSq(player, npc.x, npc.y, npc.z) <= 48 * 48 || valleyNpcDistSq(player, tx, y, tz) <= 48 * 48)) {
      server.runCommandSilent(`tp ${uuid} ${tx} ${y} ${tz}`);
    }
  });
});
