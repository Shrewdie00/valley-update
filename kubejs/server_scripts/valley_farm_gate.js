// The walking trigger and all gate commands use the same door geometry.
const valleyGateSessions = new Map();

const valleyGateTown = (server) => {
  let tag = server.persistentData.getCompound("valleyTownGate");
  if (!tag.contains("x")) return null;
  let frame = [Number(tag.getInt("x")), Number(tag.getInt("y")), Number(tag.getInt("z"))];
  return { kind: "town", id: "town", frame: frame, landingY: Number(tag.getInt("landingY")),
    yaw: Number(tag.getDouble("yaw")), pitch: Number(tag.getDouble("pitch")) };
};

const valleyWildGateGet = (server, kind, index) => {
  let key = kind === "town" ? "town" : `zone${index}`;
  let tag = server.persistentData.getCompound("valleyWildGates").getCompound(key);
  if (!tag.contains("x")) return null;
  return { kind: kind === "town" ? "wildTown" : "wildZone", id: key === "town" ? "wildTown" : key,
    frame: ["x", "y", "z"].map((axis) => Number(tag.getInt(axis))),
    dimension: kind === "town" ? "minecraft:overworld" : "valley:wild" };
};

const valleyGateAt = (player, town) => {
  let server = player.server;
  let dimension = String(player.level.dimension);
  if (dimension === "valley:wild" || dimension === "minecraft:overworld") {
    let gate = dimension === "valley:wild"
      ? valleyWildGateGet(server, "zone", valleyWildZone(server)) : valleyWildGateGet(server, "town");
    if (gate && global.valleyWildGateContains(gate.frame, player.x, player.y, player.z)) return gate;
  }
  if (!town || dimension !== "minecraft:overworld") return null;
  if (global.valleyFarmZone(town, player.x)) {
    let index = global.valleyNearestFarm(town, player.x, player.z);
    let centre = global.valleyCellCentre(town, global.valleyFarmCell(index));
    let frame = global.valleyFarmGateFrame(centre);
    if (global.valleyGateContains("farm", frame, player.x, player.y, player.z) &&
        index < valleyFarmState(server).getInt("built")) return { kind: "farm", id: index, frame: frame };
    return null;
  }
  let gate = valleyGateTown(server);
  return gate && global.valleyGateContains("town", gate.frame, player.x, player.y, player.z) ? gate : null;
};

const valleyGateFarmOf = (server, uuid) => {
  let plot = valleyPlotOf(server, uuid);
  if (!plot) return null;
  let cell = valleyCellOf(plot);
  let index = global.valleyFarmIndex(cell);
  if (index < 0 || index >= valleyFarmState(server).getInt("built")) return null;
  return { plot: plot, cell: cell, index: index };
};

const valleyGateKindFor = (player, gate) => {
  if (gate.kind === "town") return "town";
  let own = valleyGateFarmOf(player.server, player.uuid);
  return own && own.index === gate.id ? "own" : "other";
};

const valleyGateOpen = (player, kind) => {
  if (kind === "wildTown" || kind === "wildZone") {
    let label = kind === "wildTown" ? "야생으로" : "마을로";
    valleyMenuOpen(player, "야생 관문", [["", [[label, "valleygate wild"]]]]);
    return;
  }
  let home = ["내 농장으로", "valleygate home"];
  let town = ["마을로", "valleygate town"];
  let visit = ["친구 농장 구경하기", "valleygate list"];
  let buttons = kind === "town" ? [home, visit] : kind === "own" ? [town, visit] : [town, home];
  valleyMenuOpen(player, "농장 문", [["", buttons]]);
};

const valleyGateClear = (player) => valleyGateSessions.delete(String(player.uuid));
PlayerEvents.loggedOut((e) => valleyGateClear(e.player));
PlayerEvents.respawned((e) => valleyGateClear(e.player));

const valleyGateTick = (player, town) => {
  let uuid = String(player.uuid);
  let session = valleyGateSessions.get(uuid);
  let dimension = String(player.level.dimension);
  if (session && session.dimension !== dimension) {
    valleyGateClear(player);
    session = null;
  }
  let gate = valleyGateAt(player, town);
  if (!gate) {
    if (!session) return;
    session.inside = false;
    if (!global.valleyGateInReach(session.origin, player.x, player.y, player.z)) valleyGateClear(player);
    return;
  }
  if (session && session.inside && session.gate.id === gate.id) return;
  if (!valleySignupOf(player.server, player.uuid)) return;
  valleyGateSessions.set(uuid, { gate: gate, dimension: dimension, origin: [player.x, player.y, player.z], inside: true });
  valleyGateOpen(player, gate.dimension ? gate.kind : valleyGateKindFor(player, gate));
};

