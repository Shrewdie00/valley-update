// Valley: mount gacha (spec 9.2, docs/decisions-mounts.md). Mounts, rates and prices: startup_scripts/valley_mount_rules.js.
// The stable NPC opens a talk (valley_npc_talk_rules.js), whose choices run /valleygacha @p <1|list|shop> (admins: preview_<id> shows a card) with raised
// permission. The mount key (valley mod) runs /valleymount: summon the main mount and ride it, or send it back.
// Getting off sends it back too (startup_scripts/valley_travel.js).
//   /탈것 (the window of my mounts) | /탈것 대표 <id> | /탈것 교환 <id>
//   /valley stable set                     the Easy NPC nearest to you becomes the stable NPC
//   /valley mount give <mc name> <id> | shards <mc name> <n> | limited <id> on|off
// Player data: valleyMounts "id,id", valleyMountMain, valleyMountShards (shown as points),
// valleyMountEntity (uuid of the summoned one).
const ValleyMountSync = Java.loadClass("net.valley.companion.mount.MountSync");
const ValleySkyMount = Java.loadClass("net.valley.companion.mount.SkyMountEntity");
const ValleyMountUUID = Java.loadClass("java.util.UUID");
const ValleyMountBook = Java.loadClass("net.valley.companion.mount.MountBook"); // the window of mounts

const valleyMountsOwned = (player) => {
  let s = String(player.persistentData.getString("valleyMounts"));
  return s ? s.split(",") : [];
};
const valleyMountAdd = (player, id) => {
  let owned = valleyMountsOwned(player);
  if (owned.indexOf(id) >= 0) return false;
  owned.push(id);
  player.persistentData.putString("valleyMounts", owned.join(","));
  if (!player.persistentData.getString("valleyMountMain")) player.persistentData.putString("valleyMountMain", id);
  return true;
};
const valleyMountLimitedOn = (server) => (id) => server.persistentData.getCompound("valleyMountLimited").getBoolean(id);
const valleyGradeText = (grade) => {
  let g = global.valleyMountGrades[grade];
  return Text.of(`[${g.name}]`).color(g.color);
};
const valleyMountText = (m) => valleyGradeText(m.grade).append(Text.of(` ${m.name}`).color(global.valleyMountGrades[m.grade].color));

// The summoned mount, if it still exists.
const valleyMountCurrent = (player) => {
  let id = String(player.persistentData.getString("valleyMountEntity"));
  if (!id) return null;
  let found = null;
  player.server.allLevels.forEach((level) => {
    if (!found) found = level.getEntity(ValleyMountUUID.fromString(id));
  });
  return found;
};

const valleyMountDismiss = (player) => {
  let mount = valleyMountCurrent(player);
  if (player.vehicle && player.vehicle.tags.contains("valley_mount")) player.stopRiding();
  if (mount) mount.discard();
  player.persistentData.putString("valleyMountEntity", "");
};

const valleyMountAbilityFlags = (mount) => {
  let abilities = (mount && mount.abilities) || [];
  return (abilities.indexOf("swim") >= 0 ? ValleyMountSync.SWIM : 0) | (abilities.indexOf("glide") >= 0 ? ValleyMountSync.GLIDE : 0);
};

const valleyMountSyncFlight = (player, entity) => {
  let dim = String(player.level.dimension);
  let ceiling = global.valleyFlyCeiling[dim] !== undefined ? global.valleyFlyCeiling[dim] : global.valleyFlyCeilingDefault;
  let speed = Math.round(Number(global.valleyFlyMaxSpeed) * 100);
  let data = entity.persistentData;
  let state = `${player.uuid},${ceiling},${speed}`;
  if (data.getString("valleyMountFlightState") === state) return;
  let flags = valleyMountAbilityFlags(global.valleyMountById(String(data.getString("valleyMount"))));
  // no town no-fly box any more (2026-12-03: flying is the point of a flyer), so the box is unused
  let worldLimit = 30000000;
  ValleyMountSync.flyer(player, entity, flags, Number(ceiling), speed, -worldLimit, -worldLimit, worldLimit, worldLimit);
  data.putString("valleyMountFlightState", state);
};

