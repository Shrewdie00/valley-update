// Existing treasure weights also apply to the expanded mineral pools.
global.valleyGeodeTreasureWeights = {
  "society:malachite": 0.4,
  "society:ruby": 0.4,
  "society:topaz": 0.4,
  "society:ocean_stone": 0.75,
  "society:jade": 0.6,
};

global.valleyPickGeodeTreasure = (items, roll) => {
  let cumulative = [];
  let total = 0;
  for (let index = 0; index < items.length; index++) {
    total += Number(global.valleyGeodeTreasureWeights[items[index]] || 1);
    cumulative.push(total);
  }
  let target = roll * total;
  for (let index = 0; index < cumulative.length; index++) {
    if (target < cumulative[index]) return items[index];
  }
  return items[items.length - 1];
};
