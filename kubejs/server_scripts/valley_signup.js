// Discord signup and the tutorial lobby (docs/decisions-onboarding.md).
const ValleyNicknames = Java.loadClass("net.valley.companion.names.Nicknames");
const ValleySignupGuard = Java.loadClass("net.valley.companion.signup.SignupGuard");
const ValleyUUID = Java.loadClass("java.util.UUID");
const valleySignupGuide = "디스코드 연령 제한 채널에서 /가입으로 코드를 받고 게임에서 /가입 <코드>를 입력해요.";

const valleySignups = (server) => server.persistentData.getCompound("valleySignups");
const valleySignupOf = (server, uuid) => {
  let all = valleySignups(server);
  return all.contains(String(uuid)) ? all.getCompound(String(uuid)) : null;
};
const valleySignupSave = (server, uuid, rec) => {
  let all = valleySignups(server);
  if (rec) all.put(String(uuid), rec);
  else all.remove(String(uuid));
  server.persistentData.put("valleySignups", all);
};
const valleySignupSyncName = (server, uuid, rec) =>
  ValleyNicknames.set(server, ValleyUUID.fromString(String(uuid)), rec ? rec.getString("nick") : "");
const valleyNickOf = (player) => {
  let rec = valleySignupOf(player.server, player.uuid);
  return rec ? String(rec.getString("nick")) : String(player.username);
};

const valleySignupHeld = (player) =>
  !player.hasPermissions(2) && !player.isFake() && !valleySignupOf(player.server, player.uuid);
global.valleySignupHeld = valleySignupHeld; // startup's existing mount event uses the same rule
ValleySignupGuard.setHeld((player) => valleySignupHeld(player));

const valleySignupNow = () => Math.floor(Date.now() / 1000);
const valleySignupCodes = (server, now) => {
  let codes = server.persistentData.getCompound("valleySignupCodes");
  let expired = [];
  codes.getAllKeys().forEach((key) => {
    if (!global.valleySignupCodeLive(codes.getCompound(key).getLong("expiresAt"), now)) expired.push(key);
  });
  expired.forEach((key) => codes.remove(key));
  return codes;
};

ServerEvents.loaded((e) => {
  valleySignupCodes(e.server, valleySignupNow());
  let all = valleySignups(e.server);
  all.getAllKeys().forEach((key) => valleySignupSyncName(e.server, key, all.getCompound(key)));
});

const valleySignupFind = (server, match) => {
  let all = valleySignups(server);
  let found = null;
  all.getAllKeys().forEach((key) => {
    let record = all.getCompound(key);
    if (match(record, String(key))) found = [key, record];
  });
  return found;
};
const valleySignupMc = (server, name) =>
  valleySignupFind(server, (rec) => String(rec.getString("mc")).toLowerCase() === String(name).toLowerCase());
const valleySignupDiscord = (server, id) =>
  valleySignupFind(server, (rec) => String(rec.getString("discordId")) === id);
const valleySignupNickTaken = (server, nick, skipUuid) =>
  !!valleySignupFind(server, (rec, uuid) => uuid !== skipUuid && String(rec.getString("nick")).toLowerCase() === nick);

const valleySignupNickReserved = (codes, nick, discordId) => {
  let reserved = false;
  codes.getAllKeys().forEach((key) => {
    let rec = codes.getCompound(key);
    if (!rec.getBoolean("used") && String(rec.getString("discordId")) !== discordId &&
        String(rec.getString("nick")).toLowerCase() === nick) reserved = true;
  });
  return reserved;
};

// The command dispatcher runs these operations serially on the server thread.
const valleySignupAdd = (server, code, discordId, expiry, rawNick) => {
  let now = valleySignupNow();
  let codes = valleySignupCodes(server, now);
  let expiresAt = Number(expiry);
  if (!global.valleySignupCodeValid(code) || !global.valleySignupDiscordIdValid(discordId) ||
      !/^[0-9]+$/.test(expiry) || !global.valleySignupExpiryValid(expiresAt, now)) return "BAD_INPUT";
  let linked = valleySignupDiscord(server, discordId);
  if (linked) return `ALREADY_LINKED ${linked[1].getString("mc")}`;
  if (global.valleySignupNickProblem(rawNick)) return "NICK_INVALID";
  let nick = global.valleyCleanNick(rawNick);
  if (codes.contains(code)) {
    let rec = codes.getCompound(code);
    return !rec.getBoolean("used") && String(rec.getString("discordId")) === discordId &&
      String(rec.getString("nick")) === nick && Number(rec.getLong("expiresAt")) === expiresAt ? "OK" : "CODE_TAKEN";
  }
  let lower = nick.toLowerCase();
  if (valleySignupNickTaken(server, lower, null) || valleySignupNickReserved(codes, lower, discordId)) return "NICK_TAKEN";
  let record = new ValleyLandTag();
  record.putString("discordId", discordId);
  record.putString("nick", nick);
  record.putLong("expiresAt", expiresAt);
  record.putBoolean("used", false);
  codes.put(code, record);
  server.persistentData.put("valleySignupCodes", codes);
  return "OK";
};

