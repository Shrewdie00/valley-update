ClientEvents.lang("ko_kr", (e) => {
  e.add("valley.skull.return", "해골 광산에서 돌아올 때 써요.");
  Object.keys(global.valleyBountyShopCounts).forEach((id) => {
    e.add(`valley.bounty.unlock.${id}`, `주민센터 의뢰를 ${Number(global.valleyBountyShopCounts[id])}건 완료하면 열려요.`);
  });
});
ClientEvents.lang("en_us", (e) => {
  e.add("valley.skull.return", "Use inside Skull Cavern to return home.");
  Object.keys(global.valleyBountyShopCounts).forEach((id) => {
    e.add(`valley.bounty.unlock.${id}`, `Complete ${Number(global.valleyBountyShopCounts[id])} Community Center bounties.`);
  });
});
