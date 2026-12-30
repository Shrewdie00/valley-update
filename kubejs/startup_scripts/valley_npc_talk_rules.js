// Valley: what each NPC says and offers when clicked (server_scripts/valley_npc_talk.js).
// Names and roles: "dialog.npc.<id>.name" and ".role" in assets/dialog/lang. choices: [label, server command, "admin" = admins only].
// A line fits two rows of about 28 letters.
const valleyShopTalk = (id, lines, extra) => ({
  lines: lines, choices: [["거래하기", `openshop PLAYER ${id}`]].concat(extra || []),
});

global.valleyAirPrice = 100; // the fisher, per air tank; the choice below says the same number

global.valleyNpcTalks = {
  clerk: { lines: ["어서 오세요, 커뮤니티 센터예요!"], choices: [] },
  market: valleyShopTalk("market", [
    "어서 와요! 오늘 들어온 씨앗이 아주 싱싱해요.",
    "뭘 심을지 고민이에요? 천천히 둘러봐요.",
    "잘 키운 작물은 언제든 가져와요. 값은 제대로 쳐 줄게요.",
  ]),
  blacksmith: {
    lines: [
      "화로가 뜨거우니 조심하게. 뭐가 필요한가?",
      "좋은 쇠는 두드려 보면 소리부터 다르지.",
      "날이 무뎌졌구먼. 이리 줘 보게.",
    ],
    choices: [
      ["도구 수리하기", "execute as PLAYER run valleysmith repair"],
      ["도구 강화하기", "execute as PLAYER run valleysmith upgrade"],
      ["잃어버린 도구 찾기", "execute as PLAYER run valleysmith find"],
      ["거래하기", "openshop PLAYER blacksmith"],
    ],
  },
  carpenter: {
    lines: [
      "좋은 집은 좋은 나무에서 시작하죠. 뭘 도와줄까요?",
      "농장이 좁아졌나요? 마침 잘 왔어요.",
      "톱밥은 신경 쓰지 말고 편하게 둘러봐요.",
    ],
    choices: [
      ["거래하기", "openshop PLAYER carpenter"],
      ["농장 건물 짓기", "openselector PLAYER building_shop"],
      ["특별 주문하기", "openshop PLAYER invitations"],
      ["마을 건물 짓기", "openselector PLAYER town_building_shop", "admin"],
    ],
  },
  fisher: {
    lines: [
      "오늘은 물결이 좋네요. 한번 던져 볼래요?",
      "미끼는 넉넉히 챙겼어요? 꼭 모자라더라고요.",
      "큰 걸 낚았으면 나한테 먼저 보여 줘요!",
    ],
    choices: [
      ["거래하기", "openshop PLAYER fisher"],
      ["공기통 채우기 (100원)", "execute as PLAYER run valleyair"],
    ],
  },
  shepherd: valleyShopTalk("shepherd", [
    "쉿, 방금 양들이 잠들었어요. 무슨 일로 왔어요?",
    "동물은 매일 쓰다듬어 주는 게 제일이에요.",
    "새 식구를 찾고 있어요? 다들 순하답니다.",
  ]),
  banker: {
    lines: [
      "안녕하세요, 에셈리 은행이에요.",
      "돈은 계좌에 있으니 잃어버릴 걱정은 없어요.",
      "계획 있게 쓰는 것도 버는 거랍니다.",
    ],
    choices: [],
  },
  librarian: valleyShopTalk("librarian", [
    "어서 오세요. 목소리만 조금 낮춰 주세요.",
    "정리가 필요하세요? 그건 제가 제일 잘 알아요.",
    "찾는 게 있으면 말씀하세요. 금방 찾아 드릴게요.",
  ]),
  witch: valleyShopTalk("witch", [
    "후후, 올 줄 알고 있었어. 뭘 찾니?",
    "그 병은 만지지 마. 개구리가 되고 싶으면 몰라도.",
    "달이 밝은 날엔 약초가 잘 끓는단다.",
  ]),
  trader: valleyShopTalk("trader", [
    "먼 데서 가져온 물건이에요. 구경은 공짜!",
    "이런 건 다른 데서 못 구해요. 정말이라니까요.",
    "좋은 물건은 임자가 따로 있는 법이죠.",
  ]),
  barkeeper: valleyShopTalk("barkeeper", [
    "왔어? 앉아, 앉아. 오늘은 뭘로 할래?",
    "일 끝나고 마시는 한 잔이 최고지.",
    "마을 소문은 다 여기로 모인다니까.",
  ]),
  orchard: valleyShopTalk("orchard", [
    "나무는 서두른다고 자라지 않아요. 천천히 봐요.",
    "바람에서 과일 향이 나죠? 오늘 막 땄거든요.",
    "잘 익은 과일이 있으면 가져와 봐요.",
  ]),
  winemaker: valleyShopTalk("winemaker", [
    "좋은 와인은 기다릴 줄 아는 사람의 것이에요.",
    "향부터 맡아 봐요. 서두르지 말고요.",
    "직접 담근 술이 있어요? 맛을 봐 드릴게요.",
  ]),
  furniture: {
    lines: [
      "집은 꾸미는 재미죠! 어떤 분위기를 좋아해요?",
      "의자 하나만 바꿔도 방이 달라져요.",
      "세 가지 카탈로그가 있어요. 골라 봐요.",
    ],
    choices: [
      ["판타지 가구", "openshop PLAYER fantasy_catalog"],
      ["현대 가구", "openshop PLAYER modern_catalog"],
      ["너구리 가구", "openshop PLAYER tanuki_catalog"],
    ],
  },
  bazaar: {
    lines: [
      "장터에 어서 와요! 팔고 싶은 게 있으면 맡겨 두세요.",
      "자리를 비워도 괜찮아요. 팔리면 계좌로 넣어 드려요.",
      "오늘은 누가 뭘 내놨을까요?",
    ],
    choices: [["장터 열기", "execute as PLAYER run valleybazaar open"]],
  },
  guild: valleyShopTalk("guild", [
    "살아 돌아왔군! 준비는 단단히 하고 다니나?",
    "겁이 나는 건 좋은 거야. 오래 살거든.",
    "빈손으로 야생에 나가진 말게.",
  ], global.valleyDungeonFloors().map((floor) => [`던전 ${floor}층`, `execute as PLAYER run 던전 길드입장 ${floor}`])),
  baker: valleyShopTalk("baker", [
    "갓 구운 빵이에요! 냄새 좋죠?",
    "배고프면 일도 안 돼요. 하나 들고 가요.",
    "밀가루가 묻었나요? 하하, 늘 이래요.",
  ]),
  enchanter: {
    lines: [
      "물건에도 저마다 소리가 있어요. 들려줄래요?",
      "마법은 서두르면 달아난답니다.",
      "오늘은 룬이 유난히 반짝이네요.",
    ],
    choices: [["인챈트하기", "execute as PLAYER run valleyenchant open"]],
  },
  stable: {
    lines: [
      "마구간에 어서 와요! 어떤 탈것을 만나 볼래요?",
      "다들 새 주인을 기다리고 있어요.",
      "오늘은 좋은 인연이 있을 것 같은데요?",
    ],
    choices: [
      ["뽑기 (10,000원)", "valleygacha PLAYER 1"],
      ["포인트로 교환하기", "valleygacha PLAYER shop"],
      ["내 탈것 보기", "valleygacha PLAYER list"],
    ],
  },
};
global.valleyNpcBookFair = [["책 축제 구경하기", "openshop PLAYER book_fair"]]; // the librarian, late in a season