const valleySignupLobbyPoint = (server) => {
  let lobby = server.persistentData.getCompound("valleyLobby");
  let dimension = String(global.valleyLobbyDimension);
  return String(lobby.getString("dim")) === dimension && lobby.contains("x") && server.getLevel(dimension) ? lobby : null;
};

const valleyToLobby = (player) => {
  let point = valleySignupLobbyPoint(player.server);
  if (point) {
    // Close anything left open before a cancellation and stop any item already in use.
    player.closeContainer();
    player.stopUsingItem();
    player.stopRiding();
    let at = ["x", "y", "z"].map((key) => Number(point.getDouble(key)).toFixed(3)).join(" ");
    let rotation = `${point.getDouble("yaw")} ${point.getDouble("pitch")}`;
    let dimension = String(global.valleyLobbyDimension);
    if (player.server.runCommandSilent(`execute in ${dimension} run tp ${player.username} ${at} ${rotation}`) > 0 &&
        String(player.level.dimension) === dimension) return true;
  }
  if (!player.hasPermissions(2)) {
    let message = Text.red("튜토리얼 존으로 이동하지 못했어요. 관리자에게 알려 주세요.");
    player.tell(message);
    player.kick(message);
  }
  return false;
};

const valleySignupPlotPending = (server, uuid, rec) => rec.getBoolean("plotPending") && !valleyPlotOf(server, uuid);
const valleySignupAutoPlots = (server) => !server.persistentData.contains("valleyPlotAuto") ||
  server.persistentData.getBoolean("valleyPlotAuto");
let valleySignupPlotsAwake = true;
const valleySignupWakePlots = () => { valleySignupPlotsAwake = true; };
const valleySignupPlotReplies = new Map();

const valleySignupPlotReply = (player, result) => {
  let uuid = String(player.uuid);
  if (valleySignupPlotReplies.get(uuid) === result.error) return;
  valleySignupPlotReplies.set(uuid, result.error);
  if (result.waiting) {
    player.tell(Text.yellow(result.error));
  } else {
    player.tell(Text.red(result.error));
    console.warn(`[Valley] auto plot for ${player.username} (${uuid}): ${result.error}`);
  }
};

const valleySignupAssignPlots = (server) => {
  if (!valleySignupAutoPlots(server)) return;
  let pending = [];
  server.players.forEach((player) => {
    let rec = valleySignupOf(server, player.uuid);
    if (rec && valleySignupPlotPending(server, player.uuid, rec)) {
      pending.push({ player: player, order: Number(rec.getLong("plotPendingOrder")), day: rec.getInt("day") });
    }
  });
  // Older pending records have no order. Use their signup day, then UUID for ties.
  pending.sort((a, b) => a.order - b.order || a.day - b.day ||
    String(a.player.uuid).localeCompare(String(b.player.uuid)));
  for (let i = 0; i < pending.length; i++) {
    let player = pending[i].player;
    let result = null;
    try {
      result = valleyPlotGive(player);
    } catch (err) {
      console.warn(`[Valley] auto plot: ${err}`);
      result = { error: "농장을 배정하지 못했어요. 관리자에게 알려 주세요." };
    }
    if (result.error) {
      valleySignupPlotReply(player, result);
      if (result.waiting) {
        pending.slice(i + 1).forEach((row) => valleySignupPlotReply(row.player, result));
        return;
      }
      continue;
    }
    valleySignupPlotReplies.delete(String(player.uuid));
  }
};

ServerEvents.tick((e) => {
  if (!valleySignupPlotsAwake) return;
  valleySignupPlotsAwake = false;
  valleySignupAssignPlots(e.server);
});

PlayerEvents.loggedOut((e) => valleySignupPlotReplies.delete(String(e.player.uuid)));

PlayerEvents.loggedIn((e) => {
  let player = e.player;
  let rec = valleySignupOf(e.server, player.uuid);
  if (rec) {
    if (String(rec.getString("mc")) !== String(player.username)) {
      rec.putString("mc", player.username);
      valleySignupSave(e.server, player.uuid, rec);
    }
    if (valleySignupPlotPending(e.server, player.uuid, rec)) valleySignupWakePlots();
    return;
  }
  if (valleySignupHeld(player) && !valleyToLobby(player)) return;
  player.tell(Text.gold("에셈리에 오신 걸 환영해요!"));
  player.tell(Text.yellow(valleySignupGuide));
});

