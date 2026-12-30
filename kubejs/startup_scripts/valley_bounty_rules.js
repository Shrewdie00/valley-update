// Unlocks from personal completions at the community center board.
global.valleyBountyShopCounts = {
  kinetic_blueprint: 25,
  petal_apothecary: 35,
  ribbit_hut: 50,
};
global.valleyBountyTitleCounts = {
  pioneer: 10,
  engineer: 30,
  patron: 60,
  town_hero: 120,
};
global.valleyBountyReached = (milestones, completed) =>
  Object.keys(milestones).filter((id) => completed >= Number(milestones[id]));
global.valleyBountyOrders = 10; // new orders on the centre board each game week
