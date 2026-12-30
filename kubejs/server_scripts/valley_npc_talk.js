// Valley: clicking an NPC shows one line and its choices (docs/superpowers/specs/2026-12-23-npc-windows-design.md).
// The lines and choices are in startup_scripts/valley_npc_talk_rules.js. The window sends /valleynpc <choice>.
const ValleyNpcTalkUi = Java.loadClass("net.valley.companion.npc.NpcTalkUi");
const valleyNpcTalks = new Map(); // player uuid -> the NPC being talked to and the choices it offered

// Shows one line and its choices; id names the NPC and what they may do next (valleyNpcNear).
const valleyNpcSay = (player, id, npc, line, choices, leave) => {
  valleyNpcTalks.set(String(player.uuid), { id: id, npc: npc, choices: choices });
  ValleyNpcTalkUi.open(player, `dialog.npc.${id}.name`, `dialog.npc.${id}.role`, line, choices.map((c) => c[0]),
    leave == null ? "그만하기" : leave);
  return true;
};

const valleyNpcTalk = (player, id, npc) => {
  let talk = global.valleyNpcTalks[id];
  if (!talk) return false;
  let choices = talk.choices.filter((c) => c[2] !== "admin" || player.hasPermissions(2));
  if (id === "librarian" && global.isLateSeason(player.level)) choices = choices.concat(global.valleyNpcBookFair);
  return valleyNpcSay(player, id, npc, talk.lines[Math.floor(Math.random() * talk.lines.length)], choices);
};

// The talk with this NPC (any NPC without an id) while the player is still within 8 blocks of them.
const valleyNpcNear = (player, id) => {
  let talk = valleyNpcTalks.get(String(player.uuid));
  return talk && (!id || talk.id === id) && talk.npc.isAlive() && player.level.equals(talk.npc.level) &&
    player.distanceToSqr(talk.npc) <= 64 ? talk : null;
};

const valleyNpcChoose = (player, index) => {
  let talk = valleyNpcNear(player);
  if (!talk) {
    valleyNpcTalks.delete(String(player.uuid));
    player.tell(Text.red("가까이 가서 다시 말을 걸어 주세요."));
    return 0;
  }
  let choice = talk.choices[index];
  if (!choice) return 0;
  player.server.runCommandSilent(choice[1].replace("PLAYER", String(player.username)));
  return 1;
};

PlayerEvents.loggedOut((e) => valleyNpcTalks.delete(String(e.player.uuid)));

ServerEvents.commandRegistry((e) => {
  const { commands: Commands, arguments: Arguments } = e;
  e.register(Commands.literal("valleynpc").then(Commands.argument("choice", Arguments.INTEGER.create(e)).executes((ctx) =>
    ctx.source.player ? valleyNpcChoose(ctx.source.player, Number(Arguments.INTEGER.getResult(ctx, "choice"))) : 0)));
});
