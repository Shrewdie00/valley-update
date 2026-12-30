// Active runs live in memory. Return points, due fees, door resets and rewards survive a restart.
const valleyDungeonRuns = [];
const valleyDungeonRunReturn = "valleyDungeonRunReturn";
const valleyDungeonFeeKey = (uuid) => `valleyDungeonFee_${uuid}`;

const valleyDungeonRunOf = (player) => {
  const uuid = String(player.uuid);
  return valleyDungeonRuns.find((run) => !!run && run.members.indexOf(uuid) !== -1);
};

// run = null hides the map.
const valleyDungeonShowMap = (player, run) => {
  let visited = [];
  if (run) run.cleared.forEach((id) => visited.push(String(id)));
  player.paint(global.valleyDungeonMapPaint(run ? run.map.cells : null, run ? run.cell : null, visited));
};

const valleyDungeonOnline = (server, run, leaving) => {
  const online = [];
  server.players.forEach((player) => {
    let uuid = String(player.uuid);
    if (uuid !== leaving && run.members.indexOf(uuid) !== -1) online.push(player);
  });
  return online;
};

const valleyDungeonWriteDoor = (server, level, bounds, block) => {
  const [low, high] = bounds;
  // A doorway fits inside one chunk, which may be unloaded during a restart or after logout.
  level.getChunk(low[0] >> 4, low[2] >> 4);
  if (server.runCommandSilent(`execute in ${valleyDungeonDimension()} run fill ${low.join(" ")} ${high.join(" ")} ${block}`) > 0) return true;
  // /fill also returns zero when the blocks were already correct.
  for (let x = low[0]; x <= high[0]; x++) {
    for (let y = low[1]; y <= high[1]; y++) {
      for (let z = low[2]; z <= high[2]; z++) {
        if (String(level.getBlock(x, y, z).id) !== block) return false;
      }
    }
  }
  return true;
};

const valleyDungeonRestoreDoors = (server, slot) => {
  const data = server.persistentData;
  const key = valleyDungeonDirtyKey(slot);
  if (!data.contains(key)) return true;
  const saved = String(data.getString(key)).split("/");
  const floor = saved.length === 1 ? 1 : Number(saved[0]);
  const name = saved[saved.length - 1];
  const room = valleyDungeonRoomAt(floor, name, slot);
  const level = server.getLevel(valleyDungeonDimension());
  if (!room || !level) return false;
  try {
    for (let side of Object.keys(global.valleyDungeonRunRules.directions)) {
      if (!valleyDungeonWriteDoor(server, level, valleyDungeonDoorAt(floor, name, room, side),
        String(global.valleyDungeonRunRules.doorBlock))) return false;
    }
  } catch (error) {
    console.error(`[valley] 던전 ${slot}번 자리 문 복구 오류: ${error}`);
    return false;
  }
  data.remove(key);
  return true;
};

const valleyDungeonOpenDoors = (server, run) => {
  const level = server.getLevel(valleyDungeonDimension());
  if (!level) return false;
  server.persistentData.putString(valleyDungeonDirtyKey(run.slot), `${run.floor}/${run.room.name}`);
  for (let door of run.room.doors) {
    if (!valleyDungeonWriteDoor(server, level, door.bounds, "minecraft:air")) return false;
  }
  run.cleared.add(run.cell);
  run.open = true;
  return true;
};

const valleyDungeonRunRoom = (server, run, cellId, entry) => {
  const cell = run.map.cells[cellId];
  const room = valleyDungeonRoomAt(run.floor, cell.room, run.slot);
  const level = server.getLevel(valleyDungeonDimension());
  if (!level) return null;
  const landing = valleyDungeonDoorLanding(level, valleyDungeonDoorAt(run.floor, cell.room, room, entry), entry);
  if (!landing) return null;
  const doors = Object.keys(cell.doors).map((side) => ({
    side: side, next: cell.doors[side], bounds: valleyDungeonDoorAt(run.floor, cell.room, room, side),
  }));
  return { name: cell.room, bounds: room, landing: landing, doors: doors };
};

const valleyDungeonArrive = (player, room) => {
  if (!valleyDungeonTeleport(player, valleyDungeonDimension(), room.landing.position, room.landing.rotation)) return false;
  player.fallDistance = 0;
  return true;
};

