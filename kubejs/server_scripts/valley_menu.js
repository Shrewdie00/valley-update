// Valley: the ESC-menu windows (docs/decisions-ops.md, 2026-11-12). The "에셈리 메뉴" button on the ESC screen runs
// /valleymenu; each page is rows of text and buttons shown by the valley mod (menu/MenuUi). Server commands run as
// the player, so /valley's permissions still apply. A leading ! opens a named screen on the client.
const ValleyMenuUi = Java.loadClass("net.valley.companion.menu.MenuUi");
const ValleyMenuAnimal = Java.loadClass("net.minecraft.world.entity.animal.Animal");
const ValleyMenuItemEntity = Java.loadClass("net.minecraft.world.entity.item.ItemEntity");

// rows: [text, [[label, command], ...]]
const valleyMenuOpen = (player, title, rows) => {
  ValleyMenuUi.open(player, title, rows.map((r) => r[0]), rows.map((r) => (r[1] || []).map((b) => `${b[0]}|${b[1]}`).join("\t")));
};
const valleyMenuBack = (page) => ["", [["돌아가기", `valleymenu ${page}`]]];
const valleyMenuGo = (label, page) => [label, `valleymenu ${page}`];
// A button that asks first: opens a yes/no page, then runs `command` and returns to `back`.
const valleyMenuAsk = (label, back, command) => [label, `valleymenu ask ${back} ${command}`];
// What an asked command does, for the yes/no page ([command prefix, words]).
const valleyMenuAskWords = [
  ["valley plot take ", "부지를 회수해요. 이 농장은 나중에 다시 배정하지 않아요."],
  ["valley signup cancel ", "가입을 취소해요. 다시 가입하려면 새 코드가 필요해요."],
  ["valley gather now", "접속한 모두를 지금 이 자리로 불러와요"],
  ["valley wild zone next", "야생에 있는 사람들을 다음 구역으로 옮겨요"],
];