ServerEvents.tick((e) => {
  let town = valleyTownChunk(e.server);
  e.server.players.forEach((player) => valleyGateTick(player, town));
});

const valleyGateName = (server, uuid, online, plot) => {
  if (online) return valleyNickOf(online);
  let signup = valleySignupOf(server, uuid);
  return (signup && String(signup.getString("nick"))) || String(plot.getString("name"));
};

const valleyGateVisitRows = (player) => {
  let server = player.server;
  let self = String(player.uuid);
  let online = new Map();
  server.players.forEach((p) => online.set(String(p.uuid), p));
  let entries = [];
  valleyPlots(server).getAllKeys().forEach((key) => {
    let uuid = String(key);
    if (uuid === self) return;
    let farm = valleyGateFarmOf(server, uuid);
    if (!farm) return;
    let current = online.get(uuid);
    entries.push({ uuid: uuid, name: valleyGateName(server, uuid, current, farm.plot), online: !!current });
  });
  entries.sort((a, b) => Number(b.online) - Number(a.online) || a.name.localeCompare(b.name) || a.uuid.localeCompare(b.uuid));
  let rows = entries.map((entry) => [
    entry.online ? `§a● ${entry.name}` : entry.name,
    [["구경하기", `valleygate visit ${entry.uuid}`]],
  ]);
  if (!rows.length) rows.push(["아직 구경할 친구 농장이 없어요."]);
  rows.push(["", [["돌아가기", "valleygate menu"]]]);
  return rows;
};

const valleyGateTownSpot = (server) => {
  let gate = valleyGateTown(server);
  if (gate) {
    let spot = global.valleyTownGateArrival(gate.frame, gate.yaw);
    spot[1] = gate.landingY;
    return spot.concat([gate.yaw, gate.pitch]);
  }
  let town = valleyWildTown(server);
  if (!town) return null;
  let point = town.contains("returnPoint") ? town.getCompound("returnPoint") : town;
  let spot = [point.getDouble("x"), point.getDouble("y"), point.getDouble("z")];
  return point.contains("yaw") ? spot.concat([point.getDouble("yaw"), point.getDouble("pitch")]) : spot;
};

const valleyGateLanding = (level, spot, exactHeight) => {
  let x = Math.floor(spot[0]), z = Math.floor(spot[2]);
  let y = Math.floor(spot[1]);
  let maxY = Number(level.getMaxBuildHeight());
  if (y < Number(level.getMinBuildHeight()) || y + 1 >= maxY ||
      !level.getWorldBorder().isWithinBounds(x + 0.5, z + 0.5)) return null; // the BlockPos form is ambiguous to Rhino
  if (!level.getChunk(x >> 4, z >> 4)) return null;
  let canStand = (height) => {
    let feet = new ValleyLandBlockPos(x, height, z);
    let below = feet.below();
    let floor = level.getBlockState(below);
    return level.getBlockState(feet).isAir() && level.getBlockState(feet.above()).isAir() &&
      floor.getFluidState().isEmpty() && !floor.getCollisionShape(level, below).isEmpty();
  };
  return exactHeight ? (canStand(y) ? y : null) : global.valleyGateLandingY(y, maxY, canStand);
};

const valleyGateVisitNotice = (player, town, uuid, farm) => {
  let server = player.server;
  let owner = null;
  server.players.forEach((p) => {
    if (String(p.uuid) === uuid) owner = p;
  });
  let name = valleyGateName(server, uuid, owner, farm.plot);
  let level = server.overworld();
  let chunk = valleyChunkPos(level, town[0] + farm.cell[0], town[1] + farm.cell[1]);
  let claim = ValleyChunksAPI.api().getManager().getChunk(chunk);
  let team = claim ? claim.getTeamData() : null;
  let ally = team && (team.isTeamMember(player.uuid) || team.isAlly(player.uuid));
  player.tell(Text.gray(`${name}님의 농장이에요. ${ally ? "함께 지을 수 있어요." : "구경만 할 수 있어요."}`));
};

const valleyGateFail = (ctx, message) => {
  ctx.source.sendFailure(Text.red(message));
  return 0;
};

const valleyWildGateSpot = (gate) => {
  let yaw = Number(global.valleyWildGateRules.yaw);
  return global.valleyTownGateArrival(gate.frame, yaw).concat([yaw, 0]);
};