PlayerEvents.respawned((e) => {
  if (valleySignupHeld(e.player)) valleyToLobby(e.player);
});

ServerEvents.tick((e) => {
  let lobby = valleySignupLobbyPoint(e.server);
  let radius = Number(global.valleyLobbyRadius);
  e.server.players.forEach((player) => {
    if (!player.isAlive() || !valleySignupHeld(player)) return;
    if (!lobby || String(player.level.dimension) !== String(global.valleyLobbyDimension)) {
      valleyToLobby(player);
      return;
    }
    let dx = player.x - lobby.getDouble("x");
    let dy = player.y - lobby.getDouble("y");
    let dz = player.z - lobby.getDouble("z");
    if (dx * dx + dy * dy + dz * dz > radius * radius) valleyToLobby(player);
  });
});

const valleySignupUse = (player, code) => {
  let server = player.server;
  let now = valleySignupNow();
  let data = player.persistentData;
  let lockedUntil = Number(data.getLong("valleySignupLockedUntil"));
  if (lockedUntil > now) {
    player.tell(Text.red(`가입이 잠겨 있어요. ${Math.ceil((lockedUntil - now) / 60)}분 뒤에 다시 입력해 주세요.`));
    return 0;
  }
  if (valleySignupOf(server, player.uuid)) {
    player.tell(Text.gray("이미 에셈리에 가입했어요."));
    return 0;
  }
  if (code === null) {
    player.tell(Text.yellow(valleySignupGuide));
    return 1;
  }
  let codes = valleySignupCodes(server, now);
  let record = global.valleySignupCodeValid(code) ? codes.getCompound(code) : null;
  if (!record || !record.contains("discordId") || record.getBoolean("used")) {
    let wrong = data.getInt("valleySignupWrong") + 1;
    if (wrong >= Number(global.valleySignupMaxWrong)) {
      data.putInt("valleySignupWrong", 0);
      data.putLong("valleySignupLockedUntil", now + Number(global.valleySignupSeconds));
      player.tell(Text.red("코드가 5번 연속 맞지 않아 10분 동안 가입이 잠겼어요."));
    } else {
      data.putInt("valleySignupWrong", wrong);
      player.tell(Text.red("사용할 수 없는 코드예요. 디스코드에서 새 코드를 받아 주세요."));
    }
    return 0;
  }
  data.remove("valleySignupWrong");
  data.remove("valleySignupLockedUntil");
  let id = String(record.getString("discordId"));
  let nick = String(record.getString("nick"));
  if (valleySignupDiscord(server, id) || valleySignupNickTaken(server, nick.toLowerCase(), null)) {
    player.tell(Text.red("이미 연결된 디스코드 계정이거나 사용 중인 닉네임이에요."));
    return 0;
  }
  let moved = false;
  try {
    moved = global.valleyTownTeleport(player, true);
  } catch (err) {
    console.warn("[Valley] signup town teleport failed");
  }
  if (!moved) {
    valleyToLobby(player);
    player.tell(Text.red("가입을 마치지 못했어요. 관리자에게 알려 주세요."));
    return 0;
  }

  let rec = new ValleyLandTag();
  rec.putString("mc", player.username);
  rec.putString("discordId", id);
  rec.putString("discordName", nick);
  rec.putString("nick", nick);
  rec.putInt("day", global.getDay(player.level));
  valleySignupSave(server, player.uuid, rec);
  codes.getAllKeys().forEach((key) => {
    let issued = codes.getCompound(key);
    if (String(issued.getString("discordId")) === id) issued.putBoolean("used", true);
  });
  valleySignupSyncName(server, player.uuid, rec);
  player.tell(Text.green(`${nick}님, 에셈리에 가입했어요!`));
  if (valleySignupAutoPlots(server) && !valleyPlotOf(server, player.uuid)) {
    let order = Number(server.persistentData.getLong("valleyPlotPendingOrder")) + 1;
    server.persistentData.putLong("valleyPlotPendingOrder", order);
    rec.putBoolean("plotPending", true);
    rec.putLong("plotPendingOrder", order);
    valleySignupAssignPlots(server);
  }
  global.valleyTutorialStart(player);
  return 1;
};

const valleySignupRow = (rec) =>
  `${rec.getString("mc")} · 디스코드 ${rec.getString("discordName")} · 닉네임 ${rec.getString("nick")}`;
