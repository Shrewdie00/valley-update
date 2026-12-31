// Valley: land (spec 4, docs/decisions-land.md). Farm world = overworld (flat): town and personal farms. Wild world = valley:wild (normal terrain), reached through the wild gate.
//   /부지                              where my plot is
//   /valley plot give <player>        next prepared personal farm
//   /valley plot take <name|uuid>      unclaims a plot without reusing the farm
//   /valley plot list | auto on|off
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

// Rough ground on the grass of these chunks, at the farm height.
const valleyRoughGround = (level, chunks) => {
  let y = Number(global.valleyFarmLayout.feet);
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
// still applies: 81 chunks fits under the 500 default).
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

const valleyPlotGive = (player) => {
  let server = player.server;
  let town = valleyTownChunk(server);
  if (!town) return { error: "마을 위치를 먼저 정해 주세요 (농장 월드에서 /valley town set)" };
  if (valleyPlotOf(server, player.uuid)) return { error: `${player.username}님은 이미 부지가 있어요` };
  let state = valleyFarmState(server);
  let index = Number(state.getInt("next"));
  let cell = global.valleyFarmCell(index);
  if (!cell) return { error: "배정할 농장이 모두 소진됐어요. 관리자에게 알려 주세요." };
  if (index >= state.getInt("built")) {
    valleyFarmRequest(server, index + 1);
    return { waiting: true, error: "농장을 만들고 있어요. 다 되면 알려 드릴게요." };
  }

  let chunks = global.valleyPlotChunks(town, cell, 0);
  let problem = valleyClaim(server, valleyTeamData(player), chunks);
  if (problem) return { error: problem };
  valleyRoughGround(server.overworld(), chunks);
  let feetY = Number(global.valleyFarmLayout.feet);
  let plot = new ValleyLandTag();
  plot.putString("cell", `${cell[0]},${cell[1]}`);
  plot.putInt("level", 0);
  plot.putString("name", player.username);
  valleyPlotSave(server, player.uuid, plot);
  state.putInt("next", index + 1);
  let signup = valleySignupOf(server, player.uuid);
  if (signup) {
    signup.remove("plotPending");
    signup.remove("plotPendingOrder");
  }

  let centre = global.valleyCellCentre(town, cell);
  let x = centre[0];
  let z = centre[1];
  server.runCommandSilent(`execute in minecraft:overworld run spawnpoint ${player.username} ${x} ${feetY} ${z}`);
  player.tell(Text.green(`부지를 받았어요! 위치: ${x}, ${z}. 이제 여기서 부활해요.`));
  valleyFarmStockNotice(server, state);
  return { message: `${player.username}님에게 ${index + 1}번 농장을 줬어요` };
};

const valleyPlotExpand = (player, toLevel) => {
  let server = player.server;
  let town = valleyTownChunk(server);
  let plot = valleyPlotOf(server, player.uuid);
  if (!town || !plot) return "부지가 있어야 쓸 수 있어요";
  let step = global.valleyPlotExpansion(Number(plot.getInt("level")), toLevel);
  if (step === "already") return "이미 이만큼 넓혔어요";
  if (step === "skip") {
    let previous = global.valleyPlotSizes[toLevel - 1];
    return `먼저 ${previous}×${previous}청크 확장권을 써 주세요`;
  }
  let cell = valleyCellOf(plot);
  let before = {};
  global.valleyPlotChunks(town, cell, toLevel - 1).forEach((c) => (before[`${c[0]},${c[1]}`] = true));
  let added = global.valleyPlotChunks(town, cell, toLevel).filter((c) => !before[`${c[0]},${c[1]}`]);
  let manager = ValleyChunksAPI.api().getManager();
  let taken = added.filter((c) => manager.getChunk(valleyChunkPos(server.overworld(), c[0], c[1])) != null).length;
  if (taken) return `넓힐 자리 중 ${taken}청크가 이미 다른 땅이에요. 관리자에게 알려 주세요`; // the deed is kept
  let problem = valleyClaim(server, valleyTeamData(player), added);
  if (problem) return problem;
  valleyRoughGround(server.overworld(), added);
  plot.putInt("level", toLevel);
  valleyPlotSave(server, player.uuid, plot);
  return null;
};

const valleyPlotDeedLevels = { "society:plot_deed_5": 1, "society:plot_deed_7": 2, "society:plot_deed_9": 3 };
ItemEvents.rightClicked((e) => {
  let toLevel = valleyPlotDeedLevels[String(e.item.id)];
  if (!toLevel || valleyRestrictionOf(e.player, e.item.id)) return;
  let problem = valleyPlotExpand(e.player, toLevel);
  if (problem) {
    e.player.setStatusMessage(Text.red(problem));
    return;
  }
  let size = global.valleyPlotSizes[toLevel];
  e.player.tell(Text.green(`부지를 ${size}×${size}청크로 넓혔어요!`));
  if (!e.player.isCreative()) e.item.shrink(1);
});

// Farm world: building only inside claims (FTB Chunks then decides who). Interacting stays free (town shops).
const valleyCanBuildHere = (player, level, pos) => {
  if (player && player.hasPermissions(2)) return true;
  let dimension = String(level.dimension);
  if (dimension === "valley:wild") return !valleyWildGateProtected(level, pos);
  if (!player || dimension !== "minecraft:overworld") return true;
  return ValleyChunksAPI.api().getManager().getChunk(new ValleyChunkDimPos(level, pos)) != null;
};
// The pack hoe sets blocks directly, so FTB does not get a block-edit event for each position.
const valleyCanTillHere = (player, level, pos, hand) =>
  valleyCanBuildHere(player, level, pos) &&
  !ValleyChunksAPI.api().getManager().shouldPreventInteraction(player, hand, pos, ValleyLandProtection.EDIT_BLOCK, null);
const valleyBuildRefuse = (e) => {
  let message = String(e.level.dimension) === "valley:wild"
    ? "야생 관문 둘레는 바꿀 수 없어요." : "농장 월드에서는 내 부지 안에서만 지을 수 있어요.";
  if (e.player) e.player.setStatusMessage(Text.red(message));
  e.cancel();
};
BlockEvents.placed((e) => {
  if (!valleyCanBuildHere(e.player, e.level, e.block.pos)) valleyBuildRefuse(e);
});
BlockEvents.broken((e) => {
  if (!valleyCanBuildHere(e.player, e.level, e.block.pos)) valleyBuildRefuse(e);
});

// /valley plot auto on: valley_signup.js gives the plot right after signing up.

ServerEvents.commandRegistry((e) => {
  const { commands: Commands, arguments: Arguments } = e;
  const reply = (ctx, text) => {
    ctx.source.sendSuccess(Text.of(text), true);
    return 1;
  };
  const givePlot = (ctx) => {
    let player = ctx.source.server.getPlayer(Arguments.WORD.getResult(ctx, "who"));
    let result = player ? valleyPlotGive(player) : { error: "접속 중인 플레이어에게만 부지를 줄 수 있어요" };
    if (result.waiting) {
      ctx.source.sendSuccess(Text.yellow(result.error), false);
      return 0;
    }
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
    if (!town || !plot) {
      let signup = valleySignupOf(player.server, player.uuid);
      if (signup && signup.getBoolean("plotPending")) {
        ctx.source.sendSuccess(Text.yellow("농장 배정을 기다리고 있어요."), false);
        return 1;
      }
      return reply(ctx, "아직 부지가 없어요. 관리자에게 받으세요.");
    }
    let centre = global.valleyCellCentre(town, valleyCellOf(plot));
    let x = centre[0];
    let z = centre[1];
    let size = global.valleyPlotSizes[plot.getInt("level")];
    player.tell(Text.yellow("마을 농장 문으로 들어가 [내 농장으로]를 누르면 갈 수 있어요."));
    return reply(ctx, `내 부지: 가운데 ${x}, ${z} / 크기 ${size}×${size}청크 (${size * 16}×${size * 16}칸)`);
  }));

  e.register(
    Commands.literal("valley")
      .requires((src) => src.hasPermission(2))
      .then(
        Commands.literal("plot")
          .then(Commands.literal("give").then(Commands.argument("who", Arguments.WORD.create(e))
            .executes(givePlot)))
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
            return reply(ctx, `${name}님의 부지 ${plot.getString("cell")}을 회수했어요. 지은 것은 남아 있고, 이 농장은 다시 배정하지 않아요.`);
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
          .then(Commands.literal("auto")
            .then(Commands.literal("on").executes((ctx) => {
              ctx.source.server.persistentData.putBoolean("valleyPlotAuto", true);
              valleySignupWakePlots();
              return reply(ctx, "신청을 마치면 부지를 자동으로 줘요");
            }))
            .then(Commands.literal("off").executes((ctx) => {
              ctx.source.server.persistentData.putBoolean("valleyPlotAuto", false);
              return reply(ctx, "부지 자동 배정을 껐어요");
            })))
      )
  );
});
