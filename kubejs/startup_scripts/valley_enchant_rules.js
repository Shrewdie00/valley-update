// Valley: what the enchanter sells (docs/decisions-enchanting.md). Every enchantment goes up to V one step at a time,
// except the ones in `single`, which have one level. A failed try keeps the level.
global.valleyEnchantGrades = [
  { name: "일반", base: 1000, single: 10000 },
  { name: "고급", base: 2000, single: 15000 },
  { name: "희귀", base: 3000, single: 20000 },
  { name: "전설", base: 4000, single: 30000 },
];
global.valleyEnchantRates = [100, 95, 75, 55, 30]; // % for I to V
global.valleyEnchantSingleRate = 30;
global.valleyEnchantTopLevel = 5;
global.valleyEnchantBookPrice = 0.5; // the part of the price that is left when a common book is used

global.valleyEnchantShop = {};
[
  { grade: 0, five: [
    "minecraft:efficiency", "minecraft:unbreaking", "minecraft:lure", "minecraft:knockback", "minecraft:fire_aspect",
    "minecraft:punch", "minecraft:bane_of_arthropods", "minecraft:piercing", "minecraft:respiration",
    "minecraft:depth_strider", "minecraft:swift_sneak", "valley:lumberjack", "create:capacity",
  ], single: ["minecraft:aqua_affinity", "minecraft:flame"] },
  { grade: 1, five: [
    "valley:regular_angler", "minecraft:sharpness", "minecraft:smite", "minecraft:power", "minecraft:protection",
    "minecraft:feather_falling", "minecraft:sweeping", "minecraft:loyalty", "minecraft:impaling",
    "minecraft:riptide", "minecraft:thorns", "minecraft:luck_of_the_sea",
  ], single: ["minecraft:silk_touch", "minecraft:multishot"] },
  { grade: 2, five: [
    "valley:wide_harvest", "minecraft:quick_charge", "minecraft:looting", "farmersdelight:backstabbing",
    "trials:density", "trials:breach", "trials:wind_burst",
  ], single: ["minecraft:infinity"] },
  { grade: 3, five: ["minecraft:fortune", "valley:wide_mining"], single: [] },
].forEach((group) => {
  group.five.forEach((id) => (global.valleyEnchantShop[id] = { grade: group.grade, max: 5 }));
  group.single.forEach((id) => (global.valleyEnchantShop[id] = { grade: group.grade, max: 1 }));
});

// The next step of an enchantment, or null at the top. A common book is only a discount, never needed.
// bookFrom: the lowest common book that fits.
global.valleyEnchantStep = (id, level) => {
  let rule = global.valleyEnchantShop[id];
  let next = Number(level) + 1;
  if (!rule || next > Number(rule.max)) return null;
  let grade = global.valleyEnchantGrades[rule.grade];
  let single = Number(rule.max) === 1;
  let price = single ? Number(grade.single) : Number(grade.base) * next * next;
  return {
    next: next, price: price, bookPrice: Math.round(price * Number(global.valleyEnchantBookPrice)),
    rate: Number(single ? global.valleyEnchantSingleRate : global.valleyEnchantRates[next - 1]),
    bookFrom: single ? Number(global.valleyEnchantTopLevel) : next,
  };
};