const valleyMountSummon = (player) => {
  if (valleyDungeonRestricted(player)) return "던전 안에서는 탈것을 부를 수 없어요.";
  if (String(player.level.dimension) === "society:skull_cavern") return "해골 동굴에서는 탈것을 부를 수 없어요";
  let owned = valleyMountsOwned(player);
  if (!owned.length) return "아직 탈것이 없어요. 마을 마구간에서 뽑아 보세요";
  let id = String(player.persistentData.getString("valleyMountMain")) || owned[0];
  let m = global.valleyMountById(id) || global.valleyMountById(owned[0]);
  if (!m) return "탈것 정보를 찾을 수 없어요 (관리자에게 알려 주세요)";
  let entity = valleyMountCreate(player.level, m, player.x, player.y, player.z);
  if (entity instanceof ValleySkyMount && !entity.hasRoomToSummon()) return "탈것을 부를 공간이 좁아요. 조금 넓은 곳에서 다시 해 보세요.";
  valleyMountDismiss(player);
  entity.persistentData.putString("valleyOwner", String(player.uuid));
  entity.spawn();
  player.persistentData.putString("valleyMountEntity", String(entity.uuid));
  // Send abilities before the passenger packet so the client's onboard hint can use the right keys.
  if (global.valleyMountFlyers.indexOf(m.entity) < 0) {
    ValleyMountSync.abilities(player, entity, valleyMountAbilityFlags(m));
  } else {
    valleyMountSyncFlight(player, entity);
  }
  player.startRiding(entity, true);
  return null;
};

// The mount entity, not yet spawned.
const valleyMountCreate = (level, m, x, y, z) => {
  let stats = global.valleyMountStats(m);
  let abilities = m.abilities || [];
  let entity = level.createEntity(m.entity);
  let nbt = {
    Invulnerable: true,
    PersistenceRequired: false,
    Tags: ["valley_mount"],
    CustomName: JSON.stringify({ text: m.name, color: global.valleyMountGrades[m.grade].color }),
  };
  if (!(entity instanceof ValleySkyMount)) {
    nbt.Tame = true;
    nbt.SaddleItem = { id: "minecraft:saddle", Count: 1 };
    nbt.Attributes = [
      { Name: "minecraft:generic.movement_speed", Base: stats.speed },
      { Name: "minecraft:horse.jump_strength", Base: stats.jump },
    ];
  }
  if (m.variant !== undefined) nbt.Variant = m.variant;
  if (abilities.indexOf("glow") >= 0) nbt.Glowing = true;
  entity.mergeNbt(nbt);
  entity.setPosition(x, y, z);
  entity.persistentData.putString("valleyMount", m.id);
  entity.persistentData.putBoolean("valleyGlide", abilities.indexOf("glide") >= 0);
  return entity;
};

// One draw. Returns false when not paid.
const valleyGachaDraw = (player) => {
  let price = global.valleyGachaPrice;
  if (!global.valleyPay(player, price)) return false;
  let r = global.valleyGachaRoll(Math.random, valleyMountLimitedOn(player.server));
  let m = global.valleyMountById(r.id);
  let line = Text.gold(`마구간 뽑기 (${global.formatPrice(price)}): `).append(valleyMountText(m));
  let isNew = valleyMountAdd(player, m.id);
  if (isNew) line.append(Text.green(" NEW!"));
  else {
    let shards = global.valleyMountGrades[m.grade].shard;
    player.persistentData.putInt("valleyMountShards", player.persistentData.getInt("valleyMountShards") + shards);
    line.append(Text.gray(` (이미 있어서 ${shards}포인트)`));
  }
  player.tell(line);
  let gradeIndex = global.valleyMountGradeOrder.indexOf(String(m.grade));
  let note = isNew ? "NEW!" : `이미 있어서 ${global.valleyMountGrades[m.grade].shard}포인트`;
  ValleyMountSync.gacha(player, String(m.entity), m.variant !== undefined ? m.variant : -1, String(m.name), gradeIndex, String(global.valleyMountGrades[m.grade].name), note);
  if (String(r.grade) === "legendary") {
    valleyCelebrate(player, Text.gold("전설 탈것 ").append(valleyMountText(m)));
  }
  player.tell(Text.gray(`내 포인트 ${player.persistentData.getInt("valleyMountShards")} · T 키로 타기`));
  // When the reveal card has turned over (GachaRevealScreen: 1.1 s).
  player.server.scheduleInTicks(22, () => player.server.runCommandSilent(`playsound ${String(m.grade) === "legendary" ? "minecraft:ui.toast.challenge_complete" : "minecraft:entity.player.levelup"} master ${player.username}`));
  return true;
};

