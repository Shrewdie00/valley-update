// Valley: land (spec 4, docs/decisions-land.md). Farm world = overworld (flat): town and fixed plot spots
// from the village plan. Wild world = valley:wild (normal terrain), reached across the farm edge.
//   /부지                              where my plot is
//   /valley plot give <player> [number]   selected open plot or next free plot
//   /valley plot take <name|uuid>      unclaims and frees a plot
//   /valley plot list | open <n> | auto on|off
//   /valley wild spawn set | go
// In the farm world nobody but admins builds outside claimed chunks; players can't claim or unclaim themselves
// (startup_scripts/valley_land.js).
const ValleyChunksAPI = Java.loadClass("dev.ftb.mods.ftbchunks.api.FTBChunksAPI");
const ValleyLandProtection = Java.loadClass("dev.ftb.mods.ftbchunks.api.Protection");
const ValleyChunkDimPos = Java.loadClass("dev.ftb.mods.ftblibrary.math.ChunkDimPos");
const ValleyLandBlockPos = Java.loadClass("net.minecraft.core.BlockPos");
const ValleyLandTag = Java.loadClass("net.minecraft.nbt.CompoundTag");

const valleyChunkPos = (level, x, z) => new ValleyChunkDimPos(level, new ValleyLandBlockPos(x * 16, 0, z * 16));

const valleyTownChunk = (server) => {
  let town = server.persistentData.getCompound("valleyTown");
  if (!town.contains("x") || town.getString("dim") !== "minecraft:overworld") return null;
  return [Math.floor(town.getDouble("x")) >> 4, Math.floor(town.getDouble("z")) >> 4, Math.floor(town.getDouble("y"))];
};

const valleyPlots = (server) => server.persistentData.getCompound("valleyPlots");
const valleyPlotOf = (server, uuid) => {
  let plots = valleyPlots(server);
  return plots.contains(String(uuid)) ? plots.getCompound(String(uuid)) : null;
};
const valleyPlotUuidPattern = /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;
const valleyPlotOwnerId = (server, who) => {
  let plots = valleyPlots(server);
  let lower = who.toLowerCase();
  if (valleyPlotUuidPattern.test(who)) return plots.contains(lower) ? lower : null;
  if (!/^[A-Za-z0-9_]{1,16}$/.test(who)) return null;
  let uuid = null;
  plots.getAllKeys().forEach((k) => {
    if (String(plots.getCompound(k).getString("name")).toLowerCase() === lower) uuid = String(k);
  });
  if (uuid) return uuid;
  let online = server.getPlayer(who);
  return online && plots.contains(String(online.uuid)) ? String(online.uuid) : null;
};
const valleyPlotSave = (server, uuid, plot) => {
  let plots = valleyPlots(server);
  if (plot) plots.put(String(uuid), plot);
  else plots.remove(String(uuid));
  console.info(`[Valley] plot ${uuid} ${plot ? `cell ${plot.getString("cell")} level ${plot.getInt("level")}` : "removed"}`); // for disputes
  server.persistentData.put("valleyPlots", plots);
};
const valleyCellOf = (plot) => plot.getString("cell").split(",").map(Number);

// Plots saved before 7×7 was dropped (2026-12-03) can hold level 2; clamp them to the largest size left.
ServerEvents.loaded((e) => {
  let plots = valleyPlots(e.server);
  let top = global.valleyPlotSizes.length - 1;
  plots.getAllKeys().forEach((k) => {
    let plot = plots.getCompound(k);
    if (plot.getInt("level") > top) {
      plot.putInt("level", top);
      valleyPlotSave(e.server, k, plot);
    }
  });
});
const valleyCellCentre = (town, cell) => [
  (town[0] + cell[0] * global.valleyPlotCell) * 16 + 8,
  (town[1] + cell[1] * global.valleyPlotCell) * 16 + 8,
];

// Village plots have level pads at different heights.
const valleyPlotFeetY = (cell, town) => {
  let y = global.valleyPlotGroundY[cell.join(",")];
  return y === undefined ? town[2] : Number(y) + 1;
};

