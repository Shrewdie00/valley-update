global.valleyDungeonMobRules = {
  extraCount: 2,
  extraHealth: 0.5,
  doorDistance: 12,
  spawnDelayMs: 1000,
  emptyGraceMs: 1500,
  statusMs: 1000,
  glowAt: 2,
  reviveSeconds: 5,
  reviveResistance: 3,
  mobTag: "valley_dungeon_mob",
  addTag: "valley_dungeon_add",
  bossTag: "valley_dungeon_boss",
  runTagPrefix: "valley_dungeon_run_",
  addIntervalMs: 20000,
  addCount: 2,
  addLimit: 4,
  attackIntervalMs: 12000,
  warningMs: 1500,
  warningRepeatMs: 250,
  floors: {
    "1": {
      count: 6, healthScale: 1, damageScale: 1,
      mobs: {
        zombie: { id: "minecraft:zombie", health: 20, hand: "" },
        skeleton: { id: "minecraft:skeleton", health: 20, hand: "minecraft:bow" },
        spider: { id: "minecraft:spider", health: 16, hand: "" },
      },
      mixes: [["zombie", "zombie", "skeleton", "spider"], ["zombie", "skeleton", "skeleton", "spider"],
        ["zombie", "skeleton", "spider", "spider"]],
      boss: { id: "minecraft:wither_skeleton", name: "스켈레톤 대장", hand: "minecraft:stone_sword",
        health: 150, hit: 10, scale: 1.6, adds: "skeleton", attacks: ["slam"] },
    },
    "2": {
      count: 6, healthScale: 1.4, damageScale: 1.6,
      mobs: {
        stray: { id: "minecraft:stray", health: 20, hand: "minecraft:bow" },
        frostbitten: { id: "rottencreatures:frostbitten", health: 20, hand: "" },
        glacial_hunter: { id: "rottencreatures:glacial_hunter", health: 20, hand: "" },
      },
      mixes: [["stray", "stray", "frostbitten", "glacial_hunter"], ["stray", "frostbitten", "frostbitten", "glacial_hunter"],
        ["stray", "frostbitten", "glacial_hunter", "glacial_hunter"]],
      boss: { id: "trials:breeze", name: "브리즈 대장", hand: "", health: 300, hit: 18,
        scale: 1.75, adds: "stray", attacks: ["gust"] },
    },
    "3": {
      count: 7, healthScale: 1.8, damageScale: 2.2,
      mobs: {
        husk: { id: "minecraft:husk", health: 20, hand: "" },
        mummy: { id: "rottencreatures:mummy", health: 26, hand: "" },
        skeleton: { id: "minecraft:skeleton", health: 20, hand: "minecraft:bow" },
      },
      mixes: [["husk", "husk", "mummy", "skeleton"], ["husk", "mummy", "mummy", "skeleton"],
        ["husk", "mummy", "skeleton", "skeleton"]],
      boss: { id: "rottencreatures:mummy", name: "미라 대장", hand: "", health: 450, hit: 24,
        scale: 1.75, adds: "husk", attacks: ["curse"] },
    },
    "4": {
      count: 8, healthScale: 2.3, damageScale: 2.8,
      mobs: {
        wither_skeleton: { id: "minecraft:wither_skeleton", health: 20, hand: "minecraft:stone_sword" },
        blaze: { id: "minecraft:blaze", health: 20, hand: "" },
        burned: { id: "rottencreatures:burned", health: 22, hand: "" },
      },
      mixes: [["wither_skeleton", "wither_skeleton", "blaze", "burned"], ["wither_skeleton", "blaze", "blaze", "burned"],
        ["wither_skeleton", "blaze", "burned", "burned"]],
      boss: { id: "minecraft:blaze", name: "블레이즈 대장", hand: "", health: 650, hit: 32,
        scale: 1.75, adds: "wither_skeleton", attacks: ["patches"], enrage: 0.7 },
    },
    "5": {
      count: 8, healthScale: 2.7, damageScale: 3,
      mobs: {
        ghoul: { id: "species:ghoul", health: 30, hand: "" },
        enderman: { id: "minecraft:enderman", health: 40, hand: "" },
        phantom: { id: "minecraft:phantom", health: 20, hand: "" },
      },
      mixes: [["ghoul", "ghoul", "enderman", "phantom"], ["ghoul", "enderman", "enderman", "phantom"],
        ["ghoul", "enderman", "phantom", "phantom"]],
      boss: { id: "species:ghoul", name: "구울 대장", hand: "", health: 850, hit: 36,
        scale: 1.75, adds: "ghoul", attacks: ["dark", "pull"], enrage: 0.7 },
    },
  },
  attacks: {
    slam: { radius: 3, color: "1 0.25 0.08" },
    gust: { radius: 6, color: "0.75 0.9 1" },
    curse: { radius: 2, color: "0.85 0.65 0.3", effect: "minecraft:blindness", ticks: 80 },
    patches: { radius: 2, color: "1 0.25 0.08" },
    dark: { radius: 6, color: "0.4 0.2 0.65", effect: "minecraft:darkness", ticks: 120 },
    pull: { radius: 2, color: "0.65 0.3 0.9" },
  },
};

