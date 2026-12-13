// Valley: town tutorial (docs/decisions-onboarding.md), started by valley_signup.js after signing up. Texts and
// rules in startup_scripts/valley_tutorial_rules.js. Progress is player data: valleyTutorial = step 1..8 (0 = not
// started, 9 = finished or skipped), valleyTutorialFarm = farming bits.
//   /튜토리얼            show the current step again
//   /튜토리얼 다음        next, on info steps (the chat [다음] button runs it)
//   /튜토리얼 건너뛰기    stop the tutorial (no reward)
const ValleySeasonHelper = Java.loadClass("sereneseasons.api.season.SeasonHelper");

const valleyTutorialStep = (player) => valleySignupHeld(player) ? 0 : player.persistentData.getInt("valleyTutorial");

const valleyTutorialShow = (player) => {
  let step = valleyTutorialStep(player);
  let lines = step >= 1 && step <= global.valleyTutorialSteps.length
    ? global.valleyTutorialHud(step, player.persistentData.getInt("valleyTutorialFarm")) : [];
  // Removing a line the client never got makes KubeJS log "Unknown Painter type", so only remove what we painted.
  let painted = player.persistentData.getInt("valleyTutorialPainted");
  let paint = {};
  for (let i = 0; i < Math.max(lines.length, painted); i++) {
    paint[`valleyTutorial${i}`] = i < lines.length
      ? { type: "text", text: lines[i], x: 6, y: -40 + i * 11, alignX: "left", alignY: "center", color: i === 0 ? "#FFAA00" : "#FFFF55", shadow: true }
      : { remove: true };
  }
  player.persistentData.putInt("valleyTutorialPainted", lines.length);
  if (Object.keys(paint).length) player.paint(paint);
  if (!lines.length) return;
  let s = global.valleyTutorialSteps[step - 1];
  if (String(s.kind) !== "info") return;
  s.lines.forEach((line) => player.tell(Text.aqua(line)));
  player.tell(Text.green("[다음]").clickRunCommand("/튜토리얼 다음").hover("눌러서 다음 단계로"));
};

global.valleyTutorialStart = (player) => {
  if (!player.persistentData.getInt("valleyTutorial")) {
    player.persistentData.putInt("valleyTutorial", 1);
    player.persistentData.putInt("valleyTutorialFarm", 0);
    player.tell(Text.gold("마을 튜토리얼을 시작해요! 화면 왼쪽의 '지금 할 일'을 따라 해 보세요. (그만하려면 /튜토리얼 건너뛰기)"));
  }
  valleyTutorialShow(player);
};

// Seeds the market sells right now, read from its shop file (falls back to wheat seeds).
const valleyTutorialSeedsNow = (player) => {
  try {
    let shop = JsonIO.read("kubejs/data/society_trading/shops/market.json");
    let trades = [];
    shop.trades.forEach((t) => {
      let seasons = [];
      if (t.seasons_required) t.seasons_required.forEach((s) => seasons.push(String(s)));
      trades.push({ item: String(t.offer.item), seasons: seasons });
    });
    let sub = String(ValleySeasonHelper.getSeasonState(player.level).getSubSeason().name()).toLowerCase();
    let seeds = global.valleyTutorialSeeds(trades, sub, global.valleyTutorialReward.seedKinds);
    if (seeds.length) return seeds;
  } catch (err) {
    console.warn(`[Valley] tutorial seeds: ${err}`);
  }
  return ["minecraft:wheat_seeds"];
};

const valleyTutorialFinish = (player) => {
  let r = global.valleyTutorialReward;
  global.valleyDeposit(player, r.money);
  player.give(Item.of("society:town_return_scroll", r.scrolls));
  valleyTutorialSeedsNow(player).forEach((id) => player.give(Item.of(id, r.seedCount)));
  player.tell(Text.gold(`튜토리얼 완료! 보상: ${r.money}원, 마을 귀환 주문서 ${r.scrolls}장, 제철 씨앗. 모르는 게 있으면 ESC → 밸리 메뉴. 즐거운 밸리 생활 되세요!`));
  valleyNotify(player, "튜토리얼 완료!", `보상 ${r.money}원을 받았어요`);
};

// Moves on from `from` (only if the player is on that step).
const valleyTutorialAdvance = (player, from) => {
  if (valleyTutorialStep(player) !== from) return;
  player.persistentData.putInt("valleyTutorial", from + 1);
  if (from + 1 > global.valleyTutorialSteps.length) valleyTutorialFinish(player);
  else player.tell(Text.green(`✔ ${from}단계 완료!`));
  valleyTutorialShow(player);
};

const valleyTutorialFarm = (player, bit) => {
  if (valleyTutorialStep(player) !== 3) return;
  let farm = player.persistentData.getInt("valleyTutorialFarm");
  if (farm & bit) return;
  farm |= bit;
  player.persistentData.putInt("valleyTutorialFarm", farm);
  // Values from startup scripts come back as Java objects: === against them is always false, so convert first.
  if (farm === Number(global.valleyFarmDone)) valleyTutorialAdvance(player, 3);
  else valleyTutorialShow(player);
};

