// The small dungeon map at the right edge of the screen, drawn with KubeJS Painter (no client mod change).
global.valleyDungeonMapColors = {
  back: "#B020352D", here: "#FFF4D592", been: "#FFD4E4C1", seen: "#FF607467", boss: "#FF8A3944", link: "#FFE7EBD7",
};

// Every object is always sent, hidden or not, so nothing ever has to be removed. cells = null hides the map.
global.valleyDungeonMapPaint = (cells, here, visited) => {
  let colors = global.valleyDungeonMapColors;
  let size = Number(global.valleyDungeonRunRules.gridSize);
  let known = {};
  let linked = {};
  // Seen through a door from a room the team has been in. The boss room shows from the start.
  if (cells) {
    for (let id of visited.concat([here])) {
      known[id] = true;
      for (let next of Object.values(cells[id].doors)) {
        known[next] = true;
        linked[id + ">" + next] = true;
        linked[next + ">" + id] = true;
      }
    }
    for (let id of Object.keys(cells)) {
      if (cells[id].room === "boss") known[id] = true;
    }
  }
  let box = (x, y, w, h, z, color, visible) => ({
    type: "rectangle", x: x, y: y, z: z, w: w, h: h, alignX: "right", alignY: "center", color: color, visible: visible,
  });
  let paint = { valleyDungeonMapBack: box(-3, 0, 51, 51, 0, colors.back, !!cells) };
  for (let col = 0; col < size; col++) {
    for (let row = 0; row < size; row++) {
      let id = col + "," + row;
      let x = -6 - (size - 1 - col) * 12;
      let y = -18 + row * 12;
      let color = colors.seen;
      if (id === here) color = colors.here;
      else if (visited.indexOf(id) >= 0) color = colors.been;
      else if (cells && cells[id] && cells[id].room === "boss") color = colors.boss;
      paint["valleyDungeonMapCell" + col + row] = box(x, y, 9, 9, 2, color, !!known[id]);
      if (col + 1 < size) {
        paint["valleyDungeonMapEast" + col + row] = box(x + 3, y, 3, 3, 1, colors.link, !!linked[id + ">" + (col + 1) + "," + row]);
      }
      if (row + 1 < size) {
        paint["valleyDungeonMapSouth" + col + row] = box(x - 3, y + 6, 3, 3, 1, colors.link, !!linked[id + ">" + col + "," + (row + 1)]);
      }
    }
  }
  return paint;
};
