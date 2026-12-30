// Builds one farm at a time using temporary chunk tickets and a fixed block budget.
const ValleyFarmChunkPos = Java.loadClass("net.minecraft.world.level.ChunkPos");
const ValleyFarmTicketType = Java.loadClass("net.minecraft.server.level.TicketType");
const ValleyFarmComparator = Java.loadClass("java.util.Comparator");
const ValleyFarmLeaves = Java.loadClass("net.minecraft.world.level.block.LeavesBlock");

const valleyFarmState = (server) => {
  let data = server.persistentData;
  let state = data.getCompound("valleyFarms");
  if (!data.contains("valleyFarms")) data.put("valleyFarms", state);
  return state;
};

let valleyFarmJob = null;
let valleyFarmTicket = null;
let valleyFarmBuildPaused = false;

const valleyFarmRequest = (server, target) => {
  let state = valleyFarmState(server);
  state.putInt("target", Math.max(target, state.getInt("target")));
  return state.getInt("target");
};

const valleyFarmGateArrival = (town, cell) => {
  let gate = global.valleyFarmGateFrame(global.valleyCellCentre(town, cell));
  return [gate[0] + 0.5, gate[1], gate[2] + Number(global.valleyGateRules.farmOffset) + 0.5];
};

const valleyFarmPlan = (index, centre) => {
  let layout = global.valleyFarmLayout;
  let ground = Number(layout.ground), feet = Number(layout.feet);
  let woods = Number(layout.woods), edge = Number(layout.edge), inset = Number(layout.returnEdge);
  let chunks = new Map();
  let seed = index;
  let random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296;
    return seed / 4294967296;
  };
  let add = (dx, y, dz, id) => {
    let x = centre[0] + dx, z = centre[1] + dz;
    let cx = Math.floor(x / 16), cz = Math.floor(z / 16);
    let key = `${cx},${cz}`;
    if (!chunks.has(key)) chunks.set(key, { x: cx, z: cz, blocks: [] });
    chunks.get(key).blocks.push([x, y, z, id]);
  };

  // Compact crowns overlap the rows visually, with room to walk between the trunks.
  let pond = woods + 6;
  let forest = (x, z, outer) => Math.max(Math.abs(x), Math.abs(z)) >= woods + 2 &&
    Math.max(Math.abs(x), Math.abs(z)) <= outer &&
    Math.abs(Math.abs(x) - inset) >= 2 && Math.abs(Math.abs(z) - inset) >= 2 &&
    (z >= 0 || Math.abs(x) > 6) && Math.pow(x - pond, 2) + Math.pow(z - pond, 2) > 11 * 11;
  for (let x = -edge + 2; x <= edge - 3; x += 6) {
    for (let z = -edge + 2; z <= edge - 3; z += 6) {
      let tx = x + Math.floor(random() * 2), tz = z + Math.floor(random() * 2);
      if (!forest(tx, tz, edge - 2)) continue;
      let oak = random() < 0.68;
      let leaves = oak ? "minecraft:oak_leaves" : "minecraft:birch_leaves";
      let log = oak ? "minecraft:oak_log" : "minecraft:birch_log";
      let height = 4 + Math.floor(random() * 3);
      for (let h = height - 1; h <= height + 1; h++) {
        let width = h === height + 1 ? 1 : 2;
        for (let dx = -width; dx <= width; dx++) {
          for (let dz = -width; dz <= width; dz++) {
            if (Math.abs(dx) === width && Math.abs(dz) === width && (width === 1 || random() < 0.7)) continue;
            if (h < height && dx === 0 && dz === 0) continue;
            add(tx + dx, feet + h, tz + dz, leaves);
          }
        }
      }
      for (let h = 0; h < height; h++) add(tx, feet + h, tz, log);
      let bx = tx + 2, bz = tz + 2;
      if (forest(bx, bz, edge - 1) && random() < 0.5) {
        add(bx, feet, bz, leaves);
        add(bx, feet + 1, bz, leaves);
        if (forest(bx + 1, bz, edge)) add(bx + 1, feet, bz, leaves);
      }
      if (random() < 0.15 && forest(tx - 1, tz, edge)) {
        add(tx - 1, feet, tz, random() < 0.7 ? "minecraft:grass" : "minecraft:azure_bluet");
      }
    }
  }

  for (let z = -woods - 8; z <= -woods; z++) {
    for (let x = -2; x <= 2; x++) add(x, ground, z, "minecraft:dirt_path");
  }
  let gate = global.valleyFarmGateFrame(centre)[2] - centre[1];
  for (let h = 0; h < 4; h++) {
    add(-3, feet + h, gate, "minecraft:stone_bricks");
    add(3, feet + h, gate, "minecraft:stone_bricks");
  }
  for (let x = -3; x <= 3; x++) add(x, feet + 4, gate, "minecraft:stone_bricks");

  // Every water column has a stone floor and is surrounded by the flat world's solid ground.
  for (let dx = -7; dx <= 7; dx++) {
    for (let dz = -7; dz <= 7; dz++) {
      if (dx * dx + dz * dz > 7 * 7) continue;
      add(pond + dx, ground - 3, pond + dz, "minecraft:stone");
      for (let y = ground - 2; y <= ground; y++) add(pond + dx, y, pond + dz, "minecraft:water");
    }
  }
  let batches = [];
  chunks.forEach((batch) => batches.push(batch));
  return batches;
};

