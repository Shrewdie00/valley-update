// priority: 11
BlockEvents.rightClicked("minecraft:enchanting_table", e => {
  if (String(e.hand) === "MAIN_HAND") {
    e.player.tell(Text.yellow("인챈트는 마법부여사에게 맡겨요"));
  }
  e.cancel();
});
