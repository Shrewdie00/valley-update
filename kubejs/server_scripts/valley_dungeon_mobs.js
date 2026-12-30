const ValleyDungeonUUID = Java.loadClass("java.util.UUID");
const ValleyDungeonResource = Java.loadClass("net.minecraft.resources.ResourceLocation");
const ValleyDungeonPlayerList = Java.loadClass("java.util.ArrayList");
const ValleyDungeonChunkPos = Java.loadClass("net.minecraft.world.level.ChunkPos");

const valleyDungeonNewRunTag = () =>
  String(global.valleyDungeonMobRules.runTagPrefix) + String(ValleyDungeonUUID.randomUUID()).replace(/-/g, "");

const valleyDungeonNewCombat = () => ({
  spawned: false, zeroSince: null, left: null, nextStatus: 0,
  bar: null, bossTimes: null, attackIndex: 0, warning: null, defeat: null,
});

global.valleyDungeonMobsLeft = (run) => run.combat.left;

const valleyDungeonPosition = (entity) => [Number(entity.x), Number(entity.y), Number(entity.z)];

const valleyDungeonInside = (room, position) => position.every((value, axis) =>
  value >= room.origin[axis] && value < room.farCorner[axis] + 1);

const valleyDungeonRoomPlayers = (run, online) => online.filter((player) =>
  String(player.level.dimension) === valleyDungeonDimension() && player.isAlive() &&
  valleyDungeonInside(run.room.bounds, valleyDungeonPosition(player)));

const valleyDungeonSlotAt = (entity) => {
  const stride = Number(global.valleyDungeonRunRules.slotSpacing);
  const slot = Math.floor((Number(entity.z) - Number(global.valleyDungeonRules.origin[2])) / stride + 0.5);
  return slot >= 0 && slot < Number(global.valleyDungeonRunRules.maxSlots) ? slot : -1;
};

// Reject old entities as soon as their chunks bring them back, including after a restart.
global.valleyDungeonEntityJoin = (event) => {
  const level = event.getLevel();
  if (level.isClientSide() || String(level.dimension) !== valleyDungeonDimension()) return;
  const entity = event.getEntity();
  const rules = global.valleyDungeonMobRules;
  const slot = valleyDungeonSlotAt(entity);
  const run = valleyDungeonRuns[slot];
  if (entity.tags.contains(String(rules.mobTag))) {
    if (run && !run.open && entity.tags.contains(run.tag) &&
        valleyDungeonInside(run.room.bounds, valleyDungeonPosition(entity))) return;
    event.setCanceled(true);
    return;
  }
  // Mummy scarabs are PathfinderMobs and would bypass the room count.
  if (entity.isLiving() && (entity.isMonster() || String(entity.type) === "rottencreatures:scarab")) {
    event.setCanceled(true);
    return;
  }
  if (String(entity.type) !== "minecraft:item" || slot < 0) return;
  if (event.loadedFromDisk()) {
    if (!run || !entity.tags.contains(run.tag)) event.setCanceled(true);
  } else if (run) {
    entity.addTag(run.tag);
  }
};

// Rotten Creatures can replace a burning or snow-covered zombie before vanilla handles its death.
global.valleyDungeonBeforeDamage = (event) => {
  const entity = event.getEntity();
  if (String(entity.level.dimension) !== valleyDungeonDimension()) return;
  const rules = global.valleyDungeonMobRules;
  if (entity.isPlayer()) {
    let run = valleyDungeonRunOf(entity);
    if (!run) return;
    let scale = Number(rules.floors[String(run.floor)].damageScale);
    if (scale === 1) return;
    // The causing entity owns arrows, fireballs and wind charges. Scripted /damage has no owner.
    let source = event.getSource().getActual(); // KubeJS renames getEntity
    if (source && source.tags.contains(String(rules.mobTag))) {
      event.setAmount(Number(event.getAmount()) * scale);
    }
    return;
  }
  if (String(entity.type) !== "minecraft:zombie" || !entity.tags.contains(String(rules.mobTag)) ||
      Number(event.getAmount()) < Number(entity.getHealth())) return;
  entity.extinguish();
  entity.setIsInPowderSnow(false);
  entity.wasInPowderSnow = false;
};

