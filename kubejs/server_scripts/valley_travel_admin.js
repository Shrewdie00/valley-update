// Rhino finds neither getYRot nor its SRG name on ServerPlayer, so read the saved Rotation tag [yaw, pitch].
const valleyRotation = (entity) => {
  let rot = entity.nbt.getList("Rotation", 5);
  return [Number(rot.getFloat(0)), Number(rot.getFloat(1))];
};

// Valley: /valley town set [force|return] and /valley town show.
// Also removes recipes for things that are not used here (docs/decisions-travel.md T1, T6).
ServerEvents.commandRegistry((e) => {
  const { commands: Commands } = e;
  const setTown = (ctx, force) => {
    let player = ctx.source.player;
    if (!player) return 0;
    let data = ctx.source.server.persistentData;
    if (!force && !data.getCompound("valleyPlots").isEmpty()) {
      ctx.source.sendFailure(Text.red("이미 배정된 부지가 있어요. 그래도 마을을 옮기려면 /valley town set force를 써요."));
      return 0;
    }
    let town = data.getCompound("valleyTown");
    let at = ctx.source.getPosition();
    // Vec3 x/y/z are both a field and a method to Rhino; reading the field fails on a real server.
    let pos = { x: Number(at.x()), y: Number(at.y()), z: Number(at.z()) };
    let farms = data.getCompound("valleyFarms");
    let dimension = String(player.level.dimension);
    if ((farms.getInt("built") > 0 || farms.contains("building")) &&
        (String(town.getString("dim")) !== dimension ||
          Math.floor(town.getDouble("x") / 16) !== Math.floor(pos.x / 16) ||
          Math.floor(town.getDouble("z") / 16) !== Math.floor(pos.z / 16))) {
      ctx.source.sendFailure(Text.red("짓기 시작한 농장이 있어 마을 기준 청크를 옮길 수 없어요. 귀환점은 /valley town set return으로 바꿀 수 있어요."));
      return 0;
    }
    town.putDouble("x", pos.x);
    town.putDouble("y", pos.y);
    town.putDouble("z", pos.z);
    town.putString("dim", dimension);
    town.remove("returnPoint");
    data.put("valleyTown", town);
    ctx.source.sendSuccess(Text.of(`마을 위치: ${Math.floor(pos.x)} ${Math.floor(pos.y)} ${Math.floor(pos.z)}`), true);
    return 1;
  };
  const setReturn = (ctx) => {
    let player = ctx.source.player;
    if (!player) return 0;
    let data = ctx.source.server.persistentData;
    let town = data.getCompound("valleyTown");
    if (!town.contains("x") || String(town.getString("dim")) !== String(player.level.dimension)) {
      ctx.source.sendFailure(Text.red("마을 기준 위치가 정해진 월드에서 써 주세요."));
      return 0;
    }
    let point = town.getCompound("returnPoint");
    point.putDouble("x", player.x);
    point.putDouble("y", player.y);
    point.putDouble("z", player.z);
    point.putDouble("yaw", valleyRotation(player)[0]);
    point.putDouble("pitch", valleyRotation(player)[1]);
    town.put("returnPoint", point);
    data.put("valleyTown", town);
    ctx.source.sendSuccess(Text.of(`마을 귀환: ${Math.floor(player.x)} ${Math.floor(player.y)} ${Math.floor(player.z)}`), true);
    return 1;
  };
  e.register(
    Commands.literal("valley")
      .requires((src) => src.hasPermission(2))
      .then(
        Commands.literal("town")
          .then(Commands.literal("set").executes((ctx) => setTown(ctx, false))
            .then(Commands.literal("force").executes((ctx) => setTown(ctx, true)))
            .then(Commands.literal("return").executes(setReturn)))
          .then(Commands.literal("show").executes((ctx) => {
            let town = ctx.source.server.persistentData.getCompound("valleyTown");
            ctx.source.sendSuccess(Text.of(town.contains("x")
              ? `마을 위치: ${town.getString("dim")} ${Math.floor(town.getDouble("x"))} ${Math.floor(town.getDouble("y"))} ${Math.floor(town.getDouble("z"))}`
              : "마을 위치가 아직 없어요"), false);
            return 1;
          }))
      )
  );
});

ServerEvents.recipes((e) => {
  ["paraglider:paraglider", "paraglider:deku_leaf", "society:car_key"].forEach((item) => e.remove({ output: item }));
  ["automobility", "smallships"].forEach((mod) => e.remove({ mod: mod }));
});

// Automobility's screen crashes when the recipes removed above are missing.
BlockEvents.rightClicked("automobility:auto_mechanic_table", (e) => {
  if (e.hand == "MAIN_HAND") {
    e.player.setStatusMessage(Text.red("에셈리에서는 자동 정비 작업대를 쓸 수 없어요."));
  }
  e.cancel();
});