// The reveal card without drawing (admin preview: /valleygacha <who> preview_<mount id>).
const valleyGachaPreview = (player, id) => {
  let m = global.valleyMountById(id);
  if (!m) return;
  ValleyMountSync.gacha(player, String(m.entity), m.variant !== undefined ? m.variant : -1, String(m.name),
    global.valleyMountGradeOrder.indexOf(String(m.grade)), String(global.valleyMountGrades[m.grade].name), "미리보기");
};

// Null when done, otherwise why not.
const valleyMountSetMain = (p, id) => {
  if (valleyMountsOwned(p).indexOf(id) < 0) return "가지고 있지 않은 탈것이에요";
  p.persistentData.putString("valleyMountMain", id);
  return null;
};
// The window of mounts (valley mod, mount/MountBookScreen): the stable's exchange, or the player's own.
const valleyMountRow = (book, m, main) => {
  let grade = global.valleyMountGrades[m.grade];
  book.row(m.id, String(m.entity), m.variant !== undefined ? m.variant : -1, String(m.name),
    global.valleyMountGradeOrder.indexOf(String(m.grade)), String(grade.name), main, Number(grade.cost));
};
const valleyStableExchangeShow = (player, notice, good, open) => {
  let owned = valleyMountsOwned(player);
  let on = valleyMountLimitedOn(player.server);
  let book = new ValleyMountBook(true);
  global.valleyMounts.forEach((m) => {
    if (owned.indexOf(m.id) < 0 && (!m.limited || on(m.id))) valleyMountRow(book, m, false);
  });
  book.send(player, player.persistentData.getInt("valleyMountShards"), notice, good, open);
};
// The main mount first, then the higher grade, then by name.
const valleyStableMineShow = (player, notice, good, open) => {
  let main = String(player.persistentData.getString("valleyMountMain"));
  let rank = (m) => global.valleyMountGradeOrder.indexOf(String(m.grade));
  let name = (m) => String(m.name);
  let mounts = valleyMountsOwned(player).map((id) => global.valleyMountById(id)).filter((m) => m);
  mounts.sort((a, b) => (String(b.id) === main ? 1 : 0) - (String(a.id) === main ? 1 : 0) || rank(b) - rank(a) ||
    (name(a) < name(b) ? -1 : name(a) > name(b) ? 1 : 0));
  let book = new ValleyMountBook(false);
  mounts.forEach((m) => valleyMountRow(book, m, String(m.id) === main));
  book.send(player, player.persistentData.getInt("valleyMountShards"), notice, good, open);
};

const valleyMountExchange = (player, id) => {
  let m = global.valleyMountById(id);
  if (!m || (m.limited && !valleyMountLimitedOn(player.server)(id))) return "지금은 바꿀 수 없는 탈것이에요";
  if (valleyMountsOwned(player).indexOf(id) >= 0) return "이미 가진 탈것이에요";
  let cost = global.valleyMountGrades[m.grade].cost;
  let shards = player.persistentData.getInt("valleyMountShards");
  if (shards < cost) return `포인트가 모자라요 (${shards}/${cost})`;
  player.persistentData.putInt("valleyMountShards", shards - cost);
  valleyMountAdd(player, id);
  player.tell(Text.green("교환했어요: ").append(valleyMountText(m)));
  return null;
};

// Glide: no fall damage for the gliding mount and its rider. Leftover mounts (nobody riding) go away.
ServerEvents.tick((e) => {
  if (e.server.tickCount % 5 === 0) {
    e.server.players.forEach((player) => {
      let v = player.vehicle;
      if (v && v.tags.contains("valley_mount") && v.persistentData.getBoolean("valleyGlide")) {
        v.fallDistance = 0;
        player.fallDistance = 0;
      }
    });
  }
  if (e.server.tickCount % 200 !== 30) return;
  e.server.allLevels.forEach((level) => {
    level.getEntities().forEach((en) => {
      if (en.tags.contains("valley_mount") && en.passengers.isEmpty()) en.discard();
    });
  });
});

PlayerEvents.loggedOut((e) => {
  let player = e.player;
  let mount = player.vehicle;
  if (mount && mount.tags.contains("valley_mount") && global.valleyMountFlyers.indexOf(String(mount.type)) >= 0 && !mount.onGround()) {
    player.persistentData.putBoolean("valleySkyMountSafeLanding", true);
  }
  valleyMountDismiss(player);
});