const valleyDungeonReturn = (player) => {
  const data = player.persistentData;
  const server = player.server;
  let moved = false;
  for (let key of [valleyDungeonRunReturn, valleyDungeonShowReturn]) {
    if (!data.contains(key)) continue;
    let point = null;
    try {
      point = JSON.parse(String(data.getString(key)));
    } catch (error) {
      console.error(`[valley] 던전 귀환 위치를 읽을 수 없어요: ${error}`);
    }
    if (point && point.dimension !== valleyDungeonDimension() && server.getLevel(point.dimension) &&
        valleyDungeonTeleport(player, point.dimension, point.position, point.rotation)) {
      moved = true;
      break;
    }
  }
  if (!moved) moved = valleyDungeonWithMove(player, () => global.valleyTownTeleport(player));
  if (!moved) {
    // A fresh test world may have no town marker yet.
    let spawn = server.overworld().getSharedSpawnPos();
    moved = valleyDungeonTeleport(player, "minecraft:overworld",
      [Number(spawn.x) + 0.5, Number(spawn.y), Number(spawn.z) + 0.5], [0, 0]);
  }
  if (moved) {
    player.fallDistance = 0;
    data.remove(valleyDungeonRunReturn);
    data.remove(valleyDungeonShowReturn);
  }
  return moved;
};

const valleyDungeonCollectFee = (player) => {
  const server = player.server;
  const key = valleyDungeonFeeKey(String(player.uuid));
  if (!server.persistentData.getBoolean(key)) return;
  // The existing fee may already have charged the account when issuing the receipt fails.
  server.persistentData.remove(key);
  try {
    global.handleFee(server, player, "skull_cavern");
  } catch (error) {
    console.error(`[valley] ${player.username}의 던전 병원비 처리 오류: ${error}`);
    player.tell(Text.red("병원비를 처리하는 중 문제가 생겼어요. 관리자에게 알려 주세요."));
  }
};

const valleyDungeonFinish = (server, run, reason, online) => {
  const outcome = run.completedAt === null ? reason : "success";
  delete valleyDungeonRuns[run.slot];
  try {
    try {
      valleyDungeonRemoveBossBar(server, run.slot);
    } finally {
      valleyDungeonCleanSlot(server, run.slot);
    }
  } catch (error) {
    console.error(`[valley] 던전 ${run.slot}번 자리 정리 오류: ${error}`);
  }
  if (!valleyDungeonRestoreDoors(server, run.slot)) {
    console.error(`[valley] 던전 ${run.slot}번 자리 문을 닫지 못했어요.`);
  }
  const messages = {
    success: `던전 ${run.floor}층 도전을 마쳤어요.`,
    failed: "함께 쓸 부활을 모두 써서 도전에 실패했어요.",
    abandoned: "팀의 던전 도전을 포기했어요.",
    timeout: "45분이 지나 던전 도전이 끝났어요.",
    offline: "팀원 모두가 5분 넘게 접속하지 않아 도전이 끝났어요.",
    error: "던전에 문제가 생겨 도전이 끝났어요.",
  };
  for (let player of online) {
    valleyDungeonShowMap(player, null);
    valleyDungeonCollectFee(player);
    let message = messages[outcome];
    if (outcome === "success") player.tell(Text.gold(message));
    else player.tell(outcome === "failed" || outcome === "error" ? Text.red(message) : Text.yellow(message));
    if (!valleyDungeonReturn(player)) {
      player.tell(Text.red("돌아가지 못했어요. 다시 접속해 주세요."));
      continue;
    }
    valleyDungeonCollectRewardsSafely(player, null);
  }
};

const valleyDungeonJoinable = (leader, floor) => {
  const team = ValleyTeamsAPI.api().getManager();
  const maxRange = Number(global.valleyDungeonRunRules.teamRange);
  const nearby = [];
  leader.server.players.forEach((player) => {
    if (String(player.uuid) === String(leader.uuid) || String(player.level.dimension) !== String(leader.level.dimension) ||
        !player.isAlive() || valleyDungeonRunOf(player)) return;
    let x = Number(player.x) - Number(leader.x);
    let y = Number(player.y) - Number(leader.y);
    let z = Number(player.z) - Number(leader.z);
    let distance = x * x + y * y + z * z;
    if (distance <= maxRange * maxRange && team.arePlayersInSameTeam(leader.uuid, player.uuid)) {
      nearby.push({ player: player, distance: distance });
    }
  });
  nearby.sort((a, b) => a.distance - b.distance);
  const ready = nearby.filter((row) => {
    let problem = valleyDungeonEntryProblem(row.player, false, floor);
    if (!problem) return true;
    row.player.tell(Text.red(problem));
    leader.tell(Text.yellow(problem === valleyDungeonArmorNotice ?
      `${row.player.username}님은 갑옷을 갖추지 않아 같이 들어가지 않아요.` :
      `${row.player.username}님은 같이 들어갈 수 없어요. ${problem}`));
    return false;
  });
  return [leader].concat(ready.slice(0, Number(global.valleyDungeonRunRules.teamSize) - 1).map((row) => row.player));
};

