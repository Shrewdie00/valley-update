// Valley: farm plots (spec 4, docs/decisions-land.md). Each plot cell is a chunk offset from the town chunk.
// A plot owns 3x3 chunks around its centre, then 5x5 after an expansion deed.
global.valleyPlotCell = 1;
global.valleyPlotSizes = [3, 5];
global.valleyPlotSpotsOpen = 48; // /valley plot open <n> overrides it per world

// First free cell among the open spots, or null. taken(key) -> boolean, key is "x,z".
global.valleyNextFreeCell = (open, taken) => {
  let spots = global.valleyPlotSpots;
  let count = Math.min(open, spots.length);
  for (let i = 0; i < count; i++) {
    // global numbers can come back as Java objects in server scripts ("3.0"); keep the "x,z" key plain integers
    let cell = [Number(spots[i][0]), Number(spots[i][1])];
    if (!taken(`${cell[0]},${cell[1]}`)) return cell;
  }
  return null;
};

// Chunks [x, z] a plot owns at a level (0, 1). townChunk = [x, z] of the town centre chunk.
global.valleyPlotChunks = (townChunk, cell, level) => {
  let half = (global.valleyPlotSizes[level] - 1) / 2;
  let cx = townChunk[0] + cell[0] * global.valleyPlotCell;
  let cz = townChunk[1] + cell[1] * global.valleyPlotCell;
  let out = [];
  for (let x = cx - half; x <= cx + half; x++) for (let z = cz - half; z <= cz + half; z++) out.push([x, z]);
  return out;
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
