// Valley: plot cells are chunk offsets from the town chunk. Farm indices start at zero.
global.valleyPlotSizes = [3, 5, 7, 9];
global.valleyFarmLimit = 300;
global.valleyFarmLayout = {
  first: 256, spacing: 40, columns: 20, zone: 128,
  ground: 64, feet: 65, woods: 76, edge: 120, returnEdge: 116,
  blocksPerTick: 192, ticketTicks: 100, chunkWaitTicks: 1200, lowStock: 10,
};
global.valleyGateRules = { farmOffset: 4, townOffset: 4, reach: 5 };

global.valleyFarmCell = (index) => {
  let n = Number(index);
  if (index == null || !Number.isInteger(n) || n < 0 || n >= Number(global.valleyFarmLimit)) return null;
  let layout = global.valleyFarmLayout;
  let columns = Number(layout.columns), spacing = Number(layout.spacing);
  return [Number(layout.first) + spacing * (n % columns), spacing * Math.floor(n / columns)];
};

global.valleyCellCentre = (town, cell) => [(town[0] + cell[0]) * 16 + 8, (town[1] + cell[1]) * 16 + 8];

global.valleyFarmIndex = (cell) => {
  let layout = global.valleyFarmLayout;
  let spacing = Number(layout.spacing), columns = Number(layout.columns);
  let column = (cell[0] - Number(layout.first)) / spacing, row = cell[1] / spacing;
  if (!Number.isInteger(column) || !Number.isInteger(row) || column < 0 || column >= columns || row < 0) return -1;
  let index = row * columns + column;
  return index < Number(global.valleyFarmLimit) ? index : -1;
};

global.valleyFarmGateFrame = (centre) => [
  centre[0], Number(global.valleyFarmLayout.feet), centre[1] - Number(global.valleyFarmLayout.woods) - Number(global.valleyGateRules.farmOffset),
];

global.valleyGateContains = (kind, gate, x, y, z) => {
  let dx = Math.floor(x) - gate[0], dz = Math.floor(z) - gate[2];
  if (kind === "town") return Math.abs(dx) <= 1 && Math.abs(Math.floor(y) - gate[1]) <= 1 && Math.abs(dz) <= 1;
  // The dirt path through the arch is 1/16 of a block lower than the grass.
  return Math.abs(dx) <= 2 && dz === 0 && y >= gate[1] - 1 / 16 && y < gate[1] + 4;
};

global.valleyGateInReach = (origin, x, y, z) =>
  origin != null && Math.pow(x - origin[0], 2) + Math.pow(y - origin[1], 2) + Math.pow(z - origin[2], 2) <=
    Math.pow(Number(global.valleyGateRules.reach), 2);

global.valleyTownGateArrival = (gate, yaw) => {
  // The game's script engine has no Math.PI (it reads as undefined); Node does.
  let radians = yaw * 3.141592653589793 / 180;
  let distance = Number(global.valleyGateRules.townOffset);
  return [
    Math.floor(gate[0] + 0.5 - Math.sin(radians) * distance) + 0.5,
    gate[1],
    Math.floor(gate[2] + 0.5 + Math.cos(radians) * distance) + 0.5,
  ];
};

global.valleyGateLandingY = (start, maxY, canStand) => {
  for (let y = Math.floor(start); y + 1 < maxY; y++) {
    if (canStand(y)) return y;
  }
  return null;
};

global.valleyPlotChunks = (town, cell, level) => {
  let half = (Number(global.valleyPlotSizes[level]) - 1) / 2;
  let cx = town[0] + cell[0], cz = town[1] + cell[1];
  let out = [];
  for (let x = cx - half; x <= cx + half; x++) for (let z = cz - half; z <= cz + half; z++) out.push([x, z]);
  return out;
};

global.valleyPlotExpansion = (current, target) => {
  if (target <= current) return "already";
  return target === current + 1 ? "ok" : "skip";
};

global.valleyFarmZone = (town, x) => Math.floor(x / 16) - town[0] > Number(global.valleyFarmLayout.zone);

// The last row can be shorter if the farm limit is changed.
global.valleyNearestFarm = (town, x, z) => {
  let layout = global.valleyFarmLayout;
  let first = global.valleyCellCentre(town, global.valleyFarmCell(0));
  let spacing = Number(layout.spacing) * 16, columns = Number(layout.columns);
  let along = (x - first[0]) / spacing, down = (z - first[1]) / spacing;
  let last = Number(global.valleyFarmLimit) - 1;
  let column = Math.max(0, Math.min(columns - 1, Math.round(along)));
  let row = Math.max(0, Math.min(Math.floor(last / columns), Math.round(down)));
  let index = row * columns + column;
  if (index <= last) return index;
  if (row === 0) return last;
  let lastColumn = last % columns;
  let toLast = Math.pow(along - lastColumn, 2) + Math.pow(down - row, 2);
  let toPrevious = Math.pow(along - column, 2) + Math.pow(down - row + 1, 2);
  return toLast <= toPrevious ? last : index - columns;
};

global.valleyFarmBoundary = (town, x, z) => {
  let centre = global.valleyCellCentre(town, global.valleyFarmCell(global.valleyNearestFarm(town, x, z)));
  let dx = x - centre[0], dz = z - centre[1];
  let edge = Number(global.valleyFarmLayout.edge);
  if (Math.abs(dx) <= edge && Math.abs(dz) <= edge) return null;
  let inset = Number(global.valleyFarmLayout.returnEdge);
  return [centre[0] + Math.max(-inset, Math.min(inset, dx)), centre[1] + Math.max(-inset, Math.min(inset, dz))];
};

// Rough Stardew ground: what to put on a grass column, by weight; most columns stay empty.
global.valleyDebris = [
  ["minecraft:grass", 60],
  ["twigs:twig", 18],
  ["twigs:pebble", 18],
  ["minecraft:cobblestone", 8],
  ["minecraft:oak_sapling", 4],
  ["minecraft:oak_log", 4], // stump
];
global.valleyDebrisChance = 0.12;

// The debris block for a random roll pair (0..1, 0..1), or null for bare grass.
global.valleyDebrisFor = (roll, pick) => {
  if (roll >= global.valleyDebrisChance) return null;
  let total = global.valleyDebris.reduce((s, d) => s + d[1], 0);
  let at = pick * total;
  for (let i = 0; i < global.valleyDebris.length; i++) {
    at -= global.valleyDebris[i][1];
    if (at < 0) return global.valleyDebris[i][0];
  }
  return global.valleyDebris[global.valleyDebris.length - 1][0];
};