// Rough ground on the grass of these chunks, at the plot's pad height.
const valleyRoughGround = (level, chunks, y) => {
  chunks.forEach((c) => {
    let cx = c[0];
    let cz = c[1];
    for (let x = cx * 16; x < cx * 16 + 16; x++) {
      for (let z = cz * 16; z < cz * 16 + 16; z++) {
        let id = global.valleyDebrisFor(Math.random(), Math.random());
        if (!id || level.getBlock(x, y - 1, z).id !== "minecraft:grass_block" || !level.getBlock(x, y, z).id.endsWith("air")) continue;
        level.getBlock(x, y, z).set(id);
      }
    }
  });
};

// Claims chunks for the player's team (the server source skips the player-claim block and the claim limit check
// still applies: 25 chunks is far below the 500 default).
const valleyClaim = (server, data, chunks) => {
  let level = server.overworld();
  let source = server.createCommandSourceStack();
  let manager = ValleyChunksAPI.api().getManager();
  let claimed = [];
  let failedAt;
  let pending = null;
  try {
    for (let c of chunks) {
      failedAt = c;
      let pos = valleyChunkPos(level, c[0], c[1]);
      if (manager.getChunk(pos) != null) break;
      pending = pos;
      if (!data.claim(source, pos, false).isSuccess()) break;
      claimed.push(pos);
      pending = null;
    }
    if (claimed.length === chunks.length) return null;
  } catch (err) {
    console.warn(`[Valley] plot claim at ${failedAt}: ${err}`);
    // FTB registers the chunk before calling its after-claim hooks.
    let registered = pending && manager.getChunk(pending);
    if (registered && data.equals(registered.getTeamData())) claimed.push(pending);
  }
  let undoFailed = false;
  claimed.forEach((pos) => {
    try {
      if (data.unclaim(source, pos, false).isSuccess()) return;
    } catch (err) {
      console.warn(`[Valley] plot claim rollback at ${pos}: ${err}`);
    }
    if (manager.getChunk(pos) == null) return;
    undoFailed = true;
    console.warn(`[Valley] could not undo plot claim at ${pos}`);
  });
  return undoFailed
    ? `${failedAt} 청크를 점유하지 못했고 일부 점유가 남았어요. 관리자에게 알려 주세요`
    : `${failedAt} 청크를 점유하지 못했어요. 관리자에게 알려 주세요`;
};

const valleyTeamData = (player) => ValleyChunksAPI.api().getManager().getOrCreateData(player);

const valleyPlotGive = (player, number) => {
  let server = player.server;
  let town = valleyTownChunk(server);
  if (!town) return { error: "마을 위치를 먼저 정해 주세요 (농장 월드에서 /valley town set)" };
  if (valleyPlotOf(server, player.uuid)) return { error: `${player.username}님은 이미 부지가 있어요` };
  let plots = valleyPlots(server);
  let taken = {};
  plots.getAllKeys().forEach((k) => (taken[plots.getCompound(k).getString("cell")] = true));
  let open = server.persistentData.contains("valleyPlotOpen") ? server.persistentData.getInt("valleyPlotOpen") : Number(global.valleyPlotSpotsOpen);
  let total = global.valleyPlotSpots.length;
  let cell;
  if (number == null) {
    cell = global.valleyNextFreeCell(open, (k) => taken[k] === true);
    if (!cell) {
      if (open >= total) return { error: `빈 부지가 없어요. 부지 ${total}곳을 모두 열었어요` };
      return { error: `빈 부지가 없어요. 예비 부지를 열어 주세요 (/valley plot open ${Math.min(open + 8, total)})` };
    }
  } else {
    if (number < 1 || number > total) return { error: `부지 번호는 1번부터 ${total}번까지 입력해 주세요` };
    if (number > open) return { error: `${number}번 부지는 아직 닫혀 있어요 (/valley plot open ${number})` };
    let spot = global.valleyPlotSpots[number - 1];
    cell = [Number(spot[0]), Number(spot[1])];
    if (taken[cell.join(",")]) return { error: `${number}번 부지는 이미 주인이 있어요` };
  }

  let chunks = global.valleyPlotChunks(town, cell, 0);
  let problem = valleyClaim(server, valleyTeamData(player), chunks);
  if (problem) return { error: problem };
  let feetY = valleyPlotFeetY(cell, town);
  valleyRoughGround(server.overworld(), chunks, feetY);
  let plot = new ValleyLandTag();
  plot.putString("cell", `${cell[0]},${cell[1]}`);
  plot.putInt("level", 0);
  plot.putString("name", player.username);
  valleyPlotSave(server, player.uuid, plot);
  let signup = valleySignupOf(server, player.uuid);
  if (signup) signup.remove("plotPending");

  let centre = valleyCellCentre(town, cell);
  let x = centre[0];
  let z = centre[1];
  server.runCommandSilent(`execute in minecraft:overworld run spawnpoint ${player.username} ${x} ${feetY} ${z}`);
  player.tell(Text.green(`부지를 받았어요! 위치: ${x}, ${z} (마을에서 걸어가세요). 이제 여기서 부활해요.`));
  let label = number == null ? `부지 (${cell})` : `${number}번 부지`;
  return { message: `${player.username}님에게 ${label}를 줬어요` };
};

