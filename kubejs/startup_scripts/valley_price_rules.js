// Valley: out-of-season crops sell for 70% (spec 2). Phase B price swings multiply this result.

global.valleyOffSeasonPriceMultiplier = 0.7;
global.valleyPriceSeasonNames = { spring: "봄", summer: "여름", autumn: "가을", winter: "겨울" };

const valleyCropSeasonIds = Object.keys(global.valleyPriceSeasonNames);

global.valleySeasonPrice = (value, inSeason) =>
  inSeason ? value : Math.max(1, Math.round(value * Number(global.valleyOffSeasonPriceMultiplier)));

global.valleyCropSeasons = (item) =>
  valleyCropSeasonIds.filter((season) => item.hasTag(`sereneseasons:${season}_crops`));

// Items without any sereneseasons:<season>_crops tag are not seasonal, so they count as in season.
global.valleyIsInSeason = (level, itemId, season) => {
  const seasons = global.valleyCropSeasons(Item.of(itemId));
  return seasons.length === 0 || seasons.indexOf(season || global.getSeasonFromLevel(level)) >= 0;
};