const valleyFarmRelease = (job) => {
  if (!job || !job.chunk) return;
  job.cache.removeRegionTicket(valleyFarmTicket, job.chunk, 0, String(job.index));
  job.chunk = null;
};

const valleyFarmBuildStep = (job) => {
  let layout = global.valleyFarmLayout;
  let batch = job.batches[job.batch];
  // Refresh a ticket that expires by itself if the scripts are reloaded mid-build.
  if (!job.chunk) {
    job.chunk = new ValleyFarmChunkPos(batch.x, batch.z);
    job.wait = 0;
  }
  job.cache.addRegionTicket(valleyFarmTicket, job.chunk, 0, String(job.index));
  if (!job.cache.getChunkNow(batch.x, batch.z)) {
    if (++job.wait >= Number(layout.chunkWaitTicks)) throw new Error(`청크를 불러오지 못했어요 (${batch.x}, ${batch.z})`);
    return false;
  }
  let end = Math.min(job.offset + Number(layout.blocksPerTick), batch.blocks.length);
  while (job.offset < end) {
    let block = batch.blocks[job.offset];
    let id = block[3];
    if (!job.states.has(id)) {
      let state = Block.getBlock(id).defaultBlockState();
      // cycle, not setValue: the game's Rhino cannot pass a boolean to setValue. Default is false.
      if (id.endsWith("_leaves")) state = state.cycle(ValleyFarmLeaves.PERSISTENT);
      job.states.set(id, state);
    }
    // 2: notify clients, 16: keep known shapes without redundant neighbour updates.
    job.level.setBlock(new ValleyLandBlockPos(block[0], block[1], block[2]), job.states.get(id), 18);
    job.offset++;
  }
  if (job.offset < batch.blocks.length) return false;
  valleyFarmRelease(job);
  job.offset = 0;
  return ++job.batch === job.batches.length;
};

const valleyFarmStockNotice = (server, state) => {
  let left = state.getInt("built") - state.getInt("next");
  if (left >= Number(global.valleyFarmLayout.lowStock)) {
    if (state.contains("lowStockWarned")) state.remove("lowStockWarned");
  } else if (!state.getBoolean("lowStockWarned")) {
    let warned = false;
    server.players.forEach((player) => {
      if (!player.hasPermissions(2)) return;
      player.tell(Text.yellow(`바로 줄 수 있는 농장이 ${left}곳 남았어요.`));
      warned = true;
    });
    if (warned) state.putBoolean("lowStockWarned", true);
  }
};