// Deed: level 0 -> 1 (5x5).
const valleyPlotExpand = (player) => {
  let toLevel = 1;
  let server = player.server;
  let town = valleyTownChunk(server);
  let plot = valleyPlotOf(server, player.uuid);
  if (!town || !plot) return "부지가 있어야 쓸 수 있어요";
  if (plot.getInt("level") > 0) return "이미 이만큼 넓혔어요";
  let cell = valleyCellOf(plot);
  let before = {};
  global.valleyPlotChunks(town, cell, toLevel - 1).forEach((c) => (before[`${c[0]},${c[1]}`] = true));
  let added = global.valleyPlotChunks(town, cell, toLevel).filter((c) => !before[`${c[0]},${c[1]}`]);
  let manager = ValleyChunksAPI.api().getManager();
  let taken = added.filter((c) => manager.getChunk(valleyChunkPos(server.overworld(), c[0], c[1])) != null).length;
  if (taken) return `넓힐 자리 중 ${taken}청크가 이미 다른 땅이에요. 관리자에게 알려 주세요`; // the deed is kept
  let problem = valleyClaim(server, valleyTeamData(player), added);
  if (problem) return problem;
  valleyRoughGround(server.overworld(), added, valleyPlotFeetY(cell, town));
  plot.putInt("level", toLevel);
  valleyPlotSave(server, player.uuid, plot);
  return null;
};

ItemEvents.rightClicked((e) => {
  if (String(e.item.id) !== "society:plot_deed_5" || valleyRestrictionOf(e.player, e.item.id)) return;
  let problem = valleyPlotExpand(e.player);
  if (problem) {
    e.player.setStatusMessage(Text.red(problem));
    return;
  }
  let size = global.valleyPlotSizes[1];
  e.player.tell(Text.green(`부지를 ${size}×${size}청크로 넓혔어요!`));
  if (!e.player.isCreative()) e.item.shrink(1);
});

// Farm world: building only inside claims (FTB Chunks then decides who). Interacting stays free (town shops).
const valleyCanBuildHere = (player, level, pos) => {
  if (!player || player.hasPermissions(2) || String(level.dimension) !== "minecraft:overworld") return true;
  return ValleyChunksAPI.api().getManager().getChunk(new ValleyChunkDimPos(level, pos)) != null;
};
// The pack hoe sets blocks directly, so FTB does not get a block-edit event for each position.
const valleyCanTillHere = (player, level, pos, hand) =>
  valleyCanBuildHere(player, level, pos) &&
  !ValleyChunksAPI.api().getManager().shouldPreventInteraction(player, hand, pos, ValleyLandProtection.EDIT_BLOCK, null);
const valleyBuildRefuse = (e) => {
  e.player.setStatusMessage(Text.red("농장 월드에서는 내 부지 안에서만 지을 수 있어요"));
  e.cancel();
};
BlockEvents.placed((e) => {
  if (!valleyCanBuildHere(e.player, e.level, e.block.pos)) valleyBuildRefuse(e);
});
BlockEvents.broken((e) => {
  if (!valleyCanBuildHere(e.player, e.level, e.block.pos)) valleyBuildRefuse(e);
});