// What the window shows for each enchantment: a picture, what it does, and how much at a level.
// The numbers are the game's own formulas (ours and the mods' where they differ); keep them in step when one changes.
const valleyEnchantPer = (step) => (level) => Math.round(step * level * 10) / 10;
// Base wait in seconds by effective lure level. Keep in step with FishingWait.rollTicks.
const valleyLureWaitSeconds = ["10~30", "10~25", "10~20", "7.5~15", "5~10", "2.5~5"];
global.valleyEnchantInfo = {};
[
  ["minecraft:efficiency", "minecraft:golden_pickaxe", "맞는 도구로 더 빨리 캐요", (l) => `채굴 속도 +${l * l + 1}`],
  ["minecraft:unbreaking", "minecraft:obsidian", "도구와 갑옷이 덜 닳아요", (l) => `도구 수명 평균 ${l + 1}배 (갑옷은 덜 늘어요)`],
  ["minecraft:lure", "minecraft:tripwire_hook", "지렁이·넵튜늄 낚싯대와 합쳐 최대 V예요",
    (l) => `기본 입질 대기 ${valleyLureWaitSeconds[Math.max(0, Math.min(l, 5))]}초`],
  ["minecraft:knockback", "minecraft:piston", "맞은 상대를 더 멀리 밀쳐요", (l) => `밀치는 힘 +${valleyEnchantPer(0.5)(l)}`],
  ["minecraft:fire_aspect", "minecraft:blaze_powder", "때린 상대에게 불을 붙여요", (l) => `${4 * l}초 동안 불타요`],
  ["minecraft:punch", "minecraft:slime_ball", "화살이 상대를 밀쳐요", (l) => `화살 밀치는 힘 +${valleyEnchantPer(0.6)(l)}`],
  ["minecraft:bane_of_arthropods", "minecraft:spider_eye", "거미 같은 벌레에게 더 아파요", (l) => `벌레 피해 +${valleyEnchantPer(2.5)(l)}`],
  ["minecraft:piercing", "minecraft:spectral_arrow", "화살이 상대를 뚫고 지나가요", (l) => `한 발로 ${l + 1}마리까지`],
  ["minecraft:respiration", "minecraft:turtle_helmet", "물속에서 숨이 오래가요", (l) => `숨 +${15 * l}초`],
  ["minecraft:depth_strider", "minecraft:nautilus_shell", "물속에서 덜 느려져요", (l) => `느려짐 ${20 * l}% 없앰`],
  ["minecraft:swift_sneak", "minecraft:leather_boots", "웅크려도 빨리 걸어요", (l) => `웅크린 속도 ${Math.min(100, 30 + 15 * l)}%`],
  ["valley:lumberjack", "minecraft:oak_log", "가끔 나무를 통째로 베어요", (l) => `${Number(global.valleyLumberjackChance[l])}% 확률로 통째 베기`],
  ["create:capacity", "create:copper_backtank", "공기통에 공기를 더 담아요", (l) => `공기 ${900 + 300 * l}초 분량`],
  ["minecraft:aqua_affinity", "minecraft:prismarine_shard", "물속에서도 평소처럼 캐요", () => "물속 채굴 속도 정상"],
  ["minecraft:flame", "minecraft:fire_charge", "화살에 불이 붙어요", () => "맞으면 5초 동안 불타요"],
  ["valley:regular_angler", "minecraft:cod", "낚시 막대가 넓어져요", (l) => `낚시 막대 +${Number(global.valleyAnglerBar[l])}%`],
  ["minecraft:sharpness", "minecraft:iron_sword", "공격이 더 아파요", (l) => `피해 +${0.5 * l + 0.5}`],
  ["minecraft:smite", "minecraft:bone", "좀비·스켈레톤에게 더 아파요", (l) => `언데드 피해 +${valleyEnchantPer(2.5)(l)}`],
  ["minecraft:power", "minecraft:bow", "화살이 더 아파요", (l) => `화살 피해 +${25 * (l + 1)}%`],
  ["minecraft:protection", "minecraft:shield", "최대 체력이 늘고 불붙는 시간과 폭발 밀림이 줄어요",
    (l) => `이 부위: 최대 체력 +${2 * l}, 불·밀림 -${5 * l}%`],
  ["minecraft:feather_falling", "minecraft:feather", "떨어져도 덜 다쳐요", (l) => `낙하 피해 -${12 * l}%`],
  ["minecraft:sweeping", "minecraft:golden_sword", "휩쓸기 공격이 세져요", (l) => `휩쓸기 피해 공격력의 ${Math.round(100 * l / (l + 1))}%`],
  ["minecraft:loyalty", "minecraft:compass", "던진 삼지창이 돌아와요", (l) => `돌아오는 속도 ${l}단계`],
  ["minecraft:impaling", "minecraft:trident", "물속 생물에게 더 아파요", (l) => `수중 생물 피해 +${valleyEnchantPer(2.5)(l)}`],
  ["minecraft:riptide", "minecraft:water_bucket", "비나 물속에서 삼지창을 타고 날아가요", (l) => `날아가는 힘 ${0.75 * (l + 1)}`],
  ["minecraft:thorns", "minecraft:cactus", "나를 때린 상대가 다쳐요", (l) => `${15 * l}% 확률로 1~4 피해`],
  ["minecraft:luck_of_the_sea", "minecraft:heart_of_the_sea", "낚시에서 좋은 것이 더 나와요", (l) => `낚시 행운 +${l}`],
  ["minecraft:silk_touch", "minecraft:glass", "블록을 모습 그대로 캐요", () => "유리·돌·광석을 그대로 얻어요"],
  ["minecraft:multishot", "minecraft:crossbow", "화살을 여러 발 쏴요", () => "화살 1개로 3발"],
  ["valley:wide_harvest", "minecraft:wheat", "다 자란 작물을 한 번에 거두고 다시 심어요", (l) => `한 번에 최대 ${3 * l}칸`],
  ["minecraft:quick_charge", "minecraft:sugar", "쇠뇌를 더 빨리 당겨요", (l) => `장전 ${[1.25, 1.05, 0.85, 0.65, 0.45, 0.25][l]}초`],
  ["minecraft:looting", "minecraft:gold_ingot", "몹이 물건을 더 떨어뜨려요", (l) => `전리품 최대 +${l}개`],
  ["farmersdelight:backstabbing", "farmersdelight:iron_knife", "뒤에서 치면 더 아파요", (l) => `뒤에서 피해 ${(12 + 2 * l) / 10}배`],
  ["trials:density", "minecraft:iron_block", "높은 데서 내려치면 더 아파요", (l) => `낙하 추가 피해 ${l + 1}배`],
  ["trials:breach", "minecraft:iron_chestplate", "상대의 갑옷을 뚫어요", (l) => `상대 방어 -${15 * l}%`],
  ["trials:wind_burst", "minecraft:firework_rocket", "내려치면 바람이 터져 튀어 올라요", (l) => `바람 세기 ${l}단계`],
  ["minecraft:infinity", "minecraft:arrow", "화살이 줄지 않아요", () => "보통 화살 1개로 계속 쏴요"],
  ["minecraft:fortune", "minecraft:emerald", "광물과 작물이 더 나와요", (l) => `광석 ${[1, 1.25, 1.5, 2, 2.5, 3.5][l]}배 · 괭이 작물 +1 ${10 * l}%`],
  ["valley:wide_mining", "minecraft:diamond_pickaxe", "주변까지 한 번에 캐요 (웅크리면 1칸)",
    (l) => `한 번에 최대 ${[1, 2, 3, 5, 9, 18][l]}칸`],
].forEach((row) => {
  global.valleyEnchantInfo[row[0]] = { icon: row[1], what: row[2], value: row[3] };
});