global.valleyDungeonMobScale = (floor, members) => {
  let rules = global.valleyDungeonMobRules;
  let stats = rules.floors[String(floor)];
  let party = 1 + (members - 1) * Number(rules.extraHealth);
  return {
    count: Number(stats.count) + (members - 1) * Number(rules.extraCount),
    mobHealth: Number(stats.healthScale) * party,
    bossHealth: Number(stats.boss.health) * party,
  };
};

global.valleyDungeonDistanceSq = (a, b) => {
  let x = Number(a[0]) - Number(b[0]);
  let y = Number(a[1]) - Number(b[1]);
  let z = Number(a[2]) - Number(b[2]);
  return x * x + y * y + z * z;
};

// The 12-block check is horizontal, measured from the door itself.
global.valleyDungeonFarFromDoor = (point, doorway) => {
  let minimum = Number(global.valleyDungeonMobRules.doorDistance);
  let dx = Number(point[0]) - Number(doorway[0]);
  let dz = Number(point[2]) - Number(doorway[2]);
  return dx * dx + dz * dz >= minimum * minimum;
};

global.valleyDungeonPickMobSpawns = (floor, points, doorway, count, random) => {
  let rules = global.valleyDungeonMobRules.floors[String(floor)];
  let available = [];
  points.forEach((point) => {
    if (global.valleyDungeonFarFromDoor(point, doorway)) available.push(point);
  });
  let mix = rules.mixes[Math.floor(random() * rules.mixes.length)];
  let plan = [];
  for (let i = 0; i < count && available.length; i++) {
    let kind = String(mix[Math.floor(random() * mix.length)]);
    let indices = [];
    for (let index = 0; index < available.length; index++) {
      if (kind !== "spider" || String(available[index][3]) === "true") indices.push(index);
    }
    if (!indices.length) {
      kind = "skeleton";
      for (let index = 0; index < available.length; index++) indices.push(index);
    }
    let index = indices[Math.floor(random() * indices.length)];
    plan.push({ kind: kind, point: available.splice(index, 1)[0] });
  }
  return plan;
};

// A null sample means the team or the entities in some of the chunks were unavailable.
global.valleyDungeonMobCountState = (zeroSince, sample, now) => {
  if (sample === null || sample > 0) return { zeroSince: null, left: sample };
  let since = zeroSince === null ? now : zeroSince;
  let grace = Number(global.valleyDungeonMobRules.emptyGraceMs);
  return { zeroSince: since, left: now - since >= grace ? 0 : null };
};

global.valleyDungeonBossTimes = (now) => {
  return { adds: now + Number(global.valleyDungeonMobRules.addIntervalMs), lastAttack: now };
};

global.valleyDungeonBossInterval = (floor, health, maxHealth) => {
  let rules = global.valleyDungeonMobRules;
  let enrage = rules.floors[String(floor)].boss.enrage;
  return Number(rules.attackIntervalMs) * (enrage && health * 2 < maxHealth ? Number(enrage) : 1);
};

global.valleyDungeonBossActions = (times, warning, now, interval) => ({
  adds: now >= times.adds,
  warn: warning === null && now - times.lastAttack >= interval,
  strike: warning !== null && now >= warning.ends,
});

global.valleyDungeonBossTargets = (attack, bossPos, playerPositions, random) => {
  let radius = Number(global.valleyDungeonMobRules.attacks[attack].radius);
  let centers = [];
  if (attack === "slam") centers = [playerPositions[Math.floor(random() * playerPositions.length)]];
  else if (attack === "gust" || attack === "dark") centers = [bossPos];
  else if (attack === "curse") centers = playerPositions;
  else if (attack === "pull") {
    let farthest = playerPositions[0];
    for (let position of playerPositions) {
      if (global.valleyDungeonDistanceSq(position, bossPos) > global.valleyDungeonDistanceSq(farthest, bossPos)) farthest = position;
    }
    centers = [farthest];
  } else if (attack === "patches") {
    for (let position of playerPositions) {
      if (!centers.some((center) => Number(center[0]) === Number(position[0]) && Number(center[2]) === Number(position[2]))) {
        centers.push(position);
      }
    }
    for (let offset of [[4, 0], [-4, 0], [0, 4], [0, -4]]) {
      if (centers.length >= 4) break;
      let position = [Number(bossPos[0]) + offset[0], Number(bossPos[1]), Number(bossPos[2]) + offset[1]];
      if (!centers.some((center) => Number(center[0]) === position[0] && Number(center[2]) === position[2])) centers.push(position);
    }
  }
  return centers.filter((position) => !!position).map((position) => ({ position: position, radius: radius }));
};

// loadedFromDisk is needed to distinguish a stale ground item from a fresh player drop.
if (typeof ForgeEvents !== "undefined") {
  ForgeEvents.onEvent("net.minecraftforge.event.entity.EntityJoinLevelEvent", (event) => {
    if (global.valleyDungeonEntityJoin) global.valleyDungeonEntityJoin(event);
  });
  ForgeEvents.onEvent("net.minecraftforge.event.entity.living.LivingDamageEvent", (event) => {
    if (global.valleyDungeonBeforeDamage) global.valleyDungeonBeforeDamage(event);
  });
}