// /valley plot auto on: valley_signup.js gives the plot right after signing up.

const valleyWildSpawnRadius = (dx, dz, polygon, reach) => {
  // Keep the centre-based admin hint by measuring its limit in this direction.
  let length = Math.sqrt(dx * dx + dz * dz);
  let nx = length ? dx / length : 1, nz = length ? dz / length : 0;
  let low = 0, high = reach;
  polygon.forEach((point) => {
    let x = Number(point[0]), z = Number(point[1]);
    high = Math.max(high, reach + Math.sqrt(x * x + z * z));
  });
  while (high - low > 0.01) {
    let middle = (low + high) / 2;
    if (global.valleyPolygonBoundary(nx * middle, nz * middle, polygon).distance > reach) high = middle;
    else low = middle;
  }
  return Math.floor(low);
};

const valleyWildSavedSpawn = (server, centre, polygon, minimum) => {
  let spot = server.persistentData.getCompound("valleyWildSpawn");
  if (!spot.contains("y")) return null;
  let dx = spot.getDouble("x") - centre[0];
  let dz = spot.getDouble("z") - centre[1];
  let distance = global.valleyPolygonBoundary(dx, dz, polygon).distance;
  if (distance <= (minimum === undefined ? 0 : minimum) + 0.001 || distance > Number(global.valleyWildReach)) return null;
  return spot;
};

// The saved wild spawn has an exact feet position checked on the ground when set.
const valleyToWildSpot = (player, spot) => {
  if (!spot) return false;
  let x = Math.floor(spot.getDouble("x"));
  let y = spot.getDouble("y");
  let z = Math.floor(spot.getDouble("z"));
  let feet = player.level.getBlock(x, Math.floor(y), z).id;
  let below = player.level.getBlock(x, Math.floor(y - 0.01), z).id;
  if (below.endsWith("air") || below === "minecraft:water" || below === "minecraft:lava" ||
      feet === "minecraft:water" || feet === "minecraft:lava") return false;
  // decimals keep /tp from moving whole numbers to the block centre
  let at = ["x", "y", "z"].map((k) => Number(spot.getDouble(k)).toFixed(3)).join(" ");
  return player.server.runCommandSilent(`execute in valley:wild run tp ${player.username} ${at}`) > 0;
};
const valleyWildSpread = (player, x, z, radius, centre, polygon, minimum) => {
  let placed = player.server.runCommandSilent(`execute in valley:wild run spreadplayers ${Number(x).toFixed(3)} ${Number(z).toFixed(3)} 0 ${radius} false ${player.username}`);
  if (placed <= 0 || player.y === 320 || Math.abs(player.x - x) > radius || Math.abs(player.z - z) > radius) return false;
  let dx = player.x - centre[0];
  let dz = player.z - centre[1];
  let distance = global.valleyPolygonBoundary(dx, dz, polygon).distance;
  return distance > 0 && distance >= minimum && distance <= Number(global.valleyWildReach);
};

