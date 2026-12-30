// Valley: town tutorial (docs/decisions-onboarding.md), started by valley_signup.js after signing up. Texts and
// rules in startup_scripts/valley_tutorial_rules.js. Progress is player data: valleyTutorial = step 1..7 (0 = not
// started, 8 = finished or skipped), valleyTutorialFarm = farming bits, valleyTutorialGiven = bits of gifted steps.
//   /튜토리얼            show the current step again
//   /튜토리얼 건너뛰기    stop the tutorial (the starter items, no reward)
const ValleySeasonHelper = Java.loadClass("sereneseasons.api.season.SeasonHelper");

const valleyTutorialStep = (player) => valleySignupHeld(player) ? 0 : player.persistentData.getInt("valleyTutorial");

// quiet: only repaint the screen (progress within a step), no chat.
const valleyTutorialShow = (player, quiet) => {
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
  if (!lines.length || quiet) return;
  global.valleyTutorialSteps[step - 1].lines.forEach((line) => player.tell(Text.aqua(line)));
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

// Hands out a step's gift once per player. withMoney false: a skipped tutorial gets the items only.
const valleyTutorialGive = (player, step, withMoney) => {
  let gift = global.valleyTutorialGifts[step];
  let given = player.persistentData.getInt("valleyTutorialGiven");
  if (!gift || given & (1 << step)) return;
  player.persistentData.putInt("valleyTutorialGiven", given | (1 << step));
  if (gift.seeds) player.give(Item.of(valleyTutorialSeedsNow(player)[0], global.valleyTutorialReward.seedCount));
  if (gift.items) gift.items.forEach((id) => player.give(Item.of(id)));
  if (gift.money && withMoney) global.valleyDeposit(player, gift.money);
};

const valleyTutorialFinish = (player) => {
  let r = global.valleyTutorialReward;
  global.valleyDeposit(player, r.money);
  player.give(Item.of("society:town_return_scroll", r.scrolls));
  valleyTutorialSeedsNow(player).forEach((id) => player.give(Item.of(id, r.seedCount)));
  player.tell(Text.gold(`튜토리얼 완료! 보상: ${global.formatPrice(r.money)}원, 마을 귀환 주문서 ${r.scrolls}장, 제철 씨앗. 모르는 게 있으면 ESC → 에셈리 메뉴. 즐거운 에셈리 생활 되세요!`));
  valleyNotify(player, "튜토리얼 완료!", `보상 ${global.formatPrice(r.money)}원을 받았어요`);
};

// Moves on from `from` (only if the player is on that step).
const valleyTutorialAdvance = (player, from) => {
  if (valleyTutorialStep(player) !== from) return;
  player.persistentData.putInt("valleyTutorial", from + 1);
  if (from + 1 > global.valleyTutorialSteps.length) valleyTutorialFinish(player);
  else {
    player.tell(Text.green(`✔ ${from}단계 완료!`));
    valleyTutorialGive(player, from + 1, true);
  }
  valleyTutorialShow(player);
};

// Other scripts report what the player just did; only the step waiting for it moves on.
function valleyTutorialDid(player, act) {
  let step = valleyTutorialStep(player);
  let waiting = step >= 1 && step <= global.valleyTutorialSteps.length ? global.valleyTutorialSteps[step - 1].done : "";
  if (String(waiting) === act) valleyTutorialAdvance(player, step);
}

const valleyTutorialFarm = (player, bit) => {
  if (valleyTutorialStep(player) !== 2) return;
  let farm = player.persistentData.getInt("valleyTutorialFarm");
  if (farm & bit) return;
  farm |= bit;
  player.persistentData.putInt("valleyTutorialFarm", farm);
  // Values from startup scripts come back as Java objects: === against them is always false, so convert first.
  if (farm === Number(global.valleyFarmDone)) valleyTutorialAdvance(player, 2);
  else valleyTutorialShow(player, true);
};

PlayerEvents.loggedIn((e) => {
  e.player.persistentData.putInt("valleyTutorialPainted", 0); // a fresh client has nothing painted
  valleyTutorialShow(e.player);
});

// 2: standing on my plot is the first farming part. 3: a fish in the inventory. The other steps are reported by
// npcs/npcInteraction.js, valley_sell.js, valley_enchant.js, valley_smith.js and valley_menu.js.
ServerEvents.tick((e) => {
  if (e.server.tickCount % 20 !== 10) return;
  e.server.players.forEach((player) => {
    let step = valleyTutorialStep(player);
    if (step === 2 && !(player.persistentData.getInt("valleyTutorialFarm") & 1)) {
      let town = valleyTownChunk(e.server);
      let plot = valleyPlotOf(e.server, player.uuid);
      if (!town || !plot || String(player.level.dimension) !== "minecraft:overworld") return;
      let cx = Math.floor(player.x) >> 4;
      let cz = Math.floor(player.z) >> 4;
      let mine = global.valleyPlotChunks(town, valleyCellOf(plot), plot.getInt("level")).some((c) => c[0] === cx && c[1] === cz);
      if (mine) valleyTutorialFarm(player, 1);
    } else if (step === 3) {
      let ids = [];
      player.inventory.items.forEach((stack) => { if (!stack.isEmpty()) ids.push(String(stack.id)); });
      if (global.valleyTutorialHasFish(ids)) valleyTutorialDid(player, "fish");
    }
  });
});

BlockEvents.rightClicked((e) => {
  let player = e.player;
  if (valleyTutorialStep(player) !== 2) return;
  let item = String(e.item.id);
  let block = String(e.block.id);
  if (item.endsWith("_hoe") && ["minecraft:grass_block", "minecraft:dirt", "minecraft:coarse_dirt", "minecraft:dirt_path"].indexOf(block) >= 0) valleyTutorialFarm(player, 2);
  // only on farmland (or the crop on it), so that waving the can around does not count
  if (item.indexOf("watering_can") >= 0 && (block.indexOf("farmland") >= 0 || String(e.block.down.id).indexOf("farmland") >= 0)) valleyTutorialFarm(player, 8);
});

// 2: a seed placed on farmland.
BlockEvents.placed((e) => {
  if (!e.player || valleyTutorialStep(e.player) !== 2) return;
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
      .then(Commands.literal("건너뛰기").executes((ctx) => self(ctx, (p) => {
        if (valleyTutorialStep(p) < 1 || valleyTutorialStep(p) > global.valleyTutorialSteps.length) return;
        p.persistentData.putInt("valleyTutorial", global.valleyTutorialSteps.length + 1);
        Object.keys(global.valleyTutorialGifts).forEach((step) => valleyTutorialGive(p, Number(step), false));
        valleyTutorialShow(p);
        p.tell(Text.gray("튜토리얼을 건너뛰었어요. 씨앗과 도구는 드렸고, 완료 보상은 없어요."));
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
      for (let s = 2; s <= step; s++) valleyTutorialGive(p, s, true);
      valleyTutorialShow(p);
      ctx.source.sendSuccess(Text.of(`${p.username} 튜토리얼 ${step}단계`), true);
      return 1;
    }))))));
});