const valleyWildGateCheck = (server, gate) => {
  if (!gate) return "도착할 야생 관문이 아직 등록되지 않았어요. 관리자에게 알려 주세요.";
  let spot = valleyWildGateSpot(gate);
  try {
    let level = server.getLevel(gate.dimension);
    if (level && valleyGateLanding(level, spot, true) !== null) return null;
  } catch (err) {
    console.warn(`[Valley] 야생 관문 도착점 ${gate.dimension} ${spot} 확인 실패: ${err}`);
    return "도착할 곳을 불러오지 못했어요. 잠시 뒤 다시 해 주세요.";
  }
  return "야생 관문 앞이 막혔거나 설 땅이 없어요. 관리자에게 알려 주세요.";
};

const valleyGateTeleport = (player, dimension, spot) => {
  // Carry On stays on the player; only the ridden vehicle is left behind or dismissed.
  valleyWildDismount(player);
  let coords = spot.slice(0, 3).map((coord) => Number(coord).toFixed(3)).join(" ");
  let rotation = spot.length > 3 ? ` ${spot[3]} ${spot[4]}` : "";
  let moved = player.server.runCommandSilent(`execute in ${dimension} run tp ${player.username} ${coords}${rotation}`);
  if (moved <= 0 || String(player.level.dimension) !== dimension ||
      Math.abs(player.x - spot[0]) > 0.01 || Math.abs(player.y - spot[1]) > 0.01 || Math.abs(player.z - spot[2]) > 0.01) {
    return false;
  }
  player.fallDistance = 0;
  valleyGateClear(player);
  return true;
};

const valleyWildGateMove = (player, gate) => {
  let error = valleyWildGateCheck(player.server, gate);
  if (error) return error;
  return valleyGateTeleport(player, gate.dimension, valleyWildGateSpot(gate)) ? null
    : "야생 관문으로 이동하지 못했어요. 잠시 뒤 다시 해 주세요.";
};

const valleyGateChoose = (ctx, action, target) => {
  let player = ctx.source.player;
  if (!player) return valleyGateFail(ctx, "플레이어만 쓸 수 있어요.");
  let server = player.server;
  if (!valleySignupOf(server, player.uuid)) return valleyGateFail(ctx, "먼저 /가입으로 가입해 주세요.");
  let town = valleyTownChunk(server);
  let gate = valleyGateAt(player, town);
  let session = valleyGateSessions.get(String(player.uuid));
  if (!gate && session && session.dimension === String(player.level.dimension) &&
      global.valleyGateInReach(session.origin, player.x, player.y, player.z)) gate = session.gate;
  if (action === "wild") {
    if (!gate || !gate.dimension) return valleyGateFail(ctx, "야생 관문 안으로 들어가서 써 주세요.");
    if (gate.kind === "wildZone" && gate.id !== `zone${valleyWildZone(server)}`) {
      return valleyGateFail(ctx, "야생 구역이 바뀌었어요. 새 관문을 이용해 주세요.");
    }
    let destination = gate.kind === "wildTown" ? valleyWildGateGet(server, "zone", valleyWildZone(server))
      : valleyWildGateGet(server, "town");
    let error = valleyWildGateMove(player, destination);
    return error ? valleyGateFail(ctx, error) : 1;
  }
  if (gate && gate.dimension) return valleyGateFail(ctx, "농장 문에서 쓸 수 있어요.");
  if (!gate) return valleyGateFail(ctx, "농장 문 안으로 들어가서 써 주세요.");
  let kind = valleyGateKindFor(player, gate);
  if (action === "menu") {
    valleyGateOpen(player, kind);
    return 1;
  }
  if (action === "visit" || action === "list") {
    if (kind === "other") return valleyGateFail(ctx, "마을 문이나 내 농장 문에서 친구 농장을 고를 수 있어요.");
    if (action === "list") {
      valleyMenuOpen(player, "친구 농장 구경하기", valleyGateVisitRows(player));
      return 1;
    }
  }

  let uuid = String(player.uuid);
  let spot, farm;
  if (action === "town") {
    if (kind === "town") return valleyGateFail(ctx, "이미 마을에 있어요.");
    spot = valleyGateTownSpot(server);
    if (!spot) return valleyGateFail(ctx, "마을 귀환점이 없어요. 관리자에게 알려 주세요.");
  } else {
    if (action === "home" && kind === "own") return valleyGateFail(ctx, "이미 내 농장에 있어요.");
    if (action === "visit") {
      if (!valleyPlotUuidPattern.test(target)) return valleyGateFail(ctx, "그 친구의 농장이 없어요.");
      if (target.toLowerCase() === uuid) return valleyGateFail(ctx, "[내 농장으로]를 눌러 주세요.");
      uuid = target.toLowerCase();
    }
    farm = valleyGateFarmOf(server, uuid);
    if (!farm) return valleyGateFail(ctx, action === "visit" ? "그 친구의 농장이 없어요." : "아직 내 농장이 없어요.");
    spot = valleyFarmGateArrival(town, farm.cell).concat([0, 0]);
  }

  let y;
  try {
    y = valleyGateLanding(server.overworld(), spot, false);
  } catch (err) {
    console.warn(`[Valley] 농장 문 도착점 ${spot.slice(0, 3)}을 확인하지 못했어요. ${err}`);
    return valleyGateFail(ctx, "도착할 곳을 불러오지 못했어요. 잠시 뒤 다시 해 주세요.");
  }
  if (y === null) return valleyGateFail(ctx, "도착할 곳이 막혔거나 설 땅이 없어요. 관리자에게 알려 주세요.");
  spot[1] = y;
  if (!valleyGateTeleport(player, "minecraft:overworld", spot)) {
    return valleyGateFail(ctx, "이동하지 못했어요. 잠시 뒤 다시 해 주세요.");
  }
  if (action === "visit") valleyGateVisitNotice(player, town, uuid, farm);
  return 1;
};