// The first free slot that is already built, else the first free one to build. Slots are kept and reused.
const valleyDungeonPickSlot = (server, floor) => {
  const occupied = new Set();
  const baseZ = Number(global.valleyDungeonRules.origin[2]);
  const spacing = Number(global.valleyDungeonRunRules.slotSpacing);
  server.players.forEach((player) => {
    if (String(player.level.dimension) === valleyDungeonDimension()) {
      occupied.add(Math.floor((Number(player.z) - baseZ) / spacing));
    }
  });
  let unbuilt = null;
  const data = server.persistentData;
  for (let slot = 0; slot < Number(global.valleyDungeonRunRules.maxSlots); slot++) {
    if (occupied.has(slot) || valleyDungeonRuns[slot] || !valleyDungeonRestoreDoors(server, slot)) continue;
    if (data.getBoolean(valleyDungeonBuiltKey(floor, slot)) ||
        (floor === 1 && data.getBoolean(valleyDungeonLegacyBuiltKey(slot)))) {
      return { slot: slot, built: true };
    }
    if (unbuilt === null) unbuilt = { slot: slot, built: false };
  }
  return unbuilt;
};

const valleyDungeonStart = (player, slot, guild, floor) => {
  if (valleyDungeonRunOf(player) || String(player.level.dimension) === valleyDungeonDimension()) return 0;
  const problem = valleyDungeonEntryProblem(player, guild, floor);
  if (problem) {
    player.tell(Text.red(problem));
    return 0;
  }
  const server = player.server;
  const players = valleyDungeonJoinable(player, floor);
  const map = global.valleyDungeonDrawMap(valleyDungeonFloor(floor).rooms, Math.random);
  const entry = String(global.valleyDungeonRunRules.startDoor);
  const now = Date.now();
  const run = {
    floor: floor, slot: slot, tag: valleyDungeonNewRunTag(), combat: valleyDungeonNewCombat(),
    map: map, cell: map.start, entry: entry, heldDoor: entry, room: null, failed: false,
    members: players.map((member) => String(member.uuid)), revives: Number(global.valleyDungeonRunRules.revives),
    started: now, entered: now, emptySince: null, cleared: new Set(), open: false, nextReminder: now, completedAt: null,
  };
  run.room = valleyDungeonRunRoom(server, run, run.cell, run.entry);
  if (!run.room) {
    // Something damaged this slot: build it again next time.
    valleyDungeonForgetBuilt(server.persistentData, floor, slot);
    player.tell(Text.red("던전에 문제가 있어요. 한 번 더 입장해 주세요."));
    return 0;
  }
  valleyDungeonCleanSlot(server, slot);
  for (let member of players) {
    member.persistentData.putString(valleyDungeonRunReturn, JSON.stringify(valleyDungeonHere(member)));
  }
  valleyDungeonRuns[slot] = run;
  for (let member of players) {
    if (member.vehicle) member.stopRiding();
    if (valleyDungeonArrive(member, run.room)) continue;
    valleyDungeonFinish(server, run, "error", players);
    return 0;
  }
  for (let member of players) valleyDungeonShowMap(member, run);
  for (let member of players) member.tell(Text.gold(`던전 ${floor}층 도전을 시작해요. 함께 쓰는 부활은 ${run.revives}번이에요.`));
  return 1;
};

const valleyDungeonEnter = (ctx, guild, floor) => {
  const player = ctx.source.player;
  if (!player) return valleyDungeonFail(ctx, "게임에 접속해서 쓸 수 있어요.");
  const refuse = (message) => {
    if (!guild) return valleyDungeonFail(ctx, message);
    player.tell(Text.red(message));
    return 0;
  };
  if (valleyDungeonRunOf(player) || String(player.level.dimension) === valleyDungeonDimension()) {
    return refuse("이미 던전에 있어요.");
  }
  const problem = valleyDungeonEntryProblem(player, guild, floor);
  if (problem) return refuse(problem);
  if (valleyDungeonBuildJob) return refuse("던전을 만드는 중이에요. 잠시 뒤에 다시 해 주세요.");
  const server = player.server;
  if (!server.getLevel(valleyDungeonDimension())) return refuse("던전 차원을 찾을 수 없어요.");
  const pick = valleyDungeonPickSlot(server, floor);
  if (!pick) return refuse("던전 자리가 모두 찼어요. 잠시 뒤에 다시 와 주세요.");
  if (pick.built) return valleyDungeonStart(player, pick.slot, guild, floor);
  const uuid = String(player.uuid);
  valleyDungeonBuildStart(floor, pick.slot, (server, failed) => {
    let leader = valleyDungeonOnline(server, { members: [uuid] })[0];
    if (!leader) return;
    if (failed.length) leader.tell(Text.red("던전을 만들지 못했어요. 관리자에게 알려 주세요."));
    else valleyDungeonStart(leader, pick.slot, guild, floor);
  });
  player.tell(Text.yellow("던전을 새로 만드는 중이에요. 다 되면 바로 들어가요."));
  return 1;
};