const valleyMenuFaq = [
  ["faq_money", "돈은 어떻게 벌어요?", () => [
    "물건을 사는 NPC에게서 [팔기]를 열어요. 판 돈은 바로 계좌로 들어와요.",
    "떠돌이 무역상을 우클릭해 [팔기]를 열어요.",
    "팔 수 있는 물건에 마우스를 올리면 기본가와 사는 NPC가 보여요.",
  ]],
  ["faq_plot", "내 부지는 어디 있고 어떻게 넓혀요?", () => [
    "마을 농장 문에 들어가 [내 농장으로]를 눌러요. /부지로 위치와 크기를 봐요.",
    "문에서 [친구 농장 구경하기]를 누르면 친구 농장도 갈 수 있어요.",
    "목수에게서 구한 부지 확장권을 들고 우클릭해요.",
    "5×5, 7×7, 9×9 순서로 넓혀요. 5×5는 농사 20레벨, 7×7과 9×9는 농사 40레벨이 필요해요.",
  ]],
  ["faq_prices", "오늘 시세는 어디서 봐요?", () => [
    "ESC → 에셈리 메뉴 → 오늘의 시세를 열어요.",
    "품목별 판매가를 보고, 마우스를 올리면 누가 사는지도 볼 수 있어요.",
  ]],
  ["faq_death", "쓰러지면 돈은 어떻게 돼요?", () => [
    "처음 쓰러졌을 땐 병원비가 없어요.",
    `기본은 잔액의 ${global.valleyDeathDefaults.deathRate}%예요 (${global.formatPrice(global.valleyDeathDefaults.deathMin)}~${global.formatPrice(global.valleyDeathDefaults.deathMax)}원).`,
    "응급 처치 안내서나 해골 동굴 방문에 따라 달라져요.",
    "잔액이 모자라면 전액이 빚이 돼요. 물건을 판 돈으로 먼저 갚아요.",
  ]],
  ["faq_mounts", "탈것은 어떻게 불러요?", () => [
    "T를 누르면 대표 탈것을 타고, 타고 있을 때 누르면 내려요.",
    "대표 탈것은 ESC → 에셈리 메뉴 → 내 탈것(또는 /탈것)에서 정해요.",
    "탈것은 마을 마구간에서 뽑을 수 있어요.",
  ]],
  ["faq_tools", "도구는 어떻게 좋아져요?", () => [
    "대장장이에게 [도구 강화하기]를 골라 한 단계씩 올려요. 인챈트는 그대로 남아요.",
    "나무 → 돌 → 구리 → 철 → 금 → 다이아몬드 → 이리듐 순서예요.",
    "도구는 종류마다 하나씩만 가져요. 처음 쓰는 순간 내 도구가 되고, 남에게 줄 수 없어요.",
    "금은 20, 다이아몬드는 40, 이리듐은 60레벨부터 쓸 수 있어요. 잃어버린 도구는 대장장이가 찾아 줘요.",
  ]],
  ["faq_trade", "친구와 어떻게 거래해요?", () => [
    "웅크린 채 빈손으로 친구를 우클릭해요.",
    "친구도 30초 안에 같은 방법으로 나를 우클릭해요.",
    "거래 창이 열리면 물건과 돈을 올려요.",
  ]],
  ["faq_repair", "도구가 망가졌어요!", () => [
    "곡괭이, 도끼, 삽, 괭이, 검, 낚싯대는 쓸수록 닳아요.",
    "다 닳으면 '망가진 도구'로 남고, 고칠 때까지 쓸 수 없어요.",
    "대장장이에게 [도구 수리하기]를 골라요. 망가지기 전에 고치면 더 싸요.",
  ]],
  ["faq_wild", "야생은 어떻게 오가요?", () => [
    "내 농장에 있다면 북쪽 돌문으로 들어가 [마을로]를 눌러요.",
    "마을 바깥 선을 넘고 확인 창에서 [가기]를 눌러요.",
    "돌아올 때는 야생 결계 앞에서 [돌아가기]를 눌러요.",
    "마을 귀환 주문서를 쓰면 광장으로 바로 돌아와요.",
  ]],
  ["faq_lag", "게임이 버벅이면 어떻게 해요?", () => [
    "ESC → 에셈리 메뉴 → 쉬운 설정을 열어요.",
    "[가볍게]를 누르면 시야 거리와 그래픽 설정이 가벼워져요.",
  ]],
  ["faq_mods", "어떤 모드를 쓰면 안 돼요?", () => [
    "자동 클릭·자동 낚시·엑스레이(X-ray)·핵은 쓸 수 없어요.",
    "Baritone과 Freecam도 쓸 수 없어요.",
  ]],
  ["faq_enchant", "인챈트는 어떻게 해요?", () => [
    "마법부여사에게 [인챈트하기]를 눌러 물건을 올리고 골라요.",
    "값은 계좌에서 내요. 단계가 높을수록 비싸고 실패할 수 있어요.",
    "실패해도 단계는 그대로예요. 공용 인챈트 책을 쓰면 값이 절반이에요.",
  ]],
  ["faq_machines", "가공 기계는 뭐에 써요?", () => [
    "작물을 절임통이나 숙성용 나무통에 넣고 기다리면 더 비싸게 팔 수 있어요.",
    "커피콩을 갈아 주전자에 넣으면 커피가 돼요.",
    "쓸 수 있는 기계는 ESC → 에셈리 메뉴 → 해금 목록에서 확인해요.",
  ]],
  ["faq_animals", "동물은 어떻게 길러요?", () => [
    "양치기에게서 닭·소·양·토끼·돼지·염소·펭귄의 알을 살 수 있어요.",
    "하루에 한 번은 먹이를 주고, 매일 쓰다듬어 주세요.",
    "먹이통보다 손으로 주는 것을 더 좋아해요.",
  ]],
  ["faq_bounty", "의뢰 게시판은 뭐예요?", () => [
    "커뮤니티 센터 게시판의 부탁을 들어주면 돈이 계좌로 들어와요.",
    "게임 날짜로 7일마다 새 의뢰가 올라와요.",
    "많이 끝내면 새 물건과 칭호가 열려요.",
  ]],
  ["faq_dungeon", "던전은 어떻게 들어가요?", () => [
    "철 이상 갑옷 네 부위를 입고 길드장에게 말을 걸어 층을 골라요.",
    "2층부터는 바로 앞 층의 대장을 쓰러뜨려야 들어갈 수 있어요.",
    "방의 몬스터를 잡고 문을 지나 보스를 찾아요. 친구와 같이 갈 수 있어요.",
    "그만두려면 /던전 포기 를 써요.",
  ]],
  ["faq_season", "계절은 어떻게 바뀌어요?", () => [
    "게임의 하루는 30분이고, 30일마다 계절이 바뀌어요.",
    "제철이 아닌 작물은 느리게 자라고 싸게 팔려요.",
    "서버에 아무도 없으면 계절은 흐르지 않아요.",
  ]],
  ["faq_contact", "관리자에게 어떻게 연락해요?", () => [
    "문제나 제안이 있으면 디스코드 #문의 채널에 남겨 주세요.",
  ]],
];