PlayerEvents.loggedIn((e) => {
  let player = e.player;
  if (!player.persistentData.getBoolean("valleySkyMountSafeLanding")) return;
  player.persistentData.remove("valleySkyMountSafeLanding");
  // The mount was put away at logout, so let the rider descend safely from the saved position.
  player.fallDistance = 0;
  player.potionEffects.add("minecraft:slow_falling", 2400, 0, false, false);
});

// Refresh flight limits as ridden mounts change worlds.
// Gacha mounts also keep their saddle: the horse window stays usable (it holds the rider's inventory too). The valley mod
// locks the saddle slot; as a safety net, a ridden gacha mount without a saddle gets one put back on.
ServerEvents.tick((e) => {
  e.server.players.forEach((player) => {
    let v = player.vehicle;
    if (!v || !v.tags.contains("valley_mount")) return;
    if (global.valleyMountFlyers.indexOf(String(v.type)) >= 0) {
      let rider = v.getFirstPassenger();
      if (rider && String(rider.uuid) === String(player.uuid)) valleyMountSyncFlight(player, v);
    }
    if (v instanceof ValleySkyMount || v.isSaddled()) return;
    // shortcut: no `clear` here - it could take a saddle the player owned; the slot itself is locked by the valley mod
    // (mixin/MountSaddleSlotMixin), so this only runs if something gets past it
    e.server.runCommandSilent(`item replace entity ${v.uuid} horse.saddle with minecraft:saddle`);
    player.setStatusMessage(Text.yellow("뽑기 탈것의 안장은 뺄 수 없어요"));
  });
});

// The stable NPC opens the gacha talk (the pack's NPC handler skips it, npcs/npcInteraction.js).
ItemEvents.entityInteracted((e) => {
  if (e.hand != "MAIN_HAND" || !e.target.tags.contains("valley_stable")) return;
  valleyNpcTalk(e.player, "stable", e.target);
  e.cancel();
});