const valleyDungeonCleanSlot = (server, slot) => {
  const level = server.getLevel(valleyDungeonDimension());
  if (!level) return;
  const tag = String(global.valleyDungeonMobRules.mobTag);
  level.getEntities().forEach((entity) => {
    if (valleyDungeonSlotAt(entity) === slot && (String(entity.type) === "minecraft:item" || entity.tags.contains(tag))) {
      entity.discard();
    }
  });
};

const valleyDungeonBossBarId = (slot) => new ValleyDungeonResource("valley", "dungeon_boss_" + slot);

const valleyDungeonRemoveBossBar = (server, slot) => {
  const bars = server.getCustomBossEvents();
  const bar = bars.get(valleyDungeonBossBarId(slot));
  if (!bar) return;
  bar.removeAllPlayers();
  bars.remove(bar);
};

const valleyDungeonShowBoss = (server, run, health) => {
  const bars = server.getCustomBossEvents();
  const boss = global.valleyDungeonMobRules.floors[String(run.floor)].boss;
  const bar = bars.create(valleyDungeonBossBarId(run.slot), Text.gold(String(boss.name)));
  bar.setMax(health);
  bar.setValue(health);
  run.combat.bar = bar;
};

const valleyDungeonUpdateBossBar = (bar, players) => {
  const viewers = new ValleyDungeonPlayerList();
  for (let player of players) viewers.add(player);
  bar.setPlayers(viewers);
};

const valleyDungeonEntitiesReady = (level, room) => {
  const [x, y, z] = room.origin;
  const [farX, , farZ] = room.farCorner;
  for (let cx = x >> 4; cx <= (farX >> 4); cx++) {
    for (let cz = z >> 4; cz <= (farZ >> 4); cz++) {
      if (!level.isPositionEntityTicking(new BlockPos(cx * 16, y, cz * 16)) ||
          !level.areEntitiesLoaded(ValleyDungeonChunkPos.asLong(cx, cz))) return false;
    }
  }
  return true;
};

const valleyDungeonLivingMobs = (level, run) => {
  const bounds = run.room.bounds;
  const far = bounds.farCorner;
  const marked = String(global.valleyDungeonMobRules.mobTag);
  const area = AABB.of(bounds.origin[0], bounds.origin[1], bounds.origin[2], far[0] + 1, far[1] + 1, far[2] + 1);
  const living = [];
  level.getEntitiesWithin(area).forEach((entity) => {
    if (entity.tags.contains(marked) && entity.tags.contains(run.tag) && entity.isAlive()) living.push(entity);
  });
  return living;
};

const valleyDungeonWorldSpawn = (room, point) => [
  room.origin[0] + Number(point[0]) + 0.5,
  room.origin[1] + Number(point[1]),
  room.origin[2] + Number(point[2]) + 0.5,
];

const valleyDungeonEntryCenter = (run) => {
  const room = run.room.bounds;
  const [low, high] = valleyDungeonDoorAt(run.floor, run.room.name, room, run.entry);
  return low.map((value, axis) => (value + high[axis]) / 2 - room.origin[axis]);
};