const valleyMenuPages = {
  main: (p) => {
    let rows = [
      ["", [valleyMenuGo("내 부지", "plot"), ["내 탈것", "탈것"]]],
      ["", [valleyMenuGo("칭호", "titles"), valleyMenuGo("도감 진행도", "codex")]],
      ["", [valleyMenuGo("해금 목록", "unlocks")]],
      ["", [["탈것 부르기", "valleymount"], ["도감 열기", "ftbquests open_book"]]],
      ["", [["튜토리얼 다시 보기", "튜토리얼"], ["이벤트 상점", "이벤트상점"]]],
      ["", [valleyMenuGo("가입 안내", "signup"), valleyMenuGo("단축키", "keys")]],
      ["", [valleyMenuGo("서버 규칙", "rules"), valleyMenuGo("게임 가이드", "faq")]],
      ["", [valleyMenuGo("오늘의 시세", "prices"), ["쉬운 설정", "!easy_settings"]]],
      ["", [["낚시 정보", "낚시정보"], valleyMenuGo("게임 기록·신고·모드", "game")]],
    ];
    if (p.hasPermissions(2)) rows.push(["", [valleyMenuGo("관리자", "admin")]]);
    return ["에셈리 메뉴", rows];
  },
  game: (p) => {
    let rows = [["", [["발전 과제", "!advancements"], ["통계", "!stats"]]]];
    if (!p.server.isSingleplayer()) rows.push(["", [["플레이어 신고", "!report"]]]);
    rows.push(["", [["모드", "!mods"]]], valleyMenuBack("main"));
    return ["게임 기록·신고·모드", rows];
  },
  plot: (p) => {
    let town = valleyTownChunk(p.server);
    let plot = valleyPlotOf(p.server, p.uuid);
    if (!town || !plot) return ["내 부지", [["아직 부지가 없어요. 관리자에게 받으세요."], valleyMenuBack("main")]];
    let centre = global.valleyCellCentre(town, valleyCellOf(plot));
    let size = global.valleyPlotSizes[plot.getInt("level")];
    return ["내 부지", [
      [`가운데 ${centre[0]}, ${centre[1]}`],
      [`크기 ${size}×${size}청크 (${size * 16}×${size * 16}칸)`],
      ["§e마을 농장 문에 들어가 [내 농장으로]를 누르면 갈 수 있어요."],
      valleyMenuBack("main"),
    ]];
  },
  titles: (p) => {
    let now = String(p.persistentData.getString("valleyTitle"));
    let rows = [];
    global.valleyTitleIds(p.persistentData.getString("valleyTitles")).forEach((id) => {
      let t = valleyTitleDef(p.server, id);
      if (t) rows.push([`[${t.name}]${id === now ? " (쓰는 중)" : ""}`, id === now ? [] : [["쓰기", `칭호 사용 ${id};;valleymenu titles`]]]);
    });
    if (!rows.length) rows.push(["가진 칭호가 없어요."]);
    rows.push(["", [["칭호 끄기", "칭호 끄기;;valleymenu titles"], valleyMenuGo("돌아가기", "main")]]);
    return ["칭호", rows];
  },
  codex: (p) => {
    let recs = p.persistentData.getCompound("valleyCodexRec");
    let map = valleyCodexItemMap();
    let total = {};
    let mine = {};
    Object.keys(map).forEach((id) => {
      total[map[id]] = (total[map[id]] || 0) + 1;
      if (recs.contains(id)) mine[map[id]] = (mine[map[id]] || 0) + 1;
    });
    let rows = [];
    Object.keys(global.valleyCodexChapters).forEach((ch) => {
      if (total[ch]) rows.push([`${global.valleyCodexChapters[ch]}  ${mine[ch] || 0} / ${total[ch]}`]);
    });
    rows.push([`탈것  ${valleyMountsOwned(p).length} / ${global.valleyMounts.length}`]);
    rows.push(valleyMenuBack("main"));
    return ["도감 기록 (자세한 건 ` 키의 도감)", rows];
  },
  signup: (p) => {
    let rec = valleySignupOf(p.server, p.uuid);
    let rows = rec
      ? [[`에셈리에 가입했어요. 게임 닉네임은 ${rec.getString("nick")}이에요.`]]
      : [["디스코드 연령 제한 채널에서 /가입으로 코드를 받아요."], ["게임에서 /가입 <코드>를 입력해요."]];
    rows.push(valleyMenuBack("main"));
    return ["가입 안내", rows];
  },
  rules: () => ["서버 규칙", global.valleyServerRules.map((line) => [line]).concat([valleyMenuBack("main")])],
  faq: () => ["게임 가이드", valleyMenuFaq.map(([page, question]) => ["", [valleyMenuGo(question, page)]])
    .concat([valleyMenuBack("main")])],
  keys: () => {
    let rows = valleyHelpKeys.map((k) => [`${k[0]}  ${k[1]}`]);
    rows.push(["친구와 거래: 웅크리고 빈손으로 우클릭"]);
    rows.push(valleyMenuBack("main"));
    return ["단축키", rows];
  },

  // Admin pages. The buttons run /valley ..., which refuses non-admins by itself.
  admin: () => ["관리자", [
    ["", [valleyMenuGo("가입 목록", "a_signup"), valleyMenuGo("부지", "a_plot")]],
    ["", [valleyMenuGo("이벤트", "a_event"), valleyMenuGo("공지·버프", "a_notice")]],
    ["", [valleyMenuGo("보상·칭호·탈것", "a_reward"), valleyMenuGo("부지별 동물·아이템", "a_counts")]],
    ["", [valleyMenuAsk("야생 다음 구역으로", "admin", "valley wild zone next")]],
    valleyMenuBack("main"),
  ]],
  // Lag check: animals and dropped items per plot, busiest first. Only loaded chunks are counted.
  a_counts: (p) => {
    let town = valleyTownChunk(p.server);
    if (!town) return ["부지별 동물·아이템", [["마을 위치가 정해지지 않았어요."], valleyMenuBack("admin")]];
    let plots = valleyPlots(p.server);
    let boxes = [];
    let byChunk = {}; // "cx,cz" -> the plot's counter, from the same chunk list the claims use
    plots.getAllKeys().forEach((uuid) => {
      let plot = plots.getCompound(uuid);
      let rec = valleySignupOf(p.server, uuid);
      let b = { name: rec ? String(rec.getString("nick")) : String(uuid).substring(0, 8), animals: 0, items: 0 };
      boxes.push(b);
      global.valleyPlotChunks(town, valleyCellOf(plot), plot.getInt("level")).forEach((c) => (byChunk[`${c[0]},${c[1]}`] = b));
    });
    p.server.overworld().getEntities().forEach((en) => {
      let animal = en instanceof ValleyMenuAnimal;
      if (!animal && !(en instanceof ValleyMenuItemEntity)) return;
      let b = byChunk[`${Math.floor(en.getX()) >> 4},${Math.floor(en.getZ()) >> 4}`];
      if (b) animal ? b.animals++ : b.items++;
    });
    boxes.sort((a, b) => b.animals + b.items - (a.animals + a.items));
    let rows = boxes.map((b) => [`${b.name}  동물 ${b.animals} · 떨어진 아이템 ${b.items}`]);
    if (!rows.length) rows.push(["부지가 없어요."]);
    rows.push(["", [valleyMenuGo("새로 세기", "a_counts"), valleyMenuGo("돌아가기", "admin")]]);
    return ["부지별 동물·아이템 (불러온 곳만)", rows];
  },
  a_signup: (p) => {
    let all = valleySignups(p.server);
    let rows = [];
    all.getAllKeys().forEach((k) => {
      let r = all.getCompound(k);
      let mc = String(r.getString("mc"));
      rows.push([`${mc}${valleySignupPlotPending(p.server, k, r) ? " · 부지 배정 필요" : ""}`, [
        ["이름", `?valley signup rename ${mc} `],
        valleyMenuAsk("취소", "a_signup", `valley signup cancel ${mc}`),
      ]]);
      rows.push([`디스코드 ${r.getString("discordName")}`], [`게임 닉네임 ${r.getString("nick")}`]);
    });
    if (!rows.length) rows.push(["아직 가입한 사람이 없어요."]);
    rows.push(valleyMenuBack("admin"));
    return ["가입 목록", rows];
  },
  a_plot: (p) => {
    let rows = [];
    p.server.players.forEach((o) => {
      let has = !!valleyPlotOf(p.server, o.uuid);
      rows.push([`${valleyNickOf(o)} (${o.username})${has ? " · 부지 있음" : ""}`, has
        ? [valleyMenuAsk("회수", "a_plot", `valley plot take ${o.uuid}`)]
        : [["다음 농장 주기", `valley plot give ${o.username};;valleymenu a_plot`]]]);
    });
    rows.push(["", [["농장 준비 상태", "valley farm status"], valleyMenuGo("돌아가기", "admin")]]);
    return ["부지 (접속 중인 사람)", rows];
  },
  a_event: () => ["이벤트", [
    ["1. 점수 기준", [["보물", "valley event criteria treasure;;valleymenu a_event"], ["납품", "valley event criteria delivery;;valleymenu a_event"], ["직접", "valley event criteria manual;;valleymenu a_event"]]],
    ["2. 준비 (서 있는 곳 / 보는 상자)", [["보물 위치 찍기", "valley treasure mark"], ["납품 상자", "valley delivery set"]]],
    ["3. 시작 (분, 이름을 적어요)", [["시작", "?valley event start 30 "], ["중단", "valley event stop"]]],
    ["4. 보상 (순위, 금액을 적어요)", [["보상 주기", "?valley reward 1 money "]]],
    ["이벤트 상점", [["열기", "valley shop on"], ["닫기", "valley shop off"]]],
    ["모이기", [["요청 보내기", "valley gather ask"], valleyMenuAsk("모두 소환", "a_event", "valley gather now")]],
    valleyMenuBack("admin"),
  ]],
  a_notice: () => {
    let rows = [
      ["공지", [["지금", "?valley announce now "], ["10분 뒤", "?valley announce in 10 "]]],
      ["예약해 둔 공지", [["모두 지우기", "valley announce clear"]]],
    ];
    Object.keys(global.valleyBuffKinds).forEach((kind) => {
      rows.push([`버프: ${global.valleyBuffKinds[kind].name}`,
        [["30분", `valley buff ${kind} 30`], ["60분", `valley buff ${kind} 60`], ["끄기", `valley buff stop ${kind}`]]]);
    });
    rows.push(valleyMenuBack("admin"));
    return ["공지·버프", rows];
  },
  a_reward: (p) => {
    let rows = [];
    p.server.players.forEach((o) => {
      rows.push([`${valleyNickOf(o)} (${o.username})`, [
        ["칭호", `?valley title give ${o.username} `],
        ["탈것", `?valley mount give ${o.username} `],
        ["빚 지우기", `valley debt clear ${o.username}`],
      ]]);
    });
    rows.push(valleyMenuBack("admin"));
    return ["보상·칭호·탈것 (접속 중인 사람)", rows];
  },
};

