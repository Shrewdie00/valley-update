// Farm edge, wild barrier and weekly zone changes (docs/decisions-land.md).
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

const valleyFarmEdgeTick = (player, dx, dz, polygon) => {
  let distance = global.valleyPolygonBoundary(dx, dz, polygon).distance;
  let state = global.valleyFarmBoundaryState(distance);
  let data = player.persistentData;
  if (distance < -8) data.remove("valleyEdgeAsked");
  if (state === "warn") player.setStatusMessage(Text.yellow("이 앞은 야생이에요"));
  // closed the window (ESC) and kept walking: don't let them wander into ungenerated farm land
  if (state === "out" && data.getBoolean("valleyEdgeAsked") && distance > 16) {
    let town = valleyWildTown(player.server);
    valleyWildDismount(player);
    if (town) valleyToFarmEdge(player, town, dx, dz, polygon);
    data.remove("valleyEdgeAsked");
    return;
  }
  if (state !== "out" || data.getBoolean("valleyEdgeAsked")) return;
  data.putBoolean("valleyEdgeAsked", true);
  valleyMenuOpen(player, "마을 밖은 야생이에요. 야생으로 갈까요?", [
    ["§7내 농장과 친구 농장은 마을의 농장 문에서 갈 수 있어요."],
    ["", [["가기", "valleywild go"], ["마을에 있기", "valleywild stay"]]],
  ]);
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

const valleyWildBarrierTick = (player, centre, dx, dz, polygon) => {
  let boundary = global.valleyPolygonBoundary(dx, dz, polygon);
  let distance = boundary.distance;
  let state = global.valleyWildBoundaryState(distance);
  let data = player.persistentData;
  if (distance >= 8) data.remove("valleyBarrierAsked");
  if (state === "inside") {
    let offset = global.valleyPolygonLanding(dx, dz, polygon, 4);
    valleyWildDismount(player);
    valleyToWildAt(player, centre[0] + offset[0], centre[1] + offset[1]);
  } else if (state === "touch" && !data.getBoolean("valleyBarrierAsked")) {
    data.putBoolean("valleyBarrierAsked", true);
    valleyMenuOpen(player, "마을로 돌아갈까요?", [
      ["§7마을에 돌아온 뒤 농장 문으로 가면 내 농장이나 친구 농장에 갈 수 있어요."],
      ["", [["돌아가기", "valleywild back"], ["야생에 있기", "valleywild remain"]]],
    ]);
  } else if (distance > Number(global.valleyWildReach)) {
    let fraction = (Number(global.valleyWildReach) - 16) / distance;
    let x = centre[0] + boundary.x + (dx - boundary.x) * fraction;
    let z = centre[1] + boundary.z + (dz - boundary.z) * fraction;
    let vehicle = player.vehicle;
    let bringVehicle = vehicle && !vehicle.tags.contains("valley_mount");
    valleyWildDismount(player);
    if (valleyToWildAt(player, x, z) && bringVehicle && vehicle.isAlive()) vehicle.teleportTo(player.x, player.y, player.z);
    player.setStatusMessage(Text.yellow("야생은 여기까지예요"));
  }
};

const valleyWildWall = (player, dimension, cx, cz, dx, dz, polygon) => {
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
      player.persistentData.remove("valleyEdgeAsked");
      valleyPersonalFarmEdgeTick(player, townChunk);
      return;
    }
    if (!checkWildEdge) return;
    if (dimension === "minecraft:overworld" && town) {
      let x = town.getDouble("x");
      let z = town.getDouble("z");
      if (showWall) valleyWildWall(player, dimension, x, z, player.x - x, player.z - z, polygon);
      valleyFarmEdgeTick(player, player.x - x, player.z - z, polygon);
    } else if (dimension === "valley:wild") {
      if (showWall) valleyWildWall(player, dimension, centre[0], centre[1], player.x - centre[0], player.z - centre[1], polygon);
      valleyWildBarrierTick(player, centre, player.x - centre[0], player.z - centre[1], polygon);
    }
  });
});

const valleyWildChoose = (ctx, command) => {
  let player = ctx.source.player;
  if (!player) {
    ctx.source.sendFailure(Text.red("플레이어만 쓸 수 있어요"));
    return 0;
  }
  let server = player.server;
  let fromFarm = command === "go" || command === "stay";
  let town = valleyWildTown(server);
  let townChunk = fromFarm ? valleyTownChunk(server) : null;
  if (townChunk && String(player.level.dimension) === "minecraft:overworld" && global.valleyFarmZone(townChunk, player.x)) {
    ctx.source.sendFailure(Text.red("개인 농장에서는 야생으로 갈 수 없어요. 마을 바깥 선에서 갈 수 있어요."));
    return 0;
  }
  let centre = valleyWildCentre(server);
  let polygon = valleyFarmPolygonFor();
  let dx = player.x - (fromFarm && town ? town.getDouble("x") : centre[0]);
  let dz = player.z - (fromFarm && town ? town.getDouble("z") : centre[1]);
  let distance = global.valleyPolygonBoundary(dx, dz, polygon).distance;
  let state = fromFarm ? global.valleyFarmBoundaryState(distance) : global.valleyWildBoundaryState(distance);
  if (String(player.level.dimension) !== (fromFarm ? "minecraft:overworld" : "valley:wild") ||
      (!town && command !== "remain") || !global.valleyWildCommandAllowed(state, command)) {
    ctx.source.sendFailure(Text.red(fromFarm ? "마을 바깥 선을 넘은 뒤에 쓸 수 있어요" : "야생 결계 바로 앞에서 쓸 수 있어요"));
    return 0;
  }
  valleyWildDismount(player);
  if (command === "stay" || command === "back") return valleyToFarmEdge(player, town, dx, dz, polygon) ? 1 : 0;
  if (command === "remain") {
    let offset = global.valleyPolygonLanding(dx, dz, polygon, distance + 8);
    return valleyToWildAt(player, centre[0] + offset[0], centre[1] + offset[1], 8, 1) ? 1 : 0;
  }
  let offset = global.valleyPolygonLanding(dx, dz, polygon, 4);
  return valleyToWildAt(player, centre[0] + offset[0], centre[1] + offset[1]) ? 1 : 0;
};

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
  let old = valleyWildCentre(server);
  let polygon = valleyFarmPolygonFor();
  server.persistentData.putInt("valleyWildZone", index);
  let centre = valleyWildCentre(server);
  server.players.forEach((player) => {
    if (String(player.level.dimension) !== "valley:wild") return;
    let offset = global.valleyPolygonLanding(player.x - old[0], player.z - old[1], polygon, 4);
    valleyWildDismount(player);
    valleyToWildAt(player, centre[0] + offset[0], centre[1] + offset[1]);
  });
  server.tell(Text.gold("야생이 새 구역으로 바뀌었어요"));
  return valleyWildZoneInfo(ctx);
};

ServerEvents.commandRegistry((e) => {
  const { commands: Commands, arguments: Arguments } = e;
  let choices = Commands.literal("valleywild");
  ["go", "stay", "back", "remain"].forEach((command) => {
    choices.then(Commands.literal(command).executes((ctx) => valleyWildChoose(ctx, command)));
  });
  e.register(choices);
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