const valleyDungeonSummon = (server, run, mob, point, health, role) => {
  const rules = global.valleyDungeonMobRules;
  const tags = [run.tag, String(rules.mobTag)];
  if (role) tags.push(role);
  // Supplying NBT to /summon skips vanilla's random equipment, babies, jockeys and spider buffs.
  let attributes = '{Name:"minecraft:generic.max_health",Base:' + health + 'd}';
  let extra = "";
  if (String(mob.id) === "minecraft:zombie" || String(mob.id) === "minecraft:husk") {
    attributes += ',{Name:"minecraft:zombie.spawn_reinforcements",Base:0d}';
    extra = ",IsBaby:0b";
  }
  if (String(mob.hand)) extra += ',HandItems:[{id:"' + mob.hand + '",Count:1b},{}]';
  if (role === String(rules.bossTag)) {
    let name = JSON.stringify({ text: String(mob.name), insertion: "valley_scale:" + Number(mob.scale) });
    extra += ',CustomName:' + JSON.stringify(name) + ',CustomNameVisible:1b';
  }
  const nbt = '{Tags:' + JSON.stringify(tags) + ',PersistenceRequired:1b,CanPickUpLoot:0b,DeathLootTable:"minecraft:empty",' +
    'HandDropChances:[0f,0f],ArmorDropChances:[0f,0f,0f,0f],Attributes:[' + attributes + '],Health:' + health + 'f' + extra + '}';
  return server.runCommandSilent("execute in " + valleyDungeonDimension() + " run summon " + mob.id + " " +
    valleyDungeonWorldSpawn(run.room.bounds, point).join(" ") + " " + nbt) > 0;
};

const valleyDungeonSpawnRoom = (server, level, run, now) => {
  const rules = global.valleyDungeonMobRules;
  const floor = rules.floors[String(run.floor)];
  const data = global.valleyDungeonSpawnRules[String(run.floor)][run.room.name];
  const scale = global.valleyDungeonMobScale(run.floor, run.members.length);
  if (run.room.name === "boss") {
    if (!valleyDungeonSummon(server, run, floor.boss, data.boss, scale.bossHealth, String(rules.bossTag)) ||
        valleyDungeonLivingMobs(level, run).length !== 1) return false;
    valleyDungeonShowBoss(server, run, scale.bossHealth);
    run.combat.bossTimes = global.valleyDungeonBossTimes(now);
  } else {
    let plan = global.valleyDungeonPickMobSpawns(run.floor, data.points, valleyDungeonEntryCenter(run), scale.count, Math.random);
    if (plan.length !== scale.count) return false;
    for (let spawn of plan) {
      let mob = floor.mobs[spawn.kind];
      if (!valleyDungeonSummon(server, run, mob, spawn.point, Number(mob.health) * scale.mobHealth, "")) return false;
    }
    if (valleyDungeonLivingMobs(level, run).length !== scale.count) return false;
  }
  run.combat.spawned = true;
  return true;
};

const valleyDungeonBossAdds = (server, run, boss, mobs, players) => {
  const rules = global.valleyDungeonMobRules;
  const floor = rules.floors[String(run.floor)];
  const helper = floor.mobs[String(floor.boss.adds)];
  const tag = String(rules.addTag);
  const max = Number(rules.addLimit) - mobs.filter((mob) => mob.tags.contains(tag)).length;
  const count = Math.min(Number(rules.addCount), max);
  if (count <= 0) return;
  const room = run.room.bounds;
  const anchor = valleyDungeonPosition(boss);
  const occupied = mobs.concat(players).map(valleyDungeonPosition);
  const door = valleyDungeonEntryCenter(run);
  const points = [];
  global.valleyDungeonSpawnRules[String(run.floor)].boss.points.forEach((point) => {
    if (global.valleyDungeonFarFromDoor(point, door)) points.push({ point: point, position: valleyDungeonWorldSpawn(room, point) });
  });
  points.sort((a, b) => global.valleyDungeonDistanceSq(a.position, anchor) - global.valleyDungeonDistanceSq(b.position, anchor));
  const health = Number(helper.health) * global.valleyDungeonMobScale(run.floor, run.members.length).mobHealth;
  let added = 0;
  for (let spot of points) {
    if (occupied.some((at) => global.valleyDungeonDistanceSq(at, spot.position) < 4)) continue;
    if (!valleyDungeonSummon(server, run, helper, spot.point, health, tag)) continue;
    occupied.push(spot.position);
    if (++added >= count) return;
  }
};

const valleyDungeonAttackPrefix = (position) =>
  "execute in " + valleyDungeonDimension() + " positioned " + position.join(" ") + " run ";