ServerEvents.commandRegistry((e) => {
  const { commands: Commands, arguments: Arguments } = e;
  const self = (ctx, fn) => {
    let player = ctx.source.player;
    if (!player) return 0;
    let problem = fn(player);
    if (problem) player.tell(Text.red(problem));
    return problem ? 0 : 1;
  };
  const byName = (ctx, name) => ctx.source.server.getPlayer(name);

  const toggle = (p) => {
    if (p.vehicle && p.vehicle.tags.contains("valley_mount")) {
      valleyMountDismiss(p);
      return null;
    }
    return valleyMountSummon(p);
  };
  // Sent by the mount key (MountClient).
  e.register(Commands.literal("valleymount").executes((ctx) => self(ctx, toggle)));

  e.register(
    Commands.literal("탈것")
      .executes((ctx) => self(ctx, (p) => { valleyStableMineShow(p, "", true, true); }))
      .then(Commands.literal("대표").then(Commands.argument("id", Arguments.WORD.create(e)).executes((ctx) => self(ctx, (p) => {
        let id = String(Arguments.WORD.getResult(ctx, "id"));
        let problem = valleyMountSetMain(p, id);
        if (!problem) p.tell(Text.green("대표 탈것: ").append(valleyMountText(global.valleyMountById(id))));
        return problem;
      }))))
      .then(Commands.literal("교환").then(Commands.argument("id", Arguments.WORD.create(e)).executes((ctx) =>
        self(ctx, (p) => valleyMountExchange(p, String(Arguments.WORD.getResult(ctx, "id")))))))
  );

  // From the stable dialog (raised permission): the player's own action.
  e.register(
    Commands.literal("valleygacha")
      .requires((src) => src.hasPermission(2))
      .then(Commands.argument("who", Arguments.PLAYER.create(e)).then(Commands.argument("what", Arguments.WORD.create(e)).executes((ctx) => {
        let player = Arguments.PLAYER.getResult(ctx, "who");
        let what = String(Arguments.WORD.getResult(ctx, "what"));
        if (what === "1") valleyGachaDraw(player);
        else if (what.indexOf("preview_") === 0) valleyGachaPreview(player, what.substring(8)); // admin: the card only
        else if (what === "list") valleyStableMineShow(player, "", true, true);
        else if (what === "shop") valleyStableExchangeShow(player, "", true, true);
        return 1;
      })))
  );

  // The mount window's buttons. Trading needs the stable keeper; choosing the main mount does not.
  const atStable = (ctx, fn) => {
    let player = ctx.source.player;
    if (!player) return 0;
    if (!valleyNpcNear(player, "stable")) {
      player.tell(Text.red("마구간지기에게 가서 말을 걸어 주세요."));
      return 0;
    }
    fn(player, String(Arguments.WORD.getResult(ctx, "id")));
    return 1;
  };
  const after = (player, show, problem, done) => show(player, problem || done, !problem, false);
  const idArg = (run) => Commands.argument("id", Arguments.WORD.create(e)).executes(run);
  e.register(Commands.literal("valleystable")
    .then(Commands.literal("exchange").then(idArg((ctx) =>
      atStable(ctx, (p, id) => after(p, valleyStableExchangeShow, valleyMountExchange(p, id), "교환했어요!")))))
    .then(Commands.literal("main").then(idArg((ctx) => self(ctx, (p) => {
      let problem = valleyMountSetMain(p, String(Arguments.WORD.getResult(ctx, "id")));
      after(p, valleyStableMineShow, problem, "대표 탈것을 바꿨어요.");
    })))));

  const reply = (ctx, text) => {
    ctx.source.sendSuccess(Text.of(text), true);
    return 1;
  };
  e.register(
    Commands.literal("valley")
      .requires((src) => src.hasPermission(2))
      .then(Commands.literal("stable").then(Commands.literal("set").executes((ctx) => {
        let player = ctx.source.player;
        if (!player) return 0;
        let nearest = null;
        let best = 36;
        player.level.getEntities().forEach((en) => {
          if (String(en.type).indexOf("easy_npc:") !== 0) return;
          let d = en.distanceToSqr(player);
          if (d < best) {
            best = d;
            nearest = en;
          }
        });
        if (!nearest) return reply(ctx, "6칸 안에 Easy NPC가 없어요");
        nearest.addTag("valley_stable");
        return reply(ctx, "이 NPC가 마구간 담당이 됐어요 (우클릭하면 뽑기)");
      })))
      .then(
        Commands.literal("mount")
          .then(Commands.literal("give").then(Commands.argument("who", Arguments.WORD.create(e)).then(Commands.argument("id", Arguments.WORD.create(e)).executes((ctx) => {
            let p = byName(ctx, Arguments.WORD.getResult(ctx, "who"));
            let id = String(Arguments.WORD.getResult(ctx, "id"));
            if (!p) return reply(ctx, "접속 중인 플레이어만 줄 수 있어요");
            if (!global.valleyMountById(id)) return reply(ctx, `없는 탈것 id: ${id}`);
            return reply(ctx, valleyMountAdd(p, id) ? `${p.username}에게 ${id}` : "이미 가지고 있어요");
          }))))
          .then(Commands.literal("shards").then(Commands.argument("who", Arguments.WORD.create(e)).then(Commands.argument("n", Arguments.INTEGER.create(e)).executes((ctx) => {
            let p = byName(ctx, Arguments.WORD.getResult(ctx, "who"));
            if (!p) return reply(ctx, "접속 중인 플레이어만 줄 수 있어요");
            let n = p.persistentData.getInt("valleyMountShards") + Arguments.INTEGER.getResult(ctx, "n");
            p.persistentData.putInt("valleyMountShards", Math.max(0, n));
            return reply(ctx, `${p.username} ${Math.max(0, n)}포인트`);
          }))))
          .then(Commands.literal("limited").then(Commands.argument("id", Arguments.WORD.create(e)).then(Commands.argument("state", Arguments.WORD.create(e)).executes((ctx) => {
            let id = String(Arguments.WORD.getResult(ctx, "id"));
            let m = global.valleyMountById(id);
            if (!m || !m.limited) return reply(ctx, `기간 한정 탈것이 아니에요: ${id}`);
            let on = String(Arguments.WORD.getResult(ctx, "state")) === "on";
            let tag = ctx.source.server.persistentData.getCompound("valleyMountLimited");
            tag.putBoolean(id, on);
            ctx.source.server.persistentData.put("valleyMountLimited", tag);
            if (on) ctx.source.server.tell(Text.gold("마구간에 기간 한정 탈것이 들어왔어요: ").append(valleyMountText(m)));
            return reply(ctx, `${id} ${on ? "켬" : "끔"}`);
          }))))
      )
  );
});