// Effects of our own enchantments by level, in %.
global.valleyLumberjackChance = [0, 15, 20, 25, 32, 40];
global.valleyLumberjackChops = 64;
global.valleyAnglerBar = [0, 10, 15, 20, 25, 30];

const valleyWideDirections = {
  north: [0, 0, -1], south: [0, 0, 1], west: [-1, 0, 0], east: [1, 0, 0],
  up: [0, 1, 0], down: [0, -1, 0],
};
const valleyWideCross = [[0, 0], [-1, 0], [1, 0], [0, -1], [0, 1]];
const valleyWideSquare = valleyWideCross.concat([[-1, -1], [1, -1], [-1, 1], [1, 1]]);
global.valleyWideMiningHardnessRatio = 3;

// Includes the center. I and II are always vertical. At V the second plane goes away from the clicked face.
global.valleyWideMiningOffsets = (level, face, sneaking) => {
  let offsets = [[0, 0, 0]];
  let normal = valleyWideDirections[face];
  if (sneaking || !normal || level < 1) return offsets;
  if (level <= 2) {
    offsets.push([0, -1, 0]);
    if (level === 2) offsets.push([0, 1, 0]);
    return offsets;
  }
  offsets = [];
  let plane = level === 3 ? valleyWideCross : valleyWideSquare;
  for (let depth = 0; depth < (level >= 5 ? 2 : 1); depth++) {
    plane.forEach(point => {
      let across = point[0];
      let along = point[1];
      let x = normal[0] ? 0 : across;
      let y = normal[1] ? 0 : along;
      let z = normal[0] ? across : (normal[1] ? along : 0);
      offsets.push([x - normal[0] * depth, y - normal[1] * depth, z - normal[2] * depth]);
    });
  }
  return offsets;
};

