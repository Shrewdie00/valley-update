// Stage 5: the unlock list in the ESC menu and a short notice when a level opens something new.
const valleyUnlockTrees = () => Object.keys(global.valleyUnlockList);

// The newest level of the list in (from, to], or 0 when nothing new opened.
const valleyUnlockReached = (tree, from, to) => {
  let found = 0;
  global.valleyUnlockList[tree].forEach((entry) => {
    let level = Number(entry[0]);
    // level 1 things are open from the start, so reaching 1 opens nothing
    if (level > Math.max(from, 1) && level <= to) found = level;
  });
  return found;
};

const valleyUnlockRows = (tree, level) => {
  let open = Math.max(level, 1);
  let next = 0;
  global.valleyUnlockList[tree].forEach((entry) => {
    if (!next && Number(entry[0]) > open) next = Number(entry[0]);
  });
  let rows = [[`지금 ${level}레벨 · ` + (next ? `다음 해금 ${next}레벨 (${next - level}레벨 남음)` : "모두 풀었어요")]];
  global.valleyUnlockList[tree].forEach((entry) => {
    let need = Number(entry[0]);
    let head = need <= open ? `§2✔ ${need}레벨` : need === next ? `§6▶ ${need}레벨` : `§8 ${need}레벨`;
    rows.push([head]);
    entry[1].forEach((line) => rows.push([(need <= open ? "  " : "§8  ") + line]));
  });
  return rows;
};

valleyMenuPages.unlocks = (p) => {
  let rows = valleyUnlockTrees().map((tree) =>
    ["", [valleyMenuGo(`${global.valleyTreeNames[tree]} · ${valleyLevelOf(p, tree)}레벨`, `unlocks_${tree}`)]]);
  rows.push(valleyMenuBack("main"));
  return ["해금 목록", rows];
};

valleyUnlockTrees().forEach((tree) => {
  valleyMenuPages[`unlocks_${tree}`] = (p) => [`해금 목록 · ${global.valleyTreeNames[tree]}`,
    valleyUnlockRows(tree, valleyLevelOf(p, tree)).concat([valleyMenuBack("unlocks")])];
});

// The level already announced is kept on the player, so joining never repeats old notices.
const valleyUnlockNotify = (player, tree, level) => {
  let data = player.persistentData;
  let key = `valleyLevelSeen_${tree}`;
  let known = data.contains(key);
  let seen = Number(data.getInt(key));
  if (known && level <= seen) return;
  data.putInt(key, level);
  if (!known) return;
  let reached = valleyUnlockReached(tree, seen, level);
  if (!reached) return;
  player.tell(Text.gold(`${global.valleyTreeNames[tree]} ${reached}레벨! 새로 풀린 것이 있어요. `)
    .append(Text.yellow("[해금 목록 보기]").clickRunCommand(`/valleymenu unlocks_${tree}`).hover("눌러서 해금 목록 열기")));
};

ServerEvents.tick((e) => {
  if (e.server.tickCount % 20 !== 10) return;
  e.server.players.forEach((player) => {
    valleyUnlockTrees().forEach((tree) => valleyUnlockNotify(player, tree, valleyLevelOf(player, tree)));
  });
});