const valleyGateStatus = (ctx) => {
  let server = ctx.source.server;
  let gate = valleyGateTown(server);
  let spot = valleyGateTownSpot(server);
  let position = spot ? spot.slice(0, 3).map(Math.floor).join(" ") : "없음";
  ctx.source.sendSuccess(Text.of(gate
    ? `마을 문 가운데 ${gate.frame.join(" ")} · 도착 ${position} · 방향 ${Number(gate.yaw).toFixed(1)}°`
    : `마을 문이 정해지지 않았어요. 광장 귀환점 ${position}을 써요.`), false);
  return 1;
};

const valleyGateSet = (ctx) => {
  let player = ctx.source.player;
  let server = ctx.source.server;
  let town = valleyWildTown(server);
  if (!player || String(player.level.dimension) !== "minecraft:overworld" || !town) {
    return valleyGateFail(ctx, "마을 기준 위치를 정한 뒤 마을에서 직접 써 주세요.");
  }
  let frame = [player.x, player.y, player.z].map(Math.floor);
  let rotation = valleyRotation(player);
  let spot = global.valleyTownGateArrival(frame, rotation[0]);
  spot[1] = Math.ceil(player.y); // slabs and paths are below the first full air block
  let polygon = valleyFarmPolygonFor();
  let distance = (x, z) => global.valleyPolygonBoundary(x - town.getDouble("x"), z - town.getDouble("z"), polygon).distance;
  if (distance(frame[0] + 0.5, frame[2] + 0.5) >= -Math.sqrt(1.5 * 1.5 * 2) || distance(spot[0], spot[2]) >= 0) {
    return valleyGateFail(ctx, "문과 도착점을 마을 바깥 선 안쪽에 두어 주세요.");
  }
  if (valleyGateLanding(server.overworld(), spot, true) === null) {
    return valleyGateFail(ctx, "바라보는 쪽 4칸 앞이 막혔거나 설 땅이 없어요.");
  }
  let tag = new ValleyLandTag();
  ["x", "y", "z"].forEach((key, index) => tag.putInt(key, frame[index]));
  tag.putInt("landingY", spot[1]);
  tag.putDouble("yaw", rotation[0]);
  tag.putDouble("pitch", rotation[1]);
  server.persistentData.put("valleyTownGate", tag);
  valleyGateSessions.forEach((session, uuid) => {
    if (session.gate.kind === "town") valleyGateSessions.delete(uuid);
  });
  ctx.source.sendSuccess(Text.green("마을 문과 도착점을 저장했어요."), false);
  return valleyGateStatus(ctx);
};

const valleyWildGateRegister = (ctx, kind, index, frame) => {
  let server = ctx.source.server;
  let key = "town";
  if (kind === "zone") {
    if (index < 0 || index >= global.valleyWildZones.length) return valleyGateFail(ctx, "야생 구역 번호를 확인해 주세요.");
    let centre = global.valleyWildZoneCentre(index);
    if (frame[0] !== centre[0] || frame[2] !== centre[1]) return valleyGateFail(ctx, "구역 중심 좌표를 입력해 주세요.");
    key = `zone${index}`;
  } else {
    let town = valleyWildTown(server);
    if (!town || global.valleyPolygonBoundary(frame[0] - town.getDouble("x"), frame[2] - town.getDouble("z"),
        valleyFarmPolygonFor()).distance >= -Number(global.valleyWildGateRules.radius)) {
      return valleyGateFail(ctx, "마을 기준 위치를 정하고 바깥 선 안쪽의 관문 좌표를 입력해 주세요.");
    }
  }
  let error = valleyWildGateCheck(server, { frame: frame, dimension: kind === "town" ? "minecraft:overworld" : "valley:wild" });
  if (error) return valleyGateFail(ctx, error);
  let all = server.persistentData.getCompound("valleyWildGates");
  let tag = new ValleyLandTag();
  ["x", "y", "z"].forEach((axis, i) => tag.putInt(axis, frame[i]));
  all.put(key, tag);
  server.persistentData.put("valleyWildGates", all);
  server.persistentData.remove("valleyWildSpawn");
  valleyGateSessions.forEach((session, uuid) => {
    if (session.gate.dimension) valleyGateSessions.delete(uuid);
  });
  ctx.source.sendSuccess(Text.green(`야생 관문 등록 · ${key} ${frame.join(" ")}`), false);
  return 1;
};