const valleyDungeonAttackWarning = (server, target, color) => {
  const position = target.position;
  const [x, y, z] = position;
  const radius = target.radius;
  const diagonal = radius * 0.7071067812;
  const prefix = valleyDungeonAttackPrefix(position);
  for (let offset of [[radius, 0], [-radius, 0], [0, radius], [0, -radius],
    [diagonal, diagonal], [-diagonal, diagonal], [diagonal, -diagonal], [-diagonal, -diagonal], [0, 0]]) {
    server.runCommandSilent(prefix + "particle minecraft:dust " + color + " 1.5 " + (x + offset[0]) + " " +
      (y + 0.15) + " " + (z + offset[1]) + " 0.15 0.02 0.15 0 8 force @a[distance=..48]");
  }
};

// Find a dry floor with two free blocks, staying inside this room.
const valleyDungeonGround = (level, room, position) => {
  const x = Math.floor(position[0]);
  const z = Math.floor(position[2]);
  if (x <= room.origin[0] || x >= room.farCorner[0] || z <= room.origin[2] || z >= room.farCorner[2]) return null;
  const bottom = room.origin[1] + 1;
  const y = Math.min(Math.floor(position[1]), room.farCorner[1] - 2);
  for (let height = y; height >= bottom; height--) {
    let feet = new BlockPos(x, height, z);
    let head = new BlockPos(x, height + 1, z);
    let below = new BlockPos(x, height - 1, z);
    let floor = level.getBlockState(below);
    if (level.getBlockState(feet).isAir() && level.getBlockState(head).isAir() &&
        floor.getFluidState().isEmpty() && !floor.getCollisionShape(level, below).isEmpty()) return [x + 0.5, height, z + 0.5];
  }
  return null;
};

const valleyDungeonGroundPatches = (level, run, targets, bossPosition) => {
  const room = run.room.bounds;
  const patches = [];
  for (let target of targets) {
    let at = valleyDungeonGround(level, room, target.position);
    if (at && !patches.some((patch) => global.valleyDungeonDistanceSq(patch.position, at) === 0)) {
      patches.push({ position: at, radius: target.radius });
    }
  }
  if (patches.length === 4) return patches;
  // Offset targets can be a wall or drop. Use the nearest known floor points for the remaining patches.
  const points = global.valleyDungeonSpawnRules[String(run.floor)].boss.points.map((point) => valleyDungeonWorldSpawn(room, point));
  points.sort((a, b) => global.valleyDungeonDistanceSq(a, bossPosition) - global.valleyDungeonDistanceSq(b, bossPosition));
  for (let at of points) {
    if (patches.some((patch) => global.valleyDungeonDistanceSq(patch.position, at) === 0)) continue;
    patches.push({ position: at, radius: Number(global.valleyDungeonMobRules.attacks.patches.radius) });
    if (patches.length === 4) break;
  }
  return patches;
};

const valleyDungeonPushFrom = (player, center, strength, lift) => {
  const dx = Number(player.x) - center[0];
  const dz = Number(player.z) - center[2];
  const length = Math.sqrt(dx * dx + dz * dz);
  player.addMotion(length > 0 ? strength * dx / length : 0, lift, length > 0 ? strength * dz / length : 0);
  player.hurtMarked = true;
};

const valleyDungeonPullToBoss = (player, room, boss) => {
  const at = valleyDungeonPosition(boss);
  // Look for a clear landing in front of the boss, then to either side.
  const yaw = Number(valleyRotation(boss)[0]) * 0.01745329252;
  const dx = -Math.sin(yaw) * 3;
  const dz = Math.cos(yaw) * 3;
  for (let offset of [[dx, dz], [dz, -dx], [-dz, dx]]) {
    let landing = valleyDungeonGround(player.level, room, [at[0] + offset[0], at[1] + 1, at[2] + offset[1]]);
    if (landing && Math.abs(landing[1] - at[1]) <= 2 &&
        valleyDungeonTeleport(player, valleyDungeonDimension(), landing, valleyRotation(player))) {
      player.fallDistance = 0;
      return;
    }
  }
  valleyDungeonPushFrom(player, at, -1.45, 0.25);
};

