// Valley: Tab list header/footer - server name, season day, clock, player count. Refreshed every 5 s.
const ValleyTabListPacket = Java.loadClass("net.minecraft.network.protocol.game.ClientboundTabListPacket");
const ValleyTabSeasonHelper = Java.loadClass("sereneseasons.api.season.SeasonHelper");
const valleyTabSeasonNames = { SPRING: "봄", SUMMER: "여름", AUTUMN: "가을", WINTER: "겨울" };

const valleyTabClock = (dayTime) => {
  let t = Number(dayTime) % 24000; // 0 = 6 AM in Minecraft; dayTime arrives as a Java long
  let h = Math.floor(t / 1000 + 6) % 24;
  let m = Math.floor((t % 1000) * 0.06);
  return `${h < 12 ? "오전" : "오후"} ${h % 12 === 0 ? 12 : h % 12}:${m < 10 ? "0" + m : m}`;
};

ServerEvents.tick((e) => {
  if (e.server.tickCount % 100 !== 0 || e.server.playerCount === 0) return;
  let level = e.server.overworld();
  let st = ValleyTabSeasonHelper.getSeasonState(level);
  let season = valleyTabSeasonNames[String(st.getSeason().name())] || "";
  let day = (st.getDay() % Math.floor(st.getSeasonDuration() / st.getDayDuration())) + 1;
  let header = Text.gold(global.valleyServerName).append(Text.gray(` · ${season} ${day}일째 · ${valleyTabClock(level.getDayTime())}`));
  let footer = Text.gray(`접속 ${e.server.playerCount}명 · `).append(Text.green("ESC → 에셈리 메뉴"));
  let packet = new ValleyTabListPacket(header, footer);
  e.server.players.forEach((p) => p.connection.send(packet));
});
