// Town and farm edges, wild outer limit and weekly zone changes (docs/decisions-land.md).
const ValleyWildHeightmap = Java.loadClass("net.minecraft.world.level.levelgen.Heightmap$Types");
const valleyFarmPolygonFor = () => global.valleyFarmPolygonInitial;
const valleyWildZone = (server) => server.persistentData.getInt("valleyWildZone");
const valleyWildCentre = (server) => global.valleyWildZoneCentre(valleyWildZone(server));
const valleyWildTown = (server) => {
  let town = server.persistentData.getCompound("valleyTown");
  return town.contains("x") && town.getString("dim") === "minecraft:overworld" ? town : null;
};

const valleyWildDismount = (player) => {
  valleyMountDismiss(player);
  if (player.vehicle) player.stopRiding();
};
const valleyToFarmEdge = (player, town, dx, dz, polygon) => {
  let offset = global.valleyPolygonLanding(dx, dz, polygon, -12);
  let x = (town.getDouble("x") + offset[0]).toFixed(3);
  let z = (town.getDouble("z") + offset[1]).toFixed(3);
  let bx = Math.floor(Number(x));
  let bz = Math.floor(Number(z));
  let farm = player.server.overworld();
  // Load the destination before reading its height, even when nobody is on this side.
  farm.getChunk(bx >> 4, bz >> 4);
  let y = farm.getHeight(ValleyWildHeightmap.MOTION_BLOCKING_NO_LEAVES, bx, bz);
  return player.server.runCommandSilent(`execute in minecraft:overworld run tp ${player.username} ${x} ${y} ${z}`) > 0 &&
    String(player.level.dimension) === "minecraft:overworld";
};

const valleyFarmEdgeTick = (player, town, dx, dz, polygon) => {
  let state = global.valleyFarmBoundaryState(global.valleyPolygonBoundary(dx, dz, polygon).distance);
  if (state === "warn") player.setStatusMessage(Text.yellow("이 앞은 마을 바깥이에요. 야생은 북쪽 야생 관문으로 가요."));
  if (state !== "out") return;
  valleyWildDismount(player);
  if (valleyToFarmEdge(player, town, dx, dz, polygon)) player.fallDistance = 0;
  player.setStatusMessage(Text.yellow("야생은 마을 북쪽 야생 관문으로 가요."));
};

const valleyPersonalFarmEdgeTick = (player, townChunk) => {
  if (player.hasPermissions(2)) return;
  let landing = global.valleyFarmBoundary(townChunk, player.x, player.z);
  if (!landing) return;
  let level = player.level;
  let x = landing[0], z = landing[1];
  let bx = Math.floor(x), bz = Math.floor(z);
  level.getChunk(bx >> 4, bz >> 4);
  let y = Math.max(Number(global.valleyFarmLayout.feet), level.getHeight(ValleyWildHeightmap.MOTION_BLOCKING_NO_LEAVES, bx, bz));
  let vehicle = player.vehicle;
  let bringVehicle = vehicle && !vehicle.tags.contains("valley_mount");
  valleyWildDismount(player);
  let moved = player.server.runCommandSilent(`execute in minecraft:overworld run tp ${player.username} ${x.toFixed(3)} ${y} ${z.toFixed(3)}`);
  if (moved > 0) {
    player.fallDistance = 0;
    if (bringVehicle && vehicle.isAlive()) {
      vehicle.teleportTo(player.x, player.y, player.z);
      vehicle.fallDistance = 0;
    }
  }
  player.setStatusMessage(Text.yellow("농장은 여기까지예요"));
};

const valleyToWildAt = (player, x, z, centre, polygon) => {
  // Only used to recover players already in the wild.
  let placed = player.server.runCommandSilent(
    `execute in valley:wild run spreadplayers ${x.toFixed(3)} ${z.toFixed(3)} 0 8 false ${player.username}`);
  if (placed > 0 && player.y < 320 && Math.abs(player.x - x) <= 8 && Math.abs(player.z - z) <= 8 &&
      global.valleyPolygonBoundary(player.x - centre[0], player.z - centre[1], polygon).distance <= Number(global.valleyWildReach)) {
    player.fallDistance = 0;
    return true;
  }
  let gate = valleyWildGateGet(player.server, "zone", valleyWildZone(player.server));
  if (!valleyWildGateMove(player, gate)) return true;
  if (global.valleyTownTeleport(player)) player.tell(Text.red("야생에서 설 곳을 찾지 못해 마을로 왔어요."));
  else player.tell(Text.red("야생에서 설 곳을 찾지 못했어요. 관리자에게 알려 주세요."));
  return false;
};

const valleyWildEdgeTick = (player, centre, dx, dz, polygon) => {
  let boundary = global.valleyPolygonBoundary(dx, dz, polygon);
  let reach = Number(global.valleyWildReach);
  if (boundary.distance <= reach) return;
  // A player can reconnect after the weekly switch in a previously active zone.
  let server = player.server;
  let active = valleyWildZone(server);
  for (let i = 0; i < global.valleyWildZones.length; i++) {
    if (i === active) continue;
    let previous = global.valleyWildZoneCentre(i);
    if (global.valleyPolygonBoundary(player.x - previous[0], player.z - previous[1], polygon).distance <= reach) {
      if (!valleyWildGateMove(player, valleyWildGateGet(server, "zone", active))) return;
      break;
    }
  }
  let fraction = (reach - 16) / boundary.distance;
  let x = centre[0] + boundary.x + (dx - boundary.x) * fraction;
  let z = centre[1] + boundary.z + (dz - boundary.z) * fraction;
  let vehicle = player.vehicle;
  let bringVehicle = vehicle && !vehicle.tags.contains("valley_mount");
  valleyWildDismount(player);
  if (valleyToWildAt(player, x, z, centre, polygon) && bringVehicle && vehicle.isAlive()) {
    vehicle.teleportTo(player.x, player.y, player.z);
    vehicle.fallDistance = 0;
  }
  player.setStatusMessage(Text.yellow("야생은 여기까지예요"));
};