PlayerEvents.loggedIn((e) => {
  e.player.persistentData.putInt("valleyTutorialPainted", 0); // a fresh client has nothing painted
  valleyTutorialShow(e.player);
});

// 1 is advanced in npcs/npcInteraction.js before the pack cancels the click.
// 2: standing on my plot; 3: seeds in the inventory count as bought.
ServerEvents.tick((e) => {
  if (e.server.tickCount % 20 !== 10) return;
  e.server.players.forEach((player) => {
    let step = valleyTutorialStep(player);
    if (step === 2) {
      let town = valleyTownChunk(e.server);
      let plot = valleyPlotOf(e.server, player.uuid);
      if (!town || !plot || String(player.level.dimension) !== "minecraft:overworld") return;
      let cx = Math.floor(player.x) >> 4;
      let cz = Math.floor(player.z) >> 4;
      let mine = global.valleyPlotChunks(town, valleyCellOf(plot), plot.getInt("level")).some((c) => c[0] === cx && c[1] === cz);
      if (mine) valleyTutorialAdvance(player, 2);
    } else if (step === 3 && !(player.persistentData.getInt("valleyTutorialFarm") & 1)) {
      let hasSeeds = false;
      player.inventory.items.forEach((stack) => {
        if (String(stack.id).indexOf("seed") >= 0) hasSeeds = true;
      });
      if (hasSeeds) valleyTutorialFarm(player, 1);
    }
  });
});

BlockEvents.rightClicked((e) => {
  let player = e.player;
  let step = valleyTutorialStep(player);
  if (step !== 3 && step !== 5) return;
  let item = String(e.item.id);
  let block = String(e.block.id);
  if (step === 5) {
    if (block.indexOf("shipping_bin") >= 0 &&
      String(e.block.getEntityData()?.data?.owner) === String(player.getUuid())) valleyTutorialAdvance(player, 5);
    return;
  }
  if (item.endsWith("_hoe") && ["minecraft:grass_block", "minecraft:dirt", "minecraft:coarse_dirt", "minecraft:dirt_path"].indexOf(block) >= 0) valleyTutorialFarm(player, 2);
  if (item.indexOf("watering_can") >= 0) valleyTutorialFarm(player, 8);
});

// 3: a seed placed on farmland.
BlockEvents.placed((e) => {
  if (!e.player || valleyTutorialStep(e.player) !== 3) return;
  if (String(e.block.down.id).indexOf("farmland") < 0) return;
  // The pack's hoe script (blockEvents/hoeAoe.js) tills and cancels the click before ours runs, so tilling is also
  // counted here: seeds only go on farmland.
  valleyTutorialFarm(e.player, 2);
  valleyTutorialFarm(e.player, 4);
});

ServerEvents.commandRegistry((e) => {
  const { commands: Commands, arguments: Arguments } = e;
  const self = (ctx, fn) => {
    let player = ctx.source.player;
    if (!player) return 0;
    fn(player);
    return 1;
  };
  e.register(
    Commands.literal("튜토리얼")
      .executes((ctx) => self(ctx, (p) => {
        if (valleyTutorialStep(p) < 1 || valleyTutorialStep(p) > global.valleyTutorialSteps.length) p.tell(Text.gray("진행 중인 튜토리얼이 없어요."));
        else valleyTutorialShow(p);
      }))
      .then(Commands.literal("다음").executes((ctx) => self(ctx, (p) => {
        let step = valleyTutorialStep(p);
        if (step >= 1 && step <= global.valleyTutorialSteps.length && String(global.valleyTutorialSteps[step - 1].kind) === "info") valleyTutorialAdvance(p, step);
      })))
      .then(Commands.literal("건너뛰기").executes((ctx) => self(ctx, (p) => {
        if (valleyTutorialStep(p) < 1 || valleyTutorialStep(p) > global.valleyTutorialSteps.length) return;
        p.persistentData.putInt("valleyTutorial", global.valleyTutorialSteps.length + 1);
        valleyTutorialShow(p);
        p.tell(Text.gray("튜토리얼을 건너뛰었어요. (보상은 없어요)"));
      })))
  );
  // Admin: put someone on a step (stuck players, testing). 0 = off.
  e.register(Commands.literal("valley").requires((src) => src.hasPermission(2)).then(Commands.literal("tutorial").then(
    Commands.literal("set").then(Commands.argument("who", Arguments.WORD.create(e)).then(Commands.argument("step", Arguments.INTEGER.create(e)).executes((ctx) => {
      let p = ctx.source.server.getPlayer(String(Arguments.WORD.getResult(ctx, "who")));
      let step = Arguments.INTEGER.getResult(ctx, "step");
      if (!p) return ctx.source.sendFailure(Text.of("접속 중인 플레이어만 돼요")), 0;
      if (step < 0 || step > global.valleyTutorialSteps.length) return ctx.source.sendFailure(Text.of(`단계는 0~${global.valleyTutorialSteps.length}`)), 0;
      p.persistentData.putInt("valleyTutorial", step);
      p.persistentData.putInt("valleyTutorialFarm", 0);
      valleyTutorialShow(p);
      ctx.source.sendSuccess(Text.of(`${p.username} 튜토리얼 ${step}단계`), true);
      return 1;
    }))))));
});
