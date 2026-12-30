// Bountiful 6.0.4 saves personal completions in the board's "completed" NBT string.
const valleyBountyBoardKey = (block) => [String(block.level.dimension), block.x, block.y, block.z].join(" ");

// After a click on the centre board: Bountiful handles a hand-in after the KubeJS event, so look one tick later.
const valleyBountyClicked = (block, player, server) => {
  if (valleyBountyBoardKey(block) !== String(server.persistentData.getString("valleyBountyBoard"))) return;
  server.scheduleInTicks(1, () => {
    if (block.id !== "bountiful:bountyboard") return;
    let saved = String(block.getEntityData().getString("completed"));
    let completed = saved ? Number(JSON.parse(saved)[String(player.uuid)] || 0) : 0;
    global.valleyBountyReached(global.valleyBountyShopCounts, completed).forEach((id) => {
      let stage = `valley_bounty_${id}`;
      if (!player.stages.has(stage)) player.stages.add(stage);
    });
    global.valleyBountyReached(global.valleyBountyTitleCounts, completed).forEach((id) => valleyTitleGive(player, id));
  });
};

// An order paper is the same order as one on the board when its time and its goals and rewards match.
const valleyBountySame = (a, b) => String(a.id) === "bountiful:bounty" && !!a.nbt && !!b.nbt &&
  ["bountiful:bounty_info", "bountiful:bounty_data"].every((key) => String(a.nbt.getString(key)) === String(b.nbt.getString(key)));

// Sneaking with an order paper hands it back. Bountiful keeps the order on the board and only remembers which
// places each player took (maskFor), so forgetting that place shows it again.
const valleyBountyReturn = (board, player) => {
  if (!player.isShiftKeyDown()) return false;
  let paper = player.getMainHandItem();
  if (String(paper.id) !== "bountiful:bounty") return false;
  let entity = board.entity;
  let orders = entity.fullInventoryCopy();
  let taken = entity.maskFor(player);
  for (let slot = 0; slot < orders.getContainerSize(); slot++) {
    if (!valleyBountySame(orders.getItem(slot), paper)) continue;
    // Not remove(): a Java number comes back to the script as its own number, which the Java set does not find.
    taken.removeIf((entry) => Number(entry) === slot);
    paper.shrink(1);
    player.tell(Text.green("주문을 게시판에 돌려놨어요."));
    return true;
  }
  player.tell(Text.yellow("이 게시판에는 이미 없는 주문이에요. 가방의 휴지통에 버려 주세요."));
  return true;
};

// Orders last until the next ones: a paper from an earlier week is taken before Bountiful can accept it.
const valleyBountyStale = (block, player, server) => {
  if (valleyBountyBoardKey(block) !== String(server.persistentData.getString("valleyBountyBoard"))) return false;
  let paper = player.getMainHandItem();
  if (String(paper.id) !== "bountiful:bounty") return false;
  if (paper.nbt && Number(paper.nbt.getInt("valleyWeek")) === valleyBountyWeek(block.level)) return false; // no data: from /give
  paper.shrink(1);
  player.tell(Text.yellow("지난주 주문은 마감됐어요. 게시판에서 새 주문을 받아 주세요."));
  return true;
};

// True when the click is used up here and Bountiful must not see it.
const valleyBountyBoardClick = (block, player, server) => {
  if (valleyBountyReturn(block, player) || valleyBountyStale(block, player, server)) return true;
  valleyBountyClicked(block, player, server);
  return false;
};

BlockEvents.rightClicked("bountiful:bountyboard", (e) => {
  if (String(e.hand) === "MAIN_HAND" && valleyBountyBoardClick(e.block, e.player, e.server)) e.cancel();
});

// The standing board is 3 wide and 2 tall (data/valley/functions/village/bounty_stand.mcfunction): a click on its
// planks or signs counts as a click on the board block in the bottom middle.
const ValleyBountyHit = Java.loadClass("net.minecraft.world.phys.BlockHitResult");
const ValleyBountyVec = Java.loadClass("net.minecraft.world.phys.Vec3");
const ValleyBountyFace = Java.loadClass("net.minecraft.core.Direction");
const valleyBountyStandBlocks = ["minecraft:spruce_planks", "minecraft:birch_wall_sign"];

BlockEvents.rightClicked((e) => {
  let { block, player, server, level } = e;
  if (String(e.hand) !== "MAIN_HAND" || valleyBountyStandBlocks.indexOf(String(block.id)) < 0) return;
  let key = String(server.persistentData.getString("valleyBountyBoard")).split(" "); // dimension x y z
  if (String(level.dimension) !== key[0]) return;
  let dx = block.x - Number(key[1]), dy = block.y - Number(key[2]), dz = block.z - Number(key[3]);
  if (Math.abs(dx) > 1 || dy < 0 || dy > 1 || dz < 0 || dz > 1) return; // signs hang one block in front
  let board = level.getBlock(Number(key[1]), Number(key[2]), Number(key[3]));
  if (board.id !== "bountiful:bountyboard") return;
  if (!valleyBountyBoardClick(board, player, server)) {
    let centre = new ValleyBountyVec(board.x + 0.5, board.y + 0.5, board.z + 1);
    board.blockState.use(level, player, e.hand, new ValleyBountyHit(centre, ValleyBountyFace.SOUTH, board.pos, false));
  }
  e.cancel();
});

