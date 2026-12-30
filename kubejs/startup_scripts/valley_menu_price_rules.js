// Every NPC buy-list group maps to one catalog tab. The market's forage is separate from seasonal crops.
global.valleyPriceTabs = [
  { id: "bag", name: "내 가방", sellers: [] },
  { id: "crops", name: "작물", sellers: ["market"], marketCategory: "작물" },
  { id: "animals", name: "축산", sellers: ["shepherd"] },
  { id: "fish", name: "물고기", sellers: ["fisher"] },
  { id: "food", name: "요리·가공품", sellers: ["barkeeper", "baker", "orchard", "winemaker"] },
  { id: "minerals", name: "광물·보석", sellers: ["blacksmith"] },
  { id: "misc", name: "유물·잡화", sellers: ["market", "librarian", "guild", "witch", "trader"], marketCategory: "채집물" },
];

global.valleyPriceQualityNames = ["은별", "금별", "이리듐별"];

global.valleyPriceMultiplierNames = [["crop", "농사"], ["wood", "가공"], ["gem", "채광"], ["meat", "모험"]];