const valleyDungeonAbandon = (ctx) => {
  const player = ctx.source.player;
  if (!player) return valleyDungeonFail(ctx, "게임에 접속해서 쓸 수 있어요.");
  const run = valleyDungeonRunOf(player);
  if (!run) return valleyDungeonFail(ctx, "진행 중인 던전 도전이 없어요.");
  if (run.failed) return valleyDungeonFail(ctx, "도전 실패를 처리하고 있어요.");
  valleyDungeonFinish(player.server, run, "abandoned", valleyDungeonOnline(player.server, run));
  return 1;
};

const valleyDungeonReturnAfterClear = (ctx) => {
  const player = ctx.source.player;
  const run = player && valleyDungeonRunOf(player);
  if (!run || run.completedAt === null) return valleyDungeonFail(ctx, "대장을 쓰러뜨린 뒤에 귀환할 수 있어요.");
  valleyDungeonFinish(player.server, run, "success", valleyDungeonOnline(player.server, run));
  return 1;
};

const valleyDungeonChangeRoom = (server, run, door, online, now) => {
  const entry = String(global.valleyDungeonRunRules.directions[door.side].opposite);
  const next = valleyDungeonRunRoom(server, run, door.next, entry);
  if (!next || !valleyDungeonRestoreDoors(server, run.slot)) return false;
  for (let player of online) {
    if (!valleyDungeonArrive(player, next)) return false;
  }
  run.cell = door.next;
  run.room = next;
  run.entry = entry;
  run.heldDoor = entry;
  run.entered = now;
  run.combat = valleyDungeonNewCombat();
  run.nextReminder = now;
  run.open = false;
  for (let player of online) valleyDungeonShowMap(player, run);
  return !run.cleared.has(run.cell) || valleyDungeonOpenDoors(server, run);
};

const valleyDungeonTickRun = (server, run, now) => {
  const online = valleyDungeonOnline(server, run);
  const ending = run.failed ? "failed" : global.valleyDungeonRunEnding(run.completedAt, run.started, run.emptySince, now);
  if (ending) {
    valleyDungeonFinish(server, run, ending, online);
    return;
  }
  if (!online.length) {
    if (run.emptySince === null) run.emptySince = now;
    if (!run.open) valleyDungeonPauseCombat(run.combat);
    return;
  }
  run.emptySince = null;
  // A mod may change dimensions without using Forge's cancelable travel events.
  for (let player of online) {
    if (String(player.level.dimension) === valleyDungeonDimension()) continue;
    if (!valleyDungeonArrive(player, run.room)) {
      valleyDungeonFinish(server, run, "error", online);
      return;
    }
    run.heldDoor = run.entry;
    player.tell(Text.yellow("도전 중인 던전 방으로 돌아왔어요."));
  }
  if (!run.open) {
    try {
      if (!valleyDungeonTickCombat(server, run, online, now)) {
        valleyDungeonFinish(server, run, "error", online);
        return;
      }
    } catch (error) {
      console.error(`[valley] 던전 ${run.slot}번 자리의 ${run.room.name} 전투 오류: ${error}`);
      valleyDungeonFinish(server, run, "error", online);
      return;
    }
    if (global.valleyDungeonMobsLeft(run) !== 0) return;
    if (!valleyDungeonOpenDoors(server, run)) {
      valleyDungeonFinish(server, run, "error", online);
      return;
    }
  }
  const dimension = valleyDungeonDimension();
  const positions = online.map((player) => ({
    x: Number(player.x), y: Number(player.y), z: Number(player.z), dimension: String(player.level.dimension),
  }));
  const remind = now >= run.nextReminder;
  if (remind) run.nextReminder = now + Number(global.valleyDungeonRunRules.reminderMs);
  for (let door of run.room.doors) {
    let missing = global.valleyDungeonDoorMissing(dimension, door.bounds, door.side, positions);
    // Landing inside the arrival doorway must not immediately send the team back.
    if (door.side === run.heldDoor) {
      if (missing === 0) continue;
      run.heldDoor = null;
    }
    if (missing === null) continue;
    if (missing === 0) {
      if (run.room.name === "boss") valleyDungeonFinish(server, run, run.combat.defeat ? "success" : "error", online);
      else if (!valleyDungeonChangeRoom(server, run, door, online, now)) valleyDungeonFinish(server, run, "error", online);
      return;
    }
    if (!remind) continue;
    for (let i = 0; i < online.length; i++) {
      if (global.valleyDungeonAtDoor(dimension, door.bounds, door.side, positions[i])) {
        online[i].setStatusMessage(Text.yellow(`${missing}명이 더 와야 해요`));
      }
    }
  }
};