const valleyDungeonStrike = (server, run, boss, players, warning, hit) => {
  const attack = warning.attack;
  const effects = global.valleyDungeonMobRules.attacks[attack];
  const particle = attack === "patches" ? "minecraft:flame" : "minecraft:explosion";
  for (let target of warning.targets) {
    let prefix = valleyDungeonAttackPrefix(target.position);
    server.runCommandSilent(prefix + "particle " + particle + " ~ ~0.2 ~ 0.5 0.1 0.5 0 6 force @a[distance=..48]");
    server.runCommandSilent(prefix + "playsound minecraft:entity.generic.explode hostile @a[distance=..48] ~ ~ ~ 1 1");
  }
  for (let player of players) {
    if (attack === "pull" && String(player.uuid) !== warning.player) continue;
    let position = valleyDungeonPosition(player);
    let target = warning.targets.find((area) => global.valleyDungeonDistanceSq(position, area.position) <= area.radius * area.radius);
    if (!target) continue;
    if (attack === "pull") {
      valleyDungeonPullToBoss(player, run.room.bounds, boss);
      continue;
    }
    server.runCommandSilent(valleyDungeonAttackPrefix(target.position) + "damage " + player.username + " " + hit + " minecraft:mob_attack");
    if (attack === "gust") valleyDungeonPushFrom(player, target.position, 1.45, 0.45);
    if (effects.effect) player.potionEffects.add(String(effects.effect), Number(effects.ticks), 0, false, true);
  }
};

const valleyDungeonTickBoss = (server, run, boss, mobs, players, now) => {
  const combat = run.combat;
  const rules = global.valleyDungeonMobRules;
  const stats = rules.floors[String(run.floor)].boss;
  if (combat.bossTimes === null) combat.bossTimes = global.valleyDungeonBossTimes(now);
  if (now >= combat.nextStatus) valleyDungeonUpdateBossBar(combat.bar, players);
  combat.bar.setValue(Math.ceil(Number(boss.getHealth())));

  const max = global.valleyDungeonMobScale(run.floor, run.members.length).bossHealth;
  const interval = global.valleyDungeonBossInterval(run.floor, Number(boss.getHealth()), max);
  const actions = global.valleyDungeonBossActions(combat.bossTimes, combat.warning, now, interval);
  if (actions.adds) {
    combat.bossTimes.adds = now + Number(rules.addIntervalMs);
    valleyDungeonBossAdds(server, run, boss, mobs, players);
  }
  if (actions.warn) {
    let attack = String(stats.attacks[combat.attackIndex]);
    let bossPosition = valleyDungeonPosition(boss);
    let positions = players.map(valleyDungeonPosition);
    let targets = global.valleyDungeonBossTargets(attack, bossPosition, positions, Math.random);
    let pullPlayer = null;
    if (attack === "pull") {
      let index = positions.findIndex((at) => global.valleyDungeonDistanceSq(at, targets[0].position) === 0);
      pullPlayer = String(players[index].uuid);
    } else if (attack === "patches") {
      targets = valleyDungeonGroundPatches(boss.level, run, targets, bossPosition);
    }
    combat.attackIndex = (combat.attackIndex + 1) % stats.attacks.length;
    combat.bossTimes.lastAttack = now;
    combat.warning = { attack: attack, targets: targets, player: pullPlayer, ends: now + Number(rules.warningMs), next: now };
    let warningPosition = targets.length ? targets[0].position : bossPosition;
    server.runCommandSilent(valleyDungeonAttackPrefix(warningPosition) +
      "playsound minecraft:block.note_block.bell hostile @a[distance=..48] ~ ~ ~ 1 0.6");
  }
  if (actions.strike) {
    let warning = combat.warning;
    combat.warning = null;
    valleyDungeonStrike(server, run, boss, players, warning, Number(stats.hit));
  }
  if (combat.warning && now >= combat.warning.next) {
    let color = String(rules.attacks[combat.warning.attack].color);
    for (let target of combat.warning.targets) valleyDungeonAttackWarning(server, target, color);
    combat.warning.next = now + Number(rules.warningRepeatMs);
  }
};

