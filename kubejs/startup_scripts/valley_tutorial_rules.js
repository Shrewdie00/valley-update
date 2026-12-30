// Valley: the town tutorial after signing up (docs/superpowers/specs/2026-12-30-tutorial-guide-design.md).
// server_scripts/valley_tutorial.js tracks progress; this file is the text and the rules. `done` names the act that
// finishes a step (valleyTutorialDid); step 2 is finished by its farming parts. `lines` are told when the step starts.
// Keys are the pack defaults (configureddefaults/options.txt): skills K, quests `, map M.
global.valleyTutorialSteps = [
  { done: "talk_market", hud: "마을 둘러보기: 시장 상인에게 말을 걸어 보세요",
    lines: ["시장 상인을 만나면 씨앗과 첫 도구를 드려요. 상점에서는 계좌에서 바로 돈을 내요."] },
  { done: "farm", hud: "첫 농사",
    lines: ["농장 문으로 들어가 [내 농장으로]를 누르고, 흙을 갈아 심은 뒤 물을 주세요.",
      "작물은 아침 6시에 자라요. 제철이 아닌 작물은 느리게 자라고 싸게 팔려요."] },
  { done: "fish", hud: "낚시: 물가에서 물고기 1마리를 낚아 보세요",
    lines: ["낚싯대를 드렸어요. 우클릭으로 던지고, 입질이 오면 다시 우클릭해 미니게임을 해요. 어부 근처에 물가가 있어요."] },
  { done: "sell_fisher", hud: "팔기: 어부에게 물고기를 팔아 보세요",
    lines: ["어부에게 [거래하기]를 누르고 [팔기]에서 팔아요. 판 돈은 바로 계좌로 들어와요.",
      "친구와 거래하려면 웅크리고 빈손으로 서로 우클릭해요."] },
  { done: "enchant", hud: "인챈트: 마법부여사에게 낚싯대를 맡겨 보세요",
    lines: ["인챈트 값 1,000원을 드렸어요. [인챈트하기]에서 낚싯대를 올리고 '미끼'를 골라요. 첫 단계는 꼭 성공해요."] },
  { done: "find_tool", hud: "대장간: 대장장이의 [잃어버린 도구 찾기]를 눌러 보세요",
    lines: ["도구는 종류마다 하나씩 내 것이 돼요. 잃어버리면 여기서 돈을 내고 되찾아요.",
      "닳거나 망가지면 [도구 수리하기]에서 고쳐요."] },
  { done: "guide", hud: "게임 가이드: ESC → 에셈리 메뉴 → 게임 가이드를 열어 보세요",
    lines: ["K 키는 기술 트리, ` 키(숫자 1 왼쪽)는 퀘스트 책의 도감, M 키는 지도예요.",
      "레벨마다 풀리는 것은 ESC → 에셈리 메뉴 → 해금 목록에서 봐요. 5레벨마다 특성 점수도 받아요.",
      "마을 의뢰 게시판에서는 부탁을 받을 수 있어요. 모르는 게 생기면 게임 가이드를 열어 보세요."] },
];

// Given once, when the player reaches that step (a skipped tutorial still gives the items). "seeds" = one seed in season.
global.valleyTutorialGifts = {
  2: { seeds: true, items: ["minecraft:wooden_hoe", "dew_drop_watering_cans:copper_watering_can"] },
  3: { items: ["minecraft:fishing_rod"] },
  5: { money: 1000 },
};

// Farming sub-steps (step 3), done in any order: bits of a number.
global.valleyFarmParts = [
  [1, "내 농장 가기"],
  [2, "흙 갈기"],
  [4, "심기"],
  [8, "물 주기"],
];
global.valleyFarmDone = 15;

// Does the inventory hold one of the fisher's fish? ids = item ids in the inventory.
global.valleyTutorialHasFish = (ids) => {
  let fish = {};
  global.valleySellers.fisher.forEach((group) => {
    if (String(group.category) === "물고기") group.items.forEach((id) => { fish[String(id)] = true; });
  });
  return ids.some((id) => fish[String(id)] === true);
};

// Short lines shown at the left of the screen for a step (1..7) and farming bits. The top of the screen is left to
// boss bars (events, buffs, notices), which stack down and would cover it.
global.valleyTutorialHud = (step, farm) => {
  let lines = [`지금 할 일 (${step}/${global.valleyTutorialSteps.length})`].concat(global.valleyTutorialSteps[step - 1].hud.split(": "));
  if (step === 2) global.valleyFarmParts.forEach((p) => lines.push(`${(farm & p[0]) ? "✔" : "□"} ${p[1]}`));
  return lines;
};
global.valleyTutorialHudMax = 7; // most lines any step uses (step 2: 2 + 4 farming parts)

// Reward for finishing (not for skipping).
global.valleyTutorialReward = { money: 1000, scrolls: 3, seedKinds: 3, seedCount: 8 };

// Up to n level-1 seed items the market sells in this sub season ("early_spring"...). trades = [{item, seasons}].
global.valleyTutorialSeeds = (trades, subSeason, n) => {
  let out = [];
  trades.forEach((t) => {
    if (out.length >= n || String(t.item).indexOf("seed") < 0) return;
    // a new player cannot plant a seed that needs a farming level
    let plant = (global.valleyPlantItems || {})[t.item];
    if (plant && Number(plant[1]) > 1) return;
    if (t.seasons && t.seasons.length && t.seasons.indexOf(subSeason) < 0) return;
    if (out.indexOf(t.item) < 0) out.push(t.item);
  });
  return out;
};
