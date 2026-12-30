// Show the fish available here using the former fish radar's rules.
ServerEvents.commandRegistry((e) => {
  e.register(e.commands.literal("낚시정보")
    .requires((source) => !!source.player)
    .executes((ctx) => {
      let player = ctx.source.player;
      let level = player.level;
      let here = { level: level, player: player };
      let tell = (line) => player.tell(line);
      let fish;
      tell(Text.gold("── 낚시 정보 ──"));
      if (String(level.dimension) === "minecraft:the_nether") {
        fish = global.netherRadar(here, [], tell);
      } else {
        let season = global.getSeasonFromLevel(level);
        tell(Text.of("계절 · ").append(Text.translatable(`desc.seasonhud.season.${season}`)));
        fish = global.overworldRadar(here, [], tell, true);
        if (player.stages.has("mystical_ocean")) fish.push("society:neptuna");
      }

      let available = fish.filter((id) => !global.removedItems.includes(id));
      if (available.length === 0) tell(Text.gray("지금 이곳에서 낚이는 물고기가 없어요."));
      else available.forEach((id) => tell(Item.of(id).displayName));
      return 1;
    }));
});