const valleyToWildAt = (player, wx, wz, minimum, radius) => {
  let min = minimum === undefined ? 0 : minimum;
  let range = radius === undefined ? 8 : radius;
  let server = player.server;
  let polygon = valleyFarmPolygonFor(server);
  let centre = valleyWildCentre(server);
  let fromDimension = String(player.level.dimension);
  let fromPosition = [player.x, player.y, player.z].map((coord) => Number(coord).toFixed(3)).join(" ");
  let fromWild = fromDimension === "valley:wild";
  // spreadplayers only moves within the player's own world, so step into the wild first, then find the ground.
  // Forge can cancel a cross-dimension teleport while the command still counts the target as a success.
  let entered = fromWild || (server.runCommandSilent(`execute in valley:wild run tp ${player.username} ${Number(wx).toFixed(3)} 320 ${Number(wz).toFixed(3)}`) > 0 &&
    String(player.level.dimension) === "valley:wild");
  if (!entered) {
    player.tell(Text.red("야생으로 이동하지 못했어요. 관리자에게 알려 주세요."));
    return false;
  }

  let dx = wx - centre[0];
  let dz = wz - centre[1];
  let side = global.valleyPolygonLanding(dx, dz, polygon, min + 12);
  // An 8-block search can pick a point on the wrong side of the wall. Recheck every landing.
  if (valleyWildSpread(player, wx, wz, range, centre, polygon, min) ||
      (range > 4 && valleyWildSpread(player, wx, wz, 4, centre, polygon, min)) ||
      valleyWildSpread(player, centre[0] + side[0], centre[1] + side[1], 8, centre, polygon, min) ||
      valleyToWildSpot(player, valleyWildSavedSpawn(server, centre, polygon, min))) {
    if (!fromWild) player.tell(Text.green("야생에 왔어요. 결계나 마을 귀환 주문서로 돌아갈 수 있어요."));
    return true;
  }
  if (global.valleyTownTeleport(player)) {
    player.tell(Text.red("야생에서 설 곳을 찾지 못해 마을로 왔어요 (관리자: 야생에서 /valley wild spawn set)"));
    return false;
  }
  if (server.runCommandSilent(`execute in ${fromDimension} run tp ${player.username} ${fromPosition}`) > 0 &&
      String(player.level.dimension) === fromDimension) {
    player.tell(Text.red("야생으로 이동하지 못했어요. 관리자에게 알려 주세요."));
  } else {
    console.warn(`[Valley] Could not return ${player.username} to ${fromDimension} ${fromPosition} after a failed wild transfer`);
    player.tell(Text.red("출발지로 돌아가지 못했어요. 관리자에게 알려 주세요."));
  }
  return false;
};

