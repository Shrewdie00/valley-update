// Floor geometry, building and inspection.
const valleyDungeonShowReturn = "valleyDungeonShowReturn";
const valleyDungeonBuiltKey = (floor, slot) => `valleyDungeonSlotBuilt${floor}_${slot}`;
const valleyDungeonLegacyBuiltKey = (slot) => `valleyDungeonSlotBuilt${slot}`;
let valleyDungeonBuildJob = null;

const valleyDungeonDimension = () => String(global.valleyDungeonRules.dimension);
const valleyDungeonDirtyKey = (slot) => `valleyDungeonOpenRoom${slot}`;

const valleyDungeonFloor = (floor) => global.valleyDungeonRules.floors[String(floor)];

const valleyDungeonForgetBuilt = (data, floor, slot) => {
  data.remove(valleyDungeonBuiltKey(floor, slot));
  if (floor === 1) data.remove(valleyDungeonLegacyBuiltKey(slot));
};

const valleyDungeonRoomAt = (floor, name, slot) => {
  const rules = global.valleyDungeonRules;
  const layout = valleyDungeonFloor(floor);
  if (!layout) return null;
  const index = layout.rooms.indexOf(name);
  if (index < 0) return null;
  const size = layout.sizes[name === "boss" ? "boss" : "regular"];
  const x = Number(rules.origin[0]) + (floor - 1) * Number(rules.floorSpacing) + index * Number(rules.spacing);
  const y = Number(rules.origin[1]);
  const z = Number(rules.origin[2]) + (slot || 0) * Number(global.valleyDungeonRunRules.slotSpacing);
  const edge = Number(size.width) + 1;
  return {
    origin: [x, y, z],
    farCorner: [x + edge, y + Number(size.height) + 1, z + edge],
    landing: [x + Number(size.preview[0]), y + Number(size.preview[1]), z + Number(size.preview[2])],
  };
};

const valleyDungeonFail = (ctx, message) => {
  ctx.source.sendFailure(Text.red(message));
  return 0;
};

const valleyDungeonLandingClear = (level, landing) => {
  const [x, y, z] = landing;
  level.getChunk(x >> 4, z >> 4);
  return level.getBlock(x, y - 1, z).id === String(global.valleyDungeonRules.landingFloor) &&
    level.getBlock(x, y, z).id === "minecraft:air" &&
    level.getBlock(x, y + 1, z).id === "minecraft:air";
};

const valleyDungeonDoorAt = (floor, name, room, side) => {
  const size = valleyDungeonFloor(floor).sizes[name === "boss" ? "boss" : "regular"];
  const corners = size.doors[side];
  return [0, 1].map((index) => room.origin.map((value, axis) => value + Number(corners[index][axis])));
};

const valleyDungeonDoorLanding = (level, bounds, side) => {
  const [low, high] = bounds;
  const direction = global.valleyDungeonRunRules.directions[side];
  for (let depth = Number(global.valleyDungeonRunRules.landingDepth); depth >= 1; depth--) {
    let feet = [(low[0] + high[0]) / 2 - Number(direction.x) * depth, low[1],
      (low[2] + high[2]) / 2 - Number(direction.z) * depth];
    if (valleyDungeonLandingClear(level, feet)) {
      return { position: [feet[0] + 0.5, feet[1], feet[2] + 0.5], rotation: [Number(direction.yaw), 0] };
    }
  }
  return null;
};

const valleyDungeonBuildRoom = (server, level, floor, name, slot) => {
  const room = valleyDungeonRoomAt(floor, name, slot);
  const [x, y, z] = room.origin;
  const [farX, roof, farZ] = room.farCorner;
  // One block further than the room on each side, for the walls behind the doors.
  const lastChunkX = (farX + 1) >> 4;
  const lastChunkZ = (farZ + 1) >> 4;
  const added = [];
  const path = String(valleyDungeonFloor(floor).functionPrefix) + name;
  try {
    for (let cx = (x - 1) >> 4; cx <= lastChunkX; cx++) {
      for (let cz = (z - 1) >> 4; cz <= lastChunkZ; cz++) {
        if (level.setChunkForced(cx, cz, true)) added.push([cx, cz]);
        level.getChunk(cx, cz);
      }
    }
    if (server.runCommandSilent(`execute in ${valleyDungeonDimension()} positioned ${x} ${y} ${z} run function ${path}`) <= 0 ||
        level.getBlock(x, roof, z).id !== String(global.valleyDungeonRules.shell) ||
        !valleyDungeonLandingClear(level, room.landing)) return false;
    for (let side of Object.keys(global.valleyDungeonRunRules.directions)) {
      let bounds = valleyDungeonDoorAt(floor, name, room, side);
      if (!valleyDungeonDoorLanding(level, bounds, side)) return false;
      let step = global.valleyDungeonRunRules.directions[side];
      let behind = bounds.map((at) => [at[0] + Number(step.x), at[1], at[2] + Number(step.z)]);
      if (!valleyDungeonWriteDoor(server, level, behind, String(global.valleyDungeonRunRules.backingBlock))) return false;
    }
    return true;
  } finally {
    // Leave chunks that were already forced open on their original tickets.
    for (let chunk of added) level.setChunkForced(chunk[0], chunk[1], false);
  }
};