const valleyDungeonPauseCombat = (combat) => {
  combat.zeroSince = null;
  combat.left = null;
  if (combat.bossTimes !== null) {
    if (combat.bar) valleyDungeonUpdateBossBar(combat.bar, []);
    combat.bossTimes = null;
    combat.warning = null;
    combat.nextStatus = 0;
  }
};

const valleyDungeonTickCombat = (server, run, online, now) => {
  const rules = global.valleyDungeonMobRules;
  const combat = run.combat;
  const level = server.getLevel(valleyDungeonDimension());
  const players = valleyDungeonRoomPlayers(run, online);
  if (!players.length || !level || !valleyDungeonEntitiesReady(level, run.room.bounds)) {
    valleyDungeonPauseCombat(combat);
    return true;
  }
  if (!combat.spawned) {
    if (now - run.entered < Number(rules.spawnDelayMs)) return true;
    if (!valleyDungeonSpawnRoom(server, level, run, now)) return false;
  }

  const mobs = valleyDungeonLivingMobs(level, run);
  if (combat.defeat) {
    for (let mob of mobs) mob.discard();
    valleyDungeonRemoveBossBar(server, run.slot);
    combat.bar = null;
    combat.left = 0;
    return true;
  }

  const boss = mobs.find((mob) => mob.tags.contains(String(rules.bossTag)));
  if (boss) valleyDungeonTickBoss(server, run, boss, mobs, players, now);
  const count = global.valleyDungeonMobCountState(combat.zeroSince, mobs.length, now);
  combat.zeroSince = count.zeroSince;
  combat.left = count.left;
  if (combat.left === 0 && combat.bar) {
    valleyDungeonRemoveBossBar(server, run.slot);
    combat.bar = null;
  }
  // A short effect, so it runs out by itself when boss helpers raise the count again.
  if (mobs.length <= Number(rules.glowAt)) {
    for (let mob of mobs) mob.potionEffects.add("minecraft:glowing", 40, 0, true, false);
  }
  if (now >= combat.nextStatus) {
    combat.nextStatus = now + Number(rules.statusMs);
    let message = mobs.length ? "남은 몹 " + mobs.length + "마리" : "곧 문이 열려요.";
    for (let player of players) player.setStatusMessage(Text.yellow(message));
    // Endermen, ghouls and phantoms wait to be provoked, so give idle mobs someone to chase.
    for (let mob of mobs) {
      if (mob.getTarget() != null) continue;
      let at = valleyDungeonPosition(mob);
      let distance = (player) => global.valleyDungeonDistanceSq(valleyDungeonPosition(player), at);
      mob.setTarget(players.slice().sort((a, b) => distance(a) - distance(b))[0]);
    }
  }
  return true;
};

EntityEvents.death((e) => {
  const entity = e.entity;
  if (String(entity.level.dimension) !== valleyDungeonDimension() ||
      !entity.tags.contains(String(global.valleyDungeonMobRules.bossTag))) return;
  const run = valleyDungeonRuns[valleyDungeonSlotAt(entity)];
  if (run && run.room.name === "boss" && entity.tags.contains(run.tag) && !run.combat.defeat) {
    run.combat.defeat = valleyDungeonPosition(entity);
    global.valleyDungeonBossDefeated(entity.server, run, run.combat.defeat);
    // If a lethal mob hit and the boss's death landed in the same tick, the clear wins.
    if (run.failed) {
      run.failed = false;
      for (let uuid of run.members) entity.server.persistentData.remove(valleyDungeonFeeKey(uuid));
    }
  }
});

EntityEvents.drops((e) => {
  if (String(e.entity.level.dimension) === valleyDungeonDimension() &&
      e.entity.tags.contains(String(global.valleyDungeonMobRules.mobTag))) e.cancel();
});