const valleyWildGateProtected = (level, pos) => {
  let server = level.getServer();
  for (let i = 0; i < global.valleyWildZones.length; i++) {
    let gate = valleyWildGateGet(server, "zone", i);
    if (gate && global.valleyWildGateProtects(gate.frame, Number(pos.getX()), Number(pos.getZ()))) return true;
  }
  return false;
};

global.valleyWildGateBucketGuard = (event) => {
  let level = event.getLevel();
  let player = event.getEntity();
  let hit = event.getTarget();
  if (level.isClientSide() || String(level.dimension) !== "valley:wild" || player.hasPermissions(2) ||
      !hit || String(hit.getType()) !== "BLOCK") return;
  let pos = hit.getBlockPos();
  if (!valleyWildGateProtected(level, pos) && !valleyWildGateProtected(level, pos.relative(hit.getDirection()))) return;
  player.setStatusMessage(Text.red("야생 관문 둘레에서는 양동이를 쓸 수 없어요."));
  event.setCanceled(true);
};

global.valleyWildGateExplosionGuard = (event) => {
  let level = event.getLevel();
  if (level.isClientSide() || String(level.dimension) !== "valley:wild") return;
  let source = event.getExplosion().getIndirectSourceEntity();
  if (source && source.isPlayer() && source.hasPermissions(2)) return;
  let blocks = event.getAffectedBlocks().iterator();
  while (blocks.hasNext()) {
    if (valleyWildGateProtected(level, blocks.next())) blocks.remove();
  }
};

ServerEvents.commandRegistry((e) => {
  const { commands: Commands, arguments: Arguments } = e;
  let gate = Commands.literal("valleygate");
  ["home", "town", "list", "menu", "wild"].forEach((action) => {
    gate.then(Commands.literal(action).executes((ctx) => valleyGateChoose(ctx, action)));
  });
  gate.then(Commands.literal("visit").then(Commands.argument("uuid", Arguments.WORD.create(e))
    .executes((ctx) => valleyGateChoose(ctx, "visit", String(Arguments.WORD.getResult(ctx, "uuid"))))));
  e.register(gate);
  e.register(Commands.literal("valley").requires((src) => src.hasPermission(2)).then(Commands.literal("gate")
    .then(Commands.literal("set").executes(valleyGateSet))
    .then(Commands.literal("status").executes(valleyGateStatus))));
  let xyz = (kind) => Commands.argument("x", Arguments.INTEGER.create(e))
    .then(Commands.argument("y", Arguments.INTEGER.create(e))
      .then(Commands.argument("z", Arguments.INTEGER.create(e)).executes((ctx) =>
        valleyWildGateRegister(ctx, kind, kind === "zone" ? Number(Arguments.INTEGER.getResult(ctx, "n")) : null,
          ["x", "y", "z"].map((axis) => Number(Arguments.INTEGER.getResult(ctx, axis)))))));
  e.register(Commands.literal("valley").requires((src) => src.hasPermission(2)).then(Commands.literal("wildgate")
    .then(Commands.literal("set").then(Commands.literal("town").then(xyz("town")))
      .then(Commands.literal("zone").then(Commands.argument("n", Arguments.INTEGER.create(e)).then(xyz("zone")))))
    .then(Commands.literal("status").executes((ctx) => {
      let server = ctx.source.server;
      let description = (gate) => gate ? gate.frame.join(" ") : "미등록";
      let rows = [`마을 ${description(valleyWildGateGet(server, "town"))}`];
      for (let i = 0; i < global.valleyWildZones.length; i++) {
        rows.push(`${i}번 ${description(valleyWildGateGet(server, "zone", i))}`);
      }
      ctx.source.sendSuccess(Text.of(`야생 관문 · ${rows.join(" · ")}`), false);
      return 1;
    }))));
});