// One room per tick, so building a slot never stalls the server.
const valleyDungeonBuildStart = (floor, slot, done) => {
  valleyDungeonBuildJob = { floor: floor, slot: slot, done: done, index: 0, failed: [] };
};

const valleyDungeonBuild = (ctx, floor) => {
  const server = ctx.source.server;
  if (valleyDungeonBuildJob) return valleyDungeonFail(ctx, "이미 던전을 짓고 있어요.");
  if (!server.getLevel(valleyDungeonDimension())) return valleyDungeonFail(ctx, "던전 차원을 찾을 수 없어요.");
  let occupied = valleyDungeonRuns.some((run) => !!run);
  server.players.forEach((player) => {
    if (String(player.level.dimension) === valleyDungeonDimension()) occupied = true;
  });
  if (occupied) return valleyDungeonFail(ctx, "던전을 이용 중인 사람이 있어요. 모두 나간 뒤 지어 주세요.");
  if (!valleyDungeonRestoreDoors(server, 0)) return valleyDungeonFail(ctx, "전에 열린 던전 문을 닫지 못했어요.");
  // Slot 0 now; the others are built again when a team next needs them.
  for (let slot = 0; slot < Number(global.valleyDungeonRunRules.maxSlots); slot++) {
    valleyDungeonForgetBuilt(server.persistentData, floor, slot);
  }
  const source = ctx.source;
  valleyDungeonBuildStart(floor, 0, (_server, failed) => {
    if (failed.length) source.sendFailure(Text.red(`다 짓지 못한 방이 있어요. (${failed.join(", ")})`));
    else source.sendSuccess(Text.green(`던전 ${floor}층 방 ${valleyDungeonFloor(floor).rooms.length}개를 지었어요.`), false);
  });
  source.sendSuccess(Text.yellow(`던전 ${floor}층을 짓기 시작했어요.`), false);
  return 1;
};

ServerEvents.tick((e) => {
  const job = valleyDungeonBuildJob;
  if (!job) return;
  const server = e.server;
  const rooms = valleyDungeonFloor(job.floor).rooms;
  const name = String(rooms[job.index]);
  const level = server.getLevel(valleyDungeonDimension());
  let placed = false;
  try {
    placed = !!level && valleyDungeonBuildRoom(server, level, job.floor, name, job.slot);
  } catch (error) {
    console.error(`[valley] 던전 ${job.floor}층 자리 ${job.slot}의 ${name} 짓기 오류: ${error}`);
  }
  if (!placed) job.failed.push(name);
  job.index++;
  if (job.index < rooms.length) return;
  valleyDungeonBuildJob = null;
  if (!job.failed.length) {
    server.persistentData.putBoolean(valleyDungeonBuiltKey(job.floor, job.slot), true);
  }
  job.done(server, job.failed);
});

const valleyDungeonWithMove = (player, move) => {
  const uuid = String(player.uuid);
  if (valleyDungeonAuthorizedMoves.has(uuid)) return move();
  valleyDungeonAuthorizedMoves.add(uuid);
  try {
    return move();
  } finally {
    valleyDungeonAuthorizedMoves.delete(uuid);
  }
};

const valleyDungeonTeleport = (player, dimension, position, rotation) => {
  try {
    let at = position.map((coordinate) => Number(coordinate).toFixed(12)).join(" ");
    let facing = rotation.map((angle) => Number(angle).toFixed(12)).join(" ");
    return valleyDungeonWithMove(player, () =>
      player.server.runCommandSilent(`execute in ${dimension} run tp ${player.username} ${at} ${facing}`)) > 0 &&
      String(player.level.dimension) === dimension;
  } catch (error) {
    console.error(`[valley] ${player.username}의 던전 이동 오류: ${error}`);
    return false;
  }
};

const valleyDungeonHere = (player) => ({
  dimension: String(player.level.dimension),
  position: [Number(player.x), Number(player.y), Number(player.z)],
  rotation: valleyRotation(player),
});

