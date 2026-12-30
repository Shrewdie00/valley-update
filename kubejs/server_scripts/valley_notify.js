// Valley: a big on-screen alert with a sound for moments worth noticing (new title, server first, tutorial done).
// The chat line stays too, so it can be read again later.
const valleyNotify = (player, title, subtitle, sound) => {
  let name = player.username;
  let run = (c) => player.server.runCommandSilent(c);
  run(`title ${name} times 5 50 15`);
  run(`title ${name} subtitle ${JSON.stringify({ text: subtitle, color: "white" })}`);
  run(`title ${name} title ${JSON.stringify({ text: title, color: "gold" })}`);
  run(`execute as ${name} at @s run playsound ${sound || "minecraft:ui.toast.challenge_complete"} master @s ~ ~ ~ 0.6`);
};
