// NPCs never walk; village Easy NPCs also stay on their work spot, including after chunk reloads.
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
  level.getEntities().forEach((npc) => {
    if (String(npc.type).indexOf("easy_npc:") !== 0) return;
    // Walking speed 0 (player-invited NPCs too): they still turn to look at people.
    server.runCommandSilent(`attribute ${npc.getUuid()} minecraft:generic.movement_speed base set 0`);
    let key = valleyNpcCommuteKey(npc);
    let rule = global.valleyNpcCommutes[key];
    if (!rule) return;
    let navigation = npc.getEasyNPCNavigationData();
    if (!navigation) return;
    let home = navigation.getHomePosition();
    // The pack gives player-invited NPCs the same name and sets their home in a claim.
    if (key !== "stable" && navigation.hasHomePosition() && ValleyChunksAPI.api().getManager().getChunk(
      valleyChunkPos(level, home.getX() >> 4, home.getZ() >> 4))) return;
    let target = rule.work;
    let x = Number(target[0]), y = Number(target[1]) + 1, z = Number(target[2]);
    let uuid = npc.getUuid();
    if (!navigation.hasHomePosition() || Number(home.getX()) !== x || Number(home.getY()) !== y || Number(home.getZ()) !== z) {
      // Easy NPC truncates the Vec3, so keep exact block coordinates even for negative X/Z.
      server.runCommandSilent(`easy_npc navigation set home ${uuid} ${x}.0 ${y}.0 ${z}.0`);
    }
    let tx = x + 0.5, tz = z + 0.5;
    // Only a push or an old position can move them now, so put them straight back.
    if (Math.abs(npc.x - tx) > 0.5 || Math.abs(npc.z - tz) > 0.5 || Math.abs(npc.y - y) > 1.5) {
      server.runCommandSilent(`tp ${uuid} ${tx} ${y} ${tz}`);
    }
  });
});
