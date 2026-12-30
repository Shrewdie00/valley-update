// Valley: show which skill level a growth item needs (valley_restrict_rules.js).
ItemEvents.tooltip((e) => {
  Object.keys(global.valleyRestricted).forEach((id) => {
    let rule = global.valleyRestricted[id];
    let skill = `${global.valleyTreeNames[rule[0]]} ${rule[1]}레벨`;
    e.add(id, Text.gold("필요: " + skill));
  });
});

ItemEvents.tooltip((e) => {
  Object.keys(global.valleyPlantItems).forEach((id) => {
    e.add(id, Text.gold(`심으려면: ${global.valleyTreeNames.farming} ${global.valleyPlantItems[id][1]}레벨`));
  });
  Object.keys(global.valleyMachineLevels).forEach((id) => {
    let rule = global.valleyMachineLevels[id];
    if (Number(rule[1]) > 0) e.add(id, Text.gold(`필요: ${global.valleyTreeNames[rule[0]]} ${rule[1]}레벨`));
  });
});

ItemEvents.tooltip((e) => {
  Object.keys(global.valleyOreLevels).forEach((id) => {
    e.add(id, Text.gold(`캐려면: ${global.valleyTreeNames.mining} ${global.valleyOreLevels[id]}레벨`));
  });
  Object.keys(global.valleyFishLevels).forEach((id) => {
    e.add(id, Text.gold(`낚으려면: ${global.valleyTreeNames.fishing} ${global.valleyFishLevels[id]}레벨`));
  });
});