// The centre board gets new random orders each game week, the same for everyone. config/bountiful turns off
// Bountiful's own rolling refresh and timers.
const ValleyBountyContent = Java.loadClass("io.ejekta.bountiful.content.BountifulContent");
const ValleyBountyCreator = Java.loadClass("io.ejekta.bountiful.content.BountyCreator");
const ValleyBountyEntity = Java.loadClass("io.ejekta.bountiful.content.board.BoardBlockEntity");
const ValleyBountyTag = Java.loadClass("net.minecraft.nbt.CompoundTag");
const ValleyBountyList = Java.loadClass("net.minecraft.nbt.ListTag");
const ValleyBountySet = Java.loadClass("java.util.LinkedHashSet");
const valleyBountySeasons = ["spring", "summer", "autumn", "winter"];
// Counted from 1, so a paper without the tag (0) is never current.
const valleyBountyWeek = (level) => Math.floor(Number(level.dayTime()) / 24000 / 7) + 1;

const valleyBountyNewWeek = (server) => {
  let key = String(server.persistentData.getString("valleyBountyBoard")).split(" "); // dimension x y z
  let level = key.length === 4 ? server.getLevel(key[0]) : null;
  if (!level) return false;
  let week = valleyBountyWeek(level);
  if (Number(server.persistentData.getInt("valleyBountyWeek")) === week) return false;
  let block = level.getBlock(Number(key[1]), Number(key[2]), Number(key[3]));
  if (block.id !== "bountiful:bountyboard") return false;
  let nbt = block.getEntityData();
  let season = String(global.getSeasonFromLevel(level));
  let ids = new ValleyBountySet();
  nbt.getCompound("decree_inv").getList("Items", 10).forEach((stack) => {
    let data = String(stack.getCompound("tag").getString("bountiful:decree_data"));
    if (!data) return;
    JSON.parse(data).ids.forEach((id) => {
      let seasonal = valleyBountySeasons.indexOf(id) >= 0 && valleyBountySeasons.indexOf(season) >= 0;
      ids.add(seasonal ? season : id);
    });
  });
  let decrees = ValleyBountyContent.INSTANCE.getDecrees(ids);
  if (decrees.isEmpty()) return false;
  let rank = Number(ValleyBountyEntity.Companion.levelProgress(block.entity.getNumCompleted(), 2).getFirst());
  let orders = new ValleyBountyList();
  // Bountiful keeps places it is not given, so all 21 are written: ten orders and eleven empty ones.
  for (let slot = 0; slot < 21; slot++) {
    let order = new ValleyBountyTag();
    if (slot < Number(global.valleyBountyOrders)) {
      order = ValleyBountyCreator.Companion.createBountyItem(level, block.pos, decrees, rank, level.dayTime())
        .save(order);
      order.getCompound("tag").putInt("valleyWeek", week);
    } else {
      order.putString("id", "minecraft:air");
      order.putByte("Count", 0);
    }
    order.putByte("Slot", slot);
    orders.add(order);
  }
  let inventory = new ValleyBountyTag();
  inventory.put("Items", orders);
  nbt.put("bounty_inv", inventory);
  nbt.putString("taken", "{}"); // everyone may take each new order
  global.setBlockEntityData(block, nbt);
  server.persistentData.putInt("valleyBountyWeek", week);
  return true;
};

ServerEvents.tick((e) => {
  if (Number(e.server.tickCount) % 100 === 0 && valleyBountyNewWeek(e.server)) {
    e.server.tell(Text.yellow("커뮤니티 센터 게시판에 이번 주 새 주문이 올라왔어요!"));
  }
});

ServerEvents.commandRegistry((e) => {
  const { commands: Commands } = e;
  e.register(Commands.literal("valley").requires((src) => src.hasPermission(2))
    .then(Commands.literal("bounty").then(Commands.literal("set").executes((ctx) => {
      let player = ctx.source.player;
      let hit = player ? player.rayTrace(6) : null;
      let block = hit && hit.block;
      if (!block || block.id !== "bountiful:bountyboard") {
        ctx.source.sendFailure(Text.red("6칸 안에 있는 의뢰 게시판을 바라보고 써요."));
        return 0;
      }
      let board = valleyBountyBoardKey(block);
      ctx.source.server.persistentData.putString("valleyBountyBoard", board);
      ctx.source.sendSuccess(Text.green(`센터 의뢰 게시판을 등록했어요. (${board})`), false);
      return 1;
    }))));
});