ServerEvents.commandRegistry((e) => {
  const { commands: Commands, arguments: Arguments } = e;
  const reply = (ctx, text) => {
    ctx.source.sendSuccess(Text.of(text), true);
    return 1;
  };
  const givePlot = (ctx, number) => {
    let player = ctx.source.server.getPlayer(Arguments.WORD.getResult(ctx, "who"));
    let result = player ? valleyPlotGive(player, number) : { error: "접속 중인 플레이어에게만 부지를 줄 수 있어요" };
    if (result.error) {
      ctx.source.sendFailure(Text.red(result.error));
      return 0;
    }
    ctx.source.sendSuccess(Text.green(result.message), true);
    return 1;
  };
  e.register(Commands.literal("부지").executes((ctx) => {
    let player = ctx.source.player;
    if (!player) return 0;
    let town = valleyTownChunk(ctx.source.server);
    let plot = valleyPlotOf(ctx.source.server, player.uuid);
    if (!town || !plot) return reply(ctx, "아직 부지가 없어요. 관리자에게 받으세요.");
    let centre = valleyCellCentre(town, valleyCellOf(plot));
    let x = centre[0];
    let z = centre[1];
    let size = global.valleyPlotSizes[plot.getInt("level")];
    return reply(ctx, `내 부지: 가운데 ${x}, ${z} / 크기 ${size}×${size}청크 (${size * 16}×${size * 16}칸)`);
  }));

  e.register(
    Commands.literal("valley")
      .requires((src) => src.hasPermission(2))
      .then(
        Commands.literal("plot")
          .then(Commands.literal("give").then(Commands.argument("who", Arguments.WORD.create(e))
            .executes((ctx) => givePlot(ctx, null))
            .then(Commands.argument("number", Arguments.INTEGER.create(e))
              .executes((ctx) => givePlot(ctx, Number(Arguments.INTEGER.getResult(ctx, "number")))))))
          .then(Commands.literal("take").then(Commands.argument("who", Arguments.WORD.create(e)).executes((ctx) => {
            let server = ctx.source.server;
            let who = String(Arguments.WORD.getResult(ctx, "who"));
            let town = valleyTownChunk(server);
            let uuid = valleyPlotOwnerId(server, who);
            if (!uuid || !town) return reply(ctx, `${who}님의 부지가 없어요`);
            let plot = valleyPlotOf(server, uuid);
            let name = plot.getString("name") || who;
            let manager = ValleyChunksAPI.api().getManager();
            let source = server.createCommandSourceStack();
            global.valleyPlotChunks(town, valleyCellOf(plot), plot.getInt("level")).forEach((c) => {
              let pos = valleyChunkPos(server.overworld(), c[0], c[1]);
              let claimed = manager.getChunk(pos);
              if (claimed) claimed.getTeamData().unclaim(source, pos, false);
            });
            valleyPlotSave(server, uuid, null);
            return reply(ctx, `${name}님의 부지 ${plot.getString("cell")} 를 비웠어요 (지은 것은 남아 있어요)`);
          })))
          .then(Commands.literal("list").executes((ctx) => {
            let plots = valleyPlots(ctx.source.server);
            let rows = [];
            plots.getAllKeys().forEach((k) => {
              let p = plots.getCompound(k);
              rows.push(`${p.getString("name")} ${p.getString("cell")} (${global.valleyPlotSizes[p.getInt("level")]}×)`);
            });
            return reply(ctx, `부지 ${rows.length}개: ${rows.join(", ")}`);
          }))
          .then(Commands.literal("open").then(Commands.argument("n", Arguments.INTEGER.create(e)).executes((ctx) => {
            let n = Arguments.INTEGER.getResult(ctx, "n");
            let total = global.valleyPlotSpots.length;
            if (n < 1 || n > total) {
              ctx.source.sendFailure(Text.red(`열 부지 수는 1곳부터 ${total}곳까지 입력해 주세요`));
              return 0;
            }
            ctx.source.server.persistentData.putInt("valleyPlotOpen", n);
            ctx.source.sendSuccess(Text.green(`부지 ${n}곳까지 열었어요`), true);
            return 1;
          })))
          .then(Commands.literal("auto")
            .then(Commands.literal("on").executes((ctx) => {
              ctx.source.server.persistentData.putBoolean("valleyPlotAuto", true);
              return reply(ctx, "신청을 마치면 부지를 자동으로 줘요");
            }))
            .then(Commands.literal("off").executes((ctx) => {
              ctx.source.server.persistentData.putBoolean("valleyPlotAuto", false);
              return reply(ctx, "부지 자동 배정을 껐어요");
            })))
      )
      .then(
        Commands.literal("wild")
          .then(Commands.literal("spawn").then(Commands.literal("set").executes((ctx) => {
            let p = ctx.source.player;
            let polygon = valleyFarmPolygonFor(ctx.source.server);
            let centre = valleyWildCentre(ctx.source.server);
            let reach = Number(global.valleyWildReach) - 16;
            let dx = p ? p.x - centre[0] : 0, dz = p ? p.z - centre[1] : 0;
            let distance = global.valleyPolygonBoundary(dx, dz, polygon).distance;
            if (!p || String(p.level.dimension) !== "valley:wild" || !p.onGround() || p.isInWater() || p.isInLava() ||
                distance <= 0 || distance > reach) {
              return reply(ctx, `야생에서 결계 밖, 구역 중심부터 ${valleyWildSpawnRadius(dx, dz, polygon, reach)}칸 안쪽의 땅 위에 서서 써 주세요`);
            }
            let tag = new ValleyLandTag(); // the exact feet position: rounding down could put them inside a slab
            tag.putDouble("x", p.x);
            tag.putDouble("y", p.y);
            tag.putDouble("z", p.z);
            ctx.source.server.persistentData.put("valleyWildSpawn", tag);
            return reply(ctx, `야생 도착 지점을 저장했어요: ${Math.floor(p.x)} ${Math.floor(p.y)} ${Math.floor(p.z)}`);
          })))
          .then(Commands.literal("go").executes((ctx) => {
            let player = ctx.source.player;
            if (!player) return 0;
            let centre = valleyWildCentre(player.server);
            let polygon = valleyFarmPolygonFor(player.server);
            let spot = valleyWildSavedSpawn(player.server, centre, polygon);
            let east = polygon.reduce((a, b) => Number(a[0]) >= Number(b[0]) ? a : b);
            let offset = global.valleyPolygonLanding(Number(east[0]), Number(east[1]), polygon, 4);
            valleyWildDismount(player);
            return valleyToWildAt(player, spot ? spot.getDouble("x") : centre[0] + offset[0],
              spot ? spot.getDouble("z") : centre[1] + offset[1]) ? 1 : 0;
          }))
      )
  );
});