ServerEvents.commandRegistry((e) => {
  const { commands: Commands, arguments: Arguments } = e;
  const reply = (ctx, text) => {
    ctx.source.sendSuccess(Text.of(text), false);
    return 1;
  };
  const word = (name) => Commands.argument(name, Arguments.WORD.create(e));
  const greedy = (name) => Commands.argument(name, Arguments.GREEDY_STRING.create(e));
  const runSignup = (ctx, code) => {
    let player = ctx.source.player;
    return player ? valleySignupUse(player, code) : 0;
  };
  e.register(Commands.literal("가입").executes((ctx) => runSignup(ctx, null)).then(
    greedy("code").executes((ctx) => runSignup(ctx, String(Arguments.GREEDY_STRING.getResult(ctx, "code"))))
  ));

  e.register(Commands.literal("valley").requires((src) => src.hasPermission(2))
    .then(Commands.literal("lobby").then(Commands.literal("set").executes((ctx) => {
      let player = ctx.source.player;
      let dimension = String(global.valleyLobbyDimension);
      if (!player || String(player.level.dimension) !== dimension) return reply(ctx, "튜토리얼 존에서 서서 써 주세요.");
      let feet = player.level.getBlock(Math.floor(player.x), Math.floor(player.y), Math.floor(player.z));
      if (!player.onGround() || !String(feet.id).endsWith(":air") || !String(feet.up.id).endsWith(":air")) {
        return reply(ctx, "발과 머리 공간이 빈 바닥에 서서 써 주세요.");
      }
      let tag = new ValleyLandTag();
      tag.putString("dim", dimension);
      tag.putDouble("x", player.x);
      tag.putDouble("y", player.y);
      tag.putDouble("z", player.z);
      tag.putDouble("yaw", valleyRotation(player)[0]);
      tag.putDouble("pitch", valleyRotation(player)[1]);
      ctx.source.server.persistentData.put("valleyLobby", tag);
      return reply(ctx, `튜토리얼 존 도착점을 정했어요. (${player.x}, ${player.y}, ${player.z})`);
    })))
    .then(Commands.literal("signup")
      .then(Commands.literal("code").requires((src) => src.hasPermission(4)).then(Commands.literal("add")
        .then(word("code").then(word("discordId").then(word("expiresAt").then(greedy("nickname").executes((ctx) =>
          reply(ctx, valleySignupAdd(ctx.source.server,
            String(Arguments.WORD.getResult(ctx, "code")),
            String(Arguments.WORD.getResult(ctx, "discordId")),
            String(Arguments.WORD.getResult(ctx, "expiresAt")),
            String(Arguments.GREEDY_STRING.getResult(ctx, "nickname"))))
        )))))))
      .then(Commands.literal("list").executes((ctx) => {
        let server = ctx.source.server;
        let all = valleySignups(server);
        reply(ctx, `가입 ${all.getAllKeys().size()}명`);
        all.getAllKeys().forEach((key) => {
          let rec = all.getCompound(key);
          reply(ctx, valleySignupRow(rec) + (valleySignupPlotPending(server, key, rec) ? " · 부지 배정 필요" : ""));
        });
        return 1;
      }))
      .then(Commands.literal("rename").then(word("who").then(greedy("nickname").executes((ctx) => {
        let server = ctx.source.server;
        let found = valleySignupMc(server, Arguments.WORD.getResult(ctx, "who"));
        if (!found) return reply(ctx, "그 이름으로 가입한 사람이 없어요.");
        let raw = String(Arguments.GREEDY_STRING.getResult(ctx, "nickname"));
        let codes = valleySignupCodes(server, valleySignupNow());
        let problem = global.valleySignupNickProblem(raw, (name) =>
          valleySignupNickTaken(server, name, String(found[0])) ||
          valleySignupNickReserved(codes, name, String(found[1].getString("discordId"))));
        if (problem) return reply(ctx, problem);
        let nick = global.valleyCleanNick(raw);
        found[1].putString("nick", nick);
        valleySignupSave(server, found[0], found[1]);
        valleySignupSyncName(server, found[0], found[1]);
        return reply(ctx, `${found[1].getString("mc")}님의 닉네임을 ${nick}(으)로 바꿨어요.`);
      }))))
      .then(Commands.literal("cancel").then(word("who").executes((ctx) => {
        let server = ctx.source.server;
        let found = valleySignupMc(server, Arguments.WORD.getResult(ctx, "who"));
        if (!found) return reply(ctx, "그 이름으로 가입한 사람이 없어요.");
        valleySignupSave(server, found[0], null);
        valleySignupSyncName(server, found[0], null);
        let player = server.getPlayer(found[1].getString("mc"));
        if (player) {
          valleyTutorialShow(player);
          player.tell(Text.yellow("가입이 취소됐어요. 디스코드에서 새 코드를 받아 주세요."));
          valleyToLobby(player);
        }
        return reply(ctx, `${found[1].getString("mc")}님의 가입을 취소했어요. 부지를 회수하려면 /valley plot take를 써 주세요.`);
      })))
    )
  );
});