ServerEvents.tick((e) => {
  let server = e.server;
  let state = valleyFarmState(server);
  if (server.tickCount % 20 === 0) valleyFarmStockNotice(server, state);
  if (valleyFarmBuildPaused || state.getInt("built") >= state.getInt("target")) return;
  let finished = false;
  try {
    if (!valleyFarmJob) {
      let town = valleyTownChunk(server);
      if (!town) return;
      let index = state.getInt("built");
      let cell = global.valleyFarmCell(index);
      if (!cell) return;
      let level = server.overworld();
      if (!valleyFarmTicket) {
        valleyFarmTicket = ValleyFarmTicketType.create("valley_farm_build", ValleyFarmComparator.naturalOrder(),
          Number(global.valleyFarmLayout.ticketTicks));
      }
      state.putInt("building", index);
      valleyFarmJob = {
        index: index, level: level, cache: level.getChunkSource(), states: new Map(),
        batches: valleyFarmPlan(index, global.valleyCellCentre(town, cell)), batch: 0, offset: 0, started: Date.now(),
      };
    }
    if (valleyFarmBuildStep(valleyFarmJob)) {
      state.putLong("elapsedMs", Number(state.getLong("elapsedMs")) + Date.now() - valleyFarmJob.started);
      state.putInt("built", valleyFarmJob.index + 1);
      state.remove("building");
      valleyFarmJob = null;
      finished = true;
    }
  } catch (err) {
    valleyFarmBuildPaused = true;
    try {
      valleyFarmRelease(valleyFarmJob);
    } catch (releaseError) {
      console.warn(`[Valley] 농장 청크 티켓 정리 중 오류가 났어요. 티켓은 자동으로 만료돼요. ${releaseError}`);
    }
    valleyFarmJob = null;
    console.warn(`[Valley] 농장 ${state.getInt("building") + 1}번 시공을 멈췄어요. /valley farm prepare로 다시 시작할 수 있어요. ${err}`);
  }
  if (finished) {
    valleyFarmStockNotice(server, state);
    valleySignupWakePlots();
  }
});

ServerEvents.unloaded(() => {
  valleyFarmRelease(valleyFarmJob);
  valleyFarmJob = null;
});

ServerEvents.commandRegistry((e) => {
  const { commands: Commands, arguments: Arguments } = e;
  e.register(Commands.literal("valley").requires((src) => src.hasPermission(2)).then(Commands.literal("farm")
    .then(Commands.literal("prepare").then(Commands.argument("n", Arguments.INTEGER.create(e)).executes((ctx) => {
      let n = Number(Arguments.INTEGER.getResult(ctx, "n"));
      let max = Number(global.valleyFarmLimit);
      if (n < 1 || n > max) {
        ctx.source.sendFailure(Text.red(`만들 농장 수는 1곳부터 ${max}곳까지 입력해 주세요.`));
        return 0;
      }
      if (!valleyTownChunk(ctx.source.server)) {
        ctx.source.sendFailure(Text.red("마을 위치를 먼저 정해 주세요 (/valley town set)."));
        return 0;
      }
      valleyFarmBuildPaused = false;
      let state = valleyFarmState(ctx.source.server);
      let minimum = state.getInt("built") + (state.contains("building") ? 1 : 0);
      let target = Math.max(n, minimum);
      state.putInt("target", target);
      ctx.source.sendSuccess(Text.green(`앞에서부터 농장 ${target}곳까지 준비해요.`), false);
      return 1;
    })))
    .then(Commands.literal("status").executes((ctx) => {
      let state = valleyFarmState(ctx.source.server);
      let building = state.contains("building") ? `${state.getInt("building") + 1}번` : "없음";
      if (valleyFarmBuildPaused) building += " (멈췄어요)";
      let elapsed = Number(state.getLong("elapsedMs")) + (valleyFarmJob ? Date.now() - valleyFarmJob.started : 0);
      ctx.source.sendSuccess(Text.of(`농장 ${state.getInt("built")}/${state.getInt("target")}곳 완료 · ${state.getInt("next")}곳 배정 · 짓는 중 ${building} · ${Math.floor(elapsed / 1000)}초 걸렸어요.`), false);
      return 1;
    }))));
});