const valleyTownWall = (player, dimension, cx, cz, dx, dz, polygon) => {
  if (Math.abs(global.valleyPolygonBoundary(dx, dz, polygon).distance) > 32) return;
  let y = Math.floor(player.y);
  let points = [];
  for (let i = 0; i < polygon.length; i++) {
    let a = polygon[i], b = polygon[(i + 1) % polygon.length];
    let ax = Number(a[0]), az = Number(a[1]);
    let sx = Number(b[0]) - ax, sz = Number(b[1]) - az;
    let length = Math.sqrt(sx * sx + sz * sz);
    let along = ((dx - ax) * sx + (dz - az) * sz) / length;
    let first = Math.ceil(Math.max(0, along - 40) / 4) * 4;
    for (let pos = first; pos < length && pos <= along + 40; pos += 4) {
      let x = ax + pos * sx / length, z = az + pos * sz / length;
      let distance = (x - dx) * (x - dx) + (z - dz) * (z - dz);
      if (distance <= 40 * 40) points.push({ x: x, z: z, distance: distance });
    }
  }
  points.sort((a, b) => a.distance - b.distance);
  points.slice(0, 20).forEach((point, i) => {
    let x = (cx + point.x).toFixed(3), z = (cz + point.z).toFixed(3);
    let lower = y - 2 + (i % 2) * 4;
    for (let height = lower; height <= lower + 4; height += 4) {
      player.server.runCommandSilent(`execute in ${dimension} run particle minecraft:end_rod ${x} ${height} ${z} 0 0 0 0 1 force ${player.username}`);
    }
  });
};

ServerEvents.tick((e) => {
  let server = e.server;
  let checkWildEdge = server.tickCount % 10 === 0;
  let showWall = server.tickCount % 20 === 0;
  let town = valleyWildTown(server);
  let townChunk = valleyTownChunk(server);
  let polygon = valleyFarmPolygonFor();
  let centre = checkWildEdge ? valleyWildCentre(server) : null;
  server.players.forEach((player) => {
    let dimension = String(player.level.dimension);
    if (dimension === "minecraft:overworld" && townChunk && global.valleyFarmZone(townChunk, player.x)) {
      valleyPersonalFarmEdgeTick(player, townChunk);
      return;
    }
    if (!checkWildEdge) return;
    if (dimension === "minecraft:overworld" && town) {
      let x = town.getDouble("x");
      let z = town.getDouble("z");
      if (showWall) valleyTownWall(player, dimension, x, z, player.x - x, player.z - z, polygon);
      valleyFarmEdgeTick(player, town, player.x - x, player.z - z, polygon);
    } else if (dimension === "valley:wild") {
      valleyWildEdgeTick(player, centre, player.x - centre[0], player.z - centre[1], polygon);
    }
  });
});

const valleyWildZoneInfo = (ctx) => {
  let server = ctx.source.server;
  let centre = valleyWildCentre(server);
  ctx.source.sendSuccess(Text.of(`현재 야생 구역: ${valleyWildZone(server)} (중심 ${centre[0]}, ${centre[1]})`), false);
  return 1;
};

const valleyWildZoneSet = (ctx, index) => {
  let server = ctx.source.server;
  let last = global.valleyWildZones.length - 1;
  if (index < 0 || index > last) {
    ctx.source.sendFailure(Text.red(`야생 구역은 0부터 ${last}까지 입력해 주세요`));
    return 0;
  }
  if (index === valleyWildZone(server)) return valleyWildZoneInfo(ctx);
  let gate = valleyWildGateGet(server, "zone", index);
  let problem = valleyWildGateCheck(server, gate);
  if (problem) return valleyGateFail(ctx, problem);
  server.players.forEach((player) => {
    if (String(player.level.dimension) !== "valley:wild") return;
    let error = valleyWildGateMove(player, gate);
    if (!error) return;
    player.tell(Text.red(error));
    console.warn(`[Valley] 야생 구역 이동 실패: ${player.username} → ${index}`);
  });
  server.persistentData.putInt("valleyWildZone", index);
  server.tell(Text.gold("야생이 새 구역으로 바뀌었어요"));
  return valleyWildZoneInfo(ctx);
};

ServerEvents.commandRegistry((e) => {
  const { commands: Commands, arguments: Arguments } = e;
  e.register(Commands.literal("valley").requires((src) => src.hasPermission(2))
    .then(Commands.literal("wild").then(Commands.literal("zone")
      .then(Commands.literal("info").executes(valleyWildZoneInfo))
      .then(Commands.literal("next").executes((ctx) => {
        let next = valleyWildZone(ctx.source.server) + 1;
        if (next >= global.valleyWildZones.length) {
          ctx.source.sendFailure(Text.red("마지막 구역이에요"));
          return 0;
        }
        return valleyWildZoneSet(ctx, next);
      }))
      .then(Commands.literal("set").then(Commands.argument("n", Arguments.INTEGER.create(e)).executes((ctx) =>
        valleyWildZoneSet(ctx, Arguments.INTEGER.getResult(ctx, "n"))))))));
});
