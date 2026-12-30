// Valley: tell everyone when someone gets something rare (startup_scripts/valley_celebrate_rules.js).
const ValleyRecipeCrafted = Java.loadClass("net.valley.companion.RecipeCrafted");

const valleyCelebrate = (player, what) => {
  player.server.tell(Text.gold(`★ ${valleyNickOf(player)}님이 `).append(what).append(Text.gold(" 획득! 다 같이 축하해 주세요!")));
  player.server.runCommandSilent("execute as @a at @s run playsound minecraft:ui.toast.challenge_complete master @s ~ ~ ~ 0.4");
};

const valleyCelebrateItem = (player, item) => {
  let id = String(item.id);
  let done = String(player.persistentData.getString("valleyCelebrated"));
  if (global.valleyTitleIds(done).indexOf(id) >= 0) return;
  player.persistentData.putString("valleyCelebrated", global.valleyTitleAdd(done, id));
  valleyCelebrate(player, Item.of(id).getDisplayName());
};

ValleyRecipeCrafted.listen((player, result) => {
  if (global.valleyCelebrateGear(result.id)) valleyCelebrateItem(player, result);
});

// shortcut: items spilled from a broken chest have no thrower either and count as found; fine while it is once per player.
ItemEvents.pickedUp(global.valleyCelebrateFinds, (e) => {
  if (!e.itemEntity.getOwner()) valleyCelebrateItem(e.player, e.item);
});