global.valleyWideHarvestOffsets = (level, facing, sneaking) => {
  let offsets = [[0, 0, 0]];
  let forward = valleyWideDirections[facing];
  if (sneaking || !forward || forward[1] || level < 1) return offsets;
  offsets = [];
  for (let row = 0; row < Math.min(level, 5); row++) {
    [0, -1, 1].forEach(side => {
      offsets.push([forward[0] * row - forward[2] * side, 0, forward[2] * row + forward[0] * side]);
    });
  }
  return offsets;
};

// Repeat harvests that use their own interaction, and crops with a repeat harvest age used with normal loot.
global.valleyWideNativeCrops = {
  "minecraft:sweet_berry_bush": 3,
  "farm_and_charm:tomato_crop": 4,
  "farm_and_charm:tomato_crop_body": 4,
  "brewery:hops_crop": 2,
  "brewery:hops_crop_body": 2,
  "vintagedelight:gearo_berry_bush": 4,
};
global.valleyWideRegrowth = {
  "farmersdelight:tomatoes": 0,
  "farmersdelight:tomatoes_on_rope": 0,
  "farm_and_charm:strawberry_crop": 1,
  "herbalbrews:coffee_plant": 1,
  "veggiesdelight:bellpepper_crop": 4,
  "veggiesdelight:zucchini_crop": 3,
};
global.valleyWideSeedCrops = { "minecraft:nether_wart": 3, "minecraft:cocoa": 2 };
global.valleyWideNoCropXp = ["farmersdelight:tomatoes", "farmersdelight:tomatoes_on_rope", "supplementaries:flax"];
global.valleyWideManaRipeAge = 7;

// Common enchantment books: only a level, for any enchantment.
global.valleyEnchantBook = (level) => `society:enchant_book_${level}`;
if (typeof StartupEvents !== "undefined") {
  StartupEvents.registry("item", (e) => {
    [["I", "common", 0xffffff], ["II", "uncommon", 0xb8f0b0], ["III", "rare", 0xa8d8ff], ["IV", "epic", 0xe0b0ff], ["V", "epic", 0xffd860]]
      .forEach((book, index) => e.create(`society:enchant_book_${index + 1}`)
        .displayName(`공용 인챈트 책 ${book[0]}`)
        .texture("minecraft:item/enchanted_book")
        .color(0, book[2])
        .glow(index >= 3)
        .rarity(book[1])
        .maxStackSize(16)
        .tooltip(Text.gray(`마법부여사에게서 ${book[0]}단계까지 강화할 때 비용이 반값이에요.`)));
  });
}

// Forge mod events have to be registered in startup. Their handlers are reloaded with the server scripts.
if (typeof ForgeEvents !== "undefined") {
  ForgeEvents.onEvent("net.valley.companion.enchant.WideMining", (e) => {
    if (global.valleyWideMine) global.valleyWideMine(e);
  });
  ForgeEvents.onEvent("org.violetmoon.quark.api.event.SimpleHarvestEvent", (e) => {
    if (global.valleyEnchantQuarkHarvest) global.valleyEnchantQuarkHarvest(e);
  });
  ForgeEvents.onEvent("com.bonker.stardewfishing.server.event.StardewMinigameStartedEvent", (e) => {
    if (global.valleyEnchantFishingStart) global.valleyEnchantFishingStart(e);
  });
  ForgeEvents.onEvent("ht.treechop.api.ChopEvent$StartChopEvent", (e) => {
    if (global.valleyEnchantTreeStart) global.valleyEnchantTreeStart(e);
  });
}