ServerEvents.loaded((e) => {
  valleyDungeonRuns.length = 0;
  valleyDungeonBuildJob = null;
  for (let slot = 0; slot < Number(global.valleyDungeonRunRules.maxSlots); slot++) {
    valleyDungeonRemoveBossBar(e.server, slot);
    valleyDungeonCleanSlot(e.server, slot);
    if (!valleyDungeonRestoreDoors(e.server, slot)) console.error(`[valley] 던전 ${slot}번 자리 문을 닫지 못했어요.`);
  }
});

ServerEvents.tick((e) => {
  const now = Date.now();
  valleyDungeonRuns.forEach((run) => valleyDungeonTickRun(e.server, run, now));
});

PlayerEvents.loggedOut((e) => {
  const player = e.player;
  const run = valleyDungeonRunOf(player);
  if (run && !valleyDungeonOnline(player.server, run, String(player.uuid)).length) {
    run.emptySince = Date.now();
    if (!run.open) valleyDungeonPauseCombat(run.combat);
  }
});

PlayerEvents.loggedIn((e) => {
  const player = e.player;
  const server = player.server;
  const run = valleyDungeonRunOf(player);
  if (run) {
    if (run.failed) return; // The next server tick will return every online member.
    let expiry = global.valleyDungeonRunEnding(run.completedAt, run.started, run.emptySince, Date.now());
    if (expiry) {
      valleyDungeonFinish(server, run, expiry, valleyDungeonOnline(server, run));
      return;
    }
    run.emptySince = null;
    run.heldDoor = run.entry;
    valleyDungeonShowMap(player, run);
    if (!valleyDungeonArrive(player, run.room)) {
      valleyDungeonFinish(server, run, "error", valleyDungeonOnline(server, run));
    } else if (run.completedAt !== null) valleyDungeonCollectRewardsSafely(player, run);
    return;
  }
  valleyDungeonShowMap(player, null);
  valleyDungeonCollectFee(player);
  if (String(player.level.dimension) === valleyDungeonDimension() || player.persistentData.contains(valleyDungeonRunReturn)) {
    if (valleyDungeonReturn(player)) player.tell(Text.yellow("던전에서 돌아왔어요."));
    else {
      player.tell(Text.red("던전에서 돌아가지 못했어요. 관리자에게 알려 주세요."));
      return;
    }
  }
  valleyDungeonCollectRewardsSafely(player, null);
});

EntityEvents.death("minecraft:player", (e) => {
  const player = e.entity;
  if (String(player.level.dimension) !== valleyDungeonDimension()) return;
  const run = valleyDungeonRunOf(player);
  if (!run) return;
  if (run.completedAt !== null) {
    player.setHealth(player.getMaxHealth());
    run.heldDoor = run.entry;
    valleyDungeonArrive(player, run.room);
    e.cancel();
    return;
  }
  const remaining = global.valleyDungeonRevivesAfterFall(run.revives);
  player.setHealth(player.getMaxHealth());
  try {
    if (remaining === null) {
      if (!run.failed) {
        // Return on the next tick so other lethal hits from the same attack are canceled here too.
        run.failed = true;
        for (let uuid of run.members) player.server.persistentData.putBoolean(valleyDungeonFeeKey(uuid), true);
      }
    } else {
      run.revives = remaining;
      run.heldDoor = run.entry;
      if (valleyDungeonArrive(player, run.room)) {
        let rules = global.valleyDungeonMobRules;
        player.potionEffects.add("minecraft:resistance", Number(rules.reviveSeconds) * 20, Number(rules.reviveResistance), true, false);
        player.tell(Text.green(`방 입구에서 일어났어요. 팀 부활이 ${remaining}번 남았어요.`));
      } else {
        valleyDungeonFinish(player.server, run, "error", valleyDungeonOnline(player.server, run));
      }
    }
  } catch (error) {
    console.error(`[valley] 던전에서 쓰러진 팀원 처리 오류: ${error}`);
  }
  // Stop vanilla's death/respawn path, including the pack's normal hospital fee and drops.
  e.cancel();
});