valleyMenuFaq.forEach(([page, question, answer]) => {
  valleyMenuPages[page] = () => [question, answer().map((line) => [line]).concat([valleyMenuBack("faq")])];
});

ServerEvents.commandRegistry((e) => {
  const { commands: Commands, arguments: Arguments } = e;
  const known = (page) => Object.prototype.hasOwnProperty.call(valleyMenuPages, page);
  const openPrices = (ctx, tab, season) => {
    let p = ctx.source.player;
    if (!p) return 0;
    let made = valleyMenuPrices(p, tab, season);
    valleyMenuOpen(p, made[0], made[1]);
    return 1;
  };
  const open = (ctx, page) => {
    let p = ctx.source.player;
    if (!p) return 0;
    // unknown pages, and admin pages (a...) asked by a non-admin, show the main page instead
    if (!known(page) || (page.indexOf("a") === 0 && !p.hasPermissions(2))) page = "main";
    if (page === "faq" && typeof valleyTutorialDid === "function") valleyTutorialDid(p, "guide");
    let made = valleyMenuPages[page](p);
    valleyMenuOpen(p, made[0], made[1]);
    return 1;
  };
  // The yes/no page for valleyMenuAsk. The command itself is still checked by its own permission when it runs.
  const ask = (ctx, back, command) => {
    let p = ctx.source.player;
    if (!p) return 0;
    if (!p.hasPermissions(2)) return 0;
    if (!known(back)) back = "main";
    // Only the listed actions. Plot take also accepts an owner UUID.
    let words = valleyMenuAskWords.filter((w) => command.indexOf(w[0]) === 0)[0];
    let named = words && words[0].charAt(words[0].length - 1) === " ";
    let who = named ? command.substring(words[0].length) : "";
    let plotTake = words && words[0] === "valley plot take ";
    let validTarget = /^[A-Za-z0-9_]{1,16}$/.test(who) || (plotTake && valleyPlotUuidPattern.test(who));
    if (!words || (named ? !validTarget : command !== words[0])) return 0;
    let rows = [];
    if (who) {
      let label = who;
      let online;
      if (plotTake) {
        let uuid = valleyPlotOwnerId(p.server, who);
        if (uuid) {
          label = valleyPlotOf(p.server, uuid).getString("name") || who;
          online = p.server.getPlayerList().getPlayer(ValleyUUID.fromString(uuid));
        }
      } else online = p.server.getPlayer(who);
      if (online) label = `${valleyNickOf(online)} (${online.username})`;
      rows.push([`대상: ${label}`]);
    }
    rows.push([words[1]]);
    rows.push(["", [["예", `${command};;valleymenu ${back}`], ["아니요", `valleymenu ${back}`]]]);
    valleyMenuOpen(p, "정말 할까요?", rows);
    return 1;
  };
  e.register(Commands.literal("valleymenu").executes((ctx) => open(ctx, "main"))
    .then(Commands.literal("prices").executes((ctx) => openPrices(ctx, "bag"))
      .then(Commands.argument("tab", Arguments.WORD.create(e))
        .executes((ctx) => openPrices(ctx, String(Arguments.WORD.getResult(ctx, "tab"))))
        .then(Commands.argument("season", Arguments.WORD.create(e)).executes((ctx) =>
          openPrices(ctx, String(Arguments.WORD.getResult(ctx, "tab")), String(Arguments.WORD.getResult(ctx, "season")))))))
    .then(Commands.literal("ask").then(Commands.argument("back", Arguments.WORD.create(e))
      .then(Commands.argument("command", Arguments.GREEDY_STRING.create(e)).executes((ctx) =>
        ask(ctx, String(Arguments.WORD.getResult(ctx, "back")), String(Arguments.GREEDY_STRING.getResult(ctx, "command")))))))
    .then(Commands.argument("page", Arguments.WORD.create(e)).executes((ctx) => open(ctx, String(Arguments.WORD.getResult(ctx, "page"))))));
});