const valleyDungeonView = (ctx, floor, name) => {
  const player = ctx.source.player;
  if (!player) return valleyDungeonFail(ctx, "게임에 접속해서 쓸 수 있어요.");
  if (valleyDungeonBuildJob || valleyDungeonRuns[0] || valleyDungeonRunOf(player)) {
    return valleyDungeonFail(ctx, "지금은 던전을 둘러볼 수 없어요.");
  }
  const dimension = valleyDungeonDimension();
  const level = player.server.getLevel(dimension);
  if (!level) return valleyDungeonFail(ctx, "던전 차원을 찾을 수 없어요.");
  const landing = valleyDungeonRoomAt(floor, name, 0).landing;
  if (!valleyDungeonLandingClear(level, landing)) {
    let build = floor === 1 ? "/던전 짓기를" : `/던전 짓기 ${floor} 명령을`;
    return valleyDungeonFail(ctx, `${name} 방의 도착점이 비어 있지 않거나 바닥이 없어요. ${build} 써 주세요.`);
  }

  const data = player.persistentData;
  // Keep the original return point while moving between rooms in one visit.
  const saveReturn = String(player.level.dimension) !== dimension || !data.contains(valleyDungeonShowReturn);
  const point = valleyDungeonHere(player);
  const [x, y, z] = landing;
  if (!valleyDungeonTeleport(player, dimension, [x + 0.5, y, z + 0.5], [0, 0])) {
    return valleyDungeonFail(ctx, "던전으로 이동하지 못했어요.");
  }
  if (saveReturn) data.putString(valleyDungeonShowReturn, JSON.stringify(point));
  ctx.source.sendSuccess(Text.green(`${name} 방에 도착했어요. /던전 나가기로 돌아갈 수 있어요.`), false);
  return 1;
};

const valleyDungeonLeave = (ctx) => {
  const player = ctx.source.player;
  if (!player) return valleyDungeonFail(ctx, "게임에 접속해서 쓸 수 있어요.");
  if (valleyDungeonRunOf(player)) return valleyDungeonFail(ctx, "도전을 그만두려면 /던전 포기를 써 주세요.");
  const data = player.persistentData;
  if (!data.contains(valleyDungeonShowReturn)) return valleyDungeonFail(ctx, "돌아갈 위치가 없어요.");
  const point = JSON.parse(String(data.getString(valleyDungeonShowReturn)));
  if (!player.server.getLevel(point.dimension) ||
      !valleyDungeonTeleport(player, point.dimension, point.position, point.rotation)) {
    return valleyDungeonFail(ctx, "둘러보기 전 위치로 돌아가지 못했어요.");
  }
  data.remove(valleyDungeonShowReturn);
  ctx.source.sendSuccess(Text.green("던전을 둘러보기 전 위치로 돌아왔어요."), false);
  return 1;
};

ServerEvents.commandRegistry((e) => {
  const { commands: Commands } = e;
  const admin = (source) => source.hasPermission(2);
  const view = Commands.literal("보기").requires(admin);
  const build = Commands.literal("짓기").requires(admin).executes((ctx) => valleyDungeonBuild(ctx, 1));
  const enter = Commands.literal("입장").requires(admin).executes((ctx) => valleyDungeonEnter(ctx, false, 1));
  const guild = Commands.literal("길드입장").requires(admin).executes((ctx) => valleyDungeonEnter(ctx, true, 1));
  const addRooms = (parent, floor) => {
    valleyDungeonFloor(floor).rooms.forEach((id) => {
      let name = String(id);
      parent.then(Commands.literal(name).executes((ctx) => valleyDungeonView(ctx, floor, name)));
    });
  };
  addRooms(view, 1);
  global.valleyDungeonFloors().forEach((id) => {
    let floor = Number(id);
    let viewFloor = Commands.literal(id);
    addRooms(viewFloor, floor);
    view.then(viewFloor);
    build.then(Commands.literal(id).executes((ctx) => valleyDungeonBuild(ctx, floor)));
    enter.then(Commands.literal(id).executes((ctx) => valleyDungeonEnter(ctx, false, floor)));
    guild.then(Commands.literal(id).executes((ctx) => valleyDungeonEnter(ctx, true, floor)));
  });
  e.register(
    Commands.literal("던전")
      .then(build)
      .then(view)
      .then(Commands.literal("나가기").requires(admin).executes(valleyDungeonLeave))
      .then(enter)
      .then(guild)
      .then(Commands.literal("귀환").executes((ctx) => valleyDungeonReturnAfterClear(ctx)))
      .then(Commands.literal("포기").executes((ctx) => valleyDungeonAbandon(ctx)))
  );
});
